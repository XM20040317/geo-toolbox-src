import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.solar-altitude',
  title: '太阳视运动与日影 3D',
  subject: 'geography',
  stage: ['junior', 'senior'],
  tags: ['太阳高度', '日影', '二分二至', '极昼极夜'],
  description: '在三维天球中改变纬度、日期和地方太阳时，观察日出日落、太阳轨迹和日影。',
  icon: 'sun',
  accent: '#B46D2A',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./SolarAltitude').then((m) => ({ default: m.SolarAltitude })),
};
