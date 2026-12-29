// 四种板块边界的课堂案例与演示阶段。
export type ScenarioId = 'cc-conv' | 'co-conv' | 'oo-div' | 'cc-div';

export type Step = { at: number; text: string };

export type Scenario = {
  id: ScenarioId;
  short: string;              // 按钮短名
  name: string;               // 全名
  leftName: string;           // 左板块名
  rightName: string;          // 右板块名
  leftKind: 'land' | 'ocean';
  rightKind: 'land' | 'ocean';
  motion: 'converge' | 'diverge';
  landform: string;           // 形成的地形
  example: string;            // 真实案例
  examplePos: [number, number]; // 案例经纬度(用于小地图定位)
  principle: string;          // 一句话原理
  steps: Step[];
};

export const SCENARIOS: Scenario[] = [
  {
    id: 'cc-conv',
    short: '陆陆碰撞',
    name: '两块大陆碰撞挤压',
    leftName: '印度洋板块(印度大陆)',
    rightName: '亚欧板块',
    leftKind: 'land', rightKind: 'land', motion: 'converge',
    landform: '褶皱山脉',
    example: '喜马拉雅山脉、青藏高原',
    examplePos: [85, 28],
    principle: '两块大陆相向挤压,岩层弯曲隆起,形成高大山脉。',
    steps: [
      { at: 0.0, text: '两块大陆板块相向移动,之间是古海洋(古地中海)。' },
      { at: 0.35, text: '海洋不断缩小,两块大陆越来越近。' },
      { at: 0.55, text: '两块大陆撞在一起,岩层受到强烈挤压。' },
      { at: 0.75, text: '岩层弯曲隆起,地面不断抬升——山脉正在长高。' },
      { at: 1.0, text: '形成褶皱山脉:这就是今天的喜马拉雅山,至今仍在升高。' },
    ],
  },
  {
    id: 'co-conv',
    short: '陆洋俯冲',
    name: '大洋板块俯冲到大陆之下',
    leftName: '大陆板块(南美大陆)',
    rightName: '大洋板块(纳斯卡板块)',
    leftKind: 'land', rightKind: 'ocean', motion: 'converge',
    landform: '海沟 + 海岸山脉',
    example: '安第斯山脉、秘鲁—智利海沟',
    examplePos: [-70, -20],
    principle: '大洋板块密度大、位置低,俯冲到大陆板块之下,交界处形成海沟,大陆一侧隆起成山。',
    steps: [
      { at: 0.0, text: '大洋板块(薄而重)与大陆板块(厚而轻)相向移动。' },
      { at: 0.35, text: '大洋板块向下弯折,开始插入大陆板块下方。' },
      { at: 0.55, text: '俯冲处地表下陷,形成深海沟。' },
      { at: 0.75, text: '俯冲板片释放的水促进上方地幔局部熔融，岩浆上涌形成火山弧。' },
      { at: 1.0, text: '形成海沟与海岸山脉:如安第斯山与秘鲁—智利海沟。' },
    ],
  },
  {
    id: 'oo-div',
    short: '大洋张裂',
    name: '两块大洋板块张裂分离',
    leftName: '大洋板块',
    rightName: '大洋板块',
    leftKind: 'ocean', rightKind: 'ocean', motion: 'diverge',
    landform: '海岭(洋中脊)',
    example: '大西洋中脊',
    examplePos: [-30, 0],
    principle: '板块张裂,岩浆沿裂缝上涌冷凝,形成海底山脉(海岭),海洋不断扩张。',
    steps: [
      { at: 0.0, text: '两块大洋板块背向移动,中间出现裂缝。' },
      { at: 0.35, text: '地下的岩浆沿裂缝向上涌出。' },
      { at: 0.55, text: '岩浆遇海水冷却凝固,堆成新的海底。' },
      { at: 0.75, text: '新海底向两侧扩张。岩石冷却时记录地磁极性，形成对称的磁异常条带。' },
      { at: 1.0, text: '形成海岭(洋中脊):大西洋就是这样每年扩张约 2 厘米。' },
    ],
  },
  {
    id: 'cc-div',
    short: '大陆张裂',
    name: '一块大陆张裂断开',
    leftName: '非洲板块(西侧)',
    rightName: '非洲板块(东侧)',
    leftKind: 'land', rightKind: 'land', motion: 'diverge',
    landform: '裂谷',
    example: '东非大裂谷',
    examplePos: [36, -3],
    principle: '大陆内部张裂,岩层断裂下陷形成裂谷;继续张裂会形成新的海洋。',
    steps: [
      { at: 0.0, text: '大陆内部受到张力,岩层开始被拉开。' },
      { at: 0.35, text: '岩层沿断层断裂,中间部分开始下沉。' },
      { at: 0.55, text: '断裂带下陷,两侧相对抬升。' },
      { at: 0.75, text: '裂谷越来越宽、越来越深。' },
      { at: 1.0, text: '形成裂谷:东非大裂谷未来可能成为新的海洋。' },
    ],
  },
];

export const byScenario = (id: ScenarioId) => SCENARIOS.find((s) => s.id === id)!;

export function stepIndexAt(s: Scenario, p: number): number {
  let idx = 0;
  for (let i = 0; i < s.steps.length; i++) if (p >= s.steps[i].at - 1e-6) idx = i;
  return idx;
}
