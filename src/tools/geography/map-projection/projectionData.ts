import {
  geoArea, geoAzimuthalEquidistant, geoCentroid, geoCircle, geoEqualEarth, geoGraticule,
  geoMercator, geoNaturalEarth1, geoOrthographic, geoPath, geoRotation, type GeoPermissibleObjects,
} from 'd3-geo';
import type { MultiPolygon, Polygon } from 'geojson';
import { chinaLand, chinaStandard, offlineWorld } from '../../../engines/maplibre/offlineGeometry';
import type { Question } from '../shared/useQuiz';

export type Location = [longitude: number, latitude: number];
export const width = 1040;
export const height = 590;
export const sphere = { type: 'Sphere' } as const;
export const projections = {
  mercator: { name: '墨卡托投影', english: 'Mercator', property: '等角 · 高纬面积放大', detail: '局部角度保持不变，恒向线为直线，便于按固定航向航行。越靠近两极，面积放大越剧烈。' },
  equal: { name: '等地球投影', english: 'Equal Earth', property: '等面积 · 面积比例保持', detail: '同样大小的地表区域在图上面积相等。适合比较国家面积与制作全球统计地图。' },
  natural: { name: '自然地球投影', english: 'Natural Earth', property: '折中 · 兼顾形状与面积', detail: '在全球尺度平衡多种变形，适合做世界概览图。' },
  polar: { name: '极地方位等距投影', english: 'Azimuthal Equidistant', property: '北极中心 · 方位与距离准确', detail: '从北极中心出发的方位和距离准确。不同地点间的图上距离仍可能变形。' },
  globe: { name: '正射球面投影', english: 'Orthographic', property: '半球视图 · 边缘压缩', detail: '模拟从远处观察地球。越接近可见半球边缘，地表在视图上压缩得越明显。' },
};
export type ProjectionId = keyof typeof projections;

export const comparatorCountries = [
  ['304', '格陵兰岛', 2166086], ['156', '中国', 9600000], ['643', '俄罗斯', 17098246],
  ['076', '巴西', 8515767], ['356', '印度', 3287263], ['036', '澳大利亚', 7692024],
  ['012', '阿尔及利亚', 2381741], ['180', '刚果民主共和国', 2344858],
] as const;

function clockwise(coordinates: Polygon['coordinates']) {
  return geoArea({ type: 'Polygon', coordinates }) > 2 * Math.PI
    ? coordinates.map((ring) => [...ring].reverse())
    : coordinates;
}

function forD3(geometry: MultiPolygon): MultiPolygon {
  return { type: 'MultiPolygon', coordinates: geometry.coordinates.map(clockwise) };
}

const chinaOutline = forD3(chinaLand.geometry);
export const chinaMaritime = forD3(chinaStandard.features.find(({ properties }) => properties.kind === 'sect')!.geometry);

export const countries = comparatorCountries.map(([id, name, area]) => {
  const geometry = id === '156' ? chinaOutline : forD3(offlineWorld.countries.features.find((item) => item.id === id)!.geometry);
  return { id, name, area, geometry, origin: geoCentroid(geometry) };
});

export function moveCountry(geometry: MultiPolygon, origin: Location, target: Location): MultiPolygon {
  // Compose two spherical rotations. Every arc, ring and island keeps its spherical area.
  const toOrigin = geoRotation([-origin[0], -origin[1]]);
  const toTarget = geoRotation([-target[0], -target[1]]);
  return {
    type: 'MultiPolygon',
    coordinates: geometry.coordinates.map((polygon) => polygon.map((ring) =>
      ring.map(([lon, lat]) => toTarget.invert(toOrigin([lon, lat]))))),
  };
}

const worldLand = offlineWorld.countries.features.map(({ geometry }) => forD3(geometry));
const underlay = offlineWorld.underlay.features.map(({ geometry }) => forD3(geometry as MultiPolygon));
const grid = geoGraticule().step([30, 15])();
const equator = { type: 'LineString', coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, 0]) } as const;
const indicatrices = [-75, -60, -30, 0, 30, 60, 75].flatMap((lat) =>
  [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150, 180].map((lon) =>
    geoCircle().center([lon, lat]).radius(4).precision(6)()));

export function makeMap(id: ProjectionId, center: Location) {
  const extent: [Location, Location] = [[16, 16], [width - 16, height - 16]];
  // Mercator's poles lie at infinity. Crop the view at ±85°.
  const mercatorLimit = Math.log(Math.tan(Math.PI / 4 + 85 * Math.PI / 360));
  const scale = (height / 2 - 16) / mercatorLimit;
  const projection = id === 'mercator'
    ? geoMercator().scale(scale).translate([width / 2, height / 2]).clipExtent([
      [width / 2 - Math.PI * scale, 16], [width / 2 + Math.PI * scale, height - 16],
    ])
    : {
      equal: geoEqualEarth, natural: geoNaturalEarth1,
      polar: () => geoAzimuthalEquidistant().rotate([0, -90]).clipAngle(179.5),
      globe: () => geoOrthographic().rotate([-center[0], -center[1]]),
    }[id]().fitExtent(extent, sphere);

  const path = geoPath(projection).digits(2);
  const draw = (shape: GeoPermissibleObjects) => path(shape) ?? '';
  return {
    projection, draw, bounds: path.bounds(sphere), outline: draw(sphere),
    land: [...underlay, ...worldLand, chinaOutline].map(draw).join(''),
    borders: draw(offlineWorld.boundaries), chinaBorder: draw(chinaOutline),
    chinaMarkers: draw(chinaMaritime), grid: draw(grid),
    equator: draw({ ...equator, coordinates: [...equator.coordinates] }),
    indicatrices: indicatrices.map(draw).join(''),
  };
}

export const questions: Question[] = [
  { prompt: '哪种投影将恒向线画成直线，最适合传统定航向航海？', options: ['正射球面投影', '墨卡托投影', '等地球投影'], answer: '墨卡托投影', explanation: '等角性质让固定航向的路径成为直线。' },
  { prompt: '要从图上比较中国与格陵兰岛的面积，应使用哪种投影？', options: ['墨卡托投影', '正射球面投影', '等地球投影'], answer: '等地球投影', explanation: '等面积投影保持不同地区的面积比例。' },
  { prompt: '从北极出发，需要在图上直接读取方向与距离，应选择哪种投影？', options: ['极地方位等距投影', '自然地球投影', '墨卡托投影'], answer: '极地方位等距投影', explanation: '从投影中心到任意点的距离和方位准确。' },
  { prompt: '墨卡托投影上，60° 纬线附近的局部面积约为赤道附近的多少倍？', options: ['2 倍', '4 倍', '8 倍'], answer: '4 倍', explanation: '面积倍率为 1 / cos²φ，60° 的余弦为 0.5。' },
  { prompt: '等地球投影中的蒂索圆变窄变长，代表发生了什么？', options: ['形状改变，面积保持', '面积变大，形状保持', '形状和面积均保持'], answer: '形状改变，面积保持', explanation: '同样大小的地表圆投影为面积相等的图形，外形可以变化。' },
];
