import { useEffect, useEffectEvent, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeSlab, makeSlabPlate } from './slab';
import { SLAB_DEPTH, applyHeightColors, applyTrenchColors, buildScene3D, makeLabel, rockMaterial } from './scene3d';
import { getRockTextures } from './terrain';
import { deformByBoundary } from './deform';
import { makeMagmaSystem, type MagmaState } from './magma';
import { makeLandMaterial, makeSeaMaterial, setSeaLevel } from './water';
import { addRidgeFloor, addSubductionDetails, makeAsthenosphere, strataTexture } from './cutaway';
import type { ScenarioId } from './motion';

type Ctx = {
  /** 当前场景里的水面与陆地材质(海平面变化时单独更新,避免重建) */
  water?: THREE.Mesh;
  waterBody?: THREE.Mesh;
  landMats: THREE.Material[];
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  group: THREE.Group;
  dispose: () => void;
};

/** 清空一个 Group 并释放其几何体/材质 */
function clearGroup(g: THREE.Group) {
  g.traverse((object) => {
    if (object instanceof THREE.InstancedMesh) object.dispose();
    if (object instanceof THREE.Sprite) object.material.map?.dispose();
    const mesh = object as THREE.Mesh;
    if (!(object instanceof THREE.Sprite)) mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => material?.dispose());
  });
  g.clear();
}

const WATER_DEPTH = 2.8;

