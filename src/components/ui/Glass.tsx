import React, { ReactNode } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, Text } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Icon, IconName } from './Icon';
import { PressableScale } from './Press';
import { colors, radius, shadow } from '../../theme/tokens';

/**
 * Liquid Glass NATIV (iOS 26+) — materialul Apple real, nu imitația cu blur.
 * Gardă defensivă: în Expo Go / build-uri fără modulul nativ, `isLiquidGlassAvailable`
 * poate lipsi → cădem pe `false` și folosim fallback-ul (GlassSurface de mai jos).
 */
export const LIQUID_GLASS: boolean = (() => {
  try {
    return isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

/**
 * Liquid glass pentru React Native — accent premium, NU peste tot.
 * Pe web glass-ul se face cu `backdrop-filter`; pe RN nu există, așa că folosim
 * `expo-blur` (BlurView) + overlay translucid + un highlight fin pe muchia de sus.
 * Distorsiunea SVG (feDisplacementMap din componentele web) nu se portează — blur curat.
 *
 * REGULĂ: glass-ul „prinde" doar peste imagini sau suprafețe colorate (hero navy, poze).
 * Pe fundal plat alb arată ca un panou translucid → folosește Card normal acolo.
 */

export type GlassTint = 'light' | 'dark' | 'navy';

function resolveTint(tint: GlassTint, noBlur = false) {
  // overlay = vălul de culoare peste blur; border = highlight pe muchie; sheen = sclipirea de sus.
  // noBlur (tile in-scroll): vălul e mai dens ca să compenseze lipsa frost-ului real.
  if (tint === 'dark')
    return { blur: 'dark' as const, overlay: noBlur ? 'rgba(11,15,22,0.55)' : 'rgba(11,15,22,0.42)', border: 'rgba(255,255,255,0.16)', sheen: 'rgba(255,255,255,0.14)' };
  if (tint === 'navy')
    return { blur: 'dark' as const, overlay: noBlur ? 'rgba(30,51,87,0.60)' : 'rgba(30,51,87,0.46)', border: 'rgba(255,255,255,0.20)', sheen: 'rgba(255,255,255,0.16)' };
  return { blur: 'light' as const, overlay: noBlur ? 'rgba(255,255,255,0.44)' : 'rgba(255,255,255,0.30)', border: 'rgba(255,255,255,0.55)', sheen: 'rgba(255,255,255,0.45)' };
}

/** Suprafață de bază din care derivă cardul/butonul/sheet-ul. */
export function GlassSurface({
  children,
  intensity = 24,
  tint = 'light',
  rounded = radius.lg,
  style,
  contentStyle,
  withShadow = true,
  noBlur = false,
}: {
  children?: ReactNode;
  intensity?: number;
  tint?: GlassTint;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  withShadow?: boolean;
  /** Sare peste BlurView (perf): pt tile-uri care DERULEAZĂ — blur-ul s-ar recalcula la fiecare frame. */
  noBlur?: boolean;
}) {
  const t = resolveTint(tint, noBlur);
  return (
    // Wrapper exterior: ține umbra (umbrele nu funcționează cu overflow:hidden).
    <View style={[{ borderRadius: rounded }, withShadow && shadow.card, style]}>
      {/* Wrapper interior: decupează blur-ul + muchia highlight. */}
      <View style={{ borderRadius: rounded, overflow: 'hidden', borderWidth: 1, borderColor: t.border }}>
        {!noBlur && (
          <BlurView
            intensity={intensity}
            tint={t.blur}
            experimentalBlurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
        )}
        {/* Văl de culoare — dă lizibilitate textului peste imagini agitate + fallback când blur-ul lipsește. */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} />
        {/* Sclipire fină pe muchia de sus (liquid glass „lens"). */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1.5, backgroundColor: t.sheen }} />
        <View style={contentStyle}>{children}</View>
      </View>
    </View>
  );
}

/**
 * LiquidTile — tile de statistică/conținut pe suprafețe colorate (HUD-ul navy din portal).
 * iOS 26+: GlassView nativ (Liquid Glass real, cu refracție + adaptare la conținut).
 * Altfel: GlassSurface (blur simulat) — aceeași geometrie, nimic nu se mută.
 */
export function LiquidTile({
  children,
  rounded = radius.md,
  tint = 'light',
  style,
  contentStyle,
  scrim,
}: {
  children: ReactNode;
  rounded?: number;
  tint?: GlassTint;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Văl de culoare DOAR peste glass-ul NATIV: „regular" se adaptează la fundal și peste poze
      deschise iese aproape alb → text alb ilizibil. Fallback-ul are deja overlay propriu. */
  scrim?: string;
}) {
  if (LIQUID_GLASS) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme={tint === 'light' ? 'light' : 'dark'} // navy/dark → glass adaptat întunecat (conținut alb)
        style={[{ borderRadius: rounded, overflow: 'hidden' }, style]}
      >
        {scrim ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: scrim }]} /> : null}
        <View style={contentStyle}>{children}</View>
      </GlassView>
    );
  }
  return (
    <GlassSurface tint={tint} intensity={16} rounded={rounded} withShadow={false} noBlur style={style} contentStyle={contentStyle}>
      {children}
    </GlassSurface>
  );
}

