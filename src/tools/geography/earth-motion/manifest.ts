import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.earth-motion',
  title: '地球自转与公转',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['地球运动', '公转', '自转', '昼夜', '四季', '太阳直射点', '二分二至'],
  description: '调节日期和黄赤交角，观察太阳直射点与昼夜变化，练习判断季节。',
  icon: 'world',
  accent: '#378ADD',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./EarthMotion').then((m) => ({ default: m.EarthMotion })),
};
