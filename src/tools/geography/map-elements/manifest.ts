import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.map-elements',
  title: '地图三要素',
  subject: 'geography',
  stage: ['junior'],
  tags: ['比例尺', '方向', '图例', '地图', '定向法', '换算'],
  description: '改变地图比例尺，测量两点距离和方位角，练习识别图例。',
  icon: 'compass',
  accent: '#1D9E75',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./MapElements').then((m) => ({ default: m.MapElements })),
};
