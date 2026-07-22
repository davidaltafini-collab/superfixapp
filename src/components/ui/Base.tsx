import React, { ReactNode } from 'react';
import { View, Text, ActivityIndicator, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Icon, IconName } from './Icon';
import { PressableScale } from './Press';
import { ComicButton } from './Comic';
import { colors, radius, shadow } from '../../theme/tokens';

/** Card calm — suprafață albă, colțuri 18px, bordură fină + umbră subtilă (nu hard). */
export function Card({
  children,
  className = '',
  style,
  padded = false,
}: {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  return (
    <View
      className={`bg-surface border border-line ${padded ? 'p-4' : ''} ${className}`}
      style={[{ borderRadius: radius.lg }, shadow.card, style]}
    >
      {children}
    </View>
  );
}

export type ButtonVariant = 'primary' | 'filled' | 'secondary' | 'ghost' | 'destructive';

/**
 * Button — primitivul unic de buton (o singură rampă: înălțime + tipografie).
 *  • primary     = ComicButton (CTA semnătură, Anton uppercase) — unul pe ecran.
 *  • filled      = solid calm (`tone` = culoarea de fundal, text alb) — acțiuni afirmative în carduri/liste,
 *                  unde CTA-ul comic ar fi prea zgomotos sau s-ar repeta.
 *  • secondary   = outline calm (border line, font-sans-bold; `tone` = accent text/iconiță).
 *  • ghost       = doar text (font-sans-bold).
 *  • destructive = outline roșu.
 * Mărimi: `md` (h52, standard) / `sm` (h44, inline lângă input). Ambele ≥44pt (touch).
 * Sizing/lățime → `containerStyle` (pe Pressable); aspect → `style` (pe View-ul vizual).
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  tone,
  disabled = false,
  loading = false,
  haptic = true,
  color,
  iconColor,
  containerStyle,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  icon?: IconName;
  tone?: string; // accent (text/iconiță/border) pt variantele calme; implicit per variantă
  disabled?: boolean;
  loading?: boolean;
  haptic?: boolean;
  color?: string; // doar primary: clasă bg (ex: "bg-super-green")
  iconColor?: string; // doar primary: culoarea iconiței
  containerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  if (variant === 'primary') {
    return (
      <ComicButton
        label={label}
        icon={icon}
        color={color}
        iconColor={iconColor}
        disabled={disabled || loading}
        onPress={onPress}
        style={[containerStyle, style]}
      />
    );
  }

  const h = size === 'sm' ? 44 : 52;
  const isSecondary = variant === 'secondary';
  const isFilled = variant === 'filled';
  const fillBg = tone ?? colors.navy; // filled: `tone` = fundal solid
  const accent = isFilled
    ? '#fff'
    : variant === 'destructive'
      ? colors.red
      : tone ?? (variant === 'ghost' ? colors.inkSoft : colors.ink);
  const borderColor = variant === 'destructive' ? colors.red : isSecondary ? colors.line : 'transparent';

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      haptic={haptic}
      accessibilityLabel={label}
      containerStyle={containerStyle}
    >
      <View
        className="flex-row items-center justify-center"
        style={[
          {
            height: h,
            borderRadius: radius.md,
            gap: 8,
            paddingHorizontal: 18,
            backgroundColor: isFilled ? fillBg : isSecondary ? colors.surface : 'transparent',
            borderWidth: borderColor === 'transparent' ? 0 : 1,
            borderColor,
          },
          style,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={accent} />
        ) : (
          <>
            {icon ? <Icon name={icon} size={size === 'sm' ? 17 : 18} color={accent} /> : null}
            <Text className="font-sans-bold" style={{ fontSize: size === 'sm' ? 14 : 15, color: accent, letterSpacing: 0.2 }}>
              {label}
            </Text>
          </>
        )}
      </View>
    </PressableScale>
  );
}

/** Buton-iconiță circular, suprafață subtilă. */
export function IconButton({
  name,
  onPress,
  size = 22,
  color = colors.ink,
  bg = colors.surfaceAlt,
  accessibilityLabel,
}: {
  name: IconName;
  onPress?: () => void;
  size?: number;
  color?: string;
  bg?: string;
  accessibilityLabel?: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={8}
      accessibilityLabel={accessibilityLabel}
      style={{
        width: 40,
        height: 40,
        borderRadius: radius.pill,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={size} color={color} />
    </PressableScale>
  );
}

/** Chip selectabil (filtre, categorii). */
export function Chip({
  label,
  active = false,
  onPress,
  icon,
  activeBg = colors.navy,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  activeBg?: string;
}) {
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label}>
      <View
        className="flex-row items-center"
        style={{
          paddingHorizontal: 16,
          paddingVertical: 9,
          borderRadius: radius.pill,
          backgroundColor: active ? activeBg : colors.surface,
          borderWidth: 1,
          borderColor: active ? activeBg : colors.line,
          gap: 6,
        }}
      >
        {icon && <Icon name={icon} size={15} color={active ? '#fff' : colors.inkSoft} />}
        <Text
          className="font-sans-bold"
          style={{ fontSize: 13, color: active ? '#fff' : colors.inkSoft, letterSpacing: 0.2 }}
        >
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

/** Avatar pătrat-rotunjit. */
export function Avatar({
  uri,
  size = 56,
  rounded = radius.md,
}: {
  uri?: string;
  size?: number;
  rounded?: number;
}) {
  return (
    <View style={{ width: size, height: size, borderRadius: rounded, overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
      ) : null}
    </View>
  );
}

/** Stele vectoriale + (opțional) valoare numerică. */
export function Stars({
  rating,
  count,
  size = 14,
  showValue = false,
}: {
  rating: number;
  count?: number;
  size?: number;
  showValue?: boolean;
}) {
  const rounded = Math.round(rating);
  return (
    <View className="flex-row items-center" style={{ gap: 3 }}>
      {showValue && (
        <Text className="font-sans-bold" style={{ fontSize: size, color: colors.ink, marginRight: 1 }}>
          {rating.toFixed(1)}
        </Text>
      )}
      <Icon name="star" size={size} color={colors.yellow} />
      {!showValue &&
        [2, 3, 4, 5].map((i) => (
          <Icon key={i} name={i <= rounded ? 'star' : 'star-outline'} size={size} color={i <= rounded ? colors.yellow : colors.muted} />
        ))}
      {typeof count === 'number' && (
        <Text className="font-sans" style={{ fontSize: size - 1, color: colors.inkSoft, marginLeft: 2 }}>
          ({count})
        </Text>
      )}
    </View>
  );
}

/** Antet de secțiune: titlu Anton + acțiune opțională în dreapta. */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between" style={{ marginBottom: 12 }}>
      <Text className="font-heading uppercase" style={{ fontSize: 19, color: colors.ink, letterSpacing: 0.3 }}>
        {title}
      </Text>
      {actionLabel && onAction ? (
        <PressableScale onPress={onAction} haptic={false} accessibilityLabel={actionLabel}>
          <View className="flex-row items-center" style={{ gap: 2 }}>
            <Text className="font-sans-bold" style={{ fontSize: 13, color: colors.red }}>
              {actionLabel}
            </Text>
            <Icon name="forward" size={15} color={colors.red} />
          </View>
        </PressableScale>
      ) : null}
    </View>
  );
}

/** Etichetă mică (pill subtil) — ex. categorie. */
export function Tag({
  label,
  icon,
  bg = colors.surfaceAlt,
  color = colors.inkSoft,
}: {
  label: string;
  icon?: IconName;
  bg?: string;
  color?: string;
}) {
  return (
    <View
      className="flex-row items-center self-start"
      style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, gap: 5 }}
    >
      {icon && <Icon name={icon} size={13} color={color} />}
      <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color, letterSpacing: 0.4 }}>
        {label}
      </Text>
    </View>
  );
}
