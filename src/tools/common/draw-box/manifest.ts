import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'common.draw-box',
  title: '抽题盒',
  subject: 'common',
  stage: ['primary', 'junior', 'senior'],
  tags: ['抽题', '随机', '提问', '复习'],
  description: '从题目或条目中随机抽取一张，适合课堂提问和复习。',
  icon: 'cards',
  accent: '#6AB04C',
  offlineReady: true,
  entry: () => import('./DrawBox').then((m) => ({ default: m.DrawBox })),
};
