import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import type { Question } from '../shared/useQuiz';
import { PLATES, RENDER_ORDER, SEISMIC_ZONES, byId, plateAt } from './plates';
import { SCENARIOS, byScenario, stepIndexAt } from './motion';
import type { ScenarioId } from './motion';
import { PlateScene3D } from './PlateScene3D';
import { Globe3D } from './Globe3D';
import type { GlobeHandle } from '../../../engines/three/GlobeCore';
import { boundaryKinds, landmarks, plateAnchors } from './pb2002';

const W = 1000;
const H = 500;
const projection = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' });
const grid = geoPath(projection)(geoGraticule10()) ?? '';
const views = [['motion', '板块运动'], ['map', '板块分布'], ['globe', '3D 地球']] as const;
type View = (typeof views)[number][0];
const xy = (point: [number, number]) => projection(point) ?? [0, 0];
const plateShapes = RENDER_ORDER.map((id) => {
  const plate = byId(id);
  return { plate, label: xy(plate.labelAt), rings: plate.polygons.map((ring) => ring.map(xy).map((point) => point.join(',')).join(' ')) };
});
const belts = SEISMIC_ZONES.map((line) => line.map(xy).map((p) => p.join(',')).join(' '));
const boundaries = ['消亡边界（汇聚）', '生长边界（张裂）'] as const;
const cases = [
  { name: '喜马拉雅山脉', point: [87, 28], kind: 0, why: '印度板块与欧亚板块碰撞，挤压抬升形成高山。' },
  { name: '东非大裂谷', point: [36, -3], kind: 1, why: '大陆地壳受到拉伸，断裂下陷形成裂谷。' },
  { name: '马里亚纳海沟', point: [144, 17], kind: 0, why: '太平洋板块向菲律宾海板块一侧俯冲，形成深海沟。' },
  { name: '安第斯山脉', point: [-70, -25], kind: 0, why: '纳斯卡板块在南美板块下俯冲，造成陆缘隆起与火山活动。' },
  { name: '红海', point: [38, 20], kind: 1, why: '非洲与阿拉伯板块分离，伸展形成狭长海盆。' },
  { name: '大西洋中脊', point: [-30, 32], kind: 1, why: '两侧板块分离，岩浆上涌冷却形成新洋壳。' },
] as const;

function plateQuestion(index: number): Question {
  const example = cases[index % cases.length];
  if (index < cases.length) {
    return { prompt: example.name + '属于哪一类板块边界？', options: boundaries,
      answer: boundaries[example.kind], explanation: example.why };
  }
  return { prompt: '地图上的金色标记对应哪一处地貌？', answer: example.name,
    options: [example.name, ...[1, 2, 3].map((offset) => cases[(index + offset) % cases.length].name)].sort(),
    explanation: example.why };
}

