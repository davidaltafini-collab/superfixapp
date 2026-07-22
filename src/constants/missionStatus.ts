import { colors } from '../theme/tokens';

/**
 * Vocabularul de STATUS al misiunilor — SURSA UNICĂ (audit coerență 2026-07-03).
 * Înainte era duplicat în portal (STATUS_META) și în detaliul misiunii (STATUS) și s-a
 * desincronizat o dată deja. Eticheta, culorile badge-ului și tenta cardului trăiesc AICI.
 *
 * Limbaj de culoare (scanabil dintr-o privire, cerut de user):
 *   galben = apel nou (te așteaptă) · roșu = în lucru (activ acum) · navy = acceptată
 *   verde = finalizată · gri = anulată/refuzată
 */
export interface MissionStatusMeta {
  label: string;
  bg: string; // fundal badge
  fg: string; // text badge
  cardBg: string; // tenta cardului în listă
  cardBorder: string;
}

export const MISSION_STATUS: Record<string, MissionStatusMeta> = {
  PENDING: { label: 'Apel nou', bg: 'rgba(245,197,24,0.18)', fg: colors.amber, cardBg: '#FFFDF2', cardBorder: 'rgba(181,138,0,0.35)' },
  ACCEPTED: { label: 'Acceptată', bg: 'rgba(30,51,87,0.10)', fg: colors.navy, cardBg: '#F8FAFD', cardBorder: 'rgba(30,51,87,0.22)' },
  IN_PROGRESS: { label: 'În lucru', bg: 'rgba(224,57,76,0.10)', fg: colors.red, cardBg: '#FFF9F9', cardBorder: 'rgba(224,57,76,0.28)' },
  COMPLETED: { label: 'Finalizată', bg: 'rgba(31,164,99,0.12)', fg: colors.green, cardBg: '#F7FBF9', cardBorder: 'rgba(31,164,99,0.25)' },
  CANCELLED: { label: 'Anulată', bg: colors.surfaceAlt, fg: colors.muted, cardBg: colors.surface, cardBorder: colors.line },
  REJECTED: { label: 'Refuzată', bg: colors.surfaceAlt, fg: colors.muted, cardBg: colors.surface, cardBorder: colors.line },
};

export const missionStatusMeta = (status?: string | null): MissionStatusMeta =>
  MISSION_STATUS[status ?? ''] ?? MISSION_STATUS.PENDING;
