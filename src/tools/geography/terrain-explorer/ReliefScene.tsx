import { useRef } from 'react';
import { contours } from 'd3-contour';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeOverlay } from '../shared/globeOverlays';
import { GH, GW, sampleHeight, type HeightField, type UV } from '../shared/terrainGrid';

const view = { label: '离线三维地形沙盘', position: [3.3, 7.8, 10.9], target: [0, 0.5, 0] } as const;
const width = 8.6;
const depth = 5.1;
const reliefScale = 0.00013;
const palette = ['#397b64', '#82a962', '#dec387', '#ad7e62', '#efeeeb'].map((hex) => new THREE.Color(hex));
const color = new THREE.Color();
const clamp = THREE.MathUtils.clamp;

type Settings = { field: HeightField; interval: number; exaggeration: number; tint: boolean; contour: boolean };
type Sample = { point: UV; height: number };

function makeRelief(scene: THREE.Scene) {
  scene.background = new THREE.Color(0xcedfe5);
  const root = new THREE.Group();
  const relief = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(width, depth, GW - 1, GH - 1);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute('color', colors);
  const surface = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, depth), new THREE.MeshStandardMaterial({ color: 0x665a51 }));
  base.position.y = -0.105;
  const skirts = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x856e5b, side: THREE.DoubleSide }));
  const guides = new THREE.LineSegments(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0x253a34, opacity: 0.67, transparent: true, depthWrite: false }));
  const transect = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffc547 }));
  const markers = [0xffc547, 0xff8360].map((tint) =>
    new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10), new THREE.MeshBasicMaterial({ color: tint })));
  const key = new THREE.DirectionalLight(0xfff2db, 2.15);
  key.position.set(-4, 8, 5);
  relief.add(surface, skirts, guides);
  root.add(base, relief, transect, ...markers, new THREE.HemisphereLight(0xf0f7ff, 0x827163, 1.52), key);
  scene.add(root);

  function point([u, v]: UV, y: number) { return new THREE.Vector3((u - 0.5) * width, y, (v - 0.5) * depth); }
  function elevation(field: HeightField, value: number) { return (value - field.min) * reliefScale; }

  function reshape(field: HeightField) {
    const border: THREE.Vector3[] = [];
    for (let i = 0; i < position.count; i++) {
      const row = Math.floor(i / GW), col = i % GW;
      const height = elevation(field, field.values[i]);
      position.setY(i, height);
      if ((row === 0 || row === GH - 1) && col < GW - 1) addEdge(i, i + 1);
      if ((col === 0 || col === GW - 1) && row < GH - 1) addEdge(i, i + GW);
    }
    function addEdge(a: number, b: number) {
      const start = new THREE.Vector3().fromBufferAttribute(position, a);
      const end = new THREE.Vector3().fromBufferAttribute(position, b);
      start.y = elevation(field, field.values[a]);
      end.y = elevation(field, field.values[b]);
      const footA = start.clone().setY(-0.005), footB = end.clone().setY(-0.005);
      border.push(start, footA, footB, start, footB, end);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    skirts.geometry.dispose();
    skirts.geometry = new THREE.BufferGeometry().setFromPoints(border);
    skirts.geometry.computeVertexNormals();
  }

  function shade(field: HeightField, tint: boolean) {
    for (let i = 0; i < position.count; i++) {
      if (tint) {
        const index = Math.min(3.999, field.values[i] / 1600);
        color.copy(palette[Math.floor(index)]).lerp(palette[Math.floor(index) + 1], index % 1);
      } else {
        color.set('#b4b2a5');
      }
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    colors.needsUpdate = true;
  }

  function drawContours(field: HeightField, interval: number) {
    const levels: number[] = [];
    for (let h = Math.ceil(field.min / interval) * interval; h < field.max; h += interval) levels.push(h);
    const segments: THREE.Vector3[] = [];
    const bands = contours().size([GW, GH]).thresholds(levels)(field.values);
    for (const { coordinates } of bands) {
      for (const polygon of coordinates) {
        for (const ring of polygon) {
          const points = ring.map(([x, y]): UV => [clamp((x - 0.5) / (GW - 1), 0, 1), clamp((y - 0.5) / (GH - 1), 0, 1)]);
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i];
            if ((a[0] === b[0] && (a[0] === 0 || a[0] === 1)) || (a[1] === b[1] && (a[1] === 0 || a[1] === 1))) continue;
            for (const uv of [a, b]) segments.push(point(uv, elevation(field, sampleHeight(field, uv)) + 0.009));
          }
        }
      }
    }
    guides.geometry.dispose();
    guides.geometry = new THREE.BufferGeometry().setFromPoints(segments);
  }

  let previous: Settings | undefined;
  let lastEnds: readonly UV[] | undefined;
  let lastSamples: readonly Sample[] | undefined;
  return {
    surface,
    update(settings: Settings, ends: readonly UV[], samples: readonly Sample[]) {
      const { field, interval, exaggeration, tint, contour } = settings;
      const changed = previous?.field !== field;
      if (changed) reshape(field);
      if (changed || previous?.tint !== tint) shade(field, tint);
      if (contour && (changed || !previous?.contour || previous.interval !== interval)) drawContours(field, interval);
      guides.visible = contour;
      relief.scale.y = exaggeration;
      if (changed || lastEnds !== ends || lastSamples !== samples || previous?.exaggeration !== exaggeration) {
        const y = (height: number) => elevation(field, height) * exaggeration + 0.04;
        transect.geometry.dispose();
        transect.geometry = new THREE.BufferGeometry().setFromPoints(samples.map((sample) => point(sample.point, y(sample.height))));
        transect.visible = samples.length > 1;
        markers.forEach((marker, i) => {
          const uv = ends[i];
          marker.visible = !!uv;
          if (uv) marker.position.copy(point(uv, y(sampleHeight(field, uv))));
        });
      }
      previous = settings;
      lastEnds = ends;
      lastSamples = samples;
    },
    dispose: () => disposeOverlay(root),
  };
}

