import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.moon-tides',
  title: '月相、日月食与潮汐',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['月相', '日食', '月食', '潮汐', '大潮', '小潮', '农历'],
  description: '转动月球观察月相，比较日食、月食和大潮、小潮的形成条件。',
  icon: 'moon-stars',
  accent: '#7C6CE0',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./MoonTides').then((m) => ({ default: m.MoonTides })),
};
