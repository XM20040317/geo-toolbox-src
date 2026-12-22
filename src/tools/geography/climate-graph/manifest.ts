import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.climate-graph',
  title: '气候直方图判读',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['气候', '气温曲线', '降水量', '判读', '以温定带', '以水定型'],
  description: '在三维地球上定位代表城市，联动气温与降水图练习以温定带、以水定型。',
  icon: 'chart-bar',
  accent: '#378ADD',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ClimateGraph').then((m) => ({ default: m.ClimateGraph })),
};
