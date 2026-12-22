import type { profileFor } from './terrainGrid';

export function ProfileChart({ profile, interval = 50 }: { profile: ReturnType<typeof profileFor>; interval?: number }) {
  const low = Math.floor(profile.min / interval) * interval;
  const high = Math.max(low + interval, Math.ceil(profile.max / interval) * interval);
  const baseline = 95;
  const points = profile.samples.map(({ height }, i) => [
    48 + 408 * i / (profile.samples.length - 1), baseline - (height - low) / (high - low) * 74,
  ]);
  const curve = points.map(([x, y], i) => (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2)).join(' ');
  return <div className="geo-tool-transect">
    <svg viewBox="0 0 480 124" role="img" aria-label="A 到 B 地形剖面图">
      <text x="48" y="13" fill="currentColor" fontSize="12">海拔（米）</text>
      <path d={curve + ' L456 95 H48 Z'} fill="#bb873b" opacity=".22" />
      <path d={curve} fill="none" stroke="var(--geo-active)" strokeWidth="2.5" />
      <path d="M48 20V95H456" fill="none" stroke="var(--geo-edge)" />
      <g fill="currentColor" fontSize="11">
        <text x="40" y="25" textAnchor="end">{high}</text><text x="40" y="97" textAnchor="end">{low}</text>
        <text x="48" y="112">A · 0</text><text x="456" y="112" textAnchor="end">B · {Math.round(profile.distance)} 米</text>
      </g>
    </svg>
    <dl className="geo-tool-facts" aria-live="polite">
      <dt>最高／最低</dt><dd>{Math.round(profile.max)}／{Math.round(profile.min)} 米</dd>
      <dt>水平距离</dt><dd>{Math.round(profile.distance)} 米</dd>
      <dt>平均坡度</dt><dd>{profile.averageSlope.toFixed(1)}°</dd>
    </dl>
  </div>;
}
