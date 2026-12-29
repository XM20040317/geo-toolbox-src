import { useSyncExternalStore } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getTool } from '../tools/registry';
import type { ToolManifest } from '../core/types';
import { AtlasToolList, Logo, Icon } from '../app/ui';
import { save } from '../core/storage';
import { applyTheme } from '../core/theme';

type StageFilter = 'all' | 'junior' | 'senior';

const CHAPTERS = [
  {
    id: 'astro',
    title: '天文与地球运动',
    ids: [
      'geography.earth-motion',
      'geography.solar-system',
      'geography.solar-altitude',
      'geography.moon-tides',
      'geography.latlon-grid',
      'geography.world-timezones',
    ],
  },
  {
    id: 'physical',
    title: '自然地理与地貌',
    ids: [
      'geography.contour-map',
      'geography.terrain-explorer',
      'geography.fluvial-erosion',
      'geography.plate-tectonics',
      'geography.rock-cycle-folds',
      'geography.vertical-zones',
      'geography.atmosphere-ocean',
      'geography.weather-hydrology',
      'geography.seismic-volcano',
      'geography.climate-graph',
    ],
  },
  {
    id: 'regional',
    title: '地图与区域地理',
    ids: [
      'geography.map-elements',
      'geography.map-projection',
      'geography.china-provinces',
      'geography.china-regions',
      'geography.china-climate',
      'geography.thematic-maps',
      'geography.world-countries',
    ],
  },
] as const;

const CHAPTER_TOOLS = CHAPTERS.map((chapter) => ({
  id: chapter.id,
  title: chapter.title,
  tools: chapter.ids
    .map((id) => getTool(id))
    .filter((tool): tool is ToolManifest => Boolean(tool)),
}));

const STAGE_OPTIONS: { value: StageFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'junior', label: '初中' },
  { value: 'senior', label: '高中' },
];

function subscribeTheme(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function currentTheme() {
  return document.documentElement.dataset.theme;
}

function matchesStage(tool: ToolManifest, stage: StageFilter) {
  if (stage === 'all') return true;
  return tool.stage.includes(stage);
}

function matchesQuery(tool: ToolManifest, query: string) {
  if (!query) return true;
  return (
    tool.title.toLowerCase().includes(query) ||
    tool.description.toLowerCase().includes(query) ||
    tool.tags.some((tag) => tag.toLowerCase().includes(query))
  );
}

export function Home() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const stageParam = params.get('stage');
  const stage = stageParam === 'junior' || stageParam === 'senior' ? stageParam : 'all';
  const theme = useSyncExternalStore(subscribeTheme, currentTheme);

  const normalizedQuery = query.trim().toLowerCase();
  const chapters = CHAPTER_TOOLS.map((chapter) => ({
    ...chapter,
    tools: chapter.tools.filter((tool) => matchesStage(tool, stage) && matchesQuery(tool, normalizedQuery)),
  }));
  const count = chapters.reduce((total, chapter) => total + chapter.tools.length, 0);
  const isFiltered = normalizedQuery.length > 0 || stage !== 'all';
  const atlasSearch = params.toString();

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    save('hc.theme', next);
    applyTheme(next);
  }

  function setFilters(nextQuery: string, nextStage: StageFilter) {
    const next = new URLSearchParams();
    if (nextQuery) next.set('q', nextQuery);
    if (nextStage !== 'all') next.set('stage', nextStage);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <div className="atlas-page">
      <header className="atlas-header">
        <div className="atlas-header-inner">
          <div className="atlas-brand">
            <Logo size={38} />
            <div>
              <h1 className="atlas-brand-name">XMMM 地理工具箱</h1>
              <div className="atlas-brand-sub">XMMM Geo</div>
            </div>
          </div>

          <label className="atlas-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              onChange={(event) => setFilters(event.target.value, stage)}
              placeholder="搜索工具或关键词"
              aria-label="搜索地理工具"
            />
          </label>
          <div className="atlas-filters">
            <div className="atlas-seg" role="group" aria-label="学段筛选">
              {STAGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={stage === option.value}
                  onClick={() => setFilters(query, option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <Link to="/subject/common" className="atlas-action">课堂辅助</Link>
          </div>
          <div className="atlas-actions">
            <button
              type="button"
              className="atlas-icon-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切换到日光主题' : '切换到夜间主题'}
              title={theme === 'dark' ? '切换到日光主题' : '切换到夜间主题'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>

            <Link
              to="/settings"
              className="atlas-icon-btn"
              aria-label="设置"
              title="设置"
            >
              <Icon name="settings" size={18} />
            </Link>
          </div>
        </div>
      </header>

      <main className="atlas-main">
        <p className="atlas-result" role="status">{isFiltered ? `找到 ${count} 个地理工具` : ''}</p>

        {count === 0 && (
          <div className="atlas-empty">
            <p>没有找到匹配的工具。换个关键词或切换学段试试。</p>
            <button type="button" className="hc-btn" onClick={() => setFilters('', 'all')}>清除筛选</button>
          </div>
        )}

        {chapters.filter((chapter) => chapter.tools.length > 0).map((chapter) => (
          <section className="atlas-chapter" key={chapter.id} aria-labelledby={`chapter-${chapter.id}`}>
            <h2 id={`chapter-${chapter.id}`}>{chapter.title}</h2>
            <AtlasToolList tools={chapter.tools} atlasSearch={atlasSearch} />
          </section>
        ))}
      </main>
    </div>
  );
}
