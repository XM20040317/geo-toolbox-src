import { useRef } from 'react';
import * as THREE from 'three';
import { useOrbitScene } from '../../../engines/three/useOrbitScene';
import { disposeSceneGraphics, sceneLabel, surfaceLine } from '../../../engines/three/sceneGraphics';
import { habitableZone, orbitRadius, planets, type PlanetId } from './planetData';
import { planetTexture, solarGlow } from './planetTextures';

const view = { label: '太阳与八大行星轨道及小行星带 3D', position: [1, 18.7, 27.8], target: [0, 0, 0.45], alpha: true } as const;
const tau = Math.PI * 2;
const initialPhases = [1.86, 4.07, 0.78, 2.7, 5.4, 3.15, 1.13, 4.45];
const fromAxis = new THREE.Vector3(0, 1, 0);

function circle(radius: number, color: string, opacity: number, y = 0) {
  return surfaceLine(Array.from({ length: 161 }, (_, i) => {
    const angle = i / 160 * tau;
    return new THREE.Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle));
  }), color, opacity);
}

function rings(inner: number, outer: number, color: string, opacity: number) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 128), new THREE.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: THREE.DoubleSide,
  }));
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

function pointField(asteroids: boolean) {
  const points: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  let seed = asteroids ? 127 : 339;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const count = asteroids ? 1250 : 1100;
  for (let i = 0; i < count; i++) {
    const angle = random() * tau;
    if (asteroids) {
      const radius = orbitRadius(2.12 + random() * 1.15);
      points.push(radius * Math.cos(angle), (random() - 0.5) * 0.37, radius * Math.sin(angle));
      color.setRGB(0.42 + random() * 0.38, 0.27 + random() * 0.29, 0.2 + random() * 0.22);
    } else {
      const height = random() * 2 - 1;
      const radius = 68 + 20 * random();
      const horizontal = Math.sqrt(1 - height * height) * radius;
      points.push(horizontal * Math.cos(angle), height * radius, horizontal * Math.sin(angle));
      const shade = 0.34 + random() ** 3 * 0.64;
      color.setRGB(shade * 0.87, shade * 0.92, shade);
    }
    colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    vertexColors: true, size: asteroids ? 0.045 : 1.5, sizeAttenuation: asteroids,
    transparent: true, opacity: asteroids ? 0.89 : 0.65, depthWrite: false,
  }));
}

function drawPlanet(planet: (typeof planets)[number], sphere: THREE.SphereGeometry) {
  const carrier = new THREE.Group();
  const axis = new THREE.Group();
  const globe = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({
    map: planetTexture(planet.id), roughness: 0.92,
  }));
  globe.scale.setScalar(planet.size);
  if (planet.id === 'saturn' || planet.id === 'jupiter') globe.scale.y *= 0.92;
  axis.rotation.z = THREE.MathUtils.degToRad(planet.tilt);
  axis.add(globe);
  if (planet.id === 'saturn') {
    const bands = [
      [1.23, 1.53, '#c5ab85', 0.50], [1.54, 1.83, '#f4ddab', 0.86],
      [1.86, 2.02, '#c9a583', 0.74], [2.10, 2.33, '#f8e5bd', 0.66], [2.34, 2.39, '#d3c7b9', 0.45],
    ] as const;
    for (const [from, to, color, opacity] of bands) axis.add(rings(from * planet.size, to * planet.size, color, opacity));
  }
  if (planet.id === 'uranus') axis.add(rings(planet.size * 1.55, planet.size * 1.62, '#a4c8ce', 0.52));
  const axisMark = new THREE.Group();
  const axisLength = planet.size * 1.85;
  axisMark.add(surfaceLine([new THREE.Vector3(0, -axisLength, 0), new THREE.Vector3(0, axisLength, 0)], '#ffdb8b'));
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 12), new THREE.MeshBasicMaterial({ color: '#ffdb8b' }));
  arrow.position.y = axisLength;
  axisMark.add(arrow);
  if (planet.tilt > 90) {
    const spinRadius = planet.size * 1.35;
    const spinPoints = Array.from({ length: 42 }, (_, i) => {
      const angle = i / 41 * 1.5 * Math.PI;
      return new THREE.Vector3(spinRadius * Math.cos(angle), planet.size * 0.3, -spinRadius * Math.sin(angle));
    });
    const spinTip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 12), new THREE.MeshBasicMaterial({ color: '#ffdb8b' }));
    spinTip.position.copy(spinPoints.at(-1)!);
    spinTip.quaternion.setFromUnitVectors(fromAxis, spinTip.position.clone().sub(spinPoints.at(-2)!).normalize());
    axisMark.add(surfaceLine(spinPoints, '#ffdb8b'), spinTip);
  }
  axis.add(axisMark);
  const label = sceneLabel(planet.name, planet.color, 0.9);
  label.position.y = planet.size + 0.37;
  carrier.add(axis, label);
  return { carrier, globe, label, axisMark };
}

type Focus = PlanetId | null;

