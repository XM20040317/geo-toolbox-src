import { daylightHours, mod } from '../shared/solar';

const rad = Math.PI / 180;
const epsilon = 1e-10;
export const POLE_HEIGHT = 10;
export const arcColors = { current: '#ffe48d', summer: '#ff8b70', equinox: '#61e1c4', winter: '#85baff' };

export function sunPosition(latitude: number, declination: number, time: number) {
  const phi = latitude * rad, delta = declination * rad, hourAngle = (time - 12) * 15 * rad;
  const east = -Math.cos(delta) * Math.sin(hourAngle);
  const north = Math.sin(delta) * Math.cos(phi) - Math.cos(delta) * Math.cos(hourAngle) * Math.sin(phi);
  const up = Math.sin(delta) * Math.sin(phi) + Math.cos(delta) * Math.cos(hourAngle) * Math.cos(phi);
  const horizontal = Math.hypot(east, north);
  return {
    east, north, up,
    altitude: Math.atan2(up, horizontal) / rad,
    azimuth: horizontal < epsilon ? null : mod(Math.atan2(east, north) / rad, 360),
    shadow: up > epsilon ? POLE_HEIGHT * horizontal / up : null,
  };
}

export function daylight(latitude: number, declination: number) {
  const noon = sunPosition(latitude, declination, 12).up;
  const midnight = sunPosition(latitude, declination, 0).up;
  if (Math.abs(noon) < epsilon && Math.abs(midnight) < epsilon) return { kind: 'horizon' } as const;
  if (midnight >= -epsilon) return { kind: 'polar-day', hours: 24, start: 0, end: 24 } as const;
  if (noon <= epsilon) return { kind: 'polar-night', hours: 0 } as const;
  const hours = daylightHours(latitude, declination);
  return { kind: 'regular', hours, start: 12 - hours / 2, end: 12 + hours / 2 } as const;
}

export function solarTime(time: number) {
  const minutes = Math.round(time * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
