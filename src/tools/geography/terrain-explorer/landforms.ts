import { GH, GW, type HeightField } from '../shared/terrainGrid';

const bump = (u: number, v: number, x: number, y: number, sx: number, sy: number) =>
  Math.exp(-(((u - x) / sx) ** 2 + ((v - y) / sy) ** 2));
const step = (u: number, edge: number, width: number) => 1 / (1 + Math.exp(-(u - edge) / width));
const ridges = (u: number, v: number) => Math.sin(24 * u + 14 * v) * Math.cos(17 * v - 9 * u)
  + 0.32 * Math.sin(60 * u + 36 * v) + 0.11 * Math.cos(139 * u - 107 * v);

export const landforms = [
  { name: '中国三级阶梯全景', width: 3900_000, length: 2300_000, interval: 500,
    description: '自西向东观察青藏高原、第二级阶梯的黄土高原与云贵高原，以及第三级阶梯的东部平原。',
    elevation(u: number, v: number) {
      const first = 1 - step(u, 0.34 + 0.025 * Math.sin(v * 13), 0.018);
      const second = 1 - step(u, 0.68 + 0.035 * Math.cos(v * 8), 0.018);
      return 135 + 2950 * first + 1250 * second + (45 + 250 * second + 180 * first) * ridges(u, v)
        + 1750 * bump(u, v, 0.16, 0.74, 0.16, 0.07) + 610 * bump(u, v, 0.54, 0.72, 0.13, 0.13);
    } },
  { name: '喜马拉雅山脉／珠峰', width: 170_000, length: 105_000, interval: 500,
    description: '观察绵延山脊、突出的珠峰和两侧深切的山谷。剖线横穿山脉可比较两坡。',
    elevation(u: number, v: number) {
      const crest = 0.51 + 0.09 * Math.sin(9 * u);
      const range = Math.exp(-(((v - crest) / 0.19) ** 2));
      return 1800 + 2400 * (1 - step(v, crest, 0.12)) + 2750 * range
        + 2670 * bump(u, v, 0.52, 0.43, 0.048, 0.058) + 550 * range * ridges(u, v);
    } },
  { name: '长江三峡河谷', width: 115_000, length: 57_000, interval: 200,
    description: '沿曲折河道看连续峡谷，用横断剖面观察谷底、陡峭峡壁和周边山地。',
    elevation(u: number, v: number) {
      const channel = Math.abs(v - 0.53 - 0.13 * Math.sin(9 * u) - 0.05 * Math.cos(20 * u));
      const wall = 1 - Math.exp(-((channel / (0.036 + 0.02 * Math.sin(5 * u) ** 2)) ** 2));
      return 82 + wall * (680 + 550 * bump(u, v, 0.62, 0.25, 0.32, 0.2) + 300 * ridges(u, v));
    } },
  { name: '塔里木盆地与天山', width: 1250_000, length: 820_000, interval: 400,
    description: '对比北缘天山、高山山麓和盆地内部，留意盆地中央舒缓的地势。',
    elevation(u: number, v: number) {
      const north = 1 - step(v, 0.23 + 0.035 * Math.sin(10 * u), 0.041);
      const south = step(v, 0.86 - 0.09 * Math.sin(4.5 * u), 0.036);
      return 920 + north * (2900 + 890 * ridges(u, v)) + south * (2300 + 500 * ridges(u, v))
        + 110 * bump(u, v, 0.6, 0.56, 0.36, 0.22);
    } },
  { name: '科罗拉多大峡谷', width: 60_000, length: 37_000, interval: 200,
    description: '追踪曲流切过高原形成的峡谷，辨认谷底和逐级抬升的岩层台阶。',
    elevation(u: number, v: number) {
      const channel = Math.abs(v - 0.52 - 0.15 * Math.sin(10 * u) - 0.033 * Math.sin(26 * u));
      return 560 + 480 * step(channel, 0.027, 0.007) + 390 * step(channel, 0.075, 0.012)
        + 410 * step(channel, 0.13, 0.015) + 470 * step(channel, 0.22, 0.018)
        + 65 * step(channel, 0.1, 0.03) * ridges(u, v);
    } },
] as const;

export type Landform = (typeof landforms)[number];

export function reliefField(landform: Landform): HeightField {
  const values = Array.from({ length: GW * GH }, (_, i) =>
    landform.elevation((i % GW) / (GW - 1), Math.floor(i / GW) / (GH - 1)));
  return { values, min: Math.min(...values), max: Math.max(...values) };
}

export const landmarks = [
  { name: '珠穆朗玛峰', center: [86.925, 27.988], zoom: 10 },
  { name: '富士山', center: [138.727, 35.361], zoom: 11 },
  { name: '横断山区', center: [99.74, 28.46], zoom: 8.4 },
  { name: '雅鲁藏布大峡谷', center: [95.04, 29.75], zoom: 9.4 },
  { name: '阿尔卑斯山', center: [6.865, 45.832], zoom: 10.1 },
  { name: '科罗拉多大峡谷', center: [-112.14, 36.1], zoom: 10 },
] satisfies { name: string; center: [number, number]; zoom: number }[];
