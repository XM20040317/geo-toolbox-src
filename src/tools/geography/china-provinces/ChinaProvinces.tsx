import { useEffect, useEffectEvent, useState } from 'react';
import type { Point } from 'geojson';
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { provinceEntries as entries } from '../shared/provinceData';
import { provinceBorders, provinces } from '../shared/chinaMap';
import { MapQuizCard, MapWorkbench } from '../shared/MapWorkbench';
import { addLabels, addLayers, collection, featureAt, nextIndex, quizColors, shape, visible } from '../shared/mapLayers';
import type { Mode } from '../shared/mapLayers';
import { ControlButton } from '../shared/WorkbenchControls';
import { useQuiz } from '../shared/useQuiz';

const labelData = collection(entries.map(({ id, name, location }) => shape<Point>('Point', location, { id, name })));

export function ChinaProvinces() {
  const [mode, setMode] = useState<Mode>('demo');
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [selected, select] = useState('');
  const [labels, setLabels] = useState(true);
  const [index, setIndex] = useState(() => Math.floor(Math.random() * entries.length));
  const quiz = useQuiz();
  const target = entries[index];
  const info = entries.find(({ id }) => id === selected);
  const picked = entries.find(({ name }) => name === quiz.picked);
  const practice = mode === 'practice';

  const onClick = useEffectEvent((event: MapMouseEvent) => {
    const id = featureAt(event.target, event.point, ['province-labels', 'province-fill'])?.properties.id;
    const province = entries.find((entry) => entry.id === id);
    if (!province) return;
    if (practice) {
      quiz.answer(province.name, target.name);
    } else {
      select(id);
      event.target.flyTo({ center: province.location, zoom: Math.max(5.3, event.target.getZoom()), duration: 850 });
    }
  });

  useEffect(() => {
    if (!map) return;
    const click = (event: MapMouseEvent) => onClick(event);
    map.on('click', click);
    return () => { map.off('click', click); };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    map.setPaintProperty('province-fill', 'fill-color', quizColors(selected, target.id, picked?.id ?? null, practice, '#cfe3c4'));
    visible(map, 'province-labels', labels && !practice);
  }, [map, selected, target, picked, practice, labels]);

  return <MapWorkbench mode={mode} onModeChange={(value) => {
    if (value === mode) return;
    setMode(value); select(''); quiz.reset();
    map?.flyTo({ center: [104.5, 35.5], zoom: 3.3 });
  }} onMapReady={(ready) => {
    addLayers(ready, 'provinces', provinces, [
      { id: 'province-fill', source: 'provinces', type: 'fill', paint: { 'fill-color': '#cfe3c4', 'fill-opacity': 0.84 } },
    ], 'china-boundaries');
    addLayers(ready, 'province-edges', provinceBorders, [
      { id: 'province-border', source: 'province-edges', type: 'line', paint: { 'line-color': '#4d7967', 'line-width': 0.9 } },
    ]);
    ready.addSource('province-label-points', { type: 'geojson', data: labelData });
    addLabels(ready, 'province-labels', 'province-label-points');
    setMap(ready);
  }}
    toolbar={!practice && <ControlButton pressed={labels} onClick={() => setLabels(!labels)}>省级名称</ControlButton>}
    sidePanel={practice ? <MapQuizCard prompt={`请点击地图上的${target.name}。`} answer={target.name} picked={quiz.picked} score={quiz.score}
      onNext={() => { setIndex(nextIndex(entries.length, index)); quiz.reset(); }} /> : info ? <>
        <h2 className="geo-tool-heading">{info.name}</h2>
        <dl className="geo-tool-facts">
          <dt>简称</dt><dd>{info.abbr}</dd><dt>行政中心</dt><dd>{info.capital}</dd><dt>大区</dt><dd>{info.region}</dd>
        </dl>
      </> : <p>点击任一省级行政区，查看简称、行政中心和所属大区。</p>} />;
}
