import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.weather-hydrology',
  title: '天气系统与水循环',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['冷锋', '暖锋', '气旋', '反气旋', '台风', '水循环', '天气系统'],
  description: '演示冷暖锋过境、气旋和水循环，比较自然流域与城市地表的径流。',
  icon: 'cloud-storm',
  accent: '#2B7FB8',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./WeatherHydrology').then((m) => ({ default: m.WeatherHydrology })),
};
