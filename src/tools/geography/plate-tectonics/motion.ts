// 板块运动演示 —— 4 种典型场景的剖面几何与解说(人教版七上「海陆变迁」)。
// 设计: 一个进度值 p(0→1) 驱动全部形变,老师点播放即可看到"板块运动→地形变化"的全过程。
// 坐标: viewBox 0 0 900 440; 地表基准 y0, 岩石圈底 y1, 地幔底 y2。

export const VIEW_W = 900;
export const VIEW_H = 440;
const Y0 = 190;   // 地表基准线
const Y1 = 330;   // 岩石圈底(软流层顶)
const Y2 = 440;   // 画面底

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

// ---------- 几何工具 ----------
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 平滑过渡 */
const smooth = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

export type Poly = { pts: [number, number][]; fill: string; stroke?: string; dash?: boolean };
export type Label = { x: number; y: number; text: string; size?: number; color?: string };
export type Marker = { x: number; y: number; r: number; color: string; pulse?: boolean };

export type SceneShape = {
  polys: Poly[];
  labels: Label[];
  markers: Marker[];
  /** 地表是否被海水覆盖(用于画水) */
  water?: { y: number; pts: [number, number][] };
};

/** 生成地表轮廓点(带一处隆起/凹陷),用于陆陆碰撞等场景 */
function surface(
  from: number, to: number, n: number,
  base: number, bump: { center: number; height: number; width: number }[],
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = from + (to - from) * (i / n);
    let y = base;
    for (const b of bump) {
      const d = (x - b.center) / b.width;
      y -= b.height * Math.exp(-(d * d));
    }
    out.push([x, y]);
  }
  return out;
}

/** 把一个地表点列 + 深度,变成闭合的多边形(板块剖面) */
function bodyFromSurface(surf: [number, number][], bottom: number): [number, number][] {
  const pts: [number, number][] = [...surf];
  const last = surf[surf.length - 1], first = surf[0];
  pts.push([last[0], bottom], [first[0], bottom]);
  return pts;
}

/**
 * 场景几何: 输入场景与进度 p(0→1),输出当前帧的所有图形。
 */
