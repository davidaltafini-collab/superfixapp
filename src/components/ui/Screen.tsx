import React, { ReactNode } from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/tokens';

/**
 * Screen — container de ecran cu fundalul bazei calme.
 * `bottomInset` adaugă spațiu pentru safe-area de jos (ecrane fără tab bar).
 */
export function Screen({
  children,
  style,
  bottomInset = false,
  bg = colors.bg,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  bottomInset?: boolean;
  bg?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        { flex: 1, backgroundColor: bg },
        bottomInset && { paddingBottom: insets.bottom },
        style,
      ]}
    >
      {children}
    </View>
  );
}
