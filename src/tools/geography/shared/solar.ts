const radians = Math.PI / 180;
export const EARTH_TILT = 23.44;
export const MILLIS_PER_DAY = 86_400_000;
export const mod = (value: number, period: number) => ((value % period) + period) % period;

// US Naval Observatory's approximate solar coordinates, referenced to J2000.
export function solarLongitude(utc: number) {
  const days = (utc - Date.UTC(2000, 0, 1, 12)) / MILLIS_PER_DAY;
  const anomaly = (357.529 + 0.98560028 * days) * radians;
  return mod(280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.020 * Math.sin(2 * anomaly), 360);
}

export function solarDeclination(longitude: number, tilt = EARTH_TILT) {
  return Math.asin(Math.sin(longitude * radians) * Math.sin(tilt * radians)) / radians;
}

export function daylightHours(lat: number, declination: number) {
  const limit = -Math.tan(lat * radians) * Math.tan(declination * radians);
  return 24 * Math.acos(Math.max(-1, Math.min(1, limit))) / Math.PI;
}
