import { useEffect, useRef, useState } from 'react';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import {
  FLOW_STATS, FRONT_FACTS, QUIZ_QUESTIONS, VORTEX_FACTS, WATER_LINKS,
  type FrontKind, type Hemisphere, type VortexKind, type WaterLinkId,
} from './data';
import { FrontScene } from './FrontScene';
import { VortexScene } from './VortexScene';
import { WaterCycleScene } from './WaterCycleScene';
import './weather-hydrology.css';

const tabs = [
  ['front', '冷锋与暖锋'],
  ['vortex', '气旋、反气旋与台风'],
  ['water', '海陆间水循环'],
] as const;
type Tab = (typeof tabs)[number][0];

const vortexKinds: { id: VortexKind; label: string }[] = [
  { id: 'cyclone', label: '气旋(低压)' },
  { id: 'anticyclone', label: '反气旋(高压)' },
  { id: 'typhoon', label: '台风眼' },
];
const phaseLabels = ['过境前', '过境时', '过境后'] as const;
const allLinksOn: Record<WaterLinkId, boolean> = {
  evaporation: true, transport: true, precipitation: true,
  runoff: true, infiltration: true, groundwater: true,
};

export function WeatherHydrology() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [tab, setTab] = useState<Tab>('front');
  const [frontKind, setFrontKind] = useState<FrontKind>('cold');
  const [stage, setStage] = useState(1);
  const [frontPlaying, setFrontPlaying] = useState(false);
  const stageRef = useRef(1);
  const [vortexKind, setVortexKind] = useState<VortexKind>('cyclone');
  const [hemisphere, setHemisphere] = useState<Hemisphere>('north');
  const [links, setLinks] = useState<Record<WaterLinkId, boolean>>(allLinksOn);
  const [focusLink, setFocusLink] = useState<WaterLinkId | null>(null);
  const [urban, setUrban] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const quiz = useQuiz();

  useEffect(() => {
    if (!frontPlaying) return;
    const timer = window.setInterval(() => {
      stageRef.current = Math.min(2, stageRef.current + 0.035);
      setStage(stageRef.current);
      if (stageRef.current >= 2) {
        window.clearInterval(timer);
        setFrontPlaying(false);
      }
    }, 70);
    return () => window.clearInterval(timer);
  }, [frontPlaying]);

  const phaseIndex = stage < 0.68 ? 0 : stage <= 1.32 ? 1 : 2;
  const phaseLabel = phaseLabels[phaseIndex];
  const fact = FRONT_FACTS[frontKind][phaseIndex];
  const vortexFact = VORTEX_FACTS[vortexKind];
  const focusedLink = focusLink ? WATER_LINKS.find((link) => link.id === focusLink) : undefined;
  const flowStats = urban ? FLOW_STATS.urban : FLOW_STATS.natural;

  function changeMode(next: 'demo' | 'practice') {
    if (next === mode) return;
    setMode(next);
    setFrontPlaying(false);
    quiz.reset();
  }

  function selectTab(next: Tab) {
    setTab(next);
    setFrontPlaying(false);
  }

  function togglePlay() {
    if (!frontPlaying && stageRef.current >= 1.99) {
      stageRef.current = 0;
      setStage(0);
    }
    setFrontPlaying((value) => !value);
  }

  function jumpStage(value: number) {
    stageRef.current = value;
    setStage(value);
    setFrontPlaying(false);
  }

  function clickLink(id: WaterLinkId) {
    if (!links[id]) {
      setLinks((current) => ({ ...current, [id]: true }));
      setFocusLink(id);
      return;
    }
    if (focusLink !== id) {
      setFocusLink(id);
      return;
    }
    setLinks((current) => ({ ...current, [id]: false }));
    setFocusLink(null);
  }

  const rotationText = vortexKind === 'anticyclone'
    ? (hemisphere === 'north' ? '顺时针向外辐散' : '逆时针向外辐散')
    : (hemisphere === 'north' ? '逆时针向中心旋转' : '顺时针向中心旋转');

  const toolbar = <div className="geo-tool-controls" role="group" aria-label="教学主题">
    {tabs.map(([value, label]) => (
      <ControlButton key={value} pressed={tab === value} onClick={() => selectTab(value)}>{label}</ControlButton>
    ))}
    {mode === 'demo' && tab === 'vortex' && (
      <>
        <span className="wh-divider" aria-hidden="true" />
        {vortexKinds.map(({ id, label }) => (
          <ControlButton key={id} pressed={vortexKind === id} onClick={() => setVortexKind(id)}>{label}</ControlButton>
        ))}
        <span className="wh-divider" aria-hidden="true" />
        <ControlButton pressed={hemisphere === 'north'} onClick={() => setHemisphere('north')}>北半球</ControlButton>
        <ControlButton pressed={hemisphere === 'south'} onClick={() => setHemisphere('south')}>南半球</ControlButton>
      </>
    )}
    {mode === 'demo' && tab === 'water' && (
      <>
        <span className="wh-divider" aria-hidden="true" />
        <span className="wh-toolbar-label">人类活动模拟</span>
        <ControlButton pressed={!urban} onClick={() => setUrban(false)}>自然流域</ControlButton>
        <ControlButton pressed={urban} onClick={() => setUrban(true)}>城市硬化路面</ControlButton>
      </>
    )}
  </div>;

  const sidePanel = mode === 'practice' ? (
    <QuizCard question={QUIZ_QUESTIONS[questionIndex % QUIZ_QUESTIONS.length]} quiz={quiz}
      onNext={() => {
        setQuestionIndex((index) => (index + 1) % QUIZ_QUESTIONS.length);
        quiz.reset();
      }} />
  ) : tab === 'front' ? (
    <>
      <h2 className="geo-tool-heading">冷锋与暖锋</h2>
      <div className="geo-tool-controls" role="group" aria-label="锋面类型">
        <ControlButton pressed={frontKind === 'cold'} onClick={() => setFrontKind('cold')}>冷锋</ControlButton>
        <ControlButton pressed={frontKind === 'warm'} onClick={() => setFrontKind('warm')}>暖锋</ControlButton>
      </div>
      <p className="wh-note">
        {frontKind === 'cold'
          ? '冷气团主动推进，像楔子一样插入暖气团下方，迫使暖空气剧烈抬升。'
          : '暖气团主动沿冷气团缓慢爬升，锋面坡度小，云雨范围宽广。'}
      </p>
      <dl className="geo-tool-facts">
        <dt>当前阶段</dt><dd>{fact.phase}</dd>
        <dt>气温</dt><dd>{fact.temp}</dd>
        <dt>气压</dt><dd>{fact.pressure}</dd>
        <dt>天气</dt><dd>{fact.weather}</dd>
        <dt>降水特点</dt><dd>{fact.rain}</dd>
        <dt>锋面坡度</dt><dd>{frontKind === 'cold' ? '陡（约 1:50）' : '缓（约 1:150）'}</dd>
        <dt>云系</dt><dd>{frontKind === 'cold' ? '积雨云塔状发展' : '层状雨云连绵成片'}</dd>
      </dl>
      <p className="geo-tool-note">
        观测站位于沙盘中央：拖动下方时间轴，观察锋面从左侧移来、过境、再移走时气温、气压和天气的变化。
      </p>
    </>
  ) : tab === 'vortex' ? (
    <>
      <h2 className="geo-tool-heading">{vortexFact.name}</h2>
      <p className="wh-note">{vortexFact.note}</p>
      <dl className="geo-tool-facts">
        <dt>中心气压</dt><dd>{vortexFact.pressure}</dd>
        <dt>气流运动</dt><dd>{vortexFact.motion}</dd>
        <dt>天气特点</dt><dd>{vortexFact.weather}</dd>
        <dt>{hemisphere === 'north' ? '北半球' : '南半球'}旋转</dt><dd>{rotationText}</dd>
      </dl>
      <p className="geo-tool-note">
        {vortexKind === 'typhoon'
          ? '台风眼区气流下沉、晴朗平静；眼壁气流强烈上升，是狂风暴雨最猛烈的区域。'
          : '切换北半球 / 南半球与气旋 / 反气旋，观察旋转方向、气流升降与天气差异。'}
      </p>
    </>
  ) : (
    <>
      <h2 className="geo-tool-heading">海陆间水循环</h2>
      <p className="geo-tool-note">点击链环名称高亮对应过程，再次点击当前链环可隐藏或恢复。</p>
      <div className="wh-link-grid" role="group" aria-label="水循环环节">
        {WATER_LINKS.map((link) => (
          <button key={link.id} type="button" className="geo-tool-button wh-link-button"
            aria-pressed={links[link.id]} data-focus={focusLink === link.id || undefined}
            onClick={() => clickLink(link.id)}>
            <span className="geo-tool-swatch" style={{ backgroundColor: link.color }} />{link.name}
          </button>
        ))}
      </div>
      {focusedLink && <p className="wh-focus-note"><strong>{focusedLink.name}：</strong>{focusedLink.description}</p>}
      <h3 className="geo-tool-subheading">人类活动模拟</h3>
      <div className="geo-tool-controls">
        <ControlButton pressed={!urban} onClick={() => setUrban(false)}>自然流域</ControlButton>
        <ControlButton pressed={urban} onClick={() => setUrban(true)}>城市硬化路面</ControlButton>
      </div>
      <div className="wh-flow-bars" role="group" aria-label="水循环环节占比">
        <div className="wh-bar-row">
          <span>下渗</span>
          <div className="wh-bar-track"><div className="wh-bar-fill wh-bar-fill--inf" style={{ width: `${flowStats.infiltration / 60 * 100}%` }} /></div>
          <output>{flowStats.infiltration}%</output>
        </div>
        <div className="wh-bar-row">
          <span>地表径流</span>
          <div className="wh-bar-track"><div className="wh-bar-fill wh-bar-fill--runoff" style={{ width: `${flowStats.runoff / 60 * 100}%` }} /></div>
          <output>{flowStats.runoff}%</output>
        </div>
        <div className="wh-bar-row">
          <span>地下径流</span>
          <div className="wh-bar-track"><div className="wh-bar-fill wh-bar-fill--gw" style={{ width: `${flowStats.groundwater / 60 * 100}%` }} /></div>
          <output>{flowStats.groundwater}%</output>
        </div>
      </div>
      <p className="geo-tool-note">
        {urban
          ? '城市硬化路面阻隔水分下渗，下渗显著减少、地表径流暴增，地下径流随之减少，雨季易发生城市内涝。'
          : '自然流域中植被和疏松土壤促进下渗，地表径流平缓，地下水得到充分补给。'}
      </p>
    </>
  );

  const bottomBar = mode === 'demo' && tab === 'front' ? (
    <div className="geo-tool-controls">
      <ControlButton pressed={frontPlaying} onClick={togglePlay}>{frontPlaying ? '暂停过境' : '播放过境'}</ControlButton>
      {phaseLabels.map((label, index) => (
        <ControlButton key={label} pressed={phaseIndex === index && Math.abs(stage - index) < 0.02}
          onClick={() => jumpStage(index)}>{label}</ControlButton>
      ))}
      <ControlRange label="过境时间" min={0} max={2} step={0.01} value={stage}
        text={`${phaseLabel} · ${Math.round(stage / 2 * 100)}%`} onChange={jumpStage} />
    </div>
  ) : undefined;

  const legend = mode === 'demo' ? (
    tab === 'front' ? (
      <div className="geo-tool-key">
        <span><i className="geo-tool-swatch" style={{ backgroundColor: '#3aa9e8' }} />冷气团</span>
        <span><i className="geo-tool-swatch" style={{ backgroundColor: '#ff8a5b' }} />暖气团</span>
        <span><i className="geo-tool-swatch" style={{ backgroundColor: '#b2ebff' }} />降水</span>
        <span>箭头表示气流运动方向 · 可拖动旋转视角</span>
      </div>
    ) : tab === 'vortex' ? (
      <div className="geo-tool-key">
        <span><i className="geo-tool-swatch" style={{ backgroundColor: vortexKind === 'anticyclone' ? '#ffc46b' : '#6fdcff' }} />气流粒子</span>
        <span>{vortexKind === 'anticyclone' ? '金黄色箭头：下沉气流' : '箭头：上升气流'}</span>
        <span>拖动旋转 · 从斜上方观察旋转方向</span>
      </div>
    ) : (
      <div className="geo-tool-key">
        {WATER_LINKS.map((link) => (
          <span key={link.id}><i className="geo-tool-swatch" style={{ backgroundColor: link.color }} />{link.name}</span>
        ))}
      </div>
    )
  ) : undefined;

  return (
    <GeoWorkbenchShell mode={mode} onModeChange={changeMode} toolbar={toolbar}
      sidePanel={sidePanel} bottomBar={bottomBar} legend={legend}>
      {tab === 'front' && <FrontScene kind={frontKind} stage={stage} />}
      {tab === 'vortex' && <VortexScene kind={vortexKind} hemisphere={hemisphere} />}
      {tab === 'water' && <WaterCycleScene settings={{ links, focusLink, urban }} />}
    </GeoWorkbenchShell>
  );
}
