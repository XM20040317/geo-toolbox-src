import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.fluvial-erosion',
  title: '河流地貌与水土流失 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  description: '演示河谷、曲流与牛轭湖、冲积扇和三角洲发育，调节植被和降雨，模拟黄土高原水土流失与治理。',
  tags: ['河流地貌', '牛轭湖', '冲积扇', '三角洲', '黄土高原', '水土保持'],
  icon: 'ripple',
  accent: '#0F5C6E',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./FluvialErosion').then((module) => ({ default: module.FluvialErosion })),
};
