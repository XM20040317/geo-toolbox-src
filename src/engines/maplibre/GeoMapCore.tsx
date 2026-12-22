import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import type { ErrorEvent as MapErrorEvent, MapOptions, MapSourceDataEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';
import { useOnlineStatus } from '../useOnlineStatus';
import {
  createOfflineStyle, FIRST_BOUNDARY_LAYER, GLOBE_SKY, MERCATOR_SKY, satelliteSource, SATELLITE_SOURCE_ID,
  terrainSource, TERRAIN_SOURCE_ID,
} from './styles';
import type { BasemapMode, MapProjection } from './styles';

export type MapFallbackReason = 'offline' | 'tile-error' | 'timeout' | 'unavailable';

export interface GeoMapCoreProps {
  basemapMode?: BasemapMode;
  projection?: MapProjection;
  exaggeration?: number;
  initialView?: Pick<MapOptions, 'center' | 'zoom' | 'bearing' | 'pitch'>;
  onMapReady?: (map: MapLibreMap) => void;
  onFallbackOffline?: (reason: MapFallbackReason) => void;
}

const TILE_TIMEOUT_MS = 10_000;
const SATELLITE_LAYER = 'satellite-raster';
const HILLSHADE_LAYER = 'terrain-hillshade';
// MapLibre's Vite bundle needs an explicit worker URL. Inlining also avoids a worker file fetch.
const workerUrl = `data:text/javascript;charset=utf-8,${encodeURIComponent(workerSource)}`;

export function GeoMapCore({
  basemapMode = 'offline-vector', projection = 'mercator', exaggeration = 1.4, initialView, onMapReady, onFallbackOffline,
}: GeoMapCoreProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [initialOptions] = useState(() => initialView);
  const [readyMap, setReadyMap] = useState<MapLibreMap | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const online = useOnlineStatus();
  const notifyReady = useEffectEvent((map: MapLibreMap) => onMapReady?.(map));
  const notifyFallback = useEffectEvent((reason: MapFallbackReason) => onFallbackOffline?.(reason));
  const getExaggeration = useEffectEvent(() => exaggeration);
  const basemapRequested = useEffectEvent(() => basemapMode !== 'offline-vector');

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let map: MapLibreMap;
    try {
      setWorkerUrl(workerUrl);
      map = new MapLibreMap({
        center: [15, 25], zoom: 1, ...initialOptions, container, style: createOfflineStyle(),
      });
    } catch {
      // Defer the update so a discarded Strict Mode mount leaves no state behind.
      const frame = requestAnimationFrame(() => {
        setUnavailable(true);
        if (basemapRequested()) notifyFallback('unavailable');
      });
      return () => cancelAnimationFrame(frame);
    }
    mapRef.current = map;

    function onLoad() {
      setReadyMap(map);
      notifyReady(map);
    }

    map.once('load', onLoad);
    return () => {
      mapRef.current = null;
      map.off('load', onLoad);
      map.remove();
    };
  }, [initialOptions]);

  useEffect(() => {
    if (!readyMap || mapRef.current !== readyMap) return;
    readyMap.setProjection({ type: projection });
    readyMap.setSky(projection === 'globe' ? GLOBE_SKY : MERCATOR_SKY);
  }, [readyMap, projection]);

  useEffect(() => {
    if (!readyMap || mapRef.current !== readyMap || basemapMode === 'offline-vector') return;
    const map = readyMap;
    if (!online) {
      notifyFallback('offline');
      return;
    }

    const terrain = basemapMode === 'online-terrain-3d';
    const sourceIds = terrain ? [SATELLITE_SOURCE_ID, TERRAIN_SOURCE_ID] : [SATELLITE_SOURCE_ID];
    const loadedSources = new Set<string>();
    const timers = new Map<string, number>();
    let disposed = false;
    let failed = false;

    function stopTimer(sourceId: string) {
      window.clearTimeout(timers.get(sourceId));
      timers.delete(sourceId);
    }

    function removeEnhancements() {
      if (map.getTerrain()?.source === TERRAIN_SOURCE_ID) map.setTerrain(null);
      if (map.getLayer(HILLSHADE_LAYER)) map.removeLayer(HILLSHADE_LAYER);
      if (map.getLayer(SATELLITE_LAYER)) map.removeLayer(SATELLITE_LAYER);
      for (const id of sourceIds) {
        if (map.getSource(id)) map.removeSource(id);
      }
    }

    function fail(reason: 'tile-error' | 'timeout') {
      if (failed || disposed) return;
      failed = true;
      // Tile errors can arrive during a MapLibre style update.
      queueMicrotask(() => {
        if (disposed || mapRef.current !== map) return;
        for (const id of sourceIds) stopTimer(id);
        removeEnhancements();
        notifyFallback(reason);
      });
    }

    function watchSource(sourceId: string) {
      if (!failed && !timers.has(sourceId)) {
        timers.set(sourceId, window.setTimeout(() => fail('timeout'), TILE_TIMEOUT_MS));
      }
    }

    function onSourceLoading({ sourceId, coord }: MapSourceDataEvent) {
      if (coord && sourceIds.includes(sourceId)) watchSource(sourceId);
    }

    function onSourceSettled(event: MapSourceDataEvent) {
      const { sourceId, coord, tile, isSourceLoaded, type } = event;
      if (failed || !sourceIds.includes(sourceId)) return;
      if (type === 'sourcedata' && coord && tile?.state === 'loaded') loadedSources.add(sourceId);
      if (isSourceLoaded && loadedSources.has(sourceId)) stopTimer(sourceId);
    }

    function onError(event: MapErrorEvent & { sourceId?: string }) {
      if (sourceIds.includes(event.sourceId ?? '')) fail('tile-error');
    }

    map.on('error', onError);
    map.on('sourcedataloading', onSourceLoading);
    map.on('sourcedata', onSourceSettled);
    map.on('sourcedataabort', onSourceSettled);
    for (const id of sourceIds) watchSource(id);

    map.addSource(SATELLITE_SOURCE_ID, satelliteSource);
    map.addLayer({
      id: SATELLITE_LAYER, type: 'raster', source: SATELLITE_SOURCE_ID,
      paint: { 'raster-opacity': 0.92 },
    }, FIRST_BOUNDARY_LAYER);

    if (terrain) {
      map.addSource(TERRAIN_SOURCE_ID, terrainSource);
      map.addLayer({
        id: HILLSHADE_LAYER, type: 'hillshade', source: TERRAIN_SOURCE_ID,
        paint: { 'hillshade-exaggeration': 0.28 },
      }, FIRST_BOUNDARY_LAYER);
      map.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration: getExaggeration() });
    }

    return () => {
      disposed = true;
      for (const id of sourceIds) stopTimer(id);
      map.off('error', onError);
      map.off('sourcedataloading', onSourceLoading);
      map.off('sourcedata', onSourceSettled);
      map.off('sourcedataabort', onSourceSettled);
      if (mapRef.current === map) removeEnhancements();
    };
  }, [readyMap, basemapMode, online]);

  useEffect(() => {
    if (readyMap?.getTerrain()?.source === TERRAIN_SOURCE_ID) {
      readyMap.setTerrain({ source: TERRAIN_SOURCE_ID, exaggeration });
    }
  }, [readyMap, exaggeration]);

  return (
    <div style={{
      position: 'relative', width: '100%', height: '100%',
      // The globe renders over the map canvas space; the native MapLibre sky/atmosphere sits on top of it.
      background: projection === 'globe'
        ? 'radial-gradient(circle at 50% 44%, #14335c 0%, #0a1c38 42%, #040a16 100%)'
        : '#b4d7e8',
    }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} aria-label="交互式地理地图" />
      {unavailable && <p role="status" style={{ position: 'absolute', inset: 0, textAlign: 'center', color: '#132f45' }}>当前设备无法启动 WebGL 地图。</p>}
    </div>
  );
}

export type { BasemapMode, MapProjection } from './styles';
