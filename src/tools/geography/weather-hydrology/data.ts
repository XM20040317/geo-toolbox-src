import type { Question } from '../shared/useQuiz';

export type FrontKind = 'cold' | 'warm';
export type VortexKind = 'cyclone' | 'anticyclone' | 'typhoon';
export type Hemisphere = 'north' | 'south';

export const FRONT_FACTS = {
  cold: [
    { phase: '过境前', temp: '较高', pressure: '较低', weather: '晴朗温暖', rain: '无降水' },
    { phase: '过境时', temp: '骤降', pressure: '升高', weather: '大风、降温、雷雨或暴雪', rain: '短时强降水，雨区窄，多在锋后' },
    { phase: '过境后', temp: '较低', pressure: '较高', weather: '气温低、天气转晴', rain: '降水结束' },
  ],
  warm: [
    { phase: '过境前', temp: '较低', pressure: '较高', weather: '晴朗寒冷', rain: '无降水' },
    { phase: '过境时', temp: '回升', pressure: '降低', weather: '连续性降水、多云或有雾', rain: '范围广、强度小、时间长，多在锋前' },
    { phase: '过境后', temp: '较高', pressure: '较低', weather: '气温升高、天气转晴', rain: '降水结束' },
  ],
} as const;

export const VORTEX_FACTS: Record<VortexKind, { name: string; pressure: string; motion: string; weather: string; note: string }> = {
  cyclone: {
    name: '气旋（低气压）',
    pressure: '中心气压低',
    motion: '四周气流向中心辐合，中心气流上升',
    weather: '多阴雨、大风天气',
    note: '北半球近地面逆时针辐合，南半球顺时针辐合。',
  },
  anticyclone: {
    name: '反气旋（高气压）',
    pressure: '中心气压高',
    motion: '中心气流下沉，向四周辐散',
    weather: '天气晴朗、干燥',
    note: '北半球近地面顺时针辐散，南半球逆时针辐散。',
  },
  typhoon: {
    name: '台风（强烈热带气旋）',
    pressure: '中心气压极低',
    motion: '外围气流强烈辐合上升，形成螺旋云带',
    weather: '狂风暴雨，台风眼却晴朗平静',
    note: '北半球逆时针旋转，南半球顺时针旋转；眼壁风雨最强。',
  },
};

export const WATER_LINKS = [
  { id: 'evaporation', name: '蒸发', color: '#8fe4ff', description: '海洋表面的水吸收太阳辐射，由液态变成水汽进入大气。' },
  { id: 'transport', name: '水汽输送', color: '#c8f1ff', description: '海洋上空的水汽随大气环流（如夏季风）被输送到陆地上空。' },
  { id: 'precipitation', name: '降水', color: '#7bcfff', description: '水汽遇冷凝结，以雨、雪等形式降落到陆地表面。' },
  { id: 'runoff', name: '地表径流', color: '#42b8ff', description: '降水一部分沿地面和河流汇入海洋；城市硬化路面会使地表径流暴增。' },
  { id: 'infiltration', name: '下渗', color: '#4c9df0', description: '降水通过土壤孔隙渗入地下；硬化路面会显著减少下渗。' },
  { id: 'groundwater', name: '地下径流', color: '#3b7fe0', description: '渗入地下的水在含水层中缓慢流动，最终补给河流或直接汇入海洋。' },
] as const;

export type WaterLinkId = (typeof WATER_LINKS)[number]['id'];

export const FLOW_STATS = {
  natural: { infiltration: 42, runoff: 12, groundwater: 30 },
  urban: { infiltration: 10, runoff: 56, groundwater: 18 },
} as const;

export const QUIZ_QUESTIONS: Question[] = [
  {
    prompt: '冷锋过境时，常出现的天气是？',
    options: ['大风、降温、阴雨或降雪', '连续性降水，气温回升', '晴朗干燥，气温升高', '无风无雨，气压降低'],
    answer: '大风、降温、阴雨或降雪',
    explanation: '冷气团主动推进，迫使暖气团剧烈抬升，常带来大风、降温、雷雨或暴雪等剧烈天气。',
  },
  {
    prompt: '暖锋的降水主要出现在锋面的哪一侧？',
    options: ['锋前', '锋后', '只在锋面上空', '远离锋面的高压区'],
    answer: '锋前',
    explanation: '暖锋坡度较小，暖空气沿冷气团缓慢爬升，形成范围较宽的连续性降水，多出现在锋前。',
  },
  {
    prompt: '与暖锋相比，冷锋锋面的坡度特点是什么？',
    options: ['冷锋较陡', '暖锋较陡', '两者一样陡', '无法比较'],
    answer: '冷锋较陡',
    explanation: '冷气团推进快、密度大，像楔子一样插入暖气团下方，锋面陡，对流强烈。',
  },
  {
    prompt: '北半球气旋近地面水平气流的方向是？',
    options: ['逆时针向中心辐合', '顺时针向中心辐合', '逆时针向外辐散', '顺时针向外辐散'],
    answer: '逆时针向中心辐合',
    explanation: '北半球受地转偏向力向右偏，低气压四周气流逆时针向中心辐合，中心气流上升。',
  },
  {
    prompt: '北半球反气旋近地面水平气流的方向是？',
    options: ['顺时针向外辐散', '逆时针向中心辐合', '顺时针向中心辐合', '逆时针向外辐散'],
    answer: '顺时针向外辐散',
    explanation: '高气压中心气流下沉，近地面向四周辐散，北半球向右偏形成顺时针辐散。',
  },
  {
    prompt: '台风眼区天气的典型特点是什么？',
    options: ['晴朗平静、风力很小', '狂风暴雨、雷电交加', '连续性阴雨', '大风降温、雨雪交加'],
    answer: '晴朗平静、风力很小',
    explanation: '台风眼区气流以下沉为主，云消雨散；眼壁附近气流强烈上升，风雨最强。',
  },
  {
    prompt: '海陆间水循环中，使海水转化为水汽的环节是？',
    options: ['蒸发', '降水', '下渗', '地下径流'],
    answer: '蒸发',
    explanation: '海洋表面水分吸收热量蒸发成水汽，是海陆间水循环的起点。',
  },
  {
    prompt: '城市硬化路面后，水循环环节的典型变化是？',
    options: ['下渗减少、地表径流增加', '下渗增加、地表径流减少', '蒸发显著增加、降水减少', '地下径流显著增加'],
    answer: '下渗减少、地表径流增加',
    explanation: '硬化路面阻碍水分下渗，更多降水快速汇成地表径流，容易引发城市内涝。',
  },
  {
    prompt: '南半球气旋近地面水平气流的方向是？',
    options: ['顺时针向中心辐合', '逆时针向中心辐合', '顺时针向外辐散', '逆时针向外辐散'],
    answer: '顺时针向中心辐合',
    explanation: '南半球地转偏向力向左偏，低气压四周气流顺时针向中心辐合。',
  },
];
