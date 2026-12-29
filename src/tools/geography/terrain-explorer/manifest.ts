import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.terrain-explorer',
  title: '三维地形与高程剖面',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['地形', '地势三级阶梯', '高程剖面', 'GIS'],
  description: '在五种地貌模型中绘制高程剖面，联网后可查看卫星影像和实际地形。',
  icon: 'mountain',
  accent: '#557B42',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./TerrainExplorer').then((m) => ({ default: m.TerrainExplorer })),
};
