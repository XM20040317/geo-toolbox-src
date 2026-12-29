import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeObject3D, makeLabelSprite, seededRandom } from '../shared/sceneKit';
import { damZ, stepsPerSecond, valleyCenter, type Experiment, type Hydraulics, type Reading } from './hydraulics';
import { count, grain, lightDiorama, mix, sample, smooth, terrainBlock, terrainGeometry, xAt, zAt } from './terrain';

const view = { label: '黄土高原水力侵蚀三维沙盘', position: [10.5, 13.7, 15.9], target: [0, 0.82, 0] } as const;
const soil = new THREE.Color('#cfa56c');
const cut = new THREE.Color('#8f603a');
const silt = new THREE.Color('#e6bc76');
const grass = new THREE.Color('#759057');
const dam = new THREE.Color('#979285');
const clear = new THREE.Color('#2e879a');
const muddy = new THREE.Color('#bb863c');

function buildSlope(scene: THREE.Scene) {
  lightDiorama(scene);
  const group = new THREE.Group();
  scene.add(group);
  const shapeTerrain = terrainBlock(group);
  const waterGeometry = terrainGeometry();
  const waterColors = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4);
  waterGeometry.setAttribute('color', waterColors);
  const river = new THREE.Mesh(waterGeometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
  }));
  river.renderOrder = 1;
  river.frustumCulled = false;
  group.add(river);

  const random = seededRandom(1954);
  const forest = Array.from({ length: 480 }, () => ({
    x: (random() - 0.5) * 9.5, z: (random() - 0.5) * 11.5,
    threshold: random(), scale: 0.45 + 0.68 * random(), rotation: random() * Math.PI,
  }));
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.029, 0.047, 0.26, 5),
    new THREE.MeshStandardMaterial({ color: '#6c593e' }), forest.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.20, 0),
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), forest.length);
  const olive = new THREE.Color('#6d894e');
  const pine = new THREE.Color('#376748');
  const color = new THREE.Color();
  forest.forEach((_, i) => crowns.setColorAt(i, color.copy(olive).lerp(pine, random())));
  trunks.frustumCulled = crowns.frustumCulled = false;
  group.add(trunks, crowns);
  const dummy = new THREE.Object3D();

  const drops = Array.from({ length: 620 }, () => ({
    x: random() * 9.92 - 4.96, z: random() * 11.95 - 5.975, phase: random(),
  }));
  const rainGeometry = new THREE.BufferGeometry();
  const rainPositions = new THREE.Float32BufferAttribute(new Float32Array(drops.length * 6), 3);
  rainGeometry.setAttribute('position', rainPositions);
  const rain = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({
    color: '#497f9c', opacity: 0.62, transparent: true, depthWrite: false,
  }));
  rain.frustumCulled = false;
  rain.renderOrder = 2;
  group.add(rain);

  const labels = [
    { text: '坡面径流', x: -2.86, z: -2.75, color: '#15566c' },
    { text: '梯田', x: 3.45, z: -1.2, color: '#386848' },
    { text: '淤地坝', x: valleyCenter(damZ), z: damZ, color: '#6b4e38' },
  ].map(({ text, x, z, color }) => {
    const sprite = makeLabelSprite(text, { height: 0.36, background: '#fffaf0', color, border: color });
    if (sprite) group.add(sprite);
    return { sprite, x, z };
  });

  function render(model: Hydraulics, settings: Experiment) {
    const { ground, base, water, sediment, deposit, vegetation } = model;
    const positions = waterGeometry.getAttribute('position');
    shapeTerrain(ground, (i) => {
      const eroded = smooth(base[i] - ground[i], 0.018, 0.70);
      color.copy(soil).lerp(cut, eroded * 0.9)
        .lerp(grass, smooth(vegetation[i], 0.06, 0.93) * (1 - 0.73 * eroded))
        .lerp(silt, smooth(deposit[i], 0.016, 0.25))
        .multiplyScalar(1 + 0.10 * grain(xAt(i), zAt(i)));
      if (settings.managed) color.lerp(dam, smooth(model.dam[i], 0.08, 0.31));
      return color;
    });
    for (let i = 0; i < count; i++) {
      const concentration = sediment[i] / Math.max(water[i], 0.001);
      color.copy(clear).lerp(muddy, smooth(concentration, 0.006, 0.105));
      const hillside = model.hills[i];
      const wetness = smooth(water[i], 0.095 + hillside * 0.27, 0.32 + hillside * 0.37);
      positions.setY(i, ground[i] + Math.min(water[i], 0.48) * 0.47 + 0.006);
      waterColors.setXYZW(i, color.r, color.g, color.b, wetness * 0.93);
    }
    positions.needsUpdate = true;
    waterColors.needsUpdate = true;

    forest.forEach(({ x, z, threshold, scale, rotation }, i) => {
      const local = sample(vegetation, x, z);
      const loss = sample(base, x, z) - sample(ground, x, z);
      const size = (threshold < local * 0.85 && loss < 0.32) ? scale : 0;
      const elevation = sample(ground, x, z);
      dummy.rotation.y = rotation;
      dummy.scale.setScalar(size);
      dummy.position.set(x, elevation + size * 0.10, z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(size, size * 1.28, size);
      dummy.position.y += size * 0.20;
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
    labels.forEach(({ sprite, x, z }, i) => {
      if (!sprite) return;
      sprite.position.set(x, sample(ground, x, z) + 0.60, z);
      sprite.visible = i === 0 || settings.managed;
    });
  }

  function animateRain(model: Hydraulics, settings: Experiment, time: number) {
    const amount = Math.round(mix(42, drops.length, settings.rain / 100));
    rainGeometry.setDrawRange(0, time > 0 ? amount * 2 : 0);
    for (let i = 0; i < amount; i++) {
      const { x, z, phase } = drops[i];
      const terrain = sample(model.ground, x, z);
      const y = terrain + 0.09 + (1 - (phase + time * 1.43) % 1) * 3.35;
      rainPositions.setXYZ(i * 2, x, y, z);
      rainPositions.setXYZ(i * 2 + 1, x - 0.065, y + 0.28, z + 0.038);
    }
    rainPositions.needsUpdate = true;
  }

  return {
    render, animateRain,
    dispose: () => { trunks.dispose(); crowns.dispose(); disposeObject3D(scene); },
  };
}

export function ErosionScene({ model, experiment, running, generation, onReading }: {
  model: Hydraulics; experiment: Experiment; running: boolean; generation: number; onReading: (value: Reading) => void;
}) {
  const render = useRef<ReturnType<typeof buildSlope> | null>(null);
  const frame = useRef({ previous: 0, elapsed: 0, drawAt: -1, generation: -1, experiment: null as Experiment | null });
  const { host, unavailable } = useOrbitScene(view, ({ scene }) => {
    render.current = buildSlope(scene);
    frame.current.previous = performance.now();
    return render.current.dispose;
  }, () => {
    const visual = render.current;
    if (!visual) return;
    const timing = frame.current;
    const now = performance.now();
    const delta = Math.min(0.125, (now - timing.previous) / 1000);
    timing.previous = now;
    const changed = timing.generation !== generation || timing.experiment !== experiment;
    if (changed) {
      if (timing.generation !== generation) {
        timing.elapsed = 0;
        timing.drawAt = model.reading().time;
      }
      timing.generation = generation;
      timing.experiment = experiment;
      model.configure(experiment);
    }
    let stepped = false;
    if (running) {
      timing.elapsed += delta * stepsPerSecond;
      while (timing.elapsed >= 1) {
        model.step(experiment);
        timing.elapsed--;
        stepped = true;
      }
    }
    const time = model.reading().time;
    if (changed || stepped) {
      visual.render(model, experiment);
      visual.animateRain(model, experiment, time);
    }
    if (time - timing.drawAt >= 0.25) {
      timing.drawAt = time;
      onReading(model.reading());
    }
  });
  return <div ref={host} className="geo-tool-scene fluvial-scene">
    {unavailable && <p className="geo-tool-error">当前设备无法启动 WebGL，仍可查看课堂练习。</p>}
  </div>;
}
