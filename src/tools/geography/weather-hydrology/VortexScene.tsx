import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import {
  disposeObject3D, makeArrowMesh, makeDotTexture, makeLabelSprite, seededRandom,
} from '../shared/sceneKit';
import type { Hemisphere, VortexKind } from './data';

const view = { label: '气旋反气旋与台风三维演示', position: [1.0, 6.9, 11.8], target: [0.5, 1.35, 0] } as const;

const FRAGMENT = /* glsl */`
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, vAlpha * glow * glow);
    #include <colorspace_fragment>
  }
`;

const CYCLONE_VERTEX = /* glsl */`
  attribute vec4 seed;
  attribute float aSize;
  uniform float time;
  uniform float direction;
  uniform float pixelRatio;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float speed = 0.16 + 0.08 * seed.z;
    float u = fract(seed.w + time * speed);
    float r;
    float theta;
    float y;
    float fade;
    if (u < 0.74) {
      float t = u / 0.74;
      r = mix(4.25, 0.48, pow(t, 0.82));
      theta = seed.y * 6.2831853 + direction * (1.4 * t + 4.6 * t * t);
      y = 0.12 + 0.5 * t + 0.16 * sin(seed.x * 6.2831853 + time * 0.6) * t;
      fade = smoothstep(0.0, 0.08, t) * (0.42 + 0.58 * t);
    } else {
      float t = (u - 0.74) / 0.26;
      r = mix(0.48, 1.28, t * t);
      theta = seed.y * 6.2831853 + direction * (6.0 + 2.6 * t);
      y = mix(0.62, 4.75, pow(t, 0.78));
      fade = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.85, t);
    }
    vec3 p = vec3(r * cos(theta), y, -r * sin(theta));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * pixelRatio * (4.1 / max(1.0, -mv.z));
    float core = clamp(1.0 - r / 4.2, 0.0, 1.0);
    vColor = mix(vec3(0.2, 0.7, 1.0), vec3(0.82, 0.98, 1.0), core * 0.85 + 0.15 * seed.x);
    vAlpha = fade * (0.62 + 0.38 * seed.x);
  }
`;

const ANTICYCLONE_VERTEX = /* glsl */`
  attribute vec4 seed;
  attribute float aSize;
  uniform float time;
  uniform float direction;
  uniform float pixelRatio;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float speed = 0.15 + 0.07 * seed.z;
    float u = fract(seed.w + time * speed);
    float r;
    float theta;
    float y;
    float fade;
    if (u < 0.26) {
      float t = u / 0.26;
      r = mix(0.42, 0.75, t);
      theta = seed.y * 6.2831853 + direction * (0.9 * t);
      y = mix(4.7, 0.55, pow(t, 0.82));
      fade = smoothstep(0.0, 0.15, t) * (0.5 + 0.5 * t);
    } else {
      float t = (u - 0.26) / 0.74;
      r = mix(0.62, 4.25, pow(t, 0.8));
      theta = seed.y * 6.2831853 + direction * (0.9 + 1.2 * t + 2.9 * t * t);
      y = 0.14 + 0.28 * t + 0.1 * sin(t * 6.0 + seed.x * 6.0);
      fade = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.86, t) * (1.0 - 0.3 * t);
    }
    vec3 p = vec3(r * cos(theta), y, -r * sin(theta));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * pixelRatio * (4.1 / max(1.0, -mv.z));
    float core = clamp(1.0 - r / 4.2, 0.0, 1.0);
    vColor = mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.95, 0.76), core * 0.75 + 0.25 * seed.x);
    vAlpha = fade * (0.6 + 0.4 * seed.x);
  }
`;

