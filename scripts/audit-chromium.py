"""Offline SPA audit. Install with `pip install playwright` and `playwright install chromium`.

Start Vite or Vite preview, then run `python scripts/audit-chromium.py --base URL`.
"""

import argparse
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
MANIFESTS = [file.read_text(encoding="utf-8") for file in (ROOT / "src/tools").glob("*/*/manifest.ts")]
TITLES = {
    re.search(r"\bid:\s*['\"]([^'\"]+)", manifest)[1]:
    re.search(r"\btitle:\s*['\"]([^'\"]+)", manifest)[1]
    for manifest in MANIFESTS
}
TOOLS = sorted(TITLES)
GEOGRAPHY = [tool for tool in TOOLS if tool.startswith("geography.")]
SURFACES = ["/", "/settings", "/subject/common"] + [f"/tool/{tool}" for tool in TOOLS]
VIEWPORTS = [(1280, 800), (1920, 1080), (390, 844)]

INSTRUMENT = """theme => {
  localStorage.setItem('hc.theme', JSON.stringify(theme));
  const observers = new Map(), frames = new Set(), contexts = new Set(), losses = [], audio = [];
  const raf = window.requestAnimationFrame, cancel = window.cancelAnimationFrame;
  window.requestAnimationFrame = function(callback) {
    const id = raf.call(window, time => { frames.delete(id); callback(time); });
    frames.add(id);
    return id;
  };
  window.cancelAnimationFrame = function(id) {
    frames.delete(id);
    cancel.call(window, id);
  };
  window.ResizeObserver = class extends ResizeObserver {
    observe(target, options) {
      if (!observers.has(this)) observers.set(this, new Set());
      observers.get(this).add(target);
      super.observe(target, options);
    }
    unobserve(target) {
      observers.get(this)?.delete(target);
      if (!observers.get(this)?.size) observers.delete(this);
      super.unobserve(target);
    }
    disconnect() { observers.delete(this); super.disconnect(); }
  };
  let created = 0;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const context = getContext.call(this, type, ...args);
    if (context && /webgl/.test(type) && !contexts.has(context)) {
      contexts.add(context);
      created++;
      this.addEventListener('webglcontextlost', () => {
        if (this.isConnected) losses.push(location.hash);
        contexts.delete(context);
      }, {once: true});
    }
    return context;
  };
  if (window.AudioContext) {
    window.AudioContext = class extends AudioContext {
      constructor(...args) { super(...args); audio.push(this); }
    };
  }
  window.audit = () => ({
    created, losses, observers: observers.size, frames: frames.size,
    live: [...contexts].filter(context => !context.isContextLost()).length,
    audio: audio.filter(context => context.state !== 'closed').length
  });
}"""

LAYOUT = r"""() => {
  const problems = [];
  if (document.documentElement.scrollWidth > innerWidth + 2)
    problems.push('page overflow: ' + document.documentElement.scrollWidth);
  for (const image of document.images)
    if (image.complete && !image.naturalWidth) problems.push('broken image: ' + image.src);
  for (const panel of document.querySelectorAll('.geo-workbench__panel')) {
    if (panel.scrollWidth > panel.clientWidth + 3)
      problems.push('panel overflow: ' + panel.classList[1]);
  }
  const panels = [...document.querySelectorAll('.geo-workbench__panel')];
  for (let i = 0; i < panels.length; i++) {
    const a = panels[i].getBoundingClientRect();
    for (const panel of panels.slice(i + 1)) {
      const b = panel.getBoundingClientRect();
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
        problems.push('overlapping panels: ' + panels[i].classList[1] + ' / ' + panel.classList[1]);
    }
  }
  for (const control of document.querySelectorAll(
      '.geo-workbench :is(button, select, input):not(:disabled)')) {
    const r = control.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (!r.width || !r.height || y < 0 || y >= innerHeight) continue;
    const scrollbox = control.closest('.geo-workbench__side, .geo-workbench__bottom-bar, .geo-climate-analysis');
    if (scrollbox) {
      const b = scrollbox.getBoundingClientRect();
      if (y < b.top || y >= b.bottom) continue;
    }
    const hit = document.elementFromPoint(x, y);
    if (r.left < -2 || r.right > innerWidth + 2 || !control.contains(hit))
      problems.push('blocked control: ' + (control.textContent || control.getAttribute('aria-label')));
  }
  const rgb = value => {
    if (/^rgba?\(/.test(value)) return value.match(/-?[\d.]+/g).map(Number);
    if (value.startsWith('color(srgb ')) {
      const [r, g, b, a = 1] = value.slice(11).match(/-?[\d.]+/g).map(Number);
      return [r * 255, g * 255, b * 255, a];
    }
    return null;
  };
  const blend = (fg, bg) => bg.map((channel, i) => fg[i] * (fg[3] ?? 1) + channel * (1 - (fg[3] ?? 1)));
  const luminance = color => color.reduce((total, channel, i) => {
    const s = channel / 255;
    return total + [0.2126, 0.7152, 0.0722][i] * (s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4);
  }, 0);
  for (const node of document.querySelectorAll('main *, .hc-stage-bar *, .geo-workbench__panel *, .settings *')) {
    if (!(node instanceof HTMLElement) || node.closest(':disabled, [aria-hidden="true"]') ||
        ![...node.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim()) ||
        !node.getClientRects().length) continue;
    const css = getComputedStyle(node);
    if (css.visibility !== 'visible') continue;
    const fg = rgb(css.color), backgrounds = [];
    if (!fg) continue;
    for (let element = node; element; element = element.parentElement) {
      const style = getComputedStyle(element);
      if (style.backgroundImage !== 'none') break;
      const bg = rgb(style.backgroundColor);
      if (bg) backgrounds.push(bg);
      if (bg && (bg[3] ?? 1) === 1) break;
    }
    if (!backgrounds.length || (backgrounds.at(-1)[3] ?? 1) < 1) continue;
    const bg = backgrounds.reverse().reduce((under, over) => blend(over, under), [255, 255, 255]);
    const levels = [luminance(blend(fg, bg)), luminance(bg)].sort((a, b) => a - b);
    const ratio = (levels[1] + .05) / (levels[0] + .05);
    const size = parseFloat(css.fontSize);
    const minimum = size >= 24 || (size >= 18.67 && Number(css.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < minimum) problems.push('contrast ' + ratio.toFixed(2) + ': ' + node.textContent.trim().slice(0, 45));
  }
  return [...new Set(problems)];
}"""


