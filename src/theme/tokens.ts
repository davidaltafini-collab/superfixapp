// === Superfix — Design Tokens ===
// Sursă unică de adevăr pentru culori/spațiu/umbre folosite în StyleSheet/inline.
// Paleta de brand (comic) rămâne, dar baza devine calmă: neutrale reci + accente rare.
// Pentru className (NativeWind) aceleași culori sunt expuse în tailwind.config.js.
// Semantica de culoare + rolurile de tip sunt documentate în BRAND.md (source-of-truth).

import { Easing } from 'react-native';

export const colors = {
  // Suprafețe — baza calmă
  bg: '#F4F6FA', // off-white rece (NU cream/beige)
  surface: '#FFFFFF',
  surfaceAlt: '#EEF1F7', // input/secțiuni subtile
  overlay: 'rgba(11,15,22,0.55)', // scrim modal/sheet

  // Text — contrast verificat pe alb
  ink: '#11161F', // titlu / text principal (off-black)
  inkSoft: '#525C6B', // text secundar (≈4.9:1 pe alb)
  muted: '#8A93A2', // iconițe/decor (NU text esențial)
  hairline: '#E8EBF1', // separatoare fine
  line: '#D9DEE7', // borduri calme de card

  // Brand (accente — folosite rar, cu intenție)
  red: '#E0394C', // super-red
  redDark: '#B82A3B',
  navy: '#1E3357', // super-blue
  navyDeep: '#15243F',
  yellow: '#F5C518', // comic-yellow (semnătură)
  green: '#1FA463', // succes / „sună"
  black: '#0B0F16', // negru comic (umbra hard)

  // Stare — ambere semantice (mutate din literali inline în tokens; vezi BRAND.md Color Lock)
  warn: '#C9750B', // atenție/eroare blândă — „Plată eșuată" (PAST_DUE); text pe tint portocaliu
  amber: '#B58A00', // în așteptare — „Apel de urgență" (PENDING); galben-citibil ca text
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 16, // carduri (coborât 18→16: convergență minimalist-ui ≤12 + impeccable ≤16)
  xl: 24,
  pill: 999,
} as const;

// Umbre calme (tentate spre navy, nu negru pur) — pentru carduri/suprafețe ridicate.
// Umbra HARD comic NU e aici: rămâne semnătura din componenta ComicShadow.
export const shadow = {
  card: {
    shadowColor: '#1E3357',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#1E3357',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;

// Durate/curbe pentru microinteracțiuni (Emil: ease-out, sub 300ms).
export const motion = {
  pressIn: 110,
  pressOut: 160,
  enter: 240,
  // Curbe Bezier „cu punch" — built-in-urile RN sunt prea slabe pt feedback intenționat.
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  easeInOut: Easing.bezier(0.77, 0, 0.175, 1),
} as const;

// Scală de SPACING — grilă 4dp. Cheia × 4 = px (5 și 7 omise intenționat, off-grid).
// Tier de secțiune: 4=16 (între carduri) · 6=24 (între blocuri) · 8=32 (rame ecran).
export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
} as const;

// Scală de FONT-SIZE — țintă unică pt snap-ul mărimilor fracționare/sub-12 împrăștiate.
export const type = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 24,
  xxl: 32,
} as const;

// Scală de ICON-SIZE — evită mix-ul aleator 13..20 inline.
export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
} as const;
