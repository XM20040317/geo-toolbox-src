export const GW = 160, GH = 112;

export type HeightField = { values: number[]; min: number; max: number };
export type UV = readonly [u: number, v: number];
export function sampleHeight(field: HeightField, [u, v]: UV) {
  const x = Math.max(0, Math.min(u, 1)) * (GW - 1);
  const y = Math.max(0, Math.min(v, 1)) * (GH - 1);
  const x0 = Math.min(Math.floor(x), GW - 2);
  const y0 = Math.min(Math.floor(y), GH - 2);
  const i = y0 * GW + x0;
  const dx = x - x0;
  const dy = y - y0;
  const top = field.values[i] + (field.values[i + 1] - field.values[i]) * dx;
  const bottom = field.values[i + GW] + (field.values[i + GW + 1] - field.values[i + GW]) * dx;
  return top + (bottom - top) * dy;
}

export function profileFor(field: HeightField, a: UV, b: UV, width: number, length: number) {
  const samples = Array.from({ length: 161 }, (_, i) => {
    const t = i / 160;
    const point: UV = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return { point, height: sampleHeight(field, point) };
  });
  const heights = samples.map(({ height }) => height);
  const distance = Math.hypot((b[0] - a[0]) * width, (b[1] - a[1]) * length);
  const climbAndDescent = heights.slice(1).reduce((sum, height, index) => sum + Math.abs(height - heights[index]), 0);
  return {
    samples, distance, min: Math.min(...heights), max: Math.max(...heights),
    averageSlope: distance > 0 ? Math.atan(climbAndDescent / distance) * 180 / Math.PI : 0,
  };
}
