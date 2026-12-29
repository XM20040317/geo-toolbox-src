import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { latLonToVec3 } from '../../../engines/three/GlobeCore';

export const boundaryKinds = {
  convergent: { color: '#ff675b', label: '消亡边界（汇聚）', classes: ['CCB', 'OCB', 'SUB'] },
  divergent: { color: '#53dfd1', label: '生长边界（张裂）', classes: ['CRB', 'OSR'] },
  transform: { color: '#ffc365', label: '转换断层（走滑）', classes: ['CTF', 'OTF'] },
};

export const plateAnchors: Record<string, { lat: number; lon: number }> = {
  eurasian: { lat: 53, lon: 82 },
  african: { lat: 4, lon: 19 },
  indian: { lat: -21, lon: 87 },
  pacific: { lat: 5, lon: -150 },
  american: { lat: 6, lon: -56 },
  antarctic: { lat: -71, lon: 5 },
};

export const landmarks = [
  { name: '喜马拉雅山', lat: 28, lon: 86.9, kind: 'convergent', note: '印度板块与欧亚板块相碰，地壳缩短、增厚并隆升。' },
  { name: '马里亚纳海沟', lat: 13, lon: 146.4, kind: 'convergent', note: '太平洋板块向西俯冲至马里亚纳微板块下方。' },
  { name: '大西洋中脊', lat: 30, lon: -42, kind: 'divergent', note: '板块分离，岩浆上涌冷凝形成新的洋壳。' },
  { name: '东非大裂谷', lat: -2.5, lon: 35.5, kind: 'divergent', note: '非洲大陆岩石圈伸展，断层之间的岩块下陷。' },
  { name: '圣安德烈亚斯断层', lat: 35.1, lon: -119.7, kind: 'transform', note: '太平洋板块相对北美板块向西北滑动，沿断层积累的应力可引发地震。' },
  { name: '安第斯山脉', lat: -21, lon: -70.7, kind: 'convergent', note: '纳斯卡板块俯冲到南美板块之下，形成海沟、火山弧和造山带。' },
] as const;

type BoundaryData = Record<string, [number, number][][]>;

export async function loadBoundaries(signal: AbortSignal) {
  const response = await fetch(import.meta.env.BASE_URL + 'content/geography/plate-tectonics/pb2002-boundaries.json', { signal });
  if (!response.ok) throw new Error('PB2002 boundary data is unavailable');
  const data: BoundaryData = await response.json();
  return Object.entries(boundaryKinds).map(([kind, { classes, color }]) => {
    const positions: number[] = [];
    for (const code of classes) {
      for (const line of data[code]) {
        for (let i = 1; i < line.length; i++) {
          const [lon, lat] = line[i - 1];
          const [endLon, endLat] = line[i];
          const delta = THREE.MathUtils.euclideanModulo(endLon - lon + 180, 360) - 180;
          const steps = Math.max(1, Math.ceil(Math.hypot(delta * Math.cos(THREE.MathUtils.degToRad(lat)), endLat - lat)));
          const pointAt = (t: number) => latLonToVec3(lat + (endLat - lat) * t, lon + delta * t, 1.014).toArray();
          for (let j = 0; j < steps; j++) positions.push(...pointAt(j / steps), ...pointAt((j + 1) / steps));
        }
      }
    }
    const lines = new LineSegments2(new LineSegmentsGeometry().setPositions(positions),
      new LineMaterial({ color, linewidth: 2.15, toneMapped: false, depthWrite: false }));
    lines.name = kind;
    lines.renderOrder = 4;
    return lines;
  });
}

// Pairs illustrate relative motion locally. Length and speed are schematic.
const motions: [number, number, number, number, keyof typeof boundaryKinds][] = [
  [22, 86, 26.5, 86, 'convergent'], [34, 86, 29.5, 86, 'convergent'],
  [14, 154, 14, 148.4, 'convergent'], [14, 140, 14, 145, 'convergent'],
  [30, -43, 30, -49, 'divergent'], [30, -40.5, 30, -34, 'divergent'],
  [-24, -78, -24, -73, 'convergent'], [-24, -65, -24, -69.5, 'convergent'],
  [-4, 34, -4, 29, 'divergent'], [-4, 37, -4, 43, 'divergent'],
  [34, -122.5, 38, -126.5, 'transform'], [36.7, -119, 32.7, -115, 'transform'],
];

export function motionArrows(group: THREE.Group) {
  const shaft = new THREE.CylinderGeometry(0.0045, 0.0045, 0.05, 8);
  shaft.translate(0, 0.025, 0);
  const tip = new THREE.ConeGeometry(0.012, 0.026, 12);
  tip.translate(0, 0.057, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const next = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const arrows = motions.map(([lat, lon, endLat, endLon, kind]) => {
    const color = boundaryKinds[kind].color;
    const material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const arrow = new THREE.Group();
    arrow.add(new THREE.Mesh(shaft, material), new THREE.Mesh(tip, material));
    group.add(arrow);
    return { arrow, start: latLonToVec3(lat, lon), end: latLonToVec3(endLat, endLon) };
  });
  return (time: number) => {
    for (const { arrow, start, end } of arrows) {
      const t = (time * 0.32) % 1;
      arrow.position.lerpVectors(start, end, t * 0.45).normalize().multiplyScalar(1.038);
      next.lerpVectors(start, end, t * 0.45 + 0.05).normalize().multiplyScalar(1.038);
      arrow.quaternion.setFromUnitVectors(up, tangent.subVectors(next, arrow.position).normalize());
      arrow.scale.setScalar(0.72 + 0.28 * Math.sin(Math.PI * t));
    }
  };
}