export function buildScene(s: Scenario, pRaw: number): SceneShape {
  const p = clamp01(pRaw);
  const polys: Poly[] = [];
  const labels: Label[] = [];
  const markers: Marker[] = [];
  let water: SceneShape['water'];

  // 地幔(软流层)统一铺在底部
  polys.push({ pts: [[0, Y1], [VIEW_W, Y1], [VIEW_W, Y2], [0, Y2]], fill: '#E8D9C0' });

  const CX = VIEW_W / 2;   // 接触/分离中心

  if (s.id === 'cc-conv') {
    // 靠近: 0→0.5 移动; 0.5→1 挤压隆起
    const approach = smooth(p / 0.5);
    const gap = (1 - approach) * 110;
    const hs = 96 * smooth((p - 0.45) / 0.55);   // 山高
    const leftEnd = CX - gap;
    const rightStart = CX + gap;
    const surfL = surface(0, leftEnd, 40, Y0, [{ center: leftEnd - 40, height: hs * 0.5, width: 70 }]);
    const surfR = surface(rightStart, VIEW_W, 40, Y0, [{ center: rightStart + 40, height: hs * 0.5, width: 70 }]);
    polys.push({ pts: bodyFromSurface(surfL, Y1), fill: '#DFC98F', stroke: '#B99B5E' });
    polys.push({ pts: bodyFromSurface(surfR, Y1), fill: '#E3CFA0', stroke: '#B99B5E' });
    // 隆起的山体(两板块挤压的产物,画在缝隙处)
    if (hs > 2) {
      const peak = surface(CX - 95, CX + 95, 40, Y0, [
        { center: CX, height: hs, width: 34 },
        { center: CX - 58, height: hs * 0.55, width: 30 },
        { center: CX + 58, height: hs * 0.55, width: 30 },
      ]);
      polys.push({ pts: bodyFromSurface(peak, Y1), fill: '#C9A46A', stroke: '#9C7A42' });
    }
    labels.push({ x: 90, y: Y0 - 14, text: s.leftName.split('(')[0], size: 13 });
    labels.push({ x: VIEW_W - 130, y: Y0 - 14, text: s.rightName, size: 13 });
    if (hs > 30) {
      labels.push({ x: CX, y: Y0 - hs - 12, text: '山脉', size: 15, color: '#8A5A2B' });
      markers.push({ x: CX, y: Y0 - hs, r: 6, color: '#E24B4A', pulse: true });
    }
    labels.push({ x: VIEW_W - 78, y: Y2 - 14, text: '软流层', size: 12, color: '#9C7A42' });
  }

  else if (s.id === 'co-conv') {
    const approach = smooth(p / 0.45);
    const gap = (1 - approach) * 120;
    const sub = smooth((p - 0.35) / 0.65);          // 俯冲程度
    const trench = 26 * sub;                        // 海沟深度
    const mt = 70 * smooth((p - 0.5) / 0.5);        // 大陆边缘山脉高度
    const edge = CX - gap;                          // 大陆边缘 x
    const oEdge = CX + gap;                         // 大洋板块左端 x
    // 大陆板块(左): 靠近边缘处隆起
    const surfC = surface(0, edge, 40, Y0, [
      { center: edge - 55, height: mt, width: 46 },
      { center: edge, height: -trench * 0.5, width: 26 },  // 边缘略下陷
    ]);
    polys.push({ pts: bodyFromSurface(surfC, Y1), fill: '#DFC98F', stroke: '#B99B5E' });
    if (water) { /* noop */ }
    // 大洋板块(右): 薄, 且左端向下弯折插入大陆之下
    const oTop = Y0 + 16;
    const oBot = Y1 - 34;
    const dip = sub * 150;   // 板片插下去的深度
    const oSurf = surface(oEdge, VIEW_W, 30, oTop, []);
    // 板片: 从 (oEdge, oTop) 斜向左下到 (edge - 30 - dip*0.5, oBot + dip*0.35)
    const tipX = edge - 10 - dip * 0.65;
    const tipY = oBot + dip * 0.28;
    const slab: [number, number][] = [
      ...oSurf,
      [VIEW_W, oBot], [tipX + 34, tipY], [tipX, tipY - 8], [edge - 6, oTop + 22],
    ];
    polys.push({ pts: slab, fill: '#9CC3DB', stroke: '#6B9AB8' });
    // 海沟水体
    water = { y: Y0, pts: [[edge + 2, Y0 + 8], [oEdge, Y0 + 4], [VIEW_W, Y0 - 4], [VIEW_W, Y0 + 60], [edge + 2, Y0 + 60]] };
    labels.push({ x: 80, y: Y0 - 16, text: '大陆板块', size: 13 });
    labels.push({ x: VIEW_W - 120, y: Y0 + 34, text: '大洋板块', size: 13, color: '#2E6C8E' });
    if (mt > 24) labels.push({ x: edge - 55, y: Y0 - mt - 10, text: '海岸山脉', size: 14, color: '#8A5A2B' });
    if (trench > 8) {
      labels.push({ x: edge + 26, y: Y0 + 30, text: '海沟', size: 14, color: '#1D4E6B' });
      markers.push({ x: edge + 10, y: Y0 + 10, r: 6, color: '#E24B4A', pulse: true });
    }
    if (sub > 0.3) labels.push({ x: tipX + 40, y: tipY + 14, text: '俯冲的板片', size: 12, color: '#2E6C8E' });
    labels.push({ x: VIEW_W - 78, y: Y2 - 14, text: '软流层', size: 12, color: '#9C7A42' });
  }

  else if (s.id === 'oo-div') {
    const spread = smooth(p) * 130;      // 分离距离
    const ridge = 46 * smooth((p - 0.25) / 0.75);  // 海岭高度
    const leftEnd = CX - spread;
    const rightStart = CX + spread;
    const oTop = Y0 + 10;
    const surfL = surface(0, leftEnd, 30, oTop, [{ center: leftEnd - 26, height: ridge * 0.5, width: 40 }]);
    const surfR = surface(rightStart, VIEW_W, 30, oTop, [{ center: rightStart + 26, height: ridge * 0.5, width: 40 }]);
    polys.push({ pts: bodyFromSurface(surfL, Y1), fill: '#9CC3DB', stroke: '#6B9AB8' });
    polys.push({ pts: bodyFromSurface(surfR, Y1), fill: '#9CC3DB', stroke: '#6B9AB8' });
    // 中间新生的海岭
    if (ridge > 3) {
      const r = surface(CX - spread - 10, CX + spread + 10, 30, oTop, [{ center: CX, height: ridge, width: spread * 0.42 + 18 }]);
      polys.push({ pts: bodyFromSurface(r, Y1 - 9), fill: '#B9D4E6', stroke: '#6B9AB8' });
    }
    // 岩浆上涌(未凝固时)
    if (p > 0.2 && p < 0.85) {
      const mag: [number, number][] = [[CX - 12, Y1 + 66], [CX + 12, Y1 + 66], [CX + 7, oTop + 12], [CX - 7, oTop + 12]];
      polys.push({ pts: mag, fill: '#E2664A', stroke: '#B8442C' });
      markers.push({ x: CX, y: oTop + 20, r: 6, color: '#E2664A', pulse: true });
    }
    // 海水
    water = { y: oTop, pts: [[0, oTop - 26], [CX - spread, oTop - 12], [CX, oTop - ridge], [CX + spread, oTop - 12], [VIEW_W, oTop - 26], [VIEW_W, oTop + 8], [0, oTop + 8]] };
    labels.push({ x: 70, y: oTop + 40, text: '大洋板块', size: 13, color: '#2E6C8E' });
    labels.push({ x: VIEW_W - 130, y: oTop + 40, text: '大洋板块', size: 13, color: '#2E6C8E' });
    if (ridge > 14) {
      labels.push({ x: CX, y: oTop - ridge - 14, text: '海岭(洋中脊)', size: 15, color: '#1D4E6B' });
      markers.push({ x: CX, y: oTop - ridge, r: 6, color: '#E2664A', pulse: true });
    }
    labels.push({ x: VIEW_W - 78, y: Y2 - 14, text: '软流层(岩浆)', size: 12, color: '#9C7A42' });
  }

  else {
    // cc-div: 大陆张裂
    const spread = smooth(p) * 120;
    const sag = 60 * smooth((p - 0.2) / 0.8);       // 中间下陷深度
    const shoulder = 34 * smooth((p - 0.45) / 0.55); // 两侧抬升
    const leftEnd = CX - spread;
    const rightStart = CX + spread;
    const surfL = surface(0, leftEnd, 36, Y0, [
      { center: leftEnd - 46, height: shoulder, width: 52 },
      { center: leftEnd, height: -sag * 0.45, width: 30 },
    ]);
    const surfR = surface(rightStart, VIEW_W, 36, Y0, [
      { center: rightStart + 46, height: shoulder, width: 52 },
      { center: rightStart, height: -sag * 0.45, width: 30 },
    ]);
    polys.push({ pts: bodyFromSurface(surfL, Y1), fill: '#DFC98F', stroke: '#B99B5E' });
    polys.push({ pts: bodyFromSurface(surfR, Y1), fill: '#E3CFA0', stroke: '#B99B5E' });
    // 谷底(下陷的中间块)
    const floor = surface(CX - spread - 6, CX + spread + 6, 30, Y0 + sag * 0.5, []);
    polys.push({ pts: bodyFromSurface(floor, Y1 - 6), fill: '#C9A46A', stroke: '#9C7A42' });
    // 断层线
    if (p > 0.3) {
      const f1: Poly = { pts: [[leftEnd, Y0 + 4], [leftEnd - 12, Y1 - 20]], fill: 'none', stroke: '#8A5A2B', dash: true };
      const f2: Poly = { pts: [[rightStart, Y0 + 4], [rightStart + 12, Y1 - 20]], fill: 'none', stroke: '#8A5A2B', dash: true };
      polys.push(f1, f2);
      markers.push({ x: CX, y: Y0 + sag * 0.5, r: 6, color: '#E24B4A', pulse: true });
    }
    labels.push({ x: 70, y: Y0 - 46, text: '非洲板块', size: 13 });
    labels.push({ x: VIEW_W - 130, y: Y0 - 46, text: '非洲板块', size: 13 });
    if (sag > 20) labels.push({ x: CX, y: Y0 + sag * 0.5 + 26, text: '裂谷', size: 15, color: '#8A5A2B' });
    labels.push({ x: VIEW_W - 78, y: Y2 - 14, text: '软流层', size: 12, color: '#9C7A42' });
  }

  return { polys, labels, markers, water };
}

/** 当前进度应显示的解说条目索引 */
export function stepIndexAt(s: Scenario, p: number): number {
  let idx = 0;
  for (let i = 0; i < s.steps.length; i++) if (p >= s.steps[i].at - 1e-6) idx = i;
  return idx;
}
