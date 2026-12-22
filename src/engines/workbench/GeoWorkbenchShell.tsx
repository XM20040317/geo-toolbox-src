import { useState } from 'react';
import type { ReactNode } from 'react';
import type { BasemapMode } from '../maplibre/styles';
import './GeoWorkbenchShell.css';

type WorkbenchMode = 'demo' | 'practice';

export interface BasemapOption {
  value: BasemapMode;
  label: string;
  disabled?: boolean;
}

export interface GeoWorkbenchShellProps {
  mode?: WorkbenchMode;
  onModeChange?: (mode: WorkbenchMode) => void;
  basemapMode?: BasemapMode;
  onBasemapModeChange?: (mode: BasemapMode) => void;
  basemapOptions?: readonly BasemapOption[];
  toolbar?: ReactNode;
  sidePanel?: ReactNode;
  bottomBar?: ReactNode;
  legend?: ReactNode;
  themeVariant?: 'space' | 'daylight';
  children: ReactNode;
}

const modes = [
  { value: 'demo', label: '演示' },
  { value: 'practice', label: '练习' },
] as const;

const defaultBasemaps: readonly BasemapOption[] = [
  { value: 'offline-vector', label: '离线矢量' },
  { value: 'online-satellite', label: '卫星影像' },
  { value: 'online-terrain-3d', label: '三维地形' },
];

export function GeoWorkbenchShell({
  mode, onModeChange, basemapMode, onBasemapModeChange, basemapOptions,
  toolbar, sidePanel, bottomBar, legend, themeVariant, children,
}: GeoWorkbenchShellProps) {
  const [localMode, setLocalMode] = useState<WorkbenchMode>('demo');
  const [localBasemap, setLocalBasemap] = useState<BasemapMode>('offline-vector');
  const showModes = mode !== undefined || onModeChange !== undefined;
  const showBasemaps = basemapMode !== undefined || onBasemapModeChange !== undefined || basemapOptions !== undefined;
  const options = basemapOptions ?? defaultBasemaps;
  const activeBasemap = basemapMode ?? (options.some(({ value }) => value === localBasemap) ? localBasemap : options[0]?.value);

  return (
    <section className="geo-workbench" data-variant={themeVariant} aria-label="地理工作台">
      <div className="geo-workbench__canvas">{children}</div>
      <div className="geo-workbench__hud">
        <div className="geo-workbench__top">
          {showModes && (
            <div className="geo-workbench__panel geo-workbench__controls" role="group" aria-label="教学模式">
              {modes.map(({ value, label }) => (
                <button type="button" key={value} aria-pressed={(mode ?? localMode) === value}
                  disabled={mode !== undefined && !onModeChange}
                  onClick={() => {
                    if (mode === undefined) setLocalMode(value);
                    onModeChange?.(value);
                  }}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {showBasemaps && options.length > 0 && (
            <div className="geo-workbench__panel geo-workbench__controls" role="group" aria-label="底图">
              {options.map(({ value, label, disabled }) => (
                <button type="button" key={value} aria-pressed={activeBasemap === value}
                  disabled={disabled || (basemapMode !== undefined && !onBasemapModeChange)}
                  onClick={() => {
                    if (basemapMode === undefined) setLocalBasemap(value);
                    onBasemapModeChange?.(value);
                  }}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {toolbar != null && <div className="geo-workbench__panel geo-workbench__toolbar">{toolbar}</div>}
        </div>
        {sidePanel != null && <aside className="geo-workbench__panel geo-workbench__side">{sidePanel}</aside>}
        {(legend != null || bottomBar != null) && (
          <div className="geo-workbench__bottom">
            {legend != null && <div className="geo-workbench__panel geo-workbench__legend">{legend}</div>}
            {bottomBar != null && <div className="geo-workbench__panel geo-workbench__bottom-bar">{bottomBar}</div>}
          </div>
        )}
      </div>
    </section>
  );
}
