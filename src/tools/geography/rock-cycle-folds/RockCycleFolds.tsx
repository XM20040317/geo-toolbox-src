import { useState } from 'react';
import { GeoWorkbenchShell } from '../../../engines/workbench/GeoWorkbenchShell';
import { ControlButton, ControlRange } from '../shared/WorkbenchControls';
import { WorkbenchQuiz } from '../shared/WorkbenchQuiz';
import { CycleScene } from './CycleScene';
import { StructureScene } from './StructureScene';
import { paths, questions, rocks, structures, type StructureId } from './rockData';
import './rock-cycle-folds.css';

export function RockCycleFolds() {
  const [mode, setMode] = useState<'demo' | 'practice'>('demo');
  const [tab, setTab] = useState<'cycle' | 'structures'>('cycle');
  const [rock, setRock] = useState(0);
  const [path, setPath] = useState<number | null>(null);
  const [kind, setKind] = useState<StructureId>('anticline');
  const [progress, setProgress] = useState(0);
  const structure = structures[kind];
  const rockCard = rocks[rock];
  const phase = progress === 0 ? structure.early : progress === 100 ? structure.late : '侵蚀演变中';

  const sidePanel = mode === 'practice' ? <WorkbenchQuiz questions={questions} /> : tab === 'cycle' ? <>
    <h2 className="geo-tool-heading">三大类岩石循环</h2>
    <div className="rock-cards" role="group" aria-label="岩石卡片">
      {rocks.map(({ name, color }, index) => <ControlButton key={name} pressed={rock === index}
        onClick={() => { setRock(index); setPath(null); }}>
        <i className="geo-tool-swatch" style={{ background: color }} />{name}
      </ControlButton>)}
    </div>
    <dl className="geo-tool-facts"><dt>{rockCard.name}</dt><dd>{rockCard.example}</dd></dl>
    <p className="geo-map-note" aria-live="polite">{rockCard.note}</p>
    <h3 className="geo-tool-heading">转化路径</h3>
    <div className="rock-paths" role="group" aria-label="转化路径">
      {paths.map(({ from, to, process, color }, index) => <ControlButton key={index} pressed={path === index}
        onClick={() => { setPath(path === index ? null : index); setRock(to); }}>
        <span><i className="geo-tool-swatch" style={{ background: color }} />{rocks[from].name} → {rocks[to].name}</span>
        <small>{process}</small>
      </ControlButton>)}
    </div>
    <p className="geo-map-note">所有出露的岩石都可被风化侵蚀，岩石也可经历变质或重熔。图中呈现一组典型转化路径。</p>
  </> : <>
    <h2 className="geo-tool-heading">褶皱与断层</h2>
    <div className="geo-tool-controls" role="group" aria-label="地质构造">
      {(Object.keys(structures) as StructureId[]).map((id) => <ControlButton key={id} pressed={kind === id}
        onClick={() => { setKind(id); setProgress(0); }}>{structures[id].title}</ControlButton>)}
    </div>
    <dl className="geo-tool-facts">
      <dt>构造特征</dt><dd>{structure.bend}</dd>
      <dt>岩层判读</dt><dd>{structure.age}</dd>
      <dt>地貌阶段</dt><dd>{phase}</dd>
    </dl>
    <p>{structure.note}</p>
    <h3 className="geo-tool-heading">{kind === 'fault' ? '工程避让与泉水' : '资源与工程选址'}</h3>
    <p>{structure.use}</p>
  </>;

  return (
    <GeoWorkbenchShell mode={mode} onModeChange={(next) => {
      if (next === mode) return;
      setMode(next);
      setPath(null);
      setRock(0);
      setProgress(0);
    }} sidePanel={sidePanel}
      toolbar={<div className="geo-tool-controls" role="group" aria-label="地质主题">
        <ControlButton pressed={tab === 'cycle'} onClick={() => setTab('cycle')}>三大类岩石循环</ControlButton>
        <ControlButton pressed={tab === 'structures'} onClick={() => setTab('structures')}>褶皱与断层 3D 剖面</ControlButton>
      </div>}
      bottomBar={tab === 'structures' && <div className="geo-tool-controls">
        <ControlRange label="外力侵蚀时间轴" min={0} max={100} value={progress} text={progress + '%'}
          onChange={setProgress} />
        <ControlButton onClick={() => setProgress(0)}>{structure.early}</ControlButton>
        <ControlButton onClick={() => setProgress(100)}>{structure.late}</ControlButton>
      </div>}
      legend={<span className="geo-tool-legend">
        {tab === 'cycle' ? '粒子沿转化方向流动 · 拖动旋转观察岩石' : '同色代表同一岩层 · 拖动查看顶部与侧面'}
      </span>}>
      <div className="geo-lab-stage" data-scene="land">
        {tab === 'cycle' ? <CycleScene activeRock={rock} activePath={path} /> : <StructureScene kind={kind} progress={progress} />}
      </div>
    </GeoWorkbenchShell>
  );
}
