import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from './Icon';
import { colors, radius, shadow } from '../../theme/tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/**
 * Toast-uri — confirmări scurte care apar sus și dispar singure (în loc de Alert care întrerupe).
 * Folosește: `const toast = useToast(); toast.success('Cerere trimisă');`
 * Provider montat o singură dată la rădăcină (vezi `app/_layout.tsx`).
 */

type ToastType = 'success' | 'error' | 'info';
interface ToastData {
  id: number;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastApi {
  show: (type: ToastType, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastApi>({
  show: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
});

export const useToast = () => useContext(ToastContext);

const TONE: Record<ToastType, { icon: IconName; color: string; bg: string }> = {
  success: { icon: 'check', color: colors.green, bg: 'rgba(31,164,99,0.12)' },
  error: { icon: 'alert', color: colors.red, bg: 'rgba(224,57,76,0.12)' },
  info: { icon: 'spark', color: colors.navy, bg: 'rgba(30,51,87,0.10)' },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastData | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduced = useReducedMotion();

  const hide = useCallback(() => {
    Animated.timing(anim, { toValue: 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [anim]);

  const show = useCallback(
    (type: ToastType, title: string, message?: string) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ id: Date.now(), type, title, message });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    anim.setValue(0);
    Animated.spring(anim, { toValue: 1, useNativeDriver: true, damping: 16, stiffness: 180, mass: 0.7 }).start();
    timer.current = setTimeout(hide, 3200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [toast, anim, hide]);

  const api: ToastApi = {
    show,
    success: (t, m) => show('success', t, m),
    error: (t, m) => show('error', t, m),
    info: (t, m) => show('info', t, m),
  };

  const tone = toast ? TONE[toast.type] : TONE.info;
  // Reduced motion: păstrează fade-ul de opacitate, elimină mișcarea pe verticală.
  const translateY = reduced ? 0 : anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={{ position: 'absolute', top: insets.top + 8, left: 14, right: 14, opacity: anim, transform: [{ translateY }] }}
        >
          <Pressable onPress={hide}>
            <View
              className="flex-row items-center bg-surface"
              style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, paddingHorizontal: 14, paddingVertical: 13, gap: 12, ...shadow.raised }}
            >
              <View style={{ width: 34, height: 34, borderRadius: radius.sm, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={tone.icon} size={19} color={tone.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text className="font-sans-bold" style={{ fontSize: 14.5, color: colors.ink }} numberOfLines={1}>
                  {toast.title}
                </Text>
                {toast.message ? (
                  <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 1 }} numberOfLines={2}>
                    {toast.message}
                  </Text>
                ) : null}
              </View>
            </View>
          </Pressable>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}
