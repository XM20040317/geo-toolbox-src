import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GlobeCore, latLonToVec3 } from '../../../engines/three/GlobeCore';
import type { GlobeHandle, GlobeSceneContext } from '../../../engines/three/GlobeCore';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { QuizCard } from '../shared/QuizCard';
import { disposeOverlay, globeLine, globePin, greatCircleKm, meridian, placePin } from '../shared/globeOverlays';
import { MILLIS_PER_DAY, mod, solarDeclination, solarLongitude } from '../shared/solar';
import { useQuiz } from '../shared/useQuiz';
import type { Question } from '../shared/useQuiz';
import { bends, crossing, dateLine } from './dateLine';

const cities = [
  { name: '北京', lat: 39.9, lon: 116.4, zone: 'Asia/Shanghai' },
  { name: '东京', lat: 35.7, lon: 139.7, zone: 'Asia/Tokyo' },
  { name: '伦敦', lat: 51.5, lon: -0.13, zone: 'Europe/London' },
  { name: '纽约', lat: 40.7, lon: -74.0, zone: 'America/New_York' },
  { name: '悉尼', lat: -33.9, lon: 151.2, zone: 'Australia/Sydney' },
  { name: '迪拜', lat: 25.2, lon: 55.3, zone: 'Asia/Dubai' },
  { name: '莫斯科', lat: 55.8, lon: 37.6, zone: 'Europe/Moscow' },
  { name: '孟买', lat: 19.1, lon: 72.9, zone: 'Asia/Kolkata' },
  { name: '洛杉矶', lat: 34.1, lon: -118.2, zone: 'America/Los_Angeles' },
  { name: '巴黎', lat: 48.9, lon: 2.35, zone: 'Europe/Paris' },
] as const;
type City = (typeof cities)[number];
const pad = (value: number) => String(value).padStart(2, '0');
const dayStart = (utc: number) => Math.floor(utc / MILLIS_PER_DAY) * MILLIS_PER_DAY;
const formatters = new Map<string, Intl.DateTimeFormat>();

function offsetLabel(minutes: number) {
  if (!minutes) return 'UTC±0';
  const absolute = Math.abs(minutes);
  return 'UTC' + (minutes > 0 ? '+' : '−') + Math.floor(absolute / 60) + (absolute % 60 ? ':' + pad(absolute % 60) : '');
}

function cityTime(city: City, utc: number) {
  let formatter = formatters.get(city.zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: city.zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    formatters.set(city.zone, formatter);
  }
  const fields = Object.fromEntries(formatter.formatToParts(utc).map(({ type, value }) => [type, Number(value)]));
  const { year, month, day, hour, minute, second } = fields;
  const clock = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset = Math.round((clock - utc) / 60_000);
  const dayDiff = Math.sign(dayStart(clock) - dayStart(utc));
  return { text: pad(hour) + ':' + pad(minute), dayDiff, offset, clock };
}

function utcClock(hour: number) {
  const minutes = Math.round(hour * 60);
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
}

function dateRelation(diff: number) {
  return diff < 0 ? '昨天' : diff > 0 ? '明天' : '今天';
}

function quizTime(utc: number, city: City): Question {
  const base = cityTime(cities[0], utc);
  const local = cityTime(city, utc);
  const apart = local.offset - base.offset;
  function choice(shift: number) {
    const clock = local.clock + shift * 60_000;
    const minutes = mod(Math.floor(clock / 60_000), 1440);
    return dateRelation(dayStart(clock) - dayStart(base.clock)) + ' ' + utcClock(minutes / 60);
  }
  const answer = choice(0);
  const options = [choice(-60), choice(60), choice(0), choice(120)].sort();
  const difference = Math.abs(apart);
  const duration = Math.floor(difference / 60) + ' 小时' + (difference % 60 ? ' ' + difference % 60 + ' 分钟' : '');
  return {
    prompt: '北京时间 ' + base.text + '（UTC+8），' + city.name + '（' + offsetLabel(local.offset) + '）是几点？日期以北京为参照。',
    options, answer, explanation: city.name + '的钟表比北京' + (apart > 0 ? '快 ' : '慢 ') + duration + '，换算后为' + answer + '。',
  };
}

