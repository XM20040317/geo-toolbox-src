import * as THREE from 'three';
import { latLonToVec3 } from '../../../engines/three/GlobeCore';

export interface Coordinates { lat: number; lon: number }

export function globeLine(points: readonly Coordinates[], color: number, opacity = 0.9, radius = 1.009) {
  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points.map(({ lat, lon }) => latLonToVec3(lat, lon, radius))),
    new THREE.LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: false }),
  );
}

export function meridian(lon: number, color: number, opacity?: number, radius?: number) {
  return globeLine(Array.from({ length: 91 }, (_, i) => ({ lat: -90 + 2 * i, lon })), color, opacity, radius);
}

export function latitudeCircle(lat: number, color: number, radius = 1.014) {
  return globeLine(Array.from({ length: 121 }, (_, i) => ({ lat, lon: -180 + 3 * i })), color, 0.95, radius);
}

export function globePin(color: number, radius = 0.021) {
  const pin = new THREE.Group();
  pin.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), new THREE.MeshBasicMaterial({ color })));
  const halo = new THREE.Mesh(new THREE.RingGeometry(radius * 1.4, radius * 2.25, 28),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.62, depthWrite: false }));
  pin.add(halo);
  return pin;
}

const pinAxis = new THREE.Vector3(0, 0, 1);

export function placePin(pin: THREE.Group, point: Coordinates | null) {
  pin.visible = point !== null;
  if (!point) return;
  pin.position.copy(latLonToVec3(point.lat, point.lon, 1.019));
  pin.quaternion.setFromUnitVectors(pinAxis, pin.position.clone().normalize());
}

export function disposeOverlay(group: THREE.Group) {
  group.removeFromParent();
  group.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose();
      const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    }
  });
}

export function greatCircleKm(a: Coordinates, b: Coordinates) {
  const rad = THREE.MathUtils.degToRad;
  const haversine = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, haversine))));
}
