import { REAL_BOUNDARIES, REAL_PLATES, SUBDUCTION_ZONES } from './platesRealData';

/**
 * 六大板块 —— 真实边界数据
 * 数据来源: Peter Bird PB2002 板块模型(fraxen/tectonicplates, CC-BY 4.0)
 * 已按人教版教材归并为六大板块;边界为学术界标准板块边界,不再是手绘近似。
 */
export type Plate = {
  id: string;
  name: string;
  color: string;
  /** 板块由若干块组成(大陆本体 + 主要岛屿),每块是一个环 [lon,lat] */
  polygons: [number, number][][];
  /** 名称标注位置 */
  labelAt: [number, number];
  facts: { move: string; boundary: string; note: string };
};

/** 教学文案(按板块 id) */
const FACTS: Record<string, Plate['facts']> = {
  eurasian: {
    move: '整体向东南方向缓慢移动',
    boundary: '东缘与太平洋板块相撞(消亡边界),南缘与印度洋板块碰撞',
    note: '面积最大的板块,涵盖亚欧大陆大部',
  },
  african: {
    move: '向北移动,挤压亚欧板块',
    boundary: '北缘为消亡边界(地中海—喜马拉雅带),东部为生长边界',
    note: '包括非洲大陆及周边海域,东非大裂谷是陆地上的生长边界',
  },
  indian: {
    move: '向北移动,俯冲到亚欧板块之下',
    boundary: '与亚欧板块碰撞,形成喜马拉雅山脉与青藏高原',
    note: '包括印度半岛、阿拉伯半岛、澳大利亚及印度洋大部',
  },
  pacific: {
    move: '向四周扩张,向西俯冲到大陆板块之下',
    boundary: '四周几乎都是消亡边界,构成环太平洋火山地震带',
    note: '几乎全为海洋,是面积最大的大洋板块',
  },
  american: {
    move: '向西移动',
    boundary: '西缘为消亡边界(环太平洋带),中部大西洋中脊为生长边界',
    note: '包括南北美洲大陆及大西洋西部、太平洋东部',
  },
  antarctic: {
    move: '基本稳定,绕南极缓慢移动',
    boundary: '四周多为生长边界(洋中脊)',
    note: '几乎全在南极洲及周边海域',
  },
};

/** 名称标注位置(按最大块质心自动计算) */
function centroidOf(polygons: [number, number][][]): [number, number] {
  let best: [number, number][] = polygons[0];
  let bestLen = 0;
  for (const ring of polygons) if (ring.length > bestLen) { bestLen = ring.length; best = ring; }
  // 用环的顶点均值近似质心(区块形状不规则,但足够用于放标签)
  let sx = 0, sy = 0;
  for (const [x, y] of best) { sx += x; sy += y; }
  return [sx / best.length, sy / best.length];
}

export const PLATES: Plate[] = REAL_PLATES.map((rp) => ({
  id: rp.id,
  name: rp.name,
  color: rp.color,
  polygons: rp.polygons as [number, number][][],
  labelAt: centroidOf(rp.polygons as [number, number][][]),
  facts: FACTS[rp.id] ?? { move: '—', boundary: '—', note: '—' },
}));

/** 板块边界(真实数据,按相邻板块对分组) */
export const PLATE_BOUNDARIES = REAL_BOUNDARIES;

/** 火山地震带 = 真实的板块俯冲带(PB2002 Type=subduction)
 *  数据说明:火山与地震绝大多数发生在俯冲带,即环太平洋带与地中海—喜马拉雅带 */
export const SEISMIC_ZONES: [number, number][][] = SUBDUCTION_ZONES;

export const RENDER_ORDER = PLATES.map((p) => p.id);
export const HIT_ORDER = [...RENDER_ORDER].reverse();
export const byId = (id: string) => PLATES.find((p) => p.id === id)!;

function pointInRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > lat) !== (yj > lat)) && (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function inPlate(lon: number, lat: number, p: Plate): boolean {
  return p.polygons.some((ring) => pointInRing(lon, lat, ring));
}

/** 经度差(考虑 ±180° 环绕),0~180 */
function lonDelta(a: number, b: number): number {
  let d = Math.abs(a - b) % 360;
  if (d > 180) d = 360 - d;
  return d;
}

/** 经纬度落在哪个板块:上层优先;都不在则取最近板块(含经度环绕处理) */
export function plateAt(lon: number, lat: number): string {
  for (const id of HIT_ORDER) {
    const p = PLATES.find((x) => x.id === id);
    if (p && inPlate(lon, lat, p)) return id;
  }
  let best = PLATES[0].id, bd = Infinity;
  for (const p of PLATES) {
    const dx = lonDelta(p.labelAt[0], lon);
    const d = dx * dx + (p.labelAt[1] - lat) ** 2;
    if (d < bd) { bd = d; best = p.id; }
  }
  return best;
}
