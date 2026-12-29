import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { geoDistance } from 'd3-geo';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { WorkbenchQuiz } from '../shared/WorkbenchQuiz';
import { chinaMaritime, countries, height, makeMap, moveCountry, projections, questions, width, type Location, type ProjectionId } from './projectionData';
import './map-projection.css';

const clampLatitude = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));
const coordinate = (value: number, positive: string, negative: string) =>
  Math.abs(value).toFixed(1) + '°' + (value > 0 ? positive : value < 0 ? negative : '');

export function MapProjection() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [id, setId] = useState<ProjectionId>('mercator');
  const [showTissot, setShowTissot] = useState(true);
  const [countryIndex, setCountryIndex] = useState(0);
  const [target, setTarget] = useState<Location>(countries[0].origin);
  const [center, setCenter] = useState<Location>(countries[0].origin);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ pointer: number; x: number; y: number } | null>(null);
  const map = useMemo(() => makeMap(id, center), [id, center]);
  const country = countries[countryIndex];
  const details = projections[id];
  const latitudeLimit = id === 'mercator' ? 85 : 90;
  const silhouette = useMemo(() => map.draw(target === country.origin ? country.geometry
    : moveCountry(country.geometry, country.origin, target)), [country, map, target]);
  const maritime = useMemo(() => country.id === '156' && map.draw(target === country.origin ? chinaMaritime
    : moveCountry(chinaMaritime, country.origin, target)), [country, map, target]);
  const anchor = map.projection(target);
  const magnification = Math.abs(target[1]) === 90 ? '∞' : (1 / Math.cos(target[1] * Math.PI / 180) ** 2).toFixed(2) + '×';
  const lat = coordinate(target[1], 'N', 'S');
  const lon = coordinate(target[0], 'E', 'W');
  const showAnchor = anchor && (id !== 'globe' || geoDistance(center, target) < Math.PI / 2);

  function resetPosition(index = countryIndex) {
    setCountryIndex(index);
    setTarget(countries[index].origin);
    setCenter(countries[index].origin);
  }

  function changeMode(next: typeof mode) {
    if (next === mode) return;
    drag.current = null;
    setDragging(false);
    resetPosition(0);
    setMode(next);
  }

  function svgPoint(event: PointerEvent<SVGSVGElement>) {
    const transform = event.currentTarget.getScreenCTM();
    return transform && new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0 || !anchor || !(event.target instanceof SVGElement)
      || !event.target.closest('[data-country-drag]')) return;
    const point = svgPoint(event);
    if (!point) return;
    drag.current = { pointer: event.pointerId, x: point.x - anchor[0], y: point.y - anchor[1] };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function updateDrag(event: PointerEvent<SVGSVGElement>) {
    const active = drag.current;
    if (active?.pointer !== event.pointerId) return;
    const point = svgPoint(event);
    if (!point) return;
    const [[left, top], [right, bottom]] = map.bounds;
    let projected: Location = [
      Math.max(left + 0.01, Math.min(right - 0.01, point.x - active.x)),
      Math.max(top + 0.01, Math.min(bottom - 0.01, point.y - active.y)),
    ];
    if (id === 'globe' || id === 'polar') {
      const [cx, cy] = map.projection.translate();
      const dx = projected[0] - cx;
      const dy = projected[1] - cy;
      const radius = (bottom - top) / 2 - 0.01;
      const scale = Math.min(1, radius / Math.max(radius, Math.hypot(dx, dy)));
      projected = [cx + dx * scale, cy + dy * scale];
    }
    const location = map.projection.invert?.(projected);
    if (location?.every(Number.isFinite) && Math.abs(location[0]) <= 180 && Math.abs(location[1]) <= 90) {
      setTarget([location[0], clampLatitude(location[1], latitudeLimit)]);
    }
  }

  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointer !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  return (
    <GeoWorkbenchShell mode={mode} onModeChange={changeMode}
      toolbar={<div className="geo-tool-controls" role="group" aria-label="地图投影">
        <select aria-label="选择投影" value={id} onChange={(event) => {
          const next = event.target.value as ProjectionId;
          if (next === 'globe') setCenter(target);
          if (next === 'mercator' && Math.abs(target[1]) > 85) setTarget([target[0], clampLatitude(target[1], 85)]);
          setId(next);
        }}>
          {Object.entries(projections).map(([value, item]) => <option value={value} key={value}>{item.name}</option>)}
        </select>
        <ControlButton pressed={showTissot} onClick={() => setShowTissot(!showTissot)}>蒂索变形椭圆</ControlButton>
      </div>}
      sidePanel={mode === 'practice' ? <WorkbenchQuiz questions={questions} /> : <>
        <h2 className="geo-tool-heading">{details.name}</h2>
        <div className="projection-meta">{details.english} · {details.property}</div>
        <p>{details.detail}</p>
        <label className="geo-tool-controls geo-lab-select">真实面积对比
          <select value={countryIndex} onChange={(event) => resetPosition(Number(event.target.value))}>
            {countries.map(({ id, name }, index) => <option key={id} value={index}>{name}</option>)}
          </select>
        </label>
        <dl className="geo-tool-facts" aria-live={dragging ? 'off' : 'polite'}>
          <dt>真实面积</dt><dd>{(country.area / 1e4).toFixed(4)} 万 km²</dd>
          <dt>移动后中心</dt><dd>{lat} · {lon}</dd>
          <dt>墨卡托局部面积倍率</dt><dd>{magnification}</dd>
        </dl>
        <p className="geo-map-note">倍率按中心纬度 φ 计算（1 / cos²φ）。橙色轮廓作球面刚体旋转，真实面积保持不变。面积为常用参考统计值。</p>
        <div className="geo-tool-controls">
          <ControlButton onClick={() => setTarget([target[0], 0])}>移到赤道</ControlButton>
          <ControlButton onClick={() => resetPosition()}>返回原位</ControlButton>
          {id === 'globe' && <ControlButton onClick={() => setCenter(target)}>对准轮廓</ControlButton>}
        </div>
      </>}
      bottomBar={mode === 'demo' && <div className="geo-tool-controls">
        <ControlRange label="目标纬度" min={-latitudeLimit} max={latitudeLimit} step={0.1} value={target[1]} text={lat}
          onChange={(value) => setTarget([target[0], value])} />
        <ControlRange label="目标经度" min={-180} max={180} step={0.1} value={target[0]} text={lon}
          onChange={(value) => setTarget([value, target[1]])} />
      </div>}
      legend={<div className="geo-tool-key">
        <span><i className="geo-tool-swatch" style={{ background: '#b34920' }} />拖动橙色轮廓</span>
        {showTissot && <span><i className="geo-tool-swatch" style={{ background: '#763c89' }} />等半径地表圆（4°）</span>}
      </div>}>
      <div className="geo-lab-stage" data-scene="land">
        <div className="geo-lab-view projection-view">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={details.name + '世界地图'}
            data-dragging={dragging} onPointerDown={startDrag} onPointerMove={updateDrag} onPointerUp={endDrag}
            onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
            <path className="projection-ocean" d={map.outline} />
            <path className="projection-land" d={map.land} />
            <path className="projection-grid" d={map.grid} />
            <path className="projection-borders" d={map.borders} />
            <path className="projection-borders" d={map.chinaBorder} />
            <path className="projection-borders projection-maritime" d={map.chinaMarkers} />
            <path className="projection-equator" d={map.equator} />
            <path className="projection-outline" d={map.outline} />
            {showTissot && <path className="projection-tissot" d={map.indicatrices} />}
            <g data-country-drag="">
              <path className="projection-country" d={silhouette} />
              {maritime && <path className="projection-country projection-maritime" d={maritime} />}
              {showAnchor && <circle className="projection-anchor" cx={anchor[0]} cy={anchor[1]} r="5" />}
            </g>
          </svg>
        </div>
      </div>
    </GeoWorkbenchShell>
  );
}
