// Longitudes are unwrapped across 180° so interpolation follows the Pacific.
// The Kiribati–Samoa turning points follow U.S. State Department Bulletin 31 (2012).
// https://guidance.geodata.state.gov/guidance/DoS_Bulletin_31-International-Dateline-2012.pdf
// In international waters, the International Date Line is a cartographic convention.
const turns = [
  [180, 90], [180, 75], [191, 72], [191.1, 65.5], [188, 63], [187.5, 58],
  [180, 56], [170, 54], [170, 52.5], [180, 48], [180, -2.5094],
  [201.5133, -2.5094], [201.5133, -0.2281], [199.3603, 1.4981], [199.3603, 4.9372],
  [204.4714, 4.9372], [209.9997, -9.9092], [209.9997, -11.6453], [205.4339, -11.6453],
  [203.9194, -5.8422], [190.6039, -5.8422], [189.0061, -9.4283], [188.7061, -11.0572],
  [188.9967, -13.9681], [188.7633, -14.4311], [187.5, -15], [187.5, -25],
  [180, -32], [180, -43], [186.5, -45], [186.5, -49], [180, -53], [180, -90],
];

export const dateLine = turns.flatMap(([lon, lat], i) => {
  if (!i) return [{ lon, lat }];
  const [startLon, startLat] = turns[i - 1];
  const steps = Math.ceil(Math.max(Math.abs(lon - startLon), Math.abs(lat - startLat)));
  return Array.from({ length: steps }, (_, j) => ({
    lon: startLon + (lon - startLon) * (j + 1) / steps,
    lat: startLat + (lat - startLat) * (j + 1) / steps,
  }));
});

export const bends = [
  { name: '白令海峡', lat: 65.5, lon: -168.9, text: '日期线在弗兰格尔岛以东转向，经白令海峡穿过俄属大代奥米德岛和美属小代奥米德岛之间。' },
  { name: '阿留申群岛', lat: 52.5, lon: 170, text: '日期线向西绕过美国阿留申群岛的西端，使群岛与阿拉斯加本土留在同一日期侧。' },
  { name: '基里巴斯东凸', lat: -10.8, lon: -150.0003, text: '1995 年起，日期线向东绕过莱恩群岛，使远隔数千公里的基里巴斯各岛共用同一日历日期。' },
  { name: '萨摩亚与汤加', lat: -16, lon: -172.5, text: '萨摩亚于 2011 年调整日期，与汤加同在日期线西侧。东边的美属萨摩亚仍在另一日期侧。' },
];

export const crossing = bends[2];
