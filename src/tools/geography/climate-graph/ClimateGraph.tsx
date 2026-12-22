import { useEffect, useRef, useState } from 'react';
import { geoDistance } from 'd3-geo';
import { Group } from 'three';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { GlobeCore } from '../../../engines/three/GlobeCore';
import type { GlobeHandle } from '../../../engines/three/GlobeCore';
import { disposeOverlay, globePin, placePin } from '../shared/globeOverlays';
import { nextIndex } from '../shared/mapLayers';
import type { Mode } from '../shared/mapLayers';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import { CLIMATES, read } from './data';
import type { ClimateType } from './data';

const W = 580, H = 330, margin = { left: 47, right: 50, top: 26, bottom: 35 };
const PW = W - margin.left - margin.right, PH = H - margin.top - margin.bottom;
const TICKS = [-20, -10, 0, 10, 20, 30, 40];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const NEUTRAL_VIEW = { lat: 17, lon: 20 };

function makeQuestion(previous: number) {
  const index = nextIndex(CLIMATES.length, previous);
  const answer = CLIMATES[index];
  const comparison = CLIMATES.filter((climate) => climate !== answer);
  const shuffled = comparison.map((climate) => ({ climate, order: Math.random() })).sort((a, b) => a.order - b.order);
  const near = shuffled.filter(({ climate }) => climate.zone === answer.zone).slice(0, 2);
  const choices = [...near, ...shuffled.filter((item) => !near.includes(item))].slice(0, 3).map(({ climate }) => climate.name);
  choices.splice(Math.floor(Math.random() * 4), 0, answer.name);
  return { index, prompt: '根据气温曲线和降水柱状图，选择气候类型。', options: choices,
    answer: answer.name, explanation: answer.hint };
}

function ClimateChart({ climate, reveal }: { climate: ClimateType; reveal: boolean }) {
  const [month, setMonth] = useState<number | null>(null);
  const max = Math.max(...climate.precip);
  const step = max <= 100 ? 20 : max <= 300 ? 50 : 100;
  const ceiling = Math.max(step, Math.ceil(max / step) * step);
  const xAt = (i: number) => margin.left + (i + 0.5) / 12 * PW;
  const tY = (t: number) => margin.top + (40 - t) / 60 * PH;
  const pY = (p: number) => margin.top + PH - p / ceiling * PH;
  const curve = climate.temps.map((t, i) => `${xAt(i)},${tY(t)}`).join(' ');

  return <div className="geo-climate-chart">
    <h2 className="geo-tool-heading">{reveal ? `${climate.example} · ${climate.name}` : '待判读的气候图'}</h2>
    <div className="geo-tool-key">
      <span><i className="geo-tool-swatch geo-climate-temp" />气温曲线</span>
      <span><i className="geo-tool-swatch geo-climate-rain" />降水柱</span>
    </div>
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="各月气温与降水量">
      {TICKS.map((t, i) => <g key={t}>
        <line x1={margin.left} x2={W - margin.right} y1={tY(t)} y2={tY(t)} className="geo-climate-grid" />
        <text x={margin.left - 8} y={tY(t) + 4} textAnchor="end">{t}</text>
        <text x={W - margin.right + 8} y={tY(t) + 4}>{Math.round(ceiling * i / 6)}</text>
      </g>)}
      <text x={margin.left - 8} y={14} textAnchor="end">°C</text>
      <text x={W - margin.right + 8} y={14}>mm</text>
      {climate.precip.map((value, i) => <rect key={i} x={xAt(i) - 11} y={pY(value)} width="22"
        height={margin.top + PH - pY(value)} className="geo-climate-rain" />)}
      <polyline points={curve} className="geo-climate-curve" fill="none" strokeWidth="2.7" />
      {climate.temps.map((value, i) => <circle key={i} cx={xAt(i)} cy={tY(value)} r={month === i ? 5 : 2.6} className="geo-climate-temp" />)}
      {MONTHS.map((m, i) => <g key={m}>
        <text x={xAt(i)} y={H - 12} textAnchor="middle">{m}月</text>
        <rect x={xAt(i) - PW / 24} y={margin.top} width={PW / 12} height={PH + 18} tabIndex={0}
          role="button" aria-label={`${m}月，${climate.temps[i]} °C，${climate.precip[i]} mm`}
          className="geo-climate-month" data-active={month === i}
          onFocus={() => setMonth(i)} onBlur={() => setMonth(null)} onPointerEnter={() => setMonth(i)}
          onPointerLeave={() => setMonth(null)} onClick={() => setMonth(i)}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setMonth(i); } }} />
      </g>)}
    </svg>
    <output className="geo-climate-month-value">{month === null ? '选中月份查看气温与降水量。'
      : `${month + 1}月 · ${climate.temps[month]} °C · ${climate.precip[month]} mm`}</output>
    <p className="geo-map-note">月值为教学代表值。</p>
  </div>;
}

