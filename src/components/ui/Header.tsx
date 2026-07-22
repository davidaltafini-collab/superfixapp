import React, { ReactNode } from 'react';
import { View, Text, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { IconButton } from './Base';
import { OfflineBanner } from '../OfflineBanner';
import { colors } from '../../theme/tokens';

/**
 * Header nativ. Variante:
 *  - compact: bară slabă cu titlu centrat (+ back/right opțional)
 *  - large: titlu mare Anton aliniat la stânga (stil iOS large-title)
 * Calm: separator hairline 1px (nu bordura neagră 4px de „site").
 */
export function Header({
  title,
  subtitle,
  large = false,
  back = false,
  onBack,
  right,
  bg = colors.surface,
  border = true,
  style,
}: {
  title?: string;
  subtitle?: string;
  large?: boolean;
  back?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  bg?: string;
  border?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ backgroundColor: bg, paddingTop: insets.top }, style]}>
      {/* Bara superioară */}
      <View
        className="flex-row items-center justify-between"
        style={{ height: 52, paddingHorizontal: 12 }}
      >
        <View style={{ width: 40, alignItems: 'flex-start' }}>
          {back ? (
            <IconButton name="back" onPress={onBack ?? (() => router.back())} accessibilityLabel="Înapoi" />
          ) : null}
        </View>

        {!large && title ? (
          <Text
            className="font-heading uppercase"
            numberOfLines={1}
            style={{ fontSize: 17, color: colors.ink, letterSpacing: 0.4, flex: 1, textAlign: 'center' }}
          >
            {title}
          </Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <View style={{ width: 40, alignItems: 'flex-end' }}>{right}</View>
      </View>

      {/* Titlu mare (large-title) */}
      {large && title ? (
        <View style={{ paddingHorizontal: 20, paddingBottom: 14, paddingTop: 2 }}>
          <Text className="font-heading uppercase" style={{ fontSize: 30, color: colors.ink, letterSpacing: 0.2 }}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, marginTop: 4 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}

      {border ? <View style={{ height: 1, backgroundColor: colors.hairline }} /> : null}
      <OfflineBanner />
    </View>
  );
}
