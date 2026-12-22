import { useEffect, useState } from 'react';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import { PhaseWindow } from './PhaseWindow';
import { PhaseScene } from './PhaseScene';
import { EclipseScene } from './EclipseScene';
import { TideScene } from './TideScene';
import {
  ECLIPSE_GROUPS, ECLIPSE_INFO, MOON_QUIZ, PHASE_PRESETS, SYNODIC_MONTH, TIDE_PRESETS,
  lunarDateLabel, nearestPhase, phaseSideLabel, tideInfo, wrapDay,
  type EclipseId,
} from './moonData';
import './moon-tides.css';

const tabs = [
  ['phases', '月相变化'],
  ['eclipses', '日食与月食'],
  ['tides', '天文潮汐'],
] as const;
type Tab = (typeof tabs)[number][0];

export function MoonTides() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [tab, setTab] = useState<Tab>('phases');
  const [day, setDay] = useState(14.77);
  const [playing, setPlaying] = useState(false);
  const [eclipseType, setEclipseType] = useState<EclipseId>('solar-total');
  const [inclined, setInclined] = useState(true);
  const [tideAngle, setTideAngle] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const quiz = useQuiz();

  useEffect(() => {
    if (!playing || tab !== 'phases' || mode !== 'demo') return;
    const timer = window.setInterval(() => {
      setDay((value) => wrapDay(value + 0.1));
    }, 60);
    return () => window.clearInterval(timer);
  }, [playing, tab, mode]);

  const preset = nearestPhase(day);
  const wrappedDay = wrapDay(day);
  const eclipseInfo = ECLIPSE_INFO[eclipseType];
  const tide = tideInfo(tideAngle);

  function changeMode(next: 'demo' | 'practice') {
    if (next === mode) return;
    setMode(next);
    setPlaying(false);
    quiz.reset();
  }

  function selectTab(next: Tab) {
    setTab(next);
    setPlaying(false);
  }

  const toolbar = <div className="geo-tool-controls" role="group" aria-label="教学主题">
    {tabs.map(([value, label]) => (
      <ControlButton key={value} pressed={tab === value} onClick={() => selectTab(value)}>{label}</ControlButton>
    ))}
  </div>;

  const sidePanel = mode === 'practice' ? (
    <QuizCard question={MOON_QUIZ[questionIndex % MOON_QUIZ.length]} quiz={quiz}
      onNext={() => {
        setQuestionIndex((index) => (index + 1) % MOON_QUIZ.length);
        quiz.reset();
      }} />
  ) : tab === 'phases' ? (
    <>
      <h2 className="geo-tool-heading">月相变化</h2>
      <PhaseWindow day={day} />
      <dl className="geo-tool-facts moon-facts">
        <dt>月相</dt><dd>{preset.name}</dd>
        <dt>农历日期</dt><dd>{lunarDateLabel(day)}</dd>
        <dt>月出时间</dt><dd>{preset.rise}</dd>
        <dt>月落时间</dt><dd>{preset.set}</dd>
        <dt>亮面朝向</dt><dd>{phaseSideLabel(day)}</dd>
        <dt>月相周期</dt><dd>第 {wrappedDay.toFixed(1)} 天</dd>
      </dl>
      <p className="geo-tool-note">{preset.note}</p>
    </>
  ) : tab === 'eclipses' ? (
    <>
      <h2 className="geo-tool-heading">日食与月食</h2>
      {ECLIPSE_GROUPS.map((group) => (
        <div key={group.family} className="moon-eclipse-group">
          <h3 className="geo-tool-subheading">{group.label}</h3>
          <div className="geo-tool-controls">
            {group.ids.map((id) => (
              <ControlButton key={id} pressed={eclipseType === id} onClick={() => setEclipseType(id)}>
                {ECLIPSE_INFO[id].name}
              </ControlButton>
            ))}
          </div>
        </div>
      ))}
      <h3 className="geo-tool-subheading">轨道倾角</h3>
      <div className="geo-tool-controls" role="group" aria-label="轨道倾角">
        <ControlButton pressed={inclined} onClick={() => setInclined(true)}>5.14° 真实倾角</ControlButton>
        <ControlButton pressed={!inclined} onClick={() => setInclined(false)}>0° 共面演示</ControlButton>
      </div>
      <dl className="geo-tool-facts moon-facts">
        <dt>类型</dt><dd>{eclipseInfo.name}</dd>
        <dt>发生月相</dt><dd>{eclipseInfo.moonPhase}</dd>
        <dt>三者位置</dt><dd>{eclipseInfo.alignment}</dd>
        <dt>轨道面夹角</dt><dd>{inclined ? '5.14°（真实倾角）' : '0°（共面演示）'}</dd>
      </dl>
      <p className="geo-tool-note"><strong>本影 / 半影：</strong>{eclipseInfo.umbra}</p>
      <p className="geo-tool-note"><strong>可见现象：</strong>{eclipseInfo.phenomenon}</p>
      <p className="geo-tool-note">{eclipseInfo.description}</p>
      <p className="geo-tool-note">真实月球轨道面与黄道面约有 5.14° 交角，因此并非每次朔望都发生日月食，只有朔望恰逢轨道交点附近时才可能成食。</p>
    </>
  ) : (
    <>
      <h2 className="geo-tool-heading">天文潮汐</h2>
      <div className="moon-tide-meter" role="group" aria-label="引潮力合成振幅">
        <div className="moon-meter-head">
          <span>引潮力合成振幅</span>
          <strong>{tide.factor.toFixed(2)}× · {tide.label}</strong>
        </div>
        <div className="moon-meter-track">
          <div className="moon-meter-fill" data-category={tide.category}
            style={{ width: `${Math.min(100, tide.factor / 1.6 * 100)}%` }} />
          <span className="moon-meter-mark" style={{ left: `${1 / 1.6 * 100}%` }} aria-hidden="true" />
        </div>
        <div className="moon-meter-scale">
          <span>0</span><span>月球单独 1.00×</span><span>大潮 1.46×</span>
        </div>
      </div>
      <dl className="geo-tool-facts moon-facts">
        <dt>月相位置</dt><dd>{tide.moonPhase}</dd>
        <dt>潮汐类型</dt><dd>{tide.label}（{tide.category === 'spring' ? '朔 / 望' : tide.category === 'neap' ? '上弦 / 下弦' : '过渡'}）</dd>
        <dt>合成振幅</dt><dd>{tide.factor.toFixed(2)}×（月球单独为 1.00×）</dd>
        <dt>月球轨道位置</dt><dd>{Math.round(tideAngle)}°</dd>
        <dt>潮差特点</dt><dd>{tide.category === 'spring' ? '引潮力叠加，潮差最大' : tide.category === 'neap' ? '引潮力相互削弱，潮差最小' : '介于大潮与小潮之间'}</dd>
      </dl>
      <p className="geo-tool-note">
        太阳引潮力约为月球的 0.46 倍。朔、望时太阳与月球的引潮力大致在同一直线上而叠加，形成大潮；
        上弦、下弦时两者方向垂直、相互抵消，形成小潮。
      </p>
    </>
  );

  const bottomBar = mode === 'demo' ? (
    tab === 'phases' ? (
      <div className="geo-tool-controls">
        <ControlButton pressed={playing} onClick={() => setPlaying(!playing)}>{playing ? '暂停' : '播放'}</ControlButton>
        <ControlRange label="月相周期" min={0} max={SYNODIC_MONTH} step={0.01} value={day}
          text={`第 ${wrappedDay.toFixed(1)} 天 · ${preset.name}`}
          onChange={(value) => { setPlaying(false); setDay(value); }} />
        <div className="moon-preset-row" role="group" aria-label="月相预设">
          {PHASE_PRESETS.map((item) => (
            <button key={item.id} type="button" className="geo-tool-button"
              aria-pressed={item.id === preset.id && Math.abs(wrappedDay - item.day) < 0.3}
              onClick={() => { setPlaying(false); setDay(item.day); }}>
              {item.name}
            </button>
          ))}
        </div>
      </div>
    ) : tab === 'tides' ? (
      <div className="geo-tool-controls">
        <ControlRange label="月球轨道位置" min={0} max={359} step={1} value={tideAngle}
          text={`${Math.round(tideAngle)}° · ${tide.moonPhase}`} onChange={setTideAngle} />
        {TIDE_PRESETS.map((item) => (
          <ControlButton key={item.label} pressed={tideAngle === item.angle}
            onClick={() => setTideAngle(item.angle)}>{item.label}</ControlButton>
        ))}
      </div>
    ) : undefined
  ) : undefined;

  const legend = mode === 'demo' ? (
    tab === 'phases' ? (
      <div className="geo-tool-key">
        <span><span className="geo-tool-swatch" style={{ background: '#ffd77a' }} />太阳</span>
        <span><span className="geo-tool-swatch" style={{ background: '#76c9ff' }} />地球</span>
        <span><span className="geo-tool-swatch" style={{ background: '#d8d5cc' }} />月球</span>
        <span>阳光自右侧照射 · 拖动旋转视角观察昼夜半球</span>
      </div>
    ) : tab === 'eclipses' ? (
      <div className="geo-tool-key">
        <span><span className="geo-tool-swatch" style={{ background: '#8d7dff' }} />本影</span>
        <span><span className="geo-tool-swatch" style={{ background: '#9fb7ff' }} />半影</span>
        <span><span className="geo-tool-swatch" style={{ background: '#ff7a52' }} />红月亮（月全食）</span>
        <span>太阳光自左向右照射 · 拖动旋转观察影锥</span>
      </div>
    ) : (
      <div className="geo-tool-key">
        <span><span className="geo-tool-swatch" style={{ background: '#4fd0f5' }} />潮汐隆起椭球</span>
        <span><span className="geo-tool-swatch" style={{ background: '#62e4ff' }} />月球引潮力</span>
        <span><span className="geo-tool-swatch" style={{ background: '#ffc66b' }} />太阳引潮力</span>
        <span>拖动旋转视角，比较大潮与小潮的海面隆起幅度</span>
      </div>
    )
  ) : undefined;

  return (
    <GeoWorkbenchShell themeVariant="space" mode={mode} onModeChange={changeMode} toolbar={toolbar}
      sidePanel={sidePanel} bottomBar={bottomBar} legend={legend}>
      {tab === 'phases' && <PhaseScene day={day} />}
      {tab === 'eclipses' && <EclipseScene type={eclipseType} inclined={inclined} />}
      {tab === 'tides' && <TideScene angle={tideAngle} />}
    </GeoWorkbenchShell>
  );
}
