import { useRef, useState } from 'react';
import { GlobeCore, type GlobeHandle } from '../../../engines/three/GlobeCore';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { QuizCard } from '../shared/QuizCard';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { EARTH_TILT, solarDeclination } from '../shared/solar';
import { dayOfYear, solarTerms, teachingLongitude } from '../shared/solarCalendar';
import { useQuiz, type Question } from '../shared/useQuiz';
import { currents } from './currents';
import { createGlobeLayers, highColor, lowColor, windColors, type Launch } from './globeLayers';

const tabs = [
  ['wind', '气压带与风带'],
  ['coriolis', '地转偏向力'],
  ['ocean', '世界表层洋流'],
] as const;
const origins = [['北半球', 35], ['南半球', -40], ['赤道', 0]] as const;
const questions: Question[] = [
  { prompt: '北半球低纬信风主要来自哪个方向？', options: ['东北', '西南', '东南', '西北'], answer: '东北',
    explanation: '气流由副热带高压带吹向赤道，向运动方向的右侧偏转，形成东北信风。' },
  { prompt: '在南半球，水平运动的气团偏向运动方向的哪一侧？', options: ['左侧', '右侧', '始终向东', '没有偏向'], answer: '左侧',
    explanation: '南半球向左偏，北半球向右偏，赤道上水平运动的地转偏向为零。' },
  { prompt: '与二分日相比，北半球夏至附近气压带和风带通常向哪侧移动？', options: ['偏北', '偏南', '不变', '都移到赤道'], answer: '偏北',
    explanation: '随太阳直射点北移，理想化气压带和风带也向北移。' },
  { prompt: '秘鲁渔场与哪种过程密切相关？', options: ['沿岸冷水上升', '暖流向极地输送热量', '海水盐度恒定', '冬季海面结冰'], answer: '沿岸冷水上升',
    explanation: '上升流把富含营养盐的深层海水带到表面，有利于浮游生物和鱼群繁衍。' },
  { prompt: '北大西洋暖流对西欧沿岸冬季气温的主要影响是什么？', options: ['使其较温和', '使其更寒冷', '使昼长增加', '使太阳高度升高'], answer: '使其较温和',
    explanation: '暖流从较低纬度输送热量，影响沿岸气候。' },
];

function colorDot(color: number) {
  return <span aria-hidden="true" className="geo-tool-swatch" style={{ backgroundColor: `#${color.toString(16).padStart(6, '0')}` }} />;
}

