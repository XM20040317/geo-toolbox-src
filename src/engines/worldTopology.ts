import type { GeometryCollection, Topology } from 'topojson-specification';
import worldJson from '../../public/content/geography/world-countries/world-topo.json?raw';

// Inline the public asset for engines that must initialize without a runtime fetch.
export const worldTopology = JSON.parse(worldJson) as Topology<{
  countries: GeometryCollection;
  land: GeometryCollection;
}>;
