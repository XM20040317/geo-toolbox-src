import { MathUtils } from 'three';
import { fbm, ridged } from './relief';
import type { ScenarioId } from './motion';

export const COLS = 96;
export const ROWS = 64;
export const HALF_WIDTH = 16;
export const HALF_DEPTH = 8;
export const FLOOR = -11.6;
export const xAt = (col: number) => MathUtils.lerp(-HALF_WIDTH, HALF_WIDTH, col / (COLS - 1));
export const zAt = (row: number) => MathUtils.lerp(-HALF_DEPTH, HALF_DEPTH, row / (ROWS - 1));
export const smooth = (from: number, to: number, value: number) => MathUtils.smoothstep(value, from, to);
export const bell = (value: number, width: number) => Math.exp(-((value / width) ** 2));

export const vents = [
  { z: -6.65, shift: 0.22, height: 0.85 },
  { z: -3.8, shift: -0.32, height: 0.78 },
  { z: -0.9, shift: 0.16, height: 1.12 },
  { z: 2.1, shift: -0.15, height: 1 },
  { z: 5.32, shift: 0.26, height: 0.9 },
] as const;

export const boundaryAt = (z: number) => 0.62 * Math.sin(z * 0.32) + 0.23 * Math.sin(z * 0.88);
export const ridgeAxis = (z: number) => 0.52 * Math.tanh(3 * Math.sin(z * 0.45));
export const ventX = (vent: (typeof vents)[number]) => boundaryAt(vent.z) - 5.5 + vent.shift;

function reliefAt(x: number, z: number) {
  const warp = fbm(x * 0.21, z * 0.22, 3, 7);
  return {
    grain: fbm(x * 0.51 + warp, z * 0.68, 4, 5),
    macro: fbm(x * 0.16, z * 0.22, 3, 3),
    ridges: ridged(x * 0.83 + warp * 1.8, z * 0.59, 4, 9),
    warp,
  };
}

export function makeGeology(id: ScenarioId, progress: number) {
  const p = smooth(0, 1, progress);
  const collision = smooth(0.33, 1, progress);
  const dip = smooth(0.13, 0.96, progress);
  const melt = smooth(0.42, 0.93, progress);
  const extension = smooth(0.18, 1, progress);

  const surface = (x: number, z: number, relief = reliefAt(x, z)) => {
    const u = x - boundaryAt(z);
    const a = Math.abs(u);
    const { grain, macro, ridges, warp } = relief;

    if (id === 'cc-conv') {
      const continents = smooth(Math.max(0, 2.8 - 4.1 * p), Math.max(1.25, 4.1 - 4 * p), a);
      const fold = (offset: number, width: number) => {
        const d = u - offset;
        return bell(d, d < 0 ? width * 0.66 : width * 1.24);
      };
      const bend = 1.08 * Math.sin(z * 0.63) + 1.7 * warp;
      const folds = 3.75 * fold(bend + 0.7, 1.72)
        + 2.65 * fold(bend * 0.64 - 2, 1.08) + 2.15 * fold(bend * 1.35 + 4, 1.53);
      return MathUtils.lerp(-1.05, 0.8, continents) + 0.7 * macro + 0.42 * grain
        + collision * (0.92 * bell(u - 3, 6.7) + folds * (0.46 + ridges * 0.68 + 0.63 * grain));
    }

    if (id === 'co-conv') {
      const continent = 1 - smooth(-3.6, -0.32, u);
      let cones = 0;
      for (const vent of vents) {
        const radius = Math.hypot(x - ventX(vent), (z - vent.z) * 1.12);
        const flank = Math.max(0, 1 - radius / (1.32 + 0.22 * ridges));
        cones += vent.height * (2.75 * flank ** 1.38 - 0.5 * bell(radius, 0.19));
      }
      const mountains = 2.35 * bell(u + 5.1 + warp * 1.25, 2.1) * (0.33 + ridges * 0.72 + grain * 0.38);
      return MathUtils.lerp(-1.85, 0.78, continent) + 0.67 * macro + 0.26 * grain
        + dip * (mountains + 1.12 * bell(u + 1.9, 0.9) - 2.23 * bell(u - 0.36, 0.88)) + melt * cones;
    }

    if (id === 'oo-div') {
      const axis = x - ridgeAxis(z);
      const distance = Math.abs(axis);
      const flank = bell(axis, 3.8);
      const hills = Math.cos(distance * 2.7 - p * 3.8) * 0.23 + Math.sin(distance * 4.9 - p * 6.8) * 0.09;
      return -2.5 + 0.24 * grain + 0.2 * macro
        + p * (2.05 * flank - 0.95 * bell(axis, 0.56) + hills * (0.5 + ridges * 0.6));
    }

    const rim = 1.1 + extension * 1.25;
    const steps = 1.7 * (1 - smooth(rim - 0.31, rim + 0.26, a))
      + 0.86 * (1 - smooth(rim + 0.56, rim + 1.12, a));
    const localRim = bell(a - rim - 1.2 + 0.3 * warp, 1.29);
    return 0.84 + 0.87 * macro + 0.45 * grain
      + 1.3 * p * bell(u, 6.1) + extension * (0.88 * localRim - steps * (1.4 + 0.3 * Math.sin(z * 0.31)));
  };

  const base = (x: number, z: number, top: number) => {
    const u = x - boundaryAt(z);
    if (id === 'cc-conv') {
      const root = collision * 5.1 * bell(u - 1.2, 4.5);
      const deepening = Math.min(1.2, top * 0.14);
      return Math.min(top - 0.85, -2.65 - root + deepening);
    }
    if (id === 'co-conv') {
      const continent = 1 - smooth(-3.5, -0.4, u);
      return MathUtils.lerp(top - 0.69, -2.9 - 1.48 * dip * bell(u + 5, 3.6), continent);
    }
    if (id === 'oo-div') return top - 0.57 - 0.83 * smooth(0, 14, Math.abs(u));
    return Math.min(top - 0.52, -3.05 + 2.68 * extension * bell(u, 4.1));
  };

  // Smooth hinge steepens landward; the same signed profile drives the slab and hypocenters.
  const slab = (x: number, z: number) => {
    const u = x - boundaryAt(z);
    const travel = Math.max(0, 0.25 - u);
    return -2.66 - 1.93 * dip - dip * travel * (0.31 + 0.76 * smooth(0, 5.8, travel));
  };

  return { surface, base, slab, dip, melt, p };
}

export type Geology = ReturnType<typeof makeGeology>;
export const reliefGrid = Array.from({ length: COLS * ROWS }, (_, i) =>
  reliefAt(xAt(i % COLS), zAt(Math.floor(i / COLS))));
