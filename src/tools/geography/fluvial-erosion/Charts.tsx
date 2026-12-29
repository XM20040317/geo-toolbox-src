import { landforms, type Landform } from './landforms';
import type { Reading } from './hydraulics';
import { mix } from './terrain';

export function RiverSection({ kind, progress }: { kind: Landform; progress: number }) {
  const bend = kind === 'meander';
  const activeBend = bend && progress < 0.77;
  const peak = activeBend ? mix(175, 218, progress) : 151;
  const amplitude = { valley: 52, meander: 34, fan: 23, delta: 14 }[kind] + progress * (activeBend ? 13 : 5);
  const deep = {
    valley: mix(28, 49, progress), meander: activeBend ? mix(22, 30, progress) : 24,
    fan: mix(20, 11, progress), delta: mix(16, 9, progress),
  }[kind];
  const shore = { valley: 48, meander: 32, fan: mix(24, 18, progress), delta: mix(13, 21, progress) }[kind];
  const bed = `M 18 ${94 - shore} Q 46 91 65 94 Q ${peak - 43} ${94 + deep * 0.55} ${peak} ${94 + deep}
    Q 241 ${94 + deep * 0.85} 252 94 L 278 ${94 - shore}`;

  return <figure className="fluvial-figure">
    <figcaption>横断面与相对流速</figcaption>
    <svg viewBox="0 0 296 166" role="img" aria-label={`${landforms[kind].name}横断面、河床与主流线`}>
      <path d={`${bed} L 278 148 H 18 Z`} fill="#d5b68b" />
      <path d={`M 65 94 Q ${peak - 43} ${94 + deep * 0.55} ${peak} ${94 + deep}
        Q 241 ${94 + deep * 0.85} 252 94 Z`} fill="#90c9d1" />
      <path d={bed} stroke="#70563d" strokeWidth="1.6" fill="none" />
      <path d="M 65 94 H 252" stroke="#357488" strokeWidth="1" />
      {activeBend && <>
        <path d={`M 67 94 Q 105 97 ${peak - 27} 108 Q 118 99 67 94 Z`} fill="#c99338" />
        <path d={`M ${peak} ${94 + deep} Q 241 ${94 + deep * 0.85} 252 94`} stroke="#a74833" strokeWidth="3" fill="none" />
      </>}
      <path d={`M 66 83 C 111 80 ${peak - 32} ${83 - amplitude} ${peak} ${83 - amplitude}
        C ${peak + 18} ${83 - amplitude} 242 63 252 83`} stroke="#0f637b" strokeWidth="2.2" fill="none" />
      <path d={`M ${peak} ${83 - amplitude} V ${93 + deep}`} stroke="#0f637b" strokeDasharray="4 3" />
      <circle cx={peak} cy={83 - amplitude} r="3.6" fill="#0f637b" />
      <text x={peak} y={73 - amplitude} textAnchor="middle">主流线</text>
      <text x="20" y="21">流速 ↑</text>
      <text x="47" y="161" textAnchor="middle">{activeBend ? '凸岸堆积' : '左岸'}</text>
      <text x="249" y="161" textAnchor="middle">{activeBend ? '凹岸侵蚀' : '右岸'}</text>
    </svg>
    <div className="geo-tool-key fluvial-key">
      <span><i style={{ background: '#0f637b' }} />相对流速</span>
      {activeBend && <>
        <span><i style={{ background: '#a74833' }} />凹岸侵蚀</span>
        <span><i style={{ background: '#c99338' }} />凸岸堆积</span>
      </>}
    </div>
  </figure>;
}

export function ErosionChart({ history }: { history: Reading[] }) {
  const current = history[history.length - 1];
  const start = history[0].time;
  const duration = Math.max(5, current.time - start);
  const rate = Math.max(50, Math.ceil(current.yield / 50) * 50);
  const line = (metric: (sample: Reading) => number) => history.map((sample) => {
    const x = 39 + 219 * ((sample.time - start) / duration);
    const y = 101 - 78 * metric(sample);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return <figure className="fluvial-figure">
    <figcaption>产沙量与地表径流系数</figcaption>
    <svg viewBox="0 0 306 137" role="img" aria-label="累计产沙量和地表径流系数随模拟时间变化">
      <text x="5" y="13">吨/km²</text><text x="298" y="13" textAnchor="end">径流系数</text>
      {[0, 0.5, 1].map((fraction) => {
        const y = 101 - 78 * fraction;
        return <g key={fraction}>
          <line x1="39" x2="258" y1={y} y2={y} stroke="currentColor" opacity="0.24" />
          <text x="33" y={y + 4} textAnchor="end">{Math.round(rate * fraction)}</text>
          <text x="266" y={y + 4}>{Math.round(100 * fraction)}%</text>
        </g>;
      })}
      <path d="M 39 23 V 101 H 258 V 23" fill="none" stroke="currentColor" opacity="0.36" />
      <polyline points={line((sample) => sample.yield / rate)} fill="none" stroke="#a0542a" strokeWidth="2.3" />
      <polyline points={line((sample) => sample.runoff)} fill="none" stroke="#15728b" strokeWidth="2.3" />
      <text x="39" y="119">{start.toFixed(0)} s</text>
      <text x="258" y="119" textAnchor="end">{(start + duration).toFixed(0)} s</text>
      <text x="148" y="135" textAnchor="middle">模拟时间</text>
    </svg>
    <div className="geo-tool-key fluvial-key">
      <span><i style={{ background: '#a0542a' }} />累计产沙量</span>
      <span><i style={{ background: '#15728b' }} />地表径流系数</span>
    </div>
  </figure>;
}
