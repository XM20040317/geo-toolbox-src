import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeOverlay } from '../shared/globeOverlays';
import { arcColors, daylight, POLE_HEIGHT, sunPosition } from './sky';

const view = { label: '三维天球与日影', position: [7.6, 5.54, 8.6], target: [0, 1.25, 0] } as const;
const radius = 3.55;
const metre = 0.084;
const poleHeight = POLE_HEIGHT * metre;
const rim = radius - 0.06;

function label(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.font = 'bold 48px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#eefaff';
  context.fillText(text, 96, 48);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  sprite.scale.set(1.05, 0.525, 1);
  return sprite;
}

function line(color: THREE.ColorRepresentation) {
  return new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color, depthWrite: false }));
}

function horizonArc(latitude: number, declination: number, height: number) {
  const light = daylight(latitude, declination);
  if (light.kind === 'polar-night') return [];
  const start = light.kind === 'horizon' ? 0 : light.start;
  const end = light.kind === 'horizon' ? 24 : light.end;
  return Array.from({ length: 241 }, (_, i) => {
    const sun = sunPosition(latitude, declination, start + (end - start) * i / 240);
    return new THREE.Vector3(sun.east, Math.max(0, sun.up), -sun.north).multiplyScalar(height);
  });
}

function setPoints(object: THREE.Line, points: THREE.Vector3[]) {
  object.geometry.dispose();
  object.geometry = new THREE.BufferGeometry().setFromPoints(points);
  object.visible = points.length > 1;
}

function shadowTip(sun: ReturnType<typeof sunPosition>) {
  return new THREE.Vector3(-poleHeight * sun.east / sun.up, 0.023, poleHeight * sun.north / sun.up);
}

function makeDome(scene: THREE.Scene) {
  scene.background = new THREE.Color(0x081326);
  const group = new THREE.Group();
  scene.add(group);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 120), new THREE.MeshBasicMaterial({ color: 0x203c50 }));
  disc.rotation.x = -Math.PI / 2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x638fcb, side: THREE.DoubleSide, opacity: 0.075, transparent: true, depthWrite: false }));
  dome.renderOrder = 1;
  const grid = new THREE.Group();
  for (const elevation of [0, 30, 60]) {
    const radians = THREE.MathUtils.degToRad(elevation);
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 120 }, (_, i) => {
      const angle = i * Math.PI / 60;
      return new THREE.Vector3(Math.sin(angle) * Math.cos(radians), Math.sin(radians), Math.cos(angle) * Math.cos(radians)).multiplyScalar(radius);
    })), new THREE.LineBasicMaterial({ color: elevation ? 0x385a7d : 0x8ac5dc }));
    ring.position.y = 0.008;
    grid.add(ring);
  }
  const signs: THREE.Sprite[] = [];
  for (const [text, x, z] of [['北 N', 0, -1], ['东 E', 1, 0], ['南 S', 0, 1], ['西 W', -1, 0]] as const) {
    const sign = label(text);
    if (!sign) continue;
    sign.position.set(x * radius, 0.17, z * radius);
    signs.push(sign);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, poleHeight, 16),
    new THREE.MeshBasicMaterial({ color: 0xf3f8ff }));
  pole.position.y = poleHeight / 2;
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.112, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe495 }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffc45d, opacity: 0.25, transparent: true, depthWrite: false }));
  sun.add(halo);
  const ray = line(0xffd894);
  const locus = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x75ddfc }));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 1), new THREE.MeshBasicMaterial({ color: 0x03070e }));
  shadow.rotation.x = -Math.PI / 2;
  const groundShadow = new THREE.Group().add(shadow);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), new THREE.MeshBasicMaterial({ color: 0xeeffff }));
  const active = line(arcColors.current);
  const comparison = [line(arcColors.summer), line(arcColors.equinox), line(arcColors.winter)];
  group.add(disc, dome, grid, pole, sun, ray, locus, groundShadow, tip, active, ...comparison, ...signs);
  const rayPoints = new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage);
  ray.geometry.setAttribute('position', rayPoints);
  ray.frustumCulled = false;
  rayPoints.setXYZ(1, 0, poleHeight, 0);

  function updateDate(latitude: number, declination: number, tilt: number, compare: boolean) {
    setPoints(active, horizonArc(latitude, declination, radius - 0.024));
    comparison.forEach((arc, i) => {
      setPoints(arc, compare ? horizonArc(latitude, (1 - i) * tilt, radius + 0.024 * (i + 1)) : []);
    });
    const segments: THREE.Vector3[] = [];
    let previous: THREE.Vector3 | null = null;
    for (let i = 0; i <= 600; i++) {
      const position = sunPosition(latitude, declination, i * 24 / 600);
      const point = position.shadow !== null && position.shadow * metre <= rim ? shadowTip(position) : null;
      if (previous && point) segments.push(previous, point);
      previous = point;
    }
    setPoints(locus, segments);
  }

  return {
    updateDate,
    updateTime(latitude: number, declination: number, time: number) {
      const position = sunPosition(latitude, declination, time);
      sun.visible = position.up >= -1e-10;
      ray.visible = sun.visible;
      sun.position.set(position.east, Math.max(0, position.up), -position.north).multiplyScalar(radius);
      rayPoints.setXYZ(0, sun.position.x, sun.position.y, sun.position.z);
      rayPoints.needsUpdate = true;
      groundShadow.visible = position.shadow !== null;
      tip.visible = position.shadow !== null && position.shadow * metre <= rim;
      if (position.shadow !== null) {
        const end = shadowTip(position);
        const length = Math.min(rim, position.shadow * metre);
        end.setLength(length);
        end.y = 0.027;
        tip.position.copy(end);
        groundShadow.rotation.y = Math.atan2(end.x, end.z);
        shadow.scale.y = length;
        shadow.position.set(0, 0.012, length / 2);
      }
    },
    dispose() {
      for (const sign of signs) { sign.material.map?.dispose(); sign.material.dispose(); }
      disposeOverlay(group);
    },
  };
}

export function HorizonDome({ latitude, declination, tilt, compare, time }: {
  latitude: number; declination: number; tilt: number; compare: boolean; time: number;
}) {
  const live = useRef<ReturnType<typeof makeDome> | null>(null);
  const previous = useRef('');
  const { host, unavailable } = useOrbitScene(view, ({ scene }) => {
    const dome = makeDome(scene);
    live.current = dome;
    previous.current = '';
    return () => { dome.dispose(); live.current = null; };
  }, () => {
    const date = `${latitude}/${declination}/${tilt}/${compare}`;
    if (previous.current !== date) {
      live.current?.updateDate(latitude, declination, tilt, compare);
      previous.current = date;
    }
    live.current?.updateTime(latitude, declination, time);
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维天球。</p>}
  </div>;
}
