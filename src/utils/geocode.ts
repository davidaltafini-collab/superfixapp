import * as Location from 'expo-location';
import { getItem, setItem } from '../services/storage';

/**
 * Geocodare adresă → coordonate (S3 fix — „locația nu apare").
 *
 * De ce există: backendul primește lat/lng/address pe cerere dar le IGNORĂ (schema neactualizată,
 * vezi BACKEND_WIRING.md). Deci misiunile ajung la erou de multe ori DOAR cu adresă text, fără
 * coordonate → harta/ETA/Waze nu se aprind. Aici transformăm adresa în coordonate PE TELEFON,
 * keyless (în stilul OSM tiles + OSRM deja folosit), cu cache local ca să nu repetăm cererile.
 *
 * Strategie: 1) geocoder nativ (expo-location, instant, fără rate-limit) → 2) fallback Nominatim
 * public (keyless, RO-biased). Rezultatul (sau eșecul negativ) e memorat în cache.
 *
 * ⚠️ Nominatim public: politică de „max 1 req/s + User-Agent identificabil". Cache-ul de mai jos
 *    ne ține sub prag (o adresă se rezolvă o singură dată). La scară → geocoder cu cheie (1 linie).
 */

export interface GeoPoint {
  lat: number;
  lng: number;
}

const CACHE_PREFIX = 'superfix_geo_';
const NEG = '__none__'; // marcăm în cache adresele care nu s-au putut rezolva (nu re-încercăm la infinit)

/** Cheie de cache stabilă dintr-o adresă (normalizată, fără diacritice/spații redundante). */
const cacheKey = (address: string) =>
  CACHE_PREFIX +
  address
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[^a-z0-9 ,.-]/g, '')
    .slice(0, 80);

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

async function nativeGeocode(address: string): Promise<GeoPoint | null> {
  try {
    const res = await Location.geocodeAsync(address);
    const first = res?.[0];
    if (first && valid(first.latitude, first.longitude)) {
      return { lat: first.latitude, lng: first.longitude };
    }
  } catch {
    /* geocoderul nativ poate lipsi (Android fără Google Play) — cădem pe Nominatim */
  }
  return null;
}

async function nominatimGeocode(address: string): Promise<GeoPoint | null> {
  try {
    const q = encodeURIComponent(address);
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=ro&q=${q}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'SuperfixApp/1.0 (suport@superfix.ro)',
        'Accept-Language': 'ro',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const first = Array.isArray(data) ? data[0] : null;
    if (!first) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    return valid(lat, lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
}

/**
 * Rezolvă o adresă la coordonate, cu cache local. Întoarce `null` dacă nu se poate (adresă vagă,
 * fără rețea și fără geocoder nativ). Rezultatele (pozitive și negative) se memorează.
 */
export async function geocodeAddress(address?: string | null): Promise<GeoPoint | null> {
  const a = (address || '').trim();
  if (a.length < 3) return null;

  const key = cacheKey(a);
  const cached = await getItem(key);
  if (cached === NEG) return null;
  if (cached) {
    try {
      const p = JSON.parse(cached);
      if (valid(p.lat, p.lng)) return p;
    } catch {
      /* cache corupt — re-rezolvăm */
    }
  }

  const point = (await nativeGeocode(a)) || (await nominatimGeocode(a));
  await setItem(key, point ? JSON.stringify(point) : NEG);
  return point;
}

/**
 * Coordonatele „de folosit" pentru o misiune: preferă cele exacte (de la client, prin GPS),
 * altfel geocodează adresa. `approx=true` marchează că punctul vine din adresă (nu GPS exact).
 */
export async function resolveJobCoords(job: {
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
}): Promise<{ coords: GeoPoint; approx: boolean } | null> {
  if (typeof job.lat === 'number' && typeof job.lng === 'number' && valid(job.lat, job.lng)) {
    return { coords: { lat: job.lat, lng: job.lng }, approx: false };
  }
  const geo = await geocodeAddress(job.address);
  return geo ? { coords: geo, approx: true } : null;
}
