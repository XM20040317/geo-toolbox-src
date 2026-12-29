import type { Question } from '../shared/useQuiz';

export const biomes = [
  { name: '热带雨林／季雨林', color: '#23644c' }, { name: '常绿阔叶林', color: '#3e8261' },
  { name: '落叶阔叶林', color: '#72974f' }, { name: '针叶林', color: '#316c71' },
  { name: '高山草甸', color: '#b4a658' }, { name: '高寒荒漠', color: '#a28d80' },
  { name: '永久积雪与冰川', color: '#edf6ff' }, { name: '干旱草原', color: '#b08454' },
];

export type Settings = { latitude: number; peak: number; moisture: number; windward: 'north' | 'south' };
type Site = {
  name: string; settings: Settings; base: [number, number]; note: string;
  treeAdjust: [number, number]; snowAdjust: [number, number]; drySouth?: boolean;
};

export const sites: Site[] = [
  { name: '乞力马扎罗山', settings: { latitude: -3, peak: 5895, moisture: 70, windward: 'south' },
    base: [900, 800], treeAdjust: [0, 0], snowAdjust: [-110, -110],
    note: '近赤道的低海拔基带保留较完整的热带到高山带谱。此示意中，南坡迎风较湿，雪线低于北坡。' },
  { name: '珠穆朗玛峰', settings: { latitude: 28, peak: 8848, moisture: 82, windward: 'south' },
    base: [4200, 800], treeAdjust: [140, 270], snowAdjust: [1250, 1250],
    note: '南坡从较低的季风山麓升至极高山，带谱丰富。南坡受印度洋湿润气流影响，迎风雪线低于北坡。' },
  { name: '天山（博格达峰）', settings: { latitude: 43.8, peak: 5445, moisture: 66, windward: 'north' },
    base: [650, 1050], treeAdjust: [-230, 0], snowAdjust: [480, 480], drySouth: true,
    note: '偏西和偏北的湿润气流有利于北坡形成云杉林带。北坡较湿且偏阴，模拟雪线低于南坡。' },
  { name: '阿尔卑斯山', settings: { latitude: 46, peak: 4808, moisture: 50, windward: 'north' },
    base: [550, 650], treeAdjust: [-470, -450], snowAdjust: [-480, -480],
    note: '温带山地的典型带谱，森林向上过渡为高山草甸、裸岩和冰雪带。' },
  { name: '自定义山地', settings: { latitude: 25, peak: 6000, moisture: 55, windward: 'south' },
    base: [550, 550], treeAdjust: [0, 0], snowAdjust: [0, 0],
    note: '用同一座山改变纬度、峰高和迎风坡，比较自然带和雪线如何响应。' },
];

export type Profile = {
  base: number; treeline: number; snowline: number; cutoffs: number[]; dry: boolean;
  bands: { low: number; high: number; biome: number }[];
};

export function model(settings: Settings, site: Site) {
  const absLat = Math.abs(settings.latitude);
  const sunshine = Math.min(absLat / 12, 1);
  const freezeHeight = 5360 - 0.6 * absLat * absLat;
  const potentialTree = 3650 - 0.46 * absLat * absLat;
  const profiles = (['north', 'south'] as const).map((slope, index): Profile => {
    const isSunny = settings.latitude >= 0 ? slope === 'south' : slope === 'north';
    const sun = (isSunny ? 1 : -1) * sunshine;
    const isWet = settings.windward === slope;
    const dry = !isWet && (site.drySouth === true || settings.moisture >= 93);
    const base = Math.min(site.base[index], settings.peak - 250);
    const treeline = Math.max(0, potentialTree + sun * 140 + (isWet ? 1 : -1) * settings.moisture * 1.2 + site.treeAdjust[index]);
    const snowline = Math.max(treeline + 180,
      freezeHeight + sun * 110 + (isWet ? -1 : 1) * settings.moisture * 3.5 + site.snowAdjust[index]);
    const tropical = Math.min(treeline * 0.55, Math.max(0, 2370 - absLat * 54 + sun * 80 + (isWet ? 125 : 0)));
    const evergreen = Math.min(treeline * 0.69, Math.max(tropical, 2900 - absLat * 63 + sun * 95, 0));
    const deciduous = Math.max(evergreen, treeline * Math.max(0, Math.min(0.77, (61 - absLat) / 18)));
    const cutoffs = [0, tropical, evergreen, deciduous, treeline, treeline + (snowline - treeline) * 0.54, snowline];
    const bands = cutoffs.flatMap((low, biome) => {
      const start = Math.max(base, low);
      const end = Math.min(settings.peak, cutoffs[biome + 1] ?? settings.peak);
      return end > start ? [{ low: start, high: end, biome: dry && biome < 4 ? 7 : biome }] : [];
    });
    const merged: Profile['bands'] = [];
    for (const band of bands) {
      const previous = merged.at(-1);
      if (previous?.biome === band.biome) previous.high = band.high;
      else merged.push(band);
    }
    return { base, treeline, snowline, cutoffs, dry, bands: merged };
  });
  return { north: profiles[0], south: profiles[1] };
}

export const questions: Question[] = [
  { prompt: '其他条件相近，哪座山通常有更丰富的垂直自然带谱？', options: ['低纬、相对高度大的山地', '高纬、相对高度小的山地', '两者始终相同'], answer: '低纬、相对高度大的山地', explanation: '低纬基带较暖，高相对高度扩大了从山麓到山顶的热量差异。' },
  { prompt: '北半球中纬度地区，两坡水分相近时，同一森林带通常在哪侧海拔更高？', options: ['北坡阴坡', '南坡阳坡', '两坡始终等高'], answer: '南坡阳坡', explanation: '阳坡接收的太阳辐射较强，相同热量条件往往出现在更高处。' },
  { prompt: '温度条件相近时，迎湿润气流的一坡雪线通常怎样变化？', options: ['降低', '升高', '必然不变'], answer: '降低', explanation: '迎风坡往往降雪较多，冰雪积累可延伸至较低海拔。' },
  { prompt: '同一纬度下，降低山峰而保持山麓不变，最先失去哪些自然带？', options: ['高海拔自然带', '山麓基带', '全部按同一比例消失'], answer: '高海拔自然带', explanation: '山峰不再达到高海拔自然带所需的热量和水分条件。' },
  { prompt: '珠穆朗玛峰南坡相对高度大且受湿润气流影响，通常会出现什么组合？', options: ['带谱较丰富、雪线较低', '带谱较单一、雪线较高', '两坡带谱和雪线完全相同'], answer: '带谱较丰富、雪线较低', explanation: '低山麓扩大了海拔跨度。来自印度洋的水汽增加南坡降雪。' },
];
