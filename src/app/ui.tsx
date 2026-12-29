import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ToolManifest } from '../core/types';
import {
  type Icon as TablerIcon,
  IconSettings, IconArrowLeft, IconRefresh, IconHandFinger, IconMicrophone, IconRotate2,
  IconVolume, IconVolumeOff, IconPlayerPlay, IconPlayerPause, IconBellRinging, IconUserCheck,
  IconClock, IconTools, IconBook, IconMathFunction, IconAbc, IconAtom, IconFlask, IconLeaf,
  IconWorld, IconScale, IconMusic, IconPalette, IconRun, IconDeviceDesktop, IconMap2,
  IconCircleCheck, IconUsersGroup, IconTrophy, IconCrown, IconArrowBackUp, IconCards,
  IconGridDots, IconCloudRain, IconQuestionMark, IconDice, IconChartPie, IconMoodSmile,
  IconChartBar, IconSitemap, IconCompass, IconRuler, IconNorthStar, IconMountain, IconSun,
  IconCloudStorm, IconVolcano, IconMoonStars, IconSearch, IconMoon, IconRipple,
  IconWorldLongitude, IconLayersIntersect, IconSnowflake, IconUniverse,
} from '@tabler/icons-react';

const ICONS: Record<string, TablerIcon> = {
  settings: IconSettings, 'arrow-left': IconArrowLeft, refresh: IconRefresh,
  'hand-finger': IconHandFinger, microphone: IconMicrophone, 'rotate-2': IconRotate2,
  volume: IconVolume, 'volume-off': IconVolumeOff, 'player-play': IconPlayerPlay,
  'player-pause': IconPlayerPause, 'bell-ringing': IconBellRinging, 'user-check': IconUserCheck,
  clock: IconClock, tools: IconTools, book: IconBook, 'math-function': IconMathFunction,
  abc: IconAbc, atom: IconAtom, flask: IconFlask, leaf: IconLeaf, world: IconWorld,
  scale: IconScale, music: IconMusic, palette: IconPalette, run: IconRun,
  'device-desktop': IconDeviceDesktop, 'map-2': IconMap2, 'circle-check': IconCircleCheck,
  'users-group': IconUsersGroup, trophy: IconTrophy, crown: IconCrown, 'arrow-back-up': IconArrowBackUp,
  cards: IconCards, 'grid-dots': IconGridDots, 'cloud-rain': IconCloudRain,
  dice: IconDice, 'chart-pie': IconChartPie, 'mood-smile': IconMoodSmile,
  'chart-bar': IconChartBar, sitemap: IconSitemap, compass: IconCompass,
  ruler: IconRuler, 'north-star': IconNorthStar, mountain: IconMountain, sun: IconSun,
  moon: IconMoon, search: IconSearch, ripple: IconRipple,
  'cloud-storm': IconCloudStorm, volcano: IconVolcano, 'moon-stars': IconMoonStars,
  projection: IconWorldLongitude, 'rock-layers': IconLayersIntersect, snowline: IconSnowflake, universe: IconUniverse,
};

export function Icon(
  { name, size = 20, stroke = 1.5, style }:
  { name: string; size?: number; stroke?: number; style?: CSSProperties },
) {
  const C = ICONS[name] ?? IconQuestionMark;
  return <C size={size} stroke={stroke} style={style} aria-hidden />;
}

/** 品牌标志：经纬地球 + 罗盘指针（内联 SVG，离线可用，随主题换色） */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ display: 'block', flex: 'none' }}
    >
      <circle cx="32" cy="32" r="24" fill="var(--paper)" stroke="var(--teal)" strokeWidth="3" />
      <ellipse cx="32" cy="32" rx="10.5" ry="24" fill="none" stroke="var(--teal)" strokeWidth="1.5" opacity="0.72" />
      <path
        d="M11.5 20.5C21.5 24.5 42.5 24.5 52.5 20.5M11.5 43.5C21.5 39.5 42.5 39.5 52.5 43.5"
        fill="none"
        stroke="var(--teal)"
        strokeWidth="1.5"
        opacity="0.72"
      />
      <path
        d="M51 13L35.7 35.7L13 51L28.3 28.3Z"
        fill="none"
        stroke="var(--paper)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M51 13L35.7 35.7L28.3 28.3Z" fill="var(--coral)" />
      <path d="M13 51L35.7 35.7L28.3 28.3Z" fill="var(--ink)" />
      <circle cx="32" cy="32" r="3" fill="var(--paper)" stroke="var(--teal)" strokeWidth="1.5" />
    </svg>
  );
}

export function Shell({ children, workbench }: { children: ReactNode; workbench?: boolean }) {
  return <main className={workbench ? 'hc-page hc-page--workbench' : 'hc-page'}>{children}</main>;
}

export function AtlasToolList({ tools, atlasSearch }: { tools: ToolManifest[]; atlasSearch?: string }) {
  return (
    <ul className="atlas-list">
      {tools.map((tool) => (
        <li key={tool.id}>
          <Link to={`/tool/${tool.id}`} className="atlas-item"
            state={atlasSearch === undefined ? undefined : { atlasSearch }}>
            <span className="atlas-item-icon"><Icon name={tool.icon} size={21} /></span>
            <span className="atlas-item-body">
              <span className="atlas-item-title">{tool.title}</span>
              <span className="atlas-item-desc">{tool.description}</span>
            </span>
            <span className="atlas-item-stages">
              {tool.stage.includes('junior') && <span className="atlas-stage">初中</span>}
              {tool.stage.includes('senior') && <span className="atlas-stage">高中</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Btn(
  { children, onClick, variant, disabled }:
  { children: ReactNode; onClick?: () => void; variant?: 'coral'; disabled?: boolean },
) {
  return (
    <button className={`hc-btn${variant ? ' hc-btn--' + variant : ''}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function StageBar(
  { title, backTo = '/', backLabel = '首页' }:
  { title: string; backTo?: string; backLabel?: string },
) {
  return (
    <header className="hc-stage-bar">
      <Link to={backTo} className="hc-back" aria-label={`返回${backLabel}`}>
        <Icon name="arrow-left" size={19} />
        <span>{backLabel}</span>
      </Link>
      <h1>{title}</h1>
    </header>
  );
}
