import type { Question } from '../shared/useQuiz';

export const SYNODIC_MONTH = 29.53;
export const MOON_ORBIT_TILT = 5.14;
export const SOLAR_TIDE_RATIO = 0.46;

export interface PhasePreset {
  id: string;
  name: string;
  day: number;
  lunar: string;
  rise: string;
  set: string;
  note: string;
}

export const PHASE_PRESETS: PhasePreset[] = [
  {
    id: 'new', name: '新月', day: 0, lunar: '农历初一', rise: '约 06:00', set: '约 18:00',
    note: '月球与太阳同升同落，白天在天空却看不见。',
  },
  {
    id: 'waxing-crescent', name: '峨眉月', day: 3.69, lunar: '农历初三', rise: '约 09:00', set: '约 21:00',
    note: '傍晚出现在西方天空，北半球的典型示意为右侧亮。',
  },
  {
    id: 'first-quarter', name: '上弦月', day: 7.38, lunar: '农历初七', rise: '约 12:00', set: '约 00:00',
    note: '上半夜可见，亮面朝向太阳，北半球的典型示意为右半圆。',
  },
  {
    id: 'waxing-gibbous', name: '盈凸月', day: 11.07, lunar: '农历十一', rise: '约 15:00', set: '约 03:00',
    note: '亮面大于半圆，后半夜从西方落下。',
  },
  {
    id: 'full', name: '满月', day: 14.77, lunar: '农历十五', rise: '约 18:00', set: '约 06:00',
    note: '与太阳此升彼落，整夜可见，亮面正对地球。',
  },
  {
    id: 'waning-gibbous', name: '亏凸月', day: 18.46, lunar: '农历十八', rise: '约 21:00', set: '约 09:00',
    note: '后半夜可见，北半球的典型示意为左侧亮。',
  },
  {
    id: 'last-quarter', name: '下弦月', day: 22.15, lunar: '农历廿三', rise: '约 00:00', set: '约 12:00',
    note: '下半夜可见，亮面朝向太阳，北半球的典型示意为左半圆。',
  },
  {
    id: 'waning-crescent', name: '残月', day: 25.84, lunar: '农历廿六', rise: '约 03:00', set: '约 15:00',
    note: '黎明前出现在东方天空，北半球的典型示意为左侧亮。',
  },
];

