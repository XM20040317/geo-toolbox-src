import { useEffect, useEffectEvent, useState } from 'react';
import { geoDistance, geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, LineString, Point } from 'geojson';
import { NavigationControl } from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { worldTopology } from '../../../engines/worldTopology';
import { MapWorkbench } from '../shared/MapWorkbench';
import { addLabels, addLayers, collection, shape, visible } from '../shared/mapLayers';
import type { MapPosition, Mode } from '../shared/mapLayers';
import { provinces } from '../shared/chinaMap';
import { QuizCard } from '../shared/QuizCard';
import { ControlButton } from '../shared/WorkbenchControls';
import { useQuiz } from '../shared/useQuiz';
import { CHINA_RIVERS } from '../shared/chinaRivers';
import { DIRECTION_QUESTIONS, LEGEND_ITEMS, SCALE_QUESTIONS } from './map-elements-data';

const symbols = [
  { name: '国界', glyph: '·—·', color: '#38566d', layers: ['world-boundaries', 'china-boundaries', 'china-maritime-markers'] },
  { name: '省界', glyph: '┄', color: '#674470', layers: ['element-provinces'] },
  { name: '城市', glyph: '●', color: '#9f3728', layers: ['element-cities', 'element-city-labels'] },
  { name: '山峰', glyph: '▲', color: '#624227', layers: ['element-peaks'] },
  { name: '河流', glyph: '〰', color: '#116d9b', layers: ['element-rivers'] },
  { name: '海岸线', glyph: '━', color: '#137368', layers: ['element-coast'] },
];
const questions = [
  ...SCALE_QUESTIONS,
  { q: '以正北为 0° 顺时针量得 B 相对 A 的初始方位角为 62°。B 位于 A 的哪个方向？',
    options: ['北偏东 62°', '北偏西 62°', '南偏东 62°', '南偏西 62°'], answer: 0, explain: '从正北顺时针旋转 62°，指向东北象限。' },
  ...DIRECTION_QUESTIONS.slice(1),
  ...LEGEND_ITEMS.map((item) => {
    const distractors = LEGEND_ITEMS.filter((other) => other !== item).slice(0, 3).map(({ label }) => label);
    const options = [item.label, ...distractors].sort();
    return {
      q: `图例中「${item.desc}」通常表示什么？`, options, answer: options.indexOf(item.label),
      explain: `${item.label}的图例为 ${item.glyph}。`,
    };
  }),
].map((item) => ({ prompt: item.q, options: item.options, answer: item.options[item.answer], explanation: item.explain }));

const presets = [
  { label: '大比例尺（详）', zoom: 10 }, { label: '中比例尺', zoom: 6 }, { label: '小比例尺（略）', zoom: 3.3 },
];

const pointData = (locations: [string, number, number][]) => collection(locations.map(([name, lon, lat]) =>
  shape<Point>('Point', [lon, lat], { name })));

function scaleAt(map: MapLibreMap) {
  const { clientWidth, clientHeight } = map.getCanvas();
  const a = map.unproject([clientWidth / 2 - 0.5, clientHeight / 2]);
  const b = map.unproject([clientWidth / 2 + 0.5, clientHeight / 2]);
  return 6371000 * geoDistance(a.toArray(), b.toArray());
}

function bearing([lonA, latA]: MapPosition, [lonB, latB]: MapPosition) {
  const rad = Math.PI / 180;
  const a = latA * rad, b = latB * rad, delta = (lonB - lonA) * rad;
  const east = Math.sin(delta) * Math.cos(b);
  const north = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(delta);
  return (Math.atan2(east, north) / rad + 360) % 360;
}

