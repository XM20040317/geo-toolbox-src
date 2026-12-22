import { BOUNDARIES, CLIMATES } from './climate';
import { ChinaZonesWorkbench } from '../shared/ChinaZonesWorkbench';

const facts: Record<string, string[]> = {
  continental: ['冬冷夏热，气温年较差大。', '降水少，多集中在夏季。', '代表城市：乌鲁木齐。'],
  temperate: ['夏季高温，冬季寒冷。', '夏季多雨，冬季干燥。', '代表城市：北京、沈阳。'],
  subtropical: ['夏季高温，冬季温和。', '夏季降水较多，冬季相对少雨。', '代表城市：上海、长沙。'],
  tropical: ['全年高温。', '降水集中在雨季，旱雨季分明。', '代表城市：三亚、景洪。'],
  highland: ['海拔高，气温较低，日较差大。', '降水季节变化明显，随海拔和坡向而异。', '代表城市：拉萨。'],
};
const boundaryFacts = {
  tropic: '北回归线附近是热带向亚热带过渡的教学示意，实际气候界线受地形和季风影响。',
  qinhuai: '秦岭—淮河附近是温带季风气候与亚热带季风气候的重要过渡界线。',
  monsoon: '大兴安岭—阴山—贺兰山等地附近为季风区向非季风区的过渡带。',
  plateau: '青藏高原边缘反映海拔突变对气温和降水的影响。',
};
const exercises = CLIMATES.map(({ id, name }) => ({
  id, question: { prompt: '地图上高亮的是哪种气候？', answer: name,
    options: CLIMATES.map((climate) => climate.name), explanation: facts[id].join('') },
}));

export function ChinaClimate() {
  return <ChinaZonesWorkbench zones={CLIMATES} boundaries={BOUNDARIES} {...{ facts, boundaryFacts, exercises }} />;
}
