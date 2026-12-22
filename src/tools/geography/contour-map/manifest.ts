import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.contour-map',
  title: '等高线地形图',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['等高线', '地形图', '山峰', '山脊', '山谷', '鞍部', '陡崖'],
  description: '联动二维等高线和三维地形，绘制地形剖面并练习识别五种地形部位。',
  icon: 'map-2',
  accent: '#BA7517',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ContourMap').then((m) => ({ default: m.ContourMap })),
};
