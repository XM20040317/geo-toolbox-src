import * as THREE from 'three';
import { ridgeProfile, type HeightFn } from './slab';
import { makeTerrainField } from './terrain';
import { makeVolcano } from './magma';
import type { DeformMode } from './deform';
import type { ScenarioId } from './motion';

// —— 世界尺度 ——
export const SLAB_DEPTH = 7;         // 板块进深(Z 方向)
const BASE_THICK = 2.6;              // 常规厚度(加厚,避免"纸片感")

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

export type SlabSpec = {
  key: string;
  x: number; y?: number; z?: number;
  width: number; depth?: number; thickness?: number;
  topY: HeightFn;
  color: number;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  /** 顶点着色方式: 'trench' = 俯冲剖面专用(按 X 分区 + 按高度分层) */
  vertexPaint?: string;
  /** 边界形变(局部坐标) */
  deform?: {
    mode: DeformMode;
    contactX: number;      // 边界在板块局部坐标下的 x
    reach?: number;
    amount?: number;
    side?: 1 | -1;
    seed?: number;
  };
};

export type Scene3DSpec = {
  slabs: SlabSpec[];
  water?: { y: number; width: number };
  magma?: { x: number; y: number; radius: number; height: number };
  subduct?: { x: number; y: number; length: number; dip: number };
  labels: { text: string; x: number; y: number; z: number; size?: number; color?: string }[];
  markers: { x: number; y: number; z: number; color: number }[];
  hint: string;
};

/**
 * 依据场景与进度,生成 3D 场景描述。
 * progress: 0→1
 *
 * 地形一律用 makeTerrainField(噪声)生成,不再用解析式高斯;
 * 边界变形交给 deform(在渲染层应用),因此板块边缘会真实地挤压/俯冲/撕裂。
 */
