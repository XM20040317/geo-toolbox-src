import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.solar-system',
  title: '太阳系与地球宜居带 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  description: '观察八大行星公转轨道、自转方向与太阳系宜居带，理解地球存在生命的条件。',
  tags: ['太阳系', '行星', '宜居带', '小行星带', '自转', '公转'],
  icon: 'universe',
  accent: '#6149AE',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./SolarSystem').then(({ SolarSystem }) => ({ default: SolarSystem })),
};
