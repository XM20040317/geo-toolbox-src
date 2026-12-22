import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.atmosphere-ocean',
  title: '大气环流与洋流 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['风带', '气压带', '三圈环流', '地转偏向力', '洋流'],
  description: '观察随季节移动的气压带、风带和世界洋流，在地球仪上发射气团并比较偏向。',
  icon: 'world',
  accent: '#2F8DAB',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./AtmosphereOcean').then((m) => ({ default: m.AtmosphereOcean })),
};
