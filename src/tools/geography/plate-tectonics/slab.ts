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
  const uv: number[] = [];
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
      uv.push(ix / segX, iz / segZ);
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
      uv.push(ix / segX, iz / segZ);
    }
  }
  for (let ix = 0; ix < segX; ix++) {
    for (let iz = 0; iz < segZ; iz++) {
      const a = bot[ix][iz], b = bot[ix + 1][iz], c = bot[ix + 1][iz + 1], d = bot[ix][iz + 1];
      indices.push(a, b, d, b, c, d);   // 反向绕序,法线朝下
    }
  }

  const sideStart = indices.length;
  // Duplicate the rim so the cut faces have flat normals and independent strata UVs.
  function wall(edge: number[][], reverse: boolean) {
    const start = positions.length / 3;
    edge.forEach(([x, z], i) => {
      for (const [table, v] of [[top, 1], [bot, 0]] as const) {
        const offset = table[x][z] * 3;
        positions.push(...positions.slice(offset, offset + 3));
        uv.push(i / (edge.length - 1), v);
      }
      if (!i) return;
      const a = start + (i - 1) * 2;
      const b = a + 2;
      if (reverse) indices.push(a, a + 1, b, b, a + 1, b + 1);
      else indices.push(a, b, a + 1, b, b + 1, a + 1);
    });
  }
  wall(Array.from({ length: segX + 1 }, (_, x) => [x, 0]), false);
  wall(Array.from({ length: segX + 1 }, (_, x) => [x, segZ]), true);
  wall(Array.from({ length: segZ + 1 }, (_, z) => [0, z]), true);
  wall(Array.from({ length: segZ + 1 }, (_, z) => [segX, z]), false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.addGroup(0, sideStart, 0);
  geo.addGroup(sideStart, indices.length - sideStart, 1);
  geo.computeVertexNormals();
  return geo;
}

/** 生成"俯冲板片":一条从地表斜插下去的厚板 */
export function subductionHeight(t: number, length: number, dipDeg: number) {
  return -length * (0.16 * t + Math.tan(THREE.MathUtils.degToRad(dipDeg)) * t ** 1.75);
}

export function makeSlabPlate(
  length: number,
  depth: number,
  thickness: number,
  dipDeg: number,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(length, thickness, depth, 48, 1, 6);
  const pos = g.attributes.position;
  // 沿长度方向做弯曲(俯冲板片是弯的)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = 0.5 - x / length;
    pos.setXY(i, x - length / 2, pos.getY(i) + subductionHeight(t, length, dipDeg));
  }
  g.computeVertexNormals();
  return g;
}

/** 生成一段山脊/海岭的隆起曲线(供顶面高度函数用) */
export function ridgeProfile(dist: number, height: number, width: number): number {
  const t = dist / width;
  return height * Math.exp(-(t * t));
}