export function AtmosphereOcean() {
  const globe = useRef<GlobeHandle>(null);
  const layers = useRef<ReturnType<typeof createGlobeLayers> | null>(null);
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('wind');
  const [month, setMonth] = useState(3);
  const [term, setTerm] = useState<(typeof solarTerms)[number] | null>(solarTerms[0]);
  const [showCells, setShowCells] = useState(false);
  const [origin, setOrigin] = useState(35);
  const [launch, setLaunch] = useState<Launch | null>(null);
  const [winter, setWinter] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [question, setQuestion] = useState(0);
  const quiz = useQuiz();
  const displacement = 7 * solarDeclination(term?.longitude ?? teachingLongitude(dayOfYear(month, 15))) / EARTH_TILT;
  const current = currents[currentIndex];

  function fire() {
    setLaunch({ lat: origin, lon: -25 });
    globe.current?.focusLatLon(origin + 12, -25);
  }

  function focusCurrent(index: number, coldSeason: boolean) {
    const path = currents[index].path;
    const [lat, lon] = path[Math.floor(path.length / 2)];
    globe.current?.focusLatLon(lat, index === currents.length - 1 && coldSeason ? 67 : lon);
  }

  return <GeoWorkbenchShell themeVariant="space" mode={mode} onModeChange={(next) => {
      if (next === mode) return;
      setMode(next);
      setLaunch(null);
      setQuestion(0);
      quiz.restart();
    }}
    toolbar={mode === 'demo' && <div className="geo-tool-controls" role="group" aria-label="环流主题">
      {tabs.map(([value, label]) => <ControlButton key={value} pressed={tab === value} onClick={() => {
        setTab(value);
        if (value === 'ocean') focusCurrent(currentIndex, winter);
        else if (value === 'coriolis' && launch) globe.current?.focusLatLon(launch.lat + 12, launch.lon);
        else globe.current?.focusLatLon(10, 10);
      }}>{label}</ControlButton>)}
    </div>}
    sidePanel={mode === 'practice' ? <QuizCard question={questions[question]} quiz={quiz} onNext={() => {
      setQuestion((question + 1) % questions.length);
      quiz.reset();
    }} /> : tab === 'wind' ? <>
      <h2 className="geo-tool-heading">气压带随季节移动</h2>
      <ControlRange label="月份" min={1} max={12} value={month} text={term ? `${month}月 · ${term.label}` : `${month}月`} onChange={(value) => {
        setMonth(value);
        setTerm(null);
      }} />
      <div className="geo-tool-controls">{solarTerms.map((entry) =>
        <ControlButton key={entry.label} pressed={term === entry} onClick={() => { setMonth(entry.month); setTerm(entry); }}>
          {entry.label}
        </ControlButton>)}</div>
      <dl className="geo-tool-facts"><dt>气压带位移</dt><dd>{Math.abs(displacement) < 0.05 ? '0.0°' :
        `向${displacement > 0 ? '北' : '南'} ${Math.abs(displacement).toFixed(1)}°`}</dd></dl>
      <ControlButton pressed={showCells} onClick={() => setShowCells(!showCells)}>三圈环流剖面</ControlButton>
      {showCells && <p>沿地球边缘观察近地面风和高空回流。由低纬到高纬依次为哈德莱环流、费雷尔环流、极地环流。</p>}
    </> : tab === 'coriolis' ? <>
      <h2 className="geo-tool-heading">向北发射气团</h2>
      <div className="geo-tool-controls">{origins.map(([label, lat]) =>
        <ControlButton key={lat} pressed={origin === lat} onClick={() => setOrigin(lat)}>{label}</ControlButton>)}</div>
      <p>虚线是无偏转的参考路线。橙线按发射纬度的科里奥利参数计算。</p>
      <ControlButton onClick={fire}>发射气团</ControlButton>
      {launch && <p role="status">{launch.lat > 0 ? '北半球 · 向右偏转' : launch.lat < 0 ?
        '南半球 · 向左偏转' : '赤道 · 局地无水平偏转，两条路线重合'}</p>}
    </> : <>
      <h2 className="geo-tool-heading">选择洋流</h2>
      <div className="geo-tool-current-list">
        {currents.map(({ name, temperature }, index) => <ControlButton key={name} pressed={currentIndex === index}
          onClick={() => { setCurrentIndex(index); focusCurrent(index, winter); }}>
          {colorDot(temperature === 'warm' ? 0xff805e : temperature === 'cold' ? 0x51d3ff : 0xf3da7e)}{name}
        </ControlButton>)}
      </div>
      <p>{current.description}</p>
      {current.temperature === 'seasonal' && <div className="geo-tool-controls">
        <ControlButton pressed={!winter} onClick={() => { setWinter(false); focusCurrent(currentIndex, false); }}>夏季顺时针</ControlButton>
        <ControlButton pressed={winter} onClick={() => { setWinter(true); focusCurrent(currentIndex, true); }}>冬季逆时针</ControlButton>
      </div>}
    </>}
    legend={mode === 'demo' && (tab === 'wind' ? <div className="geo-tool-key">
      <span>{colorDot(lowColor)}赤道低压带 · 副极地低压带</span>
      <span>{colorDot(highColor)}副热带高压带 · 极地高压带</span>
      <span>{colorDot(windColors[0])}东北／东南信风</span>
      <span>{colorDot(windColors[1])}盛行西风</span>
      <span>{colorDot(windColors[2])}极地东风</span>
    </div> : tab === 'ocean' ? <div className="geo-tool-key">
      <span>{colorDot(0xff805e)}暖流</span><span>{colorDot(0x51d3ff)}寒流</span><span>{colorDot(0xf3da7e)}季风洋流</span>
    </div> : undefined)}>
    <GlobeCore ref={globe} showGraticule
      onSceneReady={({ globeGroup }) => {
        const overlay = createGlobeLayers(globeGroup);
        layers.current = overlay;
        return () => { overlay.dispose(); layers.current = null; };
      }}
      onFrame={({ camera }, dt) => layers.current?.update(dt, camera, tab, displacement, showCells, launch, winter, currentIndex)}
    />
  </GeoWorkbenchShell>;
}
