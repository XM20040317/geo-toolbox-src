"""Rebuild the offline MapLibre basemap with Python 3 and Shapely 2.

The input world atlas is kept for d3-geo consumers, which use spherical winding.
Optional Kiribati input: Natural Earth v5.1.2 ne_10m_admin_0_countries.geojson.
https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson
"""
import argparse
import json
from pathlib import Path

from shapely import difference, intersection, make_valid, set_precision, union_all
from shapely.affinity import translate
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Polygon, box, mapping, shape
from shapely.geometry.polygon import orient
from shapely.ops import linemerge
from shapely.strtree import STRtree

CONTENT = Path(__file__).resolve().parents[1] / "public/content/geography"
WORLD = CONTENT / "world-countries"
GRID = 0.000001
NEIGHBORS = "004 064 104 356 398 408 417 418 496 524 586 643 704 762".split()


def parts(geometry, kind):
    if geometry.is_empty:
        return
    if geometry.geom_type == kind:
        yield geometry
    elif geometry.geom_type.startswith("Multi") or geometry.geom_type == "GeometryCollection":
        for part in geometry.geoms:
            yield from parts(part, kind)


def polygonal(geometry):
    return MultiPolygon(list(parts(make_valid(geometry), "Polygon")))


def decode_world():
    data = json.loads((WORLD / "world-topo.json").read_text(encoding="utf-8"))
    sx, sy = data["transform"]["scale"]
    tx, ty = data["transform"]["translate"]
    arcs = []
    for arc in data["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x, y = x + dx, y + dy
            points.append((round(x * sx + tx, 6), round(y * sy + ty, 6)))
        arcs.append(points)

    def ring(indices):
        points = []
        for index in indices:
            arc = arcs[index] if index >= 0 else arcs[~index][::-1]
            points.extend(arc if not points else arc[1:])
        return points

    for item in data["objects"]["countries"]["geometries"]:
        polygons = [item["arcs"]] if item["type"] == "Polygon" else item["arcs"]
        yield item, [[ring(indices) for indices in polygon] for polygon in polygons]


def unwrap(ring, anchor=None):
    lon = ring[0][0] if anchor is None else anchor
    points = []
    for x, y in ring:
        lon = x + 360 * round((lon - x) / 360)
        if not points or points[-1] != (lon, y):
            points.append((lon, y))
    return points


def split_world(polygons, country_id):
    pieces = []
    for outer, *holes in polygons:
        if country_id == "010" and outer[0][0] == -180 and outer[-2][0] == 180:
            # The 110m polar ring closes directly from 180 to -180. Close it
            # via the pole with an intermediate vertex at Greenwich.
            cap = Polygon([*outer[:-1], (180, -90), (0, -90), (-180, -90)])
            pieces.append(cap)
            continue
        shell = unwrap(outer)
        if len(shell) < 4:
            continue
        unwrapped_holes = [unwrap(hole, shell[0][0]) for hole in holes]
        polygon = polygonal(Polygon(shell, [hole for hole in unwrapped_holes if len(hole) >= 4]))
        for offset in (-360, 0, 360):
            clipped = translate(polygon, xoff=offset).intersection(box(-180, -90, 180, 90))
            pieces.extend(parts(clipped, "Polygon"))
    # Preserve the pole-safe intermediate vertex on the Antarctic cap.
    return MultiPolygon(pieces) if country_id == "010" else set_precision(union_all(pieces), GRID)


def collection(features):
    return {"type": "FeatureCollection", "features": features}


def feature(geometry, properties=None, fid=None):
    out = {"type": "Feature", "properties": properties or {}, "geometry": mapping(geometry)}
    if fid is not None:
        out["id"] = fid
    return out


def lines(geometry):
    segments = list(parts(geometry, "LineString"))
    return linemerge(segments) if segments else MultiLineString([])


def inland_repair(countries, old_china, standard, mainland):
    neighbors = {key: countries[key] for key in NEIGHBORS}
    shared = old_china.boundary.intersection(union_all(
        [geometry.boundary for geometry in neighbors.values()], grid_size=GRID))
    # Limit gap recovery to the coarse international land frontier. Avoid
    # resurrecting a displaced coastline, islands, or offshore boundary marks.
    frontier = shared.buffer(1.1).intersection(mainland.buffer(1.1))
    occupied = union_all([standard, *countries.values()], grid_size=GRID)
    missing = difference(old_china.intersection(frontier), occupied, grid_size=GRID)
    for gap in parts(missing, "Polygon"):
        contacts = {
            key: gap.boundary.intersection(geometry.boundary).length
            for key, geometry in neighbors.items()
        }
        # Most components have a single recipient. At a changed tripoint the
        # longest former shared edge determines the recipient of that piece.
        recipient = max(contacts, key=contacts.get)
        if contacts[recipient] > 0:
            countries[recipient] = union_all([countries[recipient], gap], grid_size=GRID)

    # A changed land border can also enclose a gap outside the old China polygon.
    # Keep this fill-only underlay so a remaining gap has no duplicate outline.
    land = union_all([standard, *countries.values()], grid_size=GRID)
    enclosed = [Polygon(hole) for area in parts(land, "Polygon") for hole in area.interiors
                if Polygon(hole).intersects(frontier) and Polygon(hole).distance(mainland) < 0.02]
    return union_all([land, *enclosed], grid_size=GRID)


def province_vectors(standard):
    folder = CONTENT / "china-provinces"
    features = json.loads((folder / "map.json").read_text(encoding="utf-8"))["features"]
    named = [item for item in features if item["properties"]["name"]]
    covered = MultiPolygon([])
    geometries = []
    for item in named:
        area = polygonal(intersection(polygonal(shape(item["geometry"])), standard, grid_size=GRID))
        area = polygonal(difference(area, covered, grid_size=GRID))
        geometries.append(area)
        covered = union_all([covered, area], grid_size=GRID)

    # Restore any land lost between the two source outlines. A sliver goes to
    # the province with the longest shared edge, and an isolated island goes
    # to the closest mapped province when it has no shared edge.
    tree = STRtree(geometries)
    additions = [[] for _ in geometries]
    for gap in parts(difference(standard, covered, grid_size=GRID), "Polygon"):
        nearby = tree.query(gap, predicate="intersects")
        recipient = (max(nearby, key=lambda i: gap.boundary.intersection(geometries[i].boundary).length)
                     if len(nearby) else tree.nearest(gap))
        additions[recipient].append(gap)
    geometries = [union_all([area, *extra], grid_size=GRID) for area, extra in zip(geometries, additions)]

    tree = STRtree(geometries)
    shared = []
    for i, geometry in enumerate(geometries):
        for j in tree.query(geometry, predicate="intersects"):
            if j > i:
                shared.extend(parts(intersection(geometry.boundary, geometries[j].boundary,
                                                 grid_size=GRID), "LineString"))
    borders = lines(difference(intersection(union_all(shared, grid_size=GRID), standard, grid_size=GRID),
                               standard.boundary, grid_size=GRID))
    fills = []
    for item, geometry in zip(named, geometries):
        fills.append(feature(MultiPolygon([orient(part, sign=1) for part in parts(geometry, "Polygon")]),
                             {"id": item["properties"]["id"], "name": item["properties"]["name"]}))
    return {"areas": collection(fills), "borders": collection([feature(borders)])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kiribati", type=Path, help="Natural Earth 10m countries input")
    args = parser.parse_args()
    standard_data = json.loads((WORLD / "china-standard.json").read_text(encoding="utf-8"))
    standard = set_precision(polygonal(shape(standard_data["features"][0]["geometry"])), GRID)
    mainland = max(parts(standard, "Polygon"), key=lambda polygon: polygon.area)
    metadata = {}
    countries = {}
    for item, polygons in decode_world():
        key = item.get("id", item["properties"]["name"])
        metadata[key] = item
        countries[key] = split_world(polygons, key)

    if args.kiribati:
        source = json.loads(args.kiribati.read_text(encoding="utf-8"))
        kiribati = next(item for item in source["features"] if item["properties"]["ADM0_A3"] == "KIR")
        geometry = shape(kiribati["geometry"])
        countries["296"] = split_world([mapping(part)["coordinates"] for part in parts(geometry, "Polygon")], "296")
        metadata["296"] = {"id": "296", "properties": {"name": "Kiribati"}}
        (WORLD / "kiribati.json").write_text(json.dumps(mapping(countries["296"]), separators=(",", ":")) + "\n",
                                             encoding="utf-8")
    else:
        countries["296"] = shape(json.loads((WORLD / "kiribati.json").read_text(encoding="utf-8")))
        metadata["296"] = {"id": "296", "properties": {"name": "Kiribati"}}

    old_china = countries.pop("156")
    countries.pop("158")
    antarctica = countries.pop("010")
    for key in NEIGHBORS:
        countries[key] = difference(countries[key], standard, grid_size=GRID)
    land = inland_repair(countries, old_china, standard, mainland)
    # Strokes are noded/deduplicated separately from fills. China is stroked by
    # the original standard source, and the constructed dateline is fill-only.
    seam = MultiLineString([[(x, -90), (x, 90)] for x in (-180, 180)])
    coast = lines(difference(land.boundary, seam, grid_size=GRID))
    # Keep only borders shared by two countries and the dissolved land coast.
    edges = union_all([geometry.boundary for geometry in countries.values()], grid_size=GRID)
    # Ignore country edges facing repaired, fill-only voids.
    neighbors = union_all(list(countries.values()), grid_size=GRID)
    internal = difference(edges, neighbors.boundary, grid_size=GRID)
    world_coast = intersection(land.boundary, edges, grid_size=GRID)
    polar_coast = difference(antarctica.boundary, union_all(
        [seam, LineString([(-180, -90), (180, -90)])]), grid_size=GRID)
    border = lines(difference(union_all([internal, world_coast, polar_coast], grid_size=GRID),
                              union_all([seam, standard.boundary], grid_size=GRID), grid_size=GRID))

    countries["010"] = antarctica
    country_features = []
    for key, geometry in countries.items():
        item = metadata[key]
        geometry = MultiPolygon([orient(part, sign=1) for part in parts(geometry, "Polygon")])
        for polygon in geometry.geoms:
            for ring in (polygon.exterior, *polygon.interiors):
                coords = list(ring.coords)
                assert all(abs(a[0] - b[0]) <= 180 for a, b in zip(coords, coords[1:])), key
        country_features.append(feature(geometry, item["properties"], item.get("id")))

    # Only the near-China dissolved land is needed as a fill underlay. Limit
    # its extent to avoid duplicating the world payload and its tile geometry.
    underlay = intersection(land, mainland.buffer(2.0), grid_size=GRID)
    output = {
        "countries": collection(country_features),
        "boundaries": collection([feature(border)]),
        "underlay": collection([feature(MultiPolygon([orient(part, sign=1) for part in parts(underlay, "Polygon")]))]),
        "coast": collection([feature(lines(union_all([coast, polar_coast], grid_size=GRID)))]),
    }
    (WORLD / "world-vector.json").write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n",
                                          encoding="utf-8")
    (CONTENT / "china-provinces/province-vector.json").write_text(
        json.dumps(province_vectors(standard), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