def navigate(page, path):
    # Hash navigation keeps the same document and GPU process throughout the sweep.
    page.evaluate("(hash) => { location.hash = hash; }", path)
    page.wait_for_function("(path) => location.hash === '#' + path", arg=path)
    if path.startswith("/tool/"):
        page.get_by_role("heading", name=TITLES[path.split("/")[-1]], exact=True, level=1).wait_for()
        if "/geography." in path:
            page.locator(".geo-workbench").wait_for()
        page.locator(".hc-loading").wait_for(state="hidden")
    else:
        page.locator(".geo-workbench").wait_for(state="detached")
        page.locator(".atlas-main" if path == "/" else "h1").first.wait_for()
    page.evaluate("scrollTo(0, 0)")
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def practice(page, tool):
    mode = page.get_by_role("group", name="教学模式")
    mode.get_by_role("button", name="练习", exact=True).click()
    assert mode.get_by_role("button", name="练习", exact=True).get_attribute("aria-pressed") == "true"
    options = page.locator(".geo-tool-options button")
    if tool in ("geography.latlon-grid", "geography.china-provinces", "geography.world-countries"):
        if tool == "geography.latlon-grid":
            page.get_by_label("二维等距圆柱经纬网").click()
        else:
            canvas = page.locator(".maplibregl-canvas")
            canvas.wait_for()
            # The projection buttons are enabled by MapLibre's load event.
            page.get_by_role("button", name="平面", exact=True).click()
            size = canvas.bounding_box()
            for y in (.50, .45, .40, .54, .58, .50):
                canvas.click(position={"x": size["width"] * .50, "y": size["height"] * y})
                if page.get_by_role("button", name="下一题", exact=True).is_enabled():
                    break
        expect(page.get_by_role("button", name="下一题", exact=True)).to_be_enabled()
    else:
        options.first.wait_for()
        assert not page.locator("[data-grade]").count(), "answer marked before submission"
        options.first.evaluate("(button) => { button.click(); button.click(); }")
        assert page.locator("[data-grade]").count(), "answer did not receive feedback"
        assert page.locator(".geo-tool-quiz-heading").inner_text().endswith("/ 1"), "duplicate scoring"
    mode.get_by_role("button", name="演示", exact=True).click()
    mode.get_by_role("button", name="练习", exact=True).click()
    assert not page.locator("[data-grade]").count(), "feedback leaked into next session"
    assert page.get_by_role("button", name="下一题", exact=True).is_disabled(), "round retained its answer"
    mode.get_by_role("button", name="演示", exact=True).click()


VARIANTS = {
    "atmosphere-ocean": ["地转偏向力", "世界表层洋流"],
    "contour-map": ["二维", "三维", "分屏"],
    "fluvial-erosion": ["黄土高原水土流失"],
    "moon-tides": ["日食与月食", "天文潮汐"],
    "plate-tectonics": ["3D 地球", "板块运动"],
    "rock-cycle-folds": ["褶皱与断层 3D 剖面"],
    "thematic-maps": ["高清图谱", "交互矢量"],
    "weather-hydrology": ["气旋、反气旋与台风", "海陆间水循环", "冷锋与暖锋"],
}


