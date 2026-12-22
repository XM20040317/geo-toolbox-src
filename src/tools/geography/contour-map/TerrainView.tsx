import { useEffect, useEffectEvent, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FEATURES, GH, GW, LENGTH_METRES, RIVER, WIDTH_METRES, sampleHeight, tintFor } from './terrain';
import type { HeightField, UV } from './terrain';

const UNIT = 600;
const groundWidth = WIDTH_METRES / UNIT;
const groundLength = LENGTH_METRES / UNIT;

type RiverSample = {
  u: number;
  v: number;
  leftX: number;
  leftZ: number;
  rightX: number;
  rightZ: number;
  leftIndex: number;
  rightIndex: number;
};

function makeRiverRibbon() {
  const segments = 96;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const curve = new THREE.CatmullRomCurve3(RIVER.map(([u, v]) => new THREE.Vector3(u, 0, v)));
  const points = curve.getPoints(segments);
  const samples: RiverSample[] = [];
  for (let i = 0; i <= segments; i++) {
    const point = points[i];
    const previous = points[Math.max(0, i - 1)];
    const next = points[Math.min(segments, i + 1)];
    const dx = (next.x - previous.x) * groundWidth;
    const dz = (next.z - previous.z) * groundLength;
    const tangentLength = Math.hypot(dx, dz) || 1;
    const normalX = -dz / tangentLength;
    const normalZ = dx / tangentLength;
    const width = THREE.MathUtils.lerp(0.075, 0.16, i / segments);
    const centerX = (point.x - 0.5) * groundWidth;
    const centerZ = (point.z - 0.5) * groundLength;
    samples.push({
      u: point.x,
      v: point.z,
      leftX: centerX + normalX * width / 2,
      leftZ: centerZ + normalZ * width / 2,
      rightX: centerX - normalX * width / 2,
      rightZ: centerZ - normalZ * width / 2,
      leftIndex: i * 2,
      rightIndex: i * 2 + 1,
    });
  }
  return { geometry, samples };
}

interface TerrainProps {
  field: HeightField;
  exaggeration: number;
  tint: boolean;
  active: string | null;
  practice: boolean;
  grade?: 'correct' | 'incorrect';
  transect: readonly UV[];
  samples: readonly { point: UV; height: number }[];
  contours: readonly UV[][];
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
}

type TerrainScene = ReturnType<typeof makeTerrain>;

function makeTerrain() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc4dce7);
  const terrainGeometry = new THREE.PlaneGeometry(groundWidth, groundLength, GW - 1, GH - 1);
  terrainGeometry.rotateX(-Math.PI / 2);
  const vertices = terrainGeometry.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.count * 3), 3);
  terrainGeometry.setAttribute('color', colors);
  const surface = new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.83, metalness: 0.02, side: THREE.DoubleSide,
  }));
  terrainGeometry.computeVertexNormals();
  const base = new THREE.Mesh(new THREE.BoxGeometry(groundWidth, 0.14, groundLength),
    new THREE.MeshStandardMaterial({ color: 0x6e8083, roughness: 1 }));
  base.position.y = -0.09;
  const river = makeRiverRibbon();
  const water = new THREE.Mesh(river.geometry, new THREE.MeshPhysicalMaterial({
    color: 0x2a7fa8, roughness: 0.08, metalness: 0.06, clearcoat: 1, clearcoatRoughness: 0.06,
    transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false,
  }));
  water.renderOrder = 1;
  const markerGeometry = new THREE.SphereGeometry(0.08, 16, 10);
  const markers = FEATURES.map((feature) => {
    const marker = new THREE.Mesh(markerGeometry, new THREE.MeshBasicMaterial({ color: 0x13637b }));
    marker.name = feature.id;
    scene.add(marker);
    return marker;
  });
  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xfbc45a }));
  const guides = new THREE.LineSegments(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0x2c4450, transparent: true, opacity: 0.37, depthWrite: false }));
  const ends = [0, 1].map(() => new THREE.Mesh(markerGeometry, new THREE.MeshBasicMaterial({ color: 0xfbc45a })));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.45);
  sun.position.set(-4.5, 7.2, 3.2);
  const rim = new THREE.DirectionalLight(0x8dc9ff, 0.9);
  rim.position.set(5.2, 3.4, -6);
  const sky = new THREE.HemisphereLight(0xdbeeff, 0x8a7663, 1.15);
  scene.add(sky, sun, rim, base, surface, water, guides, line, ...ends);
  return {
    scene, surface, base, markerGeometry, markers, ends, line, guides, vertices, colors, water, riverSamples: river.samples,
  };
}

function groundPoint([u, v]: UV, height: number) {
  return new THREE.Vector3((u - 0.5) * groundWidth, height, (v - 0.5) * groundLength);
}

function updateMarkers(markers: TerrainScene['markers'], active: string | null, practice: boolean, grade: TerrainProps['grade']) {
  const selectedColor = grade === 'correct' ? '#16825a' : grade === 'incorrect' ? '#b42f48' : '#ffba49';
  for (const marker of markers) {
    const selected = marker.name === active;
    marker.visible = !practice || selected;
    marker.scale.setScalar(selected ? 1.38 : 0.85);
    marker.material.color.set(selected ? selectedColor : '#125571');
  }
}