export function wrapDay(day: number) {
  return ((day % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
}

export function phaseFraction(day: number) {
  return wrapDay(day) / SYNODIC_MONTH;
}

export function nearestPhase(day: number): PhasePreset {
  const wrapped = wrapDay(day);
  let best = PHASE_PRESETS[0];
  let bestDistance = Infinity;
  for (const preset of PHASE_PRESETS) {
    const raw = Math.abs(wrapped - preset.day);
    const distance = Math.min(raw, SYNODIC_MONTH - raw);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = preset;
    }
  }
  return best;
}

const LUNAR_DAYS = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

export function phaseSideLabel(day: number) {
  const fraction = phaseFraction(day);
  const illumination = (1 - Math.cos(fraction * Math.PI * 2)) / 2;
  if (illumination < 0.02) return '暗面朝向地球';
  if (illumination > 0.98) return '亮面正对地球';
  return fraction < 0.5 ? '右侧（北半球示意）' : '左侧（北半球示意）';
}

export function lunarDateLabel(day: number) {
  const wrapped = wrapDay(day);
  const near = nearestPhase(wrapped);
  const raw = Math.abs(wrapped - near.day);
  if (Math.min(raw, SYNODIC_MONTH - raw) < 0.28) return near.lunar;
  const index = Math.max(0, Math.min(29, Math.floor(wrapped) % 30));
  return `农历${LUNAR_DAYS[index]}`;
}

/** SVG path data for the illuminated part of the lunar disc seen from Earth (northern view). */
export function moonDiscPath(day: number, r: number) {
  const fraction = phaseFraction(day);
  const p = fraction * Math.PI * 2;
  const rx = Math.max(0.001, r * Math.abs(Math.cos(p)));
  if (p <= Math.PI) {
    const sweep = p < Math.PI / 2 ? 0 : 1;
    return `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx} ${r} 0 0 ${sweep} 0 ${-r} Z`;
  }
  const sweep = p < (3 * Math.PI) / 2 ? 0 : 1;
  return `M 0 ${-r} A ${r} ${r} 0 0 0 0 ${r} A ${rx} ${r} 0 0 ${sweep} 0 ${-r} Z`;
}

export interface TideInfo {
  factor: number;
  axis: number;
  category: 'spring' | 'neap' | 'mid';
  label: string;
  moonPhase: string;
}

export function tideInfo(angleDeg: number): TideInfo {
  const rad = (angleDeg * Math.PI) / 180;
  const cos2 = Math.cos(2 * rad);
  const sin2 = Math.sin(2 * rad);
  const factor = Math.sqrt(1 + SOLAR_TIDE_RATIO ** 2 + 2 * SOLAR_TIDE_RATIO * cos2);
  const axis = 0.5 * Math.atan2(sin2, cos2 + SOLAR_TIDE_RATIO);
  const category = factor > 1.2 ? 'spring' : factor < 0.75 ? 'neap' : 'mid';
  const normalized = ((angleDeg % 360) + 360) % 360;
  let moonPhase = '过渡月相';
  let label = '过渡潮汐';
  if (category === 'spring') label = '大潮';
  else if (category === 'neap') label = '小潮';
  if (normalized < 12 || normalized > 348) moonPhase = '朔（初一）';
  else if (Math.abs(normalized - 90) <= 14) moonPhase = '上弦月';
  else if (Math.abs(normalized - 180) <= 14) moonPhase = '望（十五）';
  else if (Math.abs(normalized - 270) <= 14) moonPhase = '下弦月';
  return { factor, axis, category, label, moonPhase };
}

export const TIDE_PRESETS = [
  { label: '朔·大潮', angle: 0 },
  { label: '上弦·小潮', angle: 90 },
  { label: '望·大潮', angle: 180 },
  { label: '下弦·小潮', angle: 270 },
] as const;

export type EclipseId = 'solar-total' | 'solar-annular' | 'solar-partial' | 'lunar-total' | 'lunar-partial';

export interface EclipseInfo {
  id: EclipseId;
  name: string;
  family: 'solar' | 'lunar';
  moonPhase: string;
  alignment: string;
  umbra: string;
  phenomenon: string;
  description: string;
}

export const ECLIPSE_INFO: Record<EclipseId, EclipseInfo> = {
  'solar-total': {
    id: 'solar-total', name: '日全食', family: 'solar',
    moonPhase: '朔（农历初一）',
    alignment: '太阳 — 月球 — 地球',
    umbra: '月球本影锥一直延伸到地面，本影区内太阳被完全遮挡。',
    phenomenon: '白昼变暗，可见日冕与贝利珠。',
    description: '此时月球离地球较近、视直径略大于太阳，本影锥扫过地表形成狭窄的日全食带。',
  },
  'solar-annular': {
    id: 'solar-annular', name: '日环食', family: 'solar',
    moonPhase: '朔（农历初一）',
    alignment: '太阳 — 月球 — 地球',
    umbra: '月球本影锥在到达地面前终止。本影锥顶点之后的伪本影到达地面。',
    phenomenon: '太阳中央被遮住，边缘留下一圈明亮的“金环”。',
    description: '月球位于远地点附近时视直径小于太阳，即使三者成一直线也无法完全遮住太阳。',
  },
  'solar-partial': {
    id: 'solar-partial', name: '日偏食', family: 'solar',
    moonPhase: '朔（农历初一）',
    alignment: '太阳 — 月球 — 地球（偏离中心）',
    umbra: '观测者位于月球半影区，太阳只有一部分被月球遮挡。',
    phenomenon: '太阳缺了一块，像被咬了一口的圆盘。',
    description: '当月球影子中心从地球一侧掠过时，地球上较大范围只能看到日偏食。',
  },
  'lunar-total': {
    id: 'lunar-total', name: '月全食（红月亮）', family: 'lunar',
    moonPhase: '望（农历十五、十六）',
    alignment: '太阳 — 地球 — 月球',
    umbra: '月球整个进入地球本影锥，太阳直射光被地球完全挡住。',
    phenomenon: '月面变暗并呈暗红色，即“红月亮”。',
    description: '地球大气把太阳光中的红光折射进本影，使月全食时月面呈现铜红色。',
  },
  'lunar-partial': {
    id: 'lunar-partial', name: '月偏食', family: 'lunar',
    moonPhase: '望（农历十五、十六）',
    alignment: '太阳 — 地球 — 月球（偏离地影）',
    umbra: '月球只有一部分进入地球本影。',
    phenomenon: '月亮缺了一角，本影边界在月面上清晰可见。',
    description: '月球轨道与地球本影稍有错位时，只有部分月面被地球本影遮挡。',
  },
};

export const ECLIPSE_GROUPS: { family: 'solar' | 'lunar'; label: string; ids: EclipseId[] }[] = [
  { family: 'solar', label: '日食', ids: ['solar-total', 'solar-annular', 'solar-partial'] },
  { family: 'lunar', label: '月食', ids: ['lunar-total', 'lunar-partial'] },
];

export const MOON_QUIZ: Question[] = [
  {
    prompt: '农历初一对应的月相是？',
    options: ['新月（朔）', '上弦月', '满月（望）', '下弦月'],
    answer: '新月（朔）',
    explanation: '农历初一时月球位于太阳和地球之间，与太阳同升同落，地球上看不到被照亮的一面。',
  },
  {
    prompt: '北半球观察，上弦月的亮面朝向哪一侧？',
    options: ['右侧', '左侧', '全亮', '全暗'],
    answer: '右侧',
    explanation: '上弦月上半夜可见，亮面朝向太阳。示意图以北半球典型观测方向为准。',
  },
  {
    prompt: '满月大致出现在农历哪一天？',
    options: ['十五、十六', '初七、初八', '初一', '廿二、廿三'],
    answer: '十五、十六',
    explanation: '望发生在农历十五或十六，此时地球位于太阳和月球之间，月球亮面正对地球。',
  },
  {
    prompt: '日食一定发生在哪种月相？',
    options: ['新月（朔）', '满月（望）', '上弦月', '下弦月'],
    answer: '新月（朔）',
    explanation: '日食时月球位于太阳与地球之间，月球影子落到地球上，月相必为朔。',
  },
  {
    prompt: '月食一定发生在哪种月相？',
    options: ['满月（望）', '新月（朔）', '峨眉月', '残月'],
    answer: '满月（望）',
    explanation: '月食时地球位于太阳与月球之间，月球进入地球影子，月相必为望。',
  },
  {
    prompt: '月球轨道面与黄道面约有 5.14° 交角，为什么不是每月都有日月食？',
    options: [
      '只有朔望发生在轨道交点附近时，日地月才真正成一直线',
      '月球每月都发生日食，只是看不见',
      '地球影子每个月都太小',
      '太阳每个月都会偏离黄道',
    ],
    answer: '只有朔望发生在轨道交点附近时，日地月才真正成一直线',
    explanation: '5.14° 的倾角使多数朔望时月球位于黄道面之上或之下，影子错开，只有靠近交点时才成食。',
  },
  {
    prompt: '日环食发生时，月球本影与地面的关系是？',
    options: ['本影未到达地面，伪本影到达地面', '本影覆盖整个地球', '月球进入地球本影', '地球挡住太阳光'],
    answer: '本影未到达地面，伪本影到达地面',
    explanation: '月球较远、视直径较小时，本影锥尖端悬在地面之上，伪本影区看到太阳边缘的亮环。',
  },
  {
    prompt: '月全食时月亮呈暗红色的主要原因是？',
    options: [
      '地球大气折射太阳光中的红光进入地球本影',
      '月球自身岩浆发光变红',
      '太阳本身变成了红色',
      '地球遮挡了所有星光',
    ],
    answer: '地球大气折射太阳光中的红光进入地球本影',
    explanation: '波长较长的红光更容易被地球大气折射到本影中，照亮月面形成“红月亮”。',
  },
  {
    prompt: '大潮（潮差最大）一般出现在农历的哪些日子？',
    options: ['朔、望（初一、十五前后）', '上弦、下弦', '初七、初八', '廿二、廿三'],
    answer: '朔、望（初一、十五前后）',
    explanation: '朔望时太阳、地球、月球大致成一直线，月球与太阳的引潮力叠加，形成大潮。',
  },
  {
    prompt: '小潮一般出现在农历的哪些日子？',
    options: ['上弦、下弦', '朔、望', '初一', '十五'],
    answer: '上弦、下弦',
    explanation: '上弦和下弦时月球与太阳方向垂直，两者的引潮力部分抵消，形成小潮。',
  },
];