const TYPHOON_VERTEX = /* glsl */`
  attribute vec4 seed;
  attribute float aSize;
  uniform float time;
  uniform float direction;
  uniform float pixelRatio;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float speed = 0.13 + 0.09 * seed.z;
    float u = fract(seed.w + time * speed);
    float r;
    float theta;
    float y;
    float fade;
    if (u < 0.84) {
      float t = u / 0.84;
      r = mix(4.65, 0.98, pow(t, 0.78));
      float arm = floor(seed.x * 4.0);
      float armPhase = fract(seed.x * 4.0);
      theta = arm * 1.5707963 + (armPhase - 0.5) * 0.95 + seed.y * 0.6 + direction * (t * 4.4);
      y = 0.28 + 0.55 * t + 0.22 * sin(seed.y * 6.2831853 + time * 0.9 + r * 1.4);
      fade = (0.35 + 0.65 * t) * smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.92, t);
    } else {
      float t = (u - 0.84) / 0.16;
      r = 0.88 + 0.08 * sin(t * 3.14159) + 0.16 * seed.z * t;
      float arm = floor(seed.x * 4.0);
      theta = seed.y * 6.2831853 + arm * 0.4 + direction * (6.6 + t * 2.8);
      y = mix(0.62, 4.15, pow(t, 0.72));
      fade = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.82, t);
    }
    vec3 p = vec3(r * cos(theta), y, -r * sin(theta));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * pixelRatio * (4.3 / max(1.0, -mv.z));
    float core = clamp(1.0 - r / 4.4, 0.0, 1.0);
    vColor = mix(vec3(0.44, 0.8, 1.0), vec3(0.96, 0.99, 1.0), core * 0.7 + 0.3 * seed.y);
    vAlpha = fade * (0.54 + 0.4 * seed.x);
  }
`;

type VortexPoints = {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
};

function makeVortexPoints(vertexShader: string, count: number, seedNumber: number, sizeRange: [number, number]): VortexPoints {
  const random = seededRandom(seedNumber);
  const seeds = new Float32Array(count * 4);
  const sizes = new Float32Array(count);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = random();
    seeds[i * 4 + 1] = random();
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();
    sizes[i] = sizeRange[0] + random() * (sizeRange[1] - sizeRange[0]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      direction: { value: 1 },
      pixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
    },
    vertexShader,
    fragmentShader: FRAGMENT,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return { points, material };
}

function makeStars() {
  const random = seededRandom(909);
  const count = 320;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    const radius = 28 + random() * 20;
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xa9cdf5, size: 0.16, transparent: true, opacity: 0.65, depthWrite: false, sizeAttenuation: true,
  });
  return new THREE.Points(geometry, material);
}