export function WorldTimezones() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [day, setDay] = useState(() => dayStart(Date.now()));
  const [hour, setHour] = useState(12);
  const [liveTime, setLiveTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<City>(cities[0]);
  const [compare, setCompare] = useState(false);
  const [bend, setBend] = useState<(typeof bends)[number] | null>(null);
  const [travelDay, setTravelDay] = useState(() => dayStart(Date.now()));
  const [direction, setDirection] = useState<1 | -1 | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState(() => quizTime(Date.now(), cities[3]));
  const quiz = useQuiz();
  const globe = useRef<GlobeHandle>(null);
  const overlay = useRef<{ selected: THREE.Group; lastCity?: City; comparison: THREE.Line; traveler: THREE.Group } | null>(null);
  const voyage = useRef({ fraction: 0, crossed: false });
  const live = liveTime !== null;
  const instant = liveTime ?? day + hour * 3_600_000;
  const utcHour = liveTime === null ? hour : mod(liveTime, MILLIS_PER_DAY) / 3_600_000;
  const sun = useMemo(() => {
    const longitude = (12 - utcHour) * 15;
    return latLonToVec3(solarDeclination(solarLongitude(instant)), longitude);
  }, [instant, utcHour]);
  const display = cityTime(selected, instant);

  useEffect(() => {
    if (!live && !playing) return;
    const timer = window.setInterval(() => {
      if (live) setLiveTime(Date.now());
      else setHour((value) => mod(value + 0.1, 24));
    }, live ? 1000 : 75);
    return () => window.clearInterval(timer);
  }, [live, playing]);

  function onSceneReady(ctx: GlobeSceneContext) {
    const group = new THREE.Group();
    for (let i = 0; i < 24; i++) {
      const boundary = -187.5 + i * 15;
      group.add(meridian(boundary, 0xadd9f2, 0.43));
      if (i % 2 === 0) {
        group.add(new THREE.Mesh(new THREE.SphereGeometry(1.003, 6, 36, THREE.MathUtils.degToRad(boundary + 180), Math.PI / 12),
          new THREE.MeshBasicMaterial({ color: 0x7bacd9, transparent: true, opacity: 0.105, depthWrite: false })));
      }
    }
    const comparison = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 181 }, (_, i) => latLonToVec3(90 - i, 180, 1.013))),
      new THREE.LineDashedMaterial({ color: 0xdaf1ff, dashSize: 0.035, gapSize: 0.023, transparent: true, opacity: 0.75, depthWrite: false }),
    ).computeLineDistances();
    const actual = globeLine(dateLine, 0xffad65, 1, 1.019);
    actual.renderOrder = 4;
    const traveler = globePin(0x89fff1, 0.026);
    placePin(traveler, null);
    group.add(meridian(0, 0x6bf1dc, 1, 1.014), comparison, actual, traveler);
    for (const point of bends) {
      const pin = globePin(0xffbd76, 0.017);
      placePin(pin, point);
      group.add(pin);
    }
    for (const city of cities) {
      const pin = globePin(0xe6f3ff, 0.012);
      placePin(pin, city);
      group.add(pin);
    }
    const selection = globePin(0x67e9ff, 0.024);
    group.add(selection);
    ctx.globeGroup.add(group);
    overlay.current = { selected: selection, comparison, traveler };
    placePin(selection, selected);
    ctx.camera.position.copy(latLonToVec3(selected.lat, selected.lon, 3.7));
    ctx.camera.lookAt(0, 0, 0);
    return () => {
      disposeOverlay(group);
      overlay.current = null;
    };
  }

  function focusCity(city: City) {
    setSelected(city);
    globe.current?.focusLatLon(city.lat, city.lon);
  }

  function pickCity(lat: number, lon: number) {
    const clicked = { lat, lon };
    const point = bends.find((item) => greatCircleKm(clicked, item) < 340);
    if (point) {
      focusBend(point);
      return;
    }
    const closest = cities.reduce<City>((best, city) => greatCircleKm(clicked, city) < greatCircleKm(clicked, best) ? city : best, cities[0]);
    if (greatCircleKm(clicked, closest) <= 470) focusCity(closest);
  }

  function focusBend(point: (typeof bends)[number]) {
    setBend(point);
    globe.current?.focusLatLon(point.lat, point.lon);
  }

  function cross(value: 1 | -1) {
    voyage.current = { fraction: 0, crossed: false };
    setDirection(value);
    focusBend(crossing);
  }

  function startRound() {
    const city = cities[1 + Math.floor(Math.random() * (cities.length - 1))];
    const utc = dayStart(instant) + Math.floor(Math.random() * 48) * 1_800_000;
    setCurrentQuestion(quizTime(utc, city));
    setDay(dayStart(utc));
    setHour(mod(utc, MILLIS_PER_DAY) / 3_600_000);
    setLiveTime(null);
    setPlaying(false);
    quiz.reset();
  }

  return (
    <GeoWorkbenchShell themeVariant="space" mode={mode}
      onModeChange={(next) => {
        if (next === mode) return;
        setMode(next);
        setBend(null);
        setDirection(null);
        voyage.current = { fraction: 0, crossed: false };
        quiz.restart();
        if (next === 'practice') startRound();
      }}
      toolbar={<div className="geo-tool-controls">
        <ControlButton onClick={() => globe.current?.focusLatLon(0, 0)}>本初子午线</ControlButton>
        <ControlButton onClick={() => globe.current?.focusLatLon(12, -171)}>国际日期变更线</ControlButton>
        <ControlButton pressed={compare} onClick={() => setCompare(!compare)}>180° 理论经线对比</ControlButton>
      </div>}
      sidePanel={mode === 'practice' ? <QuizCard question={currentQuestion} quiz={quiz} onNext={startRound} /> : <>
        <h2 className="geo-tool-heading">{selected.name} {display.text}</h2>
        <dl className="geo-tool-facts">
          <dt>当地 UTC 偏移</dt><dd>{offsetLabel(display.offset)}</dd>
          <dt>相对 UTC 日期</dt><dd>{dateRelation(display.dayDiff)}</dd>
        </dl>
        <div className="geo-tool-city-list" aria-label="主要城市">{cities.map((city) => <ControlButton key={city.name}
          pressed={selected === city} onClick={() => focusCity(city)}>{city.name}</ControlButton>)}</div>
        <h3>日期线的转折</h3>
        <div className="geo-tool-controls">{bends.map((point) => <ControlButton key={point.name}
          pressed={bend === point} onClick={() => focusBend(point)}>{point.name}</ControlButton>)}</div>
        {bend && <p>{bend.text}</p>}
        <h3>跨日期线演示</h3>
        <div className="geo-tool-controls">
          <ControlButton disabled={direction !== null} onClick={() => cross(1)}>向东越过：日期减一天</ControlButton>
          <ControlButton disabled={direction !== null} onClick={() => cross(-1)}>向西越过：日期加一天</ControlButton>
        </div>
        <p>旅行日期 <output aria-label="旅行日期">{new Date(travelDay).toISOString().slice(0, 10)}</output></p>
      </>}
      legend={<div className="geo-tool-legend">每带 15° · 青线 本初子午线 · 金线 国际日期变更线{compare && ' · 白色虚线 180° 经线'}</div>}
      bottomBar={mode === 'demo' ? <div className="geo-tool-controls">
        <ControlButton pressed={playing} onClick={() => {
          if (liveTime !== null) { setDay(dayStart(liveTime)); setHour(utcHour); }
          setLiveTime(null); setPlaying(!playing);
        }}>{playing ? '暂停' : '播放昼夜'}</ControlButton>
        <ControlRange label="UTC 时间" value={Math.min(24, Math.round(utcHour * 60) / 60)} min={0} max={24} step={1 / 60}
          text={utcClock(utcHour)} onChange={(value) => {
            if (liveTime !== null) setDay(dayStart(liveTime));
            setLiveTime(null); setPlaying(false); setHour(value);
          }} />
        <ControlButton pressed={live} onClick={() => { setPlaying(false); setLiveTime(Date.now()); }}>当前真实时间</ControlButton>
      </div> : undefined}>
      <GlobeCore ref={globe} sunDirection={sun} onSceneReady={onSceneReady} onGlobeClick={pickCity}
        onFrame={(_, dt) => {
          const current = overlay.current;
          if (!current) return;
          current.comparison.visible = compare;
          if (current.lastCity !== selected) {
            placePin(current.selected, selected);
            current.lastCity = selected;
          }
          if (direction === null) return;
          const trip = voyage.current;
          trip.fraction = Math.min(1, trip.fraction + dt / 2.8);
          const t = THREE.MathUtils.smoothstep(trip.fraction, 0, 1);
          placePin(current.traveler, { lat: crossing.lat, lon: crossing.lon + direction * (t - 0.5) * 22 });
          current.traveler.scale.setScalar(1 + 0.25 * Math.sin(t * 30));
          if (t >= 0.5 && !trip.crossed) {
            trip.crossed = true;
            setTravelDay((value) => value - direction * MILLIS_PER_DAY);
          }
          if (trip.fraction === 1) setDirection(null);
        }} />
    </GeoWorkbenchShell>
  );
}