/** Card glass — accent peste imagini / secțiuni colorate. */
export function GlassCard({
  children,
  tint = 'light',
  intensity = 24,
  rounded = radius.lg,
  padded = false,
  style,
}: {
  children: ReactNode;
  tint?: GlassTint;
  intensity?: number;
  rounded?: number;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <GlassSurface tint={tint} intensity={intensity} rounded={rounded} style={style} contentStyle={padded ? { padding: 16 } : undefined}>
      {children}
    </GlassSurface>
  );
}

/** Buton glass (pill) — pentru bare flotante / acțiuni peste imagini. */
export function GlassButton({
  label,
  icon,
  onPress,
  tint = 'light',
  intensity = 30,
  textColor,
  iconColor,
  height = 52,
  disabled = false,
  containerStyle,
  accessibilityLabel,
}: {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  tint?: GlassTint;
  intensity?: number;
  textColor?: string;
  iconColor?: string;
  height?: number;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const onDark = tint !== 'light';
  const fg = textColor ?? (onDark ? '#FFFFFF' : colors.ink);
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      containerStyle={containerStyle}
    >
      <GlassSurface tint={tint} intensity={intensity} rounded={radius.pill} withShadow={false}>
        <View style={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 }}>
          {icon && <Icon name={icon} size={19} color={iconColor ?? fg} />}
          <Text className="font-heading uppercase" style={{ fontSize: 15, color: fg, letterSpacing: 0.3 }}>
            {label}
          </Text>
        </View>
      </GlassSurface>
    </PressableScale>
  );
}

/** Pastilă glass mică (badge plutitor peste poze — ex. rating/categorie pe imagine). */
export function GlassPill({
  label,
  icon,
  tint = 'light',
  color,
}: {
  label: string;
  icon?: IconName;
  tint?: GlassTint;
  color?: string;
}) {
  const fg = color ?? (tint === 'light' ? colors.ink : '#FFFFFF');
  return (
    <GlassSurface tint={tint} intensity={28} rounded={radius.pill} withShadow={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5 }}>
        {icon && <Icon name={icon} size={13} color={fg} />}
        <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: fg, letterSpacing: 0.4 }}>
          {label}
        </Text>
      </View>
    </GlassSurface>
  );
}

/** Sheet/bară glass — colțuri rotunjite doar sus (bară de acțiuni flotantă, bottom-sheet). */
export function GlassSheet({
  children,
  tint = 'light',
  intensity = 34,
  rounded = radius.xl,
  topOnly = true,
  style,
  contentStyle,
}: {
  children: ReactNode;
  tint?: GlassTint;
  intensity?: number;
  rounded?: number;
  topOnly?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const t = resolveTint(tint);
  const corners = topOnly
    ? { borderTopLeftRadius: rounded, borderTopRightRadius: rounded }
    : { borderRadius: rounded };
  return (
    <View style={[corners, style]}>
      <View style={[corners, { overflow: 'hidden', borderTopWidth: 1, borderColor: t.border }]}>
        <BlurView intensity={intensity} tint={t.blur} experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} />
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1.5, backgroundColor: t.sheen }} />
        <View style={contentStyle}>{children}</View>
      </View>
    </View>
  );
}