export function TerrainView({ field, exaggeration, tint, active, practice, grade, transect, samples, contours, onHover, onPick }: TerrainProps) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<TerrainScene | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const notifyHover = useEffectEvent(onHover);
  const notifyPick = useEffectEvent(onPick);

  useEffect(() => {
    const mount = host.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      const failure = requestAnimationFrame(() => setUnavailable(true));
      return () => cancelAnimationFrame(failure);
    }
    const terrain = makeTerrain();
    live.current = terrain;
    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-label', '三维地形');
    mount.appendChild(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const camera = new THREE.PerspectiveCamera(37, 1, 0.05, 100);
    camera.position.set(4.4, 4.2, 6.5);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 0.5, 0);
    controls.enableDamping = true;
    controls.minDistance = 2.5;
    controls.maxDistance = 22;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    function resize() {
      if (!mount?.clientWidth || !mount.clientHeight) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.fov = camera.aspect < 0.9 ? Math.min(80, 37 / camera.aspect) : 37;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight, false);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();

    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let tap: [number, number] | null = null;
    let hovered: string | null = null;

    function pick(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(terrain.markers.filter((marker) => marker.visible), false)[0];
      if (!hit) return null;
      const ground = ray.intersectObject(terrain.surface, false)[0];
      return ground && ground.distance < hit.distance ? null : hit.object.name;
    }
    const down = (event: PointerEvent) => { tap = event.isPrimary ? [event.clientX, event.clientY] : null; };
    const move = (event: PointerEvent) => {
      if (event.buttons) {
        if (tap && Math.hypot(event.clientX - tap[0], event.clientY - tap[1]) > 6) tap = null;
        return;
      }
      const next = pick(event);
      if (next !== hovered) { hovered = next; notifyHover(next); }
    };
    const up = (event: PointerEvent) => {
      if (!tap) return;
      const moved = Math.hypot(event.clientX - tap[0], event.clientY - tap[1]);
      tap = null;
      if (moved <= 6) {
        const id = pick(event);
        if (id) notifyPick(id);
      }
    };
    const leave = () => { tap = null; hovered = null; notifyHover(null); };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointercancel', leave);
    let frame = 0;
    function render() {
      controls.update();
      renderer.render(terrain.scene, camera);
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);
    return () => {
      live.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointercancel', leave);
      const { surface, base, line, guides, markerGeometry, markers, ends, water } = terrain;
      for (const object of [surface, base, line, guides, water]) { object.geometry.dispose(); object.material.dispose(); }
      for (const marker of [...markers, ...ends]) marker.material.dispose();
      markerGeometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, []);

  useEffect(() => {
    const terrain = live.current;
    if (!terrain) return;
    const elevation = (height: number) => (height - field.min) * exaggeration / UNIT;
    const color = new THREE.Color();
    for (let i = 0; i < terrain.vertices.count; i++) {
      const height = field.values[i];
      terrain.vertices.setY(i, elevation(height));
      color.set(tint ? tintFor(height) : '#afc5be');
      terrain.colors.setXYZ(i, color.r, color.g, color.b);
    }
    terrain.vertices.needsUpdate = terrain.colors.needsUpdate = true;
    terrain.surface.geometry.computeVertexNormals();
    terrain.surface.geometry.computeBoundingSphere();
    terrain.surface.geometry.computeBoundingBox();
    const waterPositions = terrain.water.geometry.attributes.position as THREE.BufferAttribute;
    for (const sample of terrain.riverSamples) {
      const y = elevation(sampleHeight(field, [sample.u, sample.v])) + 0.035;
      waterPositions.setXYZ(sample.leftIndex, sample.leftX, y, sample.leftZ);
      waterPositions.setXYZ(sample.rightIndex, sample.rightX, y, sample.rightZ);
    }
    waterPositions.needsUpdate = true;
    terrain.water.geometry.computeVertexNormals();
    terrain.water.geometry.computeBoundingSphere();
    for (const [i, { u, v }] of FEATURES.entries()) {
      terrain.markers[i].position.copy(groundPoint([u, v], elevation(sampleHeight(field, [u, v])) + 0.09));
    }
    const segments = [];
    for (const ring of contours) {
      for (let i = 1; i < ring.length; i++) {
        for (const point of [ring[i - 1], ring[i]]) {
          segments.push(groundPoint(point, elevation(sampleHeight(field, point)) + 0.018));
        }
      }
    }
    terrain.guides.geometry.dispose();
    terrain.guides.geometry = new THREE.BufferGeometry().setFromPoints(segments);
  }, [field, exaggeration, tint, contours]);

  useEffect(() => {
    const terrain = live.current;
    if (!terrain) return;
    updateMarkers(terrain.markers, active, practice, grade);
  }, [active, practice, grade]);

  useEffect(() => {
    const terrain = live.current;
    if (!terrain) return;
    const y = (height: number) => (height - field.min) * exaggeration / UNIT + 0.045;
    terrain.line.geometry.dispose();
    terrain.line.geometry = new THREE.BufferGeometry().setFromPoints(samples.map(({ point, height }) => groundPoint(point, y(height))));
    terrain.ends.forEach((end, i) => {
      const point = transect[i];
      end.visible = !!point;
      if (point) end.position.copy(groundPoint(point, y(sampleHeight(field, point))));
    });
  }, [exaggeration, field, samples, transect]);

  return <div ref={host} style={{ position: 'absolute', inset: 0 }} role="group" aria-label="三维地形视图">
    {unavailable && <p role="status" className="geo-tool-error">当前设备无法启动三维地形。可切换至二维等高线。</p>}
  </div>;
}
