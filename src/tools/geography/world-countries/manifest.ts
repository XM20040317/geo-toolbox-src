import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.world-countries',
  title: '世界国家和地区',
  subject: 'geography',
  stage: ['junior', 'primary'],
  tags: ['地理', '世界', '地图', '国家', '国旗', '首都'],
  description: '按大洲查找国家和地区，查看首都和国旗，练习地图定位。',
  icon: 'world',
  accent: '#3B82C4',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./WorldCountries').then((m) => ({ default: m.WorldCountries })),
};
