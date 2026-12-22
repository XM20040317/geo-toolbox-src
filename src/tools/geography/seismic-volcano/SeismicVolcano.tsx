import { useEffect, useMemo, useRef, useState } from 'react';
import { GlobeCore, latLonToVec3 } from '../../../engines/three/GlobeCore';
import type { GlobeHandle, GlobeSceneContext } from '../../../engines/three/GlobeCore';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton } from '../shared/WorkbenchControls';
import { QuizCard } from '../shared/QuizCard';
import { useQuiz } from '../shared/useQuiz';
import {
  DEPTH_META, EARTHQUAKES, SEISMIC_QUIZ, VOLCANOES, depthClass, plateNameAt,
  type Quake, type Volcano,
} from './catalog';
import { createSeismicOverlay } from './globeLayers';
import './seismic-volcano.css';

const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';

type SideTab = 'quake' | 'volcano';
type Selected = { kind: 'quake' | 'volcano'; id: string };
type LiveKind = 'idle' | 'loading' | 'success' | 'error';

interface UsgsFeature {
  id?: string;
  properties?: { mag?: number | null; place?: string | null; time?: number | null };
  geometry?: { coordinates?: number[] };
}

function coordinateLabel(lat: number, lon: number) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir} ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

export function SeismicVolcano() {
  const globe = useRef<GlobeHandle>(null);
  const overlay = useRef<ReturnType<typeof createSeismicOverlay> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [showBoundaries, setShowBoundaries] = useState(true);
  const [showRing, setShowRing] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [sideTab, setSideTab] = useState<SideTab>('quake');
  const [selected, setSelected] = useState<Selected | null>(null);
  const [liveQuakes, setLiveQuakes] = useState<Quake[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveKind, setLiveKind] = useState<LiveKind>('idle');
  const [liveMessage, setLiveMessage] = useState('');
  const [questionIndex, setQuestionIndex] = useState(0);
  const quiz = useQuiz();

  const allQuakes = useMemo(() => [...liveQuakes, ...EARTHQUAKES], [liveQuakes]);
  const selectedQuake = selected?.kind === 'quake' ? allQuakes.find((item) => item.id === selected.id) : undefined;
  const selectedVolcano = selected?.kind === 'volcano' ? VOLCANOES.find((item) => item.id === selected.id) : undefined;
  const selectedPoint = selectedQuake ?? selectedVolcano ?? null;

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  useEffect(() => {
    overlay.current?.setLive(liveQuakes);
  }, [liveQuakes]);

  function changeMode(next: 'demo' | 'practice') {
    if (next === mode) return;
    setMode(next);
    setAutoRotate(false);
    setSelected(null);
    quiz.reset();
  }

  function selectQuake(quake: Quake) {
    setSelected({ kind: 'quake', id: quake.id });
    setAutoRotate(false);
    globe.current?.focusLatLon(quake.lat, quake.lon);
  }

  function selectVolcano(volcano: Volcano) {
    setSelected({ kind: 'volcano', id: volcano.id });
    setAutoRotate(false);
    globe.current?.focusLatLon(volcano.lat, volcano.lon);
  }

  function pickOnGlobe(lat: number, lon: number) {
    if (mode !== 'demo') return;
    const point = latLonToVec3(lat, lon, 1).normalize();
    let best: { kind: 'quake'; item: Quake } | { kind: 'volcano'; item: Volcano } | null = null;
    let bestAngle = THREE_ANGLE_LIMIT;
    for (const quake of allQuakes) {
      const candidate = latLonToVec3(quake.lat, quake.lon, 1).normalize();
      const angle = point.angleTo(candidate);
      if (angle < bestAngle) {
        bestAngle = angle;
        best = { kind: 'quake', item: quake };
      }
    }
    for (const volcano of VOLCANOES) {
      const candidate = latLonToVec3(volcano.lat, volcano.lon, 1).normalize();
      const angle = point.angleTo(candidate);
      if (angle < bestAngle) {
        bestAngle = angle;
        best = { kind: 'volcano', item: volcano };
      }
    }
    if (!best) return;
    if (best.kind === 'quake') selectQuake(best.item);
    else selectVolcano(best.item);
  }

  async function loadUsgs() {
    if (liveLoading) return;
    setLiveLoading(true);
    setLiveKind('loading');
    setLiveMessage('正在请求 USGS 近 7 天 M4.5+ 地震目录…');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(USGS_URL, { signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as { features?: UsgsFeature[] };
      const parsed: Quake[] = [];
      for (const feature of data.features ?? []) {
        const magnitude = feature.properties?.mag;
        const coordinates = feature.geometry?.coordinates;
        if (typeof magnitude !== 'number' || !Array.isArray(coordinates) || coordinates.length < 2) continue;
        const lon = Number(coordinates[0]);
        const lat = Number(coordinates[1]);
        const rawDepth = Number(coordinates[2]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        const depth = Number.isFinite(rawDepth) ? Math.max(0, rawDepth) : 10;
        const time = feature.properties?.time ?? 0;
        const date = time ? new Date(time).toISOString().slice(0, 10) : '';
        const place = feature.properties?.place || 'USGS 地震';
        parsed.push({
          id: `usgs-${feature.id ?? `${lat}-${lon}-${time}`}`,
          name: place,
          lat,
          lon,
          magnitude,
          depth,
          year: date.slice(0, 4),
          date,
          belt: 'USGS 实时地震（近 7 天）',
          plate: plateNameAt(lat, lon),
          description: `USGS 实时目录记录：${place}。数据仅在地图上保留震级最强的一部分事件。`,
          live: true,
        });
      }
      parsed.sort((a, b) => b.magnitude - a.magnitude);
      const limited = parsed.slice(0, 120);
      setLiveQuakes(limited);
      setLiveKind('success');
      setLiveMessage(`已载入 USGS 近 7 天 M4.5+ 地震 ${parsed.length} 条，地图显示震级最强的 ${limited.length} 条。`);
      if (limited.length > 0) setSideTab('quake');
    } catch {
      setLiveQuakes([]);
      setLiveKind('error');
      setLiveMessage('无法连接 USGS 实时数据，已继续使用离线地震目录。');
    } finally {
      window.clearTimeout(timer);
      if (abortRef.current === controller) abortRef.current = null;
      setLiveLoading(false);
    }
  }

  function clearLive() {
    abortRef.current?.abort();
    setLiveQuakes([]);
    setLiveKind('idle');
    setLiveMessage('');
  }

  function onSceneReady(ctx: GlobeSceneContext) {
    const layer = createSeismicOverlay(ctx.globeGroup);
    layer.setCatalog(EARTHQUAKES, VOLCANOES);
    overlay.current = layer;
    globe.current?.focusLatLon(10, 145);
    return () => {
      layer.dispose();
      overlay.current = null;
    };
  }

  const quakeButton = (quake: Quake, isLive: boolean) => {
    const meta = DEPTH_META[depthClass(quake.depth)];
    const active = selected?.kind === 'quake' && selected.id === quake.id;
    return (
      <button key={quake.id} type="button" className="geo-tool-button seismic-item"
        aria-pressed={active} onClick={() => selectQuake(quake)}>
        <span className="seismic-mag" style={{ borderColor: meta.css, color: meta.css }}>
          M{quake.magnitude.toFixed(1)}
        </span>
        <span className="seismic-item-text">
          <strong>{quake.name}</strong>
          <small>{isLive ? `${quake.date} · ${quake.depth.toFixed(0)} km` : `${quake.year} · 深 ${quake.depth} km`}</small>
        </span>
      </button>
    );
  };

  const volcanoButton = (volcano: Volcano) => {
    const active = selected?.kind === 'volcano' && selected.id === volcano.id;
    return (
      <button key={volcano.id} type="button" className="geo-tool-button seismic-item"
        aria-pressed={active} onClick={() => selectVolcano(volcano)}>
        <span className="seismic-volcano-dot" aria-hidden="true">▲</span>
        <span className="seismic-item-text">
          <strong>{volcano.name}</strong>
          <small>{volcano.country} · {volcano.elevation} m · {volcano.lastEruption}</small>
        </span>
      </button>
    );
  };

  const telemetry = selectedQuake ? (() => {
    const meta = DEPTH_META[depthClass(selectedQuake.depth)];
    return (
      <div className="seismic-detail">
        <div className="seismic-detail-head">
          <span className="seismic-badge" style={{ backgroundColor: meta.css }}>{meta.label}</span>
          <strong>{selectedQuake.name}</strong>
        </div>
        <dl className="geo-tool-telemetry">
          <div><dt>震级</dt><dd>M {selectedQuake.magnitude.toFixed(1)}</dd></div>
          <div><dt>震源深度</dt><dd>{selectedQuake.depth.toFixed(0)} km</dd></div>
          <div><dt>发生日期</dt><dd>{selectedQuake.date}</dd></div>
          <div><dt>所属板块</dt><dd>{selectedQuake.plate}</dd></div>
          <div><dt>地震带</dt><dd>{selectedQuake.belt}</dd></div>
          <div><dt>震中位置</dt><dd>{coordinateLabel(selectedQuake.lat, selectedQuake.lon)}</dd></div>
        </dl>
        <p className="seismic-detail-desc">{selectedQuake.description}</p>
      </div>
    );
  })() : selectedVolcano ? (
    <div className="seismic-detail">
      <div className="seismic-detail-head">
        <span className="seismic-badge seismic-badge--volcano">活火山</span>
        <strong>{selectedVolcano.name}</strong>
      </div>
      <dl className="geo-tool-telemetry">
        <div><dt>海拔</dt><dd>{selectedVolcano.elevation} m</dd></div>
        <div><dt>最近喷发</dt><dd>{selectedVolcano.lastEruption}</dd></div>
        <div><dt>火山类型</dt><dd>{selectedVolcano.type}</dd></div>
        <div><dt>所在国家</dt><dd>{selectedVolcano.country}</dd></div>
        <div><dt>所属板块</dt><dd>{selectedVolcano.plate}</dd></div>
        <div><dt>火山带</dt><dd>{selectedVolcano.belt}</dd></div>
        <div><dt>坐标</dt><dd>{coordinateLabel(selectedVolcano.lat, selectedVolcano.lon)}</dd></div>
      </dl>
      <p className="seismic-detail-desc">{selectedVolcano.description}</p>
    </div>
  ) : null;

  return (
    <GeoWorkbenchShell themeVariant="space" mode={mode} onModeChange={changeMode}
      toolbar={<div className="geo-tool-controls" role="group" aria-label="图层与视角">
        <ControlButton pressed={showBoundaries} onClick={() => setShowBoundaries(!showBoundaries)}>板块边界</ControlButton>
        <ControlButton pressed={showRing} onClick={() => setShowRing(!showRing)}>环太平洋火环</ControlButton>
        <ControlButton pressed={autoRotate} onClick={() => setAutoRotate(!autoRotate)}>自动旋转</ControlButton>
        <ControlButton onClick={() => { setAutoRotate(false); globe.current?.focusLatLon(8, 165); }}>环太平洋</ControlButton>
        <ControlButton onClick={() => { setAutoRotate(false); globe.current?.focusLatLon(33, 78); }}>地中海—喜马拉雅</ControlButton>
      </div>}
      sidePanel={mode === 'practice' ? (
        <QuizCard question={SEISMIC_QUIZ[questionIndex % SEISMIC_QUIZ.length]} quiz={quiz}
          onNext={() => {
            setQuestionIndex((index) => (index + 1) % SEISMIC_QUIZ.length);
            quiz.reset();
          }} />
      ) : (
        <>
          <div className="seismic-actions">
            <ControlButton disabled={liveLoading} onClick={loadUsgs}>
              {liveLoading ? '正在拉取 USGS…' : '拉取 USGS 实时地震'}
            </ControlButton>
            {liveQuakes.length > 0 && <ControlButton onClick={clearLive}>清除实时</ControlButton>}
          </div>
          {liveMessage && (
            <p role="status" className={`seismic-toast seismic-toast--${liveKind}`}>{liveMessage}</p>
          )}
          {telemetry}
          {!telemetry && (
            <p className="seismic-hint">点击地球上的地震波环或火山锥，或在下方列表中选择事件，查看震级、深度与所属板块。</p>
          )}
          <div className="geo-tool-controls seismic-tabs" role="group" aria-label="目录类型">
            <ControlButton pressed={sideTab === 'quake'} onClick={() => setSideTab('quake')}>
              地震目录 {allQuakes.length}
            </ControlButton>
            <ControlButton pressed={sideTab === 'volcano'} onClick={() => setSideTab('volcano')}>
              火山目录 {VOLCANOES.length}
            </ControlButton>
          </div>
          {sideTab === 'quake' ? (
            <div className="seismic-list" aria-label="地震目录">
              {liveQuakes.length > 0 && <p className="seismic-list-title">USGS 实时地震</p>}
              {liveQuakes.map((quake) => quakeButton(quake, true))}
              {liveQuakes.length > 0 && <p className="seismic-list-title">离线精选历史地震（M7.0+）</p>}
              {EARTHQUAKES.map((quake) => quakeButton(quake, false))}
            </div>
          ) : (
            <div className="seismic-list" aria-label="火山目录">
              {VOLCANOES.map(volcanoButton)}
            </div>
          )}
        </>
      )}
      legend={<div className="geo-tool-key">
        {(['shallow', 'intermediate', 'deep'] as const).map((key) => (
          <span key={key}>
            <span className="geo-tool-swatch" style={{ background: DEPTH_META[key].css }} />
            {DEPTH_META[key].label}（{DEPTH_META[key].range}）
          </span>
        ))}
        <span><span className="geo-tool-swatch" style={{ background: '#ff7a3a' }} />活火山</span>
        <span>橙色管线：环太平洋火环 · 点击标记 / 列表查看详情</span>
      </div>}>
      <GlobeCore ref={globe} showClouds autoRotateSpeed={mode === 'demo' && autoRotate ? 0.075 : 0}
        onGlobeClick={pickOnGlobe} onSceneReady={onSceneReady}
        onFrame={(_ctx, dt) => {
          const layer = overlay.current;
          if (!layer) return;
          layer.setLayers(showBoundaries, showRing);
          layer.setSelection(selectedPoint ? { lat: selectedPoint.lat, lon: selectedPoint.lon } : null);
          layer.update(dt);
        }} />
    </GeoWorkbenchShell>
  );
}

const THREE_ANGLE_LIMIT = (7 * Math.PI) / 180;