function makeGlowSprite(color: number, scale: number, opacity: number) {
  const material = new THREE.SpriteMaterial({
    map: makeDotTexture(), color, transparent: true, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(scale);
  return sprite;
}

function label(text: string, accent: number, height = 0.3) {
  const hex = `#${accent.toString(16).padStart(6, '0')}`;
  return makeLabelSprite(text, {
    background: 'rgba(4,20,38,0.8)', border: hex, color: '#e9f8ff', height,
  });
}

function makeVortexScene(scene: THREE.Scene) {
  scene.background = new THREE.Color(0x081426);
  const root = new THREE.Group();
  scene.add(root);

  root.add(new THREE.HemisphereLight(0xcfe6ff, 0x0a1828, 1.0));
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.4);
  sunLight.position.set(4, 8, 6);
  root.add(sunLight);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(4.85, 96),
    new THREE.MeshBasicMaterial({ color: 0x0c2238 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  root.add(floor);

  for (const [radius, opacity] of [[1.35, 0.14], [2.55, 0.12], [3.75, 0.1], [4.78, 0.28]] as const) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.025, radius + 0.025, 96),
      new THREE.MeshBasicMaterial({ color: 0x4d8cb8, transparent: true, opacity, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.006;
    root.add(ring);
  }
  root.add(makeStars());

  // --- Cyclone group ---
  const cyclone = new THREE.Group();
  const cyclonePoints = makeVortexPoints(CYCLONE_VERTEX, 2600, 101, [12, 26]);
  cyclone.add(cyclonePoints.points);
  const cycloneArrows = Array.from({ length: 3 }, () => makeArrowMesh(0x79e6ff, 0.82, 0.06, 0.92));
  cycloneArrows.forEach((arrow, i) => {
    const angle = (i / 3) * Math.PI * 2;
    arrow.position.set(Math.cos(angle) * 0.26, 0.8, -Math.sin(angle) * 0.26);
    cyclone.add(arrow);
  });
  const cycloneAnvil = new THREE.Mesh(
    new THREE.SphereGeometry(1, 30, 14),
    new THREE.MeshBasicMaterial({ color: 0x8fd6ff, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  cycloneAnvil.scale.set(1.35, 0.12, 1.35);
  cycloneAnvil.position.y = 4.45;
  cyclone.add(cycloneAnvil);
  const cycloneLabels = [
    label('上升气流', 0x5fd8ff), label('近地面辐合', 0x5fd8ff),
  ];
  if (cycloneLabels[0]) cycloneLabels[0].position.set(1.38, 2.75, 0.35);
  if (cycloneLabels[1]) cycloneLabels[1].position.set(-2.95, 0.55, 1.9);
  for (const sprite of cycloneLabels) if (sprite) cyclone.add(sprite);
  root.add(cyclone);

  // --- Anticyclone group ---
  const anticyclone = new THREE.Group();
  const antiPoints = makeVortexPoints(ANTICYCLONE_VERTEX, 2400, 202, [12, 26]);
  anticyclone.add(antiPoints.points);
  const antiArrows = Array.from({ length: 3 }, () => makeArrowMesh(0xffc46b, 0.82, 0.06, 0.92));
  antiArrows.forEach((arrow, i) => {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    arrow.rotation.z = Math.PI;
    arrow.position.set(Math.cos(angle) * 0.28, 3.9, -Math.sin(angle) * 0.28);
    anticyclone.add(arrow);
  });
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 28, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe08a }),
  );
  sunDisc.position.set(2.55, 4.05, -1.55);
  const sunHalo = makeGlowSprite(0xffcf68, 3.0, 0.6);
  sunHalo.position.copy(sunDisc.position);
  anticyclone.add(sunDisc, sunHalo);
  const antiLabels = [label('下沉气流', 0xffc46b), label('近地面辐散', 0xffc46b)];
  if (antiLabels[0]) antiLabels[0].position.set(1.3, 2.75, 0.35);
  if (antiLabels[1]) antiLabels[1].position.set(-2.95, 0.55, 1.9);
  for (const sprite of antiLabels) if (sprite) anticyclone.add(sprite);
  root.add(anticyclone);

  // --- Typhoon group ---
  const typhoon = new THREE.Group();
  const typhoonPoints = makeVortexPoints(TYPHOON_VERTEX, 5200, 303, [14, 32]);
  typhoon.add(typhoonPoints.points);
  const eyeWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.99, 1.6, 64, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xd8f3ff, transparent: true, opacity: 0.1, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  );
  eyeWall.position.y = 1.02;
  typhoon.add(eyeWall);
  const eyeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.74, 0.87, 64),
    new THREE.MeshBasicMaterial({ color: 0xbcecff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
  );
  eyeRing.rotation.x = -Math.PI / 2;
  eyeRing.position.y = 0.03;
  typhoon.add(eyeRing);
  const typhoonCanopy = new THREE.Mesh(
    new THREE.SphereGeometry(1, 36, 16),
    new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  typhoonCanopy.scale.set(2.15, 0.14, 2.15);
  typhoonCanopy.position.y = 3.85;
  typhoon.add(typhoonCanopy);
  const eyeballArrows = new THREE.Group();
  Array.from({ length: 4 }, (_, i) => {
    const arrow = makeArrowMesh(0xe2f8ff, 0.72, 0.052, 0.9);
    const angle = (i / 4) * Math.PI * 2;
    arrow.position.set(Math.cos(angle) * 0.92, 0.62, -Math.sin(angle) * 0.92);
    return arrow;
  }).forEach((arrow) => eyeballArrows.add(arrow));
  typhoon.add(eyeballArrows);
  const typhoonLabels = [
    label('台风眼', 0xbcecff, 0.28), label('眼壁', 0xbcecff, 0.26), label('螺旋云带', 0x7cc8ff, 0.28),
  ];
  if (typhoonLabels[0]) typhoonLabels[0].position.set(0, 0.55, 0);
  if (typhoonLabels[1]) typhoonLabels[1].position.set(1.25, 1.9, 0.4);
  if (typhoonLabels[2]) typhoonLabels[2].position.set(-3.15, 1.1, 1.65);
  for (const sprite of typhoonLabels) if (sprite) typhoon.add(sprite);
  root.add(typhoon);

  const groups: Record<VortexKind, THREE.Group> = { cyclone, anticyclone, typhoon };
  let time = 0;
  let lastNow = performance.now() / 1000;

  return {
    update(kind: VortexKind, hemisphere: Hemisphere) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0, now - lastNow));
      lastNow = now;
      time += dt;
      const north = hemisphere === 'north';
      for (const key of ['cyclone', 'anticyclone', 'typhoon'] as const) groups[key].visible = key === kind;
      cyclonePoints.material.uniforms.time.value = time;
      antiPoints.material.uniforms.time.value = time;
      typhoonPoints.material.uniforms.time.value = time;
      // Cyclone / typhoon turn counter-clockwise in NH; anticyclone turns clockwise in NH.
      cyclonePoints.material.uniforms.direction.value = north ? 1 : -1;
      typhoonPoints.material.uniforms.direction.value = north ? 1 : -1;
      antiPoints.material.uniforms.direction.value = north ? -1 : 1;

      if (kind === 'cyclone') {
        cycloneArrows.forEach((arrow, i) => {
          const phase = (time * 0.32 + i / 3) % 1;
          arrow.position.y = 0.7 + phase * 3.0;
          arrow.scale.setScalar(0.8 + Math.sin(phase * Math.PI) * 0.22);
        });
        cycloneAnvil.material.opacity = 0.1 + 0.025 * Math.sin(time * 1.4);
      } else if (kind === 'anticyclone') {
        antiArrows.forEach((arrow, i) => {
          const phase = (time * 0.32 + i / 3) % 1;
          arrow.position.y = 3.95 - phase * 3.0;
          arrow.scale.setScalar(0.8 + Math.sin(phase * Math.PI) * 0.22);
        });
        sunHalo.scale.setScalar(2.8 + Math.sin(time * 1.8) * 0.25);
        sunHalo.material.opacity = 0.5 + 0.12 * Math.sin(time * 1.8);
      } else {
        const dir = north ? 1 : -1;
        eyeballArrows.rotation.y = time * 0.32 * dir;
        eyeballArrows.children.forEach((arrow, index) => {
          const phase = (time * 0.35 + index / 4) % 1;
          arrow.position.y = 0.6 + phase * 3.0;
        });
        eyeRing.material.opacity = 0.28 + 0.12 * Math.sin(time * 2.2);
        eyeWall.material.opacity = 0.085 + 0.03 * Math.sin(time * 1.7);
      }
    },
    dispose() {
      disposeObject3D(root);
    },
  };
}

export function VortexScene({ kind, hemisphere }: { kind: VortexKind; hemisphere: Hemisphere }) {
  const live = useRef<ReturnType<typeof makeVortexScene> | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, renderer }) => {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const model = makeVortexScene(scene);
    live.current = model;
    return () => {
      model.dispose();
      live.current = null;
    };
  }, () => {
    live.current?.update(kind, hemisphere);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维气旋演示。</p>}
  </div>;
}
