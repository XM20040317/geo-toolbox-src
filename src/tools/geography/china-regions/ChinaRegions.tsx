import { BOUNDARIES, REGIONS } from './regions';
import { ChinaZonesWorkbench } from '../shared/ChinaZonesWorkbench';

const facts = Object.fromEntries(REGIONS.map(({ id, facts: region }) => [id, [
  region.key, `气候：${region.climate}`, `地形：${region.terrain}`, `农业：${region.farm}`,
]]));
const lineInfo = {
  qinhuai: { name: '秦岭—淮河', factor: '气温和降水', detail: '大致与 1 月 0℃ 等温线、800 毫米年等降水量线一致，分隔北方与南方。' },
  monsoon: { name: '约 400 毫米年等降水量线', factor: '降水', detail: '北方与西北的分界大致沿季风区边缘，与 400 毫米年等降水量线接近。' },
  plateau: { name: '第一、二级地势阶梯界线', factor: '地势', detail: '昆仑山—祁连山—横断山脉一线分隔青藏高原与周边地区。' },
};
const boundaries = BOUNDARIES.map((item) => ({ ...item, name: lineInfo[item.id as keyof typeof lineInfo].name }));
const boundaryFacts = Object.fromEntries(Object.entries(lineInfo).map(([id, item]) => [id, item.detail]));
const exercises = [
  ...REGIONS.map(({ id, name }) => ({
    id, question: { prompt: '地图上高亮的是哪个地理区域？', answer: name,
      options: REGIONS.map((region) => region.name), explanation: facts[id][0] },
  })),
  ...Object.entries(lineInfo).map(([id, item]) => ({
    id, boundary: true, question: { prompt: '图中标出的区域分界线，主要由什么因素决定？', answer: item.factor,
      options: ['气温和降水', '降水', '地势', '人口密度'], explanation: item.detail },
  })),
];

export function ChinaRegions() {
  return <ChinaZonesWorkbench zones={REGIONS} {...{ boundaries, facts, boundaryFacts, exercises }} />;
}