export function buildScene3D(id: ScenarioId, progress: number): Scene3DSpec {
  const p = clamp01(progress);
  const D = SLAB_DEPTH;

  // ================= 陆陆碰撞 =================
  if (id === 'cc-conv') {
    const approach = smooth(p / 0.55);
    const gap = (1 - approach) * 4.2;
    const grow = smooth((p - 0.4) / 0.6);      // 造山进度
    const peak = 4.6 * grow;

    const leftW = 12, rightW = 12;
    // 边缘严格相接:gap=0 时两板边缘都在 x=0,隆起才能合成一座完整的山
    const leftCx = -gap - leftW / 2;
    const rightCx = gap + rightW / 2;

    // 真实噪声地形做基底: 高原、台地、丘陵
    const leftBase = makeTerrainField({ plateW: leftW, plateD: D, seed: 3, mountBias: 0.4, land: true });
    const rightBase = makeTerrainField({ plateW: rightW, plateD: D, seed: 11, mountBias: 0.4, land: true });

    const slabs: SlabSpec[] = [
      {
        key: 'left', x: leftCx, width: leftW, topY: leftBase, color: 0xC9A46A, roughness: 0.92,
        // 内侧边缘挤压隆起 → 两块板贴合处自然合成山脉
        deform: { mode: 'converge', contactX: leftW / 2, reach: 3.4, amount: peak * 0.82, side: -1, seed: 4 },
      },
      {
        key: 'right', x: rightCx, width: rightW, topY: rightBase, color: 0xD3B27C, roughness: 0.9,
        deform: { mode: 'converge', contactX: -rightW / 2, reach: 3.4, amount: peak * 0.82, side: 1, seed: 9 },
      },
    ];

    return {
      slabs,
      labels: [
        { text: '印度洋板块', x: leftCx, y: 1.1, z: D / 2 + 0.9, size: 0.9 },
        { text: '亚欧板块', x: rightCx, y: 1.1, z: D / 2 + 0.9, size: 0.9 },
        ...(grow > 0.3 ? [{ text: '喜马拉雅山脉', x: 0, y: peak * 0.92 + 1.6, z: 0, size: 1.15, color: '#8A5A2B' }] : []),
      ],
      markers: grow > 0.45
        ? [{ x: 0, y: peak * 0.6, z: D / 2 - 0.3, color: 0xE24B4A }]
        : [],
      hint: grow > 0.45 ? '岩层挤压隆起 → 山脉' : '两块大陆相向移动',
    };
  }

  // ================= 陆洋俯冲 =================
  // ★ 技术方案:用【一整块连续地形网格】,而不是两块几何体拼接。
  //   拼接会产生接缝/遮挡/透明度问题(海沟处会露出空隙);
  //   单块网格则天然连续,海沟就是地形自己的凹陷。
  //   板块改用【顶点颜色】区分(左=大陆、右=大洋),不再做几何分割。
  if (id === 'co-conv') {
    const sub = smooth((p - 0.26) / 0.74);          // 俯冲进度
    const mt = 4.4 * smooth((p - 0.38) / 0.62);     // 海岸山脉高度(调高,更醒目)
    const MTN_X = -5.2;                              // 山脉中心位置(陆地上,距海沟约 5 单位)
    const trenchD = 2.3 * sub;                       // 海沟深度

    const TOTAL_W = 31;
    const detail = makeTerrainField({ plateW: 26, plateD: D, seed: 33, mountBias: 0.14, land: false });

    /** 完整剖面:大陆 → 海岸山脉 → 大陆坡 → 海沟 → 洋坡 → 外缘隆起 → 洋盆 */
    const profile = (x: number): number => {
      // ---- ① 基础剖面(不含山脉) ----
      let base: number;
      if (x < -6) {
        const inland = Math.min(1, (-6 - x) / 5.5);
        base = 0.55 + inland * 0.95;                 // 大陆:越往内陆越高
      } else if (x < 0) {
        const t = (x + 6) / 6;                       // 大陆坡:陡降到沟底
        base = 0.55 + (-trenchD - 0.55) * Math.pow(t, 1.75);
      } else if (x < 3.2) {
        const t = x / 3.2;                           // 洋坡:缓升
        base = -trenchD + (-0.6 + trenchD) * Math.pow(t, 0.8);
      } else if (x < 5.4) {
        const t = (x - 3.2) / 2.2;                   // 外缘隆起
        base = -0.6 + 0.3 * sub * Math.sin(t * Math.PI);
      } else {
        base = -0.6;                                  // 深海平原
      }
      // ---- ② 海岸山脉:独立叠加 ----
      // 之前把山脉写进了 x<-6 的分支里,而峰值(≈-4.4)不在该分支 → 山脉根本没长出来。
      // 现在单独叠加,并做【非对称山形】:向海一侧陡(临海山崖)、向陆一侧缓(融入高原)。
      let mtn = 0;
      if (x < -1.4) {
        const w = x < MTN_X ? 2.9 : 1.7;              // 向陆宽 / 向海窄
        mtn = mt * Math.exp(-Math.pow((x - MTN_X) / w, 2));
      }
      return base + mtn;
    };

    const cones = [-2.15, 0.1, 2.35].map((z, i) => makeVolcano(-5.5 - i * 0.2, z, 1.28, mt * (i === 1 ? 0.38 : 0.28)));
    const topY: HeightFn = (x, z) => profile(x) + detail(x, z) * 0.32 + cones.reduce((sum, cone) => sum + cone(x, z), 0);

    const slabs: SlabSpec[] = [{
      key: 'terrain', x: 0, width: TOTAL_W, depth: D, thickness: BASE_THICK * 1.1,
      topY, color: 0xffffff, roughness: 0.9,
      // 标记:这一块用"俯冲剖面"专用着色(按 X 分区 + 按高度分层)
      vertexPaint: 'trench',
    }];

    // 俯冲板片:从沟底斜插入大陆之下
    const subduct = sub > 0.06
      ? { x: 0.4, y: -trenchD - 0.25, length: 7.0 + sub * 2.5, dip: 14 + sub * 9 }
      : undefined;

    return {
      slabs,
      subduct,
      magma: mt > 0.3 ? { x: -5.7, y: topY(-5.7, 0.1), radius: 0.52, height: 1.7 + mt * 0.26 } : undefined,
      water: { y: 0.05, width: TOTAL_W },
      labels: [
        { text: '大陆板块', x: -9.5, y: 2.6, z: D / 2 + 0.9, size: 0.9 },
        { text: '大洋板块', x: 11, y: 0.5, z: D / 2 + 0.9, size: 0.9 },
        ...(mt > 0.9 ? [{ text: '海岸山脉', x: -4.4, y: mt + 1.5, z: 0, size: 1.05, color: '#8A5A2B' }] : []),
        ...(sub > 0.3 ? [{ text: '海沟', x: 0, y: 0.75, z: 0, size: 1.15, color: '#123A5C' }] : []),
        ...(sub > 0.5 ? [{ text: '俯冲板片', x: -3.2, y: -trenchD - 2.2, z: 0, size: 0.9, color: '#1D4E6B' }] : []),
      ],
      markers: sub > 0.3 ? [{ x: 0, y: 0.35, z: D / 2 - 0.3, color: 0xE24B4A }] : [],
      hint: sub > 0.5 ? '大洋板块俯冲 → 海沟 + 山脉' : '大洋板块向大陆靠近',
    };
  }

  // ================= 大洋张裂 =================
  if (id === 'oo-div') {
    const spread = smooth(p) * 4.4;
    const ridge = 1.9 * smooth((p - 0.2) / 0.8);
    const magmaT = clamp01((p - 0.15) / 0.35) * (1 - clamp01((p - 0.8) / 0.2));

    const halfW = 11;
    const baseL = makeTerrainField({ plateW: halfW, plateD: D, seed: 41, mountBias: 0.24, land: false });
    const baseR = makeTerrainField({ plateW: halfW, plateD: D, seed: 47, mountBias: 0.24, land: false });

    const slabs: SlabSpec[] = [
      {
        key: 'L', x: -spread - halfW / 2, width: halfW, thickness: BASE_THICK * 0.6, topY: baseL,
        color: 0x7FA8BE, roughness: 0.75,
      },
      {
        key: 'R', x: spread + halfW / 2, width: halfW, thickness: BASE_THICK * 0.6, topY: baseR,
        color: 0x7FA8BE, roughness: 0.75,
      },
    ];
    if (ridge > 0.06) {
      const newW = spread * 2;
      const newWithVolcano = (x: number, z: number) => {
        const width = Math.max(0.6, spread * 0.48);
        const shoulders = ridgeProfile(x + width * 0.38, ridge * 0.68, width)
          + ridgeProfile(x - width * 0.38, ridge * 0.68, width);
        const center = -0.86 + shoulders - ridgeProfile(x, ridge * 0.59, 0.37) + Math.sin(z * 1.54 + x) * 0.06;
        const edge = x < 0 ? baseL(halfW / 2, z) : baseR(-halfW / 2, z);
        return THREE.MathUtils.lerp(center, edge, smooth((Math.abs(x) / spread - 0.65) / 0.35));
      };
      slabs.push({
        key: 'new', x: 0, width: newW, thickness: BASE_THICK * 0.6,
        topY: newWithVolcano,
        color: 0x9CC3DB, roughness: 0.7,
      });
    }

    return {
      slabs,
      // 喷口必须在海岭【顶部】之上,否则粒子全被地形遮住
      magma: magmaT > 0.02
        ? { x: 0, y: -0.45 + ridge + 0.15, radius: 0.8, height: 2.8 + spread * 0.4 }
        : undefined,
      water: { y: 0.05, width: 22 + 2 * spread },
      labels: [
        { text: '大洋板块', x: -spread - halfW / 2, y: 0.9, z: D / 2 + 0.9, size: 0.9 },
        { text: '大洋板块', x: spread + halfW / 2, y: 0.9, z: D / 2 + 0.9, size: 0.9 },
        ...(ridge > 0.4 ? [{ text: '海岭(洋中脊)', x: 0, y: ridge + 1.0, z: 0, size: 1.1, color: '#1D4E6B' }] : []),
        ...(magmaT > 0.2 ? [{ text: '岩浆上涌', x: 0, y: 2.6, z: D / 2 + 0.9, size: 0.95, color: '#C0392B' }] : []),
      ],
      markers: magmaT > 0.2 ? [{ x: 0, y: 0.5, z: D / 2 - 0.3, color: 0xE2664A }] : [],
      hint: magmaT > 0.2 ? '岩浆上涌冷凝 → 新海底' : '板块张裂分离',
    };
  }

  // ================= 大陆张裂 =================
  const spread = smooth(p) * 4.0;
  const sag = 3.4 * smooth((p - 0.15) / 0.85);

  const halfW = 11;
  const baseL = makeTerrainField({ plateW: halfW, plateD: D, seed: 61, mountBias: 0.45, land: true });
  const baseR = makeTerrainField({ plateW: halfW, plateD: D, seed: 67, mountBias: 0.45, land: true });

  const slabs: SlabSpec[] = [
    {
      key: 'L', x: -spread - halfW / 2, width: halfW, topY: baseL, color: 0xC9A46A, roughness: 0.92,
      deform: { mode: 'diverge', contactX: halfW / 2, reach: 1.05, amount: sag * 0.5, side: -1, seed: 14 },
    },
    {
      key: 'R', x: spread + halfW / 2, width: halfW, topY: baseR, color: 0xD3B27C, roughness: 0.9,
      deform: { mode: 'diverge', contactX: -halfW / 2, reach: 1.05, amount: sag * 0.5, side: 1, seed: 17 },
    },
  ];
  if (sag > 0.06) {
    const gw = spread * 2 + 1.0;
    slabs.push({
      key: 'graben', x: 0, width: gw, thickness: BASE_THICK * 0.85, y: -sag * 0.5,
      topY: makeTerrainField({ plateW: gw, plateD: D, seed: 71, mountBias: 0.25, land: true }),
      color: 0xB08A55, roughness: 0.95,
    });
  }

  return {
    slabs,
    labels: [
      { text: '非洲板块', x: -spread - halfW / 2, y: 2.0, z: D / 2 + 0.9, size: 0.9 },
      { text: '非洲板块', x: spread + halfW / 2, y: 2.0, z: D / 2 + 0.9, size: 0.9 },
      ...(sag > 0.6 ? [{ text: '东非大裂谷', x: 0, y: -sag * 0.5 + 1.2, z: 0, size: 1.1, color: '#8A5A2B' }] : []),
    ],
    markers: sag > 0.6 ? [{ x: 0, y: -sag * 0.5 + 0.3, z: D / 2 - 0.3, color: 0xE24B4A }] : [],
    hint: sag > 0.5 ? '岩层断裂下陷 → 裂谷' : '大陆被拉开',
  };
}

