import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeSceneGraphics, sceneLabel, surfaceLine } from '../../../engines/three/sceneGraphics';
import { biomes, type Profile } from './zoneModel';

const view = { label: '山地自然带、等高线及南北坡三维模型', position: [8.5, 7.4, 12.9], target: [0, -0.1, 0], alpha: true } as const;
const radialSteps = 160;
const heightSteps = 105;
const lerp = THREE.MathUtils.lerp;
const colors = biomes.map(({ color }) => new THREE.Color(color));
const snowColor = '#126fae';
const treeColor = '#135e59';

function buildMountain(north: Profile, south: Profile, peak: number) {
  const group = new THREE.Group();
  const y = (elevation: number) => elevation / peak * 5.9 - 2.8;
  const northShare = (angle: number) => (1 - Math.cos(angle)) / 2;
  const baseAt = (angle: number) => lerp(south.base, north.base, northShare(angle));

  function point(angle: number, elevation: number, lift = 0) {
    const base = baseAt(angle);
    const t = Math.max(0, (peak - elevation) / (peak - base));
    const ribs = 0.11 * Math.cos(angle * 5 + t * 2.3) + 0.075 * Math.sin(angle * 9 - t * 4)
      + 0.038 * Math.cos(angle * 17 + 8 * t) + 0.022 * Math.cos(angle * 32 + 7 * t);
    const radius = 5.05 * t ** 0.82 * (1 + ribs);
    return new THREE.Vector3(
      radius * Math.sin(angle) + (1 - t) * 0.42 + lift * Math.sin(angle),
      y(elevation) + lift,
      radius * Math.cos(angle) * 0.87 - (1 - t) * 0.2 + lift * Math.cos(angle),
    );
  }

  const position: number[] = [];
  const vertexColors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();
  for (let j = 0; j <= heightSteps; j++) {
    for (let i = 0; i < radialSteps; i++) {
      const angle = i / radialSteps * Math.PI * 2;
      const base = baseAt(angle);
      const elevation = lerp(base, peak, j / heightSteps);
      const share = northShare(angle);
      const biome = north.cutoffs.findLastIndex((cutoff, index) => elevation >= lerp(south.cutoffs[index], cutoff, share));
      color.copy(colors[biome]);
      const dryShare = lerp(Number(south.dry), Number(north.dry), share);
      if (biome < 4) color.lerp(colors[7], THREE.MathUtils.smoothstep(dryShare, 0.32, 0.75));
      const grain = Math.sin(j * 8.43 + i * 3.12) * Math.sin(i * 4.31 - j * 2.6);
      color.multiplyScalar(0.94 + 0.09 * grain + 0.04 * Math.cos(angle * 11 - j * 0.19));
      const p = point(angle, elevation);
      position.push(p.x, p.y, p.z);
      vertexColors.push(color.r, color.g, color.b);
      if (j < heightSteps) {
        const current = j * radialSteps + i;
        const next = j * radialSteps + (i + 1) % radialSteps;
        indices.push(current, next, current + radialSteps, next, next + radialSteps, current + radialSteps);
      }
    }
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  surface.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
  surface.setIndex(indices);
  surface.computeVertexNormals();
  const mountain = new THREE.Mesh(surface, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.98, side: THREE.DoubleSide,
  }));
  group.add(mountain);

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(5.85, 6.04, 0.18, 120),
    new THREE.MeshStandardMaterial({ color: '#78969a', roughness: 0.7 }));
  platform.position.y = y(Math.min(north.base, south.base)) - 0.13;
  group.add(platform);

  // Close the terrain down to the datum on both slopes.
  const skirt: number[] = [];
  for (let i = 0; i < radialSteps; i++) {
    const a = i / radialSteps * Math.PI * 2;
    const b = (i + 1) / radialSteps * Math.PI * 2;
    const p = point(a, baseAt(a)), q = point(b, baseAt(b));
    const bottom = platform.position.y + 0.06;
    skirt.push(p.x, p.y, p.z, p.x, bottom, p.z, q.x, q.y, q.z,
      q.x, q.y, q.z, p.x, bottom, p.z, q.x, bottom, q.z);
  }
  const skirtGeometry = new THREE.BufferGeometry();
  skirtGeometry.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
  skirtGeometry.computeVertexNormals();
  group.add(new THREE.Mesh(skirtGeometry, new THREE.MeshStandardMaterial({ color: '#625d5a', side: THREE.DoubleSide })));

  function trace(elevationAt: (angle: number) => number, visible: (angle: number) => boolean, color: string, radius = 0) {
    let segment: THREE.Vector3[] = [];
    function addSegment() {
      if (segment.length < 2) return;
      if (!radius) group.add(surfaceLine(segment, color, 0.48));
      else group.add(new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(segment), segment.length, radius, 6, false),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55 }),
      ));
    }
    for (let i = 0; i <= radialSteps; i++) {
      const angle = i / radialSteps * Math.PI * 2;
      const elevation = elevationAt(angle);
      if (elevation > baseAt(angle) + 6 && elevation < peak - 10 && visible(angle)) {
        segment.push(point(angle, elevation, radius ? 0.045 : 0.024));
      } else {
        addSegment();
        segment = [];
      }
    }
    addSegment();
  }

  const step = peak >= 5600 ? 500 : 400;
  for (let level = step; level < peak; level += step) trace(() => level, () => true, '#344d53');
  trace((angle) => lerp(south.snowline, north.snowline, northShare(angle)), () => true, snowColor, 0.022);
  trace((angle) => lerp(south.treeline, north.treeline, northShare(angle)),
    (angle) => lerp(Number(south.dry), Number(north.dry), northShare(angle)) < 0.55, treeColor, 0.025);

  for (const [name, angle] of [['南坡 S', 0], ['北坡 N', Math.PI]] as const) {
    const label = sceneLabel(name, '#e5f9fa', 0.9);
    label.position.set(0, platform.position.y + 0.32, 5.32 * Math.cos(angle));
    label.material.depthTest = true;
    group.add(label);
  }
  const summit = sceneLabel(peak.toLocaleString('zh-CN') + ' m', '#e5f9fa', 0.85);
  summit.position.copy(point(0, peak, 0.46));
  group.add(summit);
  return group;
}

export function MountainScene({ north, south, peak }: { north: Profile; south: Profile; peak: number }) {
  const current = useRef<{ scene: THREE.Scene; model: THREE.Group; north: Profile; south: Profile; peak: number } | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene }) => {
    const sun = new THREE.DirectionalLight('#fff4db', 2.45);
    sun.position.set(-3, 8, 5);
    const model = buildMountain(north, south, peak);
    scene.add(model, sun, new THREE.HemisphereLight('#e9f7ff', '#546e6c', 1.9));
    current.current = { scene, model, north, south, peak };
    return () => {
      if (current.current) disposeSceneGraphics(current.current.model);
      current.current = null;
    };
  }, () => {
    const state = current.current;
    if (!state || (state.north === north && state.south === south && state.peak === peak)) return;
    disposeSceneGraphics(state.model);
    state.model = buildMountain(north, south, peak);
    state.scene.add(state.model);
    state.north = north;
    state.south = south;
    state.peak = peak;
  });
  return <div ref={host} className="geo-lab-view">
    {unavailable && <p className="geo-tool-error">当前设备无法显示 3D，可继续比较双坡带谱。</p>}
  </div>;
}
