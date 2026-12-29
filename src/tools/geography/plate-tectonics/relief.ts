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
