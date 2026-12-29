import { useEffect, useRef, useState } from 'react';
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

const hasContent = (node: ReactNode) => node != null && typeof node !== 'boolean';

export function GeoWorkbenchShell({
  mode, onModeChange, basemapMode, onBasemapModeChange, basemapOptions,
  toolbar, sidePanel, bottomBar, legend, themeVariant, children,
}: GeoWorkbenchShellProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [localMode, setLocalMode] = useState<WorkbenchMode>('demo');
  const [localBasemap, setLocalBasemap] = useState<BasemapMode>('offline-vector');
  const [canvasOnly, setCanvasOnly] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const fullscreenSupported = typeof document !== 'undefined' && document.fullscreenEnabled;
  const showModes = mode !== undefined || onModeChange !== undefined;
  const showBasemaps = basemapMode !== undefined || onBasemapModeChange !== undefined || basemapOptions !== undefined;
  const options = basemapOptions ?? defaultBasemaps;
  const activeBasemap = basemapMode ?? (options.some(({ value }) => value === localBasemap) ? localBasemap : options[0]?.value);

  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', sync);
    sync();
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  async function toggleFullscreen() {
    const root = rootRef.current;
    if (!root || !document.fullscreenEnabled) return;
    try {
      if (document.fullscreenElement === root) {
        await document.exitFullscreen();
      } else {
        if (document.fullscreenElement) await document.exitFullscreen();
        await root.requestFullscreen();
      }
    } catch {
      // Fullscreen can be rejected by browser policy; keep the normal workbench usable.
    }
  }

  return (
    <section ref={rootRef} className="geo-workbench" data-variant={themeVariant}
      data-canvas-only={canvasOnly ? 'true' : undefined}
      data-fullscreen={isFullscreen ? 'true' : undefined}
      aria-label="地理工作台">
      <div className="geo-workbench__canvas">{children}</div>
      <div className="geo-workbench__hud">
        <div className="geo-workbench__top">
          {!canvasOnly && showModes && (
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
          {!canvasOnly && showBasemaps && options.length > 0 && (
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
          {!canvasOnly && hasContent(toolbar) && <div className="geo-workbench__panel geo-workbench__toolbar">{toolbar}</div>}
          <div className="geo-workbench__panel geo-workbench__controls geo-workbench__presentation"
            role="group" aria-label="课堂演示">
            {!canvasOnly && (
              <button type="button" aria-pressed={isFullscreen} disabled={!fullscreenSupported}
                title={fullscreenSupported ? (isFullscreen ? '退出全屏演示' : '全屏演示') : '当前浏览器不支持全屏'}
                onClick={toggleFullscreen}>
                {isFullscreen ? '退出全屏' : '全屏演示'}
              </button>
            )}
            <button type="button" aria-pressed={canvasOnly}
              title={canvasOnly ? '展开教学面板' : '隐藏教学面板'}
              onClick={() => setCanvasOnly((value) => !value)}>
              {canvasOnly ? '展开面板' : '纯画布'}
            </button>
          </div>
        </div>
        {!canvasOnly && hasContent(sidePanel) && <aside className="geo-workbench__panel geo-workbench__side">{sidePanel}</aside>}
        {!canvasOnly && (hasContent(legend) || hasContent(bottomBar)) && (
          <div className="geo-workbench__bottom">
            {hasContent(legend) && <div className="geo-workbench__panel geo-workbench__legend">{legend}</div>}
            {hasContent(bottomBar) && <div className="geo-workbench__panel geo-workbench__bottom-bar">{bottomBar}</div>}
          </div>
        )}
      </div>
    </section>
  );
}
