import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, AccessibilityInfo, StyleProp, ViewStyle, DimensionValue } from 'react-native';
import { Card } from './Base';
import { colors, radius } from '../../theme/tokens';

/**
 * Skeleton loaders — „fantome" în forma conținutului la încărcare (senzație nativă/rapidă).
 * Puls subtil pe opacitate (Animated core, fără worklets). Respectă „reduced motion": dacă
 * userul a cerut mai puțină mișcare, skeleton-ul rămâne static (a11y).
 */

const BONE = '#E6EAF1';

/** Pulsație partajată pe un grup de oase. Returnează stilul animat de aplicat pe wrapper. */
function usePulse() {
  const value = useRef(new Animated.Value(0.6)).current;
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (mounted) setReduced(r);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduced) {
      value.setValue(0.85);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(value, { toValue: 0.55, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, value]);

  return { opacity: value };
}

export function SkeletonBox({
  width,
  height,
  rounded = radius.sm,
  style,
}: {
  width?: DimensionValue;
  height?: DimensionValue;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[{ width, height, borderRadius: rounded, backgroundColor: BONE }, style]} />;
}

/** Skeleton pentru `HeroCard` (imagine + titlu + descriere + statistici). */
export function HeroCardSkeleton() {
  const pulse = usePulse();
  return (
    <Card style={{ overflow: 'hidden' }}>
      <Animated.View style={pulse}>
        <View style={{ height: 168, backgroundColor: BONE }} />
        <View style={{ padding: 16 }}>
          <View className="flex-row items-center justify-between">
            <SkeletonBox width="55%" height={20} />
            <SkeletonBox width={64} height={18} />
          </View>
          <SkeletonBox width="92%" height={12} style={{ marginTop: 12 }} />
          <SkeletonBox width="70%" height={12} style={{ marginTop: 7 }} />
          <View style={{ height: 1, backgroundColor: colors.hairline, marginVertical: 14 }} />
          <View className="flex-row" style={{ gap: 14 }}>
            <SkeletonBox width={84} height={14} />
            <SkeletonBox width={84} height={14} />
          </View>
        </View>
      </Animated.View>
    </Card>
  );
}

/** Skeleton pentru cardul orizontal din rail-ul de pe Home (lățime 168). */
export function RailCardSkeleton() {
  const pulse = usePulse();
  return (
    <Card style={{ width: 168, overflow: 'hidden' }}>
      <Animated.View style={pulse}>
        <View style={{ height: 112, backgroundColor: BONE }} />
        <View style={{ padding: 12 }}>
          <SkeletonBox width="80%" height={16} />
          <SkeletonBox width="55%" height={12} style={{ marginTop: 10 }} />
          <SkeletonBox width="45%" height={14} style={{ marginTop: 12 }} />
        </View>
      </Animated.View>
    </Card>
  );
}

/** Skeleton pentru un card de misiune din Portal (badge + nume + descriere + acțiuni). */
export function MissionCardSkeleton() {
  const pulse = usePulse();
  return (
    <Card padded>
      <Animated.View style={pulse}>
        <View className="flex-row items-center justify-between">
          <SkeletonBox width={120} height={22} rounded={radius.pill} />
          <SkeletonBox width={60} height={12} />
        </View>
        <SkeletonBox width="55%" height={20} style={{ marginTop: 14 }} />
        <SkeletonBox width="100%" height={52} rounded={radius.md} style={{ marginTop: 12 }} />
        <View className="flex-row" style={{ gap: 8, marginTop: 14 }}>
          <SkeletonBox width="31%" height={52} rounded={radius.md} />
          <SkeletonBox width="31%" height={52} rounded={radius.md} />
          <SkeletonBox width="31%" height={52} rounded={radius.md} />
        </View>
      </Animated.View>
    </Card>
  );
}

/** Listă verticală de skeleton-uri HeroCard (pentru ecranul Eroi). */
export function HeroListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={{ gap: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <HeroCardSkeleton key={i} />
      ))}
    </View>
  );
}
