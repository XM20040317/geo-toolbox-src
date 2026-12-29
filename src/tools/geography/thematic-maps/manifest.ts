import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.thematic-maps',
  title: '中国专题地图',
  subject: 'geography',
  stage: ['junior'],
  tags: ['专题图', '地势', '降水量', '气温', '山脉', '气候', '速查'],
  description: '切换地势、气温、降水和人口等专题图，比较空间分布。',
  icon: 'mountain',
  accent: '#E08A4B',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ThematicMaps').then((m) => ({ default: m.ThematicMaps })),
};
