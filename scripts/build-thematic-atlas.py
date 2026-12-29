"""Render offline WebP atlas plates. Requires Node dependencies and Pillow.

Run from any directory with --font pointing to a locally installed CJK font.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess

from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT = 2400, 1660
INK = "#152f44"
PAPER = "#fbf7eb"
OCEAN = "#deedf0"
EDGE = "#31596a"
MELLOW = "#596d72"


def project(lon, lat):
    """Albers equal-area conic, standard parallels 25°N and 47°N."""
    phi1, phi2 = map(math.radians, (25, 47))
    n = (math.sin(phi1) + math.sin(phi2)) / 2
    constant = math.cos(phi1) ** 2 + 2 * n * math.sin(phi1)
    rho = math.sqrt(constant - 2 * n * math.sin(math.radians(lat))) / n
    theta = n * math.radians(lon - 105)
    return rho * math.sin(theta), 1.8 - rho * math.cos(theta)


def fitted(projection, points, frame):
    coords = [projection(*point) for point in points]
    west, east = min(x for x, _ in coords), max(x for x, _ in coords)
    south, north = min(y for _, y in coords), max(y for _, y in coords)
    left, top, right, bottom = frame
    scale = min((right - left) / (east - west), (bottom - top) / (north - south))

    def at(lon, lat):
        x, y = projection(lon, lat)
        return ((left + right) / 2 + (x - (west + east) / 2) * scale,
                (top + bottom) / 2 - (y - (south + north) / 2) * scale)

    return at


def polygons(geometry):
    return geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]


def color_on_paper(color, alpha):
    fg = ImageColor.getrgb(color)
    bg = ImageColor.getrgb("#f5e8cb")
    return tuple(round(a * alpha + b * (1 - alpha)) for a, b in zip(fg, bg))


def fill(draw, geometry, at, color):
    for outer, *holes in polygons(geometry):
        draw.polygon([at(*p) for p in outer], fill=color)
        for ring in holes:
            draw.polygon([at(*p) for p in ring], fill=OCEAN)


def stroke(draw, points, color, width, pattern=None):
    if len(points) < 2:
        return
    if not pattern:
        draw.line(points, fill=color, width=width, joint="curve")
        return
    on, off = pattern
    cursor = 0
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        length = math.hypot(bx - ax, by - ay)
        start = 0
        while start < length:
            phase = cursor % (on + off)
            active = phase < on
            step = min(length - start, (on if active else on + off) - phase)
            if step < 1e-7:
                cursor += 1e-6
                continue
            end = start + step
            if active:
                draw.line([(ax + (bx - ax) * offset / length, ay + (by - ay) * offset / length)
                           for offset in (start, end)], fill=color, width=width)
            start = end
            cursor += step


def draw_border(draw, china, at):
    for item in china["features"]:
        land = item["properties"]["kind"] == "land"
        for rings in polygons(item["geometry"]):
            for ring in rings:
                stroke(draw, [at(*p) for p in ring], EDGE, 4 if land else 3)


def draw_map(draw, plate, data, at):
    china = data["chinaStandard"]
    fill(draw, china["features"][0]["geometry"], at, "#f4e9ce")
    for area in plate["areas"]["features"]:
        color = area["properties"]["color"]
        fill(draw, area["geometry"], at, color_on_paper(color, 0.53) if plate["landforms"] else color)
    if plate["landforms"]:
        for area in plate["landforms"]["features"]:
            fill(draw, area["geometry"], at, color_on_paper(area["properties"]["color"], 0.82))
            for rings in polygons(area["geometry"]):
                stroke(draw, [at(*p) for p in rings[0]], "#8e8162", 2)
    for feature in data["provinceBorders"]["features"]:
        geometry = feature["geometry"]
        paths = geometry["coordinates"] if geometry["type"] == "MultiLineString" else [geometry["coordinates"]]
        for path in paths:
            stroke(draw, [at(*p) for p in path], "#808d7d", 2)
    draw_border(draw, china, at)
    for line in plate["lines"]:
        for path in line["paths"]:
            points = [at(*p) for p in path]
            stroke(draw, points, "#fff5dd", 9)
            stroke(draw, points, EDGE if plate["id"] != "mountains" else "#79533c", 5,
                   (15, 8) if line.get("dash") else None)


def label_map(draw, plate, at, font):
    labelled = set()
    occupied = [(1910, 986, 2275, 1365)]
    line_labels = [{**line, "labelAt": line["labelAt"]} for line in plate["lines"]
                   if line.get("labelAt") and line.get("name")]
    for row in [*plate["labels"], *line_labels]:
        name = row["name"]
        if name in labelled:
            continue
        labelled.add(name)
        x, y = at(*row["labelAt"])
        for dx, dy in [(0, 0), (0, -42), (0, 44), (-80, 0), (80, 0), (0, -88), (0, 88),
                       (-125, -42), (125, 44), (-165, 35), (165, -40)]:
            pos = (x + dx, y + dy)
            left, top, right, bottom = draw.textbbox(pos, name, font=font, anchor="mm", stroke_width=4)
            box = (left - 10, top - 8, right + 10, bottom + 8)
            if left < 100 or right > 2290 or top < 230 or bottom > 1340:
                continue
            if any(box[0] < r and box[2] > l and box[1] < b and box[3] > t for l, t, r, b in occupied):
                continue
            occupied.append(box)
            if dx or dy:
                draw.line([(x, y), pos], fill=MELLOW, width=2)
            draw.text(pos, name, fill=INK, font=font, anchor="mm", stroke_width=4, stroke_fill=PAPER)
            break


def render(data, plate, font_path):
    def font(size):
        return ImageFont.truetype(str(font_path), size)

    image = Image.new("RGB", (WIDTH, HEIGHT), PAPER)
    draw = ImageDraw.Draw(image)
    draw.text((78, 49), "中国地理图谱", fill=MELLOW, font=font(27))
    draw.text((74, 84), plate["title"], fill=INK, font=font(78), stroke_width=1)
    draw.line([(76, 186), (2324, 186)], fill=EDGE, width=3)

    frame = (75, 217, 2325, 1380)
    draw.rectangle(frame, fill=OCEAN, outline=EDGE, width=2)
    sample = [(lon, lat) for lon, lat in [(73, 39), (135, 48), (121, 53.5), (108, 17), (121.9, 21.6), (101, 22)]]
    at = fitted(project, sample, (145, 260, 2245, 1325))
    for lon in range(80, 136, 10):
        points = [at(lon, lat / 4) for lat in range(76, 215) if frame[0] < at(lon, lat / 4)[0] < frame[2]]
        stroke(draw, points, "#b8cdd2", 2, (4, 7))
        x, y = at(lon, 19)
        if 110 < x < 2220 and y < 1340:
            draw.text((x, y), f"{lon}°E", fill=MELLOW, font=font(23), anchor="mm")
    for lat in range(20, 55, 10):
        pts = [at(lon / 4, lat) for lon in range(290, 541)
               if frame[0] + 10 < at(lon / 4, lat)[0] < frame[2] - 10]
        stroke(draw, pts, "#b8cdd2", 2, (4, 7))

    # Clip the main panel before drawing the separate South China Sea inset.
    panel = Image.new("RGB", image.size, PAPER)
    panel.paste(image)
    panel_draw = ImageDraw.Draw(panel)
    draw_map(panel_draw, plate, data, at)
    image.paste(panel.crop((77, 219, 2323, 1378)), (77, 219))
    label_map(draw, plate, at, font(32 if plate["id"] != "climreg" else 29))

    box = (1940, 901, 2292, 1352)
    inset = Image.new("RGB", (352, 451), OCEAN)
    inset_draw = ImageDraw.Draw(inset)
    inset_at = fitted(lambda x, y: (x * 0.97, y), [(105, 3.5), (125, 23)], (20, 28, 332, 386))
    draw_map(inset_draw, plate, data, inset_at)
    inset_draw.rectangle((0, 399, 352, 451), fill=PAPER)
    inset_draw.text((176, 426), "南海诸岛", fill=INK, font=font(26), anchor="mm")
    image.paste(inset, box[:2])
    draw.rectangle(box, outline=EDGE, width=3)

    # North arrow along the central meridian. Scale measured on the 35°N parallel.
    draw.text((153, 300), "北", fill=INK, font=font(32), anchor="mm")
    draw.polygon([(153, 329), (130, 405), (153, 389), (176, 405)], fill=INK)
    draw.polygon([(153, 329), (153, 389), (176, 405)], fill="#7495a0")
    x0, y0 = 122, 1308
    dx = 500 / (111.195 * math.cos(math.radians(35)))
    a, b = at(105, 35), at(105 + dx, 35)
    unit = round(math.dist(a, b))
    for i in range(2):
        draw.rectangle((x0 + i * unit, y0, x0 + (i + 1) * unit, y0 + 12),
                       fill=INK if i == 0 else PAPER, outline=INK, width=2)
    for i, tick in enumerate(["0", "500", "1000 km"]):
        draw.text((x0 + i * unit, y0 + 21), tick, fill=INK, font=font(22), anchor="mt")

    for index, item in enumerate(plate["legend"]):
        x, y = 82 + index % 4 * 570, 1406 + index // 4 * 54
        if item.get("line"):
            stroke(draw, [(x, y + 17), (x + 46, y + 17)], item["color"], 5,
                   (10, 6) if item.get("dash") else None)
        else:
            draw.rounded_rectangle((x, y + 3, x + 43, y + 33), radius=3, fill=item["color"], outline=EDGE, width=1)
        draw.text((x + 56, y + 18), item["label"], fill=INK, font=font(27), anchor="lm")
    draw.line([(76, 1586), (2324, 1586)], fill="#a4a197", width=2)
    draw.text((77, 1605), "专题范围为教学示意　·　国界沿用内置中国标准底图", fill=MELLOW, font=font(25))
    draw.text((2324, 1605), "阿尔伯斯等积投影　·　比例尺位于北纬 35°", fill=MELLOW, font=font(25), anchor="rt")
    image.save(ROOT / "public" / plate["image"], lossless=True, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--font", type=Path, required=True)
    args = parser.parse_args()
    result = subprocess.check_output(["node", "scripts/export-thematic-vectors.mjs"], cwd=ROOT)
    data = json.loads(result)
    for plate in data["plates"]:
        render(data, plate, args.font)
        print(plate["image"], flush=True)


if __name__ == "__main__":
    main()
