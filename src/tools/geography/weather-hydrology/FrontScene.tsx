import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import {
  disposeObject3D, makeArrowMesh, makeLabelSprite, prismGeometry, seededRandom,
} from '../shared/sceneKit';
import type { FrontKind } from './data';

const view = { label: '冷锋与暖锋三维剖面', position: [3.2, 5.6, 16.2], target: [2.8, 2.2, 0] } as const;
const BLOCK_W = 12;
const BLOCK_H = 4.2;
const BLOCK_D = 3.4;
const FRONT_RANGE = 2.5;
const MAX_DROPS = 700;
const UP = new THREE.Vector3(0, 1, 0);

type Poly = [number, number][];

function regionPolygons(kind: FrontKind, xf: number): { cold: Poly; warm: Poly; boundary: Poly } {
  if (kind === 'cold') {
    const slope = 2.6;
    const xTop = xf - BLOCK_H / slope;
    return {
      cold: [[-6, 0], [xf, 0], [xTop, BLOCK_H], [-6, BLOCK_H]],
      warm: [[xf, 0], [6, 0], [6, BLOCK_H], [xTop, BLOCK_H]],
      boundary: [[xf, 0], [xTop, BLOCK_H]],
    };
  }
  const slope = 0.44;
  const yRight = Math.min(BLOCK_H, slope * (6 - xf));
  return {
    cold: [[xf, 0], [6, 0], [6, yRight]],
    warm: [[-6, 0], [xf, 0], [6, yRight], [6, BLOCK_H], [-6, BLOCK_H]],
    boundary: [[xf, 0], [6, yRight]],
  };
}

function makeBlob(material: THREE.Material, x: number, y: number, z: number, r: number, sx = 1, sy = 1, sz = 1) {
  const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
  blob.position.set(x, y, z);
  blob.scale.set(sx, sy, sz);
  return blob;
}

function makeClouds(kind: FrontKind) {
  const group = new THREE.Group();
  if (kind === 'cold') {
    const storm = new THREE.MeshStandardMaterial({
      color: 0xd8e6f5, roughness: 1, transparent: true, opacity: 0.9,
      emissive: 0x2b3e55, emissiveIntensity: 0.22, depthWrite: false,
    });
    const blobs: [number, number, number, number, number, number, number][] = [
      [-0.22, 2.72, 0, 0.62, 1, 1, 1],
      [0.1, 3.18, 0.05, 0.7, 1, 1, 1],
      [-0.06, 3.72, -0.05, 0.68, 1, 1, 1],
      [0.22, 4.2, 0.04, 0.6, 1, 1, 1],
      [0.06, 4.58, 0, 0.5, 1, 1, 1],
      [0.82, 4.68, 0, 0.5, 1.55, 0.42, 0.9],
      [1.46, 4.55, 0.08, 0.42, 1.5, 0.38, 0.85],
      [-0.52, 4.55, 0, 0.46, 1.35, 0.4, 0.9],
      [-0.08, 4.82, 0.08, 0.56, 1.35, 0.36, 0.95],
      [0.48, 2.95, 0.2, 0.44, 1, 1, 1],
      [-0.5, 3.1, -0.12, 0.45, 1, 1, 1],
      [0.34, 3.62, 0.22, 0.48, 1, 1, 1],
      [0.68, 3.3, -0.18, 0.4, 1, 1, 1],
    ];
    for (const [x, y, z, r, sx, sy, sz] of blobs) group.add(makeBlob(storm, x, y, z, r, sx, sy, sz));
    group.renderOrder = 3;
  } else {
    const layered = new THREE.MeshStandardMaterial({
      color: 0xcfdcec, roughness: 1, transparent: true, opacity: 0.88,
      emissive: 0x2a3c50, emissiveIntensity: 0.25, depthWrite: false,
    });
    const blobs: [number, number, number, number, number, number, number][] = [
      [0.1, 2.1, 0.32, 0.62, 2.15, 0.42, 1.22],
      [0.78, 2.3, 0.26, 0.6, 2.2, 0.42, 1.24],
      [1.46, 2.5, 0.3, 0.6, 2.1, 0.42, 1.2],
      [2.12, 2.72, 0.24, 0.56, 1.95, 0.4, 1.16],
      [2.74, 2.92, 0.14, 0.48, 1.75, 0.38, 1.05],
      [0.5, 2.5, -0.56, 0.56, 2.0, 0.4, 1.15],
      [1.28, 2.72, -0.52, 0.58, 2.05, 0.4, 1.18],
      [2.02, 2.95, -0.46, 0.52, 1.9, 0.38, 1.1],
      [1.05, 3.1, 0.02, 0.5, 1.85, 0.38, 1.12],
      [1.92, 3.32, 0.05, 0.44, 1.65, 0.36, 1.02],
    ];
    for (const [x, y, z, r, sx, sy, sz] of blobs) group.add(makeBlob(layered, x, y, z, r, sx, sy, sz));
    group.renderOrder = 3;
  }
  return group;
}

