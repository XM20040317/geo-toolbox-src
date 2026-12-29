import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import countryJson from '../../../../public/content/geography/world-countries/country-data.json?raw';
import { chinaLand, offlineWorld } from '../../../engines/maplibre/offlineGeometry';
import { FIRST_BOUNDARY_LAYER } from '../../../engines/maplibre/styles';
import { largestPolygon } from '../shared/chinaMap';
import { MapQuizCard, MapWorkbench } from '../shared/MapWorkbench';
import { collection, featureAt, nextIndex, quizColors } from '../shared/mapLayers';
import type { Area, Mode } from '../shared/mapLayers';
import { useQuiz } from '../shared/useQuiz';

interface CountryData { n: string; c: string; a2?: string; en?: string }
const countryData = JSON.parse(countryJson) as Record<string, CountryData>;
countryData['296'] = { n: '基里巴斯', c: '南塔拉瓦', a2: 'KI', en: 'Kiribati' };

// UN M49 geographic regions, with Central America and the Caribbean grouped in North America.
const continents = {
  亚洲: 'AF AM AZ BH BD BT BN KH CN CY GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TJ TH TL TR TM AE UZ VN YE',
  欧洲: 'AL AD AT BY BE BA BG HR CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA XK',
  非洲: 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD DJ EG GQ ER SZ ET GA GM GH GN GW CI KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH TF',
  北美洲: 'AG BS BB BZ CA CR CU DM DO SV GD GT HT HN JM MX NI PA KN LC VC TT US GL PR',
  南美洲: 'AR BO BR CL CO EC GY PY PE SR UY VE FK',
  大洋洲: 'AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU NC',
  南极洲: 'AQ',
};
const continentByCode = new Map(Object.entries(continents).flatMap(([label, codes]) => codes.split(' ').map((code) => [code, label] as const)));
const entries = [...offlineWorld.countries.features, chinaLand].map((item) => {
  const properties = item.properties as { id?: string; name?: string } | null;
  const id = String(item.id ?? properties?.id ?? properties?.name);
  const existing = countryData[id];
  const en = existing?.en ?? String(properties?.name ?? '');
  const a2 = existing?.a2 ?? ({ 'N. Cyprus': 'CY', Somaliland: 'SO', Kosovo: 'XK' }[en] ?? '');
  const continent = continentByCode.get(a2) ?? '—';
  const name = existing?.n ?? ({ 'N. Cyprus': '北塞浦路斯', Somaliland: '索马里兰', Kosovo: '科索沃' }[en] ?? en);
  const flag = a2.length === 2 ? String.fromCodePoint(...Array.from(a2, (letter) => 127397 + letter.charCodeAt(0))) : '';
  const geometry = item.geometry as Area;
  return { id, name, en, flag, continent, capital: existing?.c, geometry, quizzable: !!existing && a2 !== 'AQ' };
});
const quizEntries = entries.filter(({ quizzable }) => quizzable);
const geometry = collection(entries.map(({ id, geometry }) => ({ type: 'Feature', geometry, properties: { id } })));
const worldView = { center: [0, 24] as [number, number], zoom: 1.3 };

function focusCountry(map: MapLibreMap | null, area: Area) {
  if (!map) return;
  const [ring] = largestPolygon(area).coordinates;
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  const origin = ring[0][0];
  for (const [lon, lat] of ring) {
    const nearLon = origin + ((lon - origin + 540) % 360) - 180;
    west = Math.min(west, nearLon); east = Math.max(east, nearLon);
    south = Math.min(south, lat); north = Math.max(north, lat);
  }
  const canvas = map.getContainer();
  const panel = canvas.closest('.geo-workbench')?.querySelector<HTMLElement>('.geo-workbench__side');
  const sidebarWidth = canvas.clientWidth > 768 ? panel?.offsetWidth ?? 0 : 0;
  map.fitBounds([[west, south], [east, north]], {
    padding: { top: 85, bottom: 85, left: 85, right: 85 + sidebarWidth },
    maxZoom: 7,
    duration: 950,
  });
}

