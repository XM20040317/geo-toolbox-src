import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { BasemapMode, MapFallbackReason } from '../../../engines/maplibre/GeoMapCore';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ProfileChart } from '../shared/ProfileChart';
import { QuizCard } from '../shared/QuizCard';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { profileFor, type UV } from '../shared/terrainGrid';
import { useQuiz, type Question } from '../shared/useQuiz';
import { landmarks, landforms, reliefField } from './landforms';
import { ReliefScene } from './ReliefScene';

const OnlineMap = lazy(() => import('../../../engines/maplibre/GeoMapCore').then((module) => ({ default: module.GeoMapCore })));
const emptySamples: ReturnType<typeof profileFor>['samples'] = [];
const basemaps = [
  { value: 'offline-vector', label: '离线 3D 地貌沙盘' },
  { value: 'online-satellite', label: '在线卫星影像' },
  { value: 'online-terrain-3d', label: '在线三维地形' },
] as const;
const reasons: Record<MapFallbackReason, string> = {
  offline: '当前离线，已使用 3D 地貌沙盘。',
  'tile-error': '在线瓦片加载失败，已返回离线沙盘。',
  timeout: '在线瓦片加载超时，已返回离线沙盘。',
  unavailable: '在线地图无法启动，已返回离线沙盘。',
};
const questions: Question[] = [
  { prompt: '哪组山脉是我国地势第一、第二级阶梯的主要分界？',
    options: ['昆仑山—祁连山—横断山', '大兴安岭—太行山—巫山—雪峰山', '天山—阴山', '秦岭—淮河'],
    answer: '昆仑山—祁连山—横断山', explanation: '这些山脉组成青藏高原向北、向东过渡到第二级阶梯的主要边界。' },
  { prompt: '哪组山脉是我国地势第二、第三级阶梯的主要分界？',
    options: ['大兴安岭—太行山—巫山—雪峰山', '昆仑山—祁连山—横断山', '天山—阿尔泰山', '喜马拉雅山—冈底斯山'],
    answer: '大兴安岭—太行山—巫山—雪峰山', explanation: '分界线以东为第三级阶梯，平原和丘陵广布。' },
  { prompt: '以下哪个地形区位于我国地势第二级阶梯？',
    options: ['塔里木盆地', '青藏高原', '华北平原', '长江中下游平原'],
    answer: '塔里木盆地', explanation: '第二级阶梯包括塔里木盆地、黄土高原、云贵高原等高原和盆地。' },
  { prompt: '同一地形剖面中，甲段水平前进 500 米上升 250 米，乙段前进 500 米上升 50 米。哪段更陡？',
    options: ['甲段', '乙段', '一样陡', '无法判断'], answer: '甲段', explanation: '水平距离相同时，高差越大，坡度越大。' },
  { prompt: '沿剖面 A→B，最高点为 1600 米，最低点为 450 米。剖面相对高差是多少？',
    options: ['1150 米', '2050 米', '1600 米', '450 米'], answer: '1150 米', explanation: '相对高差是最高海拔减去最低海拔。' },
];

