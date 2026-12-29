import { byId, plateAt } from '../plate-tectonics/plates';

export type DepthClass = 'shallow' | 'intermediate' | 'deep';

export interface Quake {
  id: string;
  name: string;
  lat: number;
  lon: number;
  magnitude: number;
  depth: number;
  year: string;
  date: string;
  belt: string;
  plate: string;
  description: string;
  live?: boolean;
}

export interface Volcano {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  elevation: number;
  lastEruption: string;
  type: string;
  belt: string;
  plate: string;
  description: string;
}

export function depthClass(depth: number): DepthClass {
  if (depth < 70) return 'shallow';
  if (depth < 300) return 'intermediate';
  return 'deep';
}

export const DEPTH_META: Record<DepthClass, { label: string; hex: number; css: string; range: string }> = {
  shallow: { label: '浅源地震', hex: 0xff6040, css: '#ff6040', range: '< 70 km' },
  intermediate: { label: '中源地震', hex: 0xffb347, css: '#ffb347', range: '70–300 km' },
  deep: { label: '深源地震', hex: 0x8f7cff, css: '#8f7cff', range: '≥ 300 km' },
};

export function plateNameAt(lat: number, lon: number) {
  return byId(plateAt(lon, lat)).name;
}

/** Approximate trace of the Pacific Ring of Fire, stored as [lat, lon]. */
export const RING_OF_FIRE: [number, number][] = [
  [-44, -74], [-36, -72.5], [-27, -71], [-17, -73], [-6, -80], [2, -79], [9, -84],
  [15, -95], [20, -105], [28, -113], [36, -121], [45, -124], [55, -133], [59, -148],
  [56, -164], [52, 178], [52, 166], [55, 160.5], [48, 153], [41, 144], [35, 140],
  [27, 130], [20, 122], [13, 123.5], [5, 125], [-3, 128], [-8, 120], [-8.5, 110],
  [-6, 105], [-3, 101], [2, 96],
];

type QuakeSeed = Omit<Quake, 'plate'>;

