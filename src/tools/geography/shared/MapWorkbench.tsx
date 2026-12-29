import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import type { Map as MapLibreMap, MapOptions } from 'maplibre-gl';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { GeoMapCore } from '../../../engines/maplibre/GeoMapCore';
import type { BasemapMode, MapFallbackReason, MapProjection } from '../../../engines/maplibre/GeoMapCore';
import { useOnlineStatus } from '../../../engines/useOnlineStatus';
import { ControlButton } from './WorkbenchControls';

type ShellProps = ComponentProps<typeof GeoWorkbenchShell>;

export function MapWorkbench({ onMapReady, initialView, toolbar, defaultProjection = 'mercator', ...shell }: Pick<
  ShellProps, 'mode' | 'onModeChange' | 'toolbar' | 'sidePanel' | 'legend' | 'bottomBar'
> & {
  children?: ShellProps['children'];
  onMapReady: (map: MapLibreMap) => void;
  initialView?: Pick<MapOptions, 'center' | 'zoom' | 'bearing' | 'pitch'>;
  defaultProjection?: MapProjection;
}) {
  const { children, ...panels } = shell;
  const online = useOnlineStatus();
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [basemap, setBasemap] = useState<BasemapMode>('offline-vector');
  const [projection, setProjection] = useState<MapProjection>(defaultProjection);
  const [fallback, setFallback] = useState<MapFallbackReason | null>(null);
  const [pitch, setPitch] = useState(false);

  useEffect(() => {
    if (!map) return;
    const syncPitch = () => setPitch(map.getPitch() > 1);
    map.on('moveend', syncPitch);
    return () => { map.off('moveend', syncPitch); };
  }, [map]);

  return (
    <GeoWorkbenchShell {...panels} basemapMode={online ? basemap : 'offline-vector'}
      basemapOptions={[
        { value: 'offline-vector', label: '离线矢量' },
        { value: 'online-satellite', label: '卫星影像', disabled: !online },
        { value: 'online-terrain-3d', label: '三维地形', disabled: !online },
      ]}
      onBasemapModeChange={(mode) => {
        setBasemap(mode);
        setFallback(null);
        if (mode === 'online-terrain-3d') {
          map?.easeTo({ pitch: 55 });
          setPitch(true);
        }
      }}
      toolbar={<div className="geo-tool-controls">
        <div className="geo-tool-controls" role="group" aria-label="地图投影">
          <ControlButton pressed={projection === 'globe'} disabled={!map} onClick={() => setProjection('globe')}>3D 球面</ControlButton>
          <ControlButton pressed={projection === 'mercator'} disabled={!map} onClick={() => setProjection('mercator')}>平面</ControlButton>
        </div>
        <ControlButton pressed={pitch} disabled={!map} onClick={() => {
          map?.easeTo({ pitch: pitch ? 0 : 55 });
          setPitch(!pitch);
        }}>倾斜视角</ControlButton>
        {toolbar}
        {(!online || fallback) && <span role="status">{online ? '在线底图不可用，已切换至离线矢量。' : '离线模式'}</span>}
      </div>}>
      <GeoMapCore initialView={initialView ?? { center: [104.5, 35.5], zoom: 3.3 }} basemapMode={basemap}
        projection={projection}
        onMapReady={(ready) => { setMap(ready); onMapReady(ready); }}
        onFallbackOffline={(reason) => { setBasemap('offline-vector'); setFallback(reason); }} />
      {children}
    </GeoWorkbenchShell>
  );
}

export function MapQuizCard({ prompt, answer, picked, score, onNext }: {
  prompt: string; answer: string; picked: string | null; score: { right: number; total: number }; onNext: () => void;
}) {
  return <div className="geo-tool-quiz">
    <div className="geo-tool-quiz-heading"><strong>地图定位</strong><span>得分 {score.right} / {score.total}</span></div>
    <p>{prompt}</p>
    {picked !== null && <p role="status">{picked === answer ? '回答正确。' : `你选择了${picked}。正确答案是${answer}。`}</p>}
    <ControlButton onClick={onNext} disabled={picked === null}>下一题</ControlButton>
  </div>;
}