export function OrreryScene({ playing, speed, zoneVisible, focus }: {
  playing: boolean; speed: number; zoneVisible: boolean; focus: Focus;
}) {
  const model = useRef<{
    frame: (playing: boolean, speed: number, zoneVisible: boolean, focus: Focus) => void;
  } | null>(null);
  const simulatedDays = useRef(0);
  const { host, unavailable } = useOrbitScene(view, ({ scene, camera, controls }) => {
    const root = new THREE.Group();
    const sphere = new THREE.SphereGeometry(1, 48, 32);
    const sun = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ map: planetTexture('sun') }));
    sun.scale.setScalar(0.91);
    const corona = solarGlow();
    corona.scale.setScalar(4.2);
    const sunLabel = sceneLabel('太阳', '#ffe4a5', 0.95);
    sunLabel.position.y = 1.44;
    const light = new THREE.PointLight('#fff1de', 2.65, 0, 0);
    root.add(sun, corona, sunLabel, light, new THREE.HemisphereLight('#c4dcff', '#a2a0b4', 1.18), pointField(false));
    const belt = pointField(true);
    root.add(belt);

    const inner = orbitRadius(habitableZone[0]), outer = orbitRadius(habitableZone[1]);
    const zone = new THREE.Group();
    const band = rings(inner, outer, '#32e6a8', 0.24);
    band.position.y = -0.075;
    zone.add(band, circle(inner, '#59edc0', 0.74, -0.06), circle(outer, '#59edc0', 0.74, -0.06));
    const zoneLabel = sceneLabel('宜居带', '#99ffdb', 0.9);
    zoneLabel.position.set(0.3, 0.07, -((inner + outer) / 2));
    zone.add(zoneLabel);
    root.add(zone);

    const models = planets.map((planet) => {
      const body = drawPlanet(planet, sphere);
      const orbit = circle(orbitRadius(planet.au), planet.id === 'earth' ? '#83e4ff' : '#718ca4', planet.id === 'earth' ? 0.97 : 0.5);
      root.add(body.carrier, orbit);
      return { ...body, orbit };
    });
    scene.add(root);

    let previousTime = performance.now();
    let days = simulatedDays.current;
    let lastFocus: Focus = null;
    let flying = false;
    let spin = 0;
    const previousTarget = new THREE.Vector3();
    const origin = new THREE.Vector3(...view.target);
    const offset = new THREE.Vector3();
    const destination = new THREE.Vector3();
    const movement = new THREE.Vector3();
    controls.minDistance = 1.4;

    model.current = { frame(play, rate, showZone, selected) {
      const now = performance.now();
      const delta = Math.min(0.05, (now - previousTime) / 1000);
      previousTime = now;
      if (play) {
        days += delta * 27 * rate;
        spin += delta * Math.sqrt(rate);
      }
      zone.visible = showZone;
      sun.rotation.y = spin * 0.33;
      corona.scale.setScalar(4.4 + 0.13 * Math.sin(spin * 1.6));
      belt.rotation.y = days / 1300;
      sunLabel.visible = selected === null;

      const selectedIndex = planets.findIndex(({ id }) => id === selected);
      models.forEach(({ carrier, globe, label, axisMark, orbit }, index) => {
        const planet = planets[index];
        const angle = initialPhases[index] + (days % planet.period) / planet.period * tau;
        const radius = orbitRadius(planet.au);
        carrier.position.set(radius * Math.cos(angle), 0, -radius * Math.sin(angle));
        globe.rotateOnAxis(fromAxis, play ? delta * Math.sqrt(rate) * (0.12 + 0.82 / Math.sqrt(planet.rotation)) : 0);
        label.visible = selectedIndex < 0 || selectedIndex === index;
        axisMark.visible = selectedIndex === index;
        orbit.material.opacity = selectedIndex === index ? 1 : selectedIndex >= 0 ? 0.23 : planet.id === 'earth' ? 0.97 : 0.5;
      });

      const target = selectedIndex < 0 ? origin : models[selectedIndex].carrier.position;
      if (lastFocus !== selected) {
        lastFocus = selected;
        flying = true;
        if (selectedIndex < 0) offset.set(...view.position).sub(origin);
        else {
          const zoom = Math.max(1.35, planets[selectedIndex].size * 3.6);
          offset.set(zoom * 0.85, zoom * 0.61, zoom);
        }
      }
      if (flying) {
        const approach = 1 - Math.exp(-delta * 5.2);
        destination.copy(target).add(offset);
        controls.target.lerp(target, approach);
        camera.position.lerp(destination, approach);
        if (camera.position.distanceTo(destination) < 0.055) flying = false;
      } else if (selectedIndex >= 0) {
        movement.subVectors(target, previousTarget);
        controls.target.add(movement);
        camera.position.add(movement);
      }
      previousTarget.copy(target);
    } };
    return () => {
      simulatedDays.current = days;
      model.current = null;
      disposeSceneGraphics(root);
    };
  }, () => model.current?.frame(playing, speed, zoneVisible, focus));

  return <div ref={host} className="geo-lab-view">
    {unavailable && <p className="geo-tool-error">当前设备无法显示 3D，可使用行星列表查看观测数据。</p>}
  </div>;
}
