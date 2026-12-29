import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.seismic-volcano',
  title: '地震与火山带',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['地震带', '火山带', '板块边界', '环太平洋', '地中海—喜马拉雅'],
  description: '查看历史地震和活火山的分布，比较震级、震源深度与板块边界。',
  icon: 'volcano',
  accent: '#D45A34',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./SeismicVolcano').then((m) => ({ default: m.SeismicVolcano })),
};