export function WorldCountries() {
  const [mode, setMode] = useState<Mode>('demo');
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [selected, select] = useState('');
  const [search, setSearch] = useState('');
  const [continent, setContinent] = useState('');
  const [index, setIndex] = useState(() => Math.floor(Math.random() * quizEntries.length));
  const quiz = useQuiz();
  const target = quizEntries[index];
  const info = entries.find(({ id }) => id === selected);
  const practice = mode === 'practice';
  const query = search.trim().toLowerCase();

  const matched = useMemo(() => entries.filter(({ name, en, continent: region }) => (!continent || region === continent)
    && (name.includes(query) || en.toLowerCase().includes(query))).map(({ id }) => id), [continent, query]);

  const filtered = entries.filter(({ id }) => matched.includes(id));

  const onClick = useEffectEvent((event: MapMouseEvent) => {
    const id = featureAt(event.target, event.point, ['country-interaction'])?.properties.id;
    const country = entries.find((entry) => entry.id === id);
    if (!country) return;
    if (practice) quiz.answer(country.id, target.id);
    else {
      select(country.id);
      focusCountry(event.target, country.geometry);
    }
  });

  useEffect(() => {
    if (!map) return;
    const click = (event: MapMouseEvent) => onClick(event);
    map.on('click', click);
    return () => { map.off('click', click); };
  }, [map]);

  useEffect(() => {
    if (!map) return;
    map.setPaintProperty('country-interaction', 'fill-color', quizColors(selected, target.id, quiz.picked, practice));
    map.setPaintProperty('country-interaction', 'fill-opacity', practice || (!query && !continent) ? 0.86
      : ['case', ['any', ['==', ['get', 'id'], selected], ['in', ['get', 'id'], ['literal', matched]]], 0.94, 0.28]);
  }, [map, practice, selected, target, quiz.picked, query, continent, matched]);

  return <MapWorkbench defaultProjection="globe" initialView={worldView} mode={mode} onModeChange={(value) => {
    if (mode === value) return;
    setMode(value); select(''); quiz.reset(); map?.flyTo(worldView);
  }} onMapReady={(ready) => {
    ready.addSource('country-interaction', { type: 'geojson', data: geometry, tolerance: 0 });
    ready.addLayer({ id: 'country-interaction', source: 'country-interaction', type: 'fill',
      paint: { 'fill-color': '#eee9d7', 'fill-opacity': 0.86 } }, FIRST_BOUNDARY_LAYER);
    setMap(ready);
  }} sidePanel={practice ? <MapQuizCard prompt={`请点击：${target.name}`} answer={target.name}
    score={quiz.score} picked={entries.find(({ id }) => id === quiz.picked)?.name ?? null}
    onNext={() => { setIndex(nextIndex(quizEntries.length, index)); quiz.reset(); }} /> : <>
      <div className="geo-tool-controls">
        <input type="search" aria-label="搜索国家" placeholder="中文名或英文名" value={search}
          onChange={(event) => setSearch(event.currentTarget.value)} />
        <select aria-label="按洲筛选" value={continent} onChange={(event) => setContinent(event.currentTarget.value)}>
          <option value="">全部大洲</option>
          {Object.keys(continents).map((name) => <option key={name}>{name}</option>)}
        </select>
        {(query || continent) && <select aria-label="定位搜索结果" value={matched.includes(selected) ? selected : ''}
          onChange={(event) => {
            const country = entries.find(({ id }) => id === event.currentTarget.value);
            if (country) { select(country.id); focusCountry(map, country.geometry); }
          }}>
          <option value="" disabled>{filtered.length ? `选择国家或地区（${filtered.length}）` : '没有匹配结果'}</option>
          {filtered.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>}
      </div>
      {info ? <>
        <h2 className="geo-tool-heading geo-country-name">{info.flag} {info.name}</h2>
        <dl className="geo-tool-facts">
          <dt>英文名称</dt><dd>{info.en}</dd><dt>大洲</dt><dd>{info.continent}</dd>
          {info.capital && <><dt>首都</dt><dd>{info.capital}</dd></>}
        </dl>
      </> : <p>点击地图，或搜索国家和地区。</p>}
    </>} />;
}
