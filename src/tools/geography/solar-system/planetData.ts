import type { Question } from '../shared/useQuiz';

// Rounded orbital elements and axial tilts from NASA's Planetary Fact Sheets.
export const planets = [
  { id: 'mercury', name: '水星', au: 0.387, period: 87.97, tilt: 0.03, rotation: 58.65, family: '类地行星', size: 0.18, color: '#b7aa9f', detail: '距太阳最近的行星。岩石表面布满撞击坑，公转周期约 88 天。' },
  { id: 'venus', name: '金星', au: 0.723, period: 224.7, tilt: 177.36, rotation: 243.02, family: '类地行星', size: 0.31, color: '#f6cb8b', detail: '金星自东向西逆向自转。浓厚的二氧化碳大气造成强烈温室效应。' },
  { id: 'earth', name: '地球', au: 1, period: 365.26, tilt: 23.44, rotation: 0.997, family: '类地行星', size: 0.34, color: '#62b8fd', detail: '地球位于太阳系宜居带内。液态水、适宜的大气与相对稳定的环境共同支持生命。' },
  { id: 'mars', name: '火星', au: 1.524, period: 686.98, tilt: 25.19, rotation: 1.026, family: '类地行星', size: 0.24, color: '#ec9267', detail: '地表的氧化铁呈红褐色。火星轨道外侧是小行星主带。' },
  { id: 'jupiter', name: '木星', au: 5.203, period: 4332.59, tilt: 3.13, rotation: 0.414, family: '巨行星 · 气态巨行星', size: 0.83, color: '#efb58e', detail: '太阳系最大的行星。云带与大红斑显示其深厚大气中的环流。' },
  { id: 'saturn', name: '土星', au: 9.537, period: 10759.22, tilt: 26.73, rotation: 0.444, family: '巨行星 · 气态巨行星', size: 0.68, color: '#f1d297', detail: '多层光环由大量冰质、岩质颗粒构成，环面与行星赤道近乎共面。' },
  { id: 'uranus', name: '天王星', au: 19.19, period: 30685.4, tilt: 97.77, rotation: 0.718, family: '远日行星 · 冰巨行星', size: 0.5, color: '#a3e2e9', detail: '自转轴倾角约 98°，几乎躺在轨道面上自转，从轨道北侧看也属逆向。' },
  { id: 'neptune', name: '海王星', au: 30.07, period: 60189, tilt: 28.32, rotation: 0.671, family: '远日行星 · 冰巨行星', size: 0.49, color: '#779df1', detail: '八大行星中离太阳最远，绕太阳运行一周约需 165 个地球年。' },
] as const;
export type Planet = (typeof planets)[number];
export type PlanetId = Planet['id'];

export const habitableZone = [0.95, 1.67] as const;
export const orbitRadius = (au: number) => 1.3 + 2.6 * Math.log1p(au * 2.25);

export const questions: Question[] = [
  { prompt: '从太阳向外，哪组行星顺序正确？', options: ['水星 → 金星 → 地球 → 火星', '金星 → 水星 → 火星 → 地球', '水星 → 地球 → 金星 → 火星'], answer: '水星 → 金星 → 地球 → 火星', explanation: '这四颗由内向外依次排列，均属于类地行星。' },
  { prompt: '哪两颗是气态巨行星？', options: ['木星和土星', '天王星和海王星', '地球和火星'], answer: '木星和土星', explanation: '木星和土星以氢、氦为主。天王星和海王星通常归为冰巨行星。' },
  { prompt: '小行星主带主要分布在哪两颗行星的轨道之间？', options: ['金星和地球', '火星和木星', '土星和天王星'], answer: '火星和木星', explanation: '主带的大部分小行星位于火星外侧和木星内侧。' },
  { prompt: '哪颗行星自转轴倾角接近 180°，自东向西缓慢逆转？', options: ['金星', '地球', '土星'], answer: '金星', explanation: '金星的自转方向与多数行星相反。天王星的自转轴则近乎躺在轨道面内。' },
  { prompt: '行星位于宜居带内，这提供了哪项有利条件？', options: ['适当大气下，地表可能存在液态水', '必然出现生命', '所有行星的大气都相同'], answer: '适当大气下，地表可能存在液态水', explanation: '液态水还取决于大气压和温室效应等条件，生命的存在需要更多证据。' },
];
