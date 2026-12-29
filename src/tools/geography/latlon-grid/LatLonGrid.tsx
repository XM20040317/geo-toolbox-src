import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { geoEquirectangular, geoGraticule, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import * as THREE from 'three';
import { GlobeCore } from '../../../engines/three/GlobeCore';
import type { GlobeSceneContext } from '../../../engines/three/GlobeCore';
import { worldTopology } from '../../../engines/worldTopology';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton } from '../shared/WorkbenchControls';
import { disposeOverlay, globePin, greatCircleKm, meridian, placePin } from '../shared/globeOverlays';
import type { Coordinates } from '../shared/globeOverlays';

const W = 720;
const H = 360;
const projection = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
const path = geoPath(projection);
const land = path(feature(worldTopology, worldTopology.objects.land)) ?? '';
const grid = path(geoGraticule().extent([[-180, -90], [180, 90]]).step([15, 15])()) ?? '';
const xy = ({ lat, lon }: Coordinates) => [(lon + 180) * 2, (90 - lat) * 2];
const views = ['3D', '2D', '分屏'] as const;
const defaultPoint = { lat: 39.9, lon: 116.4 };
const initialTarget = { lat: 30, lon: 90 };
const passKm = 500;
const pinpoint = (lat: number, lon: number): Coordinates => ({
  lat: Math.round(lat * 100) / 100,
  lon: Math.round(lon * 100) / 100,
});

function coordinateText({ lat, lon }: Coordinates) {
  return Math.abs(lat).toFixed(2) + '°' + (lat === 0 ? '' : lat > 0 ? 'N' : 'S') + '　'
    + Math.abs(lon).toFixed(2) + '°' + (lon === 0 || Math.abs(lon) === 180 ? '' : lon > 0 ? 'E' : 'W');
}

function nextTarget(current: Coordinates) {
  const lat = (Math.floor(Math.random() * 13) - 6) * 10;
  const lon = (Math.floor(Math.random() * 35) - 17) * 10;
  return lat === current.lat && lon === current.lon ? { lat, lon: lon + 10 } : { lat, lon };
}

function MapPin({ point, target }: { point: Coordinates; target?: boolean }) {
  const [x, y] = xy(point);
  const color = target ? '#db850c' : '#00738a';
  return <g transform={'translate(' + x + ' ' + y + ')'} pointerEvents="none">
    <circle r="10" fill="white" fillOpacity=".65" stroke={color} strokeWidth="2" />
    <circle r="5" fill={color} />
  </g>;
}

