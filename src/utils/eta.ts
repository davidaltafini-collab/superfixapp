/**
 * ETA & distanță rutieră — keyless (S11). Folosit pe partea de erou: „cât fac până la client".
 * Rutare via OSRM public (fără cheie). Fallback: distanță în linie dreaptă (haversine) + estimare.
 *
 * ⚠️ `router.project-osrm.org` e server demo public (rate-limit). Pentru ETA LIVE, apelează cu THROTTLE
 *    (la mișcare semnificativă / la 30–60s), NU la fiecare tick GPS. La scară mare → server OSRM propriu
 *    sau provider cu cheie (ORS/Mapbox) — se schimbă doar `OSRM_BASE`.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteETA {
  durationMin: number; // minute (rotunjit, minim 1)
  distanceKm: number; // km (o zecimală)
  approx: boolean; // true = estimare în linie dreaptă (OSRM indisponibil)
}

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';

/** Distanță în linie dreaptă (km) între două puncte — formula haversine. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Estimare rapidă fără rețea: distanță dreaptă × 1.3 (drum real), la ~30 km/h mediu urban. */
function straightLineEstimate(from: LatLng, to: LatLng): RouteETA {
  const straight = haversineKm(from, to);
  const distanceKm = Math.round(straight * 1.3 * 10) / 10;
  const durationMin = Math.max(1, Math.round((distanceKm / 30) * 60));
  return { durationMin, distanceKm, approx: true };
}

/**
 * ETA rutier de la `from` la `to`. Întoarce timpul + distanța pe drum.
 * Dacă OSRM nu răspunde, cade pe estimarea în linie dreaptă (marcată `approx: true`).
 */
export async function getRouteETA(from: LatLng, to: LatLng): Promise<RouteETA> {
  try {
    const url = `${OSRM_BASE}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
    const res = await fetch(url);
    if (!res.ok) return straightLineEstimate(from, to);
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route || typeof route.duration !== 'number' || typeof route.distance !== 'number') {
      return straightLineEstimate(from, to);
    }
    return {
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      approx: false,
    };
  } catch {
    return straightLineEstimate(from, to);
  }
}

/** Format scurt pentru afișaj: 8 → „8 min", 75 → „1h 15min". */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}
