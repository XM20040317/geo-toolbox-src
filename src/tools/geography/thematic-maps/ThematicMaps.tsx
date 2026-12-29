import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { LineString, Point } from 'geojson';
import { Popup } from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { clippedZones, clipLine, largestPolygon, provinceBorders, provinces } from '../shared/chinaMap';
import { MapWorkbench } from '../shared/MapWorkbench';
import { addLabels, addLayers, collection, featureAt, nextIndex, shape, visible } from '../shared/mapLayers';
import type { Mode } from '../shared/mapLayers';
import { QuizCard } from '../shared/QuizCard';
import { ControlButton } from '../shared/WorkbenchControls';
import { useQuiz } from '../shared/useQuiz';
import { provinceEntries } from '../shared/provinceData';
import { LAYER_INFO } from './facts';
import { LAYERS, LAYER_ORDER, TEMP_PRESETS, RAILWAY_FILTERS, RAILWAY_HUBS, TERRAIN_LEGEND, TERRAIN_ZONES, tempHit } from './thematic-data';
import { CHINA_RIVERS } from '../shared/chinaRivers';
import { ReferenceAtlas } from './ReferenceAtlas';
import type { Line, RailCategory, Zone } from './thematic-data';

const landforms = clippedZones(TERRAIN_ZONES);
const detailLayers = ['thematic-hubs', 'thematic-labels', 'thematic-hsr', 'thematic-rail',
  'thematic-line', 'thematic-dash', 'thematic-landforms', 'thematic-fill'];

const orderedClasses: Record<string, string[]> = {
  relief: ['third', 'second', 'first'],
  precip: ['arid', 'semi-arid', 'semi-humid', 'humid'],
  population: ['sparse', 'dense'],
};

function temperaturePreset(layer: string, month: 'jan' | 'jul') {
  return layer === 'temp' ? TEMP_PRESETS.find(({ id }) => id === month) : undefined;
}

function classHeight(id: string, zone: Zone) {
  const zoneId = zone.id === 'humid-ne' ? 'humid' : zone.id;
  const level = (orderedClasses[id] ?? []).indexOf(zoneId);
  return (level + 1) * 140000;
}

