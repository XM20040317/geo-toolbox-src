import type { Question } from '../shared/useQuiz';

export const rocks = [
  { name: '岩浆', example: '熔融物质', color: '#f86c40', note: '岩石在高温下部分或全部重熔形成岩浆。岩浆冷却凝固后形成岩浆岩。' },
  { name: '侵入岩', example: '花岗岩', color: '#daaaa6', note: '岩浆在地下缓慢冷却，矿物晶体较粗大。花岗岩是典型侵入岩。' },
  { name: '喷出岩', example: '玄武岩', color: '#657784', note: '熔岩喷出地表后快速冷却，晶粒细小，部分样品具有气孔。' },
  { name: '沉积岩', example: '砂岩、页岩、石灰岩', color: '#d6a358', note: '风化产物经过侵蚀、搬运、堆积和压实胶结可形成碎屑沉积岩。石灰岩也可由生物遗骸和化学沉淀形成。' },
  { name: '变质岩', example: '大理岩、片麻岩', color: '#9a83af', note: '原岩在高温、高压等条件下发生固态变化。例如石灰岩变成大理岩，花岗岩可变成片麻岩。' },
] as const;

export const paths = [
  { from: 0, to: 1, process: '地下冷却凝固', color: '#ffb17b' },
  { from: 0, to: 2, process: '喷出后冷却凝固', color: '#ef814f' },
  { from: 1, to: 3, process: '风化侵蚀 → 搬运沉积 → 固结成岩', color: '#78d1ce' },
  { from: 2, to: 3, process: '风化侵蚀 → 搬运沉积 → 固结成岩', color: '#78d1ce' },
  { from: 3, to: 4, process: '变质作用', color: '#bda2ec' },
  { from: 4, to: 0, process: '重熔再生', color: '#f09b9d' },
  { from: 1, to: 4, process: '变质作用', color: '#bda2ec' },
  { from: 2, to: 4, process: '变质作用', color: '#bda2ec' },
  { from: 4, to: 3, process: '风化侵蚀 → 搬运沉积 → 固结成岩', color: '#78d1ce' },
  { from: 1, to: 0, process: '重熔再生', color: '#f09b9d' },
  { from: 2, to: 0, process: '重熔再生', color: '#f09b9d' },
  { from: 3, to: 0, process: '重熔再生', color: '#f09b9d' },
] as const;
export const overviewPathCount = 6;

export const structures = {
  anticline: {
    title: '背斜', bend: '岩层向上拱起', age: '中心老，两翼新', early: '背斜成山', late: '背斜成谷',
    note: '背斜顶部受张力作用，裂隙较发育。顶部侵蚀快于两翼时，原来的山脊可演化成谷地。',
    use: '有储集层和盖层时，油气可在背斜高处聚集。拱形背斜可作隧道比选位置，仍须评估岩体裂隙和地下水。',
  },
  syncline: {
    title: '向斜', bend: '岩层向下弯曲', age: '中心新，两翼老', early: '向斜成谷', late: '向斜成山',
    note: '向斜槽部受到挤压，岩层可较致密抗蚀。两翼被侵蚀削低后，原来的谷地可演化成山脊。',
    use: '两翼透水层向槽部汇集，下方遇隔水层时，可形成地下水储集构造。',
  },
  fault: {
    title: '断层', bend: '岩层断裂并发生相对位移', age: '对比同一岩层的错断', early: '地垒抬升 · 地堑下陷', late: '断崖削低 · 谷地展宽',
    note: '两条断层之间相对上升的断块称为地垒，如华山、庐山、泰山。两条断层之间相对下沉的断块称为地堑，如渭河平原、汾河谷地。',
    use: '工程宜避让活动断层及破碎带。地下水沿导水裂隙上升并与地表相交时，可出现泉水。',
  },
} as const;
export type StructureId = keyof typeof structures;

export const questions: Question[] = [
  { prompt: '花岗岩是岩浆在地下缓慢冷却形成的，属于哪类岩石？', options: ['侵入岩', '喷出岩', '沉积岩', '变质岩'], answer: '侵入岩', explanation: '地下缓慢冷却给矿物晶体留下较长的生长时间。' },
  { prompt: '从石灰岩到大理岩，应沿哪条转化箭头？', options: ['冷却凝固', '堆积作用', '变质作用', '重熔再生'], answer: '变质作用', explanation: '石灰岩在高温、高压下发生固态重结晶，形成大理岩。' },
  { prompt: '褶皱经侵蚀后表面成为谷地，岩层中心老、两翼新。该构造是什么？', options: ['向斜', '背斜', '地堑', '断崖'], answer: '背斜', explanation: '背斜可因顶部优先受侵蚀而成谷，岩层的新老关系仍显示中心老、两翼新。' },
  { prompt: '向斜槽部抗蚀、两翼被削低，可能形成什么地貌？', options: ['向斜山', '背斜谷', '喷火口', '地堑'], answer: '向斜山', explanation: '相对耐蚀的槽部可在长期侵蚀后成为山脊。' },
  { prompt: '有合适储集层和盖层时，找油气和找地下水通常分别优先考察哪里？', options: ['背斜顶部、向斜槽部', '向斜槽部、背斜顶部', '都在断崖顶部'], answer: '背斜顶部、向斜槽部', explanation: '油气可向背斜高处迁移；向斜槽部在有隔水层时可汇集地下水。' },
  { prompt: '评估隧道线路时，下列初步判断哪项更合理？', options: ['避让活动断层，评估背斜岩体条件', '沿活动断层修建', '只按地表高低判断'], answer: '避让活动断层，评估背斜岩体条件', explanation: '活动断层与破碎带存在错动和涌水风险。选址仍须勘察围岩、裂隙和水文。' },
];
