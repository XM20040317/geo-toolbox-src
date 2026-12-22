import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.latlon-grid',
  title: '经纬网定位',
  subject: 'geography',
  stage: ['junior'],
  tags: ['地理', '经纬度', '经纬网', '定位', '读图'],
  description: '在三维地球与二维经纬网之间同步定位，判断半球和纬度带，用大圆距离批改练习。',
  icon: 'grid-dots',
  accent: '#1D9E75',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./LatLonGrid').then((m) => ({ default: m.LatLonGrid })),
};
