import * as THREE from 'three';
import type { PlanetId } from './planetData';

const palettes: Record<PlanetId | 'sun', [number[], number[]]> = {
  sun: [[205, 73, 13], [255, 224, 104]],
  mercury: [[81, 70, 65], [186, 173, 154]],
  venus: [[166, 110, 59], [255, 229, 178]],
  earth: [[14, 56, 117], [49, 119, 178]],
  mars: [[99, 48, 34], [222, 135, 81]],
  jupiter: [[137, 84, 67], [248, 216, 184]],
  saturn: [[161, 130, 91], [241, 216, 158]],
  uranus: [[71, 148, 164], [180, 242, 234]],
  neptune: [[33, 69, 144], [111, 175, 232]],
};

export function planetTexture(id: PlanetId | 'sun') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const [dark, light] = palettes[id];
  for (let y = 0; y < canvas.height; y++) {
    const v = y / (canvas.height - 1);
    const phi = Math.PI * v;
    for (let x = 0; x < canvas.width; x++) {
      const u = x / canvas.width;
      const angle = u * Math.PI * 2;
      const a = Math.sin(phi) * Math.cos(angle), b = Math.sin(phi) * Math.sin(angle), c = Math.cos(phi);
      const broad = Math.sin(8 * a + 3 * c) * Math.cos(9 * b - 7 * c) + 0.38 * Math.sin(18 * b + 12 * a + 13 * c);
      const fine = Math.sin(46 * a + 28 * b) * Math.cos(40 * b - 32 * c);
      const cloud = Math.sin(35 * v + 1.8 * broad) + 0.45 * Math.cos(67 * v + 4 * a + b);
      let t = 0.54 + 0.19 * broad + 0.13 * fine;
      let override: number[] | null = null;

      switch (id) {
        case 'sun':
          t = 0.59 + 0.28 * Math.sin(66 * a + 57 * b + 36 * c + 2 * broad) * Math.cos(75 * c - 39 * b) + 0.19 * broad;
          break;
        case 'jupiter':
        case 'saturn':
          t = 0.58 + 0.24 * Math.sin((id === 'jupiter' ? 49 : 69) * v + broad * 0.66) + 0.105 * cloud;
          if (id === 'jupiter' && ((u - 0.58) / 0.07) ** 2 + ((v - 0.64) / 0.052) ** 2 < 1 + 0.12 * broad) {
            override = [182 + 39 * t, 76 + 62 * t, 52 + 56 * t];
          }
          break;
        case 'uranus':
        case 'neptune':
          t = 0.68 + (id === 'uranus' ? 0.065 : 0.14) * cloud + 0.15 * c;
          break;
        case 'venus':
          t = 0.55 + 0.21 * cloud + 0.1 * broad;
          break;
        case 'earth':
          if (broad > 0.25 + Math.abs(c) * 0.35) override = [56 + 77 * t, 86 + 69 * t, 49 + 34 * t];
          if (Math.abs(c) > 0.94 + 0.025 * broad || cloud + 0.7 * fine > 1.32) override = [208, 227, 239];
          break;
        case 'mars':
          if (Math.abs(c) > 0.985 + 0.008 * broad) override = [221, 207, 198];
          break;
      }
      const i = (y * canvas.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) image.data[i + channel] = override?.[channel] ?? THREE.MathUtils.lerp(dark[channel], light[channel], t);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function solarGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255, 244, 187, 1)');
  gradient.addColorStop(0.28, 'rgba(255, 191, 85, 0.75)');
  gradient.addColorStop(0.49, 'rgba(255, 126, 32, 0.23)');
  gradient.addColorStop(1, 'rgba(241, 67, 21, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false }));
}
