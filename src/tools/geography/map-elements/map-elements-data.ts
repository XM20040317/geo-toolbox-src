// 地图三要素(七上):比例尺、方向、图例。

export type ScaleQuestion = {
  q: string;        // 题干
  hint?: string;    // 提示(可显示比例尺换算)
  options: string[];
  answer: number;
  explain: string;
};

// 比例尺换算练习:题干给出图上距离与比例尺,求实地距离(单位 km)。
export const SCALE_QUESTIONS: ScaleQuestion[] = [
  { q: '地图上 A、B 两地相距 4 厘米,该图比例尺为 1:1000000。两地的实地距离是多少?',
    hint: '比例尺 1:1000000 表示图上 1 厘米 = 实地 1000000 厘米 = 10 千米。',
    options: ['4 千米', '40 千米', '400 千米', '4000 千米'], answer: 1,
    explain: '4 厘米 × 10 千米/厘米 = 40 千米。' },
  { q: '线段式比例尺「0———5———10km」表示图上 1 厘米代表实地 5 千米。图上量得两地相距 3 厘米,实地距离是?',
    hint: '先读线段比例尺:图上 1 厘米 = 5 千米。',
    options: ['3 千米', '5 千米', '15 千米', '1.5 千米'], answer: 2,
    explain: '3 厘米 × 5 千米/厘米 = 15 千米。' },
  { q: '比例尺 1:50000 的地图上,一段公路图上长 2 厘米。这段公路实际长多少米?',
    hint: '1:50000 表示图上 1 厘米 = 50000 厘米 = 500 米。',
    options: ['500 米', '1000 米', '5000 米', '100 米'], answer: 1,
    explain: '2 厘米 × 500 米/厘米 = 1000 米。' },
  { q: '下列比例尺中,表示内容最详细(比例尺最大)的是?',
    hint: '比例尺是一个分数,分母越小,比例尺越大、内容越详细。',
    options: ['1:1000', '1:100000', '1:1000000', '1:10000000'], answer: 0,
    explain: '分母最小(1000)的比例尺最大,表示的实地范围最小但内容最详细。' },
  { q: '一幅地图比例尺为 1:2000000,图上 5 厘米对应实地多少千米?',
    hint: '1:2000000 → 图上 1 厘米 = 2000000 厘米 = 20 千米。',
    options: ['50 千米', '100 千米', '200 千米', '20 千米'], answer: 1,
    explain: '5 厘米 × 20 千米/厘米 = 100 千米。' },
];

export type DirectionQuestion = {
  q: string;
  context: string;   // 情境描述(定向方法)
  method: 'general' | 'compass' | 'grid';  // 一般定向/指向标定向/经纬网定向
  options: string[];
  answer: number;
  explain: string;
};

export const DIRECTION_QUESTIONS: DirectionQuestion[] = [
  { q: '某地图按「上北下南,左西右东」定向。B 点位于 A 点的什么方向?',
    context: '一般定向法:地图上没有指向标和经纬网时使用。',
    method: 'general', options: ['东北', '西南', '东南', '西北'], answer: 0,
    explain: 'B 在 A 的右上方(上为北、右为东),即东北方向。' },
  { q: '指向标地图中,指向标箭头指向北方。若某地在某地南方,应沿指向标看?',
    context: '指向标定向:箭头始终指向北方。',
    method: 'compass', options: ['指向标箭头方向', '指向标箭头反方向', '指向标箭头左方', '指向标箭头右方'], answer: 1,
    explain: '指向标箭头指向北,南方是其反方向(下)。' },
  { q: '经纬网地图中,甲地(40°N, 110°E)在乙地(30°N, 100°E)的什么方向?',
    context: '经纬网定向:纬线指示东西,经线指示南北。',
    method: 'grid', options: ['东北', '西北', '东南', '西南'], answer: 0,
    explain: '甲的纬度(40°N)高于乙(30°N)在北,经度(110°E)大于乙(100°E)在东,故为东北方向。' },
  { q: '河流一般从高处流向低处。图中河流自北向南流,则河流流向指向地图的?',
    context: '一般定向法。',
    method: 'general', options: ['上方', '下方', '左方', '右方'], answer: 1,
    explain: '北在上方,自北向南即从上往下,指向地图下方。' },
  { q: '某地经纬度 (20°S, 60°W),另一地 (10°S, 70°W)。前者在后者的什么方向?',
    context: '经纬网定向:纬度南大南、经度西大西。',
    method: 'grid', options: ['西北', '西南', '东南', '东北'], answer: 2,
    explain: '纬度 20°S 在 10°S 之南,经度 60°W 在 70°W 之东,故为东南方向。' },
];

export type LegendItem = {
  label: string;   // 名称
  glyph: string;   // 图例符号(HTML/emoji/SVG)
  desc: string;
};

export const LEGEND_ITEMS: LegendItem[] = [
  { label: '河流', glyph: '〰', desc: '蓝色弯曲细线' },
  { label: '湖泊', glyph: '◯', desc: '蓝色闭合图形' },
  { label: '山峰', glyph: '▲', desc: '实心三角' },
  { label: '铁路', glyph: '═', desc: '黑白相间短线' },
  { label: '公路', glyph: '—', desc: '细实线' },
  { label: '城市', glyph: '●', desc: '实心圆点' },
  { label: '国界', glyph: '·—·', desc: '点划线' },
  { label: '省界', glyph: '‥‥', desc: '虚线' },
  { label: '沙漠', glyph: '≋', desc: '密集点状' },
  { label: '森林', glyph: '♣', desc: '树状符号' },
  { label: '居民点', glyph: '○', desc: '空心圆圈' },
  { label: '比例尺', glyph: '┃0━', desc: '线段比例尺' },
];
