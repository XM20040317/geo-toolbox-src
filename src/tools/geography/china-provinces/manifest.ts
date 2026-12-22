import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.china-provinces',
  title: '中国省级行政区',
  subject: 'geography',
  stage: ['junior'],
  tags: ['地理', '中国', '行政区', 'WebGIS', '地图定位'],
  description: '在离线互动地图上查阅省级行政区、简称与行政中心，练习地图定位。',
  icon: 'map-2',
  accent: '#1D9E75',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ChinaProvinces').then((m) => ({ default: m.ChinaProvinces })),
};
