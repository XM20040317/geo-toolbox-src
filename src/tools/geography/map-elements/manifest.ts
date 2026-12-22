import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.map-elements',
  title: '地图三要素',
  subject: 'geography',
  stage: ['junior'],
  tags: ['比例尺', '方向', '图例', '地图', '定向法', '换算'],
  description: '比例尺换算 + 方向判读 + 图例识别',
  icon: 'compass',
  accent: '#1D9E75',
  offlineReady: true,
  entry: () => import('./MapElements').then((m) => ({ default: m.MapElements })),
};
