import { useEffect, useState } from 'react';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { ErosionChart, RiverSection } from './Charts';
import { ErosionScene } from './ErosionScene';
import { bare, emptyReading, managed, newHydraulics, type Experiment, type Factors, type Reading } from './hydraulics';
import { LandformScene } from './LandformScene';
import { landformIds, landforms, phase, type Landform } from './landforms';
import { questions } from './questions';
import './fluvial-erosion.css';

const stageNames = ['早期', '中期', '成熟期'];
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 });
const rainLabels = ['小雨', '中雨', '大雨', '暴雨'];
const soilLabels = ['紧实岩石', '较紧实土', '较疏松土', '疏松黄土'];
const factors: { key: keyof Factors; label: string; min: number; max: number; text: (n: number) => string }[] = [
  { key: 'cover', label: '植被覆盖率', min: 0, max: 90, text: (n) => `${n}%` },
  { key: 'rain', label: '降雨强度', min: 0, max: 100, text: (n) => n === 0 ? '无雨' : `${rainLabels[Math.min(3, Math.floor(n / 25))]} ${n}/100` },
  { key: 'slope', label: '地面坡度', min: 8, max: 45, text: (n) => `${n}°` },
  { key: 'soil', label: '土质疏松度', min: 0, max: 100, text: (n) => `${soilLabels[Math.min(3, Math.floor(n / 25))]} ${n}/100` },
];

function matchesPreset(experiment: Experiment, preset: Experiment) {
  return experiment.managed === preset.managed && factors.every(({ key }) => experiment[key] === preset[key]);
}