/** 生成文字标签贴图 Sprite */
/**
 * 生成文字标签。
 * @param worldHeight 给定则按【世界空间高度】定尺寸(推荐:比例稳定,不随字数变化);
 *                    不给则用旧的像素比例。
 */
export function makeLabel(text: string, color = '#2C3E50', depthTest = false, worldHeight?: number): THREE.Sprite {
  // 参数与成熟教学实现保持一致: 粗体、无描边、字号与内边距成固定比例
  const FS = 46;
  const PAD = 16;
  const FONT = `bold ${FS}px "PingFang SC","Microsoft YaHei",sans-serif`;

  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d')!;
  ctx.font = FONT;
  const tw = ctx.measureText(text).width;
  canvas.width = Math.ceil(tw + PAD * 2);
  canvas.height = Math.ceil(FS + PAD * 2);

  // 注意:设置 canvas 尺寸会重置上下文,需重新设字体
  ctx = canvas.getContext('2d')!;
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  // 轻微阴影:在复杂球面底图上保持可读(比描边柔和)
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = color;
  ctx.fillText(text, PAD, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest, depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  if (worldHeight) {
    sprite.scale.set((canvas.width / canvas.height) * worldHeight, worldHeight, 1);
  } else {
    sprite.scale.set(canvas.width / 44, canvas.height / 44, 1);
  }
  return sprite;
}

/** 岩石材质(可选顶点色渐变) */
export function rockMaterial(color: number, roughness = 0.92, vertexColors = false): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, flatShading: false, vertexColors });
}

