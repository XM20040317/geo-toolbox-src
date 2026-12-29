import * as THREE from 'three';
import { subductionHeight } from './slab';

type Rock = 'continental' | 'oceanic' | 'coast';
const textures = new Map<Rock, THREE.CanvasTexture>();
const continental = [[226, 183, 128], [187, 128, 89], [216, 162, 123], [161, 109, 100], [101, 78, 73]];
const oceanic = [[178, 151, 112], [77, 91, 102], [61, 76, 85], [96, 104, 96], [101, 78, 73]];

export function strataTexture(rock: Rock) {
  const cached = textures.get(rock);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(canvas.width, canvas.height);
  let seed = 724;
  for (let x = 0; x < canvas.width; x++) {
    const u = x / canvas.width;
    const wave = Math.sin(u * 30) * 0.025 + Math.sin(u * 58 + 0.5) * 0.012;
    const blend = rock === 'coast' ? THREE.MathUtils.smoothstep(u, 0.43, 0.57) : Number(rock === 'oceanic');
    for (let y = 0; y < canvas.height; y++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const depth = y / canvas.height;
      const bedding = depth + wave * Math.sin(depth * Math.PI);
      const layer = bedding < 0.14 ? 0 : bedding < 0.24 ? 1 : bedding < 0.41 ? 2 : bedding < 0.63 ? 3 : 4;
      const grain = ((seed >>> 24) / 255 - 0.5) * 32;
      const laminae = Math.sin(bedding * 390 + Math.sin(u * 88)) * (layer < 3 ? 8 : 3);
      const flecks = seed % 27 === 0 ? 26 : 0;
      const offset = (y * canvas.width + x) * 4;
      for (let c = 0; c < 3; c++) {
        image.data[offset + c] = THREE.MathUtils.lerp(continental[layer][c], oceanic[layer][c], blend)
          + grain + laminae + flecks;
      }
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  textures.set(rock, texture);
  return texture;
}

export function makeAsthenosphere() {
  const material = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec2 section;
      void main() {
        section = vec2(position.x / 39.0 + position.z * 0.008, position.y / 5.4 + 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float clock;
      varying vec2 section;
      void main() {
        vec2 p = section;
        float warp = sin(p.x * 48.0 + p.y * 5.0) * 0.018;
        vec2 cell = vec2(fract((p.x + warp) * 4.0) - 0.5, (p.y - 0.48) * 0.61);
        float radius = length(cell);
        float angle = atan(cell.y, cell.x);
        float rings = exp(-57.0 * abs(radius - 0.25 + sin(angle * 3.0) * 0.016));
        float flow = 0.5 + 0.5 * sin(angle * 5.0 - clock * 1.9 + sin(p.x * 30.0));
        float grain = sin(p.x * 370.0 + sin(p.y * 180.0) * 2.0) * sin(p.y * 280.0);
        vec3 base = mix(vec3(0.11, 0.023, 0.016), vec3(0.45, 0.102, 0.035), p.y);
        vec3 glow = vec3(0.91, 0.235, 0.052) * (0.17 + 0.83 * flow) * rings;
        gl_FragColor = vec4(base + glow + grain * 0.018, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(37, 5.4, 7.04), material);
  mantle.position.y = -5.7;
  mantle.userData.tick = (time: number) => { material.uniforms.clock.value = time; };
  return mantle;
}

export function addSubductionDetails(group: THREE.Group, slab: { x: number; y: number; length: number; dip: number }, ventY: number) {
  const quakes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb66d, toneMapped: false }), 25);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < quakes.count; i++) {
    const t = (i + 1) / (quakes.count + 2);
    matrix.makeTranslation(slab.x - slab.length * t, slab.y + subductionHeight(t, slab.length, slab.dip)
      + 0.2 + Math.sin(i * 7.2) * 0.15, 3.56 + Math.sin(i * 3) * 0.045);
    quakes.setMatrixAt(i, matrix);
  }
  group.add(quakes);

  for (let i = 0; i < 3; i++) {
    const plume = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.9 - i * 0.22, slab.y - 3.4, 3.555),
      new THREE.Vector3(-5.8 + i * 0.13, -2.6, 3.55),
      new THREE.Vector3(-6.2 - i * 0.22, -0.4, 3.55),
      new THREE.Vector3(-5.5, ventY - 0.65, 3.55),
    ]);
    const material = new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffc785 : 0xf57645, transparent: true, opacity: 0.8, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(plume, 32, 0.045, 6, false), material);
    mesh.userData.tick = (time: number) => { material.opacity = 0.53 + Math.sin(time * 3 + i) * 0.24; };
    group.add(mesh);
  }
}

export function addRidgeFloor(group: THREE.Group, progress: number, heightAt: (x: number, z: number) => number) {
  const bands = [0.12, 0.34, 0.64, 1.17, 1.44, 1.96, 2.35, 2.9, 3.25, 3.52, 3.89];
  const colors = [0xed6c43, 0xbd9982, 0x445d6a];
  const positions = [[], [], []] as number[][];
  for (const side of [-1, 1]) {
    for (let i = 0; i < bands.length; i++) {
      const a = side * (bands[i - 1] ?? 0) * progress;
      const b = side * bands[i] * progress;
      const vertices = positions[i === 0 ? 0 : 1 + i % 2];
      for (let j = 0; j < 60; j++) {
        const z0 = -3.44 + j * 6.88 / 60;
        const z1 = -3.44 + (j + 1) * 6.88 / 60;
        const point = (x: number, z: number) => [x, heightAt(x, z) + 0.045, z];
        vertices.push(...point(a, z0), ...point(a, z1), ...point(b, z0),
          ...point(b, z0), ...point(a, z1), ...point(b, z1));
      }
    }
  }
  for (let i = 0; i < positions.length; i++) {
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions[i], 3));
    const material = new THREE.MeshBasicMaterial({ color: colors[i], side: THREE.DoubleSide,
      toneMapped: i !== 0, transparent: i === 0, opacity: i === 0 ? 0.95 : 1 });
    const mesh = new THREE.Mesh(geometry, material);
    if (i === 0) mesh.userData.tick = (time: number) => { material.opacity = 0.79 + Math.sin(time * 4) * 0.2; };
    group.add(mesh);
  }
}
