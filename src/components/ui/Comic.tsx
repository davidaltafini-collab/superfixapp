import React, { ReactNode } from 'react';
import {
    View,
    Text,
    Pressable,
    StyleSheet,
    StyleProp,
    ViewStyle,
    TextStyle,
} from 'react-native';
import Svg, { Defs, Pattern, Circle, Rect } from 'react-native-svg';
import { tapLight } from '../../utils/haptics';
import { Icon, IconName } from './Icon';

/**
 * ComicShadow — reproduce umbra dură offset (box-shadow: Npx Npx 0 #000)
 * printr-un strat negru poziționat absolut în spatele conținutului.
 */
export function ComicShadow({
    children,
    offset = 4,
    color = '#000',
    style,
}: {
    children: ReactNode;
    offset?: number;
    color?: string;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <View style={[{ position: 'relative' }, style]}>
            <View
                style={{
                    position: 'absolute',
                    left: offset,
                    top: offset,
                    right: -offset,
                    bottom: -offset,
                    backgroundColor: color,
                }}
            />
            <View style={{ position: 'relative' }}>{children}</View>
        </View>
    );
}

/** Card alb cu chenar negru și umbră comic. */
export function ComicCard({
    children,
    className = '',
    offset = 6,
    style,
}: {
    children: ReactNode;
    className?: string;
    offset?: number;
    style?: StyleProp<ViewStyle>;
}) {
    return (
        <ComicShadow offset={offset} style={style}>
            <View className={`border-4 border-black bg-white ${className}`}>{children}</View>
        </ComicShadow>
    );
}

type ComicButtonProps = {
    label: string;
    onPress?: () => void;
    color?: string; // bg color class, ex: "bg-super-red"
    textColor?: string; // text color class, ex: "text-white"
    icon?: IconName; // iconiță vectorială opțională (stânga)
    iconColor?: string;
    className?: string;
    textClassName?: string;
    offset?: number;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
};

/**
 * ComicButton — CTA-ul semnătură. Efectul de „afundare peste umbră" la apăsare
 * e identitatea comic (feedback tactil instant). Folosește-l pentru acțiunea
 * PRINCIPALĂ a unui ecran; pentru restul, butoane calme.
 */
export function ComicButton({
    label,
    onPress,
    color = 'bg-super-red',
    textColor = 'text-white',
    icon,
    iconColor = '#fff',
    className = '',
    textClassName = '',
    offset = 4,
    disabled = false,
    style,
}: ComicButtonProps) {
    const handlePress = () => {
        tapLight();
        onPress?.();
    };
    return (
        <Pressable onPress={handlePress} disabled={disabled} style={style} accessibilityRole="button" accessibilityLabel={label}>
            {({ pressed }) => (
                <ComicShadow offset={pressed ? 0 : offset}>
                    <View
                        className={`border-4 border-black ${color} px-6 py-3 flex-row items-center justify-center ${className}`}
                        style={{
                            opacity: disabled ? 0.5 : 1,
                            transform: pressed ? [{ translateX: offset }, { translateY: offset }] : [],
                        }}
                    >
                        {icon ? (
                            <View style={{ marginRight: 8 }}>
                                <Icon name={icon} size={20} color={iconColor} />
                            </View>
                        ) : null}
                        <Text
                            className={`font-heading text-lg uppercase tracking-wider ${textColor} ${textClassName}`}
                        >
                            {label}
                        </Text>
                    </View>
                </ComicShadow>
            )}
        </Pressable>
    );
}

/** Badge mic rotit (ex: categorie). */
export function ComicBadge({
    label,
    color = 'bg-comic-yellow',
    textColor = 'text-black',
    rotate = -3,
    className = '',
}: {
    label: string;
    color?: string;
    textColor?: string;
    rotate?: number;
    className?: string;
}) {
    return (
        <View
            className={`border-2 border-black ${color} px-3 py-1 ${className}`}
            style={{ transform: [{ rotate: `${rotate}deg` }] }}
        >
            <Text className={`font-heading text-xs uppercase ${textColor}`}>{label}</Text>
        </View>
    );
}

/** Logo-ul SUPERFIX (cutie roșie înclinată). */
export function SuperfixBadge({
    size = 'normal',
    rotate = -3,
    style,
}: {
    size?: 'small' | 'normal' | 'large';
    rotate?: number;
    style?: StyleProp<TextStyle>;
}) {
    const sizes = {
        small: { px: 8, py: 2, font: 16, border: 2 },
        normal: { px: 12, py: 4, font: 24, border: 3 },
        large: { px: 20, py: 8, font: 40, border: 4 },
    } as const;
    const s = sizes[size];
    return (
        <View
            className="bg-super-red border-black self-start"
            style={{
                paddingHorizontal: s.px,
                paddingVertical: s.py,
                borderWidth: s.border,
                transform: [{ rotate: `${rotate}deg` }],
            }}
        >
            <Text
                className="font-heading text-white italic"
                style={[{ fontSize: s.font, letterSpacing: 1 }, style]}
            >
                SUPERFIX
            </Text>
        </View>
    );
}

/** Fundal cu pattern de puncte (bg-dots din web). Simplu: culoare deschisă. */
export function DotsBackground({ children, className = '' }: { children: ReactNode; className?: string }) {
    return <View className={`flex-1 bg-[#f8fafc] ${className}`}>{children}</View>;
}

/**
 * Halftone — textură de puncte stil benzi desenate, foarte discretă (atmosferă pe brand, nu slop).
 * Overlay absolut: pune-l ca PRIM copil într-un bloc colorat (navy/comic) ca să stea peste fundal,
 * sub conținut. Un singur fill de pattern SVG → ieftin pe GPU (nu mii de View-uri). pointerEvents off.
 */
export function Halftone({
    color = '#FFFFFF',
    opacity = 0.06,
    gap = 16,
    dotRadius = 1.6,
    style,
}: {
    color?: string;
    opacity?: number;
    gap?: number;
    dotRadius?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const id = React.useId();
    return (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }, style]}>
            <Svg width="100%" height="100%">
                <Defs>
                    <Pattern id={id} x="0" y="0" width={gap} height={gap} patternUnits="userSpaceOnUse">
                        <Circle cx={gap / 2} cy={gap / 2} r={dotRadius} fill={color} />
                    </Pattern>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
            </Svg>
        </View>
    );
}
