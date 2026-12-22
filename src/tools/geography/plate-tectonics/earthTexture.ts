import * as THREE from 'three';
import { globeLine } from '../shared/globeOverlays';
import { PLATES, PLATE_BOUNDARIES, SEISMIC_ZONES } from './plates';

export function makePlateTint(highlight: string | null) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Plate tint requires a 2D canvas context.');
  for (const plate of PLATES) {
    context.fillStyle = plate.color;
    context.globalAlpha = highlight === plate.id ? 0.72 : 0.27;
    for (const ring of plate.polygons) {
      context.beginPath();
      ring.forEach(([lon, lat], index) => {
        const x = (lon + 180) / 360 * canvas.width;
        const y = (90 - lat) / 180 * canvas.height;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
      context.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function densify(line: number[][]) {
  const points = [];
  for (let i = 1; i < line.length; i++) {
    const [lon, lat] = line[i - 1];
    const [nextLon, nextLat] = line[i];
    const delta = THREE.MathUtils.euclideanModulo(nextLon - lon + 180, 360) - 180;
    const steps = Math.max(1, Math.ceil(Math.hypot(delta, nextLat - lat) / 2));
    for (let j = 0; j < steps; j++) {
      points.push({ lat: lat + (nextLat - lat) * j / steps, lon: lon + delta * j / steps });
    }
  }
  const [lon, lat] = line[line.length - 1];
  points.push({ lat, lon });
  return points;
}

export function makePlateBoundaries() {
  const group = new THREE.Group();
  for (const boundary of PLATE_BOUNDARIES) {
    for (const line of boundary.lines) group.add(globeLine(densify(line), 0xffde9e));
  }
  return group;
}

export function makeBeltLines() {
  const group = new THREE.Group();
  for (const line of SEISMIC_ZONES) group.add(globeLine(densify(line), 0xff7154, 0.95, 1.012));
  return group;
}
