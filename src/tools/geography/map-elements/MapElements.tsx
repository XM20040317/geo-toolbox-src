import { useState } from 'react';
import { Btn, Icon } from '../../../app/ui';
import { DIRECTION_QUESTIONS, LEGEND_ITEMS, SCALE_QUESTIONS } from './map-elements-data';

type Tab = 'scale' | 'direction' | 'legend';
type Result = boolean | null;

export function MapElements() {
  const [tab, setTab] = useState<Tab>('scale');
  const [qi, setQi] = useState(0);                       // 当前题号
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [sound, setSound] = useState(true);

  const questions = tab === 'scale' ? SCALE_QUESTIONS : DIRECTION_QUESTIONS;
  const q = questions[qi % questions.length];
  const result: Result = picked === null ? null : picked === q.answer;
  const isLegend = tab === 'legend';

  function beep(ok: boolean) {
    if (!sound) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = ok ? 880 : 200; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.06, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      o.start(); o.stop(ctx.currentTime + 0.12);
    } catch { /* audio unavailable */ }
  }

  function choose(i: number) {
    if (picked !== null) return;
    setPicked(i);
    const ok = i === q.answer;
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
    beep(ok);
  }

  function next() { setQi((n) => n + 1); setPicked(null); }
  function restart() { setQi(0); setPicked(null); setScore({ right: 0, total: 0 }); }
  function switchTab(t: Tab) { setTab(t); setQi(0); setPicked(null); }

  function renderQuestion() {
    return (
      <div className="me-board">
        {tab === 'scale' ? (
          <div className="me-tip"><b>比例尺</b> = 图上距离 / 实地距离。数字式如「1:100000」、线段式、文字式三种表达。做题时先看清比例尺再换算。</div>
        ) : (
          <div className="me-tip"><b>方向</b>:一般定向法(上北下南、左西右东)、指向标定向(箭头指北)、经纬网定向(纬线指东西、经线指南北)。本题用 {tab === 'direction' ? (q as { method: string }).method === 'grid' ? '经纬网定向' : (q as { method: string }).method === 'compass' ? '指向标定向' : '一般定向法' : ''}。</div>
        )}

        <p className="me-q" style={{ marginTop: 12 }}>
          {q.q}
          {'hint' in q && q.hint ? <small>💡 {q.hint}</small> : <small>{'context' in q ? q.context : ''}</small>}
        </p>

        <ul className="me-opts">
          {q.options.map((opt, i) => (
            <li key={i}>
              <button
                className={`me-opt${picked === null ? '' : i === q.answer ? ' ok' : i === picked ? ' no' : ''}`}
                disabled={picked !== null}
                onClick={() => choose(i)}
              >{opt}</button>
            </li>
          ))}
        </ul>

        <div className="me-toolbar">
          {result !== null && (
            <span className={`me-fb ${result ? 'ok' : 'no'}`}>
              {result ? '✓ 正确' : '✗ 再想想'} —— {q.explain}
            </span>
          )}
          <div style={{ flex: 1 }} />
          {result !== null && <Btn variant="coral" onClick={next}><Icon name="refresh" /> 下一题</Btn>}
          <Btn onClick={restart}><Icon name="arrow-back-up" /> 重来</Btn>
        </div>
      </div>
    );
  }

  function renderLegend() {
    return (
      <div className="me-board">
        <div className="me-tip"><b>图例</b>是地图的语言,用符号表示各种地理事物。认识常见图例符号,才能读懂地图。</div>
        <ul className="me-legend">
          {LEGEND_ITEMS.map((it) => (
            <li key={it.label}>
              <i>{it.glyph}</i>
              <span><b>{it.label}</b> · {it.desc}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="me">
      <div className="me-top">
        <div className="seg">
          <button className={tab === 'scale' ? 'on' : ''} onClick={() => switchTab('scale')}>比例尺</button>
          <button className={tab === 'direction' ? 'on' : ''} onClick={() => switchTab('direction')}>方向</button>
          <button className={tab === 'legend' ? 'on' : ''} onClick={() => switchTab('legend')}>图例</button>
        </div>
        {!isLegend && <span className="cg-score">得分 {score.right} / {score.total}</span>}
        <div style={{ flex: 1 }} />
        <button className={`tg${sound ? ' on' : ''}`} onClick={() => setSound((s) => !s)}>
          <Icon name={sound ? 'volume' : 'volume-off'} size={16} /> 音效
        </button>
      </div>

      {isLegend ? renderLegend() : renderQuestion()}
    </div>
  );
}
