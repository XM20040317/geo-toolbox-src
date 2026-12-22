import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.seismic-volcano',
  title: '全球地震与火山带 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['地震带', '火山带', '板块边界', '环太平洋', '地中海—喜马拉雅'],
  description: '在三维地球上观察全球大地震、活火山与板块边界，可点击查看震级深度，并按需拉取 USGS 实时地震。',
  icon: 'volcano',
  accent: '#D45A34',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./SeismicVolcano').then((m) => ({ default: m.SeismicVolcano })),
};
