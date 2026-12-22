import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeAtmosphereMaterial, makeEarthMaterial, makeEarthTextures } from './earthShader';

export interface GlobeSceneContext {
  scene: THREE.Scene;
  globeGroup: THREE.Group;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
}

export interface GlobeHandle {
  focusLatLon: (lat: number, lon: number) => void;
  getScene: () => THREE.Scene | null;
  getGlobeGroup: () => THREE.Group | null;
  getCamera: () => THREE.PerspectiveCamera | null;
  getRenderer: () => THREE.WebGLRenderer | null;
}

export interface GlobeCoreProps {
  ref?: Ref<GlobeHandle>;
  /** World-space direction toward the sun. */
  sunDirection?: THREE.Vector3;
  axialTiltDeg?: number;
  showGraticule?: boolean;
  showSpecialLatitudes?: boolean;
  showAtmosphere?: boolean;
  /** Globe spin in radians per second, positive eastward. */
  autoRotateSpeed?: number;
  onGlobeClick?: (lat: number, lon: number) => void;
  /** Attach overlays here and optionally return their cleanup. */
  onSceneReady?: (ctx: GlobeSceneContext) => void | (() => void);
  /** Runs before rendering. The elapsed time is in seconds. */
  onFrame?: (ctx: GlobeSceneContext, dt: number) => void;
}

const DEFAULT_SUN = new THREE.Vector3(0.62, 0.35, 0.88).normalize();
const DEFAULT_FOV = 36;

// Shared with teaching overlays. This convention matches Three.js sphere UVs and the V1 globe.
// eslint-disable-next-line react-refresh/only-export-components
export function latLonToVec3(lat: number, lon: number, r = 1): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(lat);
  const lambda = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(r * Math.cos(phi) * Math.cos(lambda), r * Math.sin(phi), -r * Math.cos(phi) * Math.sin(lambda));
}

// eslint-disable-next-line react-refresh/only-export-components
export function vec3ToLatLon(v: THREE.Vector3): { lat: number; lon: number } {
  const horizontal = Math.hypot(v.x, v.z);
  return {
    lat: THREE.MathUtils.radToDeg(Math.atan2(v.y, horizontal)),
    lon: horizontal < v.length() * 1e-12 || horizontal === 0
      ? 0
      : THREE.MathUtils.radToDeg(Math.atan2(-v.z, v.x)),
  };
}

function makeLatitudeLines(latitudes: number[], includeMeridians: boolean, color: number, opacity: number) {
  const points: THREE.Vector3[] = [];
  const radius = 1.004;
  for (const lat of latitudes) {
    for (let lon = -180; lon < 180; lon += 3) {
      points.push(latLonToVec3(lat, lon, radius), latLonToVec3(lat, lon + 3, radius));
    }
  }
  if (includeMeridians) {
    for (let lon = -180; lon < 180; lon += 15) {
      for (let lat = -90; lat < 90; lat += 3) {
        points.push(latLonToVec3(lat, lon, radius), latLonToVec3(lat + 3, lon, radius));
      }
    }
  }
  return new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
  );
}

function makeStars() {
  const points: THREE.Vector3[] = [];
  // A Fibonacci sphere distributes faint stars evenly without moving as Earth spins.
  for (let i = 0; i < 1600; i++) {
    const lat = THREE.MathUtils.radToDeg(Math.asin(1 - 2 * (i + 0.5) / 1600));
    points.push(latLonToVec3(lat, i * 137.507764, 45 + (i % 13)));
  }
  return new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.PointsMaterial({ color: 0xb6ccf9, size: 1.25, sizeAttenuation: false, opacity: 0.4, transparent: true, depthWrite: false }),
  );
}

type LiveScene = {
  ctx: GlobeSceneContext;
  focus: (lat: number, lon: number) => void;
};

