import { Linking, Platform } from 'react-native';

/**
 * Deschidere apps de navigație (S3) — folosit pe partea de erou: „Deschide în Waze" către client.
 * Waze cu fallback web; Maps platform-specific. Toate sunt best-effort (nu aruncă).
 */

/** Deschide navigația în Waze către (lat,lng). Fallback la waze.com dacă appul nu e instalat. */
export async function openWaze(lat: number, lng: number): Promise<boolean> {
  const appUrl = `waze://?ll=${lat},${lng}&navigate=yes`;
  const webUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
  try {
    const supported = await Linking.canOpenURL(appUrl);
    await Linking.openURL(supported ? appUrl : webUrl);
    return true;
  } catch {
    try {
      await Linking.openURL(webUrl);
      return true;
    } catch {
      return false;
    }
  }
}

/** Waze după adresă text (când nu avem coordonate). */
export async function openWazeQuery(address: string): Promise<boolean> {
  const q = encodeURIComponent(address);
  const appUrl = `waze://?q=${q}&navigate=yes`;
  const webUrl = `https://waze.com/ul?q=${q}&navigate=yes`;
  try {
    const supported = await Linking.canOpenURL(appUrl);
    await Linking.openURL(supported ? appUrl : webUrl);
    return true;
  } catch {
    try {
      await Linking.openURL(webUrl);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Punct unic: navighează către o misiune. Preferă coordonatele (Waze direct),
 * altfel caută adresa în Waze. Returnează false dacă nu există nicio țintă.
 */
export async function navigateToJob(loc: { lat?: number; lng?: number; address?: string }): Promise<boolean> {
  if (typeof loc.lat === 'number' && typeof loc.lng === 'number') return openWaze(loc.lat, loc.lng);
  if (loc.address && loc.address.trim()) return openWazeQuery(loc.address.trim());
  return false;
}

/** Deschide harta nativă (Apple Maps / Google Maps) cu navigație către (lat,lng). */
export async function openMaps(lat: number, lng: number, label?: string): Promise<boolean> {
  const enc = label ? encodeURIComponent(label) : '';
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${lat},${lng}${enc ? `&q=${enc}` : ''}`
      : `geo:${lat},${lng}?q=${lat},${lng}${enc ? `(${enc})` : ''}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    try {
      await Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
      return true;
    } catch {
      return false;
    }
  }
}
