import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeObject3D, makeDotTexture, makeLabelSprite, seededRandom, smoothstep } from '../shared/sceneKit';
import { WATER_LINKS, type WaterLinkId } from './data';

export interface WaterCycleSettings {
  links: Record<WaterLinkId, boolean>;
  focusLink: WaterLinkId | null;
  urban: boolean;
}

const view = { label: '海陆间水循环三维沙盘', position: [3.26, 6.8, 14.15], target: [2.5, 1.25, 0] } as const;
const W = 12;
const D = 4.4;
const BASE_Y = -0.95;
const WATER_Y = 0.42;
const COAST = -1.5;
const RIVER_START = 3.45;
const RIVER_END = -1.62;

function riverZ(x: number) {
  return 0.5 * Math.sin((x + 0.25) * 0.72) + 0.12 * Math.sin((x + 1.1) * 1.8);
}

function terrainHeight(x: number, z: number) {
  if (x < COAST) {
    const t = THREE.MathUtils.clamp((COAST - x) / (COAST + 6), 0, 1);
    return 0.24 - 0.95 * Math.pow(t, 0.85);
  }
  const u = (x - COAST) / (6 - COAST);
  let h = 0.24 + 0.48 * smoothstep(0, 0.42, u) + 0.35 * smoothstep(0.3, 0.85, u);
  const mountain = Math.exp(-Math.pow((x - 3.75) / 1.55, 2));
  const backRidge = Math.exp(-Math.pow((x - 5.15) / 0.95, 2));
  const zRidge = 0.78 + 0.22 * Math.cos(z * 1.45 + 0.4);
  h += mountain * 1.75 * zRidge;
  h += 0.75 * Math.exp(-Math.pow((x - 2.75) / 0.9, 2) - Math.pow((z + 1.25) / 0.85, 2));
  h += 0.95 * Math.exp(-Math.pow((x - 4.6) / 1.05, 2) - Math.pow((z - 1.35) / 0.9, 2));
  h += backRidge * 0.9 * (0.65 + 0.35 * Math.cos(z * 1.2));
  if (x < 4.15) {
    const dz = z - riverZ(x);
    const valleyFactor = Math.exp(-Math.pow(dz / 0.52, 2));
    const strength = 0.35 + 0.95 * smoothstep(0.2, 3.4, x);
    const edgeFade = 1 - smoothstep(3.8, 4.15, x);
    h -= valleyFactor * strength * edgeFade;
  }
  const shoreBlend = smoothstep(COAST, COAST + 0.55, x);
  h = THREE.MathUtils.lerp(0.22, h, shoreBlend);
  return Math.max(h, 0.06);
}

const riverPath: THREE.Vector3[] = Array.from({ length: 80 }, (_, i) => {
  const x = RIVER_START + (RIVER_END - RIVER_START) * i / 79;
  const z = riverZ(x);
  const y = Math.max(terrainHeight(x, z) + 0.052, WATER_Y + 0.02);
  return new THREE.Vector3(x, y, z);
});

function sampleRiver(t: number) {
  const scaled = THREE.MathUtils.clamp(t, 0, 1) * (riverPath.length - 1);
  const index = Math.min(riverPath.length - 2, Math.floor(scaled));
  return new THREE.Vector3().copy(riverPath[index]).lerp(riverPath[index + 1], scaled - index);
}

function makeTerrain() {
  const geometry = new THREE.PlaneGeometry(W, D, 96, 36);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const stops: [number, THREE.Color][] = [
    [0.0, new THREE.Color('#51675b')],
    [0.55, new THREE.Color('#5b9860')],
    [1.15, new THREE.Color('#86ad6b')],
    [1.8, new THREE.Color('#b3a078')],
    [2.45, new THREE.Color('#c9b497')],
    [2.95, new THREE.Color('#eef3f6')],
  ];
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const height = terrainHeight(x, z);
    position.setY(i, height);
    let k = 0;
    while (k < stops.length - 2 && height > stops[k + 1][0]) k++;
    const [h0, c0] = stops[k];
    const [h1, c1] = stops[k + 1];
    const blend = THREE.MathUtils.clamp((height - h0) / (h1 - h0), 0, 1);
    color.copy(c0).lerp(c1, blend);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  position.needsUpdate = true;
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.92, metalness: 0.0,
  }));
}

