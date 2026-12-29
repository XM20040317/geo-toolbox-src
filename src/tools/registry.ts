import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { ToolManifest } from '../core/types';
import { manifest as randomPicker } from './common/random-picker/manifest';
import { manifest as randomGroup } from './common/random-group/manifest';
import { manifest as scoreBoard } from './common/score-board/manifest';
import { manifest as drawBox } from './common/draw-box/manifest';
import { manifest as timer } from './common/timer/manifest';
import { manifest as dice } from './common/dice/manifest';
import { manifest as spinner } from './common/spinner/manifest';
import { manifest as noiseMeter } from './common/noise-meter/manifest';
import { manifest as chinaProvinces } from './geography/china-provinces/manifest';
import { manifest as latlonGrid } from './geography/latlon-grid/manifest';
import { manifest as chinaClimate } from './geography/china-climate/manifest';
import { manifest as climateGraph } from './geography/climate-graph/manifest';
import { manifest as chinaRegions } from './geography/china-regions/manifest';
import { manifest as contourMap } from './geography/contour-map/manifest';
import { manifest as earthMotion } from './geography/earth-motion/manifest';
import { manifest as worldCountries } from './geography/world-countries/manifest';
import { manifest as worldTimezones } from './geography/world-timezones/manifest';
import { manifest as plateTectonics } from './geography/plate-tectonics/manifest';
import { manifest as mapElements } from './geography/map-elements/manifest';
import { manifest as thematicMaps } from './geography/thematic-maps/manifest';
import { manifest as atmosphereOcean } from './geography/atmosphere-ocean/manifest';
import { manifest as solarAltitude } from './geography/solar-altitude/manifest';
import { manifest as terrainExplorer } from './geography/terrain-explorer/manifest';
import { manifest as weatherHydrology } from './geography/weather-hydrology/manifest';
import { manifest as seismicVolcano } from './geography/seismic-volcano/manifest';
import { manifest as moonTides } from './geography/moon-tides/manifest';
import { manifest as fluvialErosion } from './geography/fluvial-erosion/manifest';
import { manifest as mapProjection } from './geography/map-projection/manifest';
import { manifest as rockCycleFolds } from './geography/rock-cycle-folds/manifest';
import { manifest as verticalZones } from './geography/vertical-zones/manifest';
import { manifest as solarSystem } from './geography/solar-system/manifest';

/** 工具注册中心。新增工具 = import 它的 manifest 并加进这个数组。 */
export const tools: ToolManifest[] = [
  randomPicker,
  randomGroup,
  scoreBoard,
  drawBox,
  timer,
  spinner,
  dice,
  noiseMeter,
  chinaProvinces,
  latlonGrid,
  chinaClimate,
  climateGraph,
  chinaRegions,
  contourMap,
  earthMotion,
  worldCountries,
  worldTimezones,
  plateTectonics,
  mapElements,
  thematicMaps,
  atmosphereOcean,
  solarAltitude,
  terrainExplorer,
  weatherHydrology,
  seismicVolcano,
  moonTides,
  fluvialErosion,
  mapProjection,
  rockCycleFolds,
  verticalZones,
  solarSystem,
];

export const getTool = (id: string): ToolManifest | undefined =>
  tools.find((t) => t.id === id);

/**
 * 带重试的懒加载: 网络不稳时(如教室网络),分包下载可能中断,
 * 自动退避重试若干次,避免整页报错。
 */
function loadWithRetry<T>(
  factory: () => Promise<{ default: T }>,
  retries = 3,
  delay = 600,
): Promise<{ default: T }> {
  return factory().catch((err) => {
    if (retries <= 0) throw err;
    return new Promise((r) => setTimeout(r, delay))
      .then(() => loadWithRetry(factory, retries - 1, Math.round(delay * 1.7)));
  });
}

const toolComponents = new Map<string, LazyExoticComponent<ComponentType>>(
  tools.map((tool) => [tool.id, lazy(() => loadWithRetry(tool.entry))]),
);

export const getToolComponent = (id: string) =>
  toolComponents.get(id);

export const toolsBySubject = (subjectId: string): ToolManifest[] =>
  tools.filter((t) => t.subject === subjectId);
