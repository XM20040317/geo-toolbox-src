import * as THREE from 'three';
import { latLonToVec3 } from '../../../engines/three/GlobeCore';
import { disposeOverlay, globeLine, globePin, placePin } from '../shared/globeOverlays';
import { currents, monsoonReturn, type Waypoint } from './currents';

export const highColor = 0xffb872;
export const lowColor = 0x64dfff;
export const windColors = [0x74f3ca, 0xffdc78, 0xbcabff];
const warmColor = 0xff805e;
const coldColor = 0x51d3ff;
const seasonalColor = 0xf3da7e;
const rad = THREE.MathUtils.degToRad;

function windStreaks() {
  const count = 2000;
  const vertices = new Float32Array(count * 6);
  const seeds = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const band = i % 6;
    const longitude = Math.random();
    const phase = Math.random();
    seeds.set([band, longitude, phase, 0, band, longitude, phase, 1], i * 8);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, shift: { value: 0 }, colors: { value: windColors.map((color) => new THREE.Color(color)) } },
    vertexShader: `
      attribute vec4 seed;
      uniform float time, shift;
      uniform vec3 colors[3];
      varying vec4 tint;
      void main() {
        int band = int(mod(seed.x, 3.0));
        float hemisphere = seed.x < 3.0 ? 1.0 : -1.0;
        float progress = fract(seed.z + time * (0.10 + seed.y * 0.05));
        float startLat = band == 0 ? 27.0 : band == 1 ? 33.0 : 83.0;
        float meridional = band == 1 ? 24.0 : -23.0;
        float trail = seed.w;
        float elapsed = progress - (1.0 - trail) * 0.075;
        float lat = radians(clamp(hemisphere * (startLat + meridional * elapsed) + shift, -89.0, 89.0));
        float lon = radians(seed.y * 360.0 + elapsed * (band == 1 ? 72.0 : -65.0));
        vec3 point = 1.019 * vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));
        // Luminous head-to-tail gradient: dim colored tail, hot head with a near-white tip.
        vec3 base = colors[band];
        vec3 col = mix(base * 0.22, base * (0.9 + 0.55 * trail), pow(trail, 1.15));
        col += vec3(0.16) * smoothstep(0.82, 1.0, trail);
        float fade = smoothstep(0.0, 0.08, progress) * smoothstep(0.0, 0.12, 1.0 - progress);
        float alpha = pow(trail, 1.45) * fade * 1.05;
        tint = vec4(col, alpha);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main() {
        gl_FragColor = tint;
        #include <colorspace_fragment>
      }`,
  });
  const streaks = new THREE.LineSegments(geometry, material);
  streaks.frustumCulled = false;
  return streaks;
}

function pressureBelt(latitude: number, color: number) {
  const points: THREE.Vector3[] = [];
  for (let lon = 0; lon < 360; lon += 3) {
    const south = latLonToVec3(Math.max(-89.9, latitude - 3), lon, 1.012);
    const north = latLonToVec3(Math.min(89.9, latitude + 3), lon, 1.012);
    const eastSouth = latLonToVec3(Math.max(-89.9, latitude - 3), lon + 3, 1.012);
    const eastNorth = latLonToVec3(Math.min(89.9, latitude + 3), lon + 3, 1.012);
    points.push(south, north, eastSouth, north, eastNorth, eastSouth);
  }
  return new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
}

function circulationCell(start: number, end: number, shift: number, color: number) {
  const center = (start + end) / 2 + shift;
  const point = (angle: number) => latLonToVec3(
    THREE.MathUtils.clamp(center - (end - start) / 2 * Math.cos(angle), -88, 88), 0, 1.15 - 0.117 * Math.sin(angle),
  );
  const points = Array.from({ length: 61 }, (_, i) => point(i * Math.PI / 30));
  const cell = new THREE.Group();
  cell.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points.slice(0, -1)),
    new THREE.LineBasicMaterial({ color })));
  for (const angle of [Math.PI / 2, 3 * Math.PI / 2]) {
    const head = point(angle);
    const back = point(angle - 0.23);
    const side = head.clone().sub(back).cross(new THREE.Vector3(0, 0, 1)).setLength(0.014);
    cell.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([
      back.clone().add(side), head, back.sub(side),
    ]), new THREE.LineBasicMaterial({ color })));
  }
  return cell;
}

