import { getRole } from './storage';

/**
 * Store reactiv pentru ROLUL curent (CLIENT / HERO / ADMIN).
 * Rolul „de adevăr" stă în SecureStore (storage.ts). Aici ținem o copie în memorie + listeners,
 * ca UI-ul (ex: TabBar care comută pe „mod erou") să reacționeze INSTANT la login/logout,
 * fără să aștepte o schimbare de tab. Apelează `refreshRole()` ori de câte ori se schimbă rolul.
 */

let currentRole: string | null = null;
const listeners = new Set<() => void>();

export const getCachedRole = (): string | null => currentRole;

/** Recitește rolul din storage și notifică abonații dacă s-a schimbat. */
export const refreshRole = async (): Promise<string | null> => {
  const next = await getRole();
  if (next !== currentRole) {
    currentRole = next;
    listeners.forEach((l) => {
      try {
        l();
      } catch {
        /* noop */
      }
    });
  }
  return currentRole;
};

export const subscribeRole = (cb: () => void): (() => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
