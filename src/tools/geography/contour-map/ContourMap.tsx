import { useMemo, useState } from 'react';
import type { MouseEvent } from 'react';
import { contours as d3contours } from 'd3-contour';
import { geoIdentity, geoPath } from 'd3-geo';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { ProfileChart } from '../shared/ProfileChart';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import { FEATURES, GH, GW, INTERVAL, LANDFORMS, PRESETS, RIVER, heightField, profileFor, tintFor } from './terrain';
import type { UV } from './terrain';
import { TerrainView } from './TerrainView';

const W = GW - 1;
const H = GH - 1;
const path = geoPath(geoIdentity().translate([-0.5, -0.5]));
const toMap = ([u, v]: UV) => [u * W, v * H] as const;
const views = ['二维', '三维', '分屏'] as const;
const blankProfile: ReturnType<typeof profileFor>['samples'] = [];
const colours = { correct: '#16714c', incorrect: '#a62444', active: '#875312', neutral: '#17546b' };

export function ContourMap() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [view, setView] = useState<(typeof views)[number]>('分屏');
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>(PRESETS[0]);
  const [exaggeration, setExaggeration] = useState(1.25);
  const [tint, setTint] = useState(true);
  const [interval, setIntervalValue] = useState(INTERVAL);
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>('peakA');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [transect, setTransect] = useState<UV[]>([]);
  const quiz = useQuiz();
  const field = useMemo(() => heightField(preset), [preset]);
  const bands = useMemo(() => {
    const levels = [];
    for (let level = Math.ceil(field.min / interval) * interval; level < field.max; level += interval) levels.push(level);
    return d3contours().size([GW, GH]).thresholds(levels)(field.values);
  }, [field, interval]);
  const guides = useMemo(() => bands.flatMap((band) => band.coordinates.flatMap((polygon) => polygon.map((ring) =>
    ring.map(([x, y]): UV => [Math.max(0, Math.min(1, (x - 0.5) / W)), Math.max(0, Math.min(1, (y - 0.5) / H))])))), [bands]);
  const profile = useMemo(() => transect.length === 2 ? profileFor(field, transect[0], transect[1]) : null, [field, transect]);
  const question = FEATURES[questionIndex];
  const active = mode === 'practice' ? question.id : hover ?? focus;
  const highlighted = FEATURES.find((item) => item.id === active);
  const grade = mode === 'practice' && quiz.picked !== null ? quiz.picked === question.type ? 'correct' : 'incorrect' : undefined;
  const visibleTint = mode === 'demo' ? tint : false;

  function clickMap(event: MouseEvent<SVGSVGElement>) {
    if (!drawing || mode === 'practice') return;
    const ctm = event.currentTarget.getScreenCTM();
    if (!ctm) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    if (x < 0 || x > W || y < 0 || y > H) return;
    const point: UV = [x / W, y / H];
    setTransect((previous) => previous.length === 1 && Math.hypot(point[0] - previous[0][0], point[1] - previous[0][1]) > 0.002
      ? [previous[0], point] : previous.length === 1 ? previous : [point]);
  }

  function toggleDrawing() {
    if (!drawing && view === '三维') setView('分屏');
    setDrawing(!drawing);
  }

  function changeMode(next: typeof mode) {
    if (next === mode) return;
    setMode(next);
    if (next === 'practice') {
      setDrawing(false);
      setTransect([]);
      setHover(null);
      if (view === '三维') setView('分屏');
      setQuestionIndex(0);
      quiz.restart();
    }
  }

  return (
    <GeoWorkbenchShell mode={mode} onModeChange={changeMode}
      toolbar={<div className="geo-tool-controls">
        {views.map((option) => <ControlButton key={option} pressed={view === option} disabled={option === '三维' && mode === 'practice'}
          onClick={() => { setView(option); if (option === '三维') setDrawing(false); }}>{option}</ControlButton>)}
        <select aria-label="地形预设" value={preset.id} onChange={(event) => setPreset(PRESETS.find(({ id }) => id === event.target.value) ?? PRESETS[0])}>
          {PRESETS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
        <ControlButton pressed={visibleTint} disabled={mode === 'practice'} onClick={() => setTint(!tint)}>分层设色</ControlButton>
        <ControlButton onClick={() => setIntervalValue(interval === 50 ? 100 : interval === 100 ? 200 : 50)}>等高距 {interval} 米</ControlButton>
        {mode === 'demo' && <ControlButton pressed={drawing} onClick={toggleDrawing}>剖面划线</ControlButton>}
      </div>}
      sidePanel={mode === 'practice' ? <QuizCard quiz={quiz}
        question={{ prompt: '等高线图上标记的位置属于哪种地形？', options: LANDFORMS, answer: question.type, explanation: question.how + '。' }}
        onNext={() => { setQuestionIndex((questionIndex + 1) % FEATURES.length); quiz.reset(); }} />
        : highlighted && !drawing ? <>
          <h2 className="geo-tool-heading">{highlighted.type}</h2><p>{highlighted.how}。</p>
          <div className="geo-tool-controls">{FEATURES.filter(({ id }) => id !== 'peakB').map((item) =>
            <ControlButton key={item.id} pressed={focus === item.id} onClick={() => setFocus(item.id)}>{item.type}</ControlButton>)}</div>
        </> : undefined}
      legend={<div className="geo-tool-legend">
        {mode === 'demo' && drawing ? transect.length === 1 ? '在二维图上选择终点 B' : '在二维图上先后点击 A、B' : '同一地形的等高线与三维模型'}
      </div>}
      bottomBar={mode === 'demo' ? <>
        {profile && <ProfileChart profile={profile} />}
        <div className="geo-tool-controls">
          <ControlRange label="垂直夸张" min={0.5} max={3} step={0.05} value={exaggeration}
            text={exaggeration.toFixed(2) + '×'} onChange={setExaggeration} />
          {transect.length > 0 && <ControlButton onClick={() => setTransect([])}>清除剖面线</ControlButton>}
        </div>
      </> : undefined}>
      <div className="geo-tool-views" data-split={view === '分屏'}>
        {view !== '三维' && <div className="geo-tool-scene geo-tool-planar">
          <svg viewBox={'-4 -4 ' + (W + 8) + ' ' + (H + 8)} className="geo-tool-map" aria-label="二维等高线图"
            onClick={clickMap} onPointerLeave={() => setHover(null)}>
            <rect width={W} height={H} rx="1" fill={visibleTint ? tintFor(field.min) : '#f5f4e8'} />
            {bands.map((band) => <path key={band.value} d={path(band) ?? ''} fill={visibleTint ? tintFor(band.value) : 'none'}
              stroke="#556453" strokeWidth=".31" />)}
            {mode === 'demo' && <polyline points={RIVER.map(toMap).map((point) => point.join(',')).join(' ')}
              stroke="#347da0" strokeWidth=".75" fill="none" pointerEvents="none" />}
            {mode === 'demo' && transect.length === 2 && <polyline points={transect.map(toMap).map((point) => point.join(',')).join(' ')}
              stroke="#774300" strokeWidth=".85" strokeDasharray="1.8 1" fill="none" pointerEvents="none" />}
            {FEATURES.filter(({ id }) => mode === 'demo' || id === question.id).map((item) => {
              const [x, y] = toMap([item.u, item.v]);
              const selected = active === item.id;
              return <g key={item.id} transform={'translate(' + x + ' ' + y + ')'} style={{ cursor: drawing ? 'crosshair' : 'pointer' }}
                onPointerEnter={() => { if (!drawing && mode === 'demo') setHover(item.id); }}
                onPointerLeave={() => setHover(null)}
                onClick={(event) => { if (!drawing && mode === 'demo') { event.stopPropagation(); setFocus(item.id); } }}>
                <circle r={selected ? 2.85 : 1.85} stroke="#fffaf0" strokeWidth=".7"
                  fill={selected ? grade ? colours[grade] : colours.active : colours.neutral} />
                {selected && (mode === 'demo' || grade) && <text x="3.6" y="-1.2" fill="#173743" fontSize="3.6"
                  stroke="#fffaf0" strokeWidth=".7" paintOrder="stroke">{item.type}</text>}
              </g>;
            })}
            {mode === 'demo' && transect.map((point, i) => {
              const [x, y] = toMap(point);
              return <g key={i} pointerEvents="none"><circle cx={x} cy={y} r="2.2" fill="#f8c75a" stroke="#774300" strokeWidth=".6" />
                <text x={x + 2.8} y={y - 1} fontSize="4" fill="#442e13" paintOrder="stroke" stroke="#fff" strokeWidth=".6">{i ? 'B' : 'A'}</text></g>;
            })}
          </svg>
        </div>}
        {view !== '二维' && <div className="geo-tool-scene"><TerrainView field={field} exaggeration={exaggeration}
          tint={visibleTint} active={active} practice={mode === 'practice'} grade={grade} contours={guides}
          transect={mode === 'demo' ? transect : []} samples={mode === 'demo' ? profile?.samples ?? blankProfile : blankProfile}
          onHover={(id) => { if (!drawing && mode === 'demo') setHover(id); }}
          onPick={(id) => { if (!drawing && mode === 'demo') setFocus(id); }} /></div>}
      </div>
    </GeoWorkbenchShell>
  );
}
