import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.plate-tectonics',
  title: '板块运动 · 海陆变迁',
  subject: 'geography',
  stage: ['junior'],
  tags: ['板块', '海陆变迁', '山脉', '裂谷', '海沟', '地震带', '环太平洋', '地中海-喜马拉雅'],
  description: '板块运动动画演示(碰撞成山/张裂成谷) + 六大板块与火山地震带',
  icon: 'sitemap',
  accent: '#E24B4A',
  offlineReady: true,
  entry: () => import('./PlateTectonics').then((m) => ({ default: m.PlateTectonics })),
};
