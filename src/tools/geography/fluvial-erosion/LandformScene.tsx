import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeObject3D, makeDotTexture, makeLabelSprite, seededRandom } from '../shared/sceneKit';
import { landforms, riverTerrain, rivers, streamSteps, type Landform, type StreamPoint } from './landforms';
import { grain, lightDiorama, mix, sample, smooth, terrainBlock, xAt, zAt } from './terrain';

const view = { label: '河流地貌演化三维沙盘', position: [9.5, 14.2, 15.6], target: [0, 0.5, 0] } as const;
const waterColors = ['#7bcfd6', '#267e9d', '#176782', '#267e9d', '#7bcfd6'].map((c) => new THREE.Color(c));
const palette = {
  valley: ['#70805f', '#a1a18a', '#aba189'],
  meander: ['#879e6a', '#aab181', '#ddbc7d'],
  fan: ['#a49d75', '#918572', '#dfb17b'],
  delta: ['#72937a', '#8aaf89', '#dfc18b'],
};

function riverSurface() {
  const geometry = new THREE.PlaneGeometry(1, 1, 4, streamSteps);
  const colors = new Float32Array((streamSteps + 1) * 5 * 3);
  for (let i = 0; i < colors.length / 3; i++) waterColors[i % 5].toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, vertexColors: true, color: '#ffffff',
  }));
  mesh.frustumCulled = false;
  return mesh;
}

function positionOnStream(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  index: number, a: StreamPoint, b: StreamPoint, t: number, offset: number, lift: number) {
  const width = mix(a.width, b.width, t) * offset;
  attribute.setXYZ(index, mix(a.x, b.x, t) + mix(a.dz, b.dz, t) * width,
    mix(a.level, b.level, t) + lift, mix(a.z, b.z, t) - mix(a.dx, b.dx, t) * width);
}

const labels = {
  valley: [{ text: '河流下切', x: 0, z: 0.55, color: '#8a4a29' }],
  meander: [{ text: '凹岸侵蚀', x: 3.1, z: -0.4, color: '#963f2c' },
    { text: '凸岸堆积', x: 1.06, z: 0.73, color: '#78601d' },
    { text: '牛轭湖', x: 3.1, z: -0.4, color: '#15566c' },
    { text: '裁弯取直', x: -1.26, z: 0.0, color: '#15566c' }],
  fan: [{ text: '扇顶 · 粗砾', x: 0, z: -2.75, color: '#8a4a29' },
    { text: '扇缘 · 细沙', x: 2.1, z: 4.15, color: '#78601d' }],
  delta: [{ text: '河口分汊', x: 0.2, z: -1.4, color: '#78601d' },
    { text: '入海减速', x: 2.14, z: 3.5, color: '#15566c' }],
};

