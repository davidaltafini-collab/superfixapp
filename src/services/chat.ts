import { authedFetch } from './dataService';
import { usesRemoteMessaging } from './messagingSession';
import { getItem, removeItem, setItem } from './storage';

export type ChatSender = 'ME' | 'THEM';

export interface ChatMessage {
  id: string;
  sender: ChatSender;
  text: string;
  createdAt: string;
  kind?: 'TEXT' | 'STATUS' | 'SYSTEM' | string;
}

const keyFor = (conversationId: string) => `superfix_chat_${conversationId}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const normalizeMessage = (value: unknown): ChatMessage | null => {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.text !== 'string' ||
    (value.sender !== 'ME' && value.sender !== 'THEM')
  ) {
    return null;
  }

  return {
    id: value.id,
    sender: value.sender,
    text: value.text,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date().toISOString(),
    kind: typeof value.kind === 'string' ? value.kind : undefined,
  };
};

const getLocalMessages = async (conversationId: string): Promise<ChatMessage[]> => {
  try {
    const raw = await getItem(keyFor(conversationId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map(normalizeMessage).filter((message): message is ChatMessage => !!message)
      : [];
  } catch {
    return [];
  }
};

const persistLocal = async (conversationId: string, messages: ChatMessage[]) => {
  try {
    await setItem(keyFor(conversationId), JSON.stringify(messages));
  } catch {
    /* noop */
  }
};

const getRemoteMessages = async (conversationId: string): Promise<ChatMessage[]> => {
  const response = await authedFetch(
    `/conversations/${encodeURIComponent(conversationId)}/messages`
  );
  if (!response.ok) throw new Error(`MESSAGES_FETCH_${response.status}`);

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error('MESSAGES_INVALID_RESPONSE');
  return payload
    .map(normalizeMessage)
    .filter((message): message is ChatMessage => !!message);
};

export const getMessages = async (conversationId: string): Promise<ChatMessage[]> =>
  (await usesRemoteMessaging())
    ? getRemoteMessages(conversationId)
    : getLocalMessages(conversationId);

export const sendMessage = async (conversationId: string, text: string): Promise<ChatMessage> => {
  const normalizedText = text.trim();

  if (await usesRemoteMessaging()) {
    const clientNonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const response = await authedFetch(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: normalizedText, clientNonce }),
      }
    );
    if (!response.ok) throw new Error(`MESSAGE_SEND_${response.status}`);

    const message = normalizeMessage(await response.json());
    if (!message) throw new Error('MESSAGE_INVALID_RESPONSE');
    return message;
  }

  const message: ChatMessage = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sender: 'ME',
    text: normalizedText,
    createdAt: new Date().toISOString(),
  };
  const all = await getLocalMessages(conversationId);
  all.push(message);
  await persistLocal(conversationId, all);
  return message;
};

/**
 * Ștergerea conversației autentificate se face prin `removeConversation`.
 * Endpointul nu expune ștergerea separată a istoricului, deci aici nu dublăm cererea.
 */
export const clearMessages = async (conversationId: string): Promise<void> => {
  if (await usesRemoteMessaging()) return;
  await removeItem(keyFor(conversationId));
};

/** Mesajul demonstrativ rămâne exclusiv în modul local anonim. */
export const seedGreeting = async (
  conversationId: string,
  text: string
): Promise<ChatMessage[]> => {
  if (await usesRemoteMessaging()) return getRemoteMessages(conversationId);

  const existing = await getLocalMessages(conversationId);
  if (existing.length > 0) return existing;
  const greeting: ChatMessage = {
    id: `seed_${Date.now()}`,
    sender: 'THEM',
    text,
    createdAt: new Date().toISOString(),
  };
  await persistLocal(conversationId, [greeting]);
  return [greeting];
};
