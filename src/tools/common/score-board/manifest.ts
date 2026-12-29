import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'common.score-board',
  title: '小组计分板',
  subject: 'common',
  stage: ['primary', 'junior', 'senior'],
  tags: ['计分', '小组', '课堂管理', '竞赛'],
  description: '给各小组加减分，支持撤销和清零，适合课堂竞赛。',
  icon: 'trophy',
  accent: '#E1A100',
  offlineReady: true,
  entry: () => import('./ScoreBoard').then((m) => ({ default: m.ScoreBoard })),
};
