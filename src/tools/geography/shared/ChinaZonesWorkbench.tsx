import { useEffect, useEffectEvent, useState } from 'react';
import type { MultiLineString, Point } from 'geojson';
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { clipLine, clippedZones, provinceBorders } from './chinaMap';
import type { TeachingZone } from './chinaMap';
import { MapWorkbench } from './MapWorkbench';
import { addLabels, addLayers, collection, featureAt, nextIndex, shape, visible } from './mapLayers';
import type { MapPosition, Mode } from './mapLayers';
import { QuizCard } from './QuizCard';
import { useQuiz } from './useQuiz';
import type { Question } from './useQuiz';
import { ControlButton } from './WorkbenchControls';

interface Boundary {
  id: string; name: string; dash: boolean; labelAt: MapPosition; pts: MapPosition[];
}
interface Exercise { id: string; question: Question; boundary?: boolean }

export function ChinaZonesWorkbench({ zones, boundaries, facts, boundaryFacts, exercises }: {
  zones: TeachingZone[];
  boundaries: Boundary[];
  facts: Record<string, string[]>;
  boundaryFacts: Record<string, string>;
  exercises: Exercise[];
}) {
  const [mode, setMode] = useState<Mode>('demo');
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [selected, select] = useState('');
  const [index, setIndex] = useState(() => Math.floor(Math.random() * exercises.length));
  const quiz = useQuiz();
  const practice = mode === 'practice';
  const exercise = exercises[index];
  const zone = zones.find(({ id }) => id === selected);
  const boundary = boundaries.find(({ id }) => id === selected);

  const onClick = useEffectEvent((event: MapMouseEvent) => {
    if (practice) return;
    const { x, y } = event.point;
    const hitLine = featureAt(event.target, [[x - 5, y - 5], [x + 5, y + 5]], ['zone-boundary-labels', 'zone-lines', 'zone-dashes']);
    const hitZone = featureAt(event.target, event.point, ['zone-fill']);
    select(hitLine?.properties.id ?? hitZone?.properties.id ?? '');
  });

  useEffect(() => {
    if (!map) return;
    const click = (event: MapMouseEvent) => onClick(event);
    map.on('click', click);
    return () => { map.off('click', click); };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    const graded = quiz.picked !== null;
    const focus = practice ? exercise.id : selected;
    const boundaryQuestion = practice && exercise.boundary;
    map.setPaintProperty('zone-fill', 'fill-color', practice && !graded
      ? ['case', ['==', ['get', 'id'], boundaryQuestion ? '' : focus], '#587d91', '#eee9d7']
      : ['get', 'color']);
    map.setPaintProperty('zone-fill', 'fill-opacity', ['case', ['==', ['get', 'id'], focus], 0.94, 0.72]);
    map.setFilter('zone-focus', ['==', ['get', 'id'], boundaryQuestion ? '' : focus]);
    for (const [layer, dash] of [['zone-lines', 0], ['zone-dashes', 1]] as const) {
      map.setFilter(layer, ['all', ['==', ['get', 'dash'], dash],
        practice && !graded ? ['==', ['get', 'id'], boundaryQuestion ? focus : ''] : true]);
      map.setPaintProperty(layer, 'line-width', ['case', ['==', ['get', 'id'], focus], 4, 2]);
    }
    visible(map, 'zone-labels', !practice || graded);
    visible(map, 'zone-boundary-labels', !practice || graded);
  }, [map, practice, quiz.picked, exercise, selected]);

  return <MapWorkbench mode={mode} onModeChange={(value) => {
    if (value === mode) return;
    setMode(value); select(''); quiz.reset();
    if (value === 'practice') map?.flyTo({ center: [104.5, 35.5], zoom: 3.3 });
  }}
    onMapReady={(ready) => {
      const plateau = zones.at(-1)?.ring;
      addLayers(ready, 'teaching-zones', clippedZones(zones), [
        { id: 'zone-fill', type: 'fill', source: 'teaching-zones', paint: { 'fill-color': ['get', 'color'] } },
        { id: 'zone-focus', type: 'line', source: 'teaching-zones', filter: ['==', ['get', 'id'], ''],
          paint: { 'line-color': '#244960', 'line-width': 2.5 } },
      ], 'china-boundaries');
      addLayers(ready, 'zone-provinces', provinceBorders, [
        { id: 'zone-province-lines', source: 'zone-provinces', type: 'line', paint: { 'line-color': '#385566', 'line-opacity': 0.42 } },
      ]);
      const lineData = collection(boundaries.map(({ id, name, pts, dash }) =>
        shape<MultiLineString>('MultiLineString', clipLine(pts, id === 'plateau' ? undefined : plateau), { id, name, dash: Number(dash) })));
      addLayers(ready, 'teaching-boundaries', lineData, [
        { id: 'zone-lines', type: 'line', source: 'teaching-boundaries', paint: { 'line-color': '#192e44' } },
        { id: 'zone-dashes', type: 'line', source: 'teaching-boundaries', paint: { 'line-color': '#192e44', 'line-dasharray': [3, 2] } },
      ]);
      for (const [id, items] of [['zone-labels', zones], ['zone-boundary-labels', boundaries]] as const) {
        ready.addSource(id, { type: 'geojson', data: collection(items.map((entry) =>
          shape<Point>('Point', entry.labelAt, { id: entry.id, name: entry.name }))) });
        addLabels(ready, id, id, id === 'zone-labels' ? 14 : 12);
      }
      setMap(ready);
    }} legend={(!practice || quiz.picked !== null) && <div className="geo-tool-controls" aria-label="分区图例">
      {zones.map(({ id, name, color }) => practice
        ? <span key={id}><i className="geo-tool-swatch" style={{ background: color }} />{name}</span>
        : <ControlButton key={id} pressed={selected === id} onClick={() => select(id)}>
          <i className="geo-tool-swatch" style={{ background: color }} />{name}
        </ControlButton>)}
    </div>}
    sidePanel={practice ? <QuizCard question={exercise.question} quiz={quiz}
      onNext={() => { setIndex(nextIndex(exercises.length, index)); quiz.reset(); }} /> : <>
        <h2 className="geo-tool-heading">{zone?.name ?? boundary?.name ?? '分区与界线'}</h2>
        {zone ? facts[zone.id].map((fact) => <p key={fact}>{fact}</p>)
          : boundary ? <p>{boundaryFacts[boundary.id]}</p> : <p>点击色块或分界线，比较区域特征。</p>}
        <div className="geo-tool-controls">{boundaries.map(({ id, name }) =>
          <ControlButton key={id} pressed={id === selected} onClick={() => select(id)}>{name}</ControlButton>)}</div>
      </>} />;
}