export function FluvialErosion() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [tab, setTab] = useState<'landforms' | 'erosion'>('landforms');
  const [kind, setKind] = useState<Landform>('valley');
  const [progress, setProgress] = useState(0);
  const [evolving, setEvolving] = useState(false);
  const [experiment, setExperiment] = useState(bare);
  const [model] = useState(() => newHydraulics(bare));
  const [running, setRunning] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [history, setHistory] = useState<Reading[]>([emptyReading]);
  const [question, setQuestion] = useState(0);
  const quiz = useQuiz();
  const erosion = tab === 'erosion';
  const activeEvolution = evolving && progress < 100 && !erosion && mode === 'demo';
  const stage = phase(kind, progress / 100);
  const reading = history[history.length - 1];

  useEffect(() => {
    if (!activeEvolution) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const increment = Math.min(now - last, 160) / 180;
      last = now;
      setProgress((position) => Math.min(100, position + increment));
    }, 75);
    return () => window.clearInterval(timer);
  }, [activeEvolution]);

  function selectLandform(next: Landform) {
    if (next === kind) return;
    setKind(next);
    setProgress(0);
    setEvolving(false);
  }

  function reset(settings: Experiment) {
    model.reset(settings);
    setExperiment(settings);
    setHistory([emptyReading]);
    setGeneration((id) => id + 1);
  }

  function logReading(value: Reading) {
    setHistory((samples) => value.time <= samples[samples.length - 1].time ? samples : [...samples.slice(-79), value]);
  }

  return <GeoWorkbenchShell themeVariant="daylight" mode={mode} onModeChange={(next) => {
      if (next === mode) return;
      setMode(next);
      setRunning(false);
      setEvolving(false);
      setQuestion(0);
      quiz.restart();
    }}
    toolbar={mode === 'demo' && <div className="geo-tool-controls" role="group" aria-label="实验项目">
      <ControlButton pressed={!erosion} onClick={() => setTab('landforms')}>河流地貌演化</ControlButton>
      <ControlButton pressed={erosion} onClick={() => setTab('erosion')}>黄土高原水土流失</ControlButton>
    </div>}
    sidePanel={mode === 'practice'
      ? <QuizCard question={questions[question]} quiz={quiz} onNext={() => {
        quiz.reset();
        setQuestion((i) => (i + 1) % questions.length);
      }} />
      : erosion ? <div className="fluvial-panel">
        <h2 className="geo-tool-heading">坡面侵蚀实验</h2>
        <div className="fluvial-presets" role="group" aria-label="治理对照方案">
          <ControlButton pressed={matchesPreset(experiment, bare)} onClick={() => reset(bare)}>自然裸坡（暴雨）</ControlButton>
          <ControlButton pressed={matchesPreset(experiment, managed)} onClick={() => reset(managed)}>退耕还林 ＋ 梯田 ＋ 打坝淤地</ControlButton>
        </div>
        <div className="fluvial-factors">
          {factors.map(({ key, label, min, max, text }) => <ControlRange key={key} label={label}
            value={experiment[key]} min={min} max={max} text={text(experiment[key])}
            onChange={(value) => setExperiment((settings) => ({ ...settings, [key]: value }))} />)}
        </div>
        <ErosionChart history={history} />
        <p className="fluvial-note">按示意土层厚度和容重折算产沙量。径流系数为累计出流量与累计降雨量之比。</p>
      </div> : <div className="fluvial-panel">
        <h2 className="geo-tool-heading">选择河流地貌</h2>
        <div className="fluvial-landforms" role="group" aria-label="选择河流地貌">
          {landformIds.map((id) => <ControlButton key={id} pressed={id === kind} onClick={() => selectLandform(id)}>
            {landforms[id].name}
          </ControlButton>)}
        </div>
        <p>{landforms[kind].summary}</p>
        <RiverSection kind={kind} progress={progress / 100} />
        <p className="fluvial-note">{kind === 'meander' && stage === 2
          ? '剖面已切换至裁弯后的主河道。废弃河弯与主流分离。'
          : '剖面为典型河段示意。拖动时间轴，观察流速分布和河床形态的变化。'}</p>
      </div>}
    bottomBar={mode === 'demo' && (erosion
      ? <div className="fluvial-bottom">
        <div className="geo-tool-controls">
          <ControlButton onClick={() => setRunning(!running)}>{running ? '暂停模拟' : '开始模拟'}</ControlButton>
          <ControlButton onClick={() => { setRunning(false); reset(experiment); }}>重置模拟</ControlButton>
        </div>
        <dl className="fluvial-readings" aria-label="模拟实况">
          <div><dt>模拟时间</dt><dd>{reading.time.toFixed(1)} s</dd></div>
          <div><dt>累计产沙量</dt><dd>{number.format(reading.yield)} 吨/km²</dd></div>
          <div><dt>地表径流系数</dt><dd>{(reading.runoff * 100).toFixed(1)}%</dd></div>
          <div><dt>{experiment.managed ? '坝前淤积' : '流域出口输沙'}</dt>
            <dd>{number.format(experiment.managed ? reading.trapped : reading.outlet)} 吨/km²</dd></div>
        </dl>
      </div>
      : <div className="fluvial-bottom fluvial-timeline">
        <ControlButton onClick={() => {
          if (progress === 100) setProgress(0);
          setEvolving(!activeEvolution);
        }}>{activeEvolution ? '暂停演化' : progress === 100 ? '重播演化' : '播放演化'}</ControlButton>
        <div className="fluvial-track">
          <ControlRange label="演化进程" min={0} max={100} value={Math.round(progress)}
            text={`${stageNames[stage]} · ${Math.round(progress)}%`}
            onChange={(value) => { setEvolving(false); setProgress(value); }} />
          <ol className="fluvial-stages">
            {stageNames.map((name, i) => <li aria-current={i === stage ? 'step' : undefined} key={name}>{name}</li>)}
          </ol>
        </div>
        <div className="fluvial-caption">
          <strong>{landforms[kind].stages[stage]}</strong>
          <span><i />漂移的金色颗粒代表搬运中的泥沙</span>
        </div>
      </div>)}>
    {erosion
      ? <ErosionScene model={model} experiment={experiment} generation={generation}
        running={running && mode === 'demo'} onReading={logReading} />
      : <LandformScene key={kind} kind={kind} progress={Math.round(progress) / 100} />}
  </GeoWorkbenchShell>;
}
