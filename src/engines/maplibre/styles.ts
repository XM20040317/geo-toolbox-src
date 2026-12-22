import type { FeatureCollection } from 'geojson';
import type { RasterDEMSourceSpecification, RasterSourceSpecification, StyleSpecification } from 'maplibre-gl';
import { feature } from 'topojson-client';
import chinaJson from '../../../public/content/geography/world-countries/china-standard.json?raw';
import { worldTopology } from '../worldTopology';

export type BasemapMode = 'offline-vector' | 'online-satellite' | 'online-terrain-3d';

const countries = feature(worldTopology, worldTopology.objects.countries);
const china = JSON.parse(chinaJson) as FeatureCollection;

export const SATELLITE_SOURCE_ID = 'satellite-imagery';
export const TERRAIN_SOURCE_ID = 'terrain-dem';
export const FIRST_BOUNDARY_LAYER = 'world-boundaries';

export const satelliteSource: RasterSourceSpecification = {
  type: 'raster',
  tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
  tileSize: 256,
  maxzoom: 19,
  attribution: 'Imagery © Esri and contributors',
};

export const terrainSource: RasterDEMSourceSpecification = {
  type: 'raster-dem',
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  tileSize: 256,
  maxzoom: 15,
  encoding: 'terrarium',
  attribution: 'Elevation © Mapzen and contributors',
};

// Match the existing World Countries tool's choice of boundary data for China.
const worldBoundaries: FeatureCollection = {
  type: 'FeatureCollection',
  features: countries.features.filter(({ id }) => id !== '156' && id !== '158' && id !== 156 && id !== 158),
};

export function createOfflineStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      'world-countries': { type: 'geojson', data: worldBoundaries },
      'china-standard': { type: 'geojson', data: china },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': '#b4d7e8' } },
      { id: 'world-land', type: 'fill', source: 'world-countries', paint: { 'fill-color': '#f3f1db' } },
      {
        id: 'china-land', type: 'fill', source: 'china-standard',
        filter: ['==', ['get', 'kind'], 'land'], paint: { 'fill-color': '#e1eed6' },
      },
      {
        id: FIRST_BOUNDARY_LAYER, type: 'line', source: 'world-countries',
        paint: { 'line-color': '#416579', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.7, 8, 1.8] },
      },
      {
        id: 'china-boundaries', type: 'line', source: 'china-standard',
        filter: ['==', ['get', 'kind'], 'land'],
        paint: { 'line-color': '#245961', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 8, 2] },
      },
      {
        id: 'china-maritime-markers', type: 'line', source: 'china-standard',
        filter: ['==', ['get', 'kind'], 'sect'], paint: { 'line-color': '#245961', 'line-width': 1.2 },
      },
    ],
  };
}
