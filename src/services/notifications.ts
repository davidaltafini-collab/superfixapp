import { authedFetch } from './dataService';
import { getRemoteMessagingRole, usesRemoteMessaging } from './messagingSession';
import { getItem, setItem } from './storage';

export type NotifType = 'success' | 'info' | 'mission' | 'chat' | 'system';

export interface AppNotification {
  id: string;
  type: NotifType;
  title: string;
  body?: string;
  createdAt: string;
  read: boolean;
  route?: string;
  params?: Record<string, string>;
}

const KEY = 'superfix_notifications';
const MAX = 60;
const REMOTE_DISMISSED_PREFIX = 'superfix_remote_notifications_dismissed';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const normalizeType = (value: unknown): NotifType => {
  const type = typeof value === 'string' ? value.toUpperCase() : '';
  if (type === 'MESSAGE' || type === 'CHAT') return 'chat';
  if (type === 'MISSION_NEW' || type === 'MISSION') return 'mission';
  if (type === 'MISSION_STATUS' || type === 'SUCCESS') return 'success';
  if (type === 'SYSTEM') return 'system';
  return 'info';
};

const routeFromUrl = (
  value: unknown
): Pick<AppNotification, 'route' | 'params'> => {
  if (typeof value !== 'string' || !value) return {};

  if (value.startsWith('/chat/')) {
    return {
      route: '/chat/[id]',
      params: { id: decodeURIComponent(value.slice('/chat/'.length)) },
    };
  }
  if (value.startsWith('/mission/')) {
    return {
      route: '/mission/[id]',
      params: { id: decodeURIComponent(value.slice('/mission/'.length)) },
    };
  }
  return { route: value };
};

const normalizeNotification = (value: unknown): AppNotification | null => {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string') {
    return null;
  }

  const target =
    typeof value.route === 'string'
      ? {
          route: value.route,
          params: isRecord(value.params)
            ? Object.fromEntries(
                Object.entries(value.params)
                  .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
              )
            : undefined,
        }
      : routeFromUrl(value.url);

  return {
    id: value.id,
    type: normalizeType(value.type),
    title: value.title,
    body: typeof value.body === 'string' && value.body ? value.body : undefined,
    createdAt:
      typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    read: typeof value.read === 'boolean' ? value.read : !!value.readAt,
    ...target,
  };
};

const listLocalNotifications = async (): Promise<AppNotification[]> => {
  try {
    const raw = await getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .map(normalizeNotification)
          .filter((item): item is AppNotification => !!item)
      : [];
  } catch {
    return [];
  }
};

const persistLocal = async (items: AppNotification[]) => {
  try {
    await setItem(KEY, JSON.stringify(items.slice(0, MAX)));
  } catch {
    /* noop */
  }
};

const dismissedKey = async (): Promise<string | null> => {
  const role = await getRemoteMessagingRole();
  return role ? `${REMOTE_DISMISSED_PREFIX}_${role}` : null;
};

const getDismissedRemoteIds = async (): Promise<Set<string>> => {
  const key = await dismissedKey();
  if (!key) return new Set();
  try {
    const raw = await getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(
      Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
    );
  } catch {
    return new Set();
  }
};

const dismissRemoteIds = async (ids: string[]): Promise<void> => {
  if (ids.length === 0) return;
  const key = await dismissedKey();
  if (!key) return;
  const existing = await getDismissedRemoteIds();
  ids.forEach((id) => existing.add(id));
  await setItem(key, JSON.stringify([...existing].slice(-500)));
};

const listRemoteNotifications = async (): Promise<AppNotification[]> => {
  try {
    const response = await authedFetch('/notifications');
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) return [];
    const dismissed = await getDismissedRemoteIds();
    return payload
      .map(normalizeNotification)
      .filter(
        (item): item is AppNotification => !!item && !dismissed.has(item.id)
      );
  } catch {
    return [];
  }
};

export const listNotifications = async (): Promise<AppNotification[]> =>
  (await usesRemoteMessaging()) ? listRemoteNotifications() : listLocalNotifications();

export const addNotification = async (notification: {
  type: NotifType;
  title: string;
  body?: string;
  route?: string;
  params?: Record<string, string>;
}): Promise<void> => {
  // Evenimentele conturilor autentificate sunt create pe server, evitând dublurile
  // produse de polling/push. API-ul backend nu permite clientului să injecteze notificări.
  if (await usesRemoteMessaging()) return;

  const item: AppNotification = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    route: notification.route,
    params: notification.params,
    createdAt: new Date().toISOString(),
    read: false,
  };
  const all = await listLocalNotifications();
  await persistLocal([item, ...all]);
};

export const unreadCount = async (): Promise<number> => {
  const all = await listNotifications();
  return all.reduce((total, notification) => (notification.read ? total : total + 1), 0);
};

const markRemoteRead = async (id: string): Promise<void> => {
  try {
    await authedFetch(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
  } catch {
    /* următorul refresh poate reîncerca */
  }
};

export const markAllRead = async (): Promise<void> => {
  if (await usesRemoteMessaging()) {
    const all = await listRemoteNotifications();
    await Promise.all(all.filter((item) => !item.read).map((item) => markRemoteRead(item.id)));
    return;
  }

  const all = await listLocalNotifications();
  if (all.some((item) => !item.read)) {
    await persistLocal(all.map((item) => ({ ...item, read: true })));
  }
};

export const clearNotifications = async (): Promise<void> => {
  if (await usesRemoteMessaging()) {
    const all = await listRemoteNotifications();
    await Promise.all(all.filter((item) => !item.read).map((item) => markRemoteRead(item.id)));
    await dismissRemoteIds(all.map((item) => item.id));
    return;
  }

  await persistLocal([]);
};

/** Șterge local; pe backend marchează citit și ascunde notificarea pe acest device. */
export const removeNotification = async (id: string): Promise<void> => {
  if (await usesRemoteMessaging()) {
    await markRemoteRead(id);
    await dismissRemoteIds([id]);
    return;
  }

  const all = await listLocalNotifications();
  await persistLocal(all.filter((item) => item.id !== id));
};