export function ClimateGraph() {
  const [mode, setMode] = useState<Mode>('demo');
  const [selected, select] = useState(0);
  const [question, setQuestion] = useState(() => makeQuestion(Math.floor(Math.random() * CLIMATES.length)));
  const globe = useRef<GlobeHandle>(null);
  const pins = useRef<Group[]>([]);
  const quiz = useQuiz();
  const practice = mode === 'practice';
  const reveal = !practice || quiz.picked !== null;
  const shown = practice ? question.index : selected;
  const climate = CLIMATES[shown];
  const diagnostics = read(climate);

  useEffect(() => {
    const location = reveal ? climate : NEUTRAL_VIEW;
    globe.current?.focusLatLon(location.lat, location.lon);
  }, [climate, reveal, mode]);

  return <GeoWorkbenchShell mode={mode} themeVariant="space" onModeChange={(value) => {
    if (value !== mode) { setMode(value); quiz.reset(); }
  }} toolbar={!practice && <div className="geo-tool-controls">
    <label>气候类型 <select aria-label="选择气候类型" value={selected}
      onChange={(event) => select(Number(event.currentTarget.value))}>
      {CLIMATES.map(({ id, name }, i) => <option key={id} value={i}>{name}</option>)}
    </select></label>
  </div>}>
    <div className="geo-tool-views geo-climate-workspace" data-split="true">
      <section className="geo-tool-scene geo-climate-analysis" aria-label="气候图与判读">
        <ClimateChart key={`${mode}-${climate.id}`} climate={climate} reveal={reveal} />
        {practice && <QuizCard question={question} quiz={quiz} onNext={() => {
          setQuestion(makeQuestion(question.index)); quiz.reset();
        }} />}
        {reveal && <section className="geo-climate-diagnostics" aria-label="以温定带、以水定型">
          <div><strong>以温定带</strong><p>{diagnostics.zoneBy}</p>
            <p>最冷月 {diagnostics.tColdMon} 月（{diagnostics.tCold} °C），最热月 {diagnostics.tHotMon} 月（{diagnostics.tHot} °C）</p></div>
          <div><strong>以水定型</strong><p>{diagnostics.rainType}，全年 {diagnostics.annual} mm</p><p>{climate.hint}</p></div>
        </section>}
      </section>
      <section className="geo-tool-scene" aria-label="代表城市地球仪">
        <GlobeCore ref={globe} showGraticule
          onSceneReady={({ globeGroup }) => {
            const overlay = new Group();
            pins.current = CLIMATES.map((item) => {
              const pin = globePin(0xc1f4ff, 0.024);
              placePin(pin, item);
              pin.visible = false;
              overlay.add(pin);
              return pin;
            });
            globeGroup.add(overlay);
            const location = reveal ? climate : NEUTRAL_VIEW;
            globe.current?.focusLatLon(location.lat, location.lon);
            return () => { pins.current = []; disposeOverlay(overlay); };
          }}
          onFrame={() => {
            pins.current.forEach((pin, index) => {
              pin.visible = reveal && (!practice || index === shown);
              pin.scale.setScalar(index === shown ? 1.65 : 1);
            });
          }}
          onGlobeClick={(lat, lon) => {
            if (practice) return;
            let nearest = -1, minimum = 0.085;
            CLIMATES.forEach((item, i) => {
              const distance = geoDistance([lon, lat], [item.lon, item.lat]);
              if (distance < minimum) { minimum = distance; nearest = i; }
            });
            if (nearest !== -1) {
              select(nearest);
              globe.current?.focusLatLon(CLIMATES[nearest].lat, CLIMATES[nearest].lon);
            }
          }} />
        <p className="geo-climate-globe-label">{reveal ? `代表地点：${climate.example}` : '作答后显示代表地点'}</p>
      </section>
    </div>
  </GeoWorkbenchShell>;
}
