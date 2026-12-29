import { useState } from 'react';
import { Icon } from '../../../app/ui';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { WorkbenchQuiz } from '../shared/WorkbenchQuiz';
import { OrreryScene } from './OrreryScene';
import { habitableZone, planets, questions, type PlanetId } from './planetData';
import './solar-system.css';

function periodText(period: number) {
  return period < 1000 ? period.toFixed(1) + ' 地球日' : (period / 365.256).toFixed(2) + ' 地球年';
}

export function SolarSystem() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [zoneVisible, setZoneVisible] = useState(true);
  const [showLife, setShowLife] = useState(false);
  const [focus, setFocus] = useState<PlanetId | null>(null);
  const planet = planets.find(({ id }) => id === focus);

  return (
    <GeoWorkbenchShell themeVariant="space" mode={mode} onModeChange={(next) => {
      if (next === mode) return;
      setMode(next);
      setPlaying(false);
      setFocus(null);
      setShowLife(false);
      setZoneVisible(true);
    }}
      toolbar={<div className="geo-tool-controls">
        <ControlButton pressed={playing} onClick={() => setPlaying(!playing)}>
          <span className="orrery-play"><Icon name={playing ? 'player-pause' : 'player-play'} size={16} />{playing ? '暂停' : '播放'}</span>
        </ControlButton>
        <ControlButton pressed={zoneVisible} onClick={() => setZoneVisible(!zoneVisible)}>宜居带</ControlButton>
        <ControlButton pressed={focus === null} onClick={() => setFocus(null)}>全景</ControlButton>
      </div>}
      sidePanel={mode === 'practice' ? <WorkbenchQuiz questions={questions} /> : <>
        <h2 className="geo-tool-heading">{planet?.name ?? '八大行星'}</h2>
        <div className="orrery-planet-list" role="group" aria-label="聚焦行星">
          {planets.map(({ id, name, color }) => <ControlButton key={id} pressed={focus === id} onClick={() => setFocus(id)}>
            <i className="geo-tool-swatch" style={{ background: color }} />{name}
          </ControlButton>)}
        </div>
        {planet ? <>
          <dl className="geo-tool-facts">
            <dt>平均距日距离</dt><dd>{planet.au.toFixed(3)} AU</dd>
            <dt>公转周期</dt><dd>{periodText(planet.period)}</dd>
            <dt>自转方向</dt><dd>{planet.tilt > 90 ? '自东向西 · 逆向' : '自西向东 · 顺向'}</dd>
            <dt>自转轴倾角</dt><dd>{planet.tilt.toFixed(2)}°</dd>
            <dt>分类</dt><dd>{planet.family}</dd>
          </dl>
          <p className="orrery-detail" aria-live="polite">{planet.detail}</p>
        </> : <p className="geo-map-note">选择行星后，镜头会跟随行星。轨道距离采用压缩比例，行星大小和自转速度作示意，公转周期保持相对比例。</p>}
        <div className="geo-tool-controls">
          <ControlButton pressed={showLife} onClick={() => setShowLife(!showLife)}>地球生命存在条件</ControlButton>
        </div>
        {showLife && <div className="geo-lab-panel-group orrery-life">
          <h3>宇宙环境</h3>
          <p>太阳输出相对稳定，地球轨道相对稳定。适中的日地距离让地球在适宜大气下可保持地表液态水。</p>
          <h3>地球自身条件</h3>
          <p>适当的质量和引力有助于留住大气；大气压与温室效应影响地表温度；磁场和大气共同减轻太阳风与辐射的影响。</p>
        </div>}
      </>}
      bottomBar={<div className="geo-tool-controls">
        <ControlRange label="公转速度" min={0.25} max={12} step={0.25} value={speed} text={speed + '×'} onChange={setSpeed} />
      </div>}
      legend={<div className="geo-tool-key">
        <span><i className="geo-tool-swatch" style={{ background: '#bf9774' }} />小行星主带</span>
        {zoneVisible && <span><i className="geo-tool-swatch" style={{ background: '#59edc0' }} />宜居带约 {habitableZone.join('–')} AU</span>}
        {focus && <span><i className="geo-tool-swatch" style={{ background: '#ffdb8b' }} />自转轴</span>}
      </div>}>
      <div className="geo-lab-stage" data-scene="space">
        <OrreryScene playing={playing} speed={speed} zoneVisible={zoneVisible} focus={focus} />
      </div>
    </GeoWorkbenchShell>
  );
}
