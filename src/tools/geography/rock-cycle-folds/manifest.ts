import type { ToolManifest } from '../../../core/types';

export const manifest: ToolManifest = {
  id: 'geography.rock-cycle-folds',
  title: '岩石圈物质循环与地质构造 3D',
  subject: 'geography',
  stage: ['senior', 'junior'],
  description: '演示三大类岩石转化循环，以及背斜向斜地形倒置与断层构造选址。',
  tags: ['岩石循环', '褶皱', '背斜', '向斜', '断层', '地形倒置'],
  icon: 'rock-layers',
  accent: '#A16B49',
  offlineReady: true,
  layout: 'workbench',
  entry: () => import('./RockCycleFolds').then(({ RockCycleFolds }) => ({ default: RockCycleFolds })),
};
