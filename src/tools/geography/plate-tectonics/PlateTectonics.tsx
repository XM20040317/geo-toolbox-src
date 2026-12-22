import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { Btn, Icon } from '../../../app/ui';
import { PLATES, RENDER_ORDER, SEISMIC_ZONES, byId, plateAt } from './plates';
import { SCENARIOS, byScenario, stepIndexAt, type ScenarioId } from './motion';
import { PlateScene3D } from './PlateScene3D';
import { Globe3D } from './Globe3D';

const W = 1000, H = 500;
type Mode = 'motion' | 'map' | 'globe';   // motion=剖面演示 / map=平面分布 / globe=3D地球

function tint(hex: string, k = 0.45) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mix = (c: number, d: number) => Math.round(c * (1 - k) + d * k);
  return `rgb(${mix(r, 0xF4)}, ${mix(g, 0xED)}, ${mix(b, 0xD9)})`;
}

const DURATION = 6;   // 一次演示时长(秒)

export function PlateTectonics() {
  const [mode, setMode] = useState<Mode>('motion');
  const [sound, setSound] = useState(true);

  // —— 运动演示状态 ——
  const [sceneId, setSceneId] = useState<ScenarioId>('cc-conv');
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [seaLevel, setSeaLevel] = useState(0.05);   // 海平面高度
  const [showPlates, setShowPlates] = useState(true);   // 3D地球上是否叠加板块色层
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);

  // —— 板块分布图状态 ——
  const [focus, setFocus] = useState<string | null>(null);
  const [showBelts, setShowBelts] = useState(true);

  const scene = byScenario(sceneId);
  const stepIdx = stepIndexAt(scene, progress);

  const beep = useCallback((freq: number, dur = 0.1) => {
    if (!sound) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioRef.current ?? (audioRef.current = new Ctx());
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch { /* audio unavailable */ }
  }, [sound]);

  // —— 动画循环 ——
  useEffect(() => {
    if (!playing) return;
    lastRef.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastRef.current) / 1000;
      lastRef.current = now;
      let done = false;
      setProgress((prev) => {
        const next = prev + dt / DURATION;
        if (next >= 1) { done = true; return 1; }
        return next;
      });
      if (done) { setPlaying(false); beep(880, 0.16); return; }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [playing, beep]);

  // 切换场景时重置
  function selectScenario(id: ScenarioId) {
    if (id === sceneId) return;
    setSceneId(id);
    setPlaying(false);
    setProgress(0);
  }

  function play() {
    if (progress >= 1) setProgress(0);
    setPlaying(true);
  }
  function pause() { setPlaying(false); }
  function replay() { setProgress(0); setPlaying(true); }

  // —— 板块分布图 ——
  const proj = useMemo(() => geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' }), []);
  const pathGen = useMemo(() => geoPath(proj), [proj]);
  const graticule = useMemo(() => pathGen(geoGraticule10()) ?? '', [pathGen]);
  // 板块由多块组成(大陆本体 + 主要岛屿),每块单独成一个 polygon
  const zonePolygons = (id: string) => byId(id).polygons.map((ring) =>
    ring.map(([lon, lat]) => {
      const q = proj([lon, lat]) as [number, number];
      return `${q[0].toFixed(1)},${q[1].toFixed(1)}`;
    }).join(' '));
  // 真实俯冲带(火山地震集中分布的位置),每条是一段折线
  const seismicPaths = SEISMIC_ZONES.map((line) => line
    .map(([lon, lat]) => { const q = proj([lon, lat]) as [number, number]; return `${q[0].toFixed(1)},${q[1].toFixed(1)}`; })
    .join(' '));

  function clickPlate(e: React.MouseEvent<SVGSVGElement>) {
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const ctm = svg.getScreenCTM(); if (!ctm) return;
    const q = pt.matrixTransform(ctm.inverse());
    const ll = proj.invert?.([q.x, q.y]); if (!ll) return;
    const id = plateAt(ll[0], ll[1]);
    setFocus(focus === id ? null : id);   // 点击高亮/取消高亮
  }

  // 案例定位点(剖面里的小坐标提示)
  const exLon = scene.examplePos[0], exLat = scene.examplePos[1];
  const exPos = proj([exLon, exLat]) as [number, number] | null;

  return (
    <div className="tool-wrap">
      <div className="tool-bar">
        <div className="seg">
          <button className={mode === 'motion' ? 'on' : ''} onClick={() => setMode('motion')}>板块运动</button>
          <button className={mode === 'map' ? 'on' : ''} onClick={() => setMode('map')}>板块分布</button>
          <button className={mode === 'globe' ? 'on' : ''} onClick={() => setMode('globe')}>3D 地球</button>
        </div>

        {mode === 'motion' && (
          <span className="pt-count">选择一种运动,点「播放」看地形怎么变</span>
        )}
        {mode === 'globe' && <span className="pt-count">拖动旋转 · 滚轮缩放 · 点板块查看</span>}
        {mode === 'map' && <span className="pt-count">点击板块查看详情 · 六大板块</span>}

        <div style={{ flex: 1 }} />

        {mode === 'map' && (
          <button className={`tg${showBelts ? ' on' : ''}`} onClick={() => setShowBelts((s) => !s)}>
            <Icon name="route" size={16} /> 火山地震带
          </button>
        )}
        {(mode === 'motion' || mode === 'globe') && (
          <button className={`tg${autoRotate ? ' on' : ''}`} onClick={() => setAutoRotate((s) => !s)}>
            <Icon name="rotate-2" size={16} /> 自动旋转
          </button>
        )}
        {mode === 'globe' && (
          <>
            <button className={`tg${showPlates ? ' on' : ''}`} onClick={() => setShowPlates((s) => !s)}>
              <Icon name="map-2" size={16} /> 板块色层
            </button>
            <button className={`tg${showBelts ? ' on' : ''}`} onClick={() => setShowBelts((s) => !s)}>
              <Icon name="route" size={16} /> 火山地震带
            </button>
          </>
        )}
        <button className={`tg${sound ? ' on' : ''}`} onClick={() => setSound((s) => !s)}>
          <Icon name={sound ? 'volume' : 'volume-off'} size={16} /> 音效
        </button>
      </div>

      {/* ============ 板块运动演示 ============ */}
      {mode === 'motion' && (
        <>
          {/* 场景选择 */}
          <div className="tool-bar pt-scenes">
            {SCENARIOS.map((s) => (
              <button key={s.id} className={`pt-scene${sceneId === s.id ? ' on' : ''}`} onClick={() => selectScenario(s.id)}>
                {s.short}
              </button>
            ))}
          </div>

          <div className="dl">
            {/* 左侧: 解说 + 案例 */}
            <div className="dl-side">
              <div className="dl-side-head"><span>{scene.name}</span></div>

              <ol className="pt-steps">
                {scene.steps.map((st, i) => (
                  <li key={i} className={i === stepIdx ? 'on' : i < stepIdx ? 'past' : ''}>
                    <span className="pt-step-dot" />
                    <span>{st.text}</span>
                  </li>
                ))}
              </ol>

              <div className="rg-facts">
                <div className="rg-facts-row"><span>形成</span><b>{scene.landform}</b></div>
                <div className="rg-facts-row"><span>实例</span><b>{scene.example}</b></div>
                <div className="rg-facts-row"><span>原理</span><b>{scene.principle}</b></div>
              </div>

              <div className="pt-legend-note">
                <Icon name="bulb" size={15} /> 板块内部比较稳定,交界地带地壳活跃,多火山、地震。
              </div>
            </div>

            {/* 右侧: 剖面动画 */}
            <div className="dl-board">
              <PlateScene3D sceneId={sceneId} progress={progress} autoRotate={autoRotate} seaLevel={seaLevel} />

              {/* 播放控制 */}
              <div className="pt-controls">
                {playing
                  ? <Btn onClick={pause}><Icon name="player-pause" /> 暂停</Btn>
                  : <Btn variant="coral" onClick={play}><Icon name="player-play" /> {progress >= 1 ? '重新播放' : progress > 0 ? '继续' : '播放'}</Btn>}
                <Btn onClick={replay}><Icon name="refresh" /> 重播</Btn>
                <input className="pt-range" type="range" min={0} max={1} step={0.001} value={progress}
                  onChange={(e) => { setPlaying(false); setProgress(Number(e.target.value)); }} />
                <span className="pt-pct">{Math.round(progress * 100)}%</span>
              </div>

              <div className="pt-sea">
                <span className="pt-sea-label">海平面</span>
                <input className="pt-range pt-sea-range" type="range"
                  min={-1.5} max={2.5} step={0.05} value={seaLevel}
                  onChange={(e) => setSeaLevel(Number(e.target.value))} />
                <span className="pt-sea-val">{seaLevel >= 0 ? '+' : ''}{seaLevel.toFixed(2)}</span>
                <button className="pt-sea-reset" onClick={() => setSeaLevel(0.05)}>归位</button>
              </div>
              <p className="pt-tip">
                <Icon name="hand-finger" size={14} /> 拖「进度条」停在任意时刻讲解 · 拖「海平面」看海侵与海退
              </p>
            </div>
          </div>
        </>
      )}

      {/* ============ 3D 地球 ============ */}
      {mode === 'globe' && (
        <div className="dl">
          <div className="dl-side">
            <div className="dl-side-head"><span>六大板块</span><span className="dl-count">{PLATES.length}</span></div>
            <p className="pt-hint">点击地球上的板块,或点下面的名称查看。</p>
            <ul className="rg-list">
              {PLATES.map((p) => (
                <li key={p.id}>
                  <button className={`rg-item${focus === p.id ? ' on' : ''}`}
                    onClick={() => setFocus(focus === p.id ? null : p.id)}>
                    <span className="rg-dot" style={{ background: p.color }} />{p.name}
                  </button>
                </li>
              ))}
            </ul>
            {focus && (() => { const f = byId(focus); return (
              <div className="rg-facts">
                <div className="rg-facts-row"><span>运动</span><b>{f.facts.move}</b></div>
                <div className="rg-facts-row"><span>边界</span><b>{f.facts.boundary}</b></div>
                <div className="rg-facts-row"><span>说明</span><b>{f.facts.note}</b></div>
              </div>
            ); })()}
            <div className="pt-legend-note">
              <Icon name="bulb" size={15} /> 地球表面由六大板块拼成,板块内部稳定、交界地带多火山地震。
            </div>
          </div>
          <div className="dl-board">
            <Globe3D
              showBelts={showBelts}
              showPlates={showPlates}
              highlight={focus}
              autoRotate={autoRotate}
              onPick={(id) => setFocus(id)}
            />
            <p className="pt-tip">
              <Icon name="hand-finger" size={14} /> 拖动旋转地球 · 滚轮缩放 · 点板块查看名称与边界类型
            </p>
            <p className="pt-source">板块边界数据：Peter Bird PB2002 板块模型（CC BY 4.0）</p>
          </div>
        </div>
      )}

      {/* ============ 板块分布图 ============ */}
      {mode === 'map' && (
        <div className="dl">
          <div className="dl-side">
            <div className="dl-side-head"><span>六大板块</span><span className="dl-count">共 {PLATES.length}</span></div>
            <ul className="rg-list">
              {PLATES.map((p) => (
                <li key={p.id}>
                  <button className={`rg-item${focus === p.id ? ' on' : ''}`} onClick={() => setFocus(focus === p.id ? null : p.id)}>
                    <span className="rg-dot" style={{ background: p.color }} />{p.name}
                  </button>
                </li>
              ))}
            </ul>
            {focus && (() => { const f = byId(focus); return (
              <div className="rg-facts">
                <div className="rg-facts-row"><span>运动</span><b>{f.facts.move}</b></div>
                <div className="rg-facts-row"><span>边界</span><b>{f.facts.boundary}</b></div>
                <div className="rg-facts-row"><span>说明</span><b>{f.facts.note}</b></div>
              </div>
            ); })()}
            {showBelts && (
              <>
                <div className="dl-side-head" style={{ marginTop: 14 }}><span>火山地震带</span></div>
                <div className="rg-facts">
                  <div className="rg-facts-row"><span>位置</span><b>红色虚线为板块俯冲带</b></div>
                  <div className="rg-facts-row"><span>两大带</span><b>环太平洋带、地中海—喜马拉雅带</b></div>
                  <div className="rg-facts-row"><span>原因</span><b>板块交界处地壳活跃,多火山地震</b></div>
                </div>
              </>
            )}
          </div>

          <div className="dl-board">
            <svg viewBox={`0 0 ${W} ${H}`} className="wc-svg" xmlns="http://www.w3.org/2000/svg"
              onClick={clickPlate} style={{ cursor: 'pointer' }}>
              <path d={graticule} className="wc-grat" />
              {RENDER_ORDER.flatMap((id) => zonePolygons(id).map((pts, k) => (
                <polygon key={`${id}-${k}`} points={pts} fill={tint(byId(id).color)}
                  stroke={focus === id ? 'var(--coral)' : 'rgba(44,62,80,0.35)'} strokeWidth={focus === id ? 2 : 0.8} />
              )))}
              {RENDER_ORDER.map((id) => { const q = proj(byId(id).labelAt) as [number, number]; return (
                <text key={`l${id}`} x={q[0]} y={q[1]} textAnchor="middle"
                  style={{ fontSize: 12, fontWeight: 700, fill: 'var(--ink)', paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.9)', strokeWidth: 3, pointerEvents: 'none' }}>{byId(id).name}</text>
              ); })}
              {showBelts && seismicPaths.map((pts, i) => (
                <polyline key={`sz${i}`} points={pts} fill="none"
                  stroke="#E24B4A" strokeWidth={2.4} strokeLinecap="round" strokeDasharray="3 4"
                  opacity={0.92} pointerEvents="none" />
              ))}
              {/* 当前演示场景的实例位置 */}
              {exPos && (
                <g pointerEvents="none">
                  <circle cx={exPos[0]} cy={exPos[1]} r={9} fill="none" stroke="var(--coral)" strokeWidth={2} />
                  <text x={exPos[0] + 13} y={exPos[1] + 4}
                    style={{ fontSize: 12, fontWeight: 700, fill: 'var(--coral)', paintOrder: 'stroke', stroke: '#fff', strokeWidth: 3 }}>
                    {scene.example.split('、')[0]}
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>
      )}

    </div>
  );
}
