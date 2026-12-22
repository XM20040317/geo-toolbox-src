import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.earth-motion',
  title: '地球运动演示',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['地球运动', '公转', '自转', '昼夜', '四季', '太阳直射点', '二分二至'],
  description: '三维演示公转、自转和太阳直射，可调黄赤交角并练习判断四季、极昼极夜和昼长。',
  icon: 'world',
  accent: '#378ADD',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./EarthMotion').then((m) => ({ default: m.EarthMotion })),
};
