// 程序生成的教学用地形(高程场),刻意包含五种地形部位:
// 山峰、山脊、山谷、鞍部、陡崖。坐标用归一化 (u,v) ∈ [0,1],u 向右、v 向下。
export const GW = 160, GH = 112; // 网格分辨率
export const INTERVAL = 100;     // 等高距(米)

type Bump = { cu: number; cv: number; amp: number; su: number; sv: number };
const PEAKS: Bump[] = [
  { cu: 0.30, cv: 0.42, amp: 520, su: 0.15, sv: 0.15 }, // 山峰 A
  { cu: 0.64, cv: 0.36, amp: 450, su: 0.13, sv: 0.13 }, // 山峰 B(与 A 之间形成鞍部)
  { cu: 0.18, cv: 0.66, amp: 300, su: 0.10, sv: 0.21 }, // 由 A 向西南延伸的山脊
];
const VALLEYS: Bump[] = [
  { cu: 0.50, cv: 0.82, amp: 190, su: 0.07, sv: 0.26 }, // 自南向北切入的山谷
];

export const PRESETS = [
  { id: 'mixed', label: '综合地形', relief: 1, incision: 1, escarpment: 1 },
  { id: 'valley', label: '深切河谷', relief: 0.91, incision: 1.65, escarpment: 0.65 },
  { id: 'cliff', label: '陡崖台地', relief: 0.82, incision: 0.85, escarpment: 1.65 },
] as const;

export type TerrainPreset = (typeof PRESETS)[number];
export type HeightField = { values: number[]; min: number; max: number };
export type UV = readonly [u: number, v: number];
export const WIDTH_METRES = 3200;
export const LENGTH_METRES = 2240;

export function heightField(preset: TerrainPreset = PRESETS[0]): HeightField {
  const values = new Array(GW * GH);
  let min = Infinity, max = -Infinity;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const u = x / (GW - 1), v = y / (GH - 1);
      let h = 200; // 基面
      for (const g of PEAKS) h += preset.relief * g.amp * Math.exp(-(((u - g.cu) ** 2) / (2 * g.su ** 2) + ((v - g.cv) ** 2) / (2 * g.sv ** 2)));
      for (const g of VALLEYS) h -= preset.incision * g.amp * Math.exp(-(((u - g.cu) ** 2) / (2 * g.su ** 2) + ((v - g.cv) ** 2) / (2 * g.sv ** 2)));
      // 陡崖:右侧窄带高程陡升,使等高线密集
      const band = Math.exp(-(((v - 0.5) ** 2) / (2 * 0.14 ** 2)));
      h += 280 * preset.escarpment * band / (1 + Math.exp(-(u - 0.83) / 0.010));
      values[y * GW + x] = h;
      if (h < min) min = h; if (h > max) max = h;
    }
  }
  return { values, min, max };
}

export function sampleHeight(field: HeightField, [u, v]: UV) {
  const x = Math.max(0, Math.min(u, 1)) * (GW - 1);
  const y = Math.max(0, Math.min(v, 1)) * (GH - 1);
  const x0 = Math.min(Math.floor(x), GW - 2);
  const y0 = Math.min(Math.floor(y), GH - 2);
  const i = y0 * GW + x0;
  const dx = x - x0;
  const dy = y - y0;
  const top = field.values[i] + (field.values[i + 1] - field.values[i]) * dx;
  const bottom = field.values[i + GW] + (field.values[i + GW + 1] - field.values[i + GW]) * dx;
  return top + (bottom - top) * dy;
}

export function profileFor(field: HeightField, a: UV, b: UV) {
  const samples = Array.from({ length: 161 }, (_, i) => {
    const t = i / 160;
    const point: UV = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return { point, height: sampleHeight(field, point) };
  });
  const heights = samples.map(({ height }) => height);
  const distance = Math.hypot((b[0] - a[0]) * WIDTH_METRES, (b[1] - a[1]) * LENGTH_METRES);
  const climbAndDescent = heights.slice(1).reduce((sum, height, index) => sum + Math.abs(height - heights[index]), 0);
  return {
    samples, distance, min: Math.min(...heights), max: Math.max(...heights),
    averageSlope: distance > 0 ? Math.atan(climbAndDescent / distance) * 180 / Math.PI : 0,
  };
}

export type Landform = '山峰' | '山脊' | '山谷' | '鞍部' | '陡崖';
export type Feature = { id: string; type: Landform; u: number; v: number; how: string };
export const FEATURES: Feature[] = [
  { id: 'peakA', type: '山峰', u: 0.30, v: 0.42, how: '闭合等高线,中间高、四周低' },
  { id: 'peakB', type: '山峰', u: 0.64, v: 0.36, how: '闭合等高线,中间高、四周低' },
  { id: 'saddle', type: '鞍部', u: 0.475, v: 0.40, how: '相邻两个山峰之间的低地' },
  { id: 'ridge', type: '山脊', u: 0.205, v: 0.60, how: '等高线向海拔低处凸出(分水岭)' },
  { id: 'valley', type: '山谷', u: 0.50, v: 0.66, how: '等高线向海拔高处凸出,易发育河流' },
  { id: 'cliff', type: '陡崖', u: 0.84, v: 0.52, how: '多条等高线重叠或非常密集' },
];

// 山谷里的河流(从北向南顺地势),用于直观说明"河流发育在山谷"
export const RIVER: [number, number][] = [[0.49, 0.55], [0.50, 0.66], [0.50, 0.78], [0.51, 0.9], [0.52, 0.99]];

export const LANDFORMS: Landform[] = ['山峰', '山脊', '山谷', '鞍部', '陡崖'];
export const tintFor = (v: number): string =>
  v >= 700 ? '#C2854F' : v >= 600 ? '#D6A06A' : v >= 500 ? '#E6C386' : v >= 400 ? '#ECDD9B' : v >= 300 ? '#D6E3A0' : '#CBE3AE';
