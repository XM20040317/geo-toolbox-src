import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeSceneGraphics, sceneLabel, surfaceLine } from '../../../engines/three/sceneGraphics';
import type { StructureId } from './rockData';

const view = { label: '可旋转的连续岩层剖面', position: [5, 7.7, 14.8], target: [0, 0, 0], alpha: true } as const;
const levels = [-2.15, -1.4, -0.78, -0.15, 0.39, 0.85, 1.35, 1.9];
const strata = ['#574f63', '#8f6570', '#b47b63', '#e1af71', '#b5c399', '#768e82', '#d9ca9b'].map((color) => new THREE.Color(color));
const depth = 2.25;
const bounds = [
  { left: -5, right: -3.18, offset: -0.05 }, { left: -3.18, right: -0.9, offset: 0.8 },
  { left: -0.9, right: 2.6, offset: -0.66 }, { left: 2.6, right: 5, offset: 0.2 },
];

function crossSection(kind: StructureId, progress: number) {
  const root = new THREE.Group();
  const erosion = progress / 100;
  const strips = kind === 'fault' ? bounds.map(({ left, right, offset }) => ({
    left: left === -5 ? left : left + 0.028, right: right === 5 ? right : right - 0.028, offset,
  })) : [{ left: -5, right: 5, offset: 0 }];
  const positions: number[] = [];
  const colors: number[] = [];
  type Point = [number, number, number];

  function quad(a: Point, b: Point, c: Point, d: Point, color: THREE.Color, shade = 1) {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let vertex = 0; vertex < 6; vertex++) colors.push(color.r * shade, color.g * shade, color.b * shade);
  }

  function bend(x: number, z: number) {
    const arch = 1.35 * Math.exp(-0.20 * (x + 0.105 * z) ** 2);
    return kind === 'anticline' ? arch : kind === 'syncline' ? -arch : 0;
  }

  function level(layer: number, x: number, z: number, offset: number) {
    return levels[layer] + offset + bend(x, z) * (0.83 + layer * 0.025) + 0.055 * Math.sin(x * 0.9 + z * 0.8);
  }

  function top(x: number, z: number, offset: number) {
    const original = level(levels.length - 1, x, z, offset);
    const center = Math.exp(-0.2 * (x + 0.14 * z) ** 2);
    const removal = kind === 'anticline' ? 0.25 + 2.95 * center
      : kind === 'syncline' ? 1.87 - 1.65 * center : 0.42 + 0.5 * Math.cos(1.7 * x) ** 2;
    return original - erosion * removal + erosion * 0.055 * Math.sin(4 * x + 3 * z);
  }

  function edge(ax: number, az: number, bx: number, bz: number, offset: number, outward: number) {
    strata.forEach((color, index) => {
      const ay = top(ax, az, offset), by = top(bx, bz, offset);
      const a: Point = [ax, Math.min(ay, level(index, ax, az, offset)), az];
      const b: Point = [bx, Math.min(by, level(index, bx, bz, offset)), bz];
      const c: Point = [bx, Math.min(by, level(index + 1, bx, bz, offset)), bz];
      const d: Point = [ax, Math.min(ay, level(index + 1, ax, az, offset)), az];
      if (outward > 0) quad(a, b, c, d, color);
      else quad(b, a, d, c, color, 0.85);
    });
  }

  for (const { left, right, offset } of strips) {
    const xSteps = Math.ceil((right - left) * 15);
    const zSteps = 36;
    for (let i = 0; i < xSteps; i++) {
      const a = THREE.MathUtils.lerp(left, right, i / xSteps);
      const b = THREE.MathUtils.lerp(left, right, (i + 1) / xSteps);
      edge(a, depth, b, depth, offset, 1);
      edge(a, -depth, b, -depth, offset, -1);
      for (let j = 0; j < zSteps; j++) {
        const z0 = THREE.MathUtils.lerp(-depth, depth, j / zSteps);
        const z1 = THREE.MathUtils.lerp(-depth, depth, (j + 1) / zSteps);
        const x = (a + b) / 2, z = (z0 + z1) / 2;
        const exposed = levels.findLastIndex((_, layer) => level(layer, x, z, offset) < top(x, z, offset) - 0.001);
        const color = strata[Math.max(0, Math.min(strata.length - 1, exposed))];
        quad([a, top(a, z0, offset), z0], [a, top(a, z1, offset), z1],
          [b, top(b, z1, offset), z1], [b, top(b, z0, offset), z0],
          color, 0.93 + 0.07 * Math.sin(7 * x + 8 * z) * Math.cos(13 * z - x));
      }
    }
    for (let j = 0; j < zSteps; j++) {
      const a = THREE.MathUtils.lerp(-depth, depth, j / zSteps);
      const b = THREE.MathUtils.lerp(-depth, depth, (j + 1) / zSteps);
      edge(left, a, left, b, offset, 1);
      edge(right, a, right, b, offset, -1);
    }
  }

  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mesh.computeVertexNormals();
  root.add(new THREE.Mesh(mesh, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, side: THREE.DoubleSide,
  })));

  function mark(text: string, x: number, y: number, z: number, lift: number, color: string) {
    const label = sceneLabel(text, color, 0.9);
    label.position.set(x, y + lift, z);
    const start = new THREE.Vector3(x, y, z);
    root.add(label, surfaceLine([start, label.position.clone()], color));
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color }));
    pin.position.copy(start);
    root.add(pin);
  }

  if (kind === 'fault') {
    mark('地垒', -2.15, top(-2.15, 0, 0.8), 0, 0.72, '#fff0b2');
    mark('地堑', 1.05, top(1.05, 0.4, -0.66), 0.4, 0.65, '#fff0b2');
    mark('断层 · 工程避让', -0.9, top(-0.9, -0.9, 0.8), -0.9, 1.25, '#ffc99f');
    mark('泉水出露条件', 2.59, top(2.59, 1.5, -0.66), 1.5, 0.83, '#a8f9ff');
    for (const { right, offset } of bounds.slice(0, -1)) {
      const points = Array.from({ length: 41 }, (_, i) => {
        const z = -depth + 2 * depth * i / 40;
        return new THREE.Vector3(right, top(right, z, offset) + 0.015, z);
      });
      points.unshift(new THREE.Vector3(right, -2.55, -depth));
      points.push(new THREE.Vector3(right, -2.55, depth));
      root.add(surfaceLine(points, '#7a3c33'));
    }
  } else if (kind === 'anticline') {
    mark('油气聚集位置', -0.18, level(3, -0.18, depth, 0) - 0.1, depth + 0.04, 0.78, '#ffde9e');
    mark('隧道比选位置', 0.95, level(1, 0.95, depth, 0), depth + 0.06, -0.92, '#fff2c3');
  } else {
    mark('地下水汇集', 0, level(4, 0, depth, 0) - 0.08, depth + 0.04, -0.95, '#a8f9ff');
  }
  return root;
}

export function StructureScene({ kind, progress }: { kind: StructureId; progress: number }) {
  const current = useRef<{ scene: THREE.Scene; section: THREE.Group; kind: StructureId; progress: number } | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene }) => {
    const sunlight = new THREE.DirectionalLight('#fff3dc', 2.6);
    sunlight.position.set(-4, 8, 5);
    scene.add(sunlight, new THREE.HemisphereLight('#e8f4ff', '#6c5346', 1.65));
    const section = crossSection(kind, progress);
    scene.add(section);
    current.current = { scene, section, kind, progress };
    return () => {
      if (current.current) disposeSceneGraphics(current.current.section);
      current.current = null;
    };
  }, () => {
    const state = current.current;
    if (!state || (state.kind === kind && state.progress === progress)) return;
    disposeSceneGraphics(state.section);
    state.section = crossSection(kind, progress);
    state.scene.add(state.section);
    state.kind = kind;
    state.progress = progress;
  });

  return <div ref={host} className="geo-lab-view">
    {unavailable && <p className="geo-tool-error">当前设备无法显示 3D，可在构造面板阅读剖面变化。</p>}
  </div>;
}
