export interface LatLng {
  lat: number;
  lng: number;
}

export const DEFAULT_ORIGIN: LatLng = { lat: 55.6831, lng: 12.5716 }; // Israels Plads

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const walkMinutes = (meters: number): number => Math.max(1, Math.round(meters / 80));

/** Point `northMeters` / `eastMeters` away from an origin (small-distance approximation). */
export function offsetFrom(origin: LatLng, northMeters: number, eastMeters: number): LatLng {
  const dLat = northMeters / R;
  const dLng = eastMeters / (R * Math.cos(rad(origin.lat)));
  return { lat: origin.lat + (dLat * 180) / Math.PI, lng: origin.lng + (dLng * 180) / Math.PI };
}