function makeLandform(scene: THREE.Scene, kind: Landform) {
  lightDiorama(scene);
  const group = new THREE.Group();
  scene.add(group);
  const shapeTerrain = terrainBlock(group);
  const paletteColors = palette[kind].map((color) => new THREE.Color(color));
  const riverMeshes = rivers(kind, 0).map(riverSurface);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(10, 12),
    new THREE.MeshBasicMaterial({ color: '#3c93aa' }));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = 0.081;
  if (kind === 'delta') group.add(ocean);
  else disposeObject3D(ocean);
  group.add(...riverMeshes);
  const annotations = labels[kind].map(({ text, color }) => {
    const sprite = makeLabelSprite(text, { color, background: '#fffcf0', border: color, height: 0.35 });
    if (sprite) group.add(sprite);
    return sprite;
  });

  const random = seededRandom(4224);
  const perStream = 44;
  const particles = Array.from({ length: perStream * riverMeshes.length }, (_, i) => ({
    offset: random(), side: 1.6 * random() - 0.8, sediment: i % 3 !== 0,
  }));
  const particleColors = particles.flatMap(({ sediment }, i) =>
    new THREE.Color(sediment ? (i % 2 === 0 ? '#ffcf66' : '#ff9d43') : '#ccfbff').toArray());
  const dotGeometry = new THREE.BufferGeometry();
  const dots = new THREE.Float32BufferAttribute(new Float32Array(particles.length * 3), 3);
  dotGeometry.setAttribute('position', dots);
  dotGeometry.setAttribute('color', new THREE.Float32BufferAttribute(particleColors, 3));
  const glints = new THREE.Points(dotGeometry, new THREE.PointsMaterial({
    vertexColors: true, size: 0.13, map: makeDotTexture(), transparent: true,
    depthWrite: false, alphaTest: 0.015,
  }));
  glints.frustumCulled = false;
  group.add(glints);
  const rockMaterial = new THREE.MeshStandardMaterial({ color: '#a88c65', roughness: 1 });
  const rocks = kind === 'fan' ? new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMaterial, 165) : null;
  const rockSpots = Array.from({ length: rocks?.count ?? 0 }, () => ({
    z: -3 + random() * 8.3, side: random() * 2 - 1, size: 0.55 + 0.65 * random(), spin: random() * Math.PI,
  }));
  if (rocks) {
    rocks.frustumCulled = false;
    group.add(rocks);
  } else rockMaterial.dispose();
  const marker = new THREE.Object3D();
  const color = new THREE.Color();
  let channels = rivers(kind, 0);
  let previous = -1;

  function draw(progress: number, time: number) {
    if (progress !== previous) {
      channels = rivers(kind, progress);
      const { heights, deposits, edge } = riverTerrain(kind, progress, channels);
      shapeTerrain(heights, (i) => {
        const texture = grain(xAt(i), zAt(i));
        const mixRock = kind === 'valley' ? smooth(heights[i], 0.9, 3.4) : smooth(texture, -0.4, 1.0) * 0.55;
        const sediment = Math.max(0.83 * deposits[i], 0.6 * (1 - smooth(edge[i], 0, 0.32)));
        return color.copy(paletteColors[0]).lerp(paletteColors[1], mixRock)
          .lerp(paletteColors[2], sediment).multiplyScalar(1 + texture * 0.062);
      });
      channels.forEach(({ points, speed }, j) => {
        const mesh = riverMeshes[j];
        mesh.visible = points[0].width > 0.025;
        mesh.material.color.set(speed === 0 ? '#96bac0' : '#ffffff');
        const positions = mesh.geometry.getAttribute('position');
        points.forEach((point, i) => {
          for (let side = 0; side < 5; side++) {
            positionOnStream(positions, 5 * i + side, point, point, 0, side / 2 - 1, 0.005);
          }
        });
        positions.needsUpdate = true;
      });
      annotations.forEach((sprite, i) => {
        if (!sprite) return;
        const label = labels[kind][i];
        const x = kind === 'meander' && i < 3 ? label.x * mix(0.44, 1, smooth(progress, 0, 0.62)) : label.x;
        const z = kind === 'delta' && i === 1 ? mix(0.9, 4.3, progress) : label.z;
        sprite.visible = kind !== 'meander' || (i <= 1 && progress < 0.77)
          || (i === 2 && progress >= 0.77) || (i === 3 && progress >= 0.55);
        sprite.position.set(x, Math.max(0.1, sample(heights, x, z)) + 0.53, z);
      });
      if (rocks) {
        rockSpots.forEach(({ z, side, size, spin }, i) => {
          const x = side * (z + 3.2) * 0.62;
          const radius = size * mix(0.115, 0.019, smooth(z, -3, 4.8));
          const visible = sample(edge, x, z) > 0.1 && sample(deposits, x, z) > 0.27;
          marker.position.set(x, sample(heights, x, z) + radius * 0.35, z);
          marker.rotation.set(0.3, spin, 0.1);
          marker.scale.setScalar(visible ? radius : 0);
          marker.updateMatrix();
          rocks.setMatrixAt(i, marker.matrix);
        });
        rocks.instanceMatrix.needsUpdate = true;
      }
      previous = progress;
    }
    particles.forEach(({ offset, side, sediment }, i) => {
      const { points, speed } = channels[Math.floor(i / perStream)];
      if (speed < 0.09 || points[0].width < 0.06) {
        dots.setXYZ(i, 0, -3, 0);
        return;
      }
      const bankSpeed = kind === 'meander' ? 1 + side * 0.31 : 1;
      const position = ((offset + time * speed * bankSpeed * (sediment ? 0.117 : 0.177)) % 1) * streamSteps;
      const j = Math.floor(position);
      positionOnStream(dots, i, points[j], points[j + 1], position % 1, side, sediment ? 0.056 : 0.022);
    });
    dots.needsUpdate = true;
  }
  return { draw, dispose: () => { rocks?.dispose(); disposeObject3D(scene); } };
}

export function LandformScene({ kind, progress }: { kind: Landform; progress: number }) {
  const diorama = useRef<ReturnType<typeof makeLandform> | null>(null);
  const reducedMotion = useRef(false);
  const { host, unavailable } = useOrbitScene(view, ({ scene, canvas }) => {
    reducedMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    canvas.setAttribute('aria-label', `${landforms[kind].name}三维沙盘`);
    diorama.current = makeLandform(scene, kind);
    return diorama.current.dispose;
  }, () => diorama.current?.draw(progress, reducedMotion.current ? 0 : performance.now() / 1000));
  return <div ref={host} className="geo-tool-scene fluvial-scene">
    {unavailable && <p className="geo-tool-error">当前设备无法启动 WebGL，仍可查看剖面图和课堂练习。</p>}
  </div>;
}
