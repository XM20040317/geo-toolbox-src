import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.weather-hydrology',
  title: '天气系统与水循环 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['冷锋', '暖锋', '气旋', '反气旋', '台风', '水循环', '天气系统'],
  description: '三维演示冷锋、暖锋、气旋与反气旋、台风眼及海陆间水循环，支持过境过程与人类活动模拟。',
  icon: 'cloud-storm',
  accent: '#2B7FB8',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./WeatherHydrology').then((m) => ({ default: m.WeatherHydrology })),
};
