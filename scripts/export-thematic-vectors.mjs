import { createServer } from 'vite';

// Use the application's data and clipping logic so print and interactive plates agree.
const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true }, appType: 'custom' });
try {
  const root = '/src/tools/geography/';
  const { LAYERS, LAYER_ORDER, TEMP_PRESETS, TERRAIN_ZONES, TERRAIN_LEGEND } =
    await server.ssrLoadModule(root + 'thematic-maps/thematic-data.ts');
  const { clippedZones, clipLine, provinceBorders } = await server.ssrLoadModule(root + 'shared/chinaMap.ts');
  const { chinaStandard } = await server.ssrLoadModule('/src/engines/maplibre/offlineGeometry.ts');

  const plates = [];
  for (const id of LAYER_ORDER) {
    const layer = LAYERS[id];
    if (!layer.image.endsWith('.webp')) continue;
    for (const preset of id === 'temp' ? TEMP_PRESETS : [null]) {
      const zones = preset ? preset.order.map((key) => preset.zones.find((zone) => zone.id === key)) : layer.zones ?? [];
      const lines = (preset?.lines ?? layer.lines ?? []).map((line) => ({
        ...line,
        paths: layer.kind === 'annotation' ? [line.pts] : clipLine(line.pts),
      }));
      const relief = id === 'relief';
      plates.push({
        id, image: preset?.image ?? layer.image, title: layer.title + (preset ? ' · ' + preset.name : ''),
        areas: clippedZones(zones), landforms: relief ? clippedZones(TERRAIN_ZONES) : null,
        labels: relief ? TERRAIN_ZONES : zones,
        lines, legend: [
          ...(preset?.legend ?? layer.legend),
          ...(relief ? TERRAIN_LEGEND : []),
          ...((relief || id === 'mountains' || lines.some((line) => line.dash))
            ? [{ label: relief ? '三级阶梯分界' : id === 'mountains' ? '主要山脉走向' : '专题分界线', color: '#31556a', line: true, dash: id !== 'mountains' }]
            : []),
        ],
      });
    }
  }
  process.stdout.write(JSON.stringify({ plates, chinaStandard, provinceBorders }));
} finally {
  await server.close();
}