function currentStream(path: readonly Waypoint[], color: number) {
  const track = new THREE.CatmullRomCurve3(path.map(([lat, lon]) => latLonToVec3(lat, lon)));
  const length = track.getLength();
  const points = track.getSpacedPoints(160).map((point) => point.setLength(1.026));
  const trace = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({
      color, opacity: 0.36, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
  const count = Math.min(220, Math.ceil(length * 62));
  const positions = new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const trails = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    trails[i * 2] = 0;
    trails[i * 2 + 1] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('trail', new THREE.BufferAttribute(trails, 1));
  const streakMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: 0.82 }, boost: { value: 0 } },
    vertexShader: `
      attribute float trail;
      uniform vec3 color;
      uniform float opacity, boost;
      varying vec4 tint;
      void main() {
        vec3 col = mix(color * 0.24, color * (0.92 + 0.55 * trail), pow(trail, 1.15));
        col += vec3(0.15) * smoothstep(0.84, 1.0, trail);
        col += col * boost * 0.35;
        float alpha = pow(trail, 1.5) * opacity * (0.86 + 0.14 * boost);
        tint = vec4(col, alpha);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main() {
        gl_FragColor = tint;
        #include <colorspace_fragment>
      }`,
  });
  const streaks = new THREE.LineSegments(geometry, streakMaterial);
  streaks.frustumCulled = false;
  const group = new THREE.Group().add(trace, streaks);
  const point = new THREE.Vector3();
  return {
    group,
    highlight(active: boolean) {
      trace.material.opacity = active ? 0.82 : 0.34;
      streakMaterial.uniforms.opacity.value = active ? 1 : 0.8;
      streakMaterial.uniforms.boost.value = active ? 1 : 0;
    },
    animate(time: number) {
      for (let i = 0; i < count; i++) {
        const t = (i / count + time * 0.15 / length) % 1;
        for (let end = 0; end < 2; end++) {
          const offset = Math.max(0, t - (end ? 0 : 0.024 / length)) * (points.length - 1);
          const index = Math.min(points.length - 2, Math.floor(offset));
          point.copy(points[index]).lerp(points[index + 1], Math.min(1, offset - index));
          positions.setXYZ(i * 2 + end, point.x, point.y, point.z);
        }
      }
      positions.needsUpdate = true;
    },
  };
}

export type Launch = { lat: number; lon: number };

// Constant f-plane at the launch latitude, mapped to the sphere using the launch tangent plane.
function parcelPoint({ lat, lon }: Launch, t: number, deflect: boolean) {
  const turn = deflect ? Math.sin(rad(lat)) * 1.55 : 0;
  const distance = 0.63;
  const east = turn ? distance * 2 * Math.sin(turn * t / 2) ** 2 / turn : 0;
  const north = turn ? distance * Math.sin(turn * t) / turn : distance * t;
  const azimuth = Math.atan2(east, north);
  const arc = Math.hypot(east, north);
  const phi = rad(lat), lambda = rad(lon);
  const nextPhi = Math.asin(Math.sin(phi) * Math.cos(arc) + Math.cos(phi) * Math.sin(arc) * Math.cos(azimuth));
  const nextLambda = lambda + Math.atan2(Math.sin(azimuth) * Math.sin(arc) * Math.cos(phi),
    Math.cos(arc) - Math.sin(phi) * Math.sin(nextPhi));
  return { lat: THREE.MathUtils.radToDeg(nextPhi), lon: THREE.MathUtils.radToDeg(nextLambda) };
}

