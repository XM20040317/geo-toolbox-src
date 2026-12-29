import { useEffect, useEffectEvent, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

type OrbitScene = {
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
};

type Options = {
  label: string;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  alpha?: boolean;
};

export function useOrbitScene(options: Options, initialize: (view: OrbitScene) => void | (() => void), update: () => void) {
  const host = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const setup = useEffectEvent(initialize);
  const onFrame = useEffectEvent(update);

  useEffect(() => {
    const mount = host.current;
    if (!mount) return;
    let dispose: (() => void) | undefined;
    const boot = requestAnimationFrame(() => {
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: options.alpha });
      } catch {
        setUnavailable(true);
        return;
      }
      const canvas = renderer.domElement;
      canvas.style.cssText = 'display:block;width:100%;height:100%';
      canvas.setAttribute('aria-label', options.label);
      mount.appendChild(canvas);
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 150);
      camera.position.set(...options.position);
      const controls = new OrbitControls(camera, canvas);
      controls.target.set(...options.target);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minDistance = 3;
      controls.maxDistance = 34;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.update();
      const cleanup = setup({ scene, canvas, camera, controls, renderer });

      const resize = () => {
        if (!mount.clientWidth || !mount.clientHeight) return;
        camera.aspect = mount.clientWidth / mount.clientHeight;
        camera.fov = Math.min(86, THREE.MathUtils.radToDeg(2 * Math.atan(
          Math.tan(THREE.MathUtils.degToRad(20)) / Math.min(1, camera.aspect),
        )));
        camera.updateProjectionMatrix();
        renderer.setSize(mount.clientWidth, mount.clientHeight, false);
      };
      const observer = new ResizeObserver(resize);
      observer.observe(mount);
      resize();

      let frame = 0;
      function render() {
        onFrame();
        controls.update();
        renderer.render(scene, camera);
        frame = requestAnimationFrame(render);
      }
      frame = requestAnimationFrame(render);
      dispose = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        cleanup?.();
        controls.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };
    });
    return () => {
      cancelAnimationFrame(boot);
      dispose?.();
    };
  }, [options]);

  return { host, unavailable };
}
