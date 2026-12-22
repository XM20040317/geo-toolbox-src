import * as THREE from 'three';
import { earthTextureUrl } from '../../../engines/three/earthShader';
import { makeDotTexture, makeLabelSprite, seededRandom } from '../shared/sceneKit';

export function createEarth(radius: number, renderer?: THREE.WebGLRenderer) {
  const material = new THREE.MeshStandardMaterial({ color: 0x3d7cb5, roughness: 0.78, metalness: 0.02 });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), material);
  let cancelled = false;
  let loaded: THREE.Texture | null = null;
  new THREE.TextureLoader().load(earthTextureUrl('day'), (texture) => {
    if (cancelled) {
      texture.dispose();
      return;
    }
    texture.colorSpace = THREE.SRGBColorSpace;
    if (renderer) texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    loaded = texture;
    material.map = texture;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  }, undefined, () => {
    // Keep the blue material fallback if the local texture is unavailable.
  });
  return {
    mesh,
    material,
    cancel() {
      cancelled = true;
      loaded?.dispose();
    },
  };
}

function makeMoonTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#cfcdc7');
    gradient.addColorStop(0.5, '#adaaa4');
    gradient.addColorStop(1, '#c8c5bf');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 512, 256);
    const random = seededRandom(731);
    context.fillStyle = 'rgba(92, 95, 106, 0.42)';
    for (let i = 0; i < 16; i++) {
      const x = random() * 512;
      const y = 25 + random() * 206;
      const rx = 18 + random() * 52;
      const ry = 9 + random() * 26;
      context.beginPath();
      context.ellipse(x, y, rx, ry, random() * Math.PI, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < 110; i++) {
      const x = random() * 512;
      const y = random() * 256;
      const r = 1 + random() * 6;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fillStyle = 'rgba(88, 86, 88, 0.38)';
      context.fill();
      context.beginPath();
      context.arc(x - r * 0.25, y - r * 0.25, r * 0.72, 0, Math.PI * 2);
      context.fillStyle = 'rgba(222, 220, 214, 0.22)';
      context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createMoon(radius: number) {
  const material = new THREE.MeshStandardMaterial({
    map: makeMoonTexture(), color: 0xffffff, roughness: 0.95, metalness: 0,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), material);
}

export function makeGlowSprite(color: number, scale: number, opacity: number) {
  const material = new THREE.SpriteMaterial({
    map: makeDotTexture(), color, transparent: true, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(scale);
  return sprite;
}

export function createSun(radius: number) {
  const group = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 20),
    new THREE.MeshBasicMaterial({ color: 0xffdd7a }),
  );
  const halo = makeGlowSprite(0xffc65a, radius * 6.4, 0.55);
  group.add(disc, halo);
  return { group, disc, halo };
}

export function makeStarfield(count = 320) {
  const random = seededRandom(1601);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    const radius = 30 + random() * 18;
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xb5d4ff, size: 0.16, transparent: true, opacity: 0.62, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function orbitRing(radius: number, color: number, opacity: number) {
  const points = Array.from({ length: 129 }, (_, i) => {
    const angle = (i / 128) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * radius, 0, -Math.sin(angle) * radius);
  });
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points.slice(0, 128)),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
}

export function sceneLabel(text: string, accent: string, height = 0.28) {
  return makeLabelSprite(text, {
    background: 'rgba(5,15,32,0.8)', border: accent, color: '#eaf6ff', height,
  });
}
