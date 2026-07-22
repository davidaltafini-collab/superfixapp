import React from 'react';
import { View, Text, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { ComicButton } from './Comic';
import { IconName } from './Icon';
import { colors } from '../../theme/tokens';

/**
 * Empty state cu mascota brandului — folosit la liste goale / erori / ecrane „încă nimic aici".
 * Mascota = `assets/images/mascot.png` (acum o COPIE a logo-ului ca placeholder).
 * 👉 Ca să apară robotul SUPERFIX peste tot, înlocuiește DOAR fișierul `assets/images/mascot.png`
 *    cu robotul (PNG transparent ≥1024²) — nu trebuie schimbat niciun cod.
 */
const MASCOT = require('../../../assets/images/mascot.png');

export function EmptyState({
  title,
  subtitle,
  actionLabel,
  onAction,
  actionIcon,
  size = 120,
  style,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: IconName;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 36 }, style]}>
      <Image
        source={MASCOT}
        style={{ width: size, height: size, marginBottom: 18, opacity: 0.96 }}
        contentFit="contain"
        accessibilityLabel="Superfix"
      />
      <Text className="font-heading uppercase" style={{ fontSize: 19, color: colors.ink, textAlign: 'center', letterSpacing: 0.3 }}>
        {title}
      </Text>
      {subtitle ? (
        <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, textAlign: 'center', marginTop: 8, lineHeight: 21, maxWidth: 300 }}>
          {subtitle}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 20, alignSelf: 'stretch', maxWidth: 280, width: '100%' }}>
          <ComicButton label={actionLabel} icon={actionIcon} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
