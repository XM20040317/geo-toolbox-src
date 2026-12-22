import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.terrain-explorer',
  title: '3D 地形与 GIS 探索台',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['地形', '地势三级阶梯', '高程剖面', 'GIS'],
  description: '在五种离线地貌沙盘中绘制高程剖面，联网时还可飞往卫星影像与真实地形中的地标。',
  icon: 'mountain',
  accent: '#557B42',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./TerrainExplorer').then((m) => ({ default: m.TerrainExplorer })),
};
