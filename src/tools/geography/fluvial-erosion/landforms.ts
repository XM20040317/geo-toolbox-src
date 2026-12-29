import { CatmullRomCurve3, Vector3 } from 'three';
import { cell, clamp, columns, count, grain, mix, rows, smooth, xAt, zAt } from './terrain';

export const landforms = {
  valley: {
    name: '上游 V 形河谷',
    summary: '坡陡、流急，河流下切加深谷底。急流跌水处的侵蚀也可使陡坎向上游退移。',
    stages: ['浅谷与跌水', '谷底下切、陡坎后退', '狭深的 V 形谷'],
  },
  meander: {
    name: '曲流与牛轭湖',
    summary: '主流线偏向弯道外侧的凹岸，冲出陡岸。内侧凸岸流速较慢，泥沙堆成边滩。',
    stages: ['曲流摆动、河颈缩窄', '洪水切穿河颈', '旧河道封口，形成牛轭湖'],
  },
  fan: {
    name: '出山口冲积扇',
    summary: '水流出山后坡度骤减，向扇面散开。粗砾先沉积在扇顶附近，细沙沿分流输往扇缘。',
    stages: ['出山口开始堆积', '分流向扇缘扩展', '冲积扇形成、颗粒分选'],
  },
  delta: {
    name: '河口三角洲',
    summary: '河流入海后流速降低，受海水顶托和混合影响，泥沙沉积成河口沙坝。分汊绕过沙坝，陆地渐向海推进。',
    stages: ['河流入海减速', '河口沙坝增长、河道分汊', '三角洲平原向海推进'],
  },
} as const;
export type Landform = keyof typeof landforms;
export const landformIds = Object.keys(landforms) as Landform[];

export function phase(kind: Landform, progress: number) {
  if (kind === 'meander') return progress < 0.55 ? 0 : progress < 0.77 ? 1 : 2;
  return progress < 0.34 ? 0 : progress < 0.72 ? 1 : 2;
}

type Waypoint = [x: number, z: number];
export type StreamPoint = { x: number; z: number; dx: number; dz: number; width: number; level: number };
export const streamSteps = 72;

function stream(path: Waypoint[], width: (t: number) => number, level: (z: number) => number, speed: number,
  start = 0, end = 1) {
  const curve = new CatmullRomCurve3(path.map(([x, z]) => new Vector3(x, 0, z)));
  const points = Array.from({ length: streamSteps + 1 }, (_, i): StreamPoint => {
    const t = mix(start, end, i / streamSteps);
    const { x, z } = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    return { x, z, dx: tangent.x, dz: tangent.z, width: width(i / streamSteps), level: level(z) };
  });
  return { points, speed };
}

const branch = (x: number, z: number, p: number): Waypoint[] =>
  [[0, z], [x * 0.20, mix(z, 6, 0.27)], [x * 0.50, mix(z, 6, 0.56)], [x * p, 6.04]];

export function rivers(kind: Landform, progress: number) {
  if (kind === 'valley') {
    const fall = mix(-1.0, -3.9, progress);
    const level = (z: number) => 0.08 + 0.071 * (6 - z) + 0.62 * (1 - smooth(z, fall - 0.35, fall + 0.35));
    return [stream([[0, -6.2], [-0.55, -3], [0.18, 0], [-0.2, 2.6], [0.45, 6.2]],
      (t) => 0.26 + 0.10 * t, level, 1.35)];
  }
  if (kind === 'meander') {
    const level = (z: number) => 0.135 - z * 0.008;
    const neck = mix(1.45, 0.48, smooth(progress, 0, 0.59));
    const lobe = mix(1.44, 3.53, smooth(progress, 0, 0.62));
    const seal = 0.17 * smooth(progress, 0.62, 0.83);
    const cutoff = smooth(progress, 0.53, 0.69);
    const entry: Waypoint = [-1.25, -neck];
    const exit: Waypoint = [-1.08, neck];
    const elbow: Waypoint[] = [entry, [0.13, -1.36], [lobe * 0.78, -1.76], [lobe, -0.23],
      [lobe * 0.82, 1.54], [0.12, 1.63], exit];
    return [
      stream([[-2.4, -6.2], [-2.6, -4.4], [-2.03, -2.65], entry], () => 0.36, level, 0.76),
      stream(elbow, (t) => mix(0.34, 0.39, Math.sin(t * Math.PI))
        * mix(1, 0.23 + 0.77 * smooth(Math.min(t, 1 - t), 0, 0.082), seal / 0.17),
      level, 0.84 * (1 - cutoff), seal, 1 - seal),
      stream([exit, [-1.76, 2.65], [-1.62, 4.45], [-0.34, 6.2]], () => 0.36, level, 0.74),
      stream([entry, [-1.26, 0], exit], () => 0.36 * cutoff, level, 0.86 * cutoff),
    ];
  }
  if (kind === 'fan') {
    const level = (z: number) => 0.07 + 0.094 * (6 - z) + 0.25 * (1 - smooth(z, -3.4, -2.4));
    const spread = mix(0.61, 1, progress);
    const feeder = stream([[-0.36, -6.2], [-0.28, -4.9], [0, -3.07]], () => 0.31, level, 1.05);
    return [feeder, ...[-4.4, -1.47, 0.87, 3.9].map((x, i) =>
      stream(branch(x, -3.07, spread), (t) => (0.19 - t * 0.087) * (i === 1 ? 1.36 : spread),
        level, 0.54 - 0.055 * i))];
  }
  const mouth = mix(-0.8, 4.0, progress);
  const level = (z: number) => Math.max(0.08, 0.08 + (mouth - z) * 0.015);
  const split = mix(-1.1, -2.05, progress);
  const feeder = stream([[-1.04, -6.17], [-0.68, -4], [0, split]], () => 0.52, level, 0.62);
  return [feeder, ...[-3.3, -0.85, 1.26, 3.65].map((x, i) =>
    stream([[0, split], [x * 0.36, mix(split, mouth, 0.49)], [x * 0.89, mouth - 0.16],
      [x, Math.max(mouth + 0.9, 0.8)]], (t) => mix(0.33, 0.13 + i * 0.012, t),
    level, 0.43 - i * 0.041))];
}

