import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.moon-tides',
  title: '月相、日月食与潮汐 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['月相', '日食', '月食', '潮汐', '大潮', '小潮', '农历'],
  description: '三维演示月相变化、日食月食成因以及大潮小潮，含地球观测月相窗和实时引潮力振幅。',
  icon: 'moon-stars',
  accent: '#7C6CE0',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./MoonTides').then((m) => ({ default: m.MoonTides })),
};
