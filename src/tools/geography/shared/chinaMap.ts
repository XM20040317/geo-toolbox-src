import type { FeatureCollection, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import polygonClipping from 'polygon-clipping';
import type { MultiPolygon as ClipMultiPolygon, Pair, Polygon as ClipPolygon } from 'polygon-clipping';
import provinceJson from '../../../../public/content/geography/china-provinces/province-vector.json?raw';
import { chinaLand, offlineWorld } from '../../../engines/maplibre/offlineGeometry';
import { collection, shape } from './mapLayers';
import type { Area, MapPosition } from './mapLayers';

type ProvinceProperties = { id: string; name: string };
export const { areas: provinces, borders: provinceBorders } = JSON.parse(provinceJson) as {
  areas: FeatureCollection<Area, ProvinceProperties>;
  borders: FeatureCollection<MultiLineString>;
};
const land = chinaLand.geometry.coordinates as ClipMultiPolygon;
const coastalNeighbors = offlineWorld.countries.features.filter(({ id }) =>
  ['104', '408', '410', '704'].includes(String(id))).map(({ geometry }) => geometry.coordinates as ClipMultiPolygon);

function closeRing(ring: MapPosition[]) {
  const [first] = ring;
  const last = ring.at(-1);
  return last?.[0] === first[0] && last[1] === first[1] ? ring : [...ring, first];
}

export interface TeachingZone {
  id: string; name: string; color: string; labelAt: MapPosition;
  ring?: MapPosition[]; rings?: MapPosition[][];
  offshore?: boolean;
}

export function clippedZones(zones: TeachingZone[]) {
  // Preserve the original painter order while giving every visible area its own geometry.
  const landMasks: ClipMultiPolygon[] = [];
  const seaMasks: ClipMultiPolygon[] = [];
  const features = [];
  for (const zone of [...zones].reverse()) {
    const parts: ClipMultiPolygon = (zone.rings ?? (zone.ring ? [zone.ring] : [])).map((ring) => [closeRing(ring)]);
    const masks = zone.offshore ? seaMasks : landMasks;
    const remainder = masks.length ? polygonClipping.difference(parts, ...masks) : parts;
    const coordinates = zone.offshore ? polygonClipping.difference(remainder, land, ...coastalNeighbors)
      : polygonClipping.intersection(land, remainder);
    if (coordinates.length) features.push(shape<MultiPolygon>('MultiPolygon', coordinates, { id: zone.id, color: zone.color, name: zone.name }));
    masks.push(parts);
  }
  return collection(features.reverse());
}

function inRing([x, y]: Pair, ring: ClipPolygon[number]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
  }
  return inside;
}

export function clipLine(points: MapPosition[], exclude?: MapPosition[]) {
  const rings = land.flat();
  if (exclude) rings.push(closeRing(exclude));
  const segments: MapPosition[][] = [];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const [endX, endY] = points[i];
    const dx = endX - x, dy = endY - y;
    const cuts = [0, 1];
    for (const ring of rings) {
      for (let j = 1; j < ring.length; j++) {
        const [a, b] = ring[j - 1], [c, d] = ring[j];
        const cross = dx * (d - b) - dy * (c - a);
        if (Math.abs(cross) < 1e-12) continue;
        const t = ((a - x) * (d - b) - (b - y) * (c - a)) / cross;
        const u = ((a - x) * dy - (b - y) * dx) / cross;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t);
      }
    }
    cuts.sort((a, b) => a - b);
    const at = (t: number): Pair => [x + t * dx, y + t * dy];
    for (let j = 1; j < cuts.length; j++) {
      if (cuts[j] - cuts[j - 1] < 1e-9) continue;
      const midpoint = at((cuts[j] + cuts[j - 1]) / 2);
      if (land.some(([outer, ...holes]) => inRing(midpoint, outer) && !holes.some((hole) => inRing(midpoint, hole)))
        && (!exclude || !inRing(midpoint, exclude))) {
        const start = at(cuts[j - 1]);
        const end = at(cuts[j]);
        const previous = segments.at(-1);
        const last = previous?.at(-1);
        if (last && Math.hypot(start[0] - last[0], start[1] - last[1]) < 1e-9) previous?.push(end);
        else segments.push([start, end]);
      }
    }
  }
  return segments;
}

export function largestPolygon(geometry: Area): Polygon {
  if (geometry.type === 'Polygon') return geometry;
  // Use planar ring area for choosing the main landmass, including small island provinces.
  const area = (ring: number[][]) => Math.abs(ring.reduce((sum, [x, y], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    return sum + x * b - y * a;
  }, 0));
  const coordinates = geometry.coordinates.reduce((largest, polygon) => area(polygon[0]) > area(largest[0]) ? polygon : largest);
  return { type: 'Polygon', coordinates };
}