function makeSkirt() {
  const positions: number[] = [];
  const colors: number[] = [];
  const soilTop = new THREE.Color('#7a6046');
  const soilMid = new THREE.Color('#544236');
  const soilDeep = new THREE.Color('#2b2421');
  const seaBed = new THREE.Color('#405a64');
  const addTriangle = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  const colorAt = (x: number, z: number, y: number, bottom: boolean) => {
    if (bottom) return soilDeep;
    const top = terrainHeight(x, z);
    const base = top < WATER_Y && x < COAST ? seaBed.clone().lerp(soilTop, 0.25) : soilTop.clone();
    if (y > top - 0.22) return base;
    return soilMid.clone().lerp(soilDeep, THREE.MathUtils.clamp((top - 0.22 - y) / Math.max(0.25, top - 0.22 - BASE_Y), 0, 1));
  };
  const addWall = (points: [number, number][]) => {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const y1 = terrainHeight(x1, z1);
      const y2 = terrainHeight(x2, z2);
      const a: [number, number, number] = [x1, y1, z1];
      const b: [number, number, number] = [x1, BASE_Y, z1];
      const c: [number, number, number] = [x2, y2, z2];
      const d: [number, number, number] = [x2, BASE_Y, z2];
      const tri1 = [a, b, c];
      const tri2 = [c, b, d];
      addTriangle(tri1[0], tri1[1], tri1[2]);
      addTriangle(tri2[0], tri2[1], tri2[2]);
      for (const tri of [tri1, tri2]) {
        for (const [px, py, pz] of tri) {
          const col = colorAt(px, pz, py, py === BASE_Y);
          colors.push(col.r, col.g, col.b);
        }
      }
    }
  };
  const steps = 48;
  const front: [number, number][] = [];
  const back: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const x = -W / 2 + W * i / steps;
    front.push([x, D / 2]);
    back.push([x, -D / 2]);
  }
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const z = -D / 2 + D * i / 24;
    left.push([-W / 2, z]);
    right.push([W / 2, z]);
  }
  addWall(front);
  addWall(back);
  addWall(left);
  addWall(right);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide,
  }));
}