export function riverTerrain(kind: Landform, progress: number, channels: ReturnType<typeof rivers>) {
  // Stamp only the cells within reach of each stream segment.
  const edge = new Float32Array(count).fill(1.8);
  const levels = new Float32Array(count);
  for (const { points } of channels) {
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1];
      const b = points[j];
      if (a.width < 0.02) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const squaredLength = dx * dx + dz * dz;
      const box = Math.max(a.width, b.width) + 1.8;
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - box + 5) / cell));
      const x1 = Math.min(columns - 1, Math.ceil((Math.max(a.x, b.x) + box + 5) / cell));
      const z0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - box + 6) / cell));
      const z1 = Math.min(rows - 1, Math.ceil((Math.max(a.z, b.z) + box + 6) / cell));
      for (let iz = z0; iz <= z1; iz++) {
        for (let ix = x0; ix <= x1; ix++) {
          const i = iz * columns + ix;
          const px = ix * cell - 5 - a.x;
          const pz = iz * cell - 6 - a.z;
          const t = clamp((px * dx + pz * dz) / squaredLength, 0, 1);
          const distance = Math.hypot(px - t * dx, pz - t * dz) - mix(a.width, b.width, t);
          if (distance < edge[i]) {
            edge[i] = distance;
            levels[i] = mix(a.level, b.level, t);
          }
        }
      }
    }
  }
  const heights = new Float32Array(count);
  const deposits = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = xAt(i);
    const z = zAt(i);
    const texture = grain(x, z);
    const ridge = 0.55 + 0.22 * Math.cos(1.85 * z + 0.9 * x) + 0.15 * Math.sin(2.9 * x - z);
    let base = 0.23 + 0.023 * texture + 0.055 * Math.sin(x * 2 + z) * Math.cos(z * 1.45);
    if (kind === 'valley') {
      const relief = 0.65 + 0.8 * progress;
      base += 0.072 * (6 - z) + relief * Math.pow(Math.abs(x) + 0.2, 0.61) * (0.72 + 0.62 * ridge);
    } else if (kind === 'meander') {
      deposits[i] = (1 - smooth(Math.abs(x - mix(0.6, 2.3, progress)), 0.1, 1.25))
        * (1 - smooth(Math.abs(z), 0.5, 2)) * smooth(edge[i], -0.15, 0.19);
      base = mix(base, 0.18 + 0.02 * texture, deposits[i]);
    } else if (kind === 'fan') {
      const radius = Math.hypot(x, z + 3.07);
      const sector = 1 - smooth(Math.abs(x) / Math.max(0.16, z + 3.07), 0.37, 0.88);
      deposits[i] = smooth(z, -3.7, -3.03) * sector * (1 - smooth(radius, 3, 6.1 + progress * 4.1));
      const mountains = 1 - smooth(z + 0.44 * Math.sin(x * 1.35), -4.05, -1.65);
      base += mountains * Math.pow(Math.abs(x) + 0.65, 0.72) * (0.82 + ridge)
        + deposits[i] * (0.7 + 0.46 * progress) * Math.exp(-radius * 0.24);
    } else {
      const toe = mix(-0.8, 4, progress) - 0.23 * Math.pow(x, 2) + 0.28 * Math.sin(z + x * 2.8);
      const land = 1 - smooth(z, toe - 0.65, toe + 0.42);
      base = mix(-0.28, base + 0.06 + 0.048 * (6 - z), land);
      deposits[i] = land * smooth(z, -4, 2) * (1 - smooth(edge[i], 0, 1.8));
    }
    const cut = levels[i] - 0.16 + clamp(edge[i], -0.38, 1.8) * (kind === 'valley' ? 1.14 : 0.66);
    heights[i] = mix(cut, base, smooth(edge[i], 0.11, kind === 'valley' ? 1.48 : 0.58));
  }
  return { heights, deposits, edge };
}
