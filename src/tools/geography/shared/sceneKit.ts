import * as THREE from 'three';

/** Dispose every geometry, material and texture below a Three.js object. */
export function disposeObject3D(root: THREE.Object3D) {
  root.removeFromParent();
  root.traverse((object) => {
    const holder = object as THREE.Mesh & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    holder.geometry?.dispose();
    const materials = holder.material
      ? (Array.isArray(holder.material) ? holder.material : [holder.material])
      : [];
    for (const material of materials) {
      for (const key of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap'] as const) {
        const texture = (material as unknown as Record<string, unknown>)[key];
        if (texture instanceof THREE.Texture) texture.dispose();
      }
      material.dispose();
    }
  });
}

/** Small deterministic PRNG so particle layouts stay stable between renders. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export interface LabelOptions {
  color?: string;
  background?: string;
  border?: string;
  fontSize?: number;
  height?: number;
  depthTest?: boolean;
  opacity?: number;
}

/** Create a crisp Chinese text label as a billboard sprite. */
export function makeLabelSprite(text: string, options: LabelOptions = {}) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return null;
  const fontSize = options.fontSize ?? 44;
  const paddingX = 20;
  const paddingY = 12;
  const font = `600 ${fontSize}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif`;
  context.font = font;
  const textWidth = Math.ceil(context.measureText(text).width);
  canvas.width = Math.max(8, textWidth + paddingX * 2);
  canvas.height = fontSize + paddingY * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (options.background) {
    const radius = Math.min(18, canvas.height / 2);
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(canvas.width - radius, 0);
    ctx.quadraticCurveTo(canvas.width, 0, canvas.width, radius);
    ctx.lineTo(canvas.width, canvas.height - radius);
    ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - radius, canvas.height);
    ctx.lineTo(radius, canvas.height);
    ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.fillStyle = options.background;
    ctx.fill();
    if (options.border) {
      ctx.strokeStyle = options.border;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.fillStyle = options.color ?? '#ffffff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: options.depthTest ?? false,
    opacity: options.opacity ?? 1,
  });
  const sprite = new THREE.Sprite(material);
  const height = options.height ?? 0.34;
  sprite.scale.set(height * canvas.width / canvas.height, height, 1);
  sprite.renderOrder = 30;
  return sprite;
}

/** A flat-shaded arrow aligned with +Y starting at the origin. */
export function makeArrowMesh(color: THREE.ColorRepresentation, length = 0.7, radius = 0.055, opacity = 1) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
  const shaftLength = length * 0.66;
  const headLength = length - shaftLength;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, shaftLength, 10), material);
  shaft.position.y = shaftLength / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.15, headLength, 12), material);
  head.position.y = shaftLength + headLength / 2;
  group.add(shaft, head);
  return group;
}

/** Build a prism from a 2D polygon in the XY plane, extruded symmetrically along Z. */
export function prismGeometry(points: readonly (readonly [number, number])[], depth: number) {
  const positions: number[] = [];
  const half = depth / 2;
  const pushTriangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const front = points.map(([x, y]) => new THREE.Vector3(x, y, half));
  const back = points.map(([x, y]) => new THREE.Vector3(x, y, -half));
  for (let i = 1; i < points.length - 1; i++) {
    pushTriangle(front[0], front[i], front[i + 1]);
    pushTriangle(back[0], back[i + 1], back[i]);
  }
  for (let i = 0; i < points.length; i++) {
    const next = (i + 1) % points.length;
    pushTriangle(front[i], back[i], back[next]);
    pushTriangle(front[i], back[next], front[next]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Soft circular sprite texture for particle points. */
export function makeDotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Smooth 0..1 step. */
export function smoothstep(edge0: number, edge1: number, value: number) {
  const t = THREE.MathUtils.clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