export function ReliefScene({ settings, ends, samples, onPick }: {
  settings: Settings; ends: readonly UV[]; samples: readonly Sample[]; onPick?: (point: UV) => void;
}) {
  const live = useRef<ReturnType<typeof makeRelief> | null>(null);
  const picked = useRef<UV | null>(null);
  const { host, unavailable } = useOrbitScene(view, ({ scene, camera, canvas }) => {
    const model = makeRelief(scene);
    live.current = model;
    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let down: PointerEvent | null = null;
    const start = (event: PointerEvent) => { down = event.isPrimary && event.button === 0 ? event : null; };
    const cancel = () => { down = null; };
    const tap = (event: PointerEvent) => {
      const origin = down;
      cancel();
      if (!origin || origin.pointerId !== event.pointerId || Math.hypot(event.clientX - origin.clientX, event.clientY - origin.clientY) > 6) return;
      const bounds = canvas.getBoundingClientRect();
      pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1, 1 - 2 * (event.clientY - bounds.top) / bounds.height);
      ray.setFromCamera(pointer, camera);
      const uv = ray.intersectObject(model.surface, false)[0]?.uv;
      if (uv) picked.current = [uv.x, 1 - uv.y];
    };
    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('pointerup', tap);
    return () => {
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('pointerup', tap);
      model.dispose();
      live.current = null;
      picked.current = null;
    };
  }, () => {
    live.current?.update(settings, ends, samples);
    if (picked.current) {
      onPick?.(picked.current);
      picked.current = null;
    }
  });
  return <div ref={host} className="geo-tool-scene">
    {unavailable && <p className="geo-tool-error" role="status">当前设备无法启动三维地形。</p>}
  </div>;
}
