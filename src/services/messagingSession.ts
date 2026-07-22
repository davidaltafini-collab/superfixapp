import { getRole, getToken } from './storage';

export type MessagingRole = 'CLIENT' | 'HERO';

/**
 * Mesajele și notificările sunt date de cont doar pentru sesiunile utilizatorilor
 * finali. Vizitatorii (și rolurile fără acces la aceste endpointuri) continuă să
 * folosească registrul local existent.
 */
export const getRemoteMessagingRole = async (): Promise<MessagingRole | null> => {
  const [token, storedRole] = await Promise.all([getToken(), getRole()]);
  const role = storedRole?.toUpperCase();

  if (!token || (role !== 'CLIENT' && role !== 'HERO')) return null;
  return role;
};

export const usesRemoteMessaging = async (): Promise<boolean> =>
  (await getRemoteMessagingRole()) !== null;
