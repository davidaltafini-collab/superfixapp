import * as Location from 'expo-location';

/**
 * Locație client (S3) — „Folosește locația mea" în cererea către erou.
 * Cere permisiunea, ia coordonatele și încearcă o adresă lizibilă (reverse geocode).
 */

export interface ClientLocation {
  lat: number;
  lng: number;
  address?: string;
}

export type LocationResult =
  | { ok: true; location: ClientLocation }
  | { ok: false; reason: 'denied' | 'unavailable' | 'error' };

/** Formatează un rezultat de geocodare într-o adresă scurtă și lizibilă (RO). */
function formatAddress(place?: Location.LocationGeocodedAddress): string | undefined {
  if (!place) return undefined;
  const line = [place.street, place.streetNumber].filter(Boolean).join(' ');
  const city = place.city || place.subregion || place.region || undefined;
  const parts = [line || place.name || undefined, city].filter(Boolean);
  const text = parts.join(', ').trim();
  return text.length ? text : undefined;
}

export async function getCurrentLocation(): Promise<LocationResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { ok: false, reason: 'denied' };

    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) return { ok: false, reason: 'unavailable' };

    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;

    let address: string | undefined;
    try {
      const geo = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      address = formatAddress(geo?.[0]);
    } catch {
      // reverse geocode poate eșua (fără rețea) — păstrăm doar coordonatele.
    }

    return { ok: true, location: { lat, lng, address } };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

export interface LocationWatcher {
  remove: () => void;
}

/**
 * Urmărește locația eroului în timp real (S11 — ETA live „ca la Bolt/Uber").
 * Emite la mișcare ≥50m sau la ≥15s (foreground), ca să NU spamăm rutarea OSRM.
 * Întoarce un obiect cu `remove()` (oprește urmărirea — apelează-l la unmount / „oprește").
 */
export async function watchLocation(
  onUpdate: (loc: { lat: number; lng: number }) => void,
  onError?: (reason: 'denied' | 'unavailable' | 'error') => void
): Promise<LocationWatcher> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      onError?.('denied');
      return { remove: () => {} };
    }
    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) {
      onError?.('unavailable');
      return { remove: () => {} };
    }
    const sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, distanceInterval: 50, timeInterval: 15000 },
      (pos) => onUpdate({ lat: pos.coords.latitude, lng: pos.coords.longitude })
    );
    return { remove: () => sub.remove() };
  } catch {
    onError?.('error');
    return { remove: () => {} };
  }
}
