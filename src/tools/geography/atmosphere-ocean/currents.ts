export type Waypoint = readonly [lat: number, lon: number];
export type Current = {
  name: string;
  temperature: 'warm' | 'cold' | 'seasonal';
  path: readonly Waypoint[];
  description: string;
};

// Generalized surface routes, from upstream to downstream.
export const currents: readonly Current[] = [
  { name: '黑潮（日本暖流）', temperature: 'warm', path: [[13, 129], [21, 123.5], [26, 125], [31, 131], [34, 140], [36, 155]],
    description: '向日本南部海域输送热量。黑潮延伸体与亲潮交汇处水团混合，有利于形成渔场。' },
  { name: '墨西哥湾暖流', temperature: 'warm', path: [[24, -87], [24, -82], [28, -79], [34, -75], [38, -67], [41, -53]],
    description: '从佛罗里达海峡向东北输送暖水，在北美东岸近海与较冷水团相遇。' },
  { name: '北大西洋暖流', temperature: 'warm', path: [[41, -53], [46, -39], [49, -25], [54, -16], [58, -11], [64, 1]],
    description: '将热量输送到北大西洋东北部，有助于使西欧沿岸冬季较温和。' },
  { name: '秘鲁寒流', temperature: 'cold', path: [[-44, -78], [-34, -75], [-23, -73], [-15, -78], [-8, -82], [-4, -90]],
    description: '冷水和沿岸上升流有助于维持沿岸干旱，并将营养盐带到表层，支持秘鲁鳀渔业。' },
  { name: '本格拉寒流', temperature: 'cold', path: [[-36, 16], [-31, 14], [-24, 12], [-17, 10], [-13, 5]],
    description: '非洲西南岸的冷水及上升流促进沿海雾的形成，并支持高生产力渔场。' },
  { name: '加利福尼亚寒流', temperature: 'cold', path: [[49, -132], [43, -129], [37, -125], [31, -119], [24, -117], [18, -121]],
    description: '沿北美西岸向南流。冷水易使近海空气冷却成雾，沿岸上升流为渔场补充营养盐。' },
  { name: '西风漂流', temperature: 'cold', path: Array.from({ length: 25 }, (_, i) => [-54 - 4 * Math.cos(i * Math.PI / 6), -180 + i * 15] as const),
    description: '在南半球西风驱动下绕南极自西向东流动，连接太平洋、大西洋和印度洋。' },
  { name: '北印度洋季风洋流', temperature: 'seasonal', path: [[3, 49], [8, 54], [11, 63], [9, 72], [5.5, 79], [6, 85], [11, 90]],
    description: '夏季西南季风下，示意流路向东，索马里沿岸上升流旺盛。冬季东北季风下，示意流路反转向西。' },
];

export const monsoonReturn: readonly Waypoint[] = [[10, 90], [5, 85], [4, 79], [6, 72], [8, 63], [8, 54], [3, 49]];
