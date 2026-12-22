import * as THREE from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';

// ============ 梯度噪声(Three.js 官方 ImprovedNoise) ============
const _noise = new ImprovedNoise();

/** 单次梯度噪声: -1..1 */
export function grad(x: number, y: number, seed = 0): number {
  return _noise.noise(x, y, seed * 13.77);
}

/** 分形叠加(fBm): 多层频率,产生自然的地貌起伏 */
export function fbm(x: number, y: number, octaves = 5, seed = 0): number {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += grad(x * freq, y * freq, seed + i * 3.7) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;                 // -1..1
}

/** 山脊噪声: 取绝对值反转,产生尖锐分叉的山脊线(这是"像山"的关键) */
export function ridged(x: number, y: number, octaves = 5, seed = 0): number {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(grad(x * freq, y * freq, seed + i * 5.3));
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;                 // 0..1
}

// ============ 综合地形场 ============

export type TerrainParams = {
  seed?: number;
  /** 山脉强度 0..1 */
  mountBias?: number;
  /** 板块宽/深(用于把噪声归一化到板块尺度) */
  plateW: number;
  plateD: number;
  /** 是否大陆(大陆偏高、大洋偏低) */
  land?: boolean;
  /** 海沟/裂谷等下陷强度 */
  dip?: number;
};

/**
 * 生成一块板块的地形高度场:
 *   大陆基底(低频) + 山脉带(ridged,分叉山脊) + 细节(高频) + 海岸衰减
 * 局部坐标,原点在板块中心;返回 Y 高度。
 */
export function makeTerrainField(p: TerrainParams) {
  const {
    seed = 0, mountBias = 0.55, plateW, plateD, land = true, dip = 0,
  } = p;
  const sx = 2.1 / plateW;    // 归一化:让噪声频率与板块尺寸相关
  const sz = 1.5 / plateD;

  return (x: number, z: number): number => {
    const u = x * sx + seed * 11.31;
    const v = z * sz + seed * 7.17;

    // ① 大陆基底: 决定大格局(高原/盆地)
    const base = fbm(u * 0.62, v * 0.62, 4, seed) * (land ? 0.5 : 0.28);

    // ② 山脉带: ridged 造脊线 → 会分叉、蜿蜒,而不是圆包
    const mask = Math.max(0, fbm(u * 1.05 + 40, v * 1.05, 3, seed + 2)) * mountBias;
    const ridge = ridged(u * 2.5, v * 2.5, 5, seed + 5) * mask;

    // ③ 细节: 中高频,岩石颗粒感
    const detail = fbm(u * 6.5, v * 6.5, 4, seed + 9) * 0.15;

    // ④ 板块内下陷(海沟/裂谷等,由调用方给强度)
    const dipTerm = dip * Math.exp(-((x / (plateW * 0.12)) ** 2));

    let h = base * 0.78 + ridge * 0.95 + detail - dipTerm;

    // ⑤ 海岸衰减: 靠近板块外缘自然降低(避免出现"垂直切边")
    const ex = Math.abs(x) / (plateW / 2);
    const ez = Math.abs(z) / (plateD / 2);
    const edge = Math.max(ex, ez);
    if (edge > 0.82) {
      const k = Math.min(1, (edge - 0.82) / 0.18);
      h *= 1 - k * k * 0.55;
      h -= k * 0.1;
    }

    if (!land) h -= 0.45;          // 洋壳整体低
    return h;
  };
}

/** 兼容旧接口:按多峰参数生成山体(内部改用噪声地形) */
export type MountainParams = {
  peaks: { x: number; y: number; w: number }[];
  scale: number;
  ridgeWidth: number;
  seed?: number;
};

export function mountainHeight(p: MountainParams) {
  const { peaks, scale, ridgeWidth, seed = 0 } = p;
  const halfW = ridgeWidth / 2;
  return (x: number, z: number): number => {
    // 峰值包络(决定山体的整体轮廓)
    let env = 0;
    for (const pk of peaks) {
      const d = x - pk.x;
      env += pk.y * Math.exp(-((d / pk.w) ** 2));
    }
    if (env < 0.001) return 0;

    const u = x * 1.25 + seed * 3.3;
    const v = z * 0.85 + seed * 2.7;
    // 山脊骨架 + 分叉
    const spine = ridged(u * 1.5, v * 1.1, 5, seed) * 0.9 + 0.28;
    // 中频凹凸(沟谷)
    const gully = fbm(u * 3.4, v * 2.8, 4, seed + 6) * 0.3;
    // 细节
    const grain = fbm(u * 9, v * 7, 3, seed + 12) * 0.1;

    const ax = Math.abs(x);
    const inRange = ax <= halfW ? 1 : Math.max(0, 1 - (ax - halfW) / 1.5);
    const edge = Math.min(1, env / (scale * 0.5)) * inRange;

    return Math.max(0, (env * spine + env * gully * 0.5 + grain * env * 0.3) * edge);
  };
}

// ============ 岩石纹理(程序生成,离线可用) ============

export type RockTextures = { map: THREE.Texture; normalMap: THREE.Texture };

export function makeRockTextures(
  baseColor: [number, number, number],
  size = 512,
  seed = 0,
): RockTextures {
  // ---- 高度场(用于法线) ----
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 8, ny = (y / size) * 8;
      const grain = fbm(nx * 3.1, ny * 3.1, 4, seed) * 0.5 + 0.5;
      const fine = fbm(nx * 13, ny * 13, 3, seed + 7) * 0.5 + 0.5;
      const crack = Math.abs(ridged(nx * 5.5, ny * 5.5, 3, seed + 21) - 0.5) * 0.5 + 0.5;
      h[y * size + x] = grain * 0.55 + fine * 0.25 + crack * 0.2;
    }
  }

  // ---- 颜色贴图 ----
  const cCol = document.createElement('canvas');
  cCol.width = cCol.height = size;
  const cx = cCol.getContext('2d')!;
  const img = cx.createImageData(size, size);
  const [br, bg, bb] = baseColor;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = h[y * size + x];
      const shade = 0.66 + v * 0.66;
      const warm = (v - 0.5) * 20;
      const i = (y * size + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, br * shade + warm));
      img.data[i + 1] = Math.max(0, Math.min(255, bg * shade + warm * 0.7));
      img.data[i + 2] = Math.max(0, Math.min(255, bb * shade + warm * 0.35));
      img.data[i + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4.5, 2.4);
  map.colorSpace = THREE.SRGBColorSpace;

  // ---- 法线贴图 ----
  const cNrm = document.createElement('canvas');
  cNrm.width = cNrm.height = size;
  const nctx = cNrm.getContext('2d')!;
  const nimg = nctx.createImageData(size, size);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = h[y * size + ((x - 1 + size) % size)];
      const xr = h[y * size + ((x + 1) % size)];
      const yu = h[((y - 1 + size) % size) * size + x];
      const yd = h[((y + 1) % size) * size + x];
      let nx = (xl - xr) * strength;
      let ny = (yu - yd) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      nimg.data[i] = (nx * 0.5 + 0.5) * 255;
      nimg.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nimg.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nimg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);
  const normalMap = new THREE.CanvasTexture(cNrm);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(4.5, 2.4);

  return { map, normalMap };
}

let rockCache: RockTextures | null = null;
export function getRockTextures(): RockTextures {
  if (!rockCache) rockCache = makeRockTextures([176, 142, 96], 512, 3);
  return rockCache;
}
