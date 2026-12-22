import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeObject3D, makeArrowMesh } from '../shared/sceneKit';
import {
  createEarth, createMoon, createSun, makeStarfield, orbitRing, sceneLabel,
} from './astroKit';
import { tideInfo } from './moonData';

const view = { label: '天文潮汐三维演示', position: [2.76, 7.9, 12.4], target: [2.3, 0.1, 0] } as const;
const EARTH_RADIUS = 0.8;
const MOON_RADIUS = 0.22;
const MOON_ORBIT = 2.7;
const SUN_X = 5.5;
const OCEAN_BASE = 0.88;
// Tidal ellipsoid long/short axes scale with the combined lunar + solar tide factor.
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function makeTideScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.background = new THREE.Color(0x050b18);
  const root = new THREE.Group();
  scene.add(root);
  root.add(makeStarfield(340));

  root.add(new THREE.AmbientLight(0x7c9bd0, 0.52));
  const sunLight = new THREE.DirectionalLight(0xfff3de, 3.5);
  sunLight.position.set(8, 1.6, 1.2);
  const fillLight = new THREE.DirectionalLight(0x6b8fd4, 0.42);
  fillLight.position.set(-4, 5, 7);
  root.add(sunLight, fillLight);

  const sun = createSun(0.6);
  sun.group.position.set(SUN_X, 0, 0);
  sun.halo.scale.setScalar(3.4);
  root.add(sun.group);
  const sunLabel = sceneLabel('太阳', '#ffd77a');
  if (sunLabel) {
    sunLabel.position.set(SUN_X, 1.04, 0);
    root.add(sunLabel);
  }

  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = THREE.MathUtils.degToRad(23.44);
  root.add(earthTilt);
  const earth = createEarth(EARTH_RADIUS, renderer);
  earthTilt.add(earth.mesh);
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS * 1.04, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0x5eb8ff, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  earthTilt.add(atmosphere);
  const earthLabel = sceneLabel('地球', '#76c9ff');
  if (earthLabel) {
    earthLabel.position.set(0, 1.04, 0);
    root.add(earthLabel);
  }

  const orbit = orbitRing(MOON_ORBIT, 0x74acd0, 0.38);
  root.add(orbit);
  const moon = createMoon(MOON_RADIUS);
  const moonLabel = sceneLabel('月球', '#d8d5cc', 0.24);
  if (moonLabel) {
    moonLabel.position.set(0.38, 0.42, 0);
    moon.add(moonLabel);
  }
  root.add(moon);

  // Translucent ocean tidal bulge ellipsoid + faint wire shell.
  const shellGeometry = new THREE.SphereGeometry(1, 64, 48);
  const shellMaterial = new THREE.MeshPhongMaterial({
    color: 0x36c2f2, emissive: 0x0a5a7e, emissiveIntensity: 0.85,
    transparent: true, opacity: 0.42, depthWrite: false, shininess: 70, specular: 0x9fe8ff,
  });
  const shell = new THREE.Mesh(shellGeometry, shellMaterial);
  shell.renderOrder = 5;
  const wireShell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 18),
    new THREE.MeshBasicMaterial({
      color: 0x9ceaff, wireframe: true, transparent: true, opacity: 0.08, depthWrite: false,
    }),
  );
  wireShell.renderOrder = 5;
  root.add(shell, wireShell);

  // Tidal force arrows.
  const lunarArrow = makeArrowMesh(0x62e4ff, 1.45, 0.06, 0.92);
  const solarArrow = makeArrowMesh(0xffc66b, 0.95, 0.055, 0.92);
  root.add(lunarArrow, solarArrow);
  const lunarLabel = sceneLabel('月球引潮力', '#62e4ff', 0.24);
  const solarLabel = sceneLabel('太阳引潮力', '#ffc66b', 0.24);
  if (lunarLabel) root.add(lunarLabel);
  if (solarLabel) root.add(solarLabel);
  const bulgeArrowA = makeArrowMesh(0xd8f8ff, 0.56, 0.042, 0.9);
  const bulgeArrowB = makeArrowMesh(0xd8f8ff, 0.56, 0.042, 0.9);
  root.add(bulgeArrowA, bulgeArrowB);

  let time = 0;
  let lastNow = performance.now() / 1000;
  const dirMoon = new THREE.Vector3();
  const dirAxis = new THREE.Vector3();

  return {
    update(angle: number) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0, now - lastNow));
      lastNow = now;
      time += dt;

      const theta = THREE.MathUtils.degToRad(angle);
      moon.position.set(Math.cos(theta) * MOON_ORBIT, 0, -Math.sin(theta) * MOON_ORBIT);
      moon.rotation.y = theta;
      earth.mesh.rotation.y = time * 0.08;

      const tide = tideInfo(angle);
      const factor = tide.factor;
      const axis = tide.axis;
      const sx = OCEAN_BASE * (1 + 0.24 * factor);
      const syz = OCEAN_BASE * (1 - 0.035 * factor);
      shell.rotation.y = axis;
      wireShell.rotation.y = axis;
      shell.scale.set(sx, syz, syz);
      wireShell.scale.set(sx * 1.004, syz * 1.004, syz * 1.004);
      shellMaterial.opacity = 0.4 + 0.04 * Math.sin(time * 1.4);
      shellMaterial.emissiveIntensity = 0.62 + 0.22 * factor;

      dirMoon.set(Math.cos(theta), 0, -Math.sin(theta));
      lunarArrow.position.copy(dirMoon).multiplyScalar(0.94);
      lunarArrow.quaternion.setFromUnitVectors(Y_AXIS, dirMoon);
      solarArrow.position.set(0.94, 0, 0);
      solarArrow.quaternion.setFromUnitVectors(Y_AXIS, new THREE.Vector3(1, 0, 0));

      if (lunarLabel) {
        lunarLabel.position.copy(dirMoon).multiplyScalar(1.88);
        lunarLabel.position.y = 0.64;
      }
      if (solarLabel) {
        solarLabel.position.set(1.9, -0.4, 0);
      }

      dirAxis.set(Math.cos(axis), 0, -Math.sin(axis));
      const axisReach = sx * 1.02;
      bulgeArrowA.position.copy(dirAxis).multiplyScalar(axisReach);
      bulgeArrowA.quaternion.setFromUnitVectors(Y_AXIS, dirAxis);
      bulgeArrowB.position.copy(dirAxis).multiplyScalar(-axisReach);
      bulgeArrowB.quaternion.setFromUnitVectors(Y_AXIS, dirAxis.clone().negate());

      sun.halo.scale.setScalar(3.4 + Math.sin(time * 1.5) * 0.12);
      sun.halo.material.opacity = 0.5 + 0.08 * Math.sin(time * 1.5);
      atmosphere.material.opacity = 0.09 + 0.02 * Math.sin(time * 1.1);
    },
    dispose() {
      earth.cancel();
      disposeObject3D(root);
    },
  };
}

export function TideScene({ angle }: { angle: number }) {
  const live = useRef<ReturnType<typeof makeTideScene> | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, renderer }) => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const model = makeTideScene(scene, renderer);
    live.current = model;
    return () => {
      model.dispose();
      live.current = null;
    };
  }, () => {
    live.current?.update(angle);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维潮汐演示。</p>}
  </div>;
}