def exercise(page, tool):
    short = tool.split(".")[-1]

    def button(title):
        return page.get_by_role("button", name=title, exact=True)

    if short == "vertical-zones":
        sites = page.get_by_label("山地预设")
        for preset in ("珠穆朗玛峰", "天山（博格达峰）"):
            sites.select_option(label=preset)
            snow = page.get_by_role("row", name=re.compile("^雪线")).get_by_role("cell")
            north, south = [int(re.sub(r"\D", "", value)) for value in snow.all_inner_texts()]
            assert (north > south) == (preset == "珠穆朗玛峰"), preset
    if short == "solar-system":
        for name, tilt in (("金星", "177.36°"), ("天王星", "97.77°")):
            button(name).click()
            expect(page.get_by_text(tilt, exact=True)).to_be_visible()
            expect(page.get_by_text("自东向西 · 逆向", exact=True)).to_be_visible()
    if short == "solar-altitude":
        button("夏至").click()
        expect(page.get_by_label("正午太阳高度公式")).to_contain_text("73.4°")
    if short == "moon-tides":
        phases = page.get_by_role("group", name="典型月相")
        for name, caption in (("上弦月", "右侧亮"), ("下弦月", "左侧亮")):
            phase = phases.get_by_role("button", name=name) if phases.count() else button(name)
            phase.click()
            expect(page.locator(".moon-phase-window")).to_contain_text(caption)
    if short in ("map-projection", "contour-map", "terrain-explorer"):
        if short == "map-projection":
            page.get_by_label("真实面积对比").select_option("1")
            base_mark, moved_mark = page.locator(".projection-borders.projection-maritime"), page.locator(".projection-country.projection-maritime")
            assert base_mark.get_attribute("d")
            initial = moved_mark.get_attribute("d")
            anchor = page.locator(".projection-anchor")
        elif short == "contour-map":
            button("剖面划线").click()
            anchor = page.get_by_label("二维等高线图")
        else:
            anchor = page.locator("canvas").first
        anchor.wait_for()
        box = anchor.bounding_box()
        x, y = box["x"] + box["width"] * .45, box["y"] + box["height"] * .47
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(1, page.viewport_size["height"] - 1, steps=3)
        page.mouse.up()
        if short == "map-projection":
            assert moved_mark.get_attribute("d") != initial, "drag did not move the maritime marks"
            assert page.locator(".projection-view svg").get_attribute("data-dragging") == "false"
            for value in ["globe", "polar", "equal", "natural", "mercator"]:
                page.get_by_label("选择投影").select_option(value)
        elif short == "contour-map":
            page.mouse.click(x, y)
            page.mouse.click(x + 22, y + 12)
            assert button("清除剖面线").is_enabled()
    for title in VARIANTS.get(short, []):
        button(title).click()
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        for image in page.locator("img").all():
            assert image.evaluate("image => image.decode().then(() => image.naturalWidth > 0)")
    if short == "rock-cycle-folds":
        button("背斜").click()
        expect(page.get_by_text("中心老，两翼新", exact=True)).to_be_visible()
        button("向斜").click()
        expect(page.get_by_text("中心新，两翼老", exact=True)).to_be_visible()
    playback = page.get_by_role("button", name=re.compile(r"^(播放|暂停|重播|开始模拟)"))
    if playback.count():
        for _ in range(4):
            playback.first.click()


def home_filters(page):
    search = page.get_by_role("searchbox")
    search.fill("xyz-no-match")
    expect(page.get_by_role("status")).to_contain_text("找到 0")
    page.get_by_role("button", name="高中", exact=True).click()
    expect(page.get_by_role("button", name="高中", exact=True)).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="清除筛选").click()
    expect(page.locator(".atlas-item")).to_have_count(23)


