import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.world-countries',
  title: '世界地图认国家',
  subject: 'geography',
  stage: ['junior', 'primary'],
  tags: ['地理', '世界', '地图', '国家', '国旗', '首都'],
  description: '在世界地图上按洲搜索国家，查询中英文名称、首都和国旗，练习国家定位。',
  icon: 'world',
  accent: '#3B82C4',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./WorldCountries').then((m) => ({ default: m.WorldCountries })),
};