function makeRiver() {
  const half = riverPath.length;
  const positions = new Float32Array(half * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i < half; i++) {
    const current = riverPath[i];
    const previous = riverPath[Math.max(0, i - 1)];
    const next = riverPath[Math.min(half - 1, i + 1)];
    const dx = next.x - previous.x;
    const dz = next.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = -dz / length;
    const nz = dx / length;
    const width = 0.075 + 0.075 * (i / (half - 1));
    positions[i * 6] = current.x + nx * width;
    positions[i * 6 + 1] = current.y;
    positions[i * 6 + 2] = current.z + nz * width;
    positions[i * 6 + 3] = current.x - nx * width;
    positions[i * 6 + 4] = current.y;
    positions[i * 6 + 5] = current.z - nz * width;
    if (i < half - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: 0x3aa7e2, emissive: 0x0d486b, emissiveIntensity: 0.5,
    roughness: 0.16, metalness: 0.1, transparent: true, opacity: 0.92,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  mesh.renderOrder = 2;
  return mesh;
}

type PointSystem = {
  points: THREE.Points;
  positions: Float32Array;
  attribute: THREE.BufferAttribute;
  material: THREE.PointsMaterial;
  geometry: THREE.BufferGeometry;
};

function makePointSystem(maxCount: number, color: number, size: number, opacity: number, depthTest = true): PointSystem {
  const positions = new Float32Array(maxCount * 3);
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  geometry.setDrawRange(0, maxCount);
  const material = new THREE.PointsMaterial({
    color, size, map: makeDotTexture(), transparent: true, opacity,
    depthWrite: false, depthTest, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return { points, positions, attribute, material, geometry };
}

function makeClouds() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: 0xdbe7f2, roughness: 1, transparent: true, opacity: 0.8,
    emissive: 0x2a3b4c, emissiveIntensity: 0.22, depthWrite: false,
  });
  const blobs: [number, number, number, number, number, number, number][] = [
    [1.15, 3.55, 0.35, 0.5, 1.4, 0.7, 1.1],
    [1.85, 3.82, -0.3, 0.55, 1.45, 0.72, 1.1],
    [2.65, 3.68, 0.3, 0.52, 1.4, 0.68, 1.15],
    [3.35, 3.9, -0.22, 0.5, 1.35, 0.68, 1.05],
    [4.1, 3.6, 0.25, 0.44, 1.3, 0.66, 1.0],
    [2.3, 4.08, 0, 0.48, 1.35, 0.64, 1.05],
    [3.15, 4.18, -0.4, 0.4, 1.25, 0.6, 1.0],
  ];
  for (const [x, y, z, r, sx, sy, sz] of blobs) {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
    blob.position.set(x, y, z);
    blob.scale.set(sx, sy, sz);
    group.add(blob);
  }
  group.renderOrder = 4;
  return group;
}

function makeUrbanGroup() {
  const group = new THREE.Group();
  const random = seededRandom(52);
  const tileColors = [0x6d7c88, 0x788894, 0x647480];
  const cols = [-0.85, -0.15, 0.55, 1.25, 1.95];
  const rows = [-1.55, -0.78, 0, 0.78, 1.55];
  for (const x of cols) {
    for (const z of rows) {
      if (Math.abs(z - riverZ(x)) < 0.28) continue;
      const y = terrainHeight(x, z) + 0.035;
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.055, 0.72),
        new THREE.MeshStandardMaterial({ color: tileColors[Math.floor(random() * tileColors.length)], roughness: 0.82 }),
      );
      tile.position.set(x, y, z);
      group.add(tile);
    }
  }
  const buildings: [number, number, number, number][] = [
    [-0.52, 0.72, 0.36, 0.62], [-0.5, -0.9, 0.34, 0.78], [0.92, -0.9, 0.4, 0.48],
    [0.95, 1.12, 0.38, 0.86], [1.78, 0.92, 0.34, 0.56], [1.78, -0.72, 0.36, 0.7], [0.16, 1.36, 0.3, 0.42],
  ];
  const buildingColors = [0x9bb0bf, 0xc5d2da, 0x8fa4b4, 0xd5dde2];
  buildings.forEach(([x, z, w, height], index) => {
    const base = terrainHeight(x, z) + 0.06;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, height, w * 1.18),
      new THREE.MeshStandardMaterial({ color: buildingColors[index % buildingColors.length], roughness: 0.7 }),
    );
    body.position.set(x, base + height / 2, z);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.05, 0.055, w * 1.18 + 0.05),
      new THREE.MeshStandardMaterial({ color: 0x46535d, roughness: 0.75 }),
    );
    roof.position.set(x, base + height + 0.03, z);
    group.add(body, roof);
  });
  group.visible = false;
  return group;
}