export function PlateTectonics() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [view, setView] = useState<View>('motion');
  const [round, setRound] = useState(0);
  const [sceneId, setSceneId] = useState<ScenarioId>('cc-conv');
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [seaLevel, setSeaLevel] = useState(0.05);
  const [slice, setSlice] = useState(0);
  const [cutaway, setCutaway] = useState(true);
  const [water, setWater] = useState(true);
  const [activity, setActivity] = useState(true);
  const [stress, setStress] = useState(true);
  const [showPlates, setShowPlates] = useState(true);
  const [focus, setFocus] = useState<string | null>(null);
  const [landmark, setLandmark] = useState<(typeof landmarks)[number] | null>(null);
  const [showBelts, setShowBelts] = useState(true);
  const progressRef = useRef(0);
  const globe = useRef<GlobeHandle>(null);
  const quiz = useQuiz();
  const scene = byScenario(sceneId);
  const step = stepIndexAt(scene, progress);
  const plate = focus ? byId(focus) : null;
  const example = cases[round % cases.length];
  const [exampleX, exampleY] = xy(mode === 'practice' ? [...example.point] : scene.examplePos);

  useEffect(() => {
    if (!playing) return;
    const started = performance.now() - progressRef.current * 6000;
    let frame = 0;
    function tick(now: number) {
      const value = Math.min(1, (now - started) / 6000);
      progressRef.current = value;
      setProgress(value);
      if (value === 1) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  function seek(value: number) {
    progressRef.current = value;
    setProgress(value);
  }

  function selectScenario(id: ScenarioId) {
    if (sceneId === id) return;
    setSceneId(id);
    setPlaying(false);
    seek(0);
  }

  function pickPlate(id: string) {
    setLandmark(null);
    setFocus((current) => current === id ? null : id);
    const point = plateAnchors[id];
    if (point && view === 'globe') globe.current?.focusLatLon(point.lat, point.lon);
  }

  function pickLandmark(point: (typeof landmarks)[number]) {
    setLandmark(point);
    setFocus(null);
    globe.current?.focusLatLon(point.lat, point.lon);
  }

  function clickMap(event: MouseEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const location = projection.invert?.([x, y]);
    if (location) pickPlate(plateAt(...location));
  }

  return (
    <GeoWorkbenchShell themeVariant={view === 'globe' ? 'space' : undefined} mode={mode}
      onModeChange={(next) => {
        if (next === mode) return;
        setMode(next);
        if (next === 'practice') { setPlaying(false); setView('map'); }
        else quiz.reset();
      }}
      toolbar={<div className="geo-tool-controls">
        {mode === 'demo' && views.map(([id, label]) => <ControlButton key={id} pressed={view === id}
          onClick={() => { setView(id); if (id !== 'motion') setPlaying(false); }}>{label}</ControlButton>)}
        {view === 'motion' && SCENARIOS.map(({ id, short }) => <ControlButton key={id}
          pressed={sceneId === id} onClick={() => selectScenario(id)}>{short}</ControlButton>)}
        {view !== 'map' && <ControlButton pressed={autoRotate} onClick={() => setAutoRotate(!autoRotate)}>自动旋转</ControlButton>}
        {view === 'globe' && <ControlButton pressed={showPlates} onClick={() => setShowPlates(!showPlates)}>板块色层</ControlButton>}
        {view !== 'motion' && <ControlButton pressed={showBelts} onClick={() => setShowBelts(!showBelts)}>火山地震带</ControlButton>}
      </div>}
      sidePanel={mode === 'practice' ? <QuizCard question={plateQuestion(round)} quiz={quiz}
        onNext={() => { setRound(round + 1); quiz.reset(); }} /> : view === 'motion' ? <>
        <h2 className="geo-tool-heading">{scene.name}</h2>
        <ol className="geo-tool-stage-list pt-stage-list">{scene.steps.map((item, i) =>
          <li key={item.at} aria-current={i === step ? 'step' : undefined}>{item.text}</li>)}</ol>
        <dl className="geo-tool-facts"><dt>形成</dt><dd>{scene.landform}</dd><dt>实例</dt><dd>{scene.example}</dd></dl>
        <p className="pt-principle">{scene.principle}</p>
        <div className="geo-tool-controls" role="group" aria-label="剖面图层">
          <ControlButton pressed={cutaway} onClick={() => setCutaway(!cutaway)}>地层剖面透视</ControlButton>
          <ControlButton pressed={water} onClick={() => setWater(!water)}>海洋水体</ControlButton>
          <ControlButton pressed={activity} onClick={() => setActivity(!activity)}>震源与岩浆</ControlButton>
          <ControlButton pressed={stress} onClick={() => setStress(!stress)}>应力矢量</ControlButton>
        </div>
        {cutaway && <div className="pt-section-key geo-tool-key" aria-label="地质剖面图例">
          <span><i className="geo-tool-swatch" style={{ background: '#b68e61' }} />岩石圈</span>
          <span><i className="geo-tool-swatch" style={{ background: '#e17430' }} />软流层热流</span>
          {sceneId === 'co-conv' && <span><i className="geo-tool-swatch" style={{ background: '#7c9da1' }} />俯冲板片</span>}
          {activity && <span><i className="geo-tool-swatch" style={{ background: '#ef6256' }} />浅源</span>}
          {activity && sceneId === 'co-conv' && <><span><i className="geo-tool-swatch" style={{ background: '#eca64b' }} />中源</span>
            <span><i className="geo-tool-swatch" style={{ background: '#8d8edf' }} />深源</span></>}
        </div>}
      </> : <>
        <h2 className="geo-tool-heading">板块分布</h2>
        <div className="geo-tool-controls">{PLATES.map(({ id, name }) =>
          <ControlButton key={id} pressed={focus === id} onClick={() => pickPlate(id)}>{name}</ControlButton>)}</div>
        {plate && <dl className="geo-tool-facts"><dt>运动</dt><dd>{plate.facts.move}</dd>
          <dt>边界</dt><dd>{plate.facts.boundary}</dd><dt>说明</dt><dd>{plate.facts.note}</dd></dl>}
        {view === 'globe' && <>
          <h3>典型边界</h3>
          <div className="geo-tool-controls">{landmarks.map((point) =>
            <ControlButton key={point.name} pressed={landmark === point} onClick={() => pickLandmark(point)}>{point.name}</ControlButton>)}</div>
          {landmark && <p role="status">{boundaryKinds[landmark.kind].label} · {landmark.note}</p>}
          <small>PB2002 · Peter Bird（2003）与 Nordpil。箭头示意局部相对运动。</small>
        </>}
      </>}
      legend={view === 'globe' ? <div className="geo-tool-controls" aria-label="板块边界图例">
        {Object.values(boundaryKinds).map(({ color, label }) =>
          <span key={label}><i className="geo-tool-swatch" style={{ background: color }} />{label}</span>)}
      </div> : view === 'map' ? <span className="geo-tool-legend">红线标示主要俯冲带</span> : undefined}
      bottomBar={view === 'motion' ? <div className="geo-tool-controls">
        <ControlButton pressed={playing} onClick={() => {
          if (!playing && progress >= 1) seek(0);
          setPlaying(!playing);
        }}>{playing ? '暂停' : '播放'}</ControlButton>
        <ControlButton onClick={() => {
          if (playing) {
            setPlaying(false);
            seek(0);
          } else { seek(0); setPlaying(true); }
        }}>{playing ? '回到起点' : '重播'}</ControlButton>
        <ControlRange label="演示进度" min={0} max={1} step={0.001} value={progress} text={Math.round(progress * 100) + '%'}
          onChange={(value) => { setPlaying(false); seek(value); }} />
        <ControlRange label="剖面位置" min={0} max={1} step={0.01} value={slice} text={Math.round(slice * 100) + '%'}
          onChange={(value) => { setSlice(value); setCutaway(true); }} />
        <ControlRange label="海平面" min={-1.5} max={2.5} step={0.05} value={seaLevel} text={seaLevel.toFixed(2)}
          onChange={(value) => { setSeaLevel(value); setWater(true); }} />
        <ControlButton onClick={() => { setSeaLevel(0.05); setWater(true); }}>海平面归位</ControlButton>
      </div> : undefined}>
      <div className="geo-tool-views geo-tool-plate">
        {view === 'motion' && <div className="geo-tool-scene"><PlateScene3D id={sceneId} progress={progress}
          autoRotate={autoRotate} seaLevel={seaLevel} slice={slice} cutaway={cutaway} water={water}
          activity={activity} stress={stress} /></div>}
        {view === 'globe' && <div className="geo-tool-scene"><Globe3D globeRef={globe} showBelts={showBelts} showPlates={showPlates}
          highlight={focus} autoRotate={autoRotate} onPick={pickPlate} onLandmark={pickLandmark} /></div>}
        {view === 'map' && <div className="geo-tool-scene geo-tool-planar">
          <svg viewBox={'0 0 ' + W + ' ' + H} aria-label="板块分布图" className="geo-tool-map" onClick={clickMap}>
            <path d={grid} fill="none" stroke="#89a5ad" strokeWidth=".65" />
            {plateShapes.map(({ plate, rings, label }) => <g key={plate.id}>
              {rings.map((points, i) => <polygon key={i} points={points} fill={plate.color} fillOpacity={focus === plate.id ? 0.72 : 0.35}
                stroke={focus === plate.id ? '#164f68' : '#587486'} strokeWidth={focus === plate.id ? 2 : 0.7} />)}
              <text x={label[0]} y={label[1]} fill="#132f45" fontSize="13" textAnchor="middle"
                stroke="#f4fbff" strokeWidth="2.5" paintOrder="stroke" pointerEvents="none">{plate.name}</text>
            </g>)}
            {showBelts && belts.map((line, i) => <polyline key={i} points={line} fill="none" stroke="#a51b3a"
              strokeWidth="2.2" strokeDasharray="4 3" pointerEvents="none" />)}
            <circle cx={exampleX} cy={exampleY} r="7" fill="#ffc761" stroke="#5e3c09" strokeWidth="2" pointerEvents="none" />
            {(mode === 'demo' || quiz.picked !== null) && <text x={exampleX + 11} y={exampleY + 4}
              fill="#472a06" stroke="#fff6db" strokeWidth="2.5" paintOrder="stroke" fontSize="13" pointerEvents="none">
              {mode === 'practice' ? example.name : scene.example.split('、')[0]}
            </text>}
          </svg>
        </div>}
      </div>
    </GeoWorkbenchShell>
  );
}
