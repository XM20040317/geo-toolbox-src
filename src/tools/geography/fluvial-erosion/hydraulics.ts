import { clamp, columns, count, grain, mix, smooth, xAt, zAt } from './terrain';

export type Factors = { cover: number; rain: number; slope: number; soil: number };
export type Experiment = Factors & { managed: boolean };
export type Reading = {
  time: number; yield: number; runoff: number; trapped: number; outlet: number;
};
export const bare: Experiment = { cover: 0, rain: 91, slope: 32, soil: 93, managed: false };
export const managed: Experiment = { ...bare, cover: 72, managed: true };
export const damZ = 2.25;
export const valleyCenter = (z: number) => 0.23 * Math.sin(z * 0.72) - 0.09 * z;
export const emptyReading: Reading = { time: 0, yield: 0, runoff: 0, trapped: 0, outlet: 0 };
export const stepsPerSecond = 24;

const x = Float32Array.from({ length: count }, (_, i) => xAt(i));
const z = Float32Array.from({ length: count }, (_, i) => zAt(i));
const dam = Float32Array.from(x, (value, i) => {
  const d = Math.abs(value - valleyCenter(damZ));
  return (1 - smooth(d, 0.78, 1.33)) * (1 - smooth(Math.abs(z[i] - damZ), 0.08, 0.29))
    * mix(0.47, 0.79, smooth(d, 0.14, 0.38));
});
const neighbours = new Int32Array(count * 4);
for (let i = 0; i < count; i++) {
  const col = i % columns;
  neighbours[4 * i] = col > 0 ? i - 1 : -1;
  neighbours[4 * i + 1] = col < columns - 1 ? i + 1 : -1;
  neighbours[4 * i + 2] = i >= columns ? i - columns : -1;
  neighbours[4 * i + 3] = i + columns < count ? i + columns : -1;
}

