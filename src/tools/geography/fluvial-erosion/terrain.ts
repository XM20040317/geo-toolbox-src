import * as THREE from 'three';

export const columns = 81;
export const rows = 97;
export const width = 10;
export const length = 12;
export const cell = width / (columns - 1);
export const count = columns * rows;
export const xAt = (i: number) => (i % columns) * cell - width / 2;
export const zAt = (i: number) => Math.floor(i / columns) * cell - length / 2;
export const mix = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const smooth = THREE.MathUtils.smoothstep;

export function grain(x: number, z: number) {
  return Math.sin(10.7 * x + 4.3 * z) * Math.cos(9.1 * z - 3.8 * x)
    + 0.45 * Math.cos(24.5 * x - 19.3 * z);
}

export function sample(values: Float32Array, x: number, z: number) {
  const gx = clamp((x + width / 2) / cell, 0, columns - 1.001);
  const gz = clamp((z + length / 2) / cell, 0, rows - 1.001);
  const i = Math.floor(gx) + Math.floor(gz) * columns;
  const u = gx % 1;
  const v = gz % 1;
  return mix(mix(values[i], values[i + 1], u), mix(values[i + columns], values[i + columns + 1], u), v);
}

export function terrainGeometry() {
  const geometry = new THREE.PlaneGeometry(width, length, columns - 1, rows - 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return geometry;
}

const perimeter = [
  ...Array.from({ length: columns }, (_, i) => i),
  ...Array.from({ length: rows - 1 }, (_, i) => (i + 2) * columns - 1),
  ...Array.from({ length: columns - 1 }, (_, i) => count - 2 - i),
  ...Array.from({ length: rows - 2 }, (_, i) => count - (i + 2) * columns),
];
const strata = [new THREE.Color('#978269'), new THREE.Color('#b69a75'),
  new THREE.Color('#846951'), new THREE.Color('#65594c')];

export function terrainBlock(group: THREE.Group) {
  const surface = terrainGeometry();
  const top = new THREE.Mesh(surface, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
  const wall = new THREE.BufferGeometry();
  const bands = strata.length;
  const wallWidth = perimeter.length;
  const faces: number[] = [];
  const wallPositions = new THREE.Float32BufferAttribute(new Float32Array((bands + 1) * wallWidth * 3), 3);
  const wallColors = new THREE.Float32BufferAttribute(new Float32Array((bands + 1) * wallWidth * 3), 3);
  for (let band = 0; band <= bands; band++) {
    perimeter.forEach((i, j) => {
      const a = band * wallWidth + j;
      const c = strata[Math.min(band, bands - 1)];
      const variation = 1 + 0.10 * grain(xAt(i), zAt(i));
      wallColors.setXYZ(a, c.r * variation, c.g * variation, c.b * variation);
      if (band === bands) return;
      const b = band * wallWidth + (j + 1) % wallWidth;
      faces.push(a, b, a + wallWidth, b, b + wallWidth, a + wallWidth);
    });
  }
  wall.setAttribute('position', wallPositions);
  wall.setAttribute('color', wallColors);
  wall.setIndex(faces);
  const sides = new THREE.Mesh(wall, new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, side: THREE.DoubleSide,
  }));
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, 0.16, length + 0.16),
    new THREE.MeshStandardMaterial({ color: '#344846', roughness: 0.9 }),
  );
  plinth.position.y = -1.43;
  top.frustumCulled = false;
  sides.frustumCulled = false;
  group.add(plinth, sides, top);

  return (heights: Float32Array, colorAt: (i: number) => THREE.Color) => {
    const positions = surface.getAttribute('position');
    const colors = surface.getAttribute('color');
    for (let i = 0; i < count; i++) {
      positions.setY(i, heights[i]);
      const color = colorAt(i);
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    positions.needsUpdate = true;
    colors.needsUpdate = true;
    surface.computeVertexNormals();
    perimeter.forEach((i, j) => {
      for (let band = 0; band <= bands; band++) {
        const fraction = band / bands;
        const y = mix(heights[i], -1.35, Math.pow(fraction, 0.78));
        wallPositions.setXYZ(band * wallWidth + j, xAt(i), y, zAt(i));
      }
    });
    wallPositions.needsUpdate = true;
    wall.computeVertexNormals();
  };
}

export function lightDiorama(scene: THREE.Scene) {
  scene.background = new THREE.Color('#e4ece8');
  const sun = new THREE.DirectionalLight('#fff1d4', 2.25);
  sun.position.set(-4, 9, 1);
  const fill = new THREE.DirectionalLight('#c6e8f2', 0.85);
  fill.position.set(5, 2, -5);
  scene.add(new THREE.HemisphereLight('#eff9ff', '#797259', 2), sun, fill);
  const grid = new THREE.GridHelper(190, 190, '#9bafa6', '#c8d6cf');
  grid.position.y = -1.53;
  scene.add(grid);
  scene.fog = new THREE.Fog('#e4ece8', 22, 45);
}
