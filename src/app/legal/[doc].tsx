import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Header } from '../../components/ui/Header';
import { EmptyState } from '../../components/ui/EmptyState';
import { LEGAL_DOCS } from '../../constants/legal';
import { colors } from '../../theme/tokens';

export default function LegalScreen() {
    const { doc } = useLocalSearchParams<{ doc: string }>();
    const data = LEGAL_DOCS[doc as string];

    if (!data) {
        return (
            <Screen>
                <Header title="Document" back onBack={() => router.back()} />
                <EmptyState title="Document inexistent" subtitle="Documentul căutat nu există sau a fost mutat." style={{ marginTop: 40 }} />
            </Screen>
        );
    }

    return (
        <Screen>
            <Header title={data.title} back onBack={() => router.back()} />
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 44 }} showsVerticalScrollIndicator={false}>
                <Text className="font-heading uppercase" style={{ fontSize: 26, color: colors.ink, lineHeight: 30 }}>
                    {data.title}
                </Text>
                <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 6, marginBottom: 18 }}>
                    Ultima actualizare: {data.lastUpdated}
                </Text>
                <View style={{ height: 1, backgroundColor: colors.hairline, marginBottom: 18 }} />

                {data.blocks.map((b, i) => {
                    if (b.type === 'h')
                        return (
                            <Text key={i} className="font-heading uppercase" style={{ fontSize: 16, color: colors.navy, marginTop: 20, marginBottom: 8, letterSpacing: 0.3 }}>
                                {b.text}
                            </Text>
                        );
                    if (b.type === 'p')
                        return (
                            <Text key={i} className="font-sans" style={{ fontSize: 14.5, color: colors.inkSoft, marginBottom: 12, lineHeight: 23 }}>
                                {b.text}
                            </Text>
                        );
                    return (
                        <View key={i} style={{ marginBottom: 12, gap: 8 }}>
                            {b.items.map((it, j) => (
                                <View key={j} className="flex-row" style={{ gap: 10 }}>
                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.red, marginTop: 8 }} />
                                    <Text className="font-sans" style={{ fontSize: 14.5, color: colors.inkSoft, flex: 1, lineHeight: 23 }}>
                                        {it}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    );
                })}
            </ScrollView>
        </Screen>
    );
}
