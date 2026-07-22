import React, { ReactNode, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleProp,
  ViewStyle,
  GestureResponderEvent,
} from 'react-native';
import { tapLight, tapMedium } from '../../utils/haptics';
import { motion } from '../../theme/tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/**
 * PressableScale — feedback nativ la apăsare (Emil: scale ~0.97, ease-out, sub 300ms).
 * Folosește Animated core (fără worklets) ca să fie robust pe orice build.
 * `onLongPress` (opțional) = acțiuni rapide stil Apple (haptic mediu la declanșare).
 */
export function PressableScale({
  children,
  onPress,
  onLongPress,
  style,
  containerStyle,
  scaleTo = 0.97,
  haptic = true,
  disabled = false,
  hitSlop,
  accessibilityLabel,
  accessibilityRole = 'button',
}: {
  children: ReactNode;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  /** Aplicat pe View-ul animat interior (vizual). */
  style?: StyleProp<ViewStyle>;
  /** Aplicat pe Pressable-ul exterior — folosește-l pentru sizing/layout (flex, width). */
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
  disabled?: boolean;
  hitSlop?: number;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link' | 'none';
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  // Reduced motion: apăsare instant (fără scale = fără mișcare); opacity-ul de disabled rămâne.
  const target = reduced ? 1 : scaleTo;

  const to = (value: number, duration: number, easing: (v: number) => number) =>
    Animated.timing(scale, { toValue: value, duration, easing, useNativeDriver: true }).start();

  return (
    <Pressable
      disabled={disabled}
      hitSlop={hitSlop}
      style={containerStyle}
      onPressIn={() => to(target, motion.pressIn, Easing.out(Easing.quad))}
      onPressOut={() => to(1, motion.pressOut, Easing.out(Easing.cubic))}
      onPress={(e) => {
        if (haptic) tapLight();
        onPress?.(e);
      }}
      onLongPress={
        onLongPress
          ? (e) => {
              tapMedium();
              to(1, motion.pressOut, Easing.out(Easing.cubic)); // eliberează scale-ul înainte de sheet
              onLongPress(e);
            }
          : undefined
      }
      delayLongPress={onLongPress ? 350 : undefined}
      accessibilityRole={accessibilityRole === 'none' ? undefined : accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
    >
      <Animated.View style={[{ transform: [{ scale }] }, disabled && { opacity: 0.5 }, style]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