const QUAKE_SEEDS: QuakeSeed[] = [
  {
    id: 'chile-1960', name: '智利瓦尔迪维亚地震', lat: -39.81, lon: -73.5, magnitude: 9.5, depth: 35,
    year: '1960', date: '1960-05-22', belt: '环太平洋地震带',
    description: '仪器记录以来震级最大的地震。纳斯卡板块俯冲到南美板块之下，引发横跨太平洋的巨大海啸。',
  },
  {
    id: 'alaska-1964', name: '美国阿拉斯加地震', lat: 61.0, lon: -147.65, magnitude: 9.2, depth: 25,
    year: '1964', date: '1964-03-28', belt: '环太平洋地震带',
    description: '太平洋板块向北俯冲至北美板块之下，阿拉斯加南部沿海大范围抬升，安克雷奇等地严重破坏。',
  },
  {
    id: 'sumatra-2004', name: '苏门答腊—安达曼地震', lat: 3.32, lon: 95.95, magnitude: 9.1, depth: 30,
    year: '2004', date: '2004-12-26', belt: '环太平洋地震带',
    description: '印度洋板块沿巽他海沟俯冲，破裂带延伸上千千米，引发印度洋大海啸。',
  },
  {
    id: 'tohoku-2011', name: '东日本大地震', lat: 38.3, lon: 142.37, magnitude: 9.0, depth: 29,
    year: '2011', date: '2011-03-11', belt: '环太平洋地震带',
    description: '太平洋板块俯冲到鄂霍次克板块之下，引发强烈海啸和福岛核泄漏事故。',
  },
  {
    id: 'kamchatka-1952', name: '堪察加地震', lat: 52.76, lon: 160.06, magnitude: 9.0, depth: 22,
    year: '1952', date: '1952-11-04', belt: '环太平洋地震带',
    description: '太平洋板块向堪察加半岛之下俯冲，海啸波及整个太平洋沿岸。',
  },
  {
    id: 'maule-2010', name: '智利马乌莱地震', lat: -35.85, lon: -72.72, magnitude: 8.8, depth: 35,
    year: '2010', date: '2010-02-27', belt: '环太平洋地震带',
    description: '纳斯卡板块与南美板块汇聚边界上的逆冲型巨震，智利中部沿海受灾严重。',
  },
  {
    id: 'ecuador-1906', name: '厄瓜多尔近海地震', lat: 1.0, lon: -81.5, magnitude: 8.8, depth: 20,
    year: '1906', date: '1906-01-31', belt: '环太平洋地震带',
    description: '南美板块西北缘俯冲带的大型地震，产生显著海啸。',
  },
  {
    id: 'aleutian-1957', name: '阿留申群岛地震', lat: 51.5, lon: -175.6, magnitude: 8.6, depth: 25,
    year: '1957', date: '1957-03-09', belt: '环太平洋地震带',
    description: '太平洋板块在阿留申海沟俯冲形成的逆冲巨震，海啸横跨太平洋。',
  },
  {
    id: 'sumatra-2012', name: '苏门答腊北部地震', lat: 2.31, lon: 93.06, magnitude: 8.6, depth: 20,
    year: '2012', date: '2012-04-11', belt: '环太平洋地震带',
    description: '发生在俯冲带外侧印度洋板块内部的大走滑型地震，是少见的板内巨震。',
  },
  {
    id: 'nias-2005', name: '苏门答腊尼亚斯地震', lat: 2.09, lon: 97.01, magnitude: 8.6, depth: 30,
    year: '2005', date: '2005-03-28', belt: '环太平洋地震带',
    description: '继2004年印度洋大地震之后的又一次俯冲带强震，进一步释放巽他海沟应力。',
  },
  {
    id: 'illapel-2015', name: '智利伊亚佩尔地震', lat: -31.57, lon: -71.67, magnitude: 8.3, depth: 25,
    year: '2015', date: '2015-09-16', belt: '环太平洋地震带',
    description: '智利中部沿海俯冲带强震，触发海啸预警和大范围疏散。',
  },
  {
    id: 'kuril-2006', name: '千岛群岛地震', lat: 46.59, lon: 153.26, magnitude: 8.3, depth: 10,
    year: '2006', date: '2006-11-15', belt: '环太平洋地震带',
    description: '太平洋板块向千岛—堪察加海沟俯冲的逆冲型地震。',
  },
  {
    id: 'okhotsk-2013', name: '鄂霍次克海深源地震', lat: 54.87, lon: 153.28, magnitude: 8.3, depth: 609,
    year: '2013', date: '2013-05-24', belt: '环太平洋地震带',
    description: '震源位于地幔深处的深源地震，地面破坏较轻，但震感传播范围很广。',
  },
  {
    id: 'bolivia-1994', name: '玻利维亚深源地震', lat: -13.84, lon: -67.55, magnitude: 8.2, depth: 631,
    year: '1994', date: '1994-06-09', belt: '环太平洋地震带',
    description: '南美俯冲带深部板片内的深源地震，震源深度超过600千米。',
  },
  {
    id: 'fiji-2018', name: '斐济深源地震', lat: -18.18, lon: 178.11, magnitude: 8.2, depth: 600,
    year: '2018', date: '2018-08-19', belt: '环太平洋地震带',
    description: '太平洋板块俯冲板片深处的深源地震，几乎没有地表破坏。',
  },
  {
    id: 'sichuan-2008', name: '中国四川汶川地震', lat: 31.0, lon: 103.32, magnitude: 8.0, depth: 14,
    year: '2008', date: '2008-05-12', belt: '地中海—喜马拉雅地震带',
    description: '印度洋板块与亚欧板块碰撞挤压，龙门山断裂带逆冲错动，造成重大人员伤亡和滑坡堰塞湖等次生灾害。',
  },
  {
    id: 'mexico-1985', name: '墨西哥米却肯地震', lat: 18.19, lon: -102.53, magnitude: 8.0, depth: 20,
    year: '1985', date: '1985-09-19', belt: '环太平洋地震带',
    description: '科科斯板块向北美板块之下俯冲，远距离的墨西哥城因盆地效应破坏严重。',
  },
  {
    id: 'haiyuan-1920', name: '中国宁夏海原地震', lat: 36.6, lon: 105.75, magnitude: 8.5, depth: 15,
    year: '1920', date: '1920-12-16', belt: '大陆内部地震带',
    description: '发生在青藏高原东北缘海原断裂带上的走滑型大地震，是中国近代著名大地震之一。',
  },
  {
    id: 'sanfrancisco-1906', name: '美国旧金山地震', lat: 37.75, lon: -122.55, magnitude: 7.9, depth: 8,
    year: '1906', date: '1906-04-18', belt: '板块边界地震带',
    description: '太平洋板块与北美板块沿圣安德烈斯转换断层发生走滑错动，旧金山大火造成巨大损失。',
  },
  {
    id: 'peru-1970', name: '秘鲁安卡什地震', lat: -9.2, lon: -78.8, magnitude: 7.9, depth: 45,
    year: '1970', date: '1970-05-31', belt: '环太平洋地震带',
    description: '纳斯卡板块俯冲引发强震，触发瓦斯卡兰山大雪崩，掩埋山麓城镇。',
  },
  {
    id: 'tangshan-1976', name: '中国河北唐山地震', lat: 39.63, lon: 118.18, magnitude: 7.8, depth: 15,
    year: '1976', date: '1976-07-28', belt: '大陆内部地震带',
    description: '发生在华北块体内部活动断裂上的强震，造成唐山市区严重破坏。',
  },
  {
    id: 'nepal-2015', name: '尼泊尔廓尔喀地震', lat: 28.23, lon: 84.73, magnitude: 7.8, depth: 8,
    year: '2015', date: '2015-04-25', belt: '地中海—喜马拉雅地震带',
    description: '印度洋板块持续向北挤压亚欧板块，喜马拉雅前缘逆冲断裂活动，加德满都等地受灾。',
  },
  {
    id: 'turkey-2023', name: '土耳其卡赫拉曼马拉什地震', lat: 37.17, lon: 37.03, magnitude: 7.8, depth: 10,
    year: '2023', date: '2023-02-06', belt: '地中海—喜马拉雅地震带',
    description: '阿拉伯板块向北挤压安纳托利亚板块，东安纳托利亚断裂带发生强烈走滑错动。',
  },
  {
    id: 'kaikoura-2016', name: '新西兰凯库拉地震', lat: -42.73, lon: 173.05, magnitude: 7.8, depth: 15,
    year: '2016', date: '2016-11-14', belt: '板块边界地震带',
    description: '太平洋板块与澳大利亚板块斜向汇聚，多条断层同时破裂，造成海岸抬升。',
  },
  {
    id: 'gujarat-2001', name: '印度古吉拉特地震', lat: 23.41, lon: 70.23, magnitude: 7.7, depth: 16,
    year: '2001', date: '2001-01-26', belt: '大陆内部地震带',
    description: '印度板块内部罕见的强震，说明大陆内部古老断裂也可能重新活动。',
  },
  {
    id: 'izmit-1999', name: '土耳其伊兹米特地震', lat: 40.75, lon: 29.86, magnitude: 7.6, depth: 17,
    year: '1999', date: '1999-08-17', belt: '地中海—喜马拉雅地震带',
    description: '北安纳托利亚断裂带发生走滑破裂，沿断裂带城镇遭到严重破坏。',
  },
  {
    id: 'hualien-2024', name: '中国台湾花莲地震', lat: 23.82, lon: 121.56, magnitude: 7.4, depth: 15,
    year: '2024', date: '2024-04-03', belt: '环太平洋地震带',
    description: '菲律宾海板块与欧亚板块碰撞挤压，花莲近海发生强震并引发山体滑坡。',
  },
  {
    id: 'kobe-1995', name: '日本阪神地震', lat: 34.6, lon: 135.0, magnitude: 7.3, depth: 16,
    year: '1995', date: '1995-01-17', belt: '环太平洋地震带',
    description: '日本内陆活跃断层错动造成的直下型地震，神户市区高架桥和建筑严重损毁。',
  },
  {
    id: 'puebla-2017', name: '墨西哥普埃布拉地震', lat: 18.58, lon: -98.47, magnitude: 7.1, depth: 48,
    year: '2017', date: '2017-09-19', belt: '环太平洋地震带',
    description: '俯冲带板片内部的中源地震，墨西哥城多栋建筑倒塌。',
  },
  {
    id: 'haiti-2010', name: '海地地震', lat: 18.44, lon: -72.53, magnitude: 7.0, depth: 13,
    year: '2010', date: '2010-01-12', belt: '板块边界地震带',
    description: '加勒比板块与北美板块边界恩里基约断裂走滑错动，太子港遭受毁灭性破坏。',
  },
];

