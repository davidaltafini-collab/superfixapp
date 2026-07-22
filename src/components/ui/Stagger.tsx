import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import { motion } from '../../theme/tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

/**
 * Intrare în cascadă pentru itemii de listă (Emil: 30-80ms între iteme, opacity + translateY mic).
 * Se animă O SINGURĂ dată, la mount. La reduced-motion apare instant (fără mișcare).
 *
 * Pentru liste VIRTUALIZATE (FlatList) gardează cu `enabled` printr-o fereastră scurtă
 * (`useStaggerWindow`) ca itemii care intră la SCROLL să NU mai facă „fade-in" — doar primul ecran.
 * Pentru liste mici nevirtualizate (`.map`) poți lăsa `enabled` mereu true (re-stagger la schimbarea datelor).
 */
export function StaggerItem({
  index,
  enabled = true,
  step = 45,
  maxDelay = 360,
  style,
  children,
}: {
  index: number;
  enabled?: boolean;
  step?: number;
  maxDelay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const animate = enabled && !reduced;
  const v = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) {
      v.setValue(1);
      return;
    }
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 320,
      delay: Math.min(index * step, maxDelay),
      easing: motion.easeOut,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
    // animă o singură dată, la mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={[
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Fereastră de stagger: se deschide când `ready` devine true (= datele s-au afișat, indiferent
 * de timing-ul rețelei) și se închide după `ms`. O singură dată — pull-to-refresh nu o redeschide.
 */
export function useStaggerWindow(ready: boolean, ms = 700): boolean {
  const [on, setOn] = useState(false);
  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [ready, ms]);
  return on;
}
