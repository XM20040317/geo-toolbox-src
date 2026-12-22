import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeObject3D } from '../shared/sceneKit';
import { createEarth, createMoon, createSun, makeStarfield, orbitRing, sceneLabel } from './astroKit';
import { PHASE_PRESETS, phaseFraction } from './moonData';

const view = { label: '月相变化三维演示', position: [3.27, 8.35, 12.0], target: [2.7, 0.1, 0] } as const;
const EARTH_RADIUS = 0.85;
const MOON_RADIUS = 0.27;
const ORBIT_RADIUS = 2.7;

function makePhaseScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.background = new THREE.Color(0x050b18);
  const root = new THREE.Group();
  scene.add(root);
  root.add(makeStarfield(340));

  root.add(new THREE.AmbientLight(0x7c9bd0, 0.52));
  const sunlight = new THREE.DirectionalLight(0xfff4df, 3.8);
  sunlight.position.set(10, 1.5, 0);
  root.add(sunlight);

  const sun = createSun(0.55);
  sun.group.position.set(5.5, 0, 0);
  root.add(sun.group);
  const sunLabel = sceneLabel('太阳', '#ffd77a');
  if (sunLabel) {
    sunLabel.position.set(5.5, 0.98, 0);
    root.add(sunLabel);
  }

  // Sunlight rays.
  const rayPositions: number[] = [];
  for (const offset of [-0.55, 0, 0.55]) {
    rayPositions.push(4.62, offset, 0, 3.1, offset, 0);
  }
  const rays = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rayPositions, 3)),
    new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  root.add(rays);

  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = THREE.MathUtils.degToRad(23.44);
  root.add(earthTilt);
  const earth = createEarth(EARTH_RADIUS, renderer);
  earthTilt.add(earth.mesh);
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS * 1.045, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0x5eb8ff, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  earthTilt.add(atmosphere);
  const earthLabel = sceneLabel('地球', '#76c9ff');
  if (earthLabel) {
    earthLabel.position.set(0, 1.12, 0);
    root.add(earthLabel);
  }

  const orbit = orbitRing(ORBIT_RADIUS, 0x74acd0, 0.4);
  root.add(orbit);
  for (const preset of PHASE_PRESETS) {
    const angle = phaseFraction(preset.day) * Math.PI * 2;
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x6da7cb }),
    );
    marker.position.set(Math.cos(angle) * ORBIT_RADIUS, 0, -Math.sin(angle) * ORBIT_RADIUS);
    root.add(marker);
  }
  const orbitLabel = sceneLabel('月球公转轨道', '#7db9dd', 0.24);
  if (orbitLabel) {
    orbitLabel.position.set(-2.35, 0.2, 2.0);
    root.add(orbitLabel);
  }

  const moon = createMoon(MOON_RADIUS);
  const moonLabel = sceneLabel('月球', '#d8d5cc', 0.24);
  if (moonLabel) {
    moonLabel.position.set(0, 0.46, 0);
    moon.add(moonLabel);
  }
  root.add(moon);

  let time = 0;
  let lastNow = performance.now() / 1000;

  return {
    update(day: number) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0, now - lastNow));
      lastNow = now;
      time += dt;
      const angle = phaseFraction(day) * Math.PI * 2;
      moon.position.set(Math.cos(angle) * ORBIT_RADIUS, 0, -Math.sin(angle) * ORBIT_RADIUS);
      moon.rotation.y = angle;
      earth.mesh.rotation.y = time * 0.12;
      sun.halo.scale.setScalar(3.3 + Math.sin(time * 1.6) * 0.12);
      sun.halo.material.opacity = 0.5 + 0.08 * Math.sin(time * 1.6);
      rays.material.opacity = 0.18 + 0.05 * Math.sin(time * 1.3);
    },
    dispose() {
      earth.cancel();
      disposeObject3D(root);
    },
  };
}

export function PhaseScene({ day }: { day: number }) {
  const live = useRef<ReturnType<typeof makePhaseScene> | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, renderer }) => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const model = makePhaseScene(scene, renderer);
    live.current = model;
    return () => {
      model.dispose();
      live.current = null;
    };
  }, () => {
    live.current?.update(day);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维月相演示。</p>}
  </div>;
}