export const EARTHQUAKES: Quake[] = QUAKE_SEEDS.map((quake) => ({ ...quake, plate: plateNameAt(quake.lat, quake.lon) }));

type VolcanoSeed = Omit<Volcano, 'plate'>;

const VOLCANO_SEEDS: VolcanoSeed[] = [
  {
    id: 'fuji', name: '富士山', country: '日本', lat: 35.36, lon: 138.73, elevation: 3776,
    lastEruption: '1707年', type: '成层火山', belt: '环太平洋火山带',
    description: '日本最高峰，最近一次喷发为1707年宝永喷发，山体呈典型圆锥形。',
  },
  {
    id: 'vesuvius', name: '维苏威火山', country: '意大利', lat: 40.82, lon: 14.43, elevation: 1281,
    lastEruption: '1944年', type: '成层火山', belt: '地中海—喜马拉雅火山带',
    description: '公元79年剧烈喷发掩埋了庞贝古城，位于那不勒斯湾沿岸人口稠密区。',
  },
  {
    id: 'etna', name: '埃特纳火山', country: '意大利', lat: 37.75, lon: 14.99, elevation: 3357,
    lastEruption: '持续活动', type: '成层火山', belt: '地中海—喜马拉雅火山带',
    description: '欧洲最高、最活跃的火山之一，频繁的溢流式喷发塑造了西西里岛景观。',
  },
  {
    id: 'stromboli', name: '斯特龙博利火山', country: '意大利', lat: 38.79, lon: 15.21, elevation: 924,
    lastEruption: '持续活动', type: '成层火山', belt: '地中海—喜马拉雅火山带',
    description: '位于第勒尼安海，以频繁的小规模爆炸式喷发闻名，被称为“地中海的灯塔”。',
  },
  {
    id: 'santorini', name: '圣托里尼火山', country: '希腊', lat: 36.4, lon: 25.4, elevation: 367,
    lastEruption: '1950年', type: '破火山口', belt: '地中海—喜马拉雅火山带',
    description: '米诺斯文明时期的大喷发形成破火山口，爱琴海中的环形岛屿是火山地貌的典型。',
  },
  {
    id: 'kilauea', name: '基拉韦厄火山', country: '美国', lat: 19.42, lon: -155.29, elevation: 1247,
    lastEruption: '持续活动', type: '盾状火山', belt: '热点/太平洋板块',
    description: '夏威夷群岛最活跃的火山之一，长期活动熔岩湖与熔岩流，坡度平缓。',
  },
  {
    id: 'maunaloa', name: '冒纳罗亚火山', country: '美国', lat: 19.48, lon: -155.61, elevation: 4169,
    lastEruption: '2022年', type: '盾状火山', belt: '热点/太平洋板块',
    description: '地球上体积最大的盾状火山之一，2022年再次喷发。',
  },
  {
    id: 'sthelens', name: '圣海伦斯火山', country: '美国', lat: 46.2, lon: -122.18, elevation: 2549,
    lastEruption: '2008年', type: '成层火山', belt: '环太平洋火山带',
    description: '1980年侧向爆炸式喷发削去约400米山顶，是喀斯喀特火山弧的著名成员。',
  },
  {
    id: 'rainier', name: '雷尼尔山', country: '美国', lat: 46.85, lon: -121.76, elevation: 4392,
    lastEruption: '1894年', type: '成层火山', belt: '环太平洋火山带',
    description: '顶部覆盖大量冰川，冰川泥石流风险使其成为重点监测的潜在灾害火山。',
  },
  {
    id: 'yellowstone', name: '黄石火山', country: '美国', lat: 44.43, lon: -110.67, elevation: 2805,
    lastEruption: '约64万年前', type: '超级火山/破火山口', belt: '大陆热点',
    description: '位于黄石热点之上的巨型破火山口，以间歇泉、热泉和地热景观闻名。',
  },
  {
    id: 'popocatepetl', name: '波波卡特佩特火山', country: '墨西哥', lat: 19.02, lon: -98.62, elevation: 5393,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '墨西哥中部著名活火山，邻近墨西哥城和普埃布拉等大城市。',
  },
  {
    id: 'fuego', name: '富埃戈火山', country: '危地马拉', lat: 14.47, lon: -90.88, elevation: 3763,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '中美洲最活跃的火山之一，常发生快速火山碎屑流。',
  },
  {
    id: 'cotopaxi', name: '科托帕希火山', country: '厄瓜多尔', lat: -0.68, lon: -78.44, elevation: 5897,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '安第斯山脉北段的对称锥形活火山，赤道附近仍保有冰川。',
  },
  {
    id: 'villarrica', name: '比亚里卡火山', country: '智利', lat: -39.42, lon: -71.93, elevation: 2847,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '智利南部安第斯火山区最活跃的火山之一，山顶有小型熔岩湖。',
  },
  {
    id: 'krakatoa', name: '喀拉喀托火山', country: '印度尼西亚', lat: -6.1, lon: 105.42, elevation: 813,
    lastEruption: '2018年', type: '破火山口', belt: '环太平洋火山带',
    description: '1883年大喷发引发强烈海啸，火山灰进入平流层影响全球气候；新火山岛持续生长。',
  },
  {
    id: 'tambora', name: '坦博拉火山', country: '印度尼西亚', lat: -8.25, lon: 118.0, elevation: 2850,
    lastEruption: '1967年', type: '成层火山', belt: '环太平洋火山带',
    description: '1815年有记录以来最强喷发之一，导致1816年全球“无夏之年”。',
  },
  {
    id: 'merapi', name: '默拉皮火山', country: '印度尼西亚', lat: -7.54, lon: 110.45, elevation: 2930,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '爪哇岛最活跃的火山之一，山麓人口密集，火山碎屑流灾害突出。',
  },
  {
    id: 'pinatubo', name: '皮纳图博火山', country: '菲律宾', lat: 15.13, lon: 120.35, elevation: 1486,
    lastEruption: '1991年', type: '成层火山', belt: '环太平洋火山带',
    description: '1991年大喷发是20世纪第二大火山喷发，火山灰使全球气温短暂下降。',
  },
  {
    id: 'mayon', name: '马荣火山', country: '菲律宾', lat: 13.26, lon: 123.69, elevation: 2463,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '以近乎完美的圆锥形山体著称，是菲律宾最活跃的火山。',
  },
  {
    id: 'sakurajima', name: '樱岛火山', country: '日本', lat: 31.59, lon: 130.66, elevation: 1117,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '鹿儿岛湾旁的活跃火山，频繁喷发火山灰，与城市隔海相望。',
  },
  {
    id: 'aso', name: '阿苏山', country: '日本', lat: 32.88, lon: 131.11, elevation: 1592,
    lastEruption: '持续活动', type: '破火山口', belt: '环太平洋火山带',
    description: '拥有巨大破火山口和多个中央火口丘，是世界上少见的可近距离观察的活火山。',
  },
  {
    id: 'changbaishan', name: '长白山火山', country: '中国 / 朝鲜', lat: 42.01, lon: 128.06, elevation: 2744,
    lastEruption: '1903年', type: '成层火山', belt: '环太平洋火山带',
    description: '天池是岩浆喷发后形成的火山口湖，公元946年前后发生著名的千年大喷发。',
  },
  {
    id: 'klyuchevskaya', name: '克柳切夫火山', country: '俄罗斯', lat: 56.06, lon: 160.64, elevation: 4750,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '堪察加半岛上的欧亚大陆最高活火山之一，喷发频繁。',
  },
  {
    id: 'nyiragongo', name: '尼拉贡戈火山', country: '刚果（金）', lat: -1.52, lon: 29.25, elevation: 3470,
    lastEruption: '持续活动', type: '成层火山', belt: '东非大裂谷（生长边界）',
    description: '拥有长期熔岩湖，熔岩流动性极强，位于东非大裂谷西支。',
  },
  {
    id: 'hekla', name: '海克拉火山', country: '冰岛', lat: 63.99, lon: -19.7, elevation: 1491,
    lastEruption: '2000年', type: '成层火山', belt: '大西洋中脊（生长边界）',
    description: '冰岛最著名的火山之一，位于大西洋中脊板块张裂带上。',
  },
  {
    id: 'fagradalsfjall', name: '法格拉达尔山火山', country: '冰岛', lat: 63.9, lon: -22.27, elevation: 385,
    lastEruption: '2023年', type: '裂隙火山', belt: '大西洋中脊（生长边界）',
    description: '2021年沉睡数百年后苏醒，沿裂隙喷出熔岩流，展现板块张裂的火山活动。',
  },
  {
    id: 'erebus', name: '埃里伯斯火山', country: '南极洲', lat: -77.53, lon: 167.17, elevation: 3794,
    lastEruption: '持续活动', type: '成层火山', belt: '环太平洋火山带',
    description: '南极洲最活跃的火山，火山口内拥有长期存在的熔岩湖。',
  },
  {
    id: 'ol-doinyo', name: '伦盖伊火山', country: '坦桑尼亚', lat: -2.76, lon: 35.91, elevation: 2960,
    lastEruption: '持续活动', type: '成层火山', belt: '东非大裂谷（生长边界）',
    description: '喷发独特的碳酸岩熔岩，熔岩温度较低但在阳光下呈暗黑色，位于东非大裂谷。',
  },
];

