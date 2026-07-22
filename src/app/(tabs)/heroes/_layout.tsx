import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { colors } from '../../../theme/tokens';

/**
 * Stack propriu al tabului „Eroi" — necesar pentru HEADER NATIV Apple:
 *  • large title (se comprimă la scroll, ca în Settings/Mail),
 *  • blur de sistem pe bara comprimată (conținutul curge pe sub ea),
 *  • search bar nativ UISearchController (setat din index.tsx, are nevoie de state).
 * Android: header opac normal (large title e concept iOS).
 */
export default function HeroesStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: true,
        headerTransparent: Platform.OS === 'ios',
        headerBlurEffect: 'systemChromeMaterial',
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        // Zona de large-title preia fundalul aplicației → titlul „stă" pe pagină, nu pe o bară.
        headerLargeStyle: { backgroundColor: colors.bg },
        headerStyle: Platform.OS === 'android' ? { backgroundColor: colors.bg } : undefined,
        headerTintColor: colors.red,
        headerTitleStyle: { color: colors.ink },
        headerLargeTitleStyle: { color: colors.ink },
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
