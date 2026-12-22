import * as THREE from 'three';

/** 顶面高度函数(局部坐标, 返回 Y 高度) */
export type HeightFn = (x: number, z: number) => number;

/**
 * 生成一块"岩石圈板块"的 3D 几何体:
 *  - 顶面按 topY 起伏(可造山、可下陷)
 *  - 底面平坦
 *  - 四周封闭成厚度
 * 坐标: 板在 XZ 平面铺开, Y 轴向上。局部原点在板中心。
 */
export function makeSlab(
  width: number,
  depth: number,
  thickness: number,
  topY: HeightFn,
  segX = 48,
  segZ = 12,
  jitterSeed = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const top: number[][] = [];
  const bot: number[][] = [];

  const halfW = width / 2, halfD = depth / 2;
  // 一点固定种子的噪声,让岩石面不那么死板
  const noise = (x: number, z: number) => {
    const s = Math.sin(x * 1.7 + jitterSeed) * Math.cos(z * 2.3 + jitterSeed * 1.3);
    return s * 0.035;
  };

  // —— 顶面 ——
  for (let ix = 0; ix <= segX; ix++) {
    top[ix] = [];
    for (let iz = 0; iz <= segZ; iz++) {
      const x = -halfW + (width * ix) / segX;
      const z = -halfD + (depth * iz) / segZ;
      top[ix][iz] = positions.length / 3;
      positions.push(x, topY(x, z) + noise(x, z), z);
    }
  }
  for (let ix = 0; ix < segX; ix++) {
    for (let iz = 0; iz < segZ; iz++) {
      const a = top[ix][iz], b = top[ix + 1][iz], c = top[ix + 1][iz + 1], d = top[ix][iz + 1];
      indices.push(a, d, b, b, d, c);
    }
  }

  // —— 底面 ——
  for (let ix = 0; ix <= segX; ix++) {
    bot[ix] = [];
    for (let iz = 0; iz <= segZ; iz++) {
      const x = -halfW + (width * ix) / segX;
      const z = -halfD + (depth * iz) / segZ;
      bot[ix][iz] = positions.length / 3;
      positions.push(x, -thickness, z);
    }
  }
  for (let ix = 0; ix < segX; ix++) {
    for (let iz = 0; iz < segZ; iz++) {
      const a = bot[ix][iz], b = bot[ix + 1][iz], c = bot[ix + 1][iz + 1], d = bot[ix][iz + 1];
      indices.push(a, b, d, b, c, d);   // 反向绕序,法线朝下
    }
  }

  // —— 四个侧面 ——
  // 注意绕序:必须让法线朝【外】,否则背面剔除会让板块看起来"中空"。
  // 已用叉积逐面校验过。
  for (let ix = 0; ix < segX; ix++) {
    // iz=0 面(z 最小) → 法线朝 -Z
    const t0 = top[ix][0], t1 = top[ix + 1][0], b0 = bot[ix][0], b1 = bot[ix + 1][0];
    indices.push(t0, t1, b0, t1, b1, b0);
    // iz=segZ 面(z 最大) → 法线朝 +Z
    const t2 = top[ix][segZ], t3 = top[ix + 1][segZ], b2 = bot[ix][segZ], b3 = bot[ix + 1][segZ];
    indices.push(t2, b2, t3, t3, b2, b3);
  }
  for (let iz = 0; iz < segZ; iz++) {
    // ix=0 面(x 最小) → 法线朝 -X
    const t0 = top[0][iz], t1 = top[0][iz + 1], b0 = bot[0][iz], b1 = bot[0][iz + 1];
    indices.push(t0, b0, t1, t1, b0, b1);
    // ix=segX 面(x 最大) → 法线朝 +X
    const t2 = top[segX][iz], t3 = top[segX][iz + 1], b2 = bot[segX][iz], b3 = bot[segX][iz + 1];
    indices.push(t2, t3, b2, t3, b3, b2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 生成"俯冲板片":一条从地表斜插下去的厚板 */
export function makeSlabPlate(
  length: number,
  depth: number,
  thickness: number,
  dipDeg: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(length, thickness, depth, 32, 1, 6);
  const pos = g.attributes.position;
  // 沿长度方向做弯曲(俯冲板片是弯的)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = (x + length / 2) / length;          // 0→1
    const bend = Math.pow(t, 2) * length * 0.35;  // 越往深处越弯
    pos.setY(i, pos.getY(i) - bend);
  }
  g.computeVertexNormals();
  g.rotateZ((-dipDeg * Math.PI) / 180);
  return g;
}

/** 生成一段山脊/海岭的隆起曲线(供顶面高度函数用) */
export function ridgeProfile(dist: number, height: number, width: number): number {
  const t = dist / width;
  return height * Math.exp(-(t * t));
}