export const VOLCANOES: Volcano[] = VOLCANO_SEEDS.map((volcano) => ({ ...volcano, plate: plateNameAt(volcano.lat, volcano.lon) }));

export const SEISMIC_QUIZ = [
  {
    prompt: '环太平洋火山地震带主要分布在哪些板块的交界地带？',
    options: ['太平洋板块与周边板块', '亚欧板块与非洲板块内部', '美洲板块内部', '南极洲板块内部'],
    answer: '太平洋板块与周边板块',
    explanation: '太平洋板块几乎四周都是消亡边界，向周边板块俯冲，形成环太平洋火山地震带。',
  },
  {
    prompt: '地中海—喜马拉雅火山地震带主要与哪两个板块的碰撞有关？',
    options: ['亚欧板块与印度洋板块（及非洲板块）', '太平洋板块与美洲板块', '南极洲板块与非洲板块', '美洲板块与太平洋板块'],
    answer: '亚欧板块与印度洋板块（及非洲板块）',
    explanation: '印度洋板块向北挤压亚欧板块，非洲板块也向北碰撞，形成横贯地中海的消亡边界带。',
  },
  {
    prompt: '我国四川汶川地震位于哪一地震带附近？',
    options: ['地中海—喜马拉雅地震带', '大西洋中脊地震带', '东非裂谷带', '环南极地震带'],
    answer: '地中海—喜马拉雅地震带',
    explanation: '汶川地震发生在印度洋板块与亚欧板块碰撞挤压形成的龙门山断裂带上。',
  },
  {
    prompt: '世界上的火山和地震主要分布在什么位置？',
    options: ['板块交界地带', '大陆内部所有地区', '大洋中央海盆', '两极冰盖下方'],
    answer: '板块交界地带',
    explanation: '板块交界处地壳运动活跃，岩浆活动和岩层破裂频繁，因此多火山、地震。',
  },
  {
    prompt: '东非大裂谷和冰岛的火山活动主要与哪种板块边界有关？',
    options: ['生长边界（板块张裂）', '消亡边界（碰撞俯冲）', '转换断层', '板块内部热点'],
    answer: '生长边界（板块张裂）',
    explanation: '板块张裂处地壳变薄破裂，岩浆沿裂隙上升，形成裂谷和火山。',
  },
  {
    prompt: '环太平洋带多火山地震的主要原因是？',
    options: ['周缘多俯冲带', '板块内部地壳非常稳定', '冰川侵蚀作用强烈', '海水压力过大导致岩石碎裂'],
    answer: '周缘多俯冲带',
    explanation: '大洋板块可俯冲到大陆板块或另一大洋板块之下。板块相互作用可产生地震，俯冲板片释放的水促进上覆地幔部分熔融。',
  },
  {
    prompt: '震源深度小于70千米的地震通常称为什么？',
    options: ['浅源地震', '中源地震', '深源地震', '火山地震'],
    answer: '浅源地震',
    explanation: '震源深度小于70千米为浅源地震，70–300千米为中源地震，300千米以上为深源地震。',
  },
  {
    prompt: '2011年东日本大地震发生在哪一板块俯冲带？',
    options: ['太平洋板块俯冲到鄂霍次克板块之下', '印度洋板块俯冲到亚欧板块之下', '纳斯卡板块俯冲到南美板块之下', '非洲板块俯冲到亚欧板块之下'],
    answer: '太平洋板块俯冲到鄂霍次克板块之下',
    explanation: '东日本大地震是太平洋板块向西俯冲到鄂霍次克板块（北美板块的一部分）之下形成的逆冲巨震。',
  },
  {
    prompt: '夏威夷基拉韦厄火山主要与什么地质作用有关？',
    options: ['板块内部热点', '大陆板块碰撞', '大洋中脊张裂', '转换断层走滑'],
    answer: '板块内部热点',
    explanation: '夏威夷群岛位于太平洋板块内部的热点上，地幔柱上涌形成盾状火山链。',
  },
  {
    prompt: '岩浆通常通过什么过程形成？',
    options: ['地幔或地壳中的岩石部分熔融', '表层沉积物被雨水搬运', '大气水汽凝结', '地球内核的金属直接上升'],
    answer: '地幔或地壳中的岩石部分熔融',
    explanation: '地幔大部分仍是固体。减压、加水或升温等条件可使部分岩石熔融，生成岩浆。',
  },
];
