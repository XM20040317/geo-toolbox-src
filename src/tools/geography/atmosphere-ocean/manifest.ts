import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.atmosphere-ocean',
  title: '大气环流与洋流',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['风带', '气压带', '三圈环流', '地转偏向力', '洋流'],
  description: '观察气压带和风带的季节移动，比较南北半球的气团偏转与世界洋流。',
  icon: 'world',
  accent: '#2F8DAB',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./AtmosphereOcean').then((m) => ({ default: m.AtmosphereOcean })),
};
