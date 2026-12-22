import { useEffect, useMemo, useRef, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { Icon } from '../../../app/ui';

const W = 1000, H = 500;

/** 解析 UTC 偏移为小时数(支持半小时/45分钟) */
function offsetHours(utc: string | number): number {
  if (typeof utc === 'number') return utc;
  const m = String(utc).match(/UTC([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  const sign = m[1] === '+' ? 1 : -1;
  const h = parseInt(m[2], 10);
  const min = m[3] ? parseInt(m[3], 10) : 0;
  return sign * (h + min / 60);
}
function offsetText(h: number): string {
  if (h === 0) return 'UTC';
  const s = h > 0 ? '+' : '-';
  return `UTC${s}${Math.abs(h).toFixed(h % 1 === 0 ? 0 : 2).replace(/\.?0+$/, '')}`;
}
function tzColor(h: number): string {
  const hue = 250 - (h + 12) * 9.5; // -12→蓝色, 0→绿, +12→红橙
  return `hsl(${hue}, 62%, 58%)`;
}
/** 某时区偏移下的当前本地时间(实时) */
function zoneTime(utc: number): string {
  try {
    const now = new Date(Date.now() + utc * 3600 * 1000);
    return now.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch { return ''; }
}
// 主要城市标记(对齐交互式时区地图的城市点)
const MAJOR_CITIES: { n: string; ll: [number, number] }[] = [
  { n: '北京', ll: [116.4, 39.9] }, { n: '东京', ll: [139.7, 35.7] },
  { n: '伦敦', ll: [-0.1, 51.5] }, { n: '纽约', ll: [-74, 40.7] },
  { n: '悉尼', ll: [151.2, -33.9] }, { n: '迪拜', ll: [55.3, 25.3] },
  { n: '莫斯科', ll: [37.6, 55.8] }, { n: '孟买', ll: [72.8, 19.1] },
];

interface TzZone { id: string; name: string; utc: number; d: string; }
type TimezoneFeatures = FeatureCollection<Geometry, {
  utc_format?: string | number;
  zone?: string | number;
  tz_name1st?: string;
  name?: string;
} | null>;
type CountriesTopology = Topology<{ countries: GeometryCollection }>;

export function WorldTimezones() {
  const [zones, setZones] = useState<TzZone[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<{ name: string; utc: number; time: string } | null>(null);
  const [hover, setHover] = useState<{ utc: number; time: string } | null>(null);
  const [sound, setSound] = useState(true);
  const boardRef = useRef<SVGSVGElement | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const base = import.meta.env.BASE_URL;

  useEffect(() => {
    let on = true;
    Promise.all([
      fetch(base + 'content/geography/world-countries/timezones.geojson').then((r) => r.json()),
      fetch(base + 'content/geography/world-countries/world-topo.json').then((r) => r.json()),
    ]).then(([tzGeo, topo]: [TimezoneFeatures, CountriesTopology]) => {
      if (!on) return;
      try {
        const projection = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' });
        const path = geoPath(projection);
        const tz: TzZone[] = [];
        for (const f of tzGeo.features) {
          const d = path(f) ?? '';
          if (!d) continue;
          const p = f.properties || {};
          const raw = p.utc_format ?? p.zone ?? 0;
          tz.push({ id: String(f.id ?? tz.length), name: p.tz_name1st ?? p.name ?? '未知时区', utc: offsetHours(raw), d });
        }
        const feats = feature(topo, topo.objects.countries).features;
        const ctry = feats.map((f) => path(f) ?? '').filter(Boolean);
        setZones(tz); setCountries(ctry);
      } catch { /* ignore */ }
      setLoading(false);
    }).catch(() => { if (on) setLoading(false); });
    return () => { on = false; };
  }, [base]);

  function beep(freq: number) {
    if (!sound) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audio.current ?? (audio.current = new Ctx());
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.05, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
      o.start(); o.stop(ctx.currentTime + 0.1);
    } catch { /* audio */ }
  }

  function pick(z: TzZone) { setSel({ name: z.name, utc: z.utc, time: zoneTime(z.utc) }); beep(660); }

  function onHover(z: TzZone | null) {
    setHover(z ? { utc: z.utc, time: zoneTime(z.utc) } : null);
  }

  const graticule = useMemo(() => {
    const projection = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' });
    const lines: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let lon = -180; lon <= 180; lon += 15) {
      const a = projection([lon, 70]) as [number, number];
      const b = projection([lon, -70]) as [number, number];
      lines.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
    }
    return lines;
  }, []);

  const cityDots = useMemo(() => {
    const projection = geoNaturalEarth1().fitSize([W, H], { type: 'Sphere' });
    return MAJOR_CITIES.map((c) => {
      const p = projection(c.ll) as [number, number];
      return { n: c.n, x: p[0], y: p[1] };
    });
  }, []);

  if (loading) return <div className="hc-loading">时区数据加载中…</div>;

  return (
    <div className="tool-wrap">
      <div className="tool-bar">
        <span className="wc-count">全球时区 · 真实时区划分(含半小时/45分钟时区)</span>
        <div style={{ flex: 1 }} />
        <button className={`tg${sound ? ' on' : ''}`} onClick={() => setSound((s) => !s)}>
          <Icon name={sound ? 'volume' : 'volume-off'} size={16} /> 音效
        </button>
      </div>

      <div className="tz-board">
        <svg ref={boardRef} viewBox={`0 0 ${W} ${H}`} className="tz-svg" xmlns="http://www.w3.org/2000/svg">
          {/* 时区多边形(点击/悬停直接绑在路径上) */}
          {zones.map((z) => (
            <path key={z.id} d={z.d} fill={tzColor(z.utc)} opacity={0.78} stroke="rgba(44,62,80,0.25)" strokeWidth={0.5}
              style={{ cursor: 'pointer' }} onClick={() => pick(z)} onMouseEnter={() => onHover(z)} onMouseLeave={() => onHover(null)} />
          ))}
          {/* 国家边界 */}
          {countries.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={0.6} />
          ))}
          {/* 每15°经线 */}
          {graticule.map((g, i) => (
            <line key={i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="rgba(0,0,0,0.18)" strokeWidth={0.5} strokeDasharray="3 3" />
          ))}
          {/* 悬停提示 */}
          {hover && (
            <text x={W - 14} y={24} textAnchor="end" className="tz-hover">{offsetText(hover.utc)} · {hover.time}</text>
          )}
          {/* 主要城市标记 */}
          {cityDots.map((c, i) => (
            <g key={i}>
              <circle cx={c.x} cy={c.y} r={3.2} fill="var(--ink)" stroke="#fff" strokeWidth={1} />
              <text x={c.x + 5} y={c.y + 3} fontSize={11} fill="var(--ink)" style={{ paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.9)', strokeWidth: 2.5 }}>{c.n}</text>
            </g>
          ))}
        </svg>
      </div>

      <div className="tz-info">
        {sel ? (
          <span className="tz-lon">时区 <b>{offsetText(sel.utc)}</b> <span style={{ color: 'var(--ink-soft)', fontSize: 13 }}>({sel.name})</span> · 当前时间 <b>{sel.time}</b></span>
        ) : (
          <span className="tz-hint"><Icon name="hand-finger" size={16} /> 点一下地图，看看这个位置的时区和当前时间</span>
        )}
      </div>

      <div className="tz-note">
        <b>说明：</b>本图采用真实世界时区划分（来源：Natural Earth 时区矢量数据）。
        各国实际时区按政治/行政边界确定，与纯经度(每15°一小时)不同——例如<b>中国统一为 UTC+8（东八区）</b>，
        印度 UTC+5:30、尼泊尔 UTC+5:45、澳大利亚等多为半小时或45分钟时区。
      </div>
    </div>
  );
}