export function GlobeCore({
  ref,
  sunDirection, axialTiltDeg = 0, showGraticule = false, showSpecialLatitudes = false,
  showAtmosphere = true, autoRotateSpeed = 0, onGlobeClick, onSceneReady, onFrame,
}: GlobeCoreProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const liveScene = useRef<LiveScene | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const settings = useEffectEvent(() => ({
    sunDirection, axialTiltDeg, showGraticule, showSpecialLatitudes, showAtmosphere, autoRotateSpeed,
  }));
  const notifyReady = useEffectEvent((ctx: GlobeSceneContext) => onSceneReady?.(ctx));
  const notifyFrame = useEffectEvent((ctx: GlobeSceneContext, dt: number) => onFrame?.(ctx, dt));
  const notifyClick = useEffectEvent((lat: number, lon: number) => onGlobeClick?.(lat, lon));

  useImperativeHandle(ref, () => ({
    focusLatLon: (lat, lon) => liveScene.current?.focus(lat, lon),
    getScene: () => liveScene.current?.ctx.scene ?? null,
    getGlobeGroup: () => liveScene.current?.ctx.globeGroup ?? null,
    getCamera: () => liveScene.current?.ctx.camera ?? null,
    getRenderer: () => liveScene.current?.ctx.renderer ?? null,
  }), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let dispose: (() => void) | undefined;
    let disposeOverlays: void | (() => void);

    const bootFrame = requestAnimationFrame(() => {
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true });
      } catch {
        setUnavailable(true);
        return;
      }

      let textures: ReturnType<typeof makeEarthTextures>;
      try {
        textures = makeEarthTextures();
      } catch {
        renderer.dispose();
        renderer.forceContextLoss();
        setUnavailable(true);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-label', '交互式三维地球');
      host.appendChild(canvas);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050a16);
      const camera = new THREE.PerspectiveCamera(DEFAULT_FOV, 1, 0.05, 100);
      camera.position.copy(latLonToVec3(17, 20, 3.7));
      const controls = new OrbitControls(camera, canvas);
      controls.enablePan = false;
      controls.enableDamping = true;
      controls.dampingFactor = 0.075;
      controls.minDistance = 1.4;
      controls.maxDistance = 9;

      const tilt = new THREE.Group();
      const globeGroup = new THREE.Group();
      tilt.add(globeGroup);
      const sun = DEFAULT_SUN.clone();
      const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80), makeEarthMaterial(textures.dayTexture, textures.nightTexture, sun));
      const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.055, 80, 48), makeAtmosphereMaterial(sun));
      const graticule = makeLatitudeLines([-75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75], true, 0xd1edf8, 0.35);
      const specialLatitudes = makeLatitudeLines([-66.56, -23.44, 0, 23.44, 66.56], false, 0xffd589, 0.93);
      const stars = makeStars();
      globeGroup.add(surface, atmosphere, graticule, specialLatitudes);
      scene.add(tilt, stars);

      const ctx = { scene, globeGroup, camera, renderer };
      const currentOrbit = new THREE.Spherical();
      const desiredOrbit = new THREE.Spherical();
      const focusDirection = new THREE.Vector3();
      const orientation = new THREE.Quaternion();
      let destination: THREE.Vector3 | undefined;
      let flightSeconds = 0;

      liveScene.current = {
        ctx,
        focus(lat, lon) {
          destination = latLonToVec3(THREE.MathUtils.clamp(lat, -90, 90), lon);
          flightSeconds = 0;
        },
      };

      function cancelFocus() { destination = undefined; }
      controls.addEventListener('start', cancelFocus);

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let tap: { id: number; x: number; y: number } | undefined;
      const onPointerDown = (event: PointerEvent) => {
        tap = event.isPrimary && event.button === 0
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : undefined;
      };
      const onPointerMove = (event: PointerEvent) => {
        if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 6) tap = undefined;
      };
      const onPointerUp = (event: PointerEvent) => {
        onPointerMove(event);
        if (!tap || tap.id !== event.pointerId) return;
        tap = undefined;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
        raycaster.setFromCamera(pointer, camera);
        const [hit] = raycaster.intersectObject(surface, false);
        if (hit) {
          const { lat, lon } = vec3ToLatLon(globeGroup.worldToLocal(hit.point));
          notifyClick(lat, lon);
        }
      };
      const clearTap = () => { tap = undefined; };
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', clearTap);
      canvas.addEventListener('lostpointercapture', clearTap);

      function resize() {
        if (!host || !host.clientWidth || !host.clientHeight) return;
        camera.aspect = host.clientWidth / host.clientHeight;
        camera.fov = Math.min(110, THREE.MathUtils.radToDeg(2 * Math.atan(
          Math.tan(THREE.MathUtils.degToRad(DEFAULT_FOV / 2)) / Math.min(1, camera.aspect),
        )));
        camera.updateProjectionMatrix();
        renderer.setSize(host.clientWidth, host.clientHeight, false);
      }

      const observer = new ResizeObserver(resize);
      observer.observe(host);
      resize();

      let frame = 0;
      let previousTime = performance.now();
      function updateGlobe(dt: number) {
        const props = settings();
        sun.copy(props.sunDirection ?? DEFAULT_SUN);
        if (sun.lengthSq() === 0) sun.copy(DEFAULT_SUN);
        sun.normalize();
        tilt.rotation.z = THREE.MathUtils.degToRad(props.axialTiltDeg);
        globeGroup.rotation.y += props.autoRotateSpeed * dt;
        graticule.visible = props.showGraticule;
        specialLatitudes.visible = props.showSpecialLatitudes;
        atmosphere.visible = props.showAtmosphere;
      }

      function render(time: number) {
        const dt = Math.min(0.05, Math.max(0, (time - previousTime) / 1000));
        previousTime = time;
        updateGlobe(dt);

        if (destination) {
          flightSeconds += dt;
          globeGroup.getWorldQuaternion(orientation);
          focusDirection.copy(destination).applyQuaternion(orientation);
          currentOrbit.setFromVector3(camera.position);
          desiredOrbit.setFromVector3(focusDirection).makeSafe();
          const angle = desiredOrbit.theta - currentOrbit.theta;
          const mix = flightSeconds >= 1.1 ? 1 : 1 - Math.exp(-6 * dt);
          currentOrbit.theta += Math.atan2(Math.sin(angle), Math.cos(angle)) * mix;
          currentOrbit.phi = THREE.MathUtils.lerp(currentOrbit.phi, desiredOrbit.phi, mix);
          camera.position.setFromSpherical(currentOrbit);
          if (mix === 1) cancelFocus();
        }

        controls.update(dt);
        notifyFrame(ctx, dt);
        if (liveScene.current?.ctx !== ctx) return;
        renderer.render(scene, camera);
        frame = requestAnimationFrame(render);
      }

      dispose = () => {
        cancelAnimationFrame(frame);
        disposeOverlays?.();
        observer.disconnect();
        controls.removeEventListener('start', cancelFocus);
        controls.dispose();
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', clearTap);
        canvas.removeEventListener('lostpointercapture', clearTap);
        for (const object of [surface, atmosphere, graticule, specialLatitudes, stars]) {
          object.geometry.dispose();
          object.material.dispose();
        }
        textures.dayTexture.dispose();
        textures.nightTexture.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        scene.clear();
        canvas.remove();
      };

      updateGlobe(0);
      frame = requestAnimationFrame(render);
      disposeOverlays = notifyReady(ctx);
    });

    return () => {
      liveScene.current = null;
      cancelAnimationFrame(bootFrame);
      dispose?.();
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: '#050a16' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      {unavailable && <p role="status" style={{ position: 'absolute', inset: 0, textAlign: 'center', color: '#edf7ff' }}>当前设备无法启动 WebGL 地球。</p>}
    </div>
  );
}
