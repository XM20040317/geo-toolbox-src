import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.world-timezones',
  title: '全球时区分布',
  subject: 'geography',
  stage: ['junior', 'primary'],
  tags: ['地理', '世界', '时区', '经度', 'UTC'],
  description: '全球时区分布图,按经度每15°一小时,点地图查看时区',
  icon: 'clock',
  accent: '#5B6AB5',
  offlineReady: true,
  entry: () => import('./WorldTimezones').then((m) => ({ default: m.WorldTimezones })),
};
