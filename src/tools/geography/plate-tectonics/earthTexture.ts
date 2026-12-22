import * as THREE from 'three';
import { feature } from 'topojson-client';
import { PLATE_BOUNDARIES, PLATES, SEISMIC_ZONES } from './plates';

/** 把一个 GeoJSON 环写成 Canvas 路径(等距圆柱投影) */
function tracePath(
  ctx: CanvasRenderingContext2D,
  rings: number[][][],
  px: (lon: number) => number,
  py: (lat: number) => number,
) {
  ctx.beginPath();
  for (const ring of rings) {
    ring.forEach(([lon, lat], i) => {
      const x = px(lon), y = py(lat);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
}

/** 递归绘制任意 GeoJSON 几何 */
function drawGeometry(
  ctx: CanvasRenderingContext2D,
  geom: { type: string; coordinates: unknown },
  px: (lon: number) => number,
  py: (lat: number) => number,
) {
  if (geom.type === 'Polygon') {
    tracePath(ctx, geom.coordinates as number[][][], px, py);
    ctx.fill(); ctx.stroke();
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates as number[][][][]) {
      tracePath(ctx, poly, px, py);
      ctx.fill(); ctx.stroke();
    }
  }
}

export type EarthTextureOpts = {
  /** world-atlas 的 TopoJSON(countries-110m) */
  topo?: unknown;
  showBelts?: boolean;
  showGraticule?: boolean;
  /** 高亮的板块 id */
  highlight?: string | null;
  /** 是否显示板块色层(关闭则像纯地球) */
  showPlates?: boolean;
  width?: number;
};

/**
 * 生成地球纹理(等距圆柱投影)。
 * 层次: 海洋 → 真实大陆轮廓 → 板块半透明色层 → 板块边界 → 火山地震带 → 经纬网
 * 关键是【真实大陆轮廓】——没有它,球体只是个色块球,不像地球。
 */
export function makeEarthTexture(opts: EarthTextureOpts = {}): THREE.CanvasTexture {
  const {
    topo, showBelts = true, showGraticule = true,
    highlight = null, showPlates = true, width = 4096,
  } = opts;
  const W = width, H = width / 2;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const px = (lon: number) => ((lon + 180) / 360) * W;
  const py = (lat: number) => ((90 - lat) / 180) * H;

  // ---------- 1. 海洋(带纬度明暗,球面更有体积) ----------
  const og = ctx.createLinearGradient(0, 0, 0, H);
  og.addColorStop(0.00, '#0B2138');
  og.addColorStop(0.30, '#123A5C');
  og.addColorStop(0.50, '#17496F');
  og.addColorStop(0.70, '#123A5C');
  og.addColorStop(1.00, '#0B2138');
  ctx.fillStyle = og;
  ctx.fillRect(0, 0, W, H);

  // 海底细微纹理(避免大面积纯色)
  ctx.strokeStyle = 'rgba(120,175,215,0.045)';
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y += 5) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // ---------- 2. 真实大陆轮廓 ----------
  if (topo) {
    try {
      const t = topo as { objects: Record<string, unknown> };
      const fc = feature(topo as never, t.objects.countries as never) as unknown as {
        features: { geometry: { type: string; coordinates: unknown } }[];
      };
      // 陆地填充:偏暖的土绿(像自然地理图)
      ctx.fillStyle = '#5C6B4A';
      ctx.strokeStyle = 'rgba(232,240,210,0.30)';
      ctx.lineWidth = Math.max(1, W / 3200);
      ctx.lineJoin = 'round';
      for (const f of fc.features) drawGeometry(ctx, f.geometry, px, py);

      // 陆地内部加一层浅色(高原/内陆感)
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#7C8558';
      for (const f of fc.features) drawGeometry(ctx, f.geometry, px, py);
      ctx.globalAlpha = 1;
    } catch { /* 数据异常时退化为纯色球 */ }
  }

  // ---------- 3. 板块半透明色层(让板块可辨,但大陆仍清晰) ----------
  if (showPlates) {
    for (const plate of PLATES) {
      const isHi = highlight === plate.id;
      ctx.globalAlpha = isHi ? 0.55 : 0.22;
      ctx.fillStyle = plate.color;
      for (const ring of plate.polygons) {
        ctx.beginPath();
        ring.forEach(([lon, lat], i) => {
          const x = px(lon), y = py(lat);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------- 4. 板块边界(真实边界线,来自 PB2002) ----------
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const b of PLATE_BOUNDARIES) {
    const isHi = highlight === b.a || highlight === b.b;
    for (const line of b.lines) {
      const path = () => {
        ctx.beginPath();
        line.forEach(([lon, lat], i) => {
          const x = px(lon), y = py(lat);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
      };
      // 外发光
      ctx.strokeStyle = isHi ? 'rgba(255,255,255,0.45)' : 'rgba(255,206,110,0.28)';
      ctx.lineWidth = isHi ? W / 230 : W / 430;
      path();
      // 亮芯
      ctx.strokeStyle = isHi ? '#FFFFFF' : 'rgba(255,230,165,0.95)';
      ctx.lineWidth = isHi ? W / 600 : W / 1050;
      path();
    }
  }

  // ---------- 5. 火山地震带 ----------
  if (showBelts) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const line of SEISMIC_ZONES) {
      const path = () => {
        ctx.beginPath();
        line.forEach(([lon, lat], i) => {
          const x = px(lon), y = py(lat);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
      };
      // 外光晕(表示火山地震带的范围)
      ctx.strokeStyle = '#E24B4A';
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = W / 130;
      path();
      // 主线
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = W / 520;
      ctx.setLineDash([W / 300, W / 340]);
      path();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- 6. 经纬网 ----------
  if (showGraticule) {
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = Math.max(1, W / 4000);
    for (let lon = -180; lon <= 180; lon += 30) {
      ctx.beginPath(); ctx.moveTo(px(lon), 0); ctx.lineTo(px(lon), H); ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath(); ctx.moveTo(0, py(lat)); ctx.lineTo(W, py(lat)); ctx.stroke();
    }
    // 赤道稍明显
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 星空背景 */
export function makeStarfield(count = 1400): THREE.Points {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const r = 30 + Math.random() * 26;
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = r * s * Math.cos(th);
    pos[i * 3 + 1] = r * u;
    pos[i * 3 + 2] = r * s * Math.sin(th);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xdfe8f5, size: 0.3, sizeAttenuation: true,
    transparent: true, opacity: 0.9, depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

/** 大气辉光(背面 + Additive,做出边缘发光) */
export function makeAtmosphere(radius = 1.15): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 64, 40);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.2);
        gl_FragColor = vec4(0.36, 0.62, 0.94, 1.0) * intensity;
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// ============ 球面 3D 要素(让边界"立起来",而不是画在贴图上) ============

/** 经纬度 → 球面单位向量(与 Three.js SphereGeometry 参数化一致) */
export function lonLatToVec3(lon: number, lat: number, radius = 1): THREE.Vector3 {
  const phi = ((lon + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  return new THREE.Vector3(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

/** 沿球面把开放折线加密(使线条贴着球面走) */
function densifyLine(line: number[][], seg = 4): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    let dLon = b[0] - a[0];
    if (dLon > 180) dLon -= 360;      // 处理跨 ±180°
    if (dLon < -180) dLon += 360;
    const dLat = b[1] - a[1];
    for (let s = 0; s < seg; s++) {
      const t = s / seg;
      out.push([a[0] + dLon * t, a[1] + dLat * t]);
    }
  }
  out.push([line[line.length - 1][0], line[line.length - 1][1]]);
  return out;
}

/** 真实板块边界线(浮在球面之外一点,避免与球面争夺深度) */
export function makePlateBoundaries(radius = 1.006): THREE.Group {
  const g = new THREE.Group();
  for (const b of PLATE_BOUNDARIES) {
    for (const line of b.lines) {
      const pts = densifyLine(line, 5).map(([lon, lat]) => lonLatToVec3(lon, lat, radius));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      g.add(new THREE.Line(geo, new THREE.LineBasicMaterial({
        color: 0xFFDE9E, transparent: true, opacity: 0.8,
      })));
    }
  }
  return g;
}

/** 真实俯冲带(球面折线,红色高亮) */
export function makeBeltLines(radius = 1.010): THREE.Group {
  const g = new THREE.Group();
  g.name = 'belt-lines';
  for (const line of SEISMIC_ZONES) {
    const pts = densifyLine(line, 5).map(([lon, lat]) => lonLatToVec3(lon, lat, radius));
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    g.add(new THREE.Line(geo, new THREE.LineBasicMaterial({
      color: 0xF05A3C, transparent: true, opacity: 0.95,
    })));
  }
  return g;
}