export function createGlobeLayers(globe: THREE.Group) {
  const wind = windStreaks();
  const belts = new THREE.Group();
  const cells = new THREE.Group();
  const ocean = new THREE.Group();
  const routes = currents.map(({ path, temperature }) => currentStream(path,
    temperature === 'warm' ? warmColor : temperature === 'cold' ? coldColor : seasonalColor));
  const winterRoute = currentStream(monsoonReturn, seasonalColor);
  ocean.add(...routes.map(({ group }) => group), winterRoute.group);
  let parcel = new THREE.Group();
  const root = new THREE.Group().add(wind, belts, cells, ocean, parcel);
  globe.add(root);
  let shift = NaN;
  let launch: Launch | null = null;
  let travel = 0;
  let time = 0;
  let trajectory: ReturnType<typeof globeLine> | undefined;
  const marker = globePin(0xffca77, 0.012);
  const cameraPoint = new THREE.Vector3();

  return {
    update(dt: number, camera: THREE.Camera, tab: 'wind' | 'coriolis' | 'ocean', displacement: number,
      showCells: boolean, latestLaunch: Launch | null, winter: boolean, selectedCurrent: number) {
      wind.visible = belts.visible = tab === 'wind';
      cells.visible = wind.visible && showCells;
      parcel.visible = tab === 'coriolis';
      ocean.visible = tab === 'ocean';
      time += dt;
      if (wind.visible) {
        if (shift !== displacement) {
          shift = displacement;
          for (const layer of [belts, cells]) {
            disposeOverlay(layer);
            layer.clear();
            root.add(layer);
          }
          for (const latitude of [-82, -60, -30, 0, 30, 60, 82]) {
            belts.add(pressureBelt(THREE.MathUtils.clamp(latitude + shift, -87, 87),
              [0, 60].includes(Math.abs(latitude)) ? lowColor : highColor));
          }
          for (const hemisphere of [-1, 1]) {
            for (const [i, [start, end]] of [[29, 2], [31, 59], [87, 61]].entries()) {
              cells.add(circulationCell(hemisphere * start, hemisphere * end, shift, windColors[i]));
            }
          }
          wind.material.uniforms.shift.value = shift;
        }
        wind.material.uniforms.time.value = time;
        if (cells.visible) {
          globe.worldToLocal(camera.getWorldPosition(cameraPoint));
          cells.rotation.y = Math.atan2(-cameraPoint.z, cameraPoint.x) - rad(69);
        }
      }
      if (ocean.visible) {
        routes.forEach((route, index) => {
          route.group.visible = !winter || index !== routes.length - 1;
          if (route.group.visible) route.animate(time);
          route.highlight(index === selectedCurrent);
        });
        winterRoute.group.visible = winter;
        if (winter) winterRoute.animate(time);
        winterRoute.highlight(selectedCurrent === routes.length - 1);
      }
      if (parcel.visible && latestLaunch !== launch) {
        marker.removeFromParent();
        disposeOverlay(parcel);
        parcel = new THREE.Group();
        root.add(parcel);
        launch = latestLaunch;
        travel = 0;
        if (launch) {
          const start = launch;
          const reference = globeLine(Array.from({ length: 81 }, (_, i) => parcelPoint(start, i / 80, false)), 0xd4efff, 0.85, 1.027);
          reference.material.dispose();
          const dashed = new THREE.Line(reference.geometry,
            new THREE.LineDashedMaterial({ color: 0xd4efff, dashSize: 0.019, gapSize: 0.012, depthWrite: false }));
          dashed.computeLineDistances();
          trajectory = globeLine(Array.from({ length: 81 }, (_, i) => parcelPoint(start, i / 80, true)), 0xffa45c, 1, 1.035);
          parcel.add(dashed, trajectory, marker);
        }
      }
      if (parcel.visible && launch && trajectory) {
        travel = Math.min(1, travel + dt / 2.4);
        trajectory.geometry.setDrawRange(0, 1 + Math.floor(80 * travel));
        placePin(marker, parcelPoint(launch, travel, true));
        marker.position.setLength(1.044);
      }
    },
    dispose() {
      disposeOverlay(root);
      // The marker may not have been attached on the initial wind tab.
      if (!marker.parent) disposeOverlay(marker);
    },
  };
}
