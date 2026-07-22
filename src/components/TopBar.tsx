import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { OfflineBanner } from './OfflineBanner';

export function TopBar({ showBack = false, title }: { showBack?: boolean; title?: string }) {
    const insets = useSafeAreaInsets();
    return (
        <View className="bg-white" style={{ paddingTop: insets.top }}>
            <View className="flex-row items-center justify-between px-4 py-3 border-b-4 border-black">
                {showBack ? (
                    <Pressable onPress={() => router.back()} hitSlop={10} className="pr-2">
                        <Text className="font-heading text-2xl text-black">‹</Text>
                    </Pressable>
                ) : (
                    <View style={{ width: 20 }} />
                )}

                <Pressable onPress={() => router.replace('/')}>
                    <View
                        className="bg-super-red border-4 border-black px-3 py-1"
                        style={{ transform: [{ skewX: '-12deg' }] }}
                    >
                        <Text
                            className="font-heading text-white"
                            style={{ fontSize: 24, transform: [{ skewX: '12deg' }] }}
                        >
                            SUPERFIX
                        </Text>
                    </View>
                </Pressable>

                {title ? (
                    <Text className="font-heading text-sm text-super-blue" numberOfLines={1} style={{ width: 60, textAlign: 'right' }}>
                        {title}
                    </Text>
                ) : (
                    <View style={{ width: 20 }} />
                )}
            </View>
            <OfflineBanner />
        </View>
    );
}
