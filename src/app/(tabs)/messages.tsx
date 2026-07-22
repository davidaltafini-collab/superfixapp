import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Linking } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Header } from '../../components/ui/Header';
import { Avatar } from '../../components/ui/Base';
import { PressableScale } from '../../components/ui/Press';
import { EmptyState } from '../../components/ui/EmptyState';
import { SwipeableRow } from '../../components/ui/SwipeableRow';
import { listConversations, removeConversation, Conversation } from '../../services/conversations';
import { getCachedRole } from '../../services/authState';
import { clearMessages } from '../../services/chat';
import { showActionSheet } from '../../utils/actionSheet';
import { timeAgo } from '../../utils/time';
import { colors, radius } from '../../theme/tokens';

export default function Messages() {
    const [items, setItems] = useState<Conversation[]>([]);
    const [ready, setReady] = useState(false);

    useFocusEffect(
        useCallback(() => {
            let alive = true;
            (async () => {
                const list = await listConversations();
                if (alive) {
                    setItems(list);
                    setReady(true);
                }
            })();
            return () => {
                alive = false;
            };
        }, [])
    );

    const open = (c: Conversation) =>
        router.push({
            pathname: '/chat/[id]',
            params: { id: c.id, name: c.name, avatar: c.avatar || '', phone: c.phone || '', subtitle: c.subtitle || '' },
        });

    // Șterge conversația (inbox + mesajele ei) — declanșat din swipe sau din long-press.
    const remove = async (c: Conversation) => {
        await removeConversation(c.id);
        await clearMessages(c.id);
        setItems((all) => all.filter((x) => x.id !== c.id));
    };

    // Acțiuni rapide la long-press (stil Apple: haptic + sheet nativ).
    const quickActions = (c: Conversation) =>
        showActionSheet({
            title: c.name,
            actions: [
                { label: 'Deschide conversația', onPress: () => open(c) },
                ...(c.phone ? [{ label: 'Sună', onPress: () => Linking.openURL(`tel:${c.phone}`) }] : []),
                { label: 'Șterge conversația', destructive: true, onPress: () => remove(c) },
            ],
        });

    return (
        <Screen>
            <Header title="Mesaje" />
            {!ready ? null : items.length === 0 ? (
                <EmptyState
                    title="Nicio conversație"
                    subtitle={
                        getCachedRole() === 'HERO'
                            ? 'Aici apar discuțiile cu clienții tăi. Deschide o misiune și scrie-i clientului direct de acolo.'
                            : 'Aici apar discuțiile cu eroii pe care îi contactezi. Trimite o cerere sau scrie-i unui erou ca să începi.'
                    }
                    style={{ flex: 1, justifyContent: 'center' }}
                />
            ) : (
                <FlatList
                    data={items}
                    keyExtractor={(c) => c.id}
                    contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
                    contentInsetAdjustmentBehavior="automatic"
                    ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item: c }) => (
                        <SwipeableRow onDelete={() => remove(c)}>
                        <PressableScale onPress={() => open(c)} onLongPress={() => quickActions(c)} haptic={false} scaleTo={0.99} accessibilityLabel={`Conversație cu ${c.name}`}>
                            <View className="flex-row items-center" style={{ gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, padding: 12 }}>
                                <Avatar uri={c.avatar} size={52} rounded={radius.pill} />
                                <View style={{ flex: 1 }}>
                                    <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
                                        <Text className="font-heading" numberOfLines={1} style={{ fontSize: 16, color: colors.ink, flex: 1 }}>{c.name}</Text>
                                        <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft }}>{timeAgo(c.lastAt)}</Text>
                                    </View>
                                    <View className="flex-row items-center" style={{ gap: 8, marginTop: 2 }}>
                                        <Text className={c.unread > 0 ? 'font-sans-bold' : 'font-sans'} numberOfLines={1} style={{ fontSize: 13.5, color: c.unread > 0 ? colors.ink : colors.inkSoft, flex: 1 }}>
                                            {c.lastText || c.subtitle || 'Conversație nouă'}
                                        </Text>
                                        {c.unread > 0 ? (
                                            <View style={{ minWidth: 20, height: 20, borderRadius: radius.pill, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                                                <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 11, color: '#fff' }}>{c.unread > 9 ? '9+' : c.unread}</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </View>
                            </View>
                        </PressableScale>
                        </SwipeableRow>
                    )}
                />
            )}
        </Screen>
    );
}
