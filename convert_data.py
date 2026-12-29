# -*- coding: utf-8 -*-
"""把 data/ 下的真实 shapefile 转换并输出为应用的 real-data.ts(用户格式,rings多环)"""
import geopandas as gpd, json, sys, os
sys.stdout.reconfigure(encoding='utf-8')
import warnings; warnings.filterwarnings('ignore')

ROOT = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(ROOT, 'data')
OUT = os.path.join(ROOT, 'src', 'tools', 'geography', 'thematic-maps', 'real-data.ts')

PALETTE = ['#E24B4A','#E08A4B','#E1A100','#8FB8DE','#15A98B','#7F77DD','#D98A5B','#4C9A5A','#C8895A','#BA9D6B','#D8A44B','#E8C98A','#7FB8D9','#A8C98A','#E0C879','#B56A45','#6B7A99','#C5D96E','#D9A05B','#8FC8A8']

def coords_to_rings(geom):
    rings = []
    if geom is None: return rings
    gt = geom.geom_type
    if gt == 'Polygon':
        rings.append([list(p) for p in geom.exterior.coords])
    elif gt == 'MultiPolygon':
        for poly in geom.geoms:
            rings.append([list(p) for p in poly.exterior.coords])
    return rings

def ring_latlon(ring):
    return [[round(float(x),3), round(float(y),3)] for x,y in ring]

def _ring_area(ring):
    a = 0.0
    for i in range(len(ring)):
        x1,y1 = ring[i]; x2,y2 = ring[(i+1)%len(ring)]
        a += x1*y2 - x2*y1
    return abs(a)/2

def build_polygon_layers(path, cat_field, name_prefix, min_area=2.0, tol=0.1):
    gdf = gpd.read_file(path).to_crs(epsg=4326)
    gdf['geometry'] = gdf.geometry.simplify(tol, preserve_topology=True)
    zones, legend, cats = [], [], []
    for v in gdf[cat_field].dropna().unique():
        cats.append((str(v), gdf[gdf[cat_field]==v].geometry.unary_union))
    cats.sort(key=lambda x: x[0])
    for i,(cat,geom) in enumerate(cats):
        color = PALETTE[i % len(PALETTE)]
        c = geom.centroid
        rings = [r for r in coords_to_rings(geom) if _ring_area(r) >= min_area]
        if not rings:
            rings = [max(coords_to_rings(geom), key=_ring_area)]
        rings.sort(key=_ring_area, reverse=True)
        rings = rings[:6]
        for k,ring in enumerate(rings):
            if len(ring) < 4: continue
            zid = f'{name_prefix}-{i}' if len(rings)==1 else f'{name_prefix}-{i}-{k}'
            zones.append({'id': zid, 'name': cat, 'color': color,
                'labelAt': [round(c.x,1), round(c.y,1)], 'ring': ring_latlon(ring)})
        legend.append({'color': color, 'label': cat})
    return zones, [z['id'] for z in zones], legend

def build_rivers(path, min_len=1.2):
    gdf = gpd.read_file(path).to_crs(epsg=4326)
    gdf = gdf[gdf['名称'].notna()]
    gdf['geometry'] = gdf.geometry.simplify(0.02, preserve_topology=True)
    lines = []
    grouped = gdf.groupby('名称')['geometry'].apply(lambda g: g.unary_union).sort_index()
    for i,(name,geom) in enumerate(grouped.items()):
        if geom is None: continue
        gt = geom.geom_type
        pieces = [geom] if gt=='LineString' else (list(geom.geoms) if gt=='MultiLineString' else [])
        for line in pieces:
            pts = [list(p) for p in line.coords]
            if len(pts) < 2: continue
            length = sum(((pts[k+1][0]-pts[k][0])**2+(pts[k+1][1]-pts[k][1])**2)**0.5 for k in range(len(pts)-1))
            if length < min_len: continue
            lines.append({'id': str(name), 'name': str(name), 'pts': ring_latlon(pts)})
    return lines

print('转换中...')
rivers = build_rivers(BASE + '/中国一级河流空间分布/river-1j.shp')
climate = build_polygon_layers(BASE + '/中国气候区划/Climate_quhua.shp', 'Qu1', 'clim', 0.5, 0.08)
basin = build_polygon_layers(BASE + '/中国九大流域片/liuyu.shp', 'W1102WB0_1', 'basin', 1.5, 0.08)
agri = build_polygon_layers(BASE + '/中国九大农业区划/Agr_qu.shp', 'AGRZONAME', 'agri', 0.5, 0.08)
reg3 = build_polygon_layers(BASE + '/中国东中西三大区域分布/qu-sheng.shp', 'qu', 'reg3', 1.5, 0.12)
reg6 = build_polygon_layers(BASE + '/中国六大区域分布/qu-sheng.shp', 'NAME1', 'reg6', 1.5, 0.12)

for nm, zs in [('气候',climate[0]),('流域',basin[0]),('农业',agri[0]),('三大',reg3[0]),('六大',reg6[0])]:
    print(f'{nm}: {len(zs)}块, {sum(len(z["ring"]) for z in zs)}顶点')
print('河流线:', len(rivers))

def fmt_ring(ring):
    return '[' + ', '.join(f'[{a},{b}]' for a,b in ring) + ']'

# 按 name 聚合为多环 Zone
def agg_zones(zones):
    by = {}
    for z in zones:
        by.setdefault(z['name'], []).append(z)
    out = []
    for nm, zs in by.items():
        out.append({'name': nm, 'color': zs[0]['color'],
                    'rings': [z['ring'] for z in zs],
                    'labelAt': zs[0]['labelAt']})
    return out

climate_a, basin_a, agri_a, reg3_a, reg6_a = agg_zones(climate[0]), agg_zones(basin[0]), agg_zones(agri[0]), agg_zones(reg3[0]), agg_zones(reg6[0])

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// 真实专题数据(WGS84,来自官方区划shapefile,自动生成勿手改)\n')
    f.write('import type { Zone, Line } from "./thematic-data";\n\n')
    f.write(f'// 一级河流({len(rivers)}条)\n')
    f.write('export const REAL_RIVERS: Line[] = [\n')
    for l in rivers:
        f.write(f'  {{ id: "{l["name"]}", name: "{l["name"]}", pts: {fmt_ring(l["pts"])} }},\n')
    f.write('];\n\n')
    def wz(varname, zones):
        f.write(f'export const {varname}: Zone[] = [\n')
        for z in zones:
            f.write(f'  {{ id: "{z["name"]}", name: "{z["name"]}", color: "{z["color"]}", rings: {json.dumps(z["rings"], ensure_ascii=False)}, labelAt: [{z["labelAt"][0]},{z["labelAt"][1]}] }},\n')
        f.write('];\n\n')
    wz('REAL_CLIMATE', climate_a)
    wz('REAL_BASIN', basin_a)
    wz('REAL_AGR', agri_a)
    wz('REAL_REG3', reg3_a)
    wz('REAL_REG6', reg6_a)

print('已生成 real-data.ts:', round(os.path.getsize(OUT)/1024, 1), 'KB')
