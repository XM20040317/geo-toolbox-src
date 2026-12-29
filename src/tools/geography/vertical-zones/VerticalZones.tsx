import { useMemo, useState } from 'react';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { WorkbenchQuiz } from '../shared/WorkbenchQuiz';
import { MountainScene } from './MountainScene';
import { biomes, model, questions, sites, type Profile, type Settings } from './zoneModel';
import './vertical-zones.css';

const meters = (value: number) => Math.round(value).toLocaleString('zh-CN') + ' m';
const latitudeLabel = (latitude: number) => Math.abs(latitude).toFixed(1).replace(/\.0$/, '') + '°'
  + (latitude === 0 ? '' : latitude > 0 ? 'N' : 'S');

function ProfileChart({ north, south, peak }: { north: Profile; south: Profile; peak: number }) {
  const axisTop = Math.ceil(peak / 1000) * 1000;
  const y = (alt: number) => 174 - 148 * alt / axisTop;
  const levels = Array.from({ length: 5 }, (_, i) => i * axisTop / 4);
  return <svg viewBox="0 0 310 200" className="zone-chart" role="img" aria-label="同一海拔标尺上的北坡、南坡自然带剖面">
    {levels.map((level) => <g key={level}>
      <line x1="51" y1={y(level)} x2="291" y2={y(level)} className="zone-chart-grid" />
      <text x="46" y={y(level) + 4} textAnchor="end">{Math.round(level)}</text>
    </g>)}
    <text x="45" y="15" textAnchor="end">m</text>
    {([{ x: 73, name: '北坡', slope: north }, { x: 193, name: '南坡', slope: south }]).map(({ x, name, slope }) => (
      <g key={name}>
        {slope.bands.map(({ low, high, biome }) => <rect key={low} x={x} y={y(high)}
          width="77" height={y(low) - y(high)} fill={biomes[biome].color}>
          <title>{biomes[biome].name + ' ' + meters(low) + ' – ' + meters(high)}</title>
        </rect>)}
        <rect x={x} y={y(peak)} width="77" height={y(slope.base) - y(peak)} fill="none" className="zone-chart-frame" />
        {!slope.dry && slope.treeline >= slope.base && slope.treeline <= peak
          && <line x1={x - 6} x2={x + 83} y1={y(slope.treeline)} y2={y(slope.treeline)} className="zone-tree-mark" />}
        {slope.snowline <= peak && <line x1={x - 6} x2={x + 83} y1={y(slope.snowline)} y2={y(slope.snowline)} className="zone-snow-mark" />}
        <text x={x + 38.5} y="193" textAnchor="middle">{name}</text>
      </g>
    ))}
  </svg>;
}

export function VerticalZones() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [siteIndex, setSiteIndex] = useState(0);
  const [settings, setSettings] = useState<Settings>(sites[0].settings);
  const site = sites[siteIndex];
  const { north, south } = useMemo(() => model(settings, site), [settings, site]);
  const { peak, latitude, moisture, windward } = settings;
  const visibleBiomes = [...new Set([...north.bands, ...south.bands].map(({ biome }) => biome))].sort((a, b) => a - b);
  const slopes = [north, south];
  const snowText = (slope: Profile) => slope.snowline > peak ? '高于山顶' : meters(slope.snowline);
  const treeText = (slope: Profile) => slope.dry || slope.treeline < slope.base ? '—' : slope.treeline > peak ? '高于山顶' : meters(slope.treeline);

  return (
    <GeoWorkbenchShell mode={mode} onModeChange={setMode}
      toolbar={<div className="geo-tool-controls">
        <select aria-label="山地预设" value={siteIndex} onChange={(event) => {
          const index = Number(event.target.value);
          setSiteIndex(index);
          setSettings(sites[index].settings);
        }}>
          {sites.map(({ name }, i) => <option value={i} key={name}>{name}</option>)}
        </select>
        <ControlButton pressed={windward === 'north'} onClick={() => setSettings({ ...settings, windward: 'north' })}>北坡迎风</ControlButton>
        <ControlButton pressed={windward === 'south'} onClick={() => setSettings({ ...settings, windward: 'south' })}>南坡迎风</ControlButton>
      </div>}
      sidePanel={mode === 'practice' ? <WorkbenchQuiz questions={questions} /> : <>
        <h2 className="geo-tool-heading">{site.name} · 双坡带谱</h2>
        <ProfileChart north={north} south={south} peak={peak} />
        <table className="zone-readings">
          <thead><tr><th scope="col">指标</th><th scope="col">北坡</th><th scope="col">南坡</th></tr></thead>
          <tbody>
            <tr><th scope="row">坡向</th><td>{latitude > 0 ? '阴坡' : latitude < 0 ? '阳坡' : '赤道'} · {windward === 'north' ? '迎风' : '背风'}</td>
              <td>{latitude > 0 ? '阳坡' : latitude < 0 ? '阴坡' : '赤道'} · {windward === 'south' ? '迎风' : '背风'}</td></tr>
            <tr><th scope="row">自然带</th>{slopes.map((slope, i) => <td key={i}>{slope.bands.length} 带</td>)}</tr>
            <tr><th scope="row">林线</th>{slopes.map((slope, i) => <td key={i}>{treeText(slope)}</td>)}</tr>
            <tr><th scope="row">雪线</th>{slopes.map((slope, i) => <td key={i}>{snowText(slope)}</td>)}</tr>
          </tbody>
        </table>
        <div className="geo-tool-key zone-biomes">{visibleBiomes.map((biome) => <span key={biome}>
          <i className="geo-tool-swatch" style={{ background: biomes[biome].color }} />{biomes[biome].name}
        </span>)}</div>
        <p className="geo-map-note">{settings === site.settings && site.note + ' '}带谱与海拔为教学模型估算。</p>
      </>}
      bottomBar={mode === 'demo' && <div className="geo-tool-controls">
        <ControlRange label="纬度" min={-70} max={70} step={0.1} value={latitude} text={latitudeLabel(latitude)}
          onChange={(value) => setSettings({ ...settings, latitude: value })} />
        <ControlRange label="海拔" min={2000} max={8848} value={peak} text={meters(peak)}
          onChange={(value) => setSettings({ ...settings, peak: value })} />
        <ControlRange label="迎背风水分差" min={0} max={100} value={moisture} text={moisture + '%'}
          onChange={(value) => setSettings({ ...settings, moisture: value })} />
      </div>}
      legend={<div className="geo-tool-key">
        <span><i className="geo-tool-swatch" style={{ background: '#135e59' }} />林线</span>
        <span><i className="geo-tool-swatch" style={{ background: '#126fae' }} />雪线</span>
        <span>拖动观察南北坡</span>
      </div>}>
      <div className="geo-lab-stage" data-scene="land">
        <MountainScene north={north} south={south} peak={peak} />
      </div>
    </GeoWorkbenchShell>
  );
}
