import { moonDiscPath, nearestPhase, phaseFraction } from './moonData';

export function PhaseWindow({ day }: { day: number }) {
  const r = 56;
  const preset = nearestPhase(day);
  const fraction = phaseFraction(day);
  const waxing = fraction < 0.5;
  const nearNew = fraction < 0.02 || fraction > 0.98;
  const nearFull = Math.abs(fraction - 0.5) < 0.02;
  const caption = nearNew ? '新月 · 与太阳同升同落' : nearFull ? '满月 · 整夜可见' : waxing ? '亮面朝右（西）· 渐盈' : '亮面朝左（东）· 渐亏';
  const path = moonDiscPath(day, r);
  return (
    <figure className="moon-phase-window">
      <figcaption>地球观测月相窗 · {preset.name}</figcaption>
      <svg viewBox="0 0 220 200" role="img" aria-label={`从地球看到的${preset.name}月相`}>
        <defs>
          <radialGradient id="moon-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#bfe3ff" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#8bc5ff" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#8bc5ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="moon-lit" cx="38%" cy="34%" r="78%">
            <stop offset="0%" stopColor="#fffdf5" />
            <stop offset="62%" stopColor="#e7e0cf" />
            <stop offset="100%" stopColor="#b9b2a4" />
          </radialGradient>
          <clipPath id="moon-lit-clip">
            <path d={path} />
          </clipPath>
        </defs>
        <rect x="0" y="0" width="220" height="200" rx="16" fill="#071225" stroke="rgb(120 170 220 / 32%)" />
        <g fill="#cfe8ff">
          <circle cx="26" cy="30" r="1.4" opacity="0.8" />
          <circle cx="58" cy="18" r="1" opacity="0.6" />
          <circle cx="186" cy="34" r="1.5" opacity="0.75" />
          <circle cx="170" cy="14" r="0.9" opacity="0.5" />
          <circle cx="34" cy="152" r="1.1" opacity="0.55" />
          <circle cx="194" cy="142" r="1.2" opacity="0.6" />
          <circle cx="156" cy="178" r="0.9" opacity="0.45" />
        </g>
        <circle cx="110" cy="98" r="72" fill="url(#moon-halo)" />
        <circle cx="110" cy="98" r="56" fill="#142238" stroke="rgb(150 190 230 / 38%)" strokeWidth="1.2" />
        <g transform="translate(110 98)">
          <path d={path} fill="url(#moon-lit)" />
          <g clipPath="url(#moon-lit-clip)" fill="#77736b" opacity="0.32">
            <circle cx="-23" cy="-17" r="11" />
            <circle cx="11" cy="12" r="14" />
            <circle cx="25" cy="-21" r="6" />
            <circle cx="-10" cy="25" r="8" />
            <circle cx="-33" cy="11" r="5" />
            <circle cx="30" cy="22" r="4" />
          </g>
          <circle r="56" fill="none" stroke="rgb(230 240 255 / 28%)" strokeWidth="1" />
        </g>
        <text x="110" y="186" textAnchor="middle" fill="#cfe6fb" fontSize="12">
          {caption}
        </text>
      </svg>
    </figure>
  );
}
