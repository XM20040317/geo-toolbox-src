import * as THREE from 'three';
import { fbm } from './terrain';

export type DeformMode = 'converge' | 'subduct' | 'diverge' | 'passive';

export type DeformOpts = {
  mode: DeformMode;
  /** 边界在当前板块【局部坐标】下的 x 位置 */
  contactX: number;
  /** 影响范围(距离边界多远开始形变) */
  reach?: number;
  /** 形变强度 */
  amount?: number;
  /** 板块位于边界的哪一侧(+1: 在右侧, -1: 在左侧) */
  side?: 1 | -1;
  /** 褶皱/抖动种子 */
  seed?: number;
};

/**
 * 按"到板块边界的距离"对网格做逐点形变。
 * 这是让板块不再"整体刚性平移"的关键:
 *   converge —— 边界挤压隆起(造山),并伴随岩层褶皱
 *   subduct  —— 边界向下弯折(俯冲),外侧微抬(外缘隆起)
 *   diverge  —— 边界撕裂下陷(裂谷),两侧肩部抬起
 * 直接改写顶点坐标,并重算法线(否则光照是错的)。
 */
export function deformByBoundary(geo: THREE.BufferGeometry, opts: DeformOpts) {
  const {
    mode, contactX, reach = 4.2, amount = 1, side = 1, seed = 0,
  } = opts;
  if (mode === 'passive' || amount <= 0) return;

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const d = Math.abs(p.x - contactX);

    if (mode === 'converge') {
      const falloff = Math.exp(-((d / reach) ** 2));
      // 岩层褶皱: 横向高频调制,让隆起有"层层挤压"的纹路
      const fold = 1 + 0.16 * Math.sin(p.x * 1.9 + p.z * 1.05 + seed);
      // 进深方向也有变化(山不是一道直墙)
      const cross = 0.78 + 0.22 * Math.cos(p.z * 0.42 + seed * 1.7);
      p.y += amount * falloff * fold * cross;
      // 水平压缩(体积守恒的观感)
      p.x -= side * falloff * amount * 0.26;
    } else if (mode === 'subduct') {
      // 俯冲: 板片沿边界向下弯折,弯折段越远越深
      const t = Math.max(0, 1 - d / (reach * 1.7));
      p.y -= amount * t * t * 1.45;
      // 海沟外侧外缘隆起
      p.y += Math.sin(t * Math.PI) * amount * 0.28;
      // 弯折时轻微前伸
      p.x -= side * t * amount * 0.18;
    } else if (mode === 'diverge') {
      // 张裂: 近边界下陷成裂谷,远端肩部抬起
      const near = Math.exp(-((d / (reach * 0.5)) ** 2));
      const shoulder = Math.exp(-(((d - reach * 1.35) / (reach * 0.55)) ** 2));
      p.y += -amount * near + amount * 0.44 * shoulder;
      // 撕裂不规则: 用噪声让裂口边缘参差
      const tear = fbm(p.x * 1.8 + seed * 5, p.z * 2.2, 3, seed) * amount * 0.22 * near;
      p.y += tear;
      // 裂开时向外让位
      p.x += side * near * amount * 0.22;
    }

    pos.setXYZ(i, p.x, p.y, p.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/**
 * 在板块内部制造一条"断裂带"(用于大陆张裂的两条断层)
 * 让地表沿直线断开、两侧错动。
 */
export function addFaultLine(
  geo: THREE.BufferGeometry,
  xFault: number,
  drop: number,
  jitterSeed = 0,
) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    // 断层线不是直线,带一点蜿蜒
    const fx = xFault + fbm(p.z * 0.9, 3.1, 2, jitterSeed) * 0.5;
    const d = p.x - fx;
    const k = Math.exp(-((d / 0.85) ** 2));
    p.y -= drop * k;
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}
