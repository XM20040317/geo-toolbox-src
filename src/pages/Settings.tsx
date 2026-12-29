import { useState } from 'react';
import { Shell, StageBar } from '../app/ui';
import { load, save } from '../core/storage';
import { applyTheme } from '../core/theme';

const THEMES = [
  { id: 'light', name: '日光' },
  { id: 'dark', name: '夜间' },
  { id: 'system', name: '跟随系统' },
] as const;

export function Settings() {
  const [theme, setTheme] = useState<string>(() => load('hc.theme', 'system'));

  function choose(next: string) {
    setTheme(next);
    save('hc.theme', next);
    applyTheme(next);
  }

  return (
    <Shell>
      <StageBar title="设置" />
      <div className="settings">
        <section className="settings-group">
          <h2>主题</h2>
          <div className="settings-opts">
            {THEMES.map((t) => (
              <button
                key={t.id}
                className={`settings-opt${theme === t.id ? ' on' : ''}`}
                aria-pressed={theme === t.id}
                onClick={() => choose(t.id)}
              >{t.name}</button>
            ))}
          </div>
        </section>
        <section className="settings-group">
          <h2>关于</h2>
          <p className="settings-about">XMMM 地理工具箱（XMMM Geo）</p>
        </section>
      </div>
    </Shell>
  );
}
