import { getItem, setItem } from './storage';
import { addNotification } from './notifications';
import { ServiceRequest } from '../types';

/**
 * Alerte de misiune pentru EROU — populează centrul de notificări (tab-ul „Notificări" din
 * modul erou) când apar cereri noi între două vizite în portal. Fiecare notificare are
 * deep-link direct în detaliul misiunii (stil WhatsApp: tap → exact unde trebuie).
 *
 * Local-first: diff pe ID-urile văzute (AsyncStorage). Când se activează push-ul server
 * (PUSH.md), acesta va alimenta ACELAȘI centru — logica de aici rămâne fallback-ul offline.
 */

const SEEN_KEY = 'superfix_seen_mission_ids';
const MAX_SEEN = 300;

const loadSeen = async (): Promise<string[]> => {
  try {
    const raw = await getItem(SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveSeen = async (ids: string[]) => {
  try {
    await setItem(SEEN_KEY, JSON.stringify(ids.slice(0, MAX_SEEN)));
  } catch {
    /* noop */
  }
};

/** Parametrii de navigare către detaliul misiunii (aceeași formă ca în portal). */
const missionParams = (m: ServiceRequest): Record<string, string> => ({
  id: m.id,
  clientName: m.clientName,
  clientPhone: m.clientPhone || '',
  description: m.description || '',
  address: m.address || '',
  lat: typeof m.lat === 'number' ? String(m.lat) : '',
  lng: typeof m.lng === 'number' ? String(m.lng) : '',
  status: m.status,
  date: new Date(m.date).toISOString(),
});

/**
 * Compară misiunile proaspăt aduse cu cele văzute și emite notificări pentru cele noi.
 * Prima rulare (fără istoric) doar memorează — nu spamăm cu tot istoricul la primul login.
 */
export async function trackNewMissions(missions: ServiceRequest[]): Promise<void> {
  if (!missions.length) return;
  const seen = await loadSeen();
  const allIds = missions.map((m) => m.id);

  if (seen.length === 0) {
    await saveSeen(allIds);
    return;
  }

  const seenSet = new Set(seen);
  const fresh = missions.filter((m) => !seenSet.has(m.id) && m.status === 'PENDING');
  for (const m of fresh) {
    await addNotification({
      type: 'mission',
      title: `Misiune nouă de la ${m.clientName}`,
      body: m.description ? m.description.slice(0, 110) : m.address || undefined,
      route: '/mission/[id]',
      params: missionParams(m),
    });
  }
  await saveSeen([...allIds, ...seen.filter((id) => !allIds.includes(id))]);
}
