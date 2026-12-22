import { useEffect, useRef, useState } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { Btn, Icon } from '../../../app/ui';
import { load, save } from '../../../core/storage';

const KEY = 'hc.world-countries';
const W = 1000, H = 500;

type Mode = 'present' | 'practice';

interface CountryData { n: string; c: string; a2?: string; en?: string; }
type CountryMap = Record<string, CountryData>;
type CountriesTopology = Topology<{ countries: GeometryCollection }>;
type ChinaBoundaries = FeatureCollection<Geometry, { kind?: string } | null>;

interface CountryPath {
  idx: number;
  id: string;
  d: string;
  n: string; c: string; a2: string; en: string;
  mapped: boolean;
}

function pickTarget(mapped: CountryPath[]): string | null {
  if (!mapped.length) return null;
  return mapped[Math.floor(Math.random() * mapped.length)].id;
}

export function WorldCountries() {
  const init = load<{ sound?: boolean }>(KEY, {});
  const [mode, setMode] = useState<Mode>('present');
  const [sound, setSound] = useState(init.sound ?? true);
  const [paths, setPaths] = useState<CountryPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [selId, setSelId] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [clickedId, setClickedId] = useState<string | null>(null);
  const [result, setResult] = useState<boolean | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [china, setChina] = useState<{ land: string; sect: string } | null>(null);
  const audio = useRef<AudioContext | null>(null);

  const mapped = paths.filter((p) => p.mapped);
  const sel = paths.find((p) => p.id === selId) ?? null;

  useEffect(() => {
    let on = true;
    const base = import.meta.env.BASE_URL;
    Promise.all([
      fetch(base + 'content/geography/world-countries/world-topo.json').then((r) => r.json()),
      fetch(base + 'content/geography/world-countries/country-data.json').then((r) => r.json()),
      fetch(base + 'content/geography/world-countries/china-standard.json').then((r) => r.json()),
    ]).then(([topo, cd, cn]: [CountriesTopology, CountryMap, ChinaBoundaries]) => {
      if (!on) return;
      try {
        const feats = feature(topo, topo.objects.countries).features;
        const projection = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' });
        const path = geoPath(projection);
        const list: CountryPath[] = [];
        for (const f of feats) {
          const id = String(f.id ?? '');
          // 中国(156)与台湾(158)改用中国标准国界绘制,避免国界不符
          if (id === '156' || id === '158') continue;
          const d = path(f) ?? '';
          if (!d) continue;
          const data = cd[id];
          list.push({
            idx: list.length, id, d,
            n: data?.n ?? '', c: data?.c ?? '', a2: data?.a2 ?? '', en: data?.en ?? '',
            mapped: !!data,
          });
        }
        setPaths(list);

        // 中国标准国界(含台湾及南海诸岛)
        if (cn?.features) {
          const landF = cn.features.find((f) => f.properties?.kind === 'land');
          const sectF = cn.features.find((f) => f.properties?.kind === 'sect');
          setChina({
            land: landF ? (path(landF) ?? '') : '',
            sect: sectF ? (path(sectF) ?? '') : '',
          });
        }
      } catch { /* 数据异常时保持空 */ }
      setLoading(false);
    }).catch(() => { if (on) setLoading(false); });
    return () => { on = false; };
  }, []);

  function beep(freq: number, dur = 0.1) {
    if (!sound) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audio.current ?? (audio.current = new Ctx());
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.06, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch { /* audio unavailable */ }
  }

  function flag(a2: string) {
    if (!a2) return '🏳️';
    return a2.toUpperCase().split('').map((ch) => String.fromCodePoint(127397 + ch.charCodeAt(0))).join('');
  }

  function chooseMode(m: Mode) {
    if (m === mode) return;
    setMode(m); setSelId(null); setTarget(null); setClickedId(null); setResult(null);
  }

  function startPractice() {
    setTarget(pickTarget(mapped)); setClickedId(null); setResult(null); setScore({ right: 0, total: 0 });
  }

  function next() {
    setTarget(pickTarget(mapped)); setClickedId(null); setResult(null);
  }

  function onCountryClick(id: string) {
    if (!paths.some((p) => p.id === id && p.mapped)) return;
    if (mode === 'present') { setSelId(id); return; }
    if (result !== null || !target) return;
    setClickedId(id);
    const ok = id === target;
    setResult(ok);
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
    if (ok) { beep(880, 0.1); window.setTimeout(() => beep(1175, 0.14), 90); } else beep(200, 0.16);
  }

  function fillFor(p: CountryPath): string {
    if (!p.mapped) return '#C9D5DF';                 // 未收录国家：浅灰
    if (mode === 'present') return p.id === selId ? 'var(--coral)' : '#F4EDDB';
    if (result !== null) {
      if (p.id === target) return 'var(--green)';
      if (p.id === clickedId) return '#E24B4A';
      return '#F4EDDB';
    }
    return '#F4EDDB';
  }

  function strokeFor(p: CountryPath): string {
    if (mode === 'present' && p.id === selId) return 'var(--navy)';
    if (mode === 'practice' && result !== null && (p.id === target || p.id === clickedId)) return 'var(--navy)';
    return '#FFFFFF';
  }

  if (loading) return <div className="hc-loading">地图加载中…</div>;

  // 中国(含台湾)的填色:与其它国家同一套高亮规则
  const chinaFill = (() => {
    if (mode === 'present') return selId === '156' ? 'var(--coral)' : '#F4EDDB';
    if (result !== null) {
      if (target === '156') return 'var(--green)';
      if (clickedId === '156') return '#E24B4A';
    }
    return '#F4EDDB';
  })();

  const targetInfo = target ? mapped.find((p) => p.id === target) : null;
  const graticule = geoGraticule10();

  return (
    <div className="tool-wrap">
      <div className="tool-bar">
        <div className="seg">
          <button className={mode === 'present' ? 'on' : ''} onClick={() => chooseMode('present')}>认识国家</button>
          <button className={mode === 'practice' ? 'on' : ''} onClick={() => chooseMode('practice')}>练习</button>
        </div>
        {mode === 'present' ? (
          <span className="wc-count">已收录 {mapped.length} 个国家 / 地区</span>
        ) : (
          <>
            {targetInfo ? <span className="wc-target">请点击:<b>{targetInfo.n}</b></span> : null}
            {result !== null && <span className={`wc-result ${result ? 'ok' : 'no'}`}>{result ? '✓ 正确' : '✗ 再想想'}</span>}
            <span className="wc-score">得分 {score.right} / {score.total}</span>
          </>
        )}
        <div style={{ flex: 1 }} />
        {mode === 'practice' && !target && <Btn variant="coral" onClick={startPractice}><Icon name="player-play" /> 开始练习</Btn>}
        {mode === 'practice' && target && result !== null && <Btn variant="coral" onClick={next}><Icon name="refresh" /> 下一题</Btn>}
        <button className={`tg${sound ? ' on' : ''}`} onClick={() => setSound((s) => { const v = !s; save(KEY, { sound: v }); return v; })}>
          <Icon name={sound ? 'volume' : 'volume-off'} size={16} /> 音效
        </button>
      </div>

      <div className="wc-board">
        <svg viewBox={`0 0 ${W} ${H}`} className="wc-svg" xmlns="http://www.w3.org/2000/svg">
          <path d={geoPath(geoNaturalEarth1())(graticule) ?? ''} className="wc-grat" />
          {paths.map((p) => (
            <path
              key={p.id || 'x' + p.idx}
              d={p.d}
              fill={fillFor(p)}
              stroke={strokeFor(p)}
              strokeWidth={p.mapped ? 0.7 : 0.4}
              className={p.mapped ? 'wc-c' : 'wc-x'}
              data-id={p.id}
              data-name={p.n}
              onClick={() => onCountryClick(p.id)}
            />
          ))}

          {/* 中国 · 采用国家标准地图国界(含台湾及南海诸岛) */}
          {china?.land && (
            <path
              d={china.land}
              fill={chinaFill}
              stroke="#FFFFFF"
              strokeWidth={0.7}
              className="wc-c"
              data-id="156"
              data-name="中国"
              onClick={() => onCountryClick('156')}
            />
          )}
          {/* 南海诸岛(九段线) */}
          {china?.sect && (
            <path d={china.sect} fill="none" stroke="var(--ink)" strokeWidth={0.9}
              strokeDasharray="3 2" opacity={0.75} pointerEvents="none" />
          )}
        </svg>
      </div>

      {mode === 'present' && (
        <div className="wc-card">
          {sel ? (
            <>
              <div className="wc-flag">{flag(sel.a2)}</div>
              <div className="wc-meta">
                <div className="wc-name">{sel.n}</div>
                <div className="wc-sub">首都 <b>{sel.c}</b>{sel.en ? ` · ${sel.en}` : ''}</div>
              </div>
            </>
          ) : (
            <div className="wc-hint"><Icon name="hand-finger" size={18} /> 点一个国家，看看它的名字、首都和国旗</div>
          )}
        </div>
      )}
      {mode === 'practice' && target && result === null && (
        <div className="wc-hint-bar">在地图上找到并点击 <b>{targetInfo?.n}</b></div>
      )}
    </div>
  );
}
