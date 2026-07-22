import { authedFetch } from './dataService';
import { usesRemoteMessaging } from './messagingSession';
import { getItem, setItem } from './storage';

/**
 * Metadatele conversațiilor. Pentru CLIENT/HERO sursa de adevăr este backendul;
 * vizitatorii păstrează fluxul local folosit înainte de autentificare.
 */
export interface Conversation {
  id: string;
  name: string;
  avatar?: string;
  subtitle?: string;
  phone?: string;
  lastText?: string;
  lastAt: string;
  unread: number;
  requestId?: string;
  address?: string;
  lat?: number;
  lng?: number;
}

const KEY = 'superfix_conversations';
const MAX = 100;

const sortDesc = (a: Conversation, b: Conversation) => (a.lastAt < b.lastAt ? 1 : -1);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const optionalString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const optionalNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const normalizeConversation = (value: unknown): Conversation | null => {
  if (!isRecord(value) || typeof value.id !== 'string') return null;

  return {
    id: value.id,
    name: optionalString(value.name) ?? 'Conversație',
    avatar: optionalString(value.avatar),
    subtitle: optionalString(value.subtitle),
    phone: optionalString(value.phone),
    lastText: optionalString(value.lastText),
    lastAt: optionalString(value.lastAt) ?? new Date(0).toISOString(),
    unread:
      typeof value.unread === 'number' && Number.isFinite(value.unread)
        ? Math.max(0, Math.floor(value.unread))
        : 0,
    requestId: optionalString(value.requestId),
    address: optionalString(value.address),
    lat: optionalNumber(value.lat),
    lng: optionalNumber(value.lng),
  };
};

const listLocalConversations = async (): Promise<Conversation[]> => {
  try {
    const raw = await getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map(normalizeConversation).filter((item): item is Conversation => !!item).sort(sortDesc)
      : [];
  } catch {
    return [];
  }
};

const persistLocal = async (items: Conversation[]) => {
  try {
    await setItem(KEY, JSON.stringify([...items].sort(sortDesc).slice(0, MAX)));
  } catch {
    /* noop */
  }
};

const listRemoteConversations = async (): Promise<Conversation[]> => {
  try {
    const response = await authedFetch('/conversations');
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return [];
    return payload
      .map(normalizeConversation)
      .filter((item): item is Conversation => !!item)
      .sort(sortDesc);
  } catch {
    return [];
  }
};

export const listConversations = async (): Promise<Conversation[]> =>
  (await usesRemoteMessaging()) ? listRemoteConversations() : listLocalConversations();

export const getConversation = async (id: string): Promise<Conversation | null> => {
  const all = await listConversations();
  return all.find((conversation) => conversation.id === id) ?? null;
};

/**
 * Creează/actualizează conversația doar pentru vizitator. Într-un cont autentificat
 * conversațiile sunt create de cereri sau de primul mesaj pe server.
 */
export const upsertConversation = async (
  meta: Pick<Conversation, 'id' | 'name'> & Partial<Conversation>
): Promise<void> => {
  if (await usesRemoteMessaging()) return;

  const all = await listLocalConversations();
  const existing = all.find((conversation) => conversation.id === meta.id);
  if (existing) {
    Object.assign(existing, { ...meta, unread: existing.unread, lastText: existing.lastText });
    await persistLocal(all);
    return;
  }

  await persistLocal([
    { unread: 0, lastAt: new Date().toISOString(), ...meta } as Conversation,
    ...all,
  ]);
};

const bumpLocal = async (id: string, text: string, incoming: boolean) => {
  const all = await listLocalConversations();
  const conversation = all.find((item) => item.id === id);
  if (!conversation) return;
  conversation.lastText = text;
  conversation.lastAt = new Date().toISOString();
  if (incoming) conversation.unread += 1;
  await persistLocal(all);
};

/** Serverul actualizează automat preview-ul și necititele pentru utilizatorii autentificați. */
export const recordOutgoing = async (id: string, text: string): Promise<void> => {
  if (await usesRemoteMessaging()) return;
  await bumpLocal(id, text, false);
};

export const recordIncoming = async (id: string, text: string): Promise<void> => {
  if (await usesRemoteMessaging()) return;
  await bumpLocal(id, text, true);
};

export const markConversationRead = async (id: string): Promise<void> => {
  if (await usesRemoteMessaging()) {
    try {
      await authedFetch(`/conversations/${encodeURIComponent(id)}/read`, { method: 'POST' });
    } catch {
      /* următorul focus/polling reîncearcă */
    }
    return;
  }

  const all = await listLocalConversations();
  const conversation = all.find((item) => item.id === id);
  if (conversation && conversation.unread > 0) {
    conversation.unread = 0;
    await persistLocal(all);
  }
};

export const totalUnread = async (): Promise<number> => {
  const all = await listConversations();
  return all.reduce((total, conversation) => total + (conversation.unread || 0), 0);
};

export const removeConversation = async (id: string): Promise<void> => {
  if (await usesRemoteMessaging()) {
    try {
      await authedFetch(`/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      /* noop: API-ul public rămâne compatibil cu implementarea locală */
    }
    return;
  }

  const all = await listLocalConversations();
  await persistLocal(all.filter((conversation) => conversation.id !== id));
};
