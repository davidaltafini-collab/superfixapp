import { useEffect, useState } from 'react';
import { resolveJobCoords, GeoPoint } from '../utils/geocode';

export interface ResolvedJobLocation {
  coords: GeoPoint | null;
  approx: boolean; // true = derivat din adresă (geocodare), nu GPS exact al clientului
  loading: boolean;
  hasAddress: boolean;
}

/**
 * Rezolvă locația unei misiuni pentru afișare (hartă/ETA/Waze).
 * Preferă coordonatele exacte; dacă lipsesc, geocodează adresa pe telefon (keyless, cu cache).
 * Vezi `utils/geocode.ts` pentru „de ce" (backendul nu stochează încă lat/lng pe cerere).
 */
export function useJobLocation(job: {
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
}): ResolvedJobLocation {
  const hasExact = typeof job.lat === 'number' && typeof job.lng === 'number';
  const hasAddress = !!(job.address && job.address.trim());

  const [state, setState] = useState<ResolvedJobLocation>({
    coords: hasExact ? { lat: job.lat as number, lng: job.lng as number } : null,
    approx: false,
    loading: !hasExact && hasAddress, // pornim în „loading" doar dacă avem ce geocoda
    hasAddress,
  });

  useEffect(() => {
    let alive = true;
    if (hasExact) {
      setState({ coords: { lat: job.lat as number, lng: job.lng as number }, approx: false, loading: false, hasAddress });
      return;
    }
    if (!hasAddress) {
      setState({ coords: null, approx: false, loading: false, hasAddress: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    resolveJobCoords(job).then((r) => {
      if (!alive) return;
      setState({ coords: r?.coords ?? null, approx: r?.approx ?? false, loading: false, hasAddress });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.lat, job.lng, job.address]);

  return state;
}