export function ThematicMaps() {
  const [mode, setMode] = useState<Mode>('demo');
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [layer, setLayer] = useState('relief');
  const [month, setMonth] = useState<'jan' | 'jul'>('jan');
  const [extrude, setExtrude] = useState(false);
  const [activeColor, setActiveColor] = useState('');
  const [detail, setDetail] = useState<{ id: string; province: string } | null>(null);
  const [index, setIndex] = useState(0);
  const [reference, setReference] = useState<'high-res' | 'original' | null>(null);
  const [rail, setRail] = useState<RailCategory | 'all'>('all');
  const quiz = useQuiz();

  const current = LAYERS[layer];
  const info = LAYER_INFO[layer];
  const temp = temperaturePreset(layer, month);
  const practice = mode === 'practice';
  const revealed = !practice || quiz.picked !== null;
  const showColumns = extrude && !!orderedClasses[layer] && !practice && !reference;
  const showLandforms = layer === 'relief' && !practice && !showColumns;
  const legend = temp?.legend ?? (showLandforms ? [...current.legend, ...TERRAIN_LEGEND] : current.legend);
  const referenceImage = reference === 'original' && current.originalImage
    ? current.originalImage : temp?.image ?? current.image;

  const zoned = useMemo(() => {
    const current = LAYERS[layer];
    const temp = temperaturePreset(layer, month);
    const zones = temp ? temp.order.map((id) => temp.zones.find((zone) => zone.id === id)!) : (current.zones ?? []);
    const areas = clippedZones(zones);
    const samples = provinces.features.flatMap((item) => {
      const province = provinceEntries.find(({ id }) => id === item.properties.id);
      if (!province) return [];
      const id = temp ? tempHit(...province.location, temp.id) : current.hit(...province.location);
      const zone = zones.find((entry) => entry.id === id);
      if (!zone) return [];
      return [{ ...item, geometry: largestPolygon(item.geometry), properties: { id: zone.id, color: zone.color, province: item.properties.name, height: classHeight(layer, zone) } }];
    });
    return { zones, areas, samples: collection(samples) };
  }, [layer, month]);

  const lines = useMemo<Line[]>(() => {
    if (layer === 'rivers') return CHINA_RIVERS;
    const lines = temperaturePreset(layer, month)?.lines ?? LAYERS[layer].lines ?? [];
    return layer === 'railway' && rail !== 'all' ? lines.filter((line) => line.rail === rail) : lines;
  }, [layer, month, rail]);
  const lineData = useMemo(() => collection(lines.flatMap(({ id, name, pts, dash, rail }) => {
    const parts = LAYERS[layer].kind === 'annotation' ? [pts] : clipLine(pts);
    return parts.filter((part) => part.length > 1).map((part) =>
      shape<LineString>('LineString', part, { id, name: name ?? '', dash: Number(!!dash), rail: rail ?? '' }));
  })), [layer, lines]);
  const labels = useMemo(() => {
    const points = lines.flatMap(({ id, name, labelAt, rail }) => name && labelAt
      ? [shape<Point>('Point', labelAt, { id, name, hub: 0, priority: rail ? 2 : 1 })] : []);
    const labelledAreas = showLandforms ? TERRAIN_ZONES : layer === 'terrain' || layer === 'agriculture' ? zoned.zones : [];
    const areas = labelledAreas.map(({ id, name, labelAt }) =>
      shape<Point>('Point', labelAt, { id, name, hub: 0, priority: 1 }));
    const hubs = layer === 'railway' ? Object.entries(RAILWAY_HUBS).map(([name, at]) =>
      shape<Point>('Point', at, { id: name, name, hub: 1, priority: 0 })) : [];
    return collection([...hubs, ...points, ...areas]);
  }, [layer, lines, showLandforms, zoned]);

  const available = zoned.zones.filter((zone) => zoned.areas.features.some((item) => item.properties?.id === zone.id));
  const target = available[index % Math.max(1, available.length)];
  const highlighted = practice ? target?.id : detail?.id;
  const zone = (showLandforms ? [...TERRAIN_ZONES, ...zoned.zones] : zoned.zones).find(({ id }) => id === detail?.id);
  const line = lines.find(({ id }) => id === detail?.id);
  const question = target ? {
    prompt: `阅读「${current.title}${temp ? ` · ${temp.name}` : ''}」，高亮区域属于哪个类别？`,
    options: [...new Set(available.map(({ name }) => name))],
    answer: target.name, explanation: target.facts ?? info.key,
  } : null;

  function changeLayer(value: string) {
    setLayer(value); setMonth('jan'); setRail('all'); setExtrude(false); setReference(null); setDetail(null); setActiveColor(''); setIndex(0); quiz.reset();
    if (showColumns) map?.easeTo({ pitch: 0 });
  }

  const onMapClick = useEffectEvent((event: MapMouseEvent) => {
    if (practice) return;
    const found = featureAt(event.target, event.point, showColumns ? ['thematic-columns'] : detailLayers);
    const province = featureAt(event.target, event.point, ['thematic-province-hit']);
    setDetail(found ? { id: found.properties.id, province: found.properties.province ?? province?.properties.name ?? '' } : null);
  });

  const onMapHover = useEffectEvent((event: MapMouseEvent, popup: Popup) => {
    const found = practice ? null : featureAt(event.target, event.point, showColumns ? ['thematic-columns'] : detailLayers);
    if (!found) { popup.remove(); return; }
    const label = (showLandforms ? [...TERRAIN_ZONES, ...zoned.zones] : zoned.zones).find(({ id }) => id === found.properties.id);
    const province = found.properties.province ?? featureAt(event.target, event.point, ['thematic-province-hit'])?.properties.name;
    const text = [province, label?.name ?? found.properties.name, label?.value].filter(Boolean).join(' · ');
    if (text) popup.setText(text).setLngLat(event.lngLat).addTo(event.target);
  });

  useEffect(() => {
    if (!map) return;
    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'geo-map-tooltip' });
    const click = (event: MapMouseEvent) => onMapClick(event);
    const move = (event: MapMouseEvent) => onMapHover(event, popup);
    const clear = () => { popup.remove(); };
    const canvas = map.getCanvas();
    map.on('click', click); map.on('mousemove', move); map.on('movestart', clear);
    canvas.addEventListener('mouseleave', clear);
    return () => {
      map.off('click', click); map.off('mousemove', move); map.off('movestart', clear);
      canvas.removeEventListener('mouseleave', clear); clear();
    };
  }, [map, current, practice]);

  useEffect(() => {
    if (!map) return;
    map.getSource<GeoJSONSource>('thematic-zones')?.setData(zoned.areas);
    map.getSource<GeoJSONSource>('thematic-provinces')?.setData(zoned.samples);
    map.getSource<GeoJSONSource>('thematic-lines')?.setData(lineData);
    map.getSource<GeoJSONSource>('thematic-labels')?.setData(labels);
  }, [map, zoned, lineData, labels]);

  useEffect(() => {
    if (!map) return;
    visible(map, 'thematic-fill', !showColumns);
    visible(map, 'thematic-highlight', !showColumns);
    visible(map, 'thematic-columns', showColumns);
    visible(map, 'thematic-line', !showColumns && revealed);
    visible(map, 'thematic-dash', !showColumns && revealed);
    visible(map, 'thematic-labels', !showColumns && revealed);
    visible(map, 'thematic-landforms', showLandforms);
    visible(map, 'thematic-landform-outline', showLandforms);
    map.setPaintProperty('thematic-landforms', 'fill-opacity', activeColor
      ? ['case', ['==', ['get', 'color'], activeColor], 0.87, 0.22] : 0.72);
    map.setPaintProperty('thematic-landform-outline', 'line-width',
      ['case', ['==', ['get', 'id'], highlighted ?? ''], 3, 0.7]);
    map.setPaintProperty('thematic-fill', 'fill-color', revealed ? ['get', 'color']
      : ['case', ['==', ['get', 'id'], highlighted ?? ''], '#578099', '#eee9d7']);
    const fadeBase = activeColor && revealed && !TERRAIN_LEGEND.some(({ color }) => showLandforms && color === activeColor);
    map.setPaintProperty('thematic-fill', 'fill-opacity', fadeBase
      ? ['case', ['==', ['get', 'color'], activeColor], 0.92, 0.16]
      : layer === 'relief' && showLandforms ? 0.6 : 0.88);
    map.setFilter('thematic-highlight', ['==', ['get', 'id'], highlighted ?? '']);
    map.setFilter('thematic-columns', activeColor ? ['==', ['get', 'color'], activeColor] : null);
    map.setPaintProperty('thematic-columns', 'fill-extrusion-color',
      ['case', ['==', ['get', 'id'], highlighted ?? ''], '#f99565', ['get', 'color']]);
    for (const layerId of ['thematic-line', 'thematic-dash']) {
      map.setPaintProperty(layerId, 'line-width', ['case', ['==', ['get', 'id'], highlighted ?? ''], 4,
        layer === 'relief' || layer === 'terrain' ? 2.6 : 1.8]);
      map.setPaintProperty(layerId, 'line-color', layer === 'rivers' ? '#167ca0'
        : layer === 'mountains' ? '#80563c' : '#244f70');
    }
    for (const [id, width] of [['thematic-hsr', 2.3], ['thematic-rail', 2.8]] as const) {
      map.setPaintProperty(id, 'line-width', ['case', ['==', ['get', 'id'], highlighted ?? ''], 4.6, width]);
    }
  }, [map, layer, revealed, showColumns, showLandforms, activeColor, highlighted]);

  return <MapWorkbench mode={mode} onModeChange={(value) => {
    if (value === mode) return;
    setMode(value); setDetail(null); setActiveColor(''); setExtrude(false); setReference(null); quiz.restart();
    if (value === 'practice') {
      if (current.kind !== 'choropleth') changeLayer('relief');
      setIndex(0);
      map?.flyTo({ center: [104.5, 35.5], zoom: 3.3, pitch: 0 });
    }
  }} onMapReady={(ready) => {
    addLayers(ready, 'thematic-zones', collection([]), [
      { id: 'thematic-fill', source: 'thematic-zones', type: 'fill', paint: { 'fill-color': ['get', 'color'] } },
      { id: 'thematic-highlight', source: 'thematic-zones', type: 'line', paint: { 'line-color': '#233a4d', 'line-width': 2.5 } },
    ], 'china-boundaries');
    addLayers(ready, 'relief-landforms', landforms, [
      { id: 'thematic-landforms', source: 'relief-landforms', type: 'fill', paint: { 'fill-color': ['get', 'color'] } },
      { id: 'thematic-landform-outline', source: 'relief-landforms', type: 'line',
        paint: { 'line-color': '#4a5139', 'line-opacity': 0.68 } },
    ], 'china-boundaries');
    addLayers(ready, 'thematic-outline', provinces, [
      { id: 'thematic-province-hit', source: 'thematic-outline', type: 'fill', paint: { 'fill-opacity': 0 } },
    ]);
    addLayers(ready, 'thematic-province-edges', provinceBorders, [
      { id: 'thematic-province-borders', source: 'thematic-province-edges', type: 'line',
        paint: { 'line-color': '#536677', 'line-opacity': 0.45 } },
    ]);
    addLayers(ready, 'thematic-lines', collection([]), [
      { id: 'thematic-line', source: 'thematic-lines', type: 'line', filter: ['all', ['==', ['get', 'dash'], 0], ['==', ['get', 'rail'], '']],
        layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#244f70' } },
      { id: 'thematic-dash', source: 'thematic-lines', type: 'line', filter: ['==', ['get', 'dash'], 1],
        paint: { 'line-color': '#244f70', 'line-dasharray': [3, 2] } },
      { id: 'thematic-rail', source: 'thematic-lines', type: 'line', filter: ['==', ['get', 'rail'], 'conventional'],
        paint: { 'line-color': '#244e69' } },
      { id: 'thematic-rail-ties', source: 'thematic-lines', type: 'line', filter: ['==', ['get', 'rail'], 'conventional'],
        paint: { 'line-color': '#fff4da', 'line-width': 1.1, 'line-dasharray': [2, 3] } },
      { id: 'thematic-hsr', source: 'thematic-lines', type: 'line', filter: ['==', ['get', 'rail'], 'high-speed'],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#be4d3a', 'line-translate': [1.6, -1.6] } },
    ]);
    addLayers(ready, 'thematic-provinces', collection([]), [
      { id: 'thematic-columns', source: 'thematic-provinces', type: 'fill-extrusion',
        layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-opacity': 0.9 } },
    ]);
    addLayers(ready, 'thematic-labels', collection([]), [
      { id: 'thematic-hubs', source: 'thematic-labels', type: 'circle', filter: ['==', ['get', 'hub'], 1],
        paint: { 'circle-radius': 3.5, 'circle-color': '#9d4c40', 'circle-stroke-width': 1, 'circle-stroke-color': '#fff' } },
    ]);
    addLabels(ready, 'thematic-labels', 'thematic-labels', 12);
    ready.setLayoutProperty('thematic-labels', 'symbol-sort-key', ['get', 'priority']);
    ready.setLayoutProperty('thematic-labels', 'text-size', ['case', ['==', ['get', 'hub'], 1], 14, 12]);
    ready.setPaintProperty('thematic-labels', 'text-halo-width', 1.7);
    ready.setLayoutProperty('thematic-labels', 'text-variable-anchor', ['top', 'bottom', 'left', 'right']);
    ready.setLayoutProperty('thematic-labels', 'text-radial-offset', 0.55);
    setMap(ready);
  }} toolbar={<>
    <select aria-label="选择专题" value={layer} onChange={(event) => changeLayer(event.currentTarget.value)}>
      {LAYER_ORDER.filter((id) => !practice || LAYERS[id].kind === 'choropleth')
        .map((id) => <option key={id} value={id}>{LAYERS[id].title}</option>)}
    </select>
    {layer === 'railway' && !reference && <div className="geo-tool-controls" role="group" aria-label="铁路类型">
      {RAILWAY_FILTERS.map(({ id, label }) => <ControlButton key={id} pressed={rail === id}
        onClick={() => { setRail(id); setDetail(null); }}>{label}</ControlButton>)}
    </div>}
    {temp && <label className="geo-tool-controls">月份
      <input aria-label="气温月份" type="range" min={0} max={1} value={month === 'jan' ? 0 : 1}
        onChange={(event) => {
          setMonth(event.currentTarget.value === '0' ? 'jan' : 'jul');
          setActiveColor(''); setDetail(null); setIndex(0); quiz.reset();
        }} /> <output>{temp.name}</output>
    </label>}
    {!practice && !reference && orderedClasses[layer] && <>
      <ControlButton pressed={!showColumns} onClick={() => { setExtrude(false); setDetail(null); map?.easeTo({ pitch: 0 }); }}>分级设色</ControlButton>
      <ControlButton pressed={showColumns} onClick={() => { setExtrude(true); setDetail(null); map?.easeTo({ pitch: 58 }); }}>立体柱状</ControlButton>
    </>}
    {!practice && <div className="geo-tool-controls" role="group" aria-label="图谱视图">
      <ControlButton pressed={!reference} onClick={() => setReference(null)}>交互矢量</ControlButton>
      <ControlButton pressed={reference === 'high-res'} onClick={() => setReference('high-res')}>高清图谱</ControlButton>
      {current.originalImage && reference && <ControlButton pressed={reference === 'original'}
        onClick={() => setReference('original')}>原版图谱</ControlButton>}
    </div>}
  </>}
    legend={!reference && revealed && legend.length > 0 && <div className="geo-tool-controls" aria-label="专题图例">
      {legend.filter(({ label }) => layer !== 'railway' || rail === 'all'
        || RAILWAY_FILTERS.some((item) => item.id === rail && item.label === label)).map(({ label, color }) => practice || layer === 'railway'
        ? <span key={label}><i className="geo-tool-swatch" style={{ background: color }} />{label}</span>
        : <ControlButton key={label} pressed={activeColor === color} onClick={() => setActiveColor(activeColor === color ? '' : color)}>
          <i className="geo-tool-swatch" style={{ background: color }} />{label}
        </ControlButton>)}
    </div>}
    sidePanel={practice && question ? <QuizCard question={question} quiz={quiz}
      onNext={() => { setIndex(nextIndex(available.length, index)); quiz.reset(); }} /> : <>
      <h2 className="geo-tool-heading">{current.title}</h2>
      {showColumns && <p>各省以行政中心所在分区取样。柱高表示等级，已放大以便比较。</p>}
      {zone || line ? <div role="status">
        <strong>{[detail?.province, zone?.name ?? line?.name].filter(Boolean).join(' · ')}</strong>
        {zone?.value && <p>{zone.value}</p>}
        {line?.rail && <p>{line.rail === 'high-speed' ? '高速铁路' : '普通铁路'}</p>}
        {(zone?.facts ?? line?.facts) && <p>{zone?.facts ?? line?.facts}</p>}
      </div> : detail ? <p>{detail.id}</p> : <p>{info.key}</p>}
      <details><summary>知识点与来源</summary><ul>{info.points.map((point) => <li key={point}>{point}</li>)}</ul><small>{current.source}</small></details>
    </>}>
    {reference && <ReferenceAtlas key={referenceImage} image={referenceImage} title={current.title} />}
  </MapWorkbench>;
}
