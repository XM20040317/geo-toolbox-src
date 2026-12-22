import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.plate-tectonics',
  title: '板块运动 · 海陆变迁',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['板块', '海陆变迁', '山脉', '裂谷', '海沟', '地震带', '环太平洋', '地中海-喜马拉雅'],
  description: '切换三维板块运动、平面分布与地球仪，辨识生长与消亡边界及其典型地貌。',
  icon: 'sitemap',
  accent: '#E24B4A',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./PlateTectonics').then((m) => ({ default: m.PlateTectonics })),
};
