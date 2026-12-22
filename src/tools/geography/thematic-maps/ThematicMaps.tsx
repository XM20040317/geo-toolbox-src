import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoPath } from 'd3-geo';
import { ensureWinding } from '../../../primitives/drag-label/geo';
import { buildProjection } from '../../../primitives/drag-label/projection';
import type { FeatureMap } from '../../../primitives/drag-label/types';
import { LAYERS, HUMAN_ORDER, NATURAL_ORDER, TEMP_PRESETS, tempHit } from './thematic-data';
import type { Line, Zone } from './thematic-data';
import { LAYER_INFO } from './facts';

const MAP_URL = import.meta.env.BASE_URL + 'content/geography/china-provinces/map.json';
const W = 800, H = 600;

// 柔和实色:把专题色向奶油底色混合,得到不透明实色(上层干净盖下层,绝不透叠)
function tint(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const k = 0.45, mix = (c: number, d: number) => Math.round(c * (1 - k) + d * k);
  return `rgb(${mix(r, 0xF4)}, ${mix(g, 0xED)}, ${mix(b, 0xD9)})`;
}

export function ThematicMaps() {
  const [geo, setGeo] = useState<FeatureMap | null>(null);
  const [cat, setCat] = useState<'natural' | 'human'>('natural');
  const [layer, setLayer] = useState<string>('relief');
  const [tempTab, setTempTab] = useState<'jan' | 'jul'>('jan');
  const [focus, setFocus] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const boardRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => { let on = true; fetch(MAP_URL).then((r) => r.json()).then((d) => { if (on) setGeo(d as FeatureMap); }).catch(() => {}); return () => { on = false; }; }, []);

  const wound = useMemo(() => (geo ? ensureWinding(geo) : null), [geo]);
  const proj = useMemo(() => (wound ? buildProjection(wound, W, H) : null), [wound]);
  const pathGen = useMemo(() => (proj ? geoPath(proj) : null), [proj]);

  // 分类切换时确保图层属于该分类
  const activeOrder = cat === 'natural' ? NATURAL_ORDER : HUMAN_ORDER;
  const curId = activeOrder.includes(layer) ? layer : activeOrder[0];
  const cur = LAYERS[curId];
  const info = LAYER_INFO[curId];
  const isTemp = curId === 'temp';

  // 解析实际渲染数据
  const zones: Zone[] = useMemo(() => {
    if (isTemp) return TEMP_PRESETS.find((t) => t.id === tempTab)!.zones;
    return cur.zones ?? [];
  }, [isTemp, tempTab, cur]);
  const lines: Line[] = useMemo(() => {
    if (isTemp) return TEMP_PRESETS.find((t) => t.id === tempTab)!.lines;
    return cur.lines ?? [];
  }, [isTemp, tempTab, cur]);
  const renderOrder: string[] = useMemo(() => {
    if (isTemp) return TEMP_PRESETS.find((t) => t.id === tempTab)!.order;
    return zones.map((z) => z.id);
  }, [isTemp, tempTab, zones]);
  const legend = useMemo(() => {
    if (isTemp) return TEMP_PRESETS.find((t) => t.id === tempTab)!.legend;
    return cur.legend ?? [];
  }, [isTemp, tempTab, cur]);

  const getById = useCallback((id: string): Zone | undefined => zones.find((z) => z.id === id), [zones]);
  const getLineById = useCallback((id: string): Line | undefined => lines.find((l) => l.id === id), [lines]);

  // 坐标命中
  const latlonAt = useCallback((clientX: number, clientY: number): [number, number] | null => {
    const svg = boardRef.current; if (!svg || !proj) return null;
    const pt = svg.createSVGPoint(); pt.x = clientX; pt.y = clientY;
    const ctm = svg.getScreenCTM(); if (!ctm) return null;
    const p = pt.matrixTransform(ctm.inverse());
    const ll = proj.invert?.([p.x, p.y]); return ll ? [ll[0], ll[1]] : null;
  }, [proj]);

  const hit = useCallback((lon: number, lat: number): string | null => {
    // 折线命中型图层(山脉/河流/铁路)
    if (cur.hitLines && lines.length > 0) {
      let best: string | null = null, bd = Infinity;
      for (const l of lines) {
        for (const [x, y] of l.pts) {
          const d = (x - lon) ** 2 + (y - lat) ** 2;
          if (d < bd) { bd = d; best = l.id; }
        }
      }
      return bd < 2.4 ? best : null;
    }
    // 气温专题:按当前月份(1月/7月)命中,上层(更具体)优先
    if (curId === 'temp') return tempHit(lon, lat, tempTab);
    // 区域命中
    return cur.hit(lon, lat);
  }, [cur, curId, tempTab, lines]);

  const onTap = useCallback((clientX: number, clientY: number) => {
    const ll = latlonAt(clientX, clientY); if (!ll) return;
    setFocus(hit(ll[0], ll[1]));
  }, [latlonAt, hit]);

  const onHover = useCallback((clientX: number, clientY: number) => {
    const ll = latlonAt(clientX, clientY); if (!ll) return;
    setHover(hit(ll[0], ll[1]));
  }, [latlonAt, hit]);

  const changeCat = useCallback((c: 'natural' | 'human') => {
    setCat(c);
    const order = c === 'natural' ? NATURAL_ORDER : HUMAN_ORDER;
    setLayer(order[0]);
    setFocus(null); setHover(null);
  }, []);

  const changeLayer = useCallback((id: string) => {
    setLayer(id);
    setTempTab('jan');
    setFocus(null); setHover(null);
  }, []);

  if (!geo || !wound || !pathGen || !proj) return <div className="hc-loading">地图加载中…</div>;

  // 多环支持:每个环转成一个 points 字符串(真实数据可能是多个不相连多边形)
  const zonePointSets = (z: Zone): string[] => {
    const rings = z.rings ?? (z.ring ? [z.ring] : []);
    return rings.map((ring) => ring
      .map(([lon, lat]) => { const p = proj([lon, lat]) as [number, number]; return `${p[0].toFixed(1)},${p[1].toFixed(1)}`; })
      .join(' '));
  };
  const chinaPath = wound.features.map((f) => pathGen(f) ?? '').join(' ');
  const projPts = (pts: [number, number][]) => pts
    .map(([lon, lat]) => { const p = proj([lon, lat]) as [number, number]; return `${p[0].toFixed(1)},${p[1].toFixed(1)}`; })
    .join(' ');

  const isChoropleth = cur.kind === 'choropleth';
  const isLineLayer = !!cur.hitLines;
  const isImage = cur.kind === 'image';
  const focusZone = focus ? getById(focus) : undefined;
  const focusLine = focus ? getLineById(focus) : undefined;
  const hoverLine = isLineLayer && hover ? getLineById(hover) : undefined;

  return (
    <div className="tool-wrap">
      <div className="tool-bar">
        <span className="tm-cat-label">专题图</span>
        <select className="tm-select" value={cat} onChange={(e) => changeCat(e.target.value as 'natural' | 'human')}>
          <option value="natural">自然地理</option>
          <option value="human">人文地理</option>
        </select>
        <select className="tm-select tm-select-map" value={curId} onChange={(e) => changeLayer(e.target.value)}>
          {activeOrder.map((id) => <option key={id} value={id}>{LAYERS[id].title}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <span className="tool-progress">点击地图查看</span>
      </div>

      {isTemp && (
        <div className="tool-bar" style={{ marginTop: -6 }}>
          <div className="seg">
            {TEMP_PRESETS.map((t) => (
              <button key={t.id} className={tempTab === t.id ? 'on' : ''}
                onClick={() => { setTempTab(t.id); setFocus(null); setHover(null); }}>{t.name}</button>
            ))}
          </div>
        </div>
      )}

      {isImage ? (
        <div className="tm-img-board">
          <img src={import.meta.env.BASE_URL + cur.image} alt={cur.title} />
          <p className="tm-img-note">{cur.intro}</p>
        </div>
      ) : (
      <div className="dl">
        <div className="tm-side">
          <div className="dl-side-head">
            <span>{cur.title}{isTemp ? `(${tempTab === 'jan' ? '1月' : '7月'})` : ''}</span>
            <span className="dl-count">速查</span>
          </div>
          <p className="tm-intro">{isTemp ? TEMP_PRESETS.find((t) => t.id === tempTab)!.intro : cur.intro}</p>

          {legend.length > 0 && (
            <div className="tm-legend">
              {legend.map((lg) => (
                <div className="tm-legend-row" key={lg.label}>
                  <span className="tm-swatch" style={{ background: lg.color }} />
                  <span>{lg.label}</span>
                </div>
              ))}
            </div>
          )}

          {isLineLayer && (
            <ul className="tm-mlist">
              {lines.map((l) => (
                <li key={l.id} className={focus === l.id ? 'on' : ''}>
                  <span className="tm-mline" />{l.name}
                </li>
              ))}
            </ul>
          )}

          <div className="tm-card">
            {focus ? (
              focusZone || focusLine ? (
                <>
                  <div className="tm-card-title">
                    <span className="tm-dot" style={{ background: focusZone?.color ?? 'var(--ink-soft)' }} />
                    {focusZone?.name ?? focusLine?.name ?? '未识别'}
                    {focusZone?.value && <em>{focusZone.value}</em>}
                  </div>
                  {focusZone?.facts && <p className="tm-card-text">{focusZone.facts}</p>}
                  {focusLine && <p className="tm-card-text">点击的要素:{focusLine.name}。{cur.title}图中该线反映要素的空间分布。</p>}
                </>
              ) : (
                <p className="tm-card-text muted">该处未匹配到专题要素,试试点击色块或线条。</p>
              )
            ) : (
              <p className="tm-card-text muted">点击地图上的色块或线条,查看对应速查说明。</p>
            )}
          </div>

          <div className="tm-key">
            <b>{info.key}</b>
            <ul>
              {info.points.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          </div>
        </div>

        <div className="dl-board">
          <svg ref={boardRef} className="dl-map" viewBox={`0 0 ${W} ${H}`}
            onPointerDown={(e) => { e.preventDefault(); onTap(e.clientX, e.clientY); }}
            onPointerMove={(e) => onHover(e.clientX, e.clientY)}
            onPointerLeave={() => setHover(null)}
            xmlns="http://www.w3.org/2000/svg">
            <defs><clipPath id="tm-clip"><path d={chinaPath} /></clipPath></defs>
            {wound.features.map((f) => <path key={f.properties.id} d={pathGen(f) ?? ''} fill="rgba(44,62,80,0.05)" stroke="var(--ink-faint)" strokeWidth={0.6} />)}

            {/* 分级设色多边形:裁剪到国界内 */}
            {isChoropleth && (
              <g clipPath="url(#tm-clip)">
                {renderOrder.map((id) => {
                  const z = getById(id); if (!z) return null;
                  const sets = zonePointSets(z);
                  return <g key={z.id}>{sets.map((p, i) => <polygon key={i} points={p} fill={tint(z.color)} />)}</g>;
                })}
              </g>
            )}
            {/* 实色之上描省界 */}
            {isChoropleth && (
              <g clipPath="url(#tm-clip)" pointerEvents="none">
                {wound.features.map((f) => <path key={`b${f.properties.id}`} d={pathGen(f) ?? ''} fill="none" stroke="rgba(44,62,80,0.18)" strokeWidth={0.5} />)}
              </g>
            )}

            {/* 等值线 / 分界 / 山脉 / 河流 / 铁路线 */}
            <g pointerEvents="none" fill="none" stroke="var(--ink)" strokeWidth={1.8} strokeOpacity={0.62} strokeLinejoin="round" strokeLinecap="round">
              {lines.map((l) => (
                <polyline key={l.id} points={projPts(l.pts)} strokeDasharray={l.dash ? '6 4' : undefined} clipPath={isChoropleth ? 'url(#tm-clip)' : undefined} />
              ))}
            </g>

            {/* 线名称标注 */}
            {lines.filter((l) => l.name && l.labelAt).map((l) => { const p = proj(l.labelAt!) as [number, number]; return (
              <text key={`ln${l.id}`} x={p[0]} y={p[1]} textAnchor="middle"
                style={{ fontSize: 11, fill: 'var(--ink-soft)', paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.85)', strokeWidth: 3 }}>{l.name}</text>
            ); })}

            {/* 点击高亮:色块用画家算法 */}
            {focus && isChoropleth && focusZone && (
              <>
                <defs>
                  <mask id="tm-hl">
                    {zonePointSets(focusZone).map((p, i) => <polygon key={`f${i}`} points={p} fill="#fff" />)}
                    {renderOrder.slice(renderOrder.indexOf(focusZone.id) + 1).map((id) => {
                      const z = getById(id); return z ? <g key={id}>{zonePointSets(z).map((p, i) => <polygon key={i} points={p} fill="#000" />)}</g> : null;
                    })}
                  </mask>
                </defs>
                <g clipPath="url(#tm-clip)">
                  <rect x={0} y={0} width={W} height={H} fill="rgba(255,107,107,0.30)" mask="url(#tm-hl)" />
                </g>
              </>
            )}

            {/* 线条图层命中高亮(山脉/河流/铁路) */}
            {isLineLayer && focusLine && (
              <polyline points={projPts(focusLine.pts)} fill="none" stroke="#E24B4A" strokeWidth={3.4} strokeLinecap="round" pointerEvents="none" />
            )}
            {isLineLayer && hoverLine && focusLine?.id !== hoverLine.id && (
              <polyline points={projPts(hoverLine.pts)} fill="none" stroke="rgba(226,75,74,0.55)" strokeWidth={2.8} strokeLinecap="round" pointerEvents="none" />
            )}
          </svg>
        </div>
      </div>
      )}
      {cur.source && <p className="tm-source">{cur.source}</p>}
    </div>
  );
}
