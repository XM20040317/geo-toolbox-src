import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  makeAtmosphere, makeBeltLines, makeEarthTexture, makePlateBoundaries, makeStarfield,
} from './earthTexture';
import { PLATES, plateAt } from './plates';
import { makeLabel } from './scene3d';
import { lonLatToVec3 } from './earthTexture';

type Ctx = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  globe: THREE.Mesh;
  tex: THREE.CanvasTexture;
  raf: number;
  dispose: () => void;
};

export function Globe3D(
  { showBelts = true, showPlates = true, highlight = null, autoRotate = false, onPick }:
  {
    showBelts?: boolean;
    showPlates?: boolean;
    highlight?: string | null;
    autoRotate?: boolean;
    onPick?: (id: string, lon: number, lat: number) => void;
  },
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<Ctx | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const [topo, setTopo] = useState<unknown>(null);
  const [ready, setReady] = useState(false);

  // ---------- 加载真实世界地理数据(用于绘制大陆轮廓) ----------
  useEffect(() => {
    let on = true;
    const base = import.meta.env.BASE_URL;
    fetch(base + 'content/geography/world-countries/world-topo.json')
      .then((r) => r.json())
      .then((d) => { if (on) { setTopo(d); setReady(true); } })
      .catch(() => { if (on) setReady(true); });   // 失败也继续(退化为纯色球)
    return () => { on = false; };
  }, []);

  // ---------- 初始化(仅一次) ----------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth || 640, mount.clientHeight || 420);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080F);

    const camera = new THREE.PerspectiveCamera(36, (mount.clientWidth || 640) / (mount.clientHeight || 420), 0.1, 500);
    camera.position.set(0, 1.0, 3.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.5;
    controls.minDistance = 1.5;
    controls.maxDistance = 9;
    controls.enablePan = false;
    controls.autoRotateSpeed = 0.5;

    // —— 光照:主光(暖) + 环境(冷) + 轮廓补光 ——
    scene.add(new THREE.AmbientLight(0x93a9c6, 0.62));
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.3);
    sun.position.set(5, 2.2, 3.4);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x4d7fc4, 0.9);
    rim.position.set(-4.5, -1.2, -3.2);
    scene.add(rim);
    // 极地冷光,让两极不塌
    const pole = new THREE.DirectionalLight(0xbcd4f0, 0.35);
    pole.position.set(0, 6, 0);
    scene.add(pole);

    // —— 地球(高分段球体 + 程序纹理) ——
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(1, 128, 80),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    scene.add(globe);

    // —— 板块名称标签(贴在球面上,球背面的会被球体自然遮挡) ——
    const labelGroup = new THREE.Group();
    labelGroup.name = 'plate-labels';
    for (const plate of PLATES) {
      const [lon, lat] = plate.labelAt;
      // 高度 = 球半径 × 0.15(与成熟实现的标签比例一致),depthTest 让背面自动遮挡
      const sp = makeLabel(plate.name, '#FFFFFF', true, 0.15);
      sp.position.copy(lonLatToVec3(lon, lat, 1.02));
      labelGroup.add(sp);
    }
    scene.add(labelGroup);

    // —— 球面 3D 边界线 + 地震带(浮在球面外,有立体感) ——
    const boundaryGroup = makePlateBoundaries(1.006);
    const beltGroup = makeBeltLines(1.011);
    scene.add(boundaryGroup);
    scene.add(beltGroup);

    // —— 大气 + 星空 ——
    scene.add(makeAtmosphere(1.13));
    scene.add(makeStarfield(1400));

    // —— 点击拾取(区分拖拽与点击) ——
    const raycaster = new THREE.Raycaster();
    let downAt: { x: number; y: number } | null = null;
    const onPointerDown = (ev: PointerEvent) => { downAt = { x: ev.clientX, y: ev.clientY }; };
    const onPointerUp = (ev: PointerEvent) => {
      if (!downAt) return;
      const moved = Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y);
      downAt = null;
      if (moved >= 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObject(globe, false);
      if (!hits.length) return;
      const local = globe.worldToLocal(hits[0].point.clone()).normalize();
      const lat = 90 - (Math.acos(THREE.MathUtils.clamp(local.y, -1, 1)) * 180) / Math.PI;
      let phi = Math.atan2(local.z, -local.x);
      if (phi < 0) phi += Math.PI * 2;
      onPickRef.current?.(plateAt((phi * 180) / Math.PI - 180, lat), (phi * 180) / Math.PI - 180, lat);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let raf = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    const placeholderTex = makeEarthTexture({});
    ctxRef.current = {
      renderer, scene, camera, controls, globe, tex: placeholderTex, raf,
      dispose: () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        globe.geometry.dispose();
        (globe.material as THREE.Material).dispose();
        placeholderTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      },
    };
    (window as unknown as { __globe?: unknown }).__globe = { scene, globe, camera, labelGroup };
    return () => { ctxRef.current?.dispose(); ctxRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- 自动旋转 ----------
  useEffect(() => {
    const ctx = ctxRef.current;
    if (ctx) ctx.controls.autoRotate = autoRotate;
  }, [autoRotate]);

  // ---------- 3D 线条的显隐(板块边界常显;地震带跟随开关) ----------
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.scene.traverse((o) => {
      if (o.name === 'belt-lines') o.visible = showBelts;
    });
  }, [showBelts]);

  // ---------- 纹理生成/更新(数据或显示选项变化时) ----------
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx || !ready) return;
    const next = makeEarthTexture({ topo, showBelts, showPlates, highlight });
    const mat = ctx.globe.material as THREE.MeshStandardMaterial;
    const old = mat.map;
    mat.map = next;
    mat.needsUpdate = true;
    old?.dispose();
    ctx.tex = next;
  }, [topo, ready, showBelts, showPlates, highlight]);

  return (
    <div className="globe-wrap">
      <div ref={mountRef} className="globe-canvas" />
      {!ready && <div className="globe-loading">地球数据加载中…</div>}
    </div>
  );
}
