import React from 'react';
import { Platform } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { colors } from '../../theme/tokens';

/**
 * Sistem de iconițe — vocabular propriu, un singur stil.
 * iOS: SF Symbols NATIVE (expo-symbols) — glifele Apple, cu redare/optică de sistem.
 * Android/web (sau simbol lipsă): Ionicons (chrome) + MaterialCommunityIcons (meserii).
 * Niciun emoji ca iconiță.
 */

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];
type MdiName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const IO = 'io' as const;
const MD = 'md' as const;
// [familie, glif vector] sau [familie, glif vector, SF Symbol (iOS)]
type Entry = readonly [typeof IO, IoniconName] | readonly [typeof MD, MdiName] | readonly [typeof IO | typeof MD, IoniconName | MdiName, string];

const REGISTRY = {
  // Navigație / chrome
  search: [IO, 'search', 'magnifyingglass'],
  close: [IO, 'close', 'xmark'],
  back: [IO, 'chevron-back', 'chevron.left'],
  forward: [IO, 'chevron-forward', 'chevron.right'],
  'arrow-right': [IO, 'arrow-forward', 'arrow.right'],
  filter: [IO, 'options-outline', 'slider.horizontal.3'],
  map: [IO, 'map-outline', 'map'],
  location: [IO, 'location-sharp', 'mappin.and.ellipse'],
  navigate: [IO, 'navigate', 'location.fill'],
  car: [IO, 'car-sport', 'car.fill'],
  time: [IO, 'time-outline', 'clock'],
  images: [IO, 'images', 'photo.on.rectangle'],
  expand: [IO, 'expand', 'arrow.up.left.and.arrow.down.right'],
  trash: [IO, 'trash-outline', 'trash'],
  doc: [IO, 'document-text-outline', 'doc.text'],
  privacy: [IO, 'hand-left-outline', 'hand.raised.fill'],
  settings: [IO, 'settings-outline', 'gearshape'],
  logout: [IO, 'log-out-outline', 'rectangle.portrait.and.arrow.right'],
  add: [IO, 'add', 'plus'],
  refresh: [IO, 'refresh', 'arrow.clockwise'],
  eye: [IO, 'eye-outline', 'eye'],
  'eye-off': [IO, 'eye-off-outline', 'eye.slash'],

  // Stare / feedback
  star: [IO, 'star', 'star.fill'],
  'star-outline': [IO, 'star-outline', 'star'],
  shield: [IO, 'shield-checkmark', 'checkmark.shield.fill'],
  trophy: [IO, 'trophy', 'trophy.fill'],
  check: [IO, 'checkmark-circle', 'checkmark.circle.fill'],
  alert: [IO, 'alert-circle', 'exclamationmark.circle.fill'],
  offline: [IO, 'cloud-offline', 'wifi.slash'],
  spark: [IO, 'flash', 'bolt.fill'],

  // Acțiuni
  phone: [IO, 'call', 'phone.fill'],
  message: [IO, 'chatbubble-ellipses', 'message.fill'],
  camera: [IO, 'camera', 'camera.fill'],
  send: [IO, 'paper-plane', 'paperplane.fill'],

  // Taburi (outline + filled)
  'tab-home': [IO, 'home-outline', 'house'],
  'tab-home-on': [IO, 'home', 'house.fill'],
  'tab-heroes': [IO, 'people-outline', 'person.2'],
  'tab-heroes-on': [IO, 'people', 'person.2.fill'],
  'tab-messages': [IO, 'chatbubble-outline', 'message'],
  'tab-messages-on': [IO, 'chatbubble', 'message.fill'],
  'tab-notifications': [IO, 'notifications-outline', 'bell'],
  'tab-notifications-on': [IO, 'notifications', 'bell.fill'],
  'tab-portal': [IO, 'construct-outline', 'wrench.and.screwdriver'],
  'tab-portal-on': [IO, 'construct', 'wrench.and.screwdriver.fill'],
  'tab-admin': [IO, 'lock-closed-outline', 'lock'],
  'tab-admin-on': [IO, 'lock-closed', 'lock.fill'],
  'tab-account': [IO, 'person-outline', 'person'],
  'tab-account-on': [IO, 'person', 'person.fill'],

  // Categorii de meserii
  'cat-electrician': [IO, 'flash', 'bolt.fill'],
  'cat-instalator': [MD, 'pipe-wrench', 'wrench.adjustable.fill'],
  'cat-mecanic': [MD, 'wrench', 'wrench.and.screwdriver.fill'],
  'cat-curatenie': [MD, 'broom', 'sparkles'],
  'cat-zugrav': [MD, 'format-paint', 'paintbrush.fill'],
  'cat-tamplar': [MD, 'hammer', 'hammer.fill'],
  'cat-lacatus': [MD, 'key-variant', 'key.fill'],
  'cat-altele': [IO, 'construct', 'wrench.and.screwdriver.fill'],
} as const satisfies Record<string, Entry>;

export type IconName = keyof typeof REGISTRY;

export function Icon({
  name,
  size = 22,
  color = colors.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const entry = REGISTRY[name] as Entry;
  const [family, glyph] = entry;
  const sf = entry.length > 2 ? (entry[2] as string) : undefined;

  // iOS: SF Symbol nativ (redare de sistem, aliniere optică Apple).
  if (Platform.OS === 'ios' && sf) {
    return (
      <SymbolView
        name={sf as SymbolViewProps['name']}
        size={size}
        tintColor={color}
        weight="semibold"
        resizeMode="scaleAspectFit"
      />
    );
  }

  if (family === MD) {
    return <MaterialCommunityIcons name={glyph as MdiName} size={size} color={color} />;
  }
  return <Ionicons name={glyph as IoniconName} size={size} color={color} />;
}

// Mapare nume categorie (din backend/enum) → iconiță. Robustă la diacritice/spații.
const CATEGORY_MAP: Record<string, IconName> = {
  electrician: 'cat-electrician',
  instalator: 'cat-instalator',
  mecanic: 'cat-mecanic',
  curatenie: 'cat-curatenie',
  zugrav: 'cat-zugrav',
  tamplar: 'cat-tamplar',
  lacatus: 'cat-lacatus',
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // scoate diacriticele
    .trim();

export function categoryIcon(category: string | undefined | null): IconName {
  if (!category) return 'cat-altele';
  return CATEGORY_MAP[normalize(category)] ?? 'cat-altele';
}
