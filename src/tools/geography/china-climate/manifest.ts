import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.china-climate',
  title: '中国气候类型',
  subject: 'geography',
  stage: ['junior'],
  tags: ['地理', '中国', '气候', 'WebGIS', '地图定位'],
  description: '观察中国五种主要气候及分界线，对比气温、降水和代表城市。',
  icon: 'cloud-rain',
  accent: '#E1A100',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ChinaClimate').then((m) => ({ default: m.ChinaClimate })),
};
