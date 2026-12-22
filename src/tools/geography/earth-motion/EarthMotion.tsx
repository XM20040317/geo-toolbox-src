import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GlobeCore, vec3ToLatLon } from '../../../engines/three/GlobeCore';
import type { GlobeHandle, GlobeSceneContext } from '../../../engines/three/GlobeCore';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { QuizCard } from '../shared/QuizCard';
import { disposeOverlay, globePin, latitudeCircle, placePin } from '../shared/globeOverlays';
import { daylightHours, EARTH_TILT, MILLIS_PER_DAY, solarDeclination, solarLongitude } from '../shared/solar';
import { useQuiz } from '../shared/useQuiz';
import type { Question } from '../shared/useQuiz';

const presets = [['春分', 79], ['夏至', 172], ['秋分', 265], ['冬至', 355]] as const;
const beijing = 39.9;
const dateForDay = (day: number) => Date.UTC(2026, 0, 1, 12) + (day - 1) * MILLIS_PER_DAY;
const dateLabel = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const northSeason = (day: number) => day < 79 || day >= 355 ? '冬季' : day < 172 ? '春季' : day < 265 ? '夏季' : '秋季';
const southSeasons: Record<string, string> = { 春季: '秋季', 夏季: '冬季', 秋季: '春季', 冬季: '夏季' };
const declinationFor = (day: number, tilt: number) => solarDeclination(solarLongitude(dateForDay(day)), tilt);
const hemisphere = (decl: number) => Math.abs(decl) < 0.25 ? '赤道附近' : decl > 0 ? '北半球' : '南半球';

function makeQuestion(kind: number, day: number, tilt: number): Question {
  const declination = declinationFor(day, tilt);
  const date = dateLabel.format(dateForDay(day));
  const prefix = date + '，黄赤交角 ' + tilt.toFixed(2) + '°。';
  switch (kind % 4) {
    case 0:
      return { prompt: prefix + '太阳直射点位于哪里？', options: ['北半球', '赤道附近', '南半球'],
        answer: hemisphere(declination), explanation: '太阳赤纬为 ' + declination.toFixed(2) + '°。' };
    case 1:
      return { prompt: prefix + '按二分二至划分，北半球处于哪个天文季节？', options: ['春季', '夏季', '秋季', '冬季'],
        answer: northSeason(day), explanation: '对应的南半球季节是' + southSeasons[northSeason(day)] + '。' };
    case 2:
      return { prompt: prefix + '北纬 80° 是否出现极昼或极夜？', options: ['极昼', '极夜', '昼夜交替'],
        answer: Math.abs(declination) < 10 ? '昼夜交替' : declination > 0 ? '极昼' : '极夜',
        explanation: '极昼、极夜的理论界线为纬度 ' + (90 - Math.abs(declination)).toFixed(1) + '°。' };
    default: {
      const north = daylightHours(40, declination);
      const south = daylightHours(-40, declination);
      return { prompt: prefix + '北纬和南纬 40°，哪里白昼更长？', options: ['北纬 40°', '南纬 40°', '两地近似等长'],
        answer: Math.abs(north - south) < 0.1 ? '两地近似等长' : north > south ? '北纬 40°' : '南纬 40°',
        explanation: '两地白昼约为 ' + north.toFixed(1) + ' 小时和 ' + south.toFixed(1) + ' 小时。' };
    }
  }
}

function OrbitDiagram({ longitude }: { longitude: number }) {
  const phase = THREE.MathUtils.degToRad(longitude);
  return (
    <svg viewBox="0 0 260 96" className="geo-tool-orbit" role="img" aria-label="地球公转位置示意">
      <ellipse cx="130" cy="49" rx="101" ry="34" fill="none" stroke="#7896af" strokeDasharray="4 4" />
      <circle cx="130" cy="49" r="9" fill="#ffcd71" />
      <circle cx={130 + 101 * Math.sin(phase)} cy={49 + 34 * Math.cos(phase)} r="7" fill="#8ee7fa" />
      <g fill="currentColor" fontSize="11" textAnchor="middle">
        <text x="130" y="10">秋分</text><text x="245" y="52">夏至</text><text x="130" y="95">春分</text><text x="15" y="52">冬至</text>
      </g>
    </svg>
  );
}