export function PlateScene3D(
  { sceneId, progress, autoRotate = false, seaLevel = 0.05 }:
  { sceneId: ScenarioId; progress: number; autoRotate?: boolean; seaLevel?: number },
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<Ctx | null>(null);
  const readSeaLevel = useEffectEvent(() => seaLevel);

  // ---------- 初始化(仅一次) ----------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth || 640, mount.clientHeight || 420);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;   // PCFSoft 在新版已移除
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute('aria-label', '三维地质剖面');
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xE9EFF4);
    scene.fog = new THREE.Fog(0xE9EFF4, 42, 92);

    const camera = new THREE.PerspectiveCamera(40, (mount.clientWidth || 640) / (mount.clientHeight || 420), 0.1, 300);
    camera.position.set(8, 10.6, 43);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -1.9, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 8;
    controls.maxDistance = 105;
    controls.autoRotateSpeed = 0.6;

    // —— 光照(参考成熟教学 3D 的布光) ——
    scene.add(new THREE.AmbientLight(0x9aabbb, 0.85));
    const key = new THREE.DirectionalLight(0xfff6e8, 1.9);
    key.position.set(11, 19, 12);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 70;
    key.shadow.camera.left = -22;
    key.shadow.camera.right = 22;
    key.shadow.camera.top = 22;
    key.shadow.camera.bottom = -22;
    key.shadow.bias = -0.0008;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa8ccff, 0.7);
    rim.position.set(-13, 9, -11);
    scene.add(rim);

    const pedestal = new THREE.Group();
    const mantle = makeAsthenosphere();
    const base = new THREE.Mesh(new THREE.BoxGeometry(37.6, 0.32, 7.6), rockMaterial(0x443936));
    base.position.y = -8.55;
    const mantleLabel = makeLabel('软流层 · 地幔对流', '#ffa366', true, 0.64);
    mantleLabel.position.set(0, -7.65, 3.66);
    pedestal.add(base, mantle, mantleLabel);
    scene.add(pedestal);

    const group = new THREE.Group();
    scene.add(group);

    let raf = 0;
    const loop = () => {
      const t = performance.now() / 1000;
      mantle.userData.tick(t);
      // 驱动需要随时间变化的对象(波浪、岩浆粒子)
      group.traverse((o) => {
        const f = (o.userData as { tick?: (t: number) => void }).tick;
        if (f) f(t);
      });
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    let fit = 1;
    const workbench = mount.closest('.geo-workbench');
    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      const nextFit = Math.max(1, 1.44 / camera.aspect);
      camera.position.sub(controls.target).multiplyScalar(nextFit / fit).add(controls.target);
      fit = nextFit;
      const inset = w >= 1072 && !workbench?.hasAttribute('data-canvas-only') ? Math.min(155, w * 0.12) : 0;
      camera.setViewOffset(w, h, inset, 0, w, h);
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);
    const panels = new MutationObserver(onResize);
    if (workbench) panels.observe(workbench, { attributes: true, attributeFilter: ['data-canvas-only'] });

    ctxRef.current = {
      landMats: [],
      renderer, scene, camera, controls, group,
      dispose: () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        panels.disconnect();
        controls.dispose();
        clearGroup(group);
        clearGroup(pedestal);
        key.shadow.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
      },
    };

    return () => { ctxRef.current?.dispose(); ctxRef.current = null; };
  }, []);

  // 自动旋转开关
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.controls.autoRotate = autoRotate;
  }, [autoRotate]);

  // ---------- 海平面变化: 只更新水面与陆地着色,不重建场景 ----------
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    if (ctx.water) ctx.water.position.y = seaLevel;
    if (ctx.waterBody) ctx.waterBody.position.y = seaLevel - WATER_DEPTH / 2;
    for (const m of ctx.landMats) setSeaLevel(m, seaLevel);
  }, [seaLevel]);

  // ---------- 场景/进度变化: 重建内容 ----------
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const { group } = ctx;
    clearGroup(group);
    ctx.landMats.length = 0;      // 上一批材质已随 clearGroup 释放
    ctx.water = undefined;
    ctx.waterBody = undefined;
    const currentSea = readSeaLevel();

    const spec = buildScene3D(sceneId, progress);

    // 岩石纹理(程序生成,全局共享)
    const rock = getRockTextures();

    // 板块
    for (const s of spec.slabs) {
      const depth = s.depth ?? SLAB_DEPTH;
      const thick = s.thickness ?? 2.6;
      // 所有板块都需要足够密度: 边界形变要平滑,地形细节要细腻
      const isDetail = s.key === 'new' || s.key === 'graben' || s.deform?.mode === 'converge';
      const segX = isDetail ? 88 : 68;
      const segZ = isDetail ? 24 : 17;
      const geo = makeSlab(s.width, depth, thick, s.topY, segX, segZ, s.x * 0.7);

      // ★ 关键: 按边界逐点形变(挤压隆起 / 俯冲弯折 / 张裂撕裂)
      if (s.deform) {
        deformByBoundary(geo, {
          mode: s.deform.mode,
          contactX: s.deform.contactX,
          reach: s.deform.reach,
          amount: s.deform.amount,
          side: s.deform.side,
          seed: s.deform.seed,
        });
      }
      // 大洋板块用蓝灰系,陆地板块用褐→灰白高程渐变(裸岩/雪线)
      const isOcean = s.color === 0x7FA8BE || s.color === 0x9CC3DB;
      const mat = isOcean
        ? rockMaterial(s.color, s.roughness ?? 0.8)
        : rockMaterial(0xffffff, s.roughness ?? 0.92, true);
      if (s.vertexPaint === 'trench') {
        // 俯冲剖面:一块连续地形,靠颜色区分大陆/大洋
        applyTrenchColors(geo);
        mat.vertexColors = true;
        mat.color.set(0xffffff);
        mat.map = rock.map;
        mat.normalMap = rock.normalMap;
        mat.normalScale.set(0.85, 0.85);
      } else if (isOcean) {
        // 洋壳: 同样按高程着色 —— 海沟深处呈深蓝、洋盆为浅蓝,海沟一眼可见
        applyHeightColors(geo, 0x16374F, 0x8FB8D0, -2.7, 0.15);
        mat.vertexColors = true;
        mat.color.set(0xffffff);
        mat.map = rock.map;
        mat.normalMap = rock.normalMap;
        mat.normalScale = new THREE.Vector2(0.6, 0.6);
      } else {
        // 陆地: 高程渐变 + 岩石纹理 + 明显凹凸
        applyHeightColors(geo, 0x7E6039, 0xEFEAE0, -thick, 5.2);
        mat.map = rock.map;
        mat.normalMap = rock.normalMap;
        mat.normalScale = new THREE.Vector2(1.15, 1.15);
      }
      // 注入海平面: 高程低于海平面的部分自动变水下色(海侵/海退由地形决定)
      makeLandMaterial(mat, currentSea);
      ctx.landMats.push(mat);
      if (s.transparent) { mat.transparent = true; mat.opacity = s.opacity ?? 1; }
      const strata = rockMaterial(0xffffff);
      strata.map = strataTexture(s.vertexPaint === 'trench' ? 'coast' : isOcean ? 'oceanic' : 'continental');
      const mesh = new THREE.Mesh(geo, [mat, strata]);
      mesh.position.set(s.x, s.y ?? 0, s.z ?? 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      if (s.key === 'new') addRidgeFloor(group, Math.min(1, s.width / 8), s.topY);
    }

    // 俯冲板片
    if (spec.subduct) {
      const sg = makeSlabPlate(spec.subduct.length, SLAB_DEPTH + 0.075, 0.43, spec.subduct.dip);
      const slabMaterial = rockMaterial(0xbac8d0, 0.7);
      slabMaterial.map = strataTexture('oceanic');
      const sm = new THREE.Mesh(sg, slabMaterial);
      sm.position.set(spec.subduct.x, spec.subduct.y, 0);
      sm.castShadow = true;
      group.add(sm);
      addSubductionDetails(group, spec.subduct, spec.magma?.y ?? 1.3);
      const earthquakes = makeLabel('贝尼奥夫带', '#ffb66d', false, 0.65);
      earthquakes.position.set(-1.75, -5.25, 3.7);
      group.add(earthquakes);
    }

    // 海水:分两层
    //   ① 水体 —— 有厚度的半透明体积,填满海面到海底之间(否则海沟看起来是空的)
    //   ② 海面 —— 薄平面 + 波浪动画,作为视觉上的水面
    if (spec.water) {
      const bodyGeo = new THREE.BoxGeometry(spec.water.width, WATER_DEPTH, SLAB_DEPTH + 0.04);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x2E6C8E, transparent: true, opacity: 0.14,
        roughness: 0.2, metalness: 0,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.set(0, currentSea - WATER_DEPTH / 2, 0);
      body.renderOrder = 1;
      group.add(body);
      ctx.waterBody = body;

      // 海面(有波浪)
      const wg = new THREE.PlaneGeometry(spec.water.width, SLAB_DEPTH, 48, 24);
      const water = new THREE.Mesh(wg, makeSeaMaterial());
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, currentSea, 0);
      water.userData.tick = water.material.userData.tick;
      water.renderOrder = 2;
      group.add(water);
      ctx.water = water;
    }

    // 岩浆: GPU 粒子喷发(替换原来的圆柱)
    if (spec.magma) {
      const pts = makeMagmaSystem(560);
      const st = pts.userData.state as MagmaState;
      // 喷口在裂缝/海岭顶部(否则粒子会被地形挡住)
      st.origin.set(spec.magma.x, spec.magma.y, 0);
      // 喷发强度与喷口宽度由场景给出
      st.power = Math.min(1, spec.magma.height / 3.4);
      st.spread = Math.max(0.4, spec.magma.radius / 0.8);
      st.ash = sceneId === 'co-conv';
      (pts.material as THREE.ShaderMaterial).uniforms.uScale.value = 1.15;
      pts.renderOrder = 5;   // 在水面(2)之上,保证看得见
      group.add(pts);

      // 喷口下方的岩浆柱(短而粗,作为粒子的"源头")
      // 热辐射(照亮周围地形)
      const ml = new THREE.PointLight(0xFF7A45, 2.6, 16);
      ml.position.set(spec.magma.x, spec.magma.y + 0.3, 0);
      group.add(ml);
    }

    // 文字标签
    for (const l of spec.labels) {
      const sp = makeLabel(l.text, l.color);
      sp.position.set(l.x, l.y, l.z);
      const k = (l.size ?? 1) * 0.86;
      sp.scale.multiplyScalar(k);
      group.add(sp);
    }

    // 关键点标记(地震/火山/交界)
    for (const mk of spec.markers) {
      const g = new THREE.SphereGeometry(0.2, 16, 12);
      const m = new THREE.MeshStandardMaterial({ color: mk.color, emissive: mk.color, emissiveIntensity: 0.7, roughness: 0.4 });
      const dot = new THREE.Mesh(g, m);
      dot.position.set(mk.x, mk.y, mk.z);
      group.add(dot);
      // 外圈光环
      const ringG = new THREE.RingGeometry(0.3, 0.4, 24);
      const ringM = new THREE.MeshBasicMaterial({ color: mk.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringG, ringM);
      ring.position.set(mk.x, mk.y, mk.z + 0.05);
      group.add(ring);
    }
  }, [sceneId, progress]);

  return (
    <div className="pt-canvas-wrap">
      <div ref={mountRef} className="pt-canvas" />
      <div className="pt-canvas-hint">按住拖动可旋转视角 · 滚轮缩放</div>
    </div>
  );
}
