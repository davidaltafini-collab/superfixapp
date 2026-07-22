import { getItem, setItem } from './storage';

/**
 * Dosarul lucrării (S5 / Pasul 4.3) — notițele + media pe care eroul le strânge per misiune
 * (ce a discutat, poze, înregistrări). STOCARE LOCALĂ pe device deocamdată (ca chat/notificări).
 * La legarea backendului → atașamente legate de misiune + media în storage (R2/Cloudinary).
 * Vezi `BACKEND_WIRING.md` (secțiunea „Dosar lucrare").
 *
 * 4.3a: notițe text + poze (URI local). 4.3b: audio + video (același model, alt `kind`).
 */

export type MediaKind = 'photo' | 'audio' | 'video';

export interface DossierNote {
  id: string;
  text: string;
  createdAt: string; // ISO
}

export interface DossierMedia {
  id: string;
  kind: MediaKind;
  uri: string; // local acum; URL după upload (backend)
  createdAt: string; // ISO
  durationMs?: number; // audio/video
}

export interface MissionDossier {
  notes: DossierNote[];
  media: DossierMedia[];
}

const keyFor = (missionId: string) => `superfix_dossier_${missionId}`;
const EMPTY: MissionDossier = { notes: [], media: [] };
const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export const getDossier = async (missionId: string): Promise<MissionDossier> => {
  try {
    const raw = await getItem(keyFor(missionId));
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    return {
      notes: Array.isArray(parsed?.notes) ? parsed.notes : [],
      media: Array.isArray(parsed?.media) ? parsed.media : [],
    };
  } catch {
    return { ...EMPTY };
  }
};

const persist = async (missionId: string, d: MissionDossier) => {
  try {
    await setItem(keyFor(missionId), JSON.stringify(d));
  } catch {
    /* noop */
  }
};

export const addNote = async (missionId: string, text: string): Promise<MissionDossier> => {
  const d = await getDossier(missionId);
  d.notes.unshift({ id: uid(), text: text.trim(), createdAt: new Date().toISOString() });
  await persist(missionId, d);
  return d;
};

export const removeNote = async (missionId: string, noteId: string): Promise<MissionDossier> => {
  const d = await getDossier(missionId);
  d.notes = d.notes.filter((n) => n.id !== noteId);
  await persist(missionId, d);
  return d;
};

export const addMedia = async (
  missionId: string,
  media: { kind: MediaKind; uri: string; durationMs?: number }
): Promise<MissionDossier> => {
  const d = await getDossier(missionId);
  d.media.unshift({ id: uid(), createdAt: new Date().toISOString(), ...media });
  await persist(missionId, d);
  return d;
};

export const removeMedia = async (missionId: string, mediaId: string): Promise<MissionDossier> => {
  const d = await getDossier(missionId);
  d.media = d.media.filter((m) => m.id !== mediaId);
  await persist(missionId, d);
  return d;
};
