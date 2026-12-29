import type { FeatureCollection, MultiPolygon } from 'geojson';
import worldJson from '../../../public/content/geography/world-countries/world-vector.json?raw';
import chinaJson from '../../../public/content/geography/world-countries/china-standard.json?raw';

export const offlineWorld = JSON.parse(worldJson) as {
  countries: FeatureCollection<MultiPolygon>;
  boundaries: FeatureCollection;
  underlay: FeatureCollection;
  coast: FeatureCollection;
};

export const chinaStandard = JSON.parse(chinaJson) as FeatureCollection<MultiPolygon, { id: string; kind: string }>;
export const chinaLand = chinaStandard.features.find(({ properties }) => properties.kind === 'land')!;
