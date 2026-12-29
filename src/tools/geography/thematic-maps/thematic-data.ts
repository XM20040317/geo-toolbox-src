// 中国自然/人文专题图速查 —— 矢量数据(教材级校对版)
// 依据初中地理教材(人教版/湘教版)标准重新校对,近似经纬度坐标,教学用途。
// 分类: natural 自然地理 / human 人文地理

// —— 复用 china-climate 的气候数据(气候类型专题图直接沿用既有工具的数据,保证一致)
import { BOUNDARIES as CLIMATE_BOUNDARIES, CLIMATES, HIT_ORDER as CLIMATE_HIT, RENDER_ORDER as CLIMATE_RENDER } from '../china-climate/climate';
import { REAL_AGR, REAL_BASIN, REAL_CLIMATE, REAL_REGION3, REAL_REGION6 } from './real-data';
import type { MapPosition } from '../shared/mapLayers';

export type Zone = {
  id: string;
  name: string;
  color: string;                 // 实色
  value?: string;                // 数值区间或特征
  ring?: [number, number][];     // 单环(手绘近似)
  rings?: [number, number][][];  // 多环(真实矢量数据, 每环一个外环)
  labelAt: [number, number];
  facts?: string;                // 速查说明
};

export type Line = {
  id: string;
  name?: string;
  pts: [number, number][];
  dash?: boolean;                // 虚线(等值线)
  labelAt?: [number, number];
};

export type Category = 'natural' | 'human';

export type ThematicLayer = {
  id: string;
  category: Category;            // 自然 / 人文
  title: string;
  kind: 'choropleth' | 'annotation';
  image?: string;
  source?: string;                // 数据来源说明(显示在图上)
  intro: string;
  zones?: Zone[];
  lines?: Line[];
  legend: { color: string; label: string }[];
  hit: (lon: number, lat: number) => string | null;   // 命中检测:返回 zone id 或 null
  hitLines?: boolean;            // 是否对折线做命中检测(山脉/河流/铁路等)
};

function pointInRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > lat) !== (yj > lat)) && (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
function pointInZone(lon: number, lat: number, z: Zone): boolean {
  if (z.rings) return z.rings.some((r) => pointInRing(lon, lat, r));
  return z.ring ? pointInRing(lon, lat, z.ring) : false;
}
function zoneHit(zones: Zone[], order: string[], lon: number, lat: number): string | null {
  for (const id of order) {
    const z = zones.find((x) => x.id === id);
    if (z && pointInZone(lon, lat, z)) return id;
  }
  return null;
}
/* =====================================================================
 * 一、地势地形(三级阶梯)
 * 分界: 昆仑山—祁连山—横断山(一/二); 大兴安岭—太行山—巫山—雪峰山(二/三)
 * ===================================================================== */
const nationalRing: Zone['ring'] = [[69, 14], [139, 14], [139, 57], [69, 57]];

export const RELIEF_ZONES: Zone[] = [
  { id: 'third', name: '第三级阶梯', color: '#7CB45B', value: '大部分<500m', labelAt: [117, 33],
    ring: [[124, 52], [121, 50], [118, 46], [115, 42], [113, 38], [110, 34], [108, 31], [106, 28], [104, 26], [103, 24], [103, 21], [105, 18], [109, 17], [135, 17], [135, 53], [124, 52]],
    facts: '东部以平原和丘陵为主:东北平原、华北平原、长江中下游平原、东南丘陵等,海拔多在500米以下。' },
  { id: 'second', name: '第二级阶梯', color: '#E4C267', value: '1000~2000m', labelAt: [88, 42],
    ring: nationalRing,
    facts: '以高原和盆地为主:内蒙古高原、黄土高原、云贵高原、四川盆地、塔里木盆地、准噶尔盆地等,海拔多在1000~2000米。' },
  { id: 'first', name: '第一级阶梯', color: '#C8895A', value: '>4000m', labelAt: [89, 33],
    ring: [[75, 37], [80, 36.5], [85, 36], [90, 36], [95, 36.5], [100, 37.5], [103, 37], [103, 33], [102, 31], [101, 29.5], [100, 28.5], [97, 28], [95, 27.5], [93, 25], [88, 24.5], [83, 25], [79, 28], [76, 33], [75, 37]],
    facts: '青藏高原海拔最高,平均在4000米以上,被称为"世界屋脊",雪山连绵、冰川广布。' },
];
export const RELIEF_LINES: Line[] = [
  { id: 'step2', name: '昆仑山—祁连山—横断山', pts: [[75, 37], [80, 36.5], [85, 36], [90, 36], [95, 36.5], [100, 37.5], [103, 37], [103, 33], [102, 31], [101, 29.5], [100, 28.5], [99, 27.5]], labelAt: [93, 38.5] },
  { id: 'step3', name: '大兴安岭—太行山—巫山—雪峰山', pts: [[124, 52], [121, 50], [118, 46], [115, 42], [113, 38], [110, 34], [108, 31], [106, 28], [104, 26], [103, 24]], labelAt: [117, 40] },
];
// 命中顺序:必须从【最具体】到【最宽泛】。第二级阶梯的多边形把青藏高原也包了进去,
// 若它排在前面,第一级阶梯永远点不到。
const RELIEF_ORDER = ['first', 'third', 'second'];

/* =====================================================================
 * 二、年降水量(干湿地区)
 * 800mm线≈秦岭—淮河; 400mm线≈大兴安岭—张家口—兰州—拉萨; 200mm线≈贺兰山—巴颜喀拉山北
 * ===================================================================== */
export const PRECIP_ZONES: Zone[] = [
  // 底层:干旱区(底图铺满全国,可见区域=未被上层覆盖的西北内陆)
  { id: 'arid', name: '干旱区', color: '#D8A44B', value: '<200mm', labelAt: [84, 42],
    ring: nationalRing,
    facts: '年降水量<200mm,主要分布在新疆、内蒙古西部、甘肃西北部及柴达木盆地等,深居内陆,以荒漠、戈壁为主。' },
  // 半干旱区:200~400mm,位于200mm线以东以南
  { id: 'semi-arid', name: '半干旱区', color: '#E4C267', value: '200~400mm', labelAt: [104, 41],
    ring: [[105, 42], [102, 40], [99, 38], [96, 36.5], [93, 35], [90, 34.5], [87, 34], [84, 33.5], [81, 33], [78, 32], [75, 31], [73, 30], [72, 29], [72, 17], [100, 17], [124, 17], [135, 17], [135, 53], [124, 52], [121, 50], [118, 46], [115, 42], [112, 40], [108, 41], [105, 42]],
    facts: '年降水量200~400mm,分布在内蒙古高原中东部、黄土高原西部、青藏高原东部等,以草原为主。' },
  // 半湿润区:400~800mm,位于400mm线以东以南
  { id: 'semi-humid', name: '半湿润区', color: '#8FC8A8', value: '400~800mm', labelAt: [114, 39],
    ring: [[121, 52], [118, 48], [115, 44], [113, 41], [110, 38], [107, 36], [104, 35], [101, 34], [98, 33.5], [95, 33], [92, 32.5], [89, 32], [86, 31.5], [84, 31], [82, 30.5], [80, 30], [78, 29.5], [76, 29], [74, 28.5], [72, 28], [72, 17], [100, 17], [124, 17], [135, 17], [135, 53], [124, 52], [121, 52]],
    facts: '年降水量400~800mm,分布在东北大部、华北平原、黄淮海平原及云南大部等,多为半湿润气候。' },
  // 湿润区:>800mm(秦岭—淮河以南+四川盆地+云南南部)
  { id: 'humid', name: '湿润区', color: '#3E8FB5', value: '>800mm', labelAt: [113, 27],
    ring: [[104, 33], [107, 33], [110, 33.5], [113, 33.5], [116, 33], [119, 32.5], [122, 32], [124, 31.5], [124, 17], [100, 17], [98, 20], [97, 22], [98, 24], [99, 26], [100, 28], [101, 29.5], [102, 31], [103, 32], [104, 33]],
    facts: '年降水量>800mm,主要分布在秦岭—淮河以南、四川盆地、云南南部及东北东部长白山区,气候湿润,水田农业发达。' },
  { id: 'humid-ne', name: '湿润区(东北东部)', color: '#3E8FB5', value: '>800mm', labelAt: [128, 43],
    ring: [[124, 40], [127, 40], [130, 40], [131, 42], [131, 44], [129, 45], [127, 46], [125, 46], [124, 44], [123, 42], [124, 40]],
    facts: '东北东部(长白山、小兴安岭东段)年降水量>800mm,属湿润区,林区广布。' },
];
export const PRECIP_LINES: Line[] = [
  { id: 'l800', name: '800mm等降水量线(秦岭—淮河)', dash: true, labelAt: [109, 34.5],
    pts: [[101, 31.5], [103, 33], [106, 33.4], [109, 33.4], [112, 33], [115, 33.2], [118, 33], [121, 32.6], [124, 32]] },
  { id: 'l400', name: '400mm等降水量线', dash: true, labelAt: [105, 40.5],
    pts: [[121, 52], [118, 48], [115, 44], [113, 41], [110, 38], [107, 36], [104, 35], [101, 34], [98, 33.5], [95, 33], [92, 32.5], [89, 32], [86, 31.5], [84, 31]] },
  { id: 'l200', name: '200mm等降水量线', dash: true, labelAt: [94, 38],
    pts: [[105, 42], [102, 40], [99, 38], [96, 36.5], [93, 35], [90, 34.5], [87, 34], [84, 33.5], [81, 33], [78, 32]] },
];
// 命中优先级:从上到下(最具体优先)
const PRECIP_ORDER = ['humid-ne', 'humid', 'semi-humid', 'semi-arid', 'arid'];

/* =====================================================================
 * 三、气温(1月/7月)
 * 1月: 0℃等温线≈秦岭—淮河; 7月: 青藏高原气温显著偏低
 * ===================================================================== */
export type TempPreset = {
  id: 'jan' | 'jul';
  name: string;
  zones: Zone[];
  lines: Line[];
  order: string[];            // 渲染顺序(由下到上)
  hitOrder: string[];         // 命中顺序(从上到下)
  legend: { color: string; label: string }[];
  intro: string;
};
export const TEMP_PRESETS: TempPreset[] = [
  {
    id: 'jan', name: '1月', intro: '1月我国南北温差大,大致以秦岭—淮河一线(0℃等温线)为界:以北1月均温在0℃以下,以南在0℃以上。',
    order: ['cold', 'warm'], hitOrder: ['cold', 'warm'],
    zones: [
      { id: 'cold', name: '1月均温<0℃', color: '#8FB8DE', value: '<0℃', labelAt: [114, 42],
        ring: nationalRing,
        facts: '1月均温在0℃以下,主要分布在秦岭—淮河以北及青藏高原、新疆等,冬季寒冷干燥,河流普遍结冰。' },
      { id: 'warm', name: '1月均温>0℃', color: '#E9A06B', value: '>0℃', labelAt: [113, 26],
        ring: [[101, 31.5], [103, 33], [106, 33.4], [109, 33.4], [112, 33], [115, 33.2], [118, 33], [121, 32.6], [124, 32], [124, 17], [97, 17], [96.5, 20], [96.5, 24], [96.5, 29], [98, 30.5], [101, 31.5]],
        facts: '1月均温在0℃以上,分布在秦岭—淮河以南,冬季温和,河流一般不结冰,作物可越冬。' },
    ],
    lines: [
      { id: 'zero', name: '0℃等温线(秦岭—淮河)', labelAt: [109, 34.5],
        pts: [[101, 31.5], [103, 33], [106, 33.4], [109, 33.4], [112, 33], [115, 33.2], [118, 33], [121, 32.6], [124, 32]] },
    ],
    legend: [{ color: '#8FB8DE', label: '1月<0℃' }, { color: '#E9A06B', label: '1月>0℃' }],
  },
  {
    id: 'jul', name: '7月', intro: '7月我国除青藏高原等少数高山地区外,普遍高温,南北温差小;青藏高原因地势高,气温显著偏低。',
    order: ['hot', 'cool'], hitOrder: ['cool', 'hot'],
    zones: [
      { id: 'hot', name: '7月均温>20℃', color: '#E08A4B', value: '>20℃', labelAt: [115, 38],
        ring: nationalRing,
        facts: '7月全国普遍高温,南北温差小,华北平原、长江中下游等地气温可达28℃以上。' },
      { id: 'cool', name: '7月均温<20℃', color: '#8FB8DE', value: '<20℃', labelAt: [87, 33],
        ring: [[75, 37], [80, 36.5], [85, 36], [90, 36], [95, 36.5], [100, 37.5], [103, 37], [103, 33], [102, 31], [101, 29.5], [100, 28.5], [97, 28], [95, 27.5], [93, 25], [88, 24.5], [83, 25], [79, 28], [76, 33], [75, 37]],
        facts: '7月均温低于20℃,主要是青藏高原,因地势高、空气稀薄,夏季气温依然偏低。' },
    ],
    lines: [
      { id: 'j20', name: '20℃等温线', dash: true, labelAt: [103, 32],
        pts: [[103, 37], [102, 31], [101, 29.5], [100, 28.5], [97, 28], [95, 27.5], [93, 25], [88, 24.5]] },
    ],
    legend: [{ color: '#E08A4B', label: '7月>20℃' }, { color: '#8FB8DE', label: '7月<20℃' }],
  },
];

// 气温专题命中:按当前月份预设命中
export function tempHit(lon: number, lat: number, tab: 'jan' | 'jul'): string | null {
  const p = TEMP_PRESETS.find((t) => t.id === tab);
  if (!p) return null;
  return zoneHit(p.zones, p.hitOrder, lon, lat);
}

/* =====================================================================
 * 四、山脉分布(叠加标注型)
 * 教材主要山脉: 东西向(天山、阴山、昆仑山、秦岭、南岭)、
 *   东北—西南向(大兴安岭、太行山、巫山、雪峰山、长白山、武夷山、台湾山脉)、
 *   南北向(横断山、贺兰山、六盘山)、西北—东南向(阿尔泰山、祁连山、巴颜喀拉山)、弧形(喜马拉雅)
 * ===================================================================== */
export const MOUNTAIN_LINES: Line[] = [
  // 东西走向
  { id: 'tianshan', name: '天山', pts: [[75.5,42],[79,42.8],[83,43],[87,43],[91,43.5],[94,43.2]], labelAt: [85,44] },
  { id: 'yinshan', name: '阴山', pts: [[106,41],[109,40.9],[111.5,40.8],[114,40.9],[116.5,41],[118,41.4]], labelAt: [112,42.3] },
  { id: 'kunlun', name: '昆仑山', pts: [[77.5,36.3],[82,36],[87,36],[92,36],[96,36.2],[99,36.6]], labelAt: [88,35] },
  { id: 'qinling', name: '秦岭', pts: [[104.2,34],[107,33.5],[110,33.5],[112.8,33.6]], labelAt: [108,32.5] },
  { id: 'nanling', name: '南岭', pts: [[110.8,25.2],[113,25.1],[115,25],[117,24.7]], labelAt: [113,24] },
  // 东北—西南走向
  { id: 'daxinganling', name: '大兴安岭', pts: [[122.2,53],[123.3,51],[123.6,49],[123.5,47],[122.8,45],[121.6,43],[120.2,41.6]], labelAt: [125,45.5] },
  { id: 'taihang', name: '太行山', pts: [[114.2,39.6],[114,38.5],[113.8,37.5],[113.6,36.5],[113.3,35.5],[112.9,35.2]], labelAt: [115.2,35.5] },
  { id: 'wushan', name: '巫山', pts: [[110.1,31.8],[110,30.9],[110,30]], labelAt: [110.9,30.4] },
  { id: 'xuefeng', name: '雪峰山', pts: [[110.6,28.3],[110.5,27.3],[110.5,26.2]], labelAt: [111.4,26.5] },
  { id: 'changbai', name: '长白山', pts: [[129.5,43.5],[128.5,42.5],[128,41.8],[127,41.2],[126,40.8],[125.2,40.3]], labelAt: [129.5,42.5] },
  { id: 'wuyi', name: '武夷山', pts: [[118.2,27.8],[117.9,27],[117.5,26],[117,25.3],[116.7,24.8]], labelAt: [118.8,26.5] },
  { id: 'taiwan', name: '台湾山脉', pts: [[121.2,24.5],[121,23.4],[120.8,22.3]], labelAt: [122.2,23.3] },
  // 南北走向
  { id: 'hengduan', name: '横断山', pts: [[98.2,31.2],[99.1,29.6],[99.5,28.2],[99.8,26.6],[100.1,25],[100.9,23.6]], labelAt: [98.6,27.5] },
  { id: 'helan', name: '贺兰山', pts: [[105.9,38.8],[106.1,37.8],[106.2,36.8],[106.1,35.7]], labelAt: [104.4,37.2] },
  { id: 'liupan', name: '六盘山', pts: [[106.1,36.2],[106.2,35.6],[106.4,35]], labelAt: [106.7,35.4] },
  // 西北—东南走向 / 弧形
  { id: 'alta', name: '阿尔泰山', pts: [[86.8,47.2],[89,48.2],[91.2,49],[93,49.4]], labelAt: [90,48.6] },
  { id: 'qilian', name: '祁连山', pts: [[95.8,39.2],[99,38.6],[102,38],[104,37.6]], labelAt: [99,40.2] },
  { id: 'bayankala', name: '巴颜喀拉山', pts: [[96,34.8],[99,34.2],[102,33.6],[104.2,33.6]], labelAt: [99,35.8] },
  { id: 'himalaya', name: '喜马拉雅山', pts: [[79.5,28.8],[84,28.2],[89,28],[94,27.6],[99,27.1]], labelAt: [86,26] },
];

/* =====================================================================
 * 五、气候类型 —— 复用 china-climate
 * ===================================================================== */
export const CLIMATE_MAP = {
  zones: CLIMATES,
  lines: CLIMATE_BOUNDARIES,
  renderOrder: CLIMATE_RENDER,
  hitOrder: CLIMATE_HIT,
};

/* =====================================================================
 * 六、温度带划分(自然)
 * 寒温带 / 中温带 / 暖温带 / 亚热带 / 热带 / 高原温度带
 * 界线: ≥10℃积温: 寒温带<1600℃、中温带1600-3400、暖温带3400-4500、
 *       亚热带4500-8000、热带>8000; 高原温度带指青藏高原。
 * ===================================================================== */
export const TEMPZONE_ZONES: Zone[] = [
  // 底层:中温带(底图铺满,可见=东北、内蒙古、新疆北部等)
  { id: 'midtemp-ne', name: '中温带', color: '#8FB8DE', value: '1600~3400℃', labelAt: [117, 44],
    ring: nationalRing,
    facts: '分布在东北大部、内蒙古高原、新疆准噶尔盆地及甘肃、宁夏等,≥10℃积温1600~3400℃,一年一熟。' },
  // 寒温带:东北最北
  { id: 'coldtemp', name: '寒温带', color: '#7F77DD', value: '<1600℃', labelAt: [122.5, 53],
    ring: [[120, 52], [124, 52], [124, 53.5], [121, 53.5], [119, 53], [120, 52]],
    facts: '分布在东北最北部(大兴安岭北段),≥10℃积温<1600℃,冬季漫长严寒。' },
  // 暖温带:塔里木盆地
  { id: 'warmtemp-tl', name: '暖温带', color: '#C8895A', value: '塔里木盆地', labelAt: [84, 39],
    ring: [[75.5, 39.5], [79, 40.5], [83, 41], [87, 41], [90, 40.5], [90, 37], [86, 37], [82, 37], [78, 37.5], [75.5, 38.5]],
    facts: '塔里木盆地≥10℃积温3400~4500℃,属暖温带,光照充足,绿洲农业发达。' },
  // 暖温带:华北(北至长城~40.5N,南至秦岭—淮河)
  { id: 'warmtemp-hb', name: '暖温带', color: '#C8895A', value: '3400~4500℃', labelAt: [114, 37],
    ring: [[101, 31.5], [103, 33], [106, 33.4], [109, 33.4], [112, 33], [115, 33.2], [118, 33], [121, 32.6], [124, 32], [124, 40.5], [121, 41], [118, 41.3], [115.5, 40.8], [113, 40.2], [110.5, 39], [108, 38], [105.5, 37.5], [103, 36.5], [101, 34.5], [101, 31.5]],
    facts: '分布在秦岭—淮河以北、长城以南的华北平原、黄土高原、辽宁南部,≥10℃积温3400~4500℃,两年三熟,主要种冬小麦。' },
  // 亚热带(南延至18°N覆盖云南/华南,西至97°E;川西滇西北由上层高原带覆盖)
  { id: 'subtropical', name: '亚热带', color: '#E8A33C', value: '4500~8000℃', labelAt: [113, 28],
    ring: [[101, 31.5], [103, 33], [106, 33.4], [109, 33.4], [112, 33], [115, 33.2], [118, 33], [121, 32.6], [124, 32], [124, 18], [121, 18], [118, 18], [115, 18], [112, 18], [110, 18], [107, 18], [104, 18], [101, 18], [98.5, 18], [97.5, 18], [97, 18], [97, 20], [97.2, 22], [97.5, 24], [98, 26], [98.8, 28], [99.5, 29.5], [100.5, 31], [101, 31.5]],
    facts: '分布在秦岭—淮河以南、热带以北的广大地区(含四川盆地、贵州、云南大部),≥10℃积温4500~8000℃,一年两熟至三熟。' },
  // 高原温度带:青藏高原+川西滇西北(盖在亚热带之上)
  { id: 'highland', name: '高原温度带', color: '#BA9D6B', value: '海拔高、积温低', labelAt: [88, 33],
    ring: [[75, 37], [80, 36.5], [85, 36], [90, 36], [95, 36.5], [100, 37.5], [102, 37.5], [103, 36], [103, 33], [102, 31], [101, 29.8], [100, 28.8], [99, 28], [98, 27.5], [97, 27.8], [96, 27], [95, 27.5], [93, 25], [88, 24.5], [83, 25], [79, 28], [76, 33], [75, 37]],
    facts: '分布在青藏高原及川西、滇西北横断山区,因地势高,气温低、积温少,热量条件差。' },
  // 热带:最南端(海南、雷州半岛、滇南、台湾南部)
  { id: 'tropic', name: '热带', color: '#E24B4A', value: '≥10℃积温>8000℃', labelAt: [109.5, 19.5],
    ring: [[95, 9], [122, 9], [126, 14], [124, 22], [121, 22.4], [118, 22.6], [115, 22.4], [112, 22], [110, 21.8], [107, 22.6], [104, 22.3], [101, 22], [98, 22.3], [96, 21], [95, 18]],
    facts: '分布在海南、雷州半岛、台湾南部及滇南等,≥10℃积温>8000℃,作物全年可生长。' },
];
const TEMPZONE_ORDER = ['tropic', 'highland', 'subtropical', 'coldtemp', 'warmtemp-hb', 'warmtemp-tl', 'midtemp-ne'];

/* =====================================================================
 * 七、地形区分布(自然): 四大高原 / 四大盆地 / 三大平原 / 主要丘陵
 * ===================================================================== */
export const TERRAIN_ZONES: Zone[] = [
  { id: 'ne-plain', name: '东北平原', color: '#A8D08D', value: '面积最大平原', labelAt: [125, 45],
    ring: [[121, 48], [125, 47], [128, 46], [130, 45], [131, 43], [130, 41], [127, 40], [123, 41], [121, 43], [120, 45], [121, 48]], facts: '我国面积最大的平原,黑土广布,主要种植春小麦、玉米、大豆、甜菜等。' },
  { id: 'nc-plain', name: '华北平原', color: '#C5E1A5', value: '黄淮海平原', labelAt: [115, 37],
    ring: [[113, 36], [116, 37], [119, 37], [121, 37], [122, 35], [120, 34], [117, 34], [115, 34], [113, 35], [113, 36]], facts: '由黄河、淮河、海河冲积而成,又称黄淮海平原,主要种植冬小麦、棉花。' },
  { id: 'lj-plain', name: '长江中下游平原', color: '#B9DCA0', value: '鱼米之乡', labelAt: [113, 30],
    ring: [[112, 31], [115, 31], [118, 31], [121, 31], [121, 29], [118, 29], [115, 29], [112, 30], [112, 31]], facts: '我国著名的"鱼米之乡",河网密布,主要种植水稻,渔业发达。' },
  { id: 'sc-basin', name: '四川盆地', color: '#E4C267', value: '紫色盆地', labelAt: [105, 30],
    ring: [[104, 31], [106, 31], [108, 31], [108, 30], [107, 29], [105, 29], [104, 30], [104, 31]], facts: '因多紫色土壤又称"紫色盆地",气候湿润,水热充足,物产丰富。' },
  { id: 'tl-basin', name: '塔里木盆地', color: '#D8A44B', value: '我国最大盆地', labelAt: [84, 39],
    ring: [[75.5, 39.5], [79, 40.5], [83, 41], [87, 41], [90, 40.5], [90, 37], [86, 37], [82, 37], [78, 37.5], [75.5, 38.5]], facts: '我国面积最大的盆地,深居内陆,气候干旱,分布我国最大的沙漠—塔克拉玛干沙漠。' },
  { id: 'zg-basin', name: '准噶尔盆地', color: '#E0C879', value: '纬度最高盆地', labelAt: [85, 45],
    ring: [[81, 45], [85, 46], [89, 46], [90, 44], [86, 44], [82, 44], [81, 45]], facts: '位于新疆北部,是我国纬度最高的盆地,大部分为固定半固定沙丘。' },
  { id: 'cd-basin', name: '柴达木盆地', color: '#D6B87A', value: '海拔最高盆地', labelAt: [95, 37],
    ring: [[91, 36.5], [94, 37], [97, 37], [98, 36], [96, 35.5], [93, 35.5], [91, 36], [91, 36.5]], facts: '位于青海省西北部,是我国地势最高的内陆盆地,矿产资源丰富,被称为"聚宝盆"。' },
  { id: 'nm-highland', name: '内蒙古高原', color: '#E8C98A', value: '地势平坦开阔', labelAt: [110, 43],
    ring: [[106, 42], [110, 43], [115, 43], [119, 42], [119, 40], [115, 40], [110, 40], [106, 41], [106, 42]], facts: '我国第二大高原,地势平坦开阔,东部草原广布,西部多为荒漠。' },
  { id: 'hs-highland', name: '黄土高原', color: '#D9A05B', value: '水土流失严重', labelAt: [109, 37],
    ring: [[107, 37], [110, 37], [113, 37], [113, 35], [110, 35], [107, 35], [107, 37]], facts: '世界上黄土分布最广的地区,土质疏松、水土流失严重,沟壑纵横。' },
  { id: 'yg-highland', name: '云贵高原', color: '#CFA86E', value: '喀斯特地貌', labelAt: [104, 25],
    ring: [[101, 27], [104, 27], [106, 27], [107, 25], [107, 23], [104, 23], [102, 24], [101, 25], [101, 27]], facts: '地形崎岖,石灰岩广布,喀斯特地貌典型,多溶洞、峰林。' },
  { id: 'qz-highland', name: '青藏高原', color: '#BA9D6B', value: '世界屋脊', labelAt: [88, 33],
    ring: [[75, 37], [80, 36.5], [85, 36], [90, 36], [95, 36.5], [100, 37.5], [103, 37], [103, 33], [102, 31], [101, 29.5], [100, 28.5], [97, 28], [95, 27.5], [93, 25], [88, 24.5], [83, 25], [79, 28], [76, 33], [75, 37]], facts: '我国最大、世界上海拔最高的高原,被称为"世界屋脊",雪山连绵、冰川广布。' },
  { id: 'se-hill', name: '东南丘陵', color: '#B8D9A8', value: '江南丘陵等', labelAt: [114, 27],
    ring: [[110, 28], [114, 28], [118, 28], [120, 27], [120, 25], [117, 24], [113, 24], [110, 25], [110, 27], [110, 28]], facts: '包括江南丘陵、两广丘陵、浙闽丘陵,红壤广布,丘陵起伏,适宜茶、柑橘等。' },
  { id: 'sd-hill', name: '山东丘陵', color: '#BFD9AC', value: '泰山等', labelAt: [120, 36.5],
    ring: [[119, 36], [121, 36.5], [122, 36], [121, 35.5], [119, 35.5], [119, 36]], facts: '位于山东省东部,以泰山、崂山等为主,丘陵广布。' },
  { id: 'ld-hill', name: '辽东丘陵', color: '#BFD9AC', value: '辽东半岛', labelAt: [122.5, 40],
    ring: [[121, 39.5], [123, 40], [124, 39], [123, 38.5], [121, 39], [121, 39.5]], facts: '位于辽宁省南部,辽东半岛上,地势起伏。' },
];

/* =====================================================================
 * 十、人口密度(人文): 胡焕庸线(黑河—腾冲)划分东西部
 * ===================================================================== */
export const POPULATION_ZONES: Zone[] = [
  { id: 'sparse', name: '人口稀疏区', color: '#E8C98A', value: '<100人/km²', labelAt: [88, 40],
    ring: nationalRing,
    facts: '位于胡焕庸线以西以北,占全国面积约57%,人口仅约6%,自然条件差,人口稀疏。' },
  { id: 'dense', name: '人口稠密区', color: '#E07A5F', value: '>100人/km²', labelAt: [115, 33],
    ring: [[135, 53], [135, 13], [105, 13], [99, 17], [99, 21], [99, 23], [100, 25], [101, 27], [103, 30], [105, 33], [107, 35], [110, 36], [113, 38], [116, 40], [118, 42], [120, 44], [122, 46], [124, 48], [127, 50]],
    facts: '位于胡焕庸线以东以南,集中了全国约94%的人口,东部平原、沿海地区人口最为稠密。' },
];
export const POPULATION_LINES: Line[] = [
  { id: 'huhuanyong', name: '胡焕庸线(黑河—腾冲)', dash: true, labelAt: [102, 36],
    pts: [[127, 50], [124, 48], [122, 46], [120, 44], [118, 42], [116, 40], [113, 38], [110, 36], [107, 35], [105, 33], [103, 30], [101, 27], [100, 25], [99, 23], [99, 21]] },
];
const POPULATION_ORDER = ['sparse', 'dense'];

/* =====================================================================
 * 十一、民族分布(人文): 汉族 + 主要少数民族聚居区
 * ===================================================================== */
export const ETHNIC_ZONES: Zone[] = [
  { id: 'han', name: '汉族广布及混居区', color: '#E8B64A', value: '分布示意', labelAt: [116, 33],
    ring: nationalRing,
    facts: '汉族分布遍及全国,主要集中在东部、中部地区,是我国人口最多的民族。' },
  { id: 'miao-yi', name: '苗/彝族', color: '#D98A5B', value: '云贵川', labelAt: [103, 26],
    ring: [[100, 29], [103, 28], [106, 27], [106, 24], [103, 24], [100, 26], [100, 29]], facts: '苗族、彝族等主要分布在云、贵、川等西南地区。' },
  { id: 'zhuang', name: '壮族', color: '#C8895A', value: '人口最多少数民族', labelAt: [108, 23],
    ring: [[105, 23], [109, 24], [112, 24], [112, 22], [108, 22], [105, 22], [105, 23]], facts: '壮族主要分布在广西,是我国人口最多的少数民族。' },
  { id: 'tibetan', name: '藏族', color: '#BA9D6B', value: '青藏地区', labelAt: [88, 33],
    ring: [[75, 37], [80, 36.5], [85, 36], [90, 36], [95, 36.5], [100, 37.5], [103, 37], [103, 33], [102, 31], [101, 29.5], [100, 28.5], [97, 28], [95, 27.5], [93, 25], [88, 24.5], [83, 25], [79, 28], [76, 33], [75, 37]], facts: '藏族主要分布在青藏高原的西藏、青海、四川西部等。' },
  { id: 'mongol', name: '蒙古族', color: '#A8C98A', value: '内蒙古', labelAt: [110, 43],
    ring: [[104, 43], [110, 44], [116, 43], [118, 41], [114, 41], [108, 41], [104, 42], [104, 43]], facts: '蒙古族主要分布在内蒙古高原,以牧业为主。' },
  { id: 'uigur', name: '维吾尔族', color: '#D8A44B', value: '新疆', labelAt: [85, 40],
    ring: [[78, 40], [83, 42], [88, 42], [90, 40], [90, 37], [86, 37], [81, 37], [78, 39], [78, 40]], facts: '维吾尔族主要分布在新疆,信仰伊斯兰教,能歌善舞。' },
  { id: 'hui', name: '回族', color: '#D9A05B', value: '宁夏等地', labelAt: [105, 37],
    ring: [[103, 36], [106, 37], [108, 37], [108, 36], [105, 35], [103, 36]], facts: '回族主要分布在宁夏、甘肃、青海、新疆等地,分布广泛。' },
];

/* =====================================================================
 * 十二、农业分布(人文): 东部种植业 / 西部牧业 / 林业 / 渔业
 * ===================================================================== */
export const AGRICULTURE_ZONES: Zone[] = [
  { id: 'fish', name: '渔业', color: '#7FB8D9', value: '东南沿海/水乡', labelAt: [120, 24],
    ring: [[110, 22], [114, 22], [118, 22], [121, 22], [121, 20], [117, 19], [113, 19], [110, 20], [110, 22]], facts: '东部沿海地区渔业发达,长江中下游地区淡水渔业也很发达。' },
  { id: 'forestry', name: '林业', color: '#4C9A5A', value: '主要分布山区', labelAt: [128, 45],
    ring: [[121, 50], [127, 49], [131, 46], [132, 43], [130, 41], [126, 42], [123, 44], [121, 47], [121, 50]], facts: '主要分布在东北、西南等山区,是我国森林资源主要分布区。' },
  { id: 'animal', name: '牧业及农牧过渡区', color: '#C5D96E', value: '西部草原及高原', labelAt: [97, 43],
    ring: nationalRing, facts: '主要分布在内蒙古、新疆、青藏等西部草原地区,是我国重要牧区。' },
  { id: 'paddy', name: '水田种植业', color: '#8FB8DE', value: '南方水稻', labelAt: [113, 28],
    ring: [[101, 31.5], [103, 33], [106, 33.4], [109, 33.4], [112, 33], [115, 33.2], [118, 33], [121, 32.6], [124, 32], [124, 23], [121, 23.2], [118, 23.4], [115, 23.2], [112, 23], [110, 22.8], [107, 23.4], [104, 23], [101, 23], [98, 23.2], [96, 22.2], [96.5, 27], [98, 30], [101, 31.5]], facts: '南方地区以水田为主,主要种植水稻、油菜等,一年两熟至三熟。' },
  { id: 'dryland', name: '旱地种植业', color: '#E4C267', value: '北方小麦', labelAt: [116, 38],
    ring: [[102, 33], [109, 33.4], [115, 33.2], [123, 32], [137, 32], [137, 55], [118, 55], [113, 44], [110, 41], [107, 39], [104, 37]], facts: '北方地区以旱地为主,主要种植小麦、玉米、大豆等,一年一熟或两年三熟。' },
];

/* =====================================================================
 * 十三、铁路干线(人文): 主要铁路
 * ===================================================================== */
const AGRICULTURE_ORDER = ['animal', 'dryland', 'paddy', 'forestry', 'fish'];

export const RAILWAY_HUBS: Record<string, MapPosition> = {
  北京: [116.41, 39.9], 天津: [117.2, 39.13], 沈阳: [123.43, 41.81], 哈尔滨: [126.63, 45.75],
  济南: [117, 36.67], 徐州: [117.19, 34.26], 南京: [118.79, 32.06], 上海: [121.47, 31.23],
  杭州: [120.16, 30.25], 南昌: [115.86, 28.68], 长沙: [112.94, 28.23], 贵阳: [106.63, 26.65],
  昆明: [102.71, 25.04], 广州: [113.26, 23.13], 武汉: [114.3, 30.59], 郑州: [113.63, 34.75],
  西安: [108.94, 34.34], 兰州: [103.83, 36.06], 乌鲁木齐: [87.62, 43.82], 拉萨: [91.13, 29.65],
  成都: [104.07, 30.67], 重庆: [106.55, 29.56], 包头: [109.84, 40.66], 连云港: [119.22, 34.6],
};

// Corridor-scale alignments, including intermediate waypoints between major junctions.
const railway = (id: string, name: string, labelAt: MapPosition, stops: (MapPosition | string)[]): Line => ({
  id, name, labelAt, pts: stops.map((stop) => typeof stop === 'string' ? RAILWAY_HUBS[stop] : stop),
});
export const RAILWAY_LINES = [
  railway('jingguang', '京广线', [114, 32], ['北京', [115.48, 38.87], [114.48, 38.04], [114.49, 36.61], '郑州', [114.06, 32.13], '武汉', '长沙', [112.57, 26.89], [113.6, 24.81], '广州']),
  railway('jinghu', '京沪线', [118, 35], ['北京', '天津', [116.36, 37.45], '济南', '徐州', [117.39, 32.92], '南京', [119.95, 31.81], [120.59, 31.3], '上海']),
  railway('longhai', '陇海线', [109, 35], ['兰州', [105.72, 34.59], [107.15, 34.37], '西安', [112.45, 34.62], '郑州', '徐州', '连云港']),
  railway('jingha', '京哈线', [121, 42], ['北京', [118.18, 39.63], [119.6, 39.94], [121.14, 41.1], '沈阳', [124.35, 43.17], [125.32, 43.9], '哈尔滨']),
  railway('hukun', '沪昆线', [108, 27.8], ['上海', '杭州', [119.65, 29.08], [117.06, 28.26], '南昌', [113.13, 27.83], '长沙', [110.0, 27.56], [108.19, 27.07], '贵阳', [104.87, 26.59], '昆明']),
  railway('baolan', '包兰线', [106, 39.6], ['包头', [107.4, 40.75], [106.2, 38.49], [105.19, 37.52], '兰州']),
  railway('jingbao', '京包线', [113, 41.2], ['北京', [115.28, 40.39], [114.88, 40.77], [113.3, 40.08], [113.1, 41.03], [111.67, 40.83], '包头']),
  railway('lanxin', '兰新线', [95, 40.5], ['兰州', [102.64, 37.93], [100.46, 38.94], [98.27, 39.8], [95.78, 40.52], [93.51, 42.82], [89.19, 42.94], '乌鲁木齐', [85.04, 44.32], [82.56, 45.17]]),
  railway('qingzang', '青藏铁路', [92, 33.5], [[101.78, 36.62], [99.04, 37.29], [97.37, 37.37], [94.9, 36.4], [94.95, 35.19], [92.47, 33.73], [91.98, 31.45], '拉萨']),
  railway('chengkun', '成昆铁路', [101.6, 27.8], ['成都', [103.83, 30.05], [103.47, 29.26], [102.27, 27.9], [101.72, 26.59], [101.87, 25.7], '昆明']),
  railway('chengyu', '成渝铁路', [105, 30.4], ['成都', [104.55, 30.4], [105.05, 29.59], [105.59, 29.4], [106.26, 29.29], '重庆']),
];

/* =====================================================================
 * 图层集合
 * ===================================================================== */
export const LAYERS: Record<string, ThematicLayer> = {
  relief: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'relief', category: 'natural', title: '地势地形', kind: 'choropleth',
    intro: '我国地势西高东低,呈三级阶梯状分布。点击地图查看各级阶梯的海拔与地形。',
    zones: [RELIEF_ZONES[1], RELIEF_ZONES[0], RELIEF_ZONES[2]], lines: RELIEF_LINES,
    legend: [
      { color: '#C8895A', label: '第一级阶梯 >4000m' },
      { color: '#E4C267', label: '第二级阶梯 1000~2000m' },
      { color: '#7CB45B', label: '第三级阶梯 <500m' },
    ],
    hit: (lon, lat) => zoneHit(RELIEF_ZONES, RELIEF_ORDER, lon, lat),
  },
  precip: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'precip', category: 'natural', title: '年降水量', kind: 'choropleth',
    intro: '我国降水由东南沿海向西北内陆递减。点击地图查看所在干湿区的年降水量范围。',
    zones: PRECIP_ZONES, lines: PRECIP_LINES,
    legend: [
      { color: '#3E8FB5', label: '湿润区 >800mm' },
      { color: '#8FC8A8', label: '半湿润区 400~800mm' },
      { color: '#E4C267', label: '半干旱区 200~400mm' },
      { color: '#D8A44B', label: '干旱区 <200mm' },
    ],
    hit: (lon, lat) => zoneHit(PRECIP_ZONES, PRECIP_ORDER, lon, lat),
  },
  temp: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'temp', category: 'natural', title: '气温', kind: 'choropleth',
    intro: '点击地图查看当地 1月/7月 均温区间;1月南北温差大,7月全国普遍高温。',
    zones: TEMP_PRESETS[0].zones, lines: TEMP_PRESETS[0].lines,
    legend: TEMP_PRESETS[0].legend,
    hit: (lon, lat) => zoneHit(TEMP_PRESETS[0].zones, TEMP_PRESETS[0].order, lon, lat),
  },
  tempzone: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'tempzone', category: 'natural', title: '温度带', kind: 'choropleth',
    intro: '我国划分寒温带、中温带、暖温带、亚热带、热带及高原温度带。点击地图查看当地温度带。',
    zones: TEMPZONE_ZONES,
    legend: [
      { color: '#E24B4A', label: '热带' },
      { color: '#E8A33C', label: '亚热带' },
      { color: '#C8895A', label: '暖温带' },
      { color: '#8FB8DE', label: '中温带' },
      { color: '#7F77DD', label: '寒温带' },
      { color: '#BA9D6B', label: '高原温度带' },
    ],
    hit: (lon, lat) => zoneHit(TEMPZONE_ZONES, TEMPZONE_ORDER, lon, lat),
  },
  terrain: {
    source: "数据来源：中国科学院资源环境科学数据中心（www.resdc.cn）",
    id: 'terrain', category: 'natural', title: '地形区', kind: 'annotation', image: 'content/geography/thematic-maps/images/terrain.jpg',
    intro: '主要高原、盆地、平原和丘陵。', zones: TERRAIN_ZONES, legend: [],
    hit: (lon, lat) => zoneHit(TERRAIN_ZONES, TERRAIN_ZONES.map(({ id }) => id).reverse(), lon, lat),
  },
  rivers: {
    source: '矢量：Natural Earth 1:10m 河道中心线与教学补绘。图谱：中国科学院资源环境科学数据中心。',
    id: 'rivers', category: 'natural', title: '河流水系', kind: 'annotation', image: 'content/geography/thematic-maps/images/rivers.jpg',
    intro: '从源头到河口，查看主要河流与京杭大运河。', legend: [], hit: () => null,
  },
  mountains: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'mountains', category: 'natural', title: '山脉分布', kind: 'annotation',
    intro: '我国主要山脉多呈东西向、东北—西南向延伸。点击山脉走向线查看名称。',
    lines: MOUNTAIN_LINES, legend: [], hit: () => null, hitLines: true,
  },
  climate: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'climate', category: 'natural', title: '气候类型', kind: 'choropleth',
    intro: '我国气候类型多样:温带大陆性、温带季风、亚热带季风、热带季风、高原山地气候。点击地图查看气候类型。',
    zones: CLIMATES, lines: CLIMATE_BOUNDARIES,
    legend: [
      { color: '#BA7517', label: '温带大陆性气候' },
      { color: '#15A98B', label: '温带季风气候' },
      { color: '#E1A100', label: '亚热带季风气候' },
      { color: '#E24B4A', label: '热带季风气候' },
      { color: '#7F77DD', label: '高原山地气候' },
    ],
    hit: (lon, lat) => {
      for (const id of CLIMATE_HIT) { const z = CLIMATES.find((x) => x.id === id); if (z && pointInRing(lon, lat, z.ring)) return id; }
      return null;
    },
  },
  population: {
    source: "依据初中地理教材(人教版)绘制",
    id: 'population', category: 'human', title: '人口密度', kind: 'choropleth',
    intro: '胡焕庸线(黑河—腾冲)以东集中了我国约94%的人口。点击地图查看人口疏密。',
    zones: POPULATION_ZONES, lines: POPULATION_LINES,
    legend: [
      { color: '#E07A5F', label: '人口稠密区' },
      { color: '#E8C98A', label: '人口稀疏区' },
    ],
    hit: (lon, lat) => zoneHit(POPULATION_ZONES, POPULATION_ORDER, lon, lat),
  },
  ethnic: {
    source: '矢量：教材示意。图谱：中国科学院资源环境科学数据中心。',
    id: 'ethnic', category: 'human', title: '民族分布', kind: 'choropleth', image: 'content/geography/thematic-maps/images/ethnic.jpg',
    intro: '主要聚居区示意，大杂居、小聚居、交错居住。', zones: ETHNIC_ZONES,
    legend: ETHNIC_ZONES.map(({ name, color }) => ({ label: name, color })),
    hit: (lon, lat) => zoneHit(ETHNIC_ZONES, ETHNIC_ZONES.map(({ id }) => id).reverse(), lon, lat),
  },
  basin: {
    source: "数据来源：中国科学院资源环境科学数据中心（www.resdc.cn）",
    id: 'basin', category: 'natural', title: '流域水系', kind: 'choropleth',
    intro: '我国划分为九大流域片(松辽河、海河、黄河、淮河、长江、珠江、东南诸河、西南诸河、内陆河)。点击查看流域。',
    zones: REAL_BASIN,
    legend: REAL_BASIN.map((z) => ({ color: z.color, label: z.name })),
    hit: (lon, lat) => zoneHit(REAL_BASIN, REAL_BASIN.map((z) => z.id), lon, lat),
  },
  climreg: {
    source: "数据来源：中国科学院资源环境科学数据中心（www.resdc.cn）",
    id: 'climreg', category: 'natural', title: '气候区划', kind: 'choropleth',
    intro: '中国气候区划:按温度带与干湿状况划分(北温带、中温带、南温带、北/中/南亚热带、中热带及高原气候区)。点击查看气候带。',
    zones: REAL_CLIMATE,
    legend: REAL_CLIMATE.map((z) => ({ color: z.color, label: z.name })),
    hit: (lon, lat) => zoneHit(REAL_CLIMATE, REAL_CLIMATE.map((z) => z.id), lon, lat),
  },
  agrzones: {
    source: "数据来源：中国科学院资源环境科学数据中心（www.resdc.cn）",
    id: 'agrzones', category: 'human', title: '农业区划', kind: 'choropleth',
    intro: '我国划分为九大农业区(东北平原、北方干旱半干旱、黄淮海平原、黄土高原、长江中下游、四川盆地及周边、云贵高原、华南、青藏高原)。点击查看农业区。',
    zones: REAL_AGR,
    legend: REAL_AGR.map((z) => ({ color: z.color, label: z.name })),
    hit: (lon, lat) => zoneHit(REAL_AGR, REAL_AGR.map((z) => z.id), lon, lat),
  },
  region6: {
    source: "数据来源：中国科学院资源环境科学数据中心（www.resdc.cn）",
    id: 'region6', category: 'human', title: '六大区域', kind: 'choropleth',
    intro: '中国划分为六大地理区域:东北、华北、西北、华东、西南、中南。点击查看区域。',
    zones: REAL_REGION6,
    legend: REAL_REGION6.map((z) => ({ color: z.color, label: z.name })),
    hit: (lon, lat) => zoneHit(REAL_REGION6, REAL_REGION6.map((z) => z.id), lon, lat),
  },
  region3: {
    source: "数据来源：中国科学院资源环境科学数据中心（www.resdc.cn）",
    id: 'region3', category: 'human', title: '三大地带', kind: 'choropleth',
    intro: '我国按经济发展水平划分为东部、中部、西部三大地带。点击查看地带。',
    zones: REAL_REGION3,
    legend: REAL_REGION3.map((z) => ({ color: z.color, label: z.name })),
    hit: (lon, lat) => zoneHit(REAL_REGION3, REAL_REGION3.map((z) => z.id), lon, lat),
  },
  agriculture: {
    source: '矢量：教材示意。图谱：中国科学院资源环境科学数据中心。',
    id: 'agriculture', category: 'human', title: '农业分布', kind: 'choropleth', image: 'content/geography/thematic-maps/images/agriculture.jpg',
    intro: '主要农业生产类型示意。', zones: AGRICULTURE_ORDER.map((id) => AGRICULTURE_ZONES.find((zone) => zone.id === id)!),
    legend: AGRICULTURE_ZONES.map(({ name, color }) => ({ label: name, color })),
    hit: (lon, lat) => zoneHit(AGRICULTURE_ZONES, [...AGRICULTURE_ORDER].reverse(), lon, lat),
  },
  railway: {
    source: '矢量：按铁路干线和枢纽概化。图谱：中国科学院资源环境科学数据中心。',
    id: 'railway', category: 'human', title: '铁路干线', kind: 'annotation', image: 'content/geography/thematic-maps/images/railway.jpg',
    intro: '主要铁路干线及枢纽城市。', lines: RAILWAY_LINES, legend: [],
    hit: () => null,
    hitLines: true,
  },
};

export const LAYER_ORDER: string[] = [
  'relief', 'precip', 'temp', 'tempzone', 'terrain', 'mountains', 'rivers', 'basin', 'climate', 'climreg',
  'population', 'ethnic', 'agriculture', 'agrzones', 'region6', 'region3', 'railway',
];
// 自然 / 人文 分类的图层 id 列表(保序)
export const NATURAL_ORDER = LAYER_ORDER.filter((id) => LAYERS[id].category === 'natural');
export const HUMAN_ORDER = LAYER_ORDER.filter((id) => LAYERS[id].category === 'human');

export function getZone(layer: ThematicLayer, id: string): Zone | undefined {
  return layer.zones?.find((z) => z.id === id);
}
export function getLine(layer: ThematicLayer, id: string): Line | undefined {
  return layer.lines?.find((l) => l.id === id);
}