export function TerrainExplorer() {
  const map = useRef<MapLibreMap | null>(null);
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [basemap, setBasemap] = useState<BasemapMode>('offline-vector');
  const [fallback, setFallback] = useState<MapFallbackReason | null>(null);
  const [ready, setReady] = useState(false);
  const [landformIndex, setLandformIndex] = useState(0);
  const [exaggeration, setExaggeration] = useState(1);
  const [mapExaggeration, setMapExaggeration] = useState(1.4);
  const [pitch, setPitch] = useState(55);
  const [tint, setTint] = useState(true);
  const [contour, setContour] = useState(false);
  const [ends, setEnds] = useState<UV[]>([]);
  const [question, setQuestion] = useState(0);
  const quiz = useQuiz();
  const offline = basemap === 'offline-vector';
  const landform = landforms[landformIndex];
  const field = useMemo(() => reliefField(landform), [landform]);
  const profile = useMemo(() => ends.length === 2 ?
    profileFor(field, ends[0], ends[1], landform.width, landform.length) : null, [field, ends, landform]);

  function goOffline(reason?: MapFallbackReason) {
    map.current = null;
    setReady(false);
    setBasemap('offline-vector');
    setFallback(reason ?? null);
  }

  useEffect(() => {
    if (offline) return;
    const disconnected = () => goOffline('offline');
    window.addEventListener('offline', disconnected);
    return () => window.removeEventListener('offline', disconnected);
  }, [offline]);

  function changeBasemap(next: BasemapMode) {
    if (next === 'offline-vector') goOffline();
    else if (!navigator.onLine) goOffline('offline');
    else {
      setFallback(null);
      setBasemap(next);
    }
  }

  function selectPoint(point: UV) {
    setEnds((previous) => {
      if (previous.length !== 1) return [point];
      const [[u, v]] = previous;
      return Math.hypot(u - point[0], v - point[1]) > 0.002 ? [previous[0], point] : previous;
    });
  }

  return <GeoWorkbenchShell mode={mode} onModeChange={(next) => {
      if (next === mode) return;
      setMode(next);
      setEnds([]);
      setQuestion(0);
      quiz.restart();
    }} basemapMode={basemap}
    basemapOptions={basemaps} onBasemapModeChange={changeBasemap}
    sidePanel={mode === 'practice' ? <QuizCard question={questions[question]} quiz={quiz} onNext={() => {
      setQuestion((question + 1) % questions.length);
      quiz.reset();
    }} /> : offline ? <>
      {fallback && <p role="status">{reasons[fallback]}</p>}
      <label className="geo-tool-controls">
        <strong>地貌</strong>
        <select value={landformIndex} onChange={(event) => { setLandformIndex(Number(event.currentTarget.value)); setEnds([]); }}>
          {landforms.map(({ name }, i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </label>
      <p>{landform.description}</p>
      <ControlRange label="垂直夸张" min={1} max={5} step={0.1} value={exaggeration} text={`${exaggeration.toFixed(1)}×`} onChange={setExaggeration} />
      <div className="geo-tool-controls">
        <ControlButton pressed={tint} onClick={() => setTint(!tint)}>分层设色</ControlButton>
        <ControlButton pressed={contour} onClick={() => setContour(!contour)}>等高线 · {landform.interval} 米</ControlButton>
      </div>
      <p role="status">{ends.length === 0 ? '点击地形选择剖面起点 A。' :
        ends.length === 1 ? '已选择 A，再点击地形选择终点 B。' : '已生成 A 到 B 的剖面，再点击可重选起点。'}</p>
      <ControlButton disabled={!ends.length} onClick={() => setEnds([])}>清除剖面</ControlButton>
    </> : <>
      <h2 className="geo-tool-heading">飞往地标</h2>
      <div className="geo-tool-city-list">{landmarks.map((landmark) => <ControlButton key={landmark.name} disabled={!ready}
        onClick={() => map.current?.flyTo({ center: landmark.center, zoom: landmark.zoom, pitch, duration: 1400 })}>
        {landmark.name}
      </ControlButton>)}</div>
      <ControlRange label="俯仰角" min={0} max={75} value={pitch} text={`${pitch}°`} onChange={(value) => {
        setPitch(value);
        map.current?.setPitch(value);
      }} />
      {basemap === 'online-terrain-3d' && <ControlRange label="地形夸张" min={1} max={5} step={0.1} value={mapExaggeration}
        text={`${mapExaggeration.toFixed(1)}×`} onChange={setMapExaggeration} />}
    </>}
    bottomBar={offline && mode === 'demo' && profile ? <ProfileChart profile={profile} interval={landform.interval / 2} /> : undefined}
    legend={offline && mode === 'demo' ? <div className="geo-tool-legend">
      教学模拟高程{tint && ' · 由低到高：绿、黄褐、灰白'}
    </div> : undefined}>
    {offline ? <ReliefScene settings={{ field, interval: landform.interval, exaggeration, tint, contour,
      water: landform.name.includes('河谷') || landform.name.includes('峡谷') }}
      ends={mode === 'demo' ? ends : []} samples={mode === 'demo' ? profile?.samples ?? emptySamples : emptySamples} onPick={mode === 'demo' ? selectPoint : undefined} /> :
      <Suspense fallback={<div className="geo-tool-online-loading" role="status">正在启动在线地图…</div>}>
        <OnlineMap basemapMode={basemap} exaggeration={mapExaggeration}
          initialView={{ ...landmarks[0], pitch }} onMapReady={(instance) => {
            map.current = instance;
            instance.setMaxPitch(75).setPitch(pitch);
            setReady(true);
          }} onFallbackOffline={goOffline} />
      </Suspense>}
  </GeoWorkbenchShell>;
}