function measurement(points: MapPosition[]): FeatureCollection {
  const features = points.map((point, i) => shape<Point>('Point', point, { name: i ? 'B' : 'A' }));
  if (points.length !== 2) return collection(features);
  const [a, b] = points;
  const interpolate = geoInterpolate(a, b);
  let lastLon = a[0];
  const arc = Array.from({ length: 129 }, (_, i) => {
    const [lon, lat] = interpolate(i / 128);
    lastLon += ((lon - lastLon) % 360 + 540) % 360 - 180;
    return [lastLon, lat];
  });
  return collection<Point | LineString>([...features, shape<LineString>('LineString', arc, {})]);
}

export function MapElements() {
  const [mode, setMode] = useState<Mode>('demo');
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [index, setIndex] = useState(0);
  const [points, setPoints] = useState<MapPosition[]>([]);
  const [metersPerPixel, setMetersPerPixel] = useState(0);
  const [hidden, setHidden] = useState<string[]>([]);
  const quiz = useQuiz();
  const practice = mode === 'practice';
  const distance = points.length === 2 ? 6371 * geoDistance(points[0], points[1]) : 0;
  const angle = distance > 0.001 && distance < Math.PI * 6371 - 0.001 ? bearing(points[0], points[1]) : null;
  const heading = angle === null ? null : ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(angle / 45) % 8];

  const onClick = useEffectEvent((event: MapMouseEvent) => {
    if (!practice) setPoints((previous) => previous.length === 1 ? [...previous, event.lngLat.toArray()] : [event.lngLat.toArray()]);
  });

  useEffect(() => {
    if (!map) return;
    const click = (event: MapMouseEvent) => onClick(event);
    const update = () => setMetersPerPixel(scaleAt(map));
    map.on('click', click);
    map.on('move', update);
    map.on('resize', update);
    return () => { map.off('click', click); map.off('move', update); map.off('resize', update); };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    map.getSource<GeoJSONSource>('measurement')?.setData(measurement(practice ? [] : points));
    for (const { name, layers } of symbols) {
      for (const layer of layers) visible(map, layer, !hidden.includes(name) && (!practice || ['国界', '海岸线'].includes(name)));
    }
  }, [map, points, hidden, practice]);

  const maxBar = 132 * metersPerPixel;
  const magnitude = maxBar > 0 ? 10 ** Math.floor(Math.log10(maxBar)) : 0;
  const barMeters = magnitude * ([5, 2, 1].find((n) => n * magnitude <= maxBar) ?? 1);

  return <MapWorkbench mode={mode} onModeChange={(value) => {
    if (value !== mode) { setMode(value); quiz.reset(); setPoints([]); }
  }} onMapReady={(ready) => {
    ready.addControl(new NavigationControl({ showZoom: false, visualizePitch: true }), 'bottom-right');
    ready.setPaintProperty('world-boundaries', 'line-dasharray', [4, 2, 1, 2]);
    ready.setPaintProperty('china-boundaries', 'line-dasharray', [4, 2, 1, 2]);
    addLayers(ready, 'element-provinces', provinces, [
      { id: 'element-provinces', source: 'element-provinces', type: 'line',
        paint: { 'line-color': '#674470', 'line-width': 1, 'line-dasharray': [3, 2] } },
    ]);
    addLayers(ready, 'element-coast', feature(worldTopology, worldTopology.objects.land), [
      { id: 'element-coast', source: 'element-coast', type: 'line', paint: { 'line-color': '#137368', 'line-width': 1 } },
    ]);
    addLayers(ready, 'element-rivers', collection(CHINA_RIVERS.map(({ pts, name }) =>
      shape<LineString>('LineString', pts, { name }))), [
      { id: 'element-rivers', source: 'element-rivers', type: 'line',
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#116d9b', 'line-width': 1.65 } },
    ]);
    addLayers(ready, 'element-cities', pointData([
      ['北京', 116.4, 39.9], ['上海', 121.47, 31.23], ['广州', 113.26, 23.13], ['成都', 104.07, 30.67],
      ['兰州', 103.83, 36.06], ['武汉', 114.3, 30.59], ['乌鲁木齐', 87.62, 43.82], ['拉萨', 91.13, 29.65],
    ]), [{ id: 'element-cities', source: 'element-cities', type: 'circle',
      paint: { 'circle-color': '#9f3728', 'circle-radius': 4, 'circle-stroke-width': 1, 'circle-stroke-color': '#fff' } }]);
    addLabels(ready, 'element-city-labels', 'element-cities', 12);
    ready.setLayoutProperty('element-city-labels', 'text-offset', [0, 1.2]);
    ready.addSource('element-peaks', { type: 'geojson', data: pointData([
      ['珠穆朗玛峰', 86.925, 27.988], ['泰山', 117.1, 36.25], ['贡嘎山', 101.88, 29.6],
    ]) });
    addLabels(ready, 'element-peaks', 'element-peaks', 13);
    ready.setLayoutProperty('element-peaks', 'text-field', ['concat', '▲ ', ['get', 'name']]);
    ready.setPaintProperty('element-peaks', 'text-color', '#624227');
    addLayers(ready, 'measurement', collection([]), [
      { id: 'measurement-line', source: 'measurement', type: 'line', filter: ['==', ['geometry-type'], 'LineString'],
        paint: { 'line-color': '#bb422e', 'line-width': 3, 'line-dasharray': [2, 1] } },
      { id: 'measurement-points', source: 'measurement', type: 'circle', filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-color': '#fff', 'circle-stroke-color': '#9f3728', 'circle-stroke-width': 2, 'circle-radius': 11 } },
    ]);
    addLabels(ready, 'measurement-labels', 'measurement', 12);
    ready.setLayoutProperty('measurement-labels', 'text-allow-overlap', true);
    setMetersPerPixel(scaleAt(ready));
    setMap(ready);
  }} toolbar={!practice && presets.map(({ label, zoom }) =>
    <ControlButton key={zoom} onClick={() => map?.easeTo({ zoom, pitch: 0, duration: 700 })}>{label}</ControlButton>)}
    legend={!practice && <div className="geo-tool-controls" aria-label="图例开关">
      {symbols.map(({ name, glyph, color }) => <ControlButton key={name} pressed={!hidden.includes(name)}
        onClick={() => setHidden((values) => values.includes(name) ? values.filter((item) => item !== name) : [...values, name])}>
        <span className="geo-symbol" style={{ '--symbol-color': color } as React.CSSProperties} aria-hidden>{glyph}</span> {name}
      </ControlButton>)}
    </div>}
    sidePanel={practice ? <QuizCard question={questions[index]} quiz={quiz}
      onNext={() => { setIndex((index + 1) % questions.length); quiz.reset(); }} /> : <>
      <h2 className="geo-tool-heading">比例尺</h2>
      {metersPerPixel > 0 && <>
        <output className="geo-scale-number">1 : {Math.round(metersPerPixel * 96 / 0.0254).toLocaleString('zh-CN')}</output>
        <div className="geo-scale-bar" style={{ width: barMeters / metersPerPixel }}>
          <span>0</span><span>{barMeters >= 1000 ? `${barMeters / 1000} km` : `${barMeters} m`}</span>
        </div>
        <p className="geo-map-note">图心近似比例尺，按 96 CSS 像素/英寸换算。</p>
      </>}
      <h2 className="geo-tool-heading">测距与方向</h2>
      <p>{points.length === 1 ? '点击地图确定 B 点。' : '依次点击 A、B 两点，测量大圆距离和从 A 出发的初始方位角。'}</p>
      {points.length === 2 && <dl className="geo-tool-facts">
        <dt>大圆距离</dt><dd>{distance.toLocaleString('zh-CN', { maximumFractionDigits: 3 })} km</dd>
        <dt>初始方位角</dt><dd>{angle === null ? '无唯一方位' : `${angle.toFixed(1)}°（${heading}）`}</dd>
      </dl>}
      <ControlButton onClick={() => setPoints([])} disabled={!points.length}>清除测量</ControlButton>
    </>} />;
}
