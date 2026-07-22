import React from 'react';
import { View, Text } from 'react-native';
import { useNetworkState } from 'expo-network';
import { Icon } from './ui/Icon';

// Bandă subțire afișată sub header când dispozitivul nu are internet.
// Câmpurile pot fi `undefined` la prima randare, deci tratăm offline doar la `false` explicit.
export function OfflineBanner() {
    const net = useNetworkState();
    const offline = net.isConnected === false || net.isInternetReachable === false;
    if (!offline) return null;
    return (
        <View className="bg-super-red flex-row items-center justify-center py-2 px-4" style={{ gap: 6 }}>
            <Icon name="offline" size={14} color="#fff" />
            <Text className="text-white font-bold text-center text-xs uppercase tracking-wide">
                Fără conexiune la internet
            </Text>
        </View>
    );
}