export function LatLonGrid() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [view, setView] = useState<(typeof views)[number]>('分屏');
  const [layers, setLayers] = useState({ grid: true, latitudes: true, prime: true, hemisphere: false });
  const [point, setPoint] = useState<Coordinates>(defaultPoint);
  const [target, setTarget] = useState(initialTarget);
  const [guess, setGuess] = useState<{ point: Coordinates; distance: number } | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const overlay = useRef<{ group: THREE.Group; prime: THREE.Line; boundaries: THREE.Group; pin: THREE.Group; targetPin: THREE.Group } | null>(null);
  const marker = mode === 'demo' ? point : guess?.point ?? null;
  const visibleTarget = mode === 'practice' && guess ? target : null;

  function toggle(layer: keyof typeof layers) {
    setLayers((previous) => ({ ...previous, [layer]: !previous[layer] }));
  }

  function pick(lat: number, lon: number) {
    const selected = pinpoint(lat, lon);
    if (mode === 'demo') {
      setPoint(selected);
    } else if (!guess) {
      const distance = greatCircleKm(target, selected);
      setGuess({ point: selected, distance });
      setScore(({ right, total }) => ({ right: right + Number(distance <= passKm), total: total + 1 }));
    }
  }

  function pickMap(event: MouseEvent<SVGSVGElement>) {
    const ctm = event.currentTarget.getScreenCTM();
    if (!ctm) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    if (x >= 0 && x <= W && y >= 0 && y <= H) pick(90 - y / 2, x / 2 - 180);
  }

  function onSceneReady({ globeGroup }: GlobeSceneContext) {
    const group = new THREE.Group();
    const prime = meridian(0, 0xd49aff, 0.95, 1.012);
    const boundaries = new THREE.Group();
    boundaries.add(meridian(-20, 0x71ffd2, 0.95, 1.012), meridian(160, 0x71ffd2, 0.95, 1.012));
    const pin = globePin(0x54ecfb);
    const targetPin = globePin(0xffbe53);
    group.add(prime, boundaries, pin, targetPin);
    globeGroup.add(group);
    overlay.current = { group, prime, boundaries, pin, targetPin };
    return () => {
      disposeOverlay(group);
      overlay.current = null;
    };
  }

  function updateOverlay() {
    const current = overlay.current;
    if (!current) return;
    current.prime.visible = layers.prime;
    current.boundaries.visible = layers.hemisphere;
    placePin(current.pin, marker);
    placePin(current.targetPin, visibleTarget);
  }

  const onHemisphereBoundary = point.lon === -20 || point.lon === 160;
  const eastWest = onHemisphereBoundary ? '东西半球分界线' : point.lon > -20 && point.lon < 160 ? '东半球' : '西半球';
  const band = Math.abs(point.lat) < 30 ? '低纬' : Math.abs(point.lat) < 60 ? '中纬' : '高纬';

  return (
    <GeoWorkbenchShell mode={mode} onModeChange={(next) => {
      if (next === mode) return;
      setMode(next);
      setGuess(null);
      setScore({ right: 0, total: 0 });
      if (next === 'practice') setTarget(nextTarget(target));
    }} toolbar={<div className="geo-tool-controls">
      {views.map((option) => <ControlButton key={option} pressed={view === option} onClick={() => setView(option)}>{option}</ControlButton>)}
      <ControlButton pressed={layers.grid} onClick={() => toggle('grid')}>经纬网</ControlButton>
      <ControlButton pressed={layers.latitudes} onClick={() => toggle('latitudes')}>赤道／回归线／极圈</ControlButton>
      <ControlButton pressed={layers.prime} onClick={() => toggle('prime')}>本初子午线</ControlButton>
      <ControlButton pressed={layers.hemisphere} onClick={() => toggle('hemisphere')}>东西半球分界</ControlButton>
    </div>} legend={<span className="geo-tool-legend">{mode === 'demo' ? '点击地球或地图定位' : '青色为作答位置，金色为目标位置'}</span>}
      sidePanel={mode === 'demo' ? <>
        <h2 className="geo-tool-heading">定位结果</h2>
        <dl className="geo-tool-facts" aria-live="polite">
          <dt>坐标</dt><dd>{coordinateText(point)}</dd>
          <dt>南北半球</dt><dd>{point.lat === 0 ? '赤道' : point.lat > 0 ? '北半球' : '南半球'}</dd>
          <dt>东西半球</dt><dd>{eastWest}</dd><dt>纬度带</dt><dd>{band}</dd>
        </dl>
      </> : <div className="geo-tool-quiz">
        <div className="geo-tool-quiz-heading"><strong>坐标定位</strong><span>得分 {score.right} / {score.total}</span></div>
        <p>在地球或地图上找出 {coordinateText(target)}。</p>
        {guess ? <p role="status">作答 {coordinateText(guess.point)}。大圆距离误差 {Math.round(guess.distance).toLocaleString('zh-CN')} 千米。</p>
          : <p>误差在 {passKm} 千米以内得 1 分。</p>}
        <ControlButton disabled={!guess} onClick={() => { setTarget(nextTarget(target)); setGuess(null); }}>下一题</ControlButton>
      </div>}>
      <div className="geo-tool-views" data-split={view === '分屏'}>
        {view !== '2D' && <div className="geo-tool-scene">
          <GlobeCore showGraticule={layers.grid} showSpecialLatitudes={layers.latitudes} onGlobeClick={pick}
            onSceneReady={onSceneReady} onFrame={updateOverlay} />
        </div>}
        {view !== '3D' && <div className="geo-tool-scene geo-tool-planar">
          <svg viewBox={'0 0 ' + W + ' ' + H} className="geo-tool-map" aria-label="二维等距圆柱经纬网" onClick={pickMap}>
            <rect width={W} height={H} fill="#b8dce7" />
            <path d={land} fill="#ecedcf" stroke="#748f83" strokeWidth=".7" />
            {layers.grid && <path d={grid} fill="none" stroke="#42647b" strokeWidth=".55" opacity=".55" />}
            {layers.latitudes && [-66.56, -23.44, 0, 23.44, 66.56].map((lat) => <line key={lat}
              x1="0" x2={W} y1={(90 - lat) * 2} y2={(90 - lat) * 2} stroke="#955607" strokeWidth="1.35" />)}
            {layers.prime && <line x1={W / 2} x2={W / 2} y1="0" y2={H} stroke="#7b3fb6" strokeWidth="1.6" />}
            {layers.hemisphere && [-20, 160].map((lon) => <line key={lon} x1={(lon + 180) * 2} x2={(lon + 180) * 2}
              y1="0" y2={H} stroke="#006d5b" strokeWidth="1.6" strokeDasharray="5 3" />)}
            {visibleTarget && <MapPin point={visibleTarget} target />}
            {marker && <MapPin point={marker} />}
          </svg>
        </div>}
      </div>
    </GeoWorkbenchShell>
  );
}
