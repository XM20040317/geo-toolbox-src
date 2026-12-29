import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeSceneGraphics, sceneLabel, surfaceLine } from '../../../engines/three/sceneGraphics';
import { overviewPathCount, paths, rocks } from './rockData';

const view = { label: '三大类岩石的立体循环模型', position: [1, 10, 13], target: [0, 0.1, 0], alpha: true } as const;
const positions = [
  new THREE.Vector3(-0.6, 0, 2.35),
  new THREE.Vector3(-3.7, 0.35, 1.8),
  new THREE.Vector3(-3.2, 1, -1.95),
  new THREE.Vector3(1.35, 0.75, -2.45),
  new THREE.Vector3(3.4, 0.45, 0.95),
];

function rockSample(index: number) {
  const rock = rocks[index];
  const geometry = new THREE.IcosahedronGeometry(0.8, index === 0 ? 4 : 2);
  const position = geometry.attributes.position;
  const colors: number[] = [];
  const base = new THREE.Color(rock.color);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const grain = Math.sin(x * 42 + z * 34) * Math.cos(y * 37 - z * 12);
    const roughness = 1 + 0.16 * Math.sin(8 * x + 5 * z) * Math.cos(y * 7);
    position.setXYZ(i, x * roughness * 1.2, y * roughness * (index === 2 ? 1.15 : 0.72), z * roughness);
    const banded = index === 3 || index === 4;
    const layer = Math.sin(34 * y + (index === 4 ? 3.8 * Math.sin(x * 4) : 0));
    color.copy(base).multiplyScalar(0.88 + (banded ? 0.23 * layer : 0.23 * grain));
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: index !== 0, roughness: 0.94,
    emissive: index === 0 ? '#f65020' : '#000000', emissiveIntensity: 0.45,
  });
  return new THREE.Mesh(geometry, material);
}

export function CycleScene({ activeRock, activePath }: { activeRock: number; activePath: number | null }) {
  const model = useRef<{
    samples: THREE.Mesh[];
    flows: { curve: THREE.CatmullRomCurve3; line: ReturnType<typeof surfaceLine>; arrow: THREE.Mesh; particles: THREE.Mesh[] }[];
    halo: THREE.Mesh;
  } | null>(null);

  const { host, unavailable } = useOrbitScene(view, ({ scene }) => {
    const root = new THREE.Group();
    scene.add(root);
    const sunlight = new THREE.DirectionalLight('#fff3db', 2.5);
    sunlight.position.set(-4, 9, 4);
    root.add(sunlight, new THREE.HemisphereLight('#eef7ff', '#506157', 2));
    const platform = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.72, 7.8),
      new THREE.MeshStandardMaterial({ color: '#354957', roughness: 0.88 }));
    platform.position.y = -1.08;
    root.add(platform);
    for (let i = 0; i < 4; i++) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(10.45, 0.06, 7.85),
        new THREE.MeshStandardMaterial({ color: ['#aa7358', '#c3a77b', '#786f70', '#536871'][i] }));
      bed.position.y = -1.39 + i * 0.17;
      root.add(bed);
    }
    const grid = new THREE.GridHelper(10, 20, '#688d93', '#59757d');
    grid.scale.z = 0.75;
    grid.position.y = -0.71;
    root.add(grid);
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.08, 64),
      new THREE.MeshBasicMaterial({ color: '#fff1b6', side: THREE.DoubleSide }));
    halo.rotation.x = -Math.PI / 2;
    root.add(halo);

    const samples = rocks.map((rock, index) => {
      const sample = rockSample(index);
      sample.position.copy(positions[index]);
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.9, positions[index].y + 0.4, 12),
        new THREE.MeshStandardMaterial({ color: rock.color, roughness: 1 }));
      pedestal.position.copy(positions[index]);
      pedestal.position.y = (positions[index].y - 0.99) / 2;
      const label = sceneLabel(rock.name, '#fff1d4', 1.25);
      label.position.copy(positions[index]).add(new THREE.Vector3(0, 1.16, 0));
      root.add(sample, pedestal, label);
      return sample;
    });

    const particleGeometry = new THREE.SphereGeometry(0.083, 10, 8);
    const flows = paths.map(({ from, to, color }, index) => {
      const start = positions[from];
      const end = positions[to];
      const dir = end.clone().sub(start).normalize();
      const mid = start.clone().lerp(end, 0.5);
      mid.z += index === 1 ? -0.15 : 0.2;
      mid.y += 0.28;
      const curve = new THREE.CatmullRomCurve3([start.clone().addScaledVector(dir, 0.9), mid, end.clone().addScaledVector(dir, -0.95)]);
      const line = surfaceLine(curve.getPoints(48), color, 0.78);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 12), new THREE.MeshBasicMaterial({ color }));
      arrow.position.copy(curve.getPoint(0.93));
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangent(0.93));
      const particleMaterial = new THREE.MeshBasicMaterial({ color });
      const particles = Array.from({ length: 6 }, () => new THREE.Mesh(particleGeometry, particleMaterial));
      root.add(line, arrow, ...particles);
      return { curve, line, arrow, particles };
    });
    model.current = { samples, flows, halo };
    return () => { model.current = null; disposeSceneGraphics(root); };
  }, () => {
    const current = model.current;
    if (!current) return;
    const time = performance.now() / 1000;
    const selected = positions[activeRock];
    current.halo.position.set(selected.x, -0.64, selected.z);
    current.samples[0].scale.setScalar(1 + 0.05 * Math.sin(time * 2.5));
    current.flows.forEach(({ curve, line, arrow, particles }, index) => {
      const emphasized = activePath === null || index === activePath;
      const visible = index < overviewPathCount || index === activePath;
      line.visible = arrow.visible = visible;
      line.material.opacity = emphasized ? 0.95 : 0.25;
      particles.forEach((particle, i) => {
        particle.visible = visible && emphasized;
        curve.getPointAt((time * 0.49 + i / particles.length) % 1, particle.position);
        particle.scale.setScalar(0.7 + 0.45 * (1 + Math.sin(time * 6 + i)));
      });
    });
  });

  return <div ref={host} className="geo-lab-view">
    {unavailable && <p className="geo-tool-error">当前设备无法显示 3D，可继续使用循环示意图。</p>}
  </div>;
}
