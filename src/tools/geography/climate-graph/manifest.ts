import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.climate-graph',
  title: '气候统计图判读',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['气候', '气温曲线', '降水量', '判读', '以温定带', '以水定型'],
  description: '对照各城市的气温曲线和降水柱状图，练习判读气候类型。',
  icon: 'chart-bar',
  accent: '#378ADD',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./ClimateGraph').then((m) => ({ default: m.ClimateGraph })),
};