def classroom(page):
    # Resolve a mocked permission request after leaving the page.
    navigate(page, "/tool/common.noise-meter")
    page.evaluate("""() => {
      window.mic = {starts: 0, stops: 0};
      navigator.mediaDevices.getUserMedia = () => {
        mic.starts++;
        return new Promise(resolve => { mic.resolve = resolve; });
      };
    }""")
    page.get_by_role("button", name="开始检测", exact=True).evaluate("(button) => { button.click(); button.click(); }")
    assert page.evaluate("mic.starts") == 1
    navigate(page, "/subject/common")
    page.evaluate("mic.resolve({getTracks: () => [{stop: () => mic.stops++}]})")
    page.wait_for_function("mic.stops === 1")
    expect(page.locator(".atlas-item")).to_have_count(8)

    navigate(page, "/tool/common.draw-box")
    page.get_by_role("textbox").fill("测试题目")
    page.get_by_role("button", name="抽一张", exact=True).click()
    page.wait_for_function("audit().audio === 1")
    navigate(page, "/subject/common")
    page.wait_for_function("audit().audio === 0")

    navigate(page, "/settings")
    page.get_by_role("button", name="跟随系统", exact=True).click()
    navigate(page, "/")
    page.emulate_media(color_scheme="dark")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.get_by_role("button", name="切换到日光主题", exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", "light")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:5173")
    parser.add_argument("--stress-cycles", type=int, default=2)
    parser.add_argument("--stress-only", action="store_true")
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/"
    origin = urlsplit(base).netloc
    assert len(TOOLS) == len(set(TOOLS)) == 31 and len(GEOGRAPHY) == 23
    issues = []
    totals = dict(console=0, page=0, webgl=0, external=0, assets=0)
    with sync_playwright() as engine:
        browser = engine.chromium.launch(headless=True, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])

        def open_page(theme, width, height):
            context = browser.new_context(viewport={"width": width, "height": height}, service_workers="block")
            context.add_init_script(f"({INSTRUMENT})({theme!r})")
            page = context.new_page()
            page.set_default_timeout(10000)

            def report(kind, detail):
                totals[kind] += 1
                issues.append(f"{kind}: {page.url} {detail}")

            def route_request(route):
                url = urlsplit(route.request.url)
                if url.scheme in ("http", "https") and url.netloc != origin:
                    report("external", route.request.url)
                    route.abort()
                else:
                    route.continue_()

            def console(message):
                if re.search(r"Too many active WebGL|context (?:was )?lost|CONTEXT_LOST_WEBGL",
                             message.text, re.IGNORECASE):
                    report("webgl", message.text)
                if message.type == "error":
                    report("console", message.text)

            context.route("**/*", route_request)
            page.on("console", console)
            page.on("pageerror", lambda error: report("page", error))
            page.on("response", lambda response: report("assets", f"{response.status} {response.url}")
                    if response.status >= 400 else None)
            page.goto(base + "#/")
            return context, page

        context, page = open_page("light", *VIEWPORTS[0])
        for cycle in range(args.stress_cycles):
            for tool in GEOGRAPHY:
                path = "/tool/" + tool
                try:
                    navigate(page, path)
                    if cycle == 0:
                        exercise(page, tool)
                        practice(page, tool)
                    navigate(page, "/")
                    page.wait_for_function("!audit().frames && !audit().observers && !audit().live",
                                           timeout=2500)
                except Exception as error:
                    issues.append(f"stress {cycle + 1} {tool}: {error}")
                    print(issues[-1], flush=True)
        resources = page.evaluate("audit()")
        totals["webgl"] += len(resources["losses"])
        if resources["losses"]:
            issues.append(f"live canvas context losses: {resources['losses']}")
        print(f"Stress: {args.stress_cycles * len(GEOGRAPHY)} mounts/unmounts; {resources}", flush=True)
        if args.stress_cycles:
            try:
                classroom(page)
                print("Classroom audio, delayed microphone permission and system theme: PASS", flush=True)
            except Exception as error:
                issues.append(f"classroom/settings interaction: {error}")
                print(issues[-1], flush=True)
        context.close()

        if not args.stress_only:
            for viewport in VIEWPORTS:
                for theme in ("light", "dark"):
                    context, page = open_page(theme, *viewport)
                    failed = set()
                    for path in SURFACES:
                        try:
                            navigate(page, path)
                            assert page.locator("html").get_attribute("data-theme") == theme
                            failures = page.evaluate(LAYOUT)
                            if path == "/":
                                home_filters(page)
                            if "/geography." in path:
                                page.get_by_role("button", name="练习", exact=True).click()
                                page.evaluate("""() => Promise.all([...document.querySelectorAll('.geo-workbench__panel')]
                                  .flatMap(panel => panel.getAnimations({subtree: true}))
                                  .filter(animation => animation instanceof CSSTransition)
                                  .map(animation => animation.finished.catch(() => {})))""")
                                failures += page.evaluate(LAYOUT)
                                if viewport[0] < 500 and page.locator(".geo-tool-quiz").count():
                                    page.locator(".geo-tool-quiz").scroll_into_view_if_needed()
                                    failures += page.evaluate(LAYOUT)
                                if path.endswith(".climate-graph"):
                                    page.locator(".geo-tool-options button").last.click(trial=True)
                        except Exception as error:
                            failures = [str(error)]
                        if failures:
                            failed.add(path)
                            issues.append(f"{viewport} {theme} {path}: {', '.join(failures)}")
                            print(issues[-1], flush=True)
                    print(f"{viewport[0]}x{viewport[1]} {theme}: {len(SURFACES) - len(failed)}/{len(SURFACES)}",
                          flush=True)
                    context.close()
        browser.close()
    print(f"Browser totals: {totals}")
    for issue in issues:
        print(issue)
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
