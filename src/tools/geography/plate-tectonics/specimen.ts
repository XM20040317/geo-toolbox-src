import * as THREE from 'three';
import { COLS, FLOOR, HALF_DEPTH, HALF_WIDTH, makeGeology, reliefGrid, ridgeAxis, ROWS, smooth, xAt, zAt } from './geology';
import { makeTectonicMaterials, scenarioNumber } from './materials';
import type { ScenarioId } from './motion';

const { lerp } = THREE.MathUtils;
const COUNT = COLS * ROWS;
const SECTION_POINTS = 2 * COLS - 1;
const FACE_POINTS = SECTION_POINTS + COLS + 2 * ROWS;

function dynamicAttribute(count: number) {
  return new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
}

function meshGrid() {
  const indices: number[] = [];
  for (let row = 0; row < ROWS - 1; row++) {
    for (let col = 0; col < COLS - 1; col++) {
      const a = row * COLS + col;
      indices.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1);
    }
  }
  return new THREE.BufferGeometry()
    .setIndex(indices)
    .setAttribute('position', dynamicAttribute(COUNT))
    .setAttribute('color', dynamicAttribute(COUNT));
}

function faceStrips() {
  const indices: number[] = [];
  let offset = 0;
  for (const count of [SECTION_POINTS, COLS, ROWS, ROWS]) {
    for (let col = 0; col < count - 1; col++) {
      const a = (offset + col) * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    offset += count;
  }
  return new THREE.BufferGeometry().setIndex(indices).setAttribute('position', dynamicAttribute(FACE_POINTS * 2));
}

const lowland = new THREE.Color('#69875a');
const plateau = new THREE.Color('#b59a69');
const exposedRock = new THREE.Color('#756d63');
const snow = new THREE.Color('#f3f6f1');
const ocean = new THREE.Color('#447e8a');
const abyss = new THREE.Color('#244b59');
const ridgeStripe = new THREE.Color('#81bfbd');
const ridgeStripeLit = new THREE.Color('#edb875');

export type SpecimenOptions = {
  id: ScenarioId;
  progress: number;
  slice: number;
  cutaway: boolean;
  water: boolean;
  seaLevel: number;
  activity: boolean;
  stress: boolean;
};

export function makeSpecimen() {
  const group = new THREE.Group();
  const mats = makeTectonicMaterials();
  const terrain = meshGrid();
  const faces = faceStrips().setAttribute('strata', dynamicAttribute(FACE_POINTS * 2));
  const seaWalls = faceStrips();
  const seaSurface = new THREE.PlaneGeometry(HALF_WIDTH * 2, HALF_DEPTH * 2);
  seaSurface.rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(terrain, mats.land);
  const section = new THREE.Mesh(faces, mats.section);
  const waterWalls = new THREE.Mesh(seaWalls, mats.water);
  const waterTop = new THREE.Mesh(seaSurface, mats.water);
  for (const mesh of [surface, section, waterWalls, waterTop]) mesh.frustumCulled = false;
  waterWalls.renderOrder = 1;
  waterTop.renderOrder = 2;
  group.add(surface, section, waterWalls, waterTop);

  const top = new Float32Array(COUNT);
  const base = new Float32Array(COUNT);
  const slab = new Float32Array(COUNT);
  const landPosition = terrain.getAttribute('position');
  const landColor = terrain.getAttribute('color');
  const sectionPosition = faces.getAttribute('position');
  const strata = faces.getAttribute('strata');
  const waterPosition = seaWalls.getAttribute('position');
  const waterPlane = seaSurface.getAttribute('position');
  const color = new THREE.Color();
  const seabed = new THREE.Color();
  let previous: SpecimenOptions | undefined;
  let geology = makeGeology('cc-conv', 0);

  function update(options: SpecimenOptions) {
    const { id, progress, seaLevel, water, cutaway, slice, activity } = options;
    const shapeChanged = previous?.id !== id || previous?.progress !== progress;
    const clipChanged = previous?.slice !== slice || previous?.cutaway !== cutaway;
    const seaChanged = previous?.seaLevel !== seaLevel;
    // Leave one row of terrain behind the cut at 100% so the terminal section stays visible.
    const cut = cutaway ? lerp(HALF_DEPTH, zAt(1), slice) : HALF_DEPTH;
    mats.cut.value = cut;
    mats.clipPlane.constant = cut;
    mats.sea.value = seaLevel;
    mats.scenario.value = scenarioNumber[id];
    mats.sectionOn.value = Number(cutaway);
    mats.signals.value = Number(activity);
    mats.waterOn.value = Number(water);
    waterWalls.visible = water;
    waterTop.visible = water;

    if (shapeChanged) {
      geology = makeGeology(id, progress);
      mats.stage.value = id === 'co-conv' ? geology.dip : geology.p;
      for (let row = 0; row < ROWS; row++) {
        const z = zAt(row);
        for (let col = 0; col < COLS; col++) {
          const x = xAt(col), index = row * COLS + col;
          const y = geology.surface(x, z, reliefGrid[index]);
          top[index] = y;
          base[index] = geology.base(x, z, y);
          slab[index] = geology.slab(x, z);
          landPosition.setXYZ(index, x, y, z);
        }
      }
      landPosition.needsUpdate = true;
      terrain.computeVertexNormals();
    }

    if (shapeChanged || seaChanged || previous?.water !== water || previous?.activity !== activity) {
      for (let i = 0; i < COUNT; i++) {
        const x = xAt(i % COLS), z = zAt(Math.floor(i / COLS));
        const y = top[i];
        const detail = reliefGrid[i].grain;
        const depth = seaLevel - y;
        color.copy(lowland).lerp(plateau, smooth(0.55, 2.55, y + detail * 1.8));
        color.lerp(exposedRock, smooth(2.25, 4.2, y + detail * 1.8));
        if (id === 'cc-conv') color.lerp(snow, smooth(3.28, 4.23, y + detail * 1.8));
        seabed.copy(ocean).lerp(abyss, smooth(0.1, 3.6, depth));
        if (id === 'oo-div') {
          const axis = x - ridgeAxis(z);
          const angle = Math.abs(axis) * (3.1 - geology.p * 1.65);
          const stripe = smooth(-0.08, 0.51, Math.cos(angle));
          seabed.lerp(ridgeStripe, stripe * smooth(0.35, 0.85, progress) * 0.62);
          seabed.lerp(ridgeStripeLit, (1 - smooth(0.16, 0.67, Math.abs(axis))) * geology.p * Number(activity));
        }
        color.lerp(seabed, smooth(-0.22, 0.32, depth) * (water ? 1 : 0.9));
        color.multiplyScalar(0.96 + detail * 0.36);
        landColor.setXYZ(i, color.r, color.g, color.b);
      }
      landColor.needsUpdate = true;
    }

    if (seaChanged) {
      for (let i = 0; i < waterPlane.count; i++) waterPlane.setY(i, seaLevel);
      waterPlane.needsUpdate = true;
    }

    if (shapeChanged || clipChanged || seaChanged) {
      let point = 0;
      const write = (x: number, z: number, i: number, j = i, fraction = 0) => {
        const upper = lerp(top[i], top[j], fraction);
        const lower = lerp(base[i], base[j], fraction);
        const hinge = lerp(slab[i], slab[j], fraction);
        sectionPosition.setXYZ(point, x, upper, z);
        sectionPosition.setXYZ(point + 1, x, FLOOR, z);
        strata.setXYZ(point, upper, lower, hinge);
        strata.setXYZ(point + 1, upper, lower, hinge);
        waterPosition.setXYZ(point, x, seaLevel, z);
        waterPosition.setXYZ(point + 1, x, Math.min(upper, seaLevel), z);
        point += 2;
      };

      // Sample the edges and the diagonal of each clipped triangle, so the cap seals the terrain.
      const row = Math.min(ROWS - 2, Math.floor((cut + HALF_DEPTH) * (ROWS - 1) / (2 * HALF_DEPTH)));
      const fraction = (cut - zAt(row)) / (zAt(row + 1) - zAt(row));
      for (let col = 0; col < COLS; col++) {
        const i = row * COLS + col;
        write(xAt(col), cut, i, i + COLS, fraction);
        if (col < COLS - 1) write(lerp(xAt(col + 1), xAt(col), fraction), cut, i + 1, i + COLS, fraction);
      }
      for (let col = 0; col < COLS; col++) write(xAt(col), -HALF_DEPTH, col);
      for (const col of [0, COLS - 1]) {
        for (let i = 0; i < ROWS; i++) write(xAt(col), zAt(i), i * COLS + col);
      }
      sectionPosition.needsUpdate = true;
      waterPosition.needsUpdate = true;
      strata.needsUpdate = true;
    }
    previous = options;
    return geology;
  }

  const dispose = () => {
    for (const mesh of [surface, section, waterWalls, waterTop]) mesh.geometry.dispose();
    mats.land.dispose();
    mats.section.dispose();
    mats.water.dispose();
  };

  return { group, update, dispose, time: mats.time, cut: mats.cut };
}
