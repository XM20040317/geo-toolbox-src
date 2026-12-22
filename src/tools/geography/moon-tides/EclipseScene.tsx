import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeObject3D } from '../shared/sceneKit';
import {
  createEarth, createMoon, createSun, makeGlowSprite, makeStarfield, orbitRing, sceneLabel,
} from './astroKit';
import { ECLIPSE_INFO, MOON_ORBIT_TILT, type EclipseId } from './moonData';

const view = { label: '日食与月食三维示意', position: [0.6, 6.5, 11.4], target: [-0.9, 0.1, 0] } as const;
const EARTH_RADIUS = 0.62;
const MOON_RADIUS = 0.2;
const ORBIT_RADIUS = 2.55;
const SUN_X = -6.4;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

type ConeSpec = {
  baseX: number;
  y0: number;
  z0: number;
  baseRadius: number;
  length: number;
  endRadius: number;
  color: number;
  opacity: number;
};

function clearGroup(group: THREE.Group) {
  for (const child of [...group.children]) disposeObject3D(child);
  group.clear();
}

function addCone(group: THREE.Group, spec: ConeSpec) {
  const geometry = new THREE.CylinderGeometry(spec.endRadius, spec.baseRadius, spec.length, 40, 1, true);
  const material = new THREE.MeshBasicMaterial({
    color: spec.color, transparent: true, opacity: spec.opacity,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.z = -Math.PI / 2;
  mesh.position.set(spec.baseX + spec.length / 2, spec.y0, spec.z0);
  mesh.renderOrder = 3;
  group.add(mesh);
}

function addShadowSpot(group: THREE.Group, normal: THREE.Vector3, radius: number, ring: boolean) {
  const material = new THREE.MeshBasicMaterial({
    color: 0x03070f, transparent: true, opacity: ring ? 0.62 : 0.74, side: THREE.DoubleSide, depthWrite: false,
  });
  const spot = new THREE.Mesh(
    ring ? new THREE.RingGeometry(radius * 0.42, radius, 36) : new THREE.CircleGeometry(radius, 36),
    material,
  );
  spot.position.copy(normal).multiplyScalar(EARTH_RADIUS + 0.006);
  spot.quaternion.setFromUnitVectors(Z_AXIS, normal);
  spot.renderOrder = 5;
  group.add(spot);
}

function makeEclipseScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.background = new THREE.Color(0x050b18);
  const root = new THREE.Group();
  scene.add(root);
  root.add(makeStarfield(340));
  const world = new THREE.Group();
  // Turn the orbital plane slightly toward the camera so sunlit sides and shadow spots stay visible.
  world.rotation.y = 0.62;
  root.add(world);

  root.add(new THREE.AmbientLight(0x6f88b8, 0.48));
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 3.2);
  sunLight.position.set(-10, 1.5, 1.0);
  const fillLight = new THREE.DirectionalLight(0x7298d8, 0.58);
  fillLight.position.set(3, 6, 8);
  root.add(fillLight);
  world.add(sunLight);

  const sun = createSun(0.68);
  sun.group.position.set(SUN_X, 0, 0);
  sun.halo.scale.setScalar(3.9);
  world.add(sun.group);
  const sunLabel = sceneLabel('太阳', '#ffd77a');
  if (sunLabel) {
    sunLabel.position.set(SUN_X, 1.18, 0);
    world.add(sunLabel);
  }
  const rayPositions: number[] = [];
  for (const offset of [-0.48, 0, 0.48]) {
    rayPositions.push(SUN_X + 1.15, offset, 0, SUN_X + 2.65, offset, 0);
  }
  const rays = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rayPositions, 3)),
    new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  world.add(rays);

  const earth = createEarth(EARTH_RADIUS, renderer);
  world.add(earth.mesh);
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS * 1.055, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0x5eb8ff, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  world.add(atmosphere);
  const earthLabel = sceneLabel('地球', '#76c9ff');
  if (earthLabel) {
    earthLabel.position.set(0, 0.98, 0);
    world.add(earthLabel);
  }

  const eclipticRing = orbitRing(ORBIT_RADIUS, 0x476b8a, 0.2);
  world.add(eclipticRing);
  const orbitTiltGroup = new THREE.Group();
  orbitTiltGroup.add(orbitRing(ORBIT_RADIUS, 0x86bde0, 0.5));
  for (const x of [-ORBIT_RADIUS, ORBIT_RADIUS]) {
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xa9d9f5 }),
    );
    node.position.set(x, 0, 0);
    orbitTiltGroup.add(node);
  }
  world.add(orbitTiltGroup);

  const moon = createMoon(MOON_RADIUS);
  const moonMaterial = moon.material as THREE.MeshStandardMaterial;
  const moonLabel = sceneLabel('月球', '#d8d5cc', 0.24);
  if (moonLabel) {
    moonLabel.position.set(0, 0.4, 0);
    moon.add(moonLabel);
  }
  const moonGlow = makeGlowSprite(0xd94a2e, 0.95, 0);
  moon.add(moonGlow);
  world.add(moon);

  const shadowGroup = new THREE.Group();
  world.add(shadowGroup);

  // Pre-create type labels.
  const typeLabels: Record<EclipseId, THREE.Sprite | null> = {
    'solar-total': sceneLabel('日全食', '#9d8cff'),
    'solar-annular': sceneLabel('日环食', '#b59bff'),
    'solar-partial': sceneLabel('日偏食', '#8fa9ff'),
    'lunar-total': sceneLabel('月全食 · 红月亮', '#ff7d5c'),
    'lunar-partial': sceneLabel('月偏食', '#ffab7a'),
  };
  for (const id of Object.keys(typeLabels) as EclipseId[]) {
    const sprite = typeLabels[id];
    if (!sprite) continue;
    const solar = id.startsWith('solar');
    sprite.position.set(solar ? -1.4 : 1.9, solar ? 1.5 : 1.3, 0.45);
    sprite.visible = false;
    world.add(sprite);
  }

  let lastKey = '';
  let time = 0;
  let lastNow = performance.now() / 1000;

  function rebuild(type: EclipseId) {
    clearGroup(shadowGroup);
    const info = ECLIPSE_INFO[type];
    const solar = info.family === 'solar';
    for (const id of Object.keys(typeLabels) as EclipseId[]) {
      const sprite = typeLabels[id];
      if (sprite) sprite.visible = id === type;
    }
    if (solar) {
      const annular = type === 'solar-annular';
      const partial = type === 'solar-partial';
      const moonPosition = moon.position;
      const baseRadius = annular ? MOON_RADIUS * 0.95 : MOON_RADIUS;
      const umbraLength = annular ? 1.75 : 2.85;
      addCone(shadowGroup, {
        baseX: moonPosition.x, y0: moonPosition.y, z0: moonPosition.z,
        baseRadius: MOON_RADIUS * 1.02, length: umbraLength, endRadius: 0,
        color: 0x5147cf, opacity: 0.38,
      });
      if (annular) {
        const tipX = moonPosition.x + umbraLength;
        addCone(shadowGroup, {
          baseX: tipX, y0: moonPosition.y, z0: moonPosition.z,
          baseRadius: 0, length: 1.25, endRadius: 0.16,
          color: 0xb494ff, opacity: 0.22,
        });
      }
      addCone(shadowGroup, {
        baseX: moonPosition.x, y0: moonPosition.y, z0: moonPosition.z,
        baseRadius: baseRadius, length: 3.25, endRadius: baseRadius + 3.25 * 0.15,
        color: 0x7c9ad8, opacity: 0.12,
      });
      const umbraLabel = sceneLabel(annular ? '本影未达地面' : '本影', '#a898ff', 0.25);
      if (umbraLabel) {
        umbraLabel.position.set(moonPosition.x + umbraLength * 0.5, moonPosition.y + 0.42, moonPosition.z);
        shadowGroup.add(umbraLabel);
      }
      const penumbraLabel = sceneLabel('半影', '#9bb5ff', 0.23);
      if (penumbraLabel) {
        penumbraLabel.position.set(moonPosition.x + 3.25 * 0.55, moonPosition.y + 0.84, moonPosition.z);
        shadowGroup.add(penumbraLabel);
      }
      if (annular) {
        const antumbraLabel = sceneLabel('伪本影', '#d0b8ff', 0.22);
        if (antumbraLabel) {
          antumbraLabel.position.set(-0.82, -0.4, 0.34);
          shadowGroup.add(antumbraLabel);
        }
      }
      if (partial) {
        const z0 = moonPosition.z;
        const xHit = -Math.sqrt(Math.max(0.01, EARTH_RADIUS ** 2 - z0 ** 2));
        const normal = new THREE.Vector3(xHit, 0, z0).normalize();
        addShadowSpot(shadowGroup, normal, 0.135, false);
      } else if (annular) {
        addShadowSpot(shadowGroup, new THREE.Vector3(-1, 0, 0), 0.155, true);
      } else {
        addShadowSpot(shadowGroup, new THREE.Vector3(-1, 0, 0), 0.165, false);
      }
    } else {
      addCone(shadowGroup, {
        baseX: 0, y0: 0, z0: 0, baseRadius: EARTH_RADIUS, length: 4.4, endRadius: 0,
        color: 0x4e44c8, opacity: 0.32,
      });
      addCone(shadowGroup, {
        baseX: 0, y0: 0, z0: 0, baseRadius: EARTH_RADIUS, length: 4.7, endRadius: EARTH_RADIUS + 4.7 * 0.075,
        color: 0x7894d4, opacity: 0.1,
      });
      const umbraLabel = sceneLabel('地球本影', '#a898ff', 0.25);
      if (umbraLabel) {
        umbraLabel.position.set(1.55, 0.36, 0.32);
        shadowGroup.add(umbraLabel);
      }
      const penumbraLabel = sceneLabel('地球半影', '#9bb5ff', 0.23);
      if (penumbraLabel) {
        penumbraLabel.position.set(1.4, 0.78, 0.42);
        shadowGroup.add(penumbraLabel);
      }
    }
  }

  return {
    update(type: EclipseId, inclined: boolean) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0, now - lastNow));
      lastNow = now;
      time += dt;

      const info = ECLIPSE_INFO[type];
      const solar = info.family === 'solar';
      const tilt = inclined ? THREE.MathUtils.degToRad(MOON_ORBIT_TILT) : 0;
      orbitTiltGroup.rotation.x = tilt;

      const localX = solar ? -ORBIT_RADIUS : ORBIT_RADIUS;
      const localZ = (type === 'solar-partial' || type === 'lunar-partial') ? 0.33 : 0;
      const moonPosition = new THREE.Vector3(localX, 0, localZ).applyEuler(new THREE.Euler(tilt, 0, 0));
      moon.position.copy(moonPosition);
      moon.scale.setScalar(type === 'solar-annular' ? 0.9 : 1);

      if (type === 'lunar-total') {
        moonMaterial.color.setHex(0x9b3b2c);
        moonMaterial.emissive.setHex(0xb83c22);
        moonMaterial.emissiveIntensity = 0.85;
        moonGlow.material.opacity = 0.55;
      } else if (type === 'lunar-partial') {
        moonMaterial.color.setHex(0xd0b4a8);
        moonMaterial.emissive.setHex(0x7a2416);
        moonMaterial.emissiveIntensity = 0.35;
        moonGlow.material.opacity = 0.18;
      } else {
        moonMaterial.color.setHex(0xffffff);
        moonMaterial.emissive.setHex(0x000000);
        moonMaterial.emissiveIntensity = 0;
        moonGlow.material.opacity = 0;
      }

      const key = `${type}:${inclined}`;
      if (key !== lastKey) {
        lastKey = key;
        rebuild(type);
      }

      sun.halo.scale.setScalar(3.9 + Math.sin(time * 1.5) * 0.14);
      sun.halo.material.opacity = 0.5 + 0.08 * Math.sin(time * 1.5);
      rays.material.opacity = 0.16 + 0.05 * Math.sin(time * 1.2);
      atmosphere.material.opacity = 0.09 + 0.02 * Math.sin(time * 1.1);
    },
    dispose() {
      earth.cancel();
      disposeObject3D(root);
    },
  };
}

export function EclipseScene({ type, inclined }: { type: EclipseId; inclined: boolean }) {
  const live = useRef<ReturnType<typeof makeEclipseScene> | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, renderer }) => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const model = makeEclipseScene(scene, renderer);
    live.current = model;
    return () => {
      model.dispose();
      live.current = null;
    };
  }, () => {
    live.current?.update(type, inclined);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维日食月食演示。</p>}
  </div>;
}
