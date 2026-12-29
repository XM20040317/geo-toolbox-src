import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.world-timezones',
  title: '世界时区',
  subject: 'geography',
  stage: ['junior', 'primary', 'senior'],
  tags: ['地理', '世界', '时区', '经度', 'UTC'],
  description: '转动地球查看时区与昼夜分界，练习城市之间的跨日时间换算。',
  icon: 'clock',
  accent: '#5B6AB5',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./WorldTimezones').then((m) => ({ default: m.WorldTimezones })),
};