export function EarthMotion() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [day, setDay] = useState(172);
  const [tilt, setTilt] = useState(EARTH_TILT);
  const [playing, setPlaying] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [round, setRound] = useState(0);
  const [question, setQuestion] = useState(() => makeQuestion(0, 172, EARTH_TILT));
  const quiz = useQuiz();
  const globe = useRef<GlobeHandle>(null);
  const overlay = useRef<{ earth: THREE.Group; rays: THREE.Group; beacon: THREE.Group; circles: THREE.Group; tilt: number } | null>(null);
  const longitude = solarLongitude(dateForDay(day));
  const declination = solarDeclination(longitude, tilt);
  const phase = THREE.MathUtils.degToRad(longitude);
  // The sun stays in the ecliptic plane as the globe's axis tilts about world Z.
  const sunDirection = new THREE.Vector3(-Math.sin(phase), 0, Math.cos(phase));
  const season = northSeason(day);
  const polarLatitude = (90 - Math.abs(declination)).toFixed(1);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setDay((value) => value === 365 ? 1 : value + 1), 70);
    return () => window.clearInterval(timer);
  }, [playing]);

  function onSceneReady(ctx: GlobeSceneContext) {
    ctx.camera.position.copy(sunDirection).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.95).multiplyScalar(3.85);
    ctx.camera.position.y = 0.65;
    ctx.camera.lookAt(0, 0, 0);
    const earth = new THREE.Group();
    const beacon = globePin(0xffdc72, 0.032);
    const circles = new THREE.Group();
    earth.add(beacon, circles);
    ctx.globeGroup.add(earth);
    const rays = new THREE.Group();
    const vertices = [];
    for (const [x, z] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) {
      vertices.push(x, 1.045, z, x, 2.4, z);
    }
    rays.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)),
      new THREE.LineBasicMaterial({ color: 0xffd281, transparent: true, opacity: 0.78, depthWrite: false })));
    ctx.scene.add(rays);
    overlay.current = { earth, beacon, rays, circles, tilt: -1 };
    return () => {
      disposeOverlay(earth);
      disposeOverlay(rays);
      overlay.current = null;
    };
  }

  function subsolarPoint(group: THREE.Group) {
    return vec3ToLatLon(sunDirection.clone().applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()).invert()));
  }

  function updateOverlay(ctx: GlobeSceneContext) {
    const current = overlay.current;
    if (!current) return;
    placePin(current.beacon, subsolarPoint(ctx.globeGroup));
    current.rays.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sunDirection);
    if (current.tilt === tilt) return;
    disposeOverlay(current.circles);
    current.circles = new THREE.Group();
    current.tilt = tilt;
    current.circles.add(latitudeCircle(0, 0x84e6f5));
    if (tilt > 0) {
      current.circles.add(latitudeCircle(tilt, 0xffd37c), latitudeCircle(-tilt, 0xffd37c),
        latitudeCircle(90 - tilt, 0xc5a9ff), latitudeCircle(tilt - 90, 0xc5a9ff));
    }
    current.earth.add(current.circles);
  }

  function focus(where: 'pole' | 'equator' | 'sun') {
    const group = globe.current?.getGlobeGroup();
    if (!group) return;
    const { lat, lon } = subsolarPoint(group);
    globe.current?.focusLatLon(where === 'pole' ? 90 : where === 'equator' ? 0 : lat, lon);
  }

  function setTeachingMode(next: typeof mode) {
    if (next === mode) return;
    setMode(next);
    if (next === 'practice') {
      setPlaying(false);
      setRotation(0);
      quiz.reset();
      setQuestion(makeQuestion(round, day, tilt));
    }
  }

  function nextQuestion() {
    const next = round + 1;
    const nextDay = 1 + Math.floor(Math.random() * 365);
    setRound(next);
    setDay(nextDay);
    setQuestion(makeQuestion(next, nextDay, tilt));
    quiz.reset();
  }

  return (
    <GeoWorkbenchShell themeVariant="space" mode={mode} onModeChange={setTeachingMode}
      toolbar={<div className="geo-tool-controls">
        {mode === 'demo' && presets.map(([label, value]) => <ControlButton key={label} pressed={day === value}
          onClick={() => { setDay(value); setPlaying(false); }}>{label}</ControlButton>)}
        <ControlButton onClick={() => focus('pole')}>北极</ControlButton>
        <ControlButton onClick={() => focus('equator')}>赤道</ControlButton>
        <ControlButton onClick={() => focus('sun')}>向阳面</ControlButton>
      </div>}
      sidePanel={mode === 'practice' ? <QuizCard question={question} quiz={quiz} onNext={nextQuestion} /> : <>
        <h2 className="geo-tool-heading">太阳直射与昼长</h2>
        <OrbitDiagram longitude={longitude} />
        <dl className="geo-tool-facts">
          <dt>太阳直射纬度</dt><dd>{Math.abs(declination).toFixed(2)}°{declination >= 0 ? 'N' : 'S'}</dd>
          <dt>北半球／南半球</dt><dd>{season}／{southSeasons[season]}</dd>
          <dt>极昼范围</dt><dd>{Math.abs(declination) < 0.05 ? '—' : polarLatitude + '°' + (declination > 0 ? 'N–90°N' : 'S–90°S')}</dd>
          <dt>极夜范围</dt><dd>{Math.abs(declination) < 0.05 ? '—' : polarLatitude + '°' + (declination > 0 ? 'S–90°S' : 'N–90°N')}</dd>
          <dt>北京正午太阳高度 H</dt><dd>{(90 - Math.abs(beijing - declination)).toFixed(1)}°</dd>
          <dt>北京白昼</dt><dd>{daylightHours(beijing, declination).toFixed(1)} 小时</dd>
        </dl>
      </>}
      legend={<div className="geo-tool-legend">青线 赤道 · 金线 回归线 · 紫线 极圈</div>}
      bottomBar={mode === 'demo' ? <div className="geo-tool-controls">
        <ControlButton pressed={playing} onClick={() => setPlaying(!playing)}>{playing ? '暂停公转' : '播放公转'}</ControlButton>
        <ControlButton onClick={() => setRotation((speed) => (speed + 1) % 3)}>自转 {['停止', '慢速', '快速'][rotation]}</ControlButton>
        <ControlRange label="年内日期" min={1} max={365} value={day} text={dateLabel.format(dateForDay(day))}
          onChange={(value) => { setPlaying(false); setDay(value); }} />
        <ControlRange label="黄赤交角" min={0} max={45} step={0.01} value={tilt} text={tilt.toFixed(2) + '°'} onChange={setTilt} />
        <ControlButton pressed={tilt === 0} onClick={() => setTilt(tilt === 0 ? EARTH_TILT : 0)}>
          {tilt === 0 ? '恢复 23.44°' : '0° 无黄赤交角对比'}
        </ControlButton>
      </div> : undefined}
    >
      <GlobeCore ref={globe} axialTiltDeg={tilt} sunDirection={sunDirection} autoRotateSpeed={[0, 0.28, 1.2][rotation]}
        onSceneReady={onSceneReady} onFrame={updateOverlay} />
    </GeoWorkbenchShell>
  );
}
