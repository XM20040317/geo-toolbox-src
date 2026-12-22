import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.thematic-maps',
  title: '专题图速查',
  subject: 'geography',
  stage: ['junior'],
  tags: ['专题图', '地势', '降水量', '气温', '山脉', '气候', '速查'],
  description: '地势阶梯 / 年降水量 / 气温 / 山脉 / 气候类型 中国专题图速查',
  icon: 'mountain',
  accent: '#E08A4B',
  offlineReady: true,
  entry: () => import('./ThematicMaps').then((m) => ({ default: m.ThematicMaps })),
};
