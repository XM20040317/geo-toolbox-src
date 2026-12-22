import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.thematic-maps',
  title: '专题图速查',
  subject: 'geography',
  stage: ['junior'],
  tags: ['专题图', '地势', '降水量', '气温', '山脉', '气候', '速查'],
  description: '探索中国分级设色和三维柱状专题图，对比地势、气候和人口分布。',
  icon: 'mountain',
  accent: '#E08A4B',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ThematicMaps').then((m) => ({ default: m.ThematicMaps })),
};
