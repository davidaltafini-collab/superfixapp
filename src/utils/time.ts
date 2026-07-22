/**
 * Formatare de timp — SURSA UNICĂ (audit coerență 2026-07-03).
 * Înainte: `timeAgo` era copiat în 3 ecrane (mesaje/notificări/misiune) cu mici diferențe,
 * iar jurnalul avea propriul `timeLabel`. Un singur loc = același limbaj peste tot.
 */

/** Relativ scurt, pentru liste: „acum" · „5 min" · „3 h" · „ieri" · „4 zile" · „12.03.2026". */
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'acum';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'ieri';
  if (d < 7) return `${d} zile`;
  return new Date(iso).toLocaleDateString('ro-RO');
}

/** Absolut prietenos, pentru jurnal/istoric: „Azi, 14:30" · „Ieri, 09:12" · „12 mar., 18:04". */
export function timeLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const hhmm = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Azi, ${hhmm}`;
  const yst = new Date(now);
  yst.setDate(now.getDate() - 1);
  if (d.toDateString() === yst.toDateString()) return `Ieri, ${hhmm}`;
  return `${d.toLocaleDateString('ro-RO', { day: '2-digit', month: 'short' })}, ${hhmm}`;
}

/** Eticheta separatoarelor de zi din chat: „Astăzi" · „Ieri" · „12 martie". */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Astăzi';
  if (d.toDateString() === yest.toDateString()) return 'Ieri';
  return d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' });
}
