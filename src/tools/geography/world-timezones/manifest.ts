import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.world-timezones',
  title: '全球时区分布',
  subject: 'geography',
  stage: ['junior', 'primary', 'senior'],
  tags: ['地理', '世界', '时区', '经度', 'UTC'],
  description: '在三维地球上观察昼夜与理想时区，查询城市民用时间并练习跨日换算。',
  icon: 'clock',
  accent: '#5B6AB5',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./WorldTimezones').then((m) => ({ default: m.WorldTimezones })),
};
