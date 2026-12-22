import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.world-countries',
  title: '世界地图认国家',
  subject: 'geography',
  stage: ['junior', 'primary'],
  tags: ['地理', '世界', '地图', '国家', '国旗', '首都'],
  description: '点国家看名称 / 首都 / 国旗;练习模式按提示找国家',
  icon: 'world',
  accent: '#3B82C4',
  offlineReady: true,
  entry: () => import('./WorldCountries').then((m) => ({ default: m.WorldCountries })),
};
