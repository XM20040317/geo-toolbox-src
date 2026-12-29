import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson';
import type { DataDrivenPropertyValueSpecification, LayerSpecification, Map as MapLibreMap } from 'maplibre-gl';

export type Mode = 'demo' | 'practice';
export type MapPosition = [number, number];
export type Area = Polygon | MultiPolygon;

export const collection = <G extends Geometry>(features: Feature<G>[]): FeatureCollection<G> =>
  ({ type: 'FeatureCollection', features });

export function shape<G extends Exclude<Geometry, { type: 'GeometryCollection' }>>(type: G['type'], coordinates: G['coordinates'],
  properties: Record<string, string | number>): Feature<G> {
  return { type: 'Feature', geometry: { type, coordinates } as G, properties };
}

export function addLabels(map: MapLibreMap, id: string, source: string, size = 13) {
  map.addLayer({
    id, source, type: 'symbol',
    layout: { 'text-field': ['get', 'name'], 'text-size': size, 'text-font': ['sans-serif'] },
    paint: { 'text-color': '#132f45', 'text-halo-color': '#fff', 'text-halo-width': 1.4 },
  });
}

export function visible(map: MapLibreMap, layer: string, enabled: boolean) {
  map.setLayoutProperty(layer, 'visibility', enabled ? 'visible' : 'none');
}

export function featureAt(map: MapLibreMap, point: Parameters<MapLibreMap['queryRenderedFeatures']>[0], layers: string[]) {
  return map.queryRenderedFeatures(point, { layers })[0];
}

export function quizColors(selected: string, target: string, picked: string | null, practice: boolean,
  colors: string = '#eee9d7'): DataDrivenPropertyValueSpecification<string> {
  const id: ['get', string] = ['get', 'id'];
  if (!practice) return ['case', ['==', id, selected], '#f38b59', colors];
  if (picked === null) return '#eee9d7';
  return ['case', ['==', id, target], '#4abe87', ['==', id, picked], '#e26a69', '#eee9d7'];
}

export function addLayers(map: MapLibreMap, source: string, data: FeatureCollection, layers: LayerSpecification[], before?: string) {
  map.addSource(source, { type: 'geojson', data, tolerance: 0 });
  for (const layer of layers) map.addLayer(layer, before);
}

export function nextIndex(size: number, previous: number) {
  if (size <= 1) return 0;
  return (previous + 1 + Math.floor(Math.random() * (size - 1))) % size;
}
