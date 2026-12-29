import { useEffect, useState } from 'react';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { QuizCard } from '../shared/QuizCard';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { EARTH_TILT, solarDeclination } from '../shared/solar';
import { dateText, solarTerms, teachingLongitude } from '../shared/solarCalendar';
import { useQuiz, type Question } from '../shared/useQuiz';
import { HorizonDome } from './HorizonDome';
import { arcColors, daylight, solarTime, sunPosition } from './sky';

const locations = [
  [0, '赤道 0°'], [23.4, '广州 23.4°N'], [40, '北京 40°N'],
  [66.6, '北极圈 66.6°N'], [-33.9, '悉尼 33.9°S'],
] as const;
const questions: Question[] = [
  { prompt: '北京夏至的日出和日落分别位于哪个方向？', options: ['东北、西北', '东南、西南', '正东、正西', '西北、东北'],
    answer: '东北、西北', explanation: '太阳直射北半球时，北京的日出点和日落点均偏北。' },
  { prompt: '北京春分日正午，旗杆日影指向哪里？', options: ['北', '南', '东', '西'], answer: '北',
    explanation: '春分日太阳直射赤道，北京正午的太阳在正南方，影子指向正北。' },
  { prompt: '在 40°N，太阳直射 23.44°N 时，正午太阳高度是多少？', options: ['73.44°', '50.00°', '26.56°', '16.56°'],
    answer: '73.44°', explanation: '用 90° 减去观测点纬度与太阳直射纬度之差的绝对值。' },
  { prompt: '黄赤交角约为 23.44° 时，80°N 在冬至呈现什么现象？', options: ['极夜', '极昼', '昼夜等长', '太阳直射'],
    answer: '极夜', explanation: '正午是一天中太阳最高的时刻，此时太阳仍在地平线下。' },
];

const degrees = (value: number) => `${(Math.abs(value) < 0.05 ? 0 : value).toFixed(1)}°`;
const azimuthText = (azimuth: number | null) => azimuth === null ? '—' : degrees(azimuth >= 359.95 ? 0 : azimuth);
const daylightLabels = { 'polar-day': '极昼', 'polar-night': '极夜', horizon: '全天贴近地平线' };

export function SolarAltitude() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [latitude, setLatitude] = useState(40);
  const [day, setDay] = useState<number>(solarTerms[1].day);
  const [tilt, setTilt] = useState(EARTH_TILT);
  const [time, setTime] = useState(9);
  const [playing, setPlaying] = useState(false);
  const [compare, setCompare] = useState(false);
  const [question, setQuestion] = useState(0);
  const quiz = useQuiz();
  const declination = solarDeclination(teachingLongitude(day), tilt);
  const sun = sunPosition(latitude, declination, time);
  const light = daylight(latitude, declination);
  const term = solarTerms.find((entry) => entry.day === day);
  const eventText = (event: number) => `${solarTime(event)} · ${azimuthText(sunPosition(latitude, declination, event).azimuth)}`;
  const metrics = [
    ['日出 · 方位', light.kind === 'regular' ? eventText(light.start) : '—'],
    ['日落 · 方位', light.kind === 'regular' ? eventText(light.end) : '—'],
    ['昼长', light.kind === 'regular' ? solarTime(light.hours) : light.kind === 'horizon' ?
      daylightLabels.horizon : `${light.hours} 小时 · ${daylightLabels[light.kind]}`],
    ['太阳高度 h', degrees(sun.altitude)],
    ['太阳方位角', azimuthText(sun.azimuth)],
    ['10 米旗杆影长 L', sun.shadow === null ? '—' : `${sun.shadow.toFixed(1)} m`],
    ['太阳赤纬 δ', degrees(declination)],
  ];

  useEffect(() => {
    if (!playing || mode !== 'demo') return;
    const timer = window.setInterval(() => setTime((previous) => (previous + 0.1) % 24), 100);
    return () => window.clearInterval(timer);
  }, [playing, mode]);

  return <GeoWorkbenchShell themeVariant="space" mode={mode} onModeChange={(next) => {
    if (next === mode) return;
    setMode(next);
    setPlaying(false);
    setQuestion(0);
    quiz.restart();
  }}
    toolbar={mode === 'demo' ? <div className="geo-tool-controls">
      <ControlRange label="地方太阳时" value={time} text={solarTime(time)} min={0} max={24} step={0.1} onChange={setTime} />
      <ControlButton onClick={() => setPlaying(!playing)}>{playing ? '暂停' : '播放'}</ControlButton>
      <ControlButton pressed={compare} onClick={() => setCompare(!compare)}>二分二至轨迹对比</ControlButton>
    </div> : undefined}
    sidePanel={mode === 'practice' ? <QuizCard question={questions[question]} quiz={quiz} onNext={() => {
      setQuestion((question + 1) % questions.length);
      quiz.reset();
    }} /> : <>
      <ControlRange label="纬度" value={latitude} text={latitude === 0 ? '0°' : `${degrees(Math.abs(latitude))}${latitude > 0 ? 'N' : 'S'}`}
        min={-90} max={90} step={0.1} onChange={setLatitude} />
      <div className="geo-tool-controls">{locations.map(([lat, label]) =>
        <ControlButton key={lat} pressed={latitude === lat} onClick={() => setLatitude(lat)}>{label}</ControlButton>)}</div>
      <ControlRange label="日期／节气" value={day} min={1} max={365} text={`${dateText(day)}${term ? ` · ${term.label}` : ''}`} onChange={setDay} />
      <div className="geo-tool-controls">{solarTerms.map((entry) =>
        <ControlButton key={entry.label} pressed={entry.day === day} onClick={() => setDay(entry.day)}>{entry.label}</ControlButton>)}</div>
      <ControlRange label="黄赤交角" value={tilt} text={`${tilt.toFixed(2)}°`} min={0} max={45} step={0.01} onChange={setTilt} />
      <div className="geo-tool-controls">
        <ControlButton pressed={tilt === 0} onClick={() => setTilt(0)}>0°</ControlButton>
        <ControlButton pressed={tilt === EARTH_TILT} onClick={() => setTilt(EARTH_TILT)}>23.44°</ControlButton>
      </div>
    </>}
    bottomBar={mode === 'demo' ? <>
      <dl className="geo-tool-telemetry" aria-label="太阳与日影数据">
        {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div aria-label="正午太阳高度公式"><strong>正午太阳高度</strong> H = 90° − |φ − δ| = {degrees(90 - Math.abs(latitude - declination))}</div>
      <div className="geo-tool-key">
        <span><span className="geo-tool-swatch" style={{ background: arcColors.current }} />当日轨迹</span>
        <span><span className="geo-tool-swatch" style={{ background: '#75ddfc' }} />日影端点轨迹</span>
        {compare && ([['summer', '北半球夏至'], ['equinox', '春分／秋分'], ['winter', '北半球冬至']] as const)
          .map(([key, label]) => <span key={key}><span className="geo-tool-swatch" style={{ background: arcColors[key] }} />{label}</span>)}
        <span>方位自正北顺时针量起 · 长影截于地平盘边缘</span>
      </div>
    </> : undefined}>
    <HorizonDome latitude={latitude} declination={declination} tilt={tilt} compare={compare} time={time} />
  </GeoWorkbenchShell>;
}