function makeFrontScene(scene: THREE.Scene) {
  scene.background = new THREE.Color(0x0c1d31);
  const root = new THREE.Group();
  scene.add(root);

  root.add(new THREE.HemisphereLight(0xd9edff, 0x0b1624, 1.05));
  const key = new THREE.DirectionalLight(0xfff3df, 2.1);
  key.position.set(4, 9, 8);
  const rim = new THREE.DirectionalLight(0x7ccfff, 0.85);
  rim.position.set(-6, 4, -6);
  root.add(key, rim);

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(BLOCK_W, 0.26, BLOCK_D + 0.2),
    new THREE.MeshStandardMaterial({ color: 0x29404f, roughness: 0.92, metalness: 0.04 }),
  );
  slab.position.y = -0.13;
  root.add(slab);

  const groundStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(BLOCK_W - 0.04, BLOCK_D - 0.04),
    new THREE.MeshStandardMaterial({ color: 0x355569, roughness: 0.88 }),
  );
  groundStrip.rotation.x = -Math.PI / 2;
  groundStrip.position.y = 0.004;
  root.add(groundStrip);

  const postMaterial = new THREE.LineBasicMaterial({ color: 0x8ec2e2, transparent: true, opacity: 0.15, depthWrite: false });
  for (const x of [-BLOCK_W / 2, BLOCK_W / 2]) {
    for (const z of [-BLOCK_D / 2, BLOCK_D / 2]) {
      const post = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0, z), new THREE.Vector3(x, BLOCK_H, z)]),
        postMaterial,
      );
      root.add(post);
    }
  }

  // Weather observer station at the centre of the block.
  const station = new THREE.Group();
  station.position.set(0, 0, 1.38);
  const house = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.34, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xf3e5c8, roughness: 0.75 }),
  );
  house.position.y = 0.17;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.47, 0.3, 4),
    new THREE.MeshStandardMaterial({ color: 0xdf6b54, roughness: 0.6 }),
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.49;
  const chimney = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.2, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x8f5a47, roughness: 0.8 }),
  );
  chimney.position.set(0.16, 0.53, -0.08);
  station.add(house, roof, chimney);
  root.add(station);

  const coldMat = new THREE.MeshStandardMaterial({
    color: 0x48bdf5, emissive: 0x1479b5, emissiveIntensity: 0.64,
    roughness: 0.35, metalness: 0.04, transparent: true, opacity: 0.35,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const warmMat = new THREE.MeshStandardMaterial({
    color: 0xffaa80, emissive: 0xc55a2c, emissiveIntensity: 0.62,
    roughness: 0.4, metalness: 0.02, transparent: true, opacity: 0.37,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const coldMass = new THREE.Mesh(new THREE.BufferGeometry(), coldMat);
  const warmMass = new THREE.Mesh(new THREE.BufferGeometry(), warmMat);
  coldMass.renderOrder = 1;
  warmMass.renderOrder = 1;
  root.add(coldMass, warmMass);

  const boundaryLine = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0.92, depthWrite: false }),
  );
  boundaryLine.renderOrder = 2;
  root.add(boundaryLine);

  const coldClouds = makeClouds('cold');
  const warmClouds = makeClouds('warm');
  root.add(coldClouds, warmClouds);

  // Rain streaks.
  const rainPositions = new Float32Array(MAX_DROPS * 6);
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3).setUsage(THREE.DynamicDrawUsage));
  const rainMaterial = new THREE.LineBasicMaterial({
    color: 0xb2ebff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
  rain.frustumCulled = false;
  rain.renderOrder = 2;
  root.add(rain);
  const random = seededRandom(417);
  const rainX = new Float32Array(MAX_DROPS);
  const rainZ = new Float32Array(MAX_DROPS);
  const rainPhase = new Float32Array(MAX_DROPS);
  const rainSpeed = new Float32Array(MAX_DROPS);
  for (let i = 0; i < MAX_DROPS; i++) {
    rainX[i] = random();
    rainZ[i] = (random() - 0.5) * BLOCK_D * 0.86;
    rainPhase[i] = random();
    rainSpeed[i] = 0.78 + random() * 0.5;
  }

  // Airflow arrows.
  const coldArrows = Array.from({ length: 5 }, () => makeArrowMesh(0x6fe0ff, 0.68, 0.048, 0.95));
  const warmArrows = Array.from({ length: 5 }, () => makeArrowMesh(0xffb46b, 0.68, 0.048, 0.95));
  for (const arrow of [...coldArrows, ...warmArrows]) root.add(arrow);

  const coldLabel = makeLabelSprite('冷气团', {
    background: 'rgba(8,52,86,0.82)', border: 'rgba(111,224,255,0.85)', color: '#dcf7ff', height: 0.31,
  });
  const warmLabel = makeLabelSprite('暖气团', {
    background: 'rgba(92,35,15,0.82)', border: 'rgba(255,180,120,0.85)', color: '#fff0e2', height: 0.31,
  });
  const frontLabel = makeLabelSprite('锋面', {
    background: 'rgba(10,24,40,0.78)', border: 'rgba(230,249,255,0.8)', color: '#f4fdff', height: 0.27,
  });
  const stationLabel = makeLabelSprite('观测站', {
    background: 'rgba(10,24,40,0.72)', border: 'rgba(255,215,140,0.8)', color: '#ffe9c2', height: 0.25,
  });
  if (stationLabel) stationLabel.position.set(0, 0.88, 1.38);
  for (const label of [coldLabel, warmLabel, frontLabel, stationLabel]) if (label) root.add(label);

  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  function buildStreams(kind: FrontKind, xf: number) {
    if (kind === 'cold') {
      return {
        cold: new THREE.CatmullRomCurve3([
          v(-5.75, 0.44, 0.5), v(xf - 2.8, 0.44, 0.5), v(xf - 0.75, 0.42, 0.5), v(xf - 0.25, 0.5, 0.5),
        ]),
        warm: new THREE.CatmullRomCurve3([
          v(xf + 3.25, 0.42, 0.1), v(xf + 1.85, 0.56, 0.1), v(xf + 0.75, 1.28, 0.1),
          v(xf + 0.28, 2.45, 0.1), v(xf + 0.04, 3.55, 0.1),
        ]),
      };
    }
    return {
      cold: new THREE.CatmullRomCurve3([
        v(xf + 0.78, 0.16, 0.12), v(xf + 2.3, 0.17, 0.12), v(xf + 3.8, 0.17, 0.12), v(5.75, 0.17, 0.12),
      ]),
      warm: new THREE.CatmullRomCurve3([
        v(-5.75, 0.46, 0.5), v(-3.2, 0.46, 0.5), v(xf - 1.15, 0.42, 0.5), v(xf + 0.4, 0.56, 0.5),
        v(xf + 1.75, 0.98, 0.5), v(xf + 3.3, 1.62, 0.5),
      ]),
    };
  }

  let lastKey = '';
  let lastStreamKey = '';
  let streams = buildStreams('cold', 0);
  let time = 0;
  let lastNow = performance.now() / 1000;
  const p0 = new THREE.Vector3();
  const t0 = new THREE.Vector3();

  function placeArrows(arrows: THREE.Group[], curve: THREE.CatmullRomCurve3, speed: number, offset: number) {
    for (let i = 0; i < arrows.length; i++) {
      const phase = ((i / arrows.length) + time * speed + offset) % 1;
      curve.getPoint(phase, p0);
      curve.getTangent(phase, t0);
      if (t0.lengthSq() < 1e-6) t0.set(1, 0, 0);
      arrows[i].position.copy(p0);
      arrows[i].quaternion.setFromUnitVectors(UP, t0.normalize());
    }
  }

  return {
    update(kind: FrontKind, stage: number) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0, now - lastNow));
      lastNow = now;
      time += dt;

      const xf = -FRONT_RANGE + (stage / 2) * FRONT_RANGE * 2;
      const key = `${kind}:${xf.toFixed(3)}`;
      if (key !== lastKey) {
        lastKey = key;
        const polygons = regionPolygons(kind, xf);
        coldMass.geometry.dispose();
        coldMass.geometry = prismGeometry(polygons.cold, BLOCK_D);
        warmMass.geometry.dispose();
        warmMass.geometry = prismGeometry(polygons.warm, BLOCK_D);
        boundaryLine.geometry.dispose();
        boundaryLine.geometry = new THREE.BufferGeometry().setFromPoints(
          polygons.boundary.map(([x, y]) => new THREE.Vector3(x, y, BLOCK_D / 2 + 0.025)),
        );
        coldClouds.position.x = xf;
        warmClouds.position.x = xf;
        coldClouds.visible = kind === 'cold';
        warmClouds.visible = kind === 'warm';

        if (kind === 'cold') {
          coldLabel?.position.set(-4.06, 1.05, 1.8);
          warmLabel?.position.set(3.7, 2.55, 1.8);
          frontLabel?.position.set(xf - 0.92, 2.25, 1.78);
        } else {
          coldLabel?.position.set(4.42, 0.72, 1.8);
          warmLabel?.position.set(-3.85, 2.35, 1.8);
          frontLabel?.position.set(xf + 1.65, 1.32, 1.78);
        }
      }

      const streamKey = `${kind}:${xf.toFixed(2)}`;
      if (streamKey !== lastStreamKey) {
        lastStreamKey = streamKey;
        streams = buildStreams(kind, xf);
      }
      placeArrows(coldArrows, streams.cold, 0.16, 0);
      placeArrows(warmArrows, streams.warm, 0.15, 0.35);

      // Rain particles follow the front: narrow & intense for cold fronts, wide & gentle for warm fronts.
      const dropCount = kind === 'cold' ? 330 : MAX_DROPS;
      const bandStart = kind === 'cold' ? xf - 0.55 : xf + 0.08;
      const bandWidth = kind === 'cold' ? 1.02 : 3.0;
      const top = kind === 'cold' ? 3.25 : 2.55;
      const speedBase = kind === 'cold' ? 7.8 : 4.5;
      const dropLength = kind === 'cold' ? 0.34 : 0.24;
      const slant = kind === 'cold' ? 0.075 : 0.05;
      rainMaterial.opacity = kind === 'cold' ? 0.64 : 0.42;
      for (let i = 0; i < dropCount; i++) {
        const x = bandStart + rainX[i] * bandWidth;
        const z = rainZ[i];
        const progress = (rainPhase[i] + time * (speedBase / top) * rainSpeed[i]) % 1;
        const y = (1 - progress) * top;
        const j = i * 6;
        rainPositions[j] = x + slant * progress;
        rainPositions[j + 1] = y + dropLength;
        rainPositions[j + 2] = z;
        rainPositions[j + 3] = x;
        rainPositions[j + 4] = y;
        rainPositions[j + 5] = z;
      }
      rainGeometry.setDrawRange(0, dropCount * 2);
      (rainGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose() {
      disposeObject3D(root);
    },
  };
}

export function FrontScene({ kind, stage }: { kind: FrontKind; stage: number }) {
  const live = useRef<ReturnType<typeof makeFrontScene> | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, renderer }) => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const model = makeFrontScene(scene);
    live.current = model;
    return () => {
      model.dispose();
      live.current = null;
    };
  }, () => {
    live.current?.update(kind, stage);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维锋面演示。</p>}
  </div>;
}
