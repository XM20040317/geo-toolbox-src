import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.vertical-zones',
  title: '山地垂直自然带与雪线 3D',
  subject: 'geography',
  stage: ['senior', 'junior'],
  description: '在立体雪山上调节纬度、海拔与坡向，观察垂直带谱数量与雪线高低变化。',
  tags: ['山地', '垂直自然带', '雪线', '林线', '坡向'],
  icon: 'snowline',
  accent: '#347C6C',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./VerticalZones').then(({ VerticalZones }) => ({ default: VerticalZones })),
};
