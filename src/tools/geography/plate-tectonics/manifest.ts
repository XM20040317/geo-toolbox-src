import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.plate-tectonics',
  title: '板块构造',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['板块', '海陆变迁', '山脉', '裂谷', '海沟', '地震带', '环太平洋', '地中海-喜马拉雅'],
  description: '对照板块分布与三维剖面，辨认生长边界、消亡边界及其地貌。',
  icon: 'sitemap',
  accent: '#E24B4A',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./PlateTectonics').then((m) => ({ default: m.PlateTectonics })),
};