export function newHydraulics(experiment: Experiment) {
  const base = new Float32Array(count);
  const ground = new Float32Array(count);
  let water = new Float32Array(count);
  let sediment = new Float32Array(count);
  let nextWater = new Float32Array(count);
  let nextSediment = new Float32Array(count);
  const head = new Float32Array(count);
  const vegetation = new Float32Array(count);
  const deposit = new Float32Array(count);
  const hills = new Float32Array(count);
  const rills = new Float32Array(count);
  let previous: Experiment | null = null;
  let steps = 0;
  let rainfall = 0;
  let outletWater = 0;
  let outletSediment = 0;
  let detached = 0;
  let trapped = 0;

  function configure(settings: Experiment) {
    if (previous === settings) return;
    for (let i = 0; i < count; i++) {
      const along = z[i];
      const across = x[i] - valleyCenter(along);
      const bank = smooth(Math.abs(across), 0.27, 3.85);
      const spur = 0.33 * Math.cos(along * 1.92 + Math.abs(across) * 1.26)
        + 0.24 * Math.sin(along * 3.14 - across * 1.63);
      const downstream = smooth(along, 1.7, 5.95);
      const slope = Math.tan(settings.slope * Math.PI / 180);
      const channel = smooth(Math.abs(across), 0, 0.72 + downstream * 0.42);
      const longitudinal = (6 - along) * mix(0.36 * slope, 0.054, downstream);
      const rill = Math.pow(0.5 + 0.5 * Math.cos(along * 2.8 + Math.abs(across) * 2.05 + Math.sin(across * 2.0)), 9);
      const rise = longitudinal + (bank * (1.14 + 1.85 * slope + spur - 0.17 * rill) + 0.24 * channel)
        * (1 - 0.64 * downstream);
      const bench = rise / 0.48;
      const stepped = 0.48 * (Math.floor(bench) + smooth(bench % 1, 0.56, 0.98));
      const terrace = Number(settings.managed) * smooth(Math.abs(across), 0.62, 1.65) * (1 - 0.6 * downstream);
      const height = -0.04 + mix(rise, stepped, terrace) + grain(across, along) * mix(0.024, 0.007, terrace)
        + (settings.managed ? dam[i] : 0);
      ground[i] += height - base[i];
      base[i] = height;
      hills[i] = bank;
      rills[i] = rill;
      const patch = 0.86 + 0.32 * Math.sin(x[i] * 1.85 + along * 0.89) * Math.cos(along * 1.38);
      vegetation[i] = clamp(settings.cover / 100 * patch * smooth(bank, 0.024, 0.27), 0, 0.98);
    }
    previous = settings;
  }

  function reset(settings: Experiment) {
    configure(settings);
    ground.set(base);
    water.fill(0);
    sediment.fill(0);
    deposit.fill(0);
    steps = rainfall = outletWater = outletSediment = detached = trapped = 0;
  }

  function step(settings: Experiment) {
    configure(settings);
    const severity = settings.rain / 100;
    const rain = mix(0.00055, 0.0048, Math.pow(severity, 1.55));
    const loose = settings.soil / 100;
    steps++;
    rainfall += rain * count;
    for (let i = 0; i < count; i++) {
      // Plant cover intercepts rain and increases infiltration. Terraces slow the flux via their geometry.
      const infiltration = rain * (0.13 + 0.62 * vegetation[i])
        + water[i] * (0.008 + 0.027 * hills[i] + 0.036 * vegetation[i]);
      water[i] = Math.max(0, water[i] + rain - infiltration);
      head[i] = ground[i] + water[i];
    }
    nextWater.fill(0);
    nextSediment.fill(0);
    const drops = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      let gradient = 0;
      let steepest = 0;
      const row = i * 4;
      for (let j = 0; j < 4; j++) {
        const k = neighbours[row + j];
        // Closed side and ridge boundaries. The downstream edge drains freely.
        const drop = k >= 0 ? head[i] - head[k] : j === 3 ? water[i] * 1.25 : 0;
        drops[j] = Math.max(0, drop);
        gradient += drops[j];
        steepest = Math.max(steepest, drops[j]);
      }
      const flux = Math.min(water[i] * 0.86, gradient * 0.22 * (1 - vegetation[i] * 0.42));
      const impounded = settings.managed && z[i] < damZ && z[i] > damZ - 2.45 && hills[i] < 0.36;
      const slope = steepest * 6.3;
      const capacity = flux * (0.031 + 0.88 * slope) * (impounded ? 0.025 : 1);
      const protectedBed = settings.managed && dam[i] >= 0.02;
      if (!protectedBed && !impounded) {
        // Rain splash detaches exposed soil before it is carried by the surface flow.
        const splash = rain * severity * loose * Math.pow(1 - vegetation[i], 4)
          * smooth(hills[i], 0.018, 0.37) * (1 - smooth(water[i], 0.055, 0.22)) * 0.19;
        const scour = Math.max(0, Math.min(splash, ground[i] - base[i] + 0.82));
        const reworked = Math.min(deposit[i], scour);
        ground[i] -= scour;
        sediment[i] += scour;
        deposit[i] -= reworked;
        detached += scour - reworked;
      }
      const excess = sediment[i] - capacity;
      if (excess > 0) {
        const settling = excess * (impounded ? 0.56 : 0.31);
        sediment[i] -= settling;
        ground[i] += settling;
        deposit[i] += settling;
        if (impounded) trapped += settling;
      } else if (!protectedBed) {
        const soilLeft = Math.max(0, ground[i] - base[i] + 0.82);
        const exposed = 1 - vegetation[i] * 0.96;
        const channelBed = mix(0.38, 1, smooth(hills[i], 0.04, 0.25));
        const detachability = (0.013 + 0.53 * loose) * mix(0.065, 1, severity)
          * exposed * channelBed * (0.54 + 2.4 * rills[i]);
        const scour = Math.min(-excess * detachability, soilLeft, 0.065);
        const reworked = Math.min(deposit[i], scour);
        sediment[i] += scour;
        ground[i] -= scour;
        deposit[i] -= reworked;
        if (impounded) trapped -= reworked;
        detached += scour - reworked;
      }

      const moving = sediment[i] * flux / Math.max(water[i], 1e-7);
      nextWater[i] += water[i] - flux;
      nextSediment[i] += sediment[i] - moving;
      if (gradient <= 0) continue;
      for (let j = 0; j < 4; j++) {
        if (drops[j] <= 0) continue;
        const share = drops[j] / gradient;
        const k = neighbours[row + j];
        if (k >= 0) {
          nextWater[k] += flux * share;
          nextSediment[k] += moving * share;
        } else {
          outletWater += flux * share;
          outletSediment += moving * share;
        }
      }
    }
    [water, nextWater] = [nextWater, water];
    [sediment, nextSediment] = [nextSediment, sediment];
  }

  function reading(): Reading {
    // Convert mean detached depth using 8 mm per height unit and 1.3 t/m³ bulk density.
    const massPerArea = 0.008 * 1.3 * 1e6 / count;
    return {
      time: steps / stepsPerSecond, yield: detached * massPerArea, runoff: rainfall ? outletWater / rainfall : 0,
      trapped: trapped * massPerArea, outlet: outletSediment * massPerArea,
    };
  }

  reset(experiment);
  return {
    configure, reset, step, reading, ground, base, deposit, vegetation, hills, dam,
    get water() { return water; },
    get sediment() { return sediment; },
  };
}

export type Hydraulics = ReturnType<typeof newHydraulics>;