function makeWaterScene(scene: THREE.Scene) {
  scene.background = new THREE.Color(0x0a1e32);
  const root = new THREE.Group();
  scene.add(root);

  root.add(new THREE.HemisphereLight(0xd7ecff, 0x26303b, 1.05));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(-4, 8, 6);
  const rim = new THREE.DirectionalLight(0x7fc8ff, 0.8);
  rim.position.set(6, 3, -5);
  root.add(sun, rim);

  root.add(makeTerrain(), makeSkirt(), makeRiver());

  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, D + 0.02, 24, 10),
    new THREE.MeshPhysicalMaterial({
      color: 0x2c8fc8, roughness: 0.12, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.08,
      transparent: true, opacity: 0.78, depthWrite: false,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-3.1, WATER_Y, 0);
  ocean.renderOrder = 2;
  root.add(ocean);

  // Aquifer cutaway window on the front face.
  const panelX = 1.4;
  const panelW = 5.6;
  const panelY = -0.34;
  const panelH = 0.52;
  const panelZ = D / 2 + 0.022;
  const aquiferPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(panelW, panelH),
    new THREE.MeshBasicMaterial({ color: 0x0c3045, transparent: true, opacity: 0.9 }),
  );
  aquiferPanel.position.set(panelX, panelY, panelZ);
  root.add(aquiferPanel);
  const framePoints = [
    new THREE.Vector3(panelX - panelW / 2, panelY - panelH / 2, panelZ + 0.01),
    new THREE.Vector3(panelX + panelW / 2, panelY - panelH / 2, panelZ + 0.01),
    new THREE.Vector3(panelX + panelW / 2, panelY + panelH / 2, panelZ + 0.01),
    new THREE.Vector3(panelX - panelW / 2, panelY + panelH / 2, panelZ + 0.01),
  ];
  root.add(new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(framePoints),
    new THREE.LineBasicMaterial({ color: 0x62c4ee, transparent: true, opacity: 0.65, depthWrite: false }),
  ));

  const clouds = makeClouds();
  root.add(clouds);
  const urbanGroup = makeUrbanGroup();
  root.add(urbanGroup);

  // --- Particle systems for the six links ---
  const random = seededRandom(878);
  const evap = makePointSystem(190, 0x9fe8ff, 0.095, 0.88);
  const evapX = new Float32Array(190);
  const evapZ = new Float32Array(190);
  const evapPhase = new Float32Array(190);
  const evapSpeed = new Float32Array(190);
  for (let i = 0; i < 190; i++) {
    evapX[i] = -5.8 + random() * 4.1;
    evapZ[i] = (random() - 0.5) * 3.7;
    evapPhase[i] = random();
    evapSpeed[i] = 0.75 + random() * 0.5;
  }
  root.add(evap.points);

  const transport = makePointSystem(170, 0xdff8ff, 0.085, 0.8);
  const trPhase = new Float32Array(170);
  const trY = new Float32Array(170);
  const trZ = new Float32Array(170);
  const trSpeed = new Float32Array(170);
  for (let i = 0; i < 170; i++) {
    trPhase[i] = random();
    trY[i] = random();
    trZ[i] = (random() - 0.5) * 3.2;
    trSpeed[i] = 0.8 + random() * 0.45;
  }
  root.add(transport.points);

  const MAX_RAIN = 340;
  const rainPositions = new Float32Array(MAX_RAIN * 6);
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3).setUsage(THREE.DynamicDrawUsage));
  const rainMaterial = new THREE.LineBasicMaterial({
    color: 0x92d8ff, transparent: true, opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
  rain.frustumCulled = false;
  rain.renderOrder = 6;
  root.add(rain);
  const rainX = new Float32Array(MAX_RAIN);
  const rainZ = new Float32Array(MAX_RAIN);
  const rainGround = new Float32Array(MAX_RAIN);
  const rainPhase = new Float32Array(MAX_RAIN);
  const rainSpeed = new Float32Array(MAX_RAIN);
  for (let i = 0; i < MAX_RAIN; i++) {
    rainX[i] = 1.05 + random() * 3.75;
    rainZ[i] = (random() - 0.5) * 3.7;
    rainGround[i] = Math.min(3.15, terrainHeight(rainX[i], rainZ[i]) + 0.07);
    rainPhase[i] = random();
    rainSpeed[i] = 0.78 + random() * 0.5;
  }

  const MAX_RUNOFF = 240;
  const runoff = makePointSystem(MAX_RUNOFF, 0x7ce0ff, 0.095, 0.95);
  const runPhase = new Float32Array(MAX_RUNOFF);
  const runLateral = new Float32Array(MAX_RUNOFF);
  const runSpeed = new Float32Array(MAX_RUNOFF);
  for (let i = 0; i < MAX_RUNOFF; i++) {
    runPhase[i] = random();
    runLateral[i] = (random() - 0.5) * 2;
    runSpeed[i] = 0.82 + random() * 0.42;
  }
  root.add(runoff.points);

  const MAX_SHEET = 200;
  const sheet = makePointSystem(MAX_SHEET, 0x9ff0ff, 0.08, 0.9);
  const sheetPhase = new Float32Array(MAX_SHEET);
  const sheetZ = new Float32Array(MAX_SHEET);
  const sheetSpeed = new Float32Array(MAX_SHEET);
  for (let i = 0; i < MAX_SHEET; i++) {
    sheetPhase[i] = random();
    sheetZ[i] = (random() - 0.5) * 3.3;
    sheetSpeed[i] = 0.82 + random() * 0.45;
  }
  root.add(sheet.points);

  const MAX_INF = 140;
  const infiltration = makePointSystem(MAX_INF, 0x55adff, 0.09, 0.86, false);
  const infX = new Float32Array(MAX_INF);
  const infZ = new Float32Array(MAX_INF);
  const infPhase = new Float32Array(MAX_INF);
  const infSpeed = new Float32Array(MAX_INF);
  for (let i = 0; i < MAX_INF; i++) {
    infX[i] = -0.9 + random() * 3.15;
    infZ[i] = (random() - 0.5) * 3.4;
    infPhase[i] = random();
    infSpeed[i] = 0.78 + random() * 0.5;
  }
  root.add(infiltration.points);

  const MAX_GW = 130;
  const groundwater = makePointSystem(MAX_GW, 0x8bd7ff, 0.095, 0.9);
  const gwPhase = new Float32Array(MAX_GW);
  const gwY = new Float32Array(MAX_GW);
  const gwSpeed = new Float32Array(MAX_GW);
  for (let i = 0; i < MAX_GW; i++) {
    gwPhase[i] = random();
    gwY[i] = random();
    gwSpeed[i] = 0.8 + random() * 0.45;
  }
  root.add(groundwater.points);

  // Labels per link.
  const labelPositions: Record<WaterLinkId, [number, number, number]> = {
    evaporation: [-4.35, 1.55, 1.2],
    transport: [-1.15, 3.35, 0.9],
    precipitation: [3.15, 4.42, 0.35],
    runoff: [0.62, 1.08, 1.55],
    infiltration: [0.55, 0.1, 2.28],
    groundwater: [1.68, -0.34, 2.36],
  };
  const labels = new Map<WaterLinkId, THREE.Sprite>();
  for (const link of WATER_LINKS) {
    const sprite = makeLabelSprite(link.name, {
      background: 'rgba(5,22,38,0.82)', border: link.color, color: '#eaf9ff', height: 0.29,
    });
    if (!sprite) continue;
    sprite.position.set(...labelPositions[link.id]);
    root.add(sprite);
    labels.set(link.id, sprite);
  }
  const urbanLabel = makeLabelSprite('城市硬化路面', {
    background: 'rgba(40,26,10,0.82)', border: '#ffb46b', color: '#fff0dd', height: 0.27,
  });
  if (urbanLabel) {
    urbanLabel.position.set(0.55, 2.2, 1.72);
    urbanLabel.visible = false;
    root.add(urbanLabel);
  }

  const baseOpacity: Record<WaterLinkId, number> = {
    evaporation: 0.88, transport: 0.8, precipitation: 0.58, runoff: 0.95, infiltration: 0.86, groundwater: 0.9,
  };
  const baseSize: Record<WaterLinkId, number> = {
    evaporation: 0.095, transport: 0.085, precipitation: 0.1, runoff: 0.095, infiltration: 0.09, groundwater: 0.095,
  };
  let prevUrban: boolean | null = null;
  let time = 0;
  let lastNow = performance.now() / 1000;

  return {
    update(settings: WaterCycleSettings) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0, now - lastNow));
      lastNow = now;
      time += dt;
      if (prevUrban !== settings.urban) {
        prevUrban = settings.urban;
        urbanGroup.visible = settings.urban;
        if (urbanLabel) urbanLabel.visible = settings.urban;
      }
      const { links, focusLink, urban } = settings;
      ocean.position.y = WATER_Y + Math.sin(time * 0.7) * 0.007;
      clouds.position.y = Math.sin(time * 0.5) * 0.03;

      const stylePoints = (system: PointSystem, id: WaterLinkId) => {
        const visible = links[id];
        system.points.visible = visible;
        const focused = focusLink === id;
        system.material.opacity = focused ? Math.min(1, baseOpacity[id] + 0.2) : baseOpacity[id];
        system.material.size = baseSize[id] * (focused ? 1.42 : 1);
        const sprite = labels.get(id);
        if (sprite) {
          sprite.visible = visible;
          sprite.material.opacity = focused ? 1 : 0.86;
        }
      };

      stylePoints(evap, 'evaporation');
      if (links.evaporation) {
        for (let i = 0; i < 190; i++) {
          const t = (evapPhase[i] + time * 0.115 * evapSpeed[i]) % 1;
          const j = i * 3;
          evap.positions[j] = evapX[i] + Math.sin(t * 5 + evapPhase[i] * 21) * 0.12;
          evap.positions[j + 1] = WATER_Y + t * 2.25;
          evap.positions[j + 2] = evapZ[i] + Math.cos(t * 4 + evapPhase[i] * 17) * 0.1;
        }
        evap.attribute.needsUpdate = true;
      }

      stylePoints(transport, 'transport');
      if (links.transport) {
        for (let i = 0; i < 170; i++) {
          const t = (trPhase[i] + time * 0.072 * trSpeed[i]) % 1;
          const j = i * 3;
          transport.positions[j] = -4.9 + t * 7.35;
          transport.positions[j + 1] = 2.55 + trY[i] * 0.8 + Math.sin(t * Math.PI) * 0.36
            + Math.sin(time * 0.7 + trPhase[i] * 22) * 0.06;
          transport.positions[j + 2] = trZ[i];
        }
        transport.attribute.needsUpdate = true;
      }

      rain.visible = links.precipitation;
      rainMaterial.opacity = focusLink === 'precipitation' ? 0.8 : 0.56;
      if (linkVisible(links, 'precipitation')) {
        for (let i = 0; i < MAX_RAIN; i++) {
          const progress = (rainPhase[i] + time * 0.48 * rainSpeed[i]) % 1;
          const top = 3.55;
          const y = top - progress * (top - rainGround[i]);
          const x = rainX[i] - progress * 0.06;
          const j = i * 6;
          rainPositions[j] = x;
          rainPositions[j + 1] = y + 0.22;
          rainPositions[j + 2] = rainZ[i];
          rainPositions[j + 3] = x;
          rainPositions[j + 4] = y;
          rainPositions[j + 5] = rainZ[i];
        }
        (rainGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }

      stylePoints(runoff, 'runoff');
      const activeRunoff = urban ? 235 : 78;
      if (links.runoff) {
        for (let i = 0; i < activeRunoff; i++) {
          const t = (runPhase[i] + time * (urban ? 0.225 : 0.115) * runSpeed[i]) % 1;
          const p = sampleRiver(t);
          const j = i * 3;
          runoff.positions[j] = p.x + runLateral[i] * 0.025;
          runoff.positions[j + 1] = p.y + 0.012;
          runoff.positions[j + 2] = p.z + runLateral[i] * 0.085;
        }
        runoff.attribute.needsUpdate = true;
      }
      runoff.geometry.setDrawRange(0, activeRunoff);

      const sheetVisible = urban && links.runoff;
      sheet.points.visible = sheetVisible;
      sheet.material.opacity = focusLink === 'runoff' ? 1 : 0.88;
      if (sheetVisible) {
        for (let i = 0; i < MAX_SHEET; i++) {
          const t = (sheetPhase[i] + time * 0.28 * sheetSpeed[i]) % 1;
          const x = 2.05 - t * 3.3;
          const z = sheetZ[i];
          const j = i * 3;
          sheet.positions[j] = x;
          sheet.positions[j + 1] = Math.max(terrainHeight(x, z) + 0.115, WATER_Y + 0.03);
          sheet.positions[j + 2] = z;
        }
        sheet.attribute.needsUpdate = true;
      }

      stylePoints(infiltration, 'infiltration');
      const activeInf = urban ? 28 : 112;
      if (links.infiltration) {
        for (let i = 0; i < activeInf; i++) {
          const t = (infPhase[i] + time * (urban ? 0.05 : 0.125) * infSpeed[i]) % 1;
          const surface = terrainHeight(infX[i], infZ[i]) + 0.03;
          const j = i * 3;
          infiltration.positions[j] = infX[i];
          infiltration.positions[j + 1] = surface - t * (surface + 0.34);
          infiltration.positions[j + 2] = infZ[i];
        }
        infiltration.attribute.needsUpdate = true;
      }
      infiltration.geometry.setDrawRange(0, activeInf);

      stylePoints(groundwater, 'groundwater');
      const activeGw = urban ? 68 : 105;
      if (links.groundwater) {
        for (let i = 0; i < activeGw; i++) {
          const t = (gwPhase[i] + time * (urban ? 0.072 : 0.1) * gwSpeed[i]) % 1;
          const x = 4.15 - t * 5.45;
          const j = i * 3;
          groundwater.positions[j] = x;
          groundwater.positions[j + 1] = -0.52 + gwY[i] * 0.32 + Math.sin(x * 2.2 + time * 1.2) * 0.015;
          groundwater.positions[j + 2] = D / 2 + 0.06;
        }
        groundwater.attribute.needsUpdate = true;
      }
      groundwater.geometry.setDrawRange(0, activeGw);
    },
    dispose() {
      disposeObject3D(root);
    },
  };
}

function linkVisible(links: Record<WaterLinkId, boolean>, id: WaterLinkId) {
  return links[id];
}

export function WaterCycleScene({ settings }: { settings: WaterCycleSettings }) {
  const live = useRef<ReturnType<typeof makeWaterScene> | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, renderer }) => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    const model = makeWaterScene(scene);
    live.current = model;
    return () => {
      model.dispose();
      live.current = null;
    };
  }, () => {
    live.current?.update(settings);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维水循环演示。</p>}
  </div>;
}
