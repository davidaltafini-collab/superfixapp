import { getItem, getSecureItem, removeItem, removeSecureItem, setSecureItem } from './storage';

/**
 * Profil de client salvat local (S2 Faza A) — ca să nu retasteze omul datele de fiecare dată
 * când cheamă un erou. Doar pe device (AsyncStorage); NU e cont pe server (vezi S2 Faza B în ROADMAP).
 * Conține datele de contact ale userului + (opțional) ultima locație folosită.
 */
export interface ClientProfile {
  name: string;
  phone: string;
  email: string;
  address?: string;
  lat?: number;
  lng?: number;
}

const KEY = 'superfix_client_profile';

const EMPTY: ClientProfile = { name: '', phone: '', email: '' };

export const getClientProfile = async (): Promise<ClientProfile> => {
  try {
    let raw = await getSecureItem(KEY);
    // Migrare o singură dată din vechiul AsyncStorage necriptat.
    if (!raw) {
      raw = await getItem(KEY);
      if (raw) {
        await setSecureItem(KEY, raw);
        await removeItem(KEY);
      }
    }
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    return { ...EMPTY, ...parsed };
  } catch {
    return { ...EMPTY };
  }
};

/** Salvează (merge peste ce există). Returnează profilul rezultat. */
export const saveClientProfile = async (patch: Partial<ClientProfile>): Promise<ClientProfile> => {
  const current = await getClientProfile();
  const next: ClientProfile = { ...current, ...patch };
  try {
    await setSecureItem(KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
  return next;
};

export const clearClientProfile = async (): Promise<void> => {
  await removeSecureItem(KEY);
  await removeItem(KEY);
};

/** True dacă avem minimul ca să trimitem o cerere fără să mai întrebăm (nume + telefon valid). */
export const isProfileUsable = (p: ClientProfile): boolean =>
  !!(p.name && p.name.trim().length > 1 && p.phone && p.phone.trim().length >= 10);
