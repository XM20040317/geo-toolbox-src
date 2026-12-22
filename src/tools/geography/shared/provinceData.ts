import { LABELS } from '../china-provinces/labels';
import type { MapPosition } from './mapLayers';

const facts: Record<string, [string, string, MapPosition, string]> = {
  beijing: ['京', '北京', [116.4, 39.9], '华北'], tianjin: ['津', '天津', [117.2, 39.13], '华北'],
  hebei: ['冀', '石家庄', [114.5, 38.04], '华北'], shanxi: ['晋', '太原', [112.55, 37.87], '华北'],
  neimenggu: ['内蒙古', '呼和浩特', [111.75, 40.84], '华北'], liaoning: ['辽', '沈阳', [123.43, 41.8], '东北'],
  jilin: ['吉', '长春', [125.32, 43.9], '东北'], heilongjiang: ['黑', '哈尔滨', [126.64, 45.75], '东北'],
  shanghai: ['沪（申）', '上海', [121.47, 31.23], '华东'], jiangsu: ['苏', '南京', [118.8, 32.06], '华东'],
  zhejiang: ['浙', '杭州', [120.15, 30.27], '华东'], anhui: ['皖', '合肥', [117.23, 31.82], '华东'],
  fujian: ['闽', '福州', [119.3, 26.08], '华东'], jiangxi: ['赣', '南昌', [115.86, 28.68], '华东'],
  shandong: ['鲁', '济南', [117, 36.67], '华东'], henan: ['豫', '郑州', [113.62, 34.75], '华中'],
  hubei: ['鄂', '武汉', [114.3, 30.59], '华中'], hunan: ['湘', '长沙', [112.98, 28.2], '华中'],
  guangdong: ['粤', '广州', [113.26, 23.13], '华南'], guangxi: ['桂', '南宁', [108.32, 22.82], '华南'],
  hainan: ['琼', '海口', [110.33, 20.03], '华南'], chongqing: ['渝', '重庆', [106.55, 29.56], '西南'],
  sichuan: ['川（蜀）', '成都', [104.07, 30.67], '西南'], guizhou: ['贵（黔）', '贵阳', [106.63, 26.65], '西南'],
  yunnan: ['云（滇）', '昆明', [102.71, 25.04], '西南'], xizang: ['藏', '拉萨', [91.13, 29.65], '西南'],
  shaanxi: ['陕（秦）', '西安', [108.94, 34.34], '西北'], gansu: ['甘（陇）', '兰州', [103.83, 36.06], '西北'],
  qinghai: ['青', '西宁', [101.78, 36.62], '西北'], ningxia: ['宁', '银川', [106.23, 38.49], '西北'],
  xinjiang: ['新', '乌鲁木齐', [87.62, 43.82], '西北'], taiwan: ['台', '台北', [121.56, 25.04], '华东'],
  xianggang: ['港', '香港', [114.17, 22.3], '华南'], aomen: ['澳', '澳门', [113.55, 22.2], '华南'],
};

export const provinceEntries = LABELS.map(({ id, text, targetFeatureId }) => {
  const [abbr, capital, location, region] = facts[id];
  return { id: targetFeatureId, name: text, abbr, capital, location, region };
});