/**
 * 俯冲剖面专用着色:
 *   左侧(x<0)= 大陆(低处深褐岩体 → 高处浅黄台地)
 *   右侧(x>0)= 大洋(海沟深处深蓝 → 浅海/洋盆 浅蓝)
 * 板块靠颜色区分,而不是几何分割,所以地表天然连续、海沟不会"漏风"。
 */
export function applyTrenchColors(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const smooth = (k: number) => k * k * (3 - 2 * k);

  const contLow = new THREE.Color(0x7A5C36);    // 大陆低处
  const contHigh = new THREE.Color(0xE6D6AC);   // 大陆高处
  const oceaDeep = new THREE.Color(0x0E283D);   // 海沟最深处
  const oceaShallow = new THREE.Color(0x82AEC6); // 洋盆

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    if (x < 0) {
      const k = Math.min(1, Math.max(0, (y + 0.7) / 4.5));
      c.copy(contLow).lerp(contHigh, smooth(k));
    } else {
      // 大洋:y 从 -2.4(沟底) 到 -0.4(洋盆)
      const k = Math.min(1, Math.max(0, (y + 2.4) / 2.0));
      c.copy(oceaDeep).lerp(oceaShallow, smooth(k));
    }
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

/**
 * 按高度给顶点着色: 低处深褐(岩体), 高处浅灰白(裸岩/雪线)。
 * 让山脉有真实的高程层次,而不是单一色块。
 */
export function applyHeightColors(
  geo: THREE.BufferGeometry,
  cLow: number, cHigh: number, y0: number, y1: number,
) {
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  const a = new THREE.Color(cLow), b = new THREE.Color(cHigh), t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = Math.min(1, Math.max(0, (y - y0) / Math.max(0.001, y1 - y0)));
    const e = k * k * (3 - 2 * k);
    t.copy(a).lerp(b, e);
    if (y1 > 4 && y > 3.1 + Math.sin(pos.getX(i) * 2 + pos.getZ(i)) * 0.2) {
      t.lerp(SNOW, THREE.MathUtils.smoothstep(y, 3.0, 3.8));
    }
    arr[i * 3] = t.r; arr[i * 3 + 1] = t.g; arr[i * 3 + 2] = t.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

const SNOW = new THREE.Color(0xf5fbff);
