import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.map-projection',
  title: '地图投影变形实验室',
  subject: 'geography',
  stage: ['junior', 'senior'],
  description: '对比墨卡托、等面积与方位投影的变形特征，拖动国家对比真实面积。',
  tags: ['投影', '墨卡托', '等面积', '蒂索变形椭圆', '真实面积'],
  icon: 'projection',
  accent: '#0F697C',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./MapProjection').then(({ MapProjection }) => ({ default: MapProjection })),
};
