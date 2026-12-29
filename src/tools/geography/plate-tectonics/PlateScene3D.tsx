import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeActivity } from './activity';
import { makeSpecimen, type SpecimenOptions } from './specimen';

type Props = SpecimenOptions & { autoRotate: boolean };

export function PlateScene3D(props: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const updateRef = useRef<(options: Props) => void>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      const message = document.createElement('p');
      message.className = 'geo-tool-error';
      message.setAttribute('role', 'status');
      message.textContent = '当前设备无法显示三维地质剖面。可切换到「板块分布」继续演示。';
      mount.appendChild(message);
      return () => message.remove();
    }
    const pixelRatio = Math.min(window.devicePixelRatio, 1.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.localClippingEnabled = true;
    renderer.domElement.setAttribute('aria-label', '三维板块运动与地质剖面');
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xeaf5ff, 0x99836b, 1.68));
    const key = new THREE.DirectionalLight(0xffecd2, 2.15);
    key.position.set(-14, 23, 9);
    const rim = new THREE.DirectionalLight(0xaddef4, 0.7);
    rim.position.set(11, 9, -14);
    scene.add(key, rim);

    const camera = new THREE.OrthographicCamera(-23, 23, 15, -15, 0.1, 220);
    camera.position.set(16, 23, 49);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -3.4, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minZoom = 0.58;
    controls.maxZoom = 3.2;
    controls.autoRotateSpeed = 0.55;
    controls.update();

    const specimen = makeSpecimen();
    const activity = makeActivity(pixelRatio);
    scene.add(specimen.group, activity.group);
    let options: Props | undefined;
    let geology: ReturnType<typeof specimen.update> | undefined;
    updateRef.current = (next) => {
      options = next;
      geology = specimen.update(next);
      controls.autoRotate = next.autoRotate;
      activity.updateArrows(next, geology, specimen.cut.value);
    };

    const workbench = mount.closest('.geo-workbench');
    function resize() {
      if (!mount) return;
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      const panel = workbench?.querySelector<HTMLElement>('.geo-workbench__side');
      const reserved = w > 768 && panel ? panel.offsetWidth + 28 : 0;
      const available = w - reserved;
      const unitsPerPixel = Math.max(45 / available, 33 / h);
      const shift = reserved * .47 * unitsPerPixel;
      camera.left = -w * unitsPerPixel / 2 + shift;
      camera.right = w * unitsPerPixel / 2 + shift;
      camera.top = h * unitsPerPixel / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    const size = new ResizeObserver(resize);
    size.observe(mount);
    const panels = new MutationObserver(resize);
    if (workbench) panels.observe(workbench, { attributes: true, attributeFilter: ['data-canvas-only'] });
    resize();
    const started = performance.now();
    renderer.setAnimationLoop((now) => {
      if (options && geology) {
        const time = (now - started) / 1000;
        specimen.time.value = time;
        activity.update(options, geology, specimen.cut.value, time);
      }
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      updateRef.current = null;
      renderer.setAnimationLoop(null);
      controls.dispose();
      size.disconnect();
      panels.disconnect();
      activity.dispose();
      specimen.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => { updateRef.current?.(props); }, [props]);

  return <div ref={mountRef} className="pt-canvas pt-deformation-canvas" />;
}
