import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.china-regions',
  title: '中国四大地理区域',
  subject: 'geography',
  stage: ['junior'],
  tags: ['四大地理区域', '北方', '南方', '西北', '青藏', '秦岭淮河'],
  description: '在地图上识别四大地理区域及三条分界线，分析区域划分的主导因素。',
  icon: 'map-2',
  accent: '#15A98B',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ChinaRegions').then((m) => ({ default: m.ChinaRegions })),
};
