import * as THREE from 'three';
import { latLonToVec3 } from '../../../engines/three/GlobeCore';
import { disposeObject3D } from '../shared/sceneKit';
import { makeBeltLines, makePlateBoundaries } from '../plate-tectonics/earthTexture';
import { DEPTH_META, RING_OF_FIRE, depthClass, type Quake, type Volcano } from './catalog';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

type PulseEntry = {
  rings: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[];
  offset: number;
};

type VolcanoEntry = {
  tip: THREE.Mesh;
  phase: number;
};

function slerp(a: THREE.Vector3, b: THREE.Vector3, t: number) {
  const angle = a.angleTo(b);
  if (angle < 1e-4) return a.clone().lerp(b, t).normalize();
  const sin = Math.sin(angle);
  return a.clone().multiplyScalar(Math.sin((1 - t) * angle) / sin)
    .addScaledVector(b, Math.sin(t * angle) / sin)
    .normalize();
}

function makeRingOfFire() {
  const nodes = RING_OF_FIRE.map(([lat, lon]) => latLonToVec3(lat, lon, 1.019));
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const steps = Math.max(1, Math.ceil(a.angleTo(b) / (3 * Math.PI / 180)));
    for (let j = 0; j < steps; j++) {
      points.push(slerp(a, b, j / steps).multiplyScalar(1.019));
    }
  }
  points.push(nodes[nodes.length - 1].clone());
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 520, 0.0055, 6, false),
    new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  const glow = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 520, 0.014, 6, false),
    new THREE.MeshBasicMaterial({
      color: 0xff5a24, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  core.renderOrder = 4;
  glow.renderOrder = 3;
  group.add(core, glow);
  return { group, glowMaterial: glow.material as THREE.MeshBasicMaterial };
}

function makeQuakeMarker(quake: Quake, live: boolean, offset: number, pulses: PulseEntry[]) {
  const group = new THREE.Group();
  const normal = latLonToVec3(quake.lat, quake.lon, 1).normalize();
  group.position.copy(normal).multiplyScalar(1.018);
  group.quaternion.setFromUnitVectors(Z_AXIS, normal);
  const meta = DEPTH_META[depthClass(quake.depth)];
  const base = live
    ? 0.0085 + Math.max(0, Math.min(quake.magnitude - 4.5, 4)) * 0.005
    : 0.016 + Math.max(0, quake.magnitude - 6.8) * 0.016;
  const core = new THREE.Mesh(
    new THREE.CircleGeometry(base * (live ? 0.62 : 0.45), 20),
    new THREE.MeshBasicMaterial({
      color: meta.hex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  core.position.z = 0.0015;
  core.renderOrder = 6;
  group.add(core);
  if (!live) {
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(base * 0.55, base * 0.88, 28),
      new THREE.MeshBasicMaterial({
        color: meta.hex, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.z = 0.001;
    halo.renderOrder = 5;
    group.add(halo);
  }
  const rings: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
  const ringCount = live ? 1 : 2;
  for (let i = 0; i < ringCount; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(base, base + (live ? 0.004 : 0.0065), 36),
      new THREE.MeshBasicMaterial({
        color: meta.hex, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    ring.position.z = 0.0008;
    ring.renderOrder = 5;
    group.add(ring);
    rings.push(ring);
  }
  pulses.push({ rings, offset });
  return group;
}

function makeVolcanoMarker(volcano: Volcano, index: number, markers: VolcanoEntry[]) {
  const group = new THREE.Group();
  const normal = latLonToVec3(volcano.lat, volcano.lon, 1).normalize();
  group.position.copy(normal).multiplyScalar(1.013);
  group.quaternion.setFromUnitVectors(Y_AXIS, normal);
  const height = 0.042 + Math.min(1, Math.max(0, volcano.elevation / 6000)) * 0.032;
  const radius = height * 0.52;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(radius, height, 14),
    new THREE.MeshBasicMaterial({ color: 0xff7a3a }),
  );
  cone.position.y = height / 2;
  const glow = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 1.55, height * 1.12, 14),
    new THREE.MeshBasicMaterial({
      color: 0xffa24f, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.y = height / 2 + height * 0.02;
  glow.renderOrder = 5;
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(0.011, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd66e }),
  );
  tip.position.y = height;
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 1.05, radius * 1.42, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffb06a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.004;
  baseRing.renderOrder = 5;
  group.add(cone, glow, tip, baseRing);
  markers.push({ tip, phase: index * 0.83 });
  return group;
}

export function createSeismicOverlay(globeGroup: THREE.Group) {
  const root = new THREE.Group();
  globeGroup.add(root);

  const boundaries = makePlateBoundaries();
  const belts = makeBeltLines();
  const ringOfFire = makeRingOfFire();
  root.add(boundaries, belts, ringOfFire.group);

  const catalogPulses: PulseEntry[] = [];
  const livePulses: PulseEntry[] = [];
  const volcanoEntries: VolcanoEntry[] = [];
  let quakeLayer = new THREE.Group();
  let volcanoLayer = new THREE.Group();
  let liveLayer = new THREE.Group();
  root.add(quakeLayer, volcanoLayer, liveLayer);

  // Selection beacon.
  const beacon = new THREE.Group();
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(0.026, 0.036, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfff3b0, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  const beaconDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.011, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthWrite: false }),
  );
  beaconDot.position.z = 0.002;
  const beam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0.005), new THREE.Vector3(0, 0, 0.2)]),
    new THREE.LineBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  beaconRing.renderOrder = 7;
  beaconDot.renderOrder = 8;
  beam.renderOrder = 7;
  beacon.add(beaconRing, beaconDot, beam);
  beacon.visible = false;
  root.add(beacon);

  let showBoundaries = true;
  let showRing = true;
  let time = 0;

  return {
    setCatalog(quakes: Quake[], volcanoes: Volcano[]) {
      disposeObject3D(quakeLayer);
      disposeObject3D(volcanoLayer);
      catalogPulses.length = 0;
      volcanoEntries.length = 0;
      quakeLayer = new THREE.Group();
      volcanoLayer = new THREE.Group();
      root.add(quakeLayer, volcanoLayer);
      quakes.forEach((quake, index) => {
        quakeLayer.add(makeQuakeMarker(quake, false, (index * 0.37) % 1, catalogPulses));
      });
      volcanoes.forEach((volcano, index) => {
        volcanoLayer.add(makeVolcanoMarker(volcano, index, volcanoEntries));
      });
    },
    setLive(quakes: Quake[]) {
      disposeObject3D(liveLayer);
      livePulses.length = 0;
      liveLayer = new THREE.Group();
      root.add(liveLayer);
      quakes.forEach((quake, index) => {
        liveLayer.add(makeQuakeMarker(quake, true, (index * 0.61) % 1, livePulses));
      });
    },
    setLayers(boundaryVisible: boolean, ringVisible: boolean) {
      showBoundaries = boundaryVisible;
      showRing = ringVisible;
      boundaries.visible = showBoundaries;
      belts.visible = showRing;
      ringOfFire.group.visible = showRing;
    },
    setSelection(point: { lat: number; lon: number } | null) {
      if (!point) {
        beacon.visible = false;
        return;
      }
      const normal = latLonToVec3(point.lat, point.lon, 1).normalize();
      beacon.position.copy(normal).multiplyScalar(1.02);
      beacon.quaternion.setFromUnitVectors(Z_AXIS, normal);
      beacon.visible = true;
    },
    update(dt: number) {
      time += dt;
      boundaries.visible = showBoundaries;
      belts.visible = showRing;
      ringOfFire.group.visible = showRing;
      ringOfFire.glowMaterial.opacity = 0.18 + 0.07 * Math.sin(time * 1.6);
      for (const entry of [...catalogPulses, ...livePulses]) {
        for (let i = 0; i < entry.rings.length; i++) {
          const phase = (time * 0.52 + entry.offset + i * 0.5) % 1;
          const ring = entry.rings[i];
          ring.scale.setScalar(1 + phase * 2.3);
          ring.material.opacity = Math.pow(1 - phase, 1.35) * 0.7;
        }
      }
      for (const entry of volcanoEntries) {
        const pulse = 0.85 + 0.35 * Math.sin(time * 2.4 + entry.phase);
        entry.tip.scale.setScalar(pulse);
      }
      if (beacon.visible) {
        const phase = (time * 0.75) % 1;
        beaconRing.scale.setScalar(1 + phase * 1.5);
        beaconRing.material.opacity = (1 - phase) * 0.8 + 0.15;
        beaconDot.scale.setScalar(1 + 0.12 * Math.sin(time * 4));
      }
    },
    dispose() {
      disposeObject3D(root);
    },
  };
}
