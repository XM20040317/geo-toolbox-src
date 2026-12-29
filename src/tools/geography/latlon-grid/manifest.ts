import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.latlon-grid',
  title: '经纬网定位',
  subject: 'geography',
  stage: ['junior'],
  tags: ['地理', '经纬度', '经纬网', '定位', '读图'],
  description: '在地球仪和经纬网图上同步取点，练习判断半球、纬度带和经纬度。',
  icon: 'grid-dots',
  accent: '#1D9E75',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./LatLonGrid').then((m) => ({ default: m.LatLonGrid })),
};
