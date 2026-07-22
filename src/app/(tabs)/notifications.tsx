import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { showActionSheet } from '../../utils/actionSheet';
import { Screen } from '../../components/ui/Screen';
import { Header } from '../../components/ui/Header';
import { Icon, IconName } from '../../components/ui/Icon';
import { IconButton } from '../../components/ui/Base';
import { PressableScale } from '../../components/ui/Press';
import { EmptyState } from '../../components/ui/EmptyState';
import { SwipeableRow } from '../../components/ui/SwipeableRow';
import { listNotifications, markAllRead, clearNotifications, removeNotification, AppNotification, NotifType } from '../../services/notifications';
import { getCachedRole } from '../../services/authState';
import { timeAgo } from '../../utils/time';
import { colors, radius } from '../../theme/tokens';

const ICON: Record<NotifType, { name: IconName; color: string; bg: string }> = {
    success: { name: 'check', color: colors.green, bg: 'rgba(31,164,99,0.12)' },
    mission: { name: 'spark', color: colors.red, bg: 'rgba(224,57,76,0.10)' },
    chat: { name: 'message', color: colors.navy, bg: 'rgba(30,51,87,0.10)' },
    info: { name: 'alert', color: colors.navy, bg: 'rgba(30,51,87,0.10)' },
    system: { name: 'settings', color: colors.inkSoft, bg: colors.surfaceAlt },
};

export default function NotificationsScreen() {
    const [items, setItems] = useState<AppNotification[]>([]);
    const [ready, setReady] = useState(false);

    useFocusEffect(
        useCallback(() => {
            let alive = true;
            (async () => {
                const list = await listNotifications();
                if (!alive) return;
                setItems(list);
                setReady(true);
                // Vizitarea tab-ului = totul citit (badge-ul din bară se golește).
                await markAllRead();
                if (alive) {
                    setItems((current) => current.map((item) => ({ ...item, read: true })));
                }
            })();
            return () => {
                alive = false;
            };
        }, [])
    );

    const removeOne = async (id: string) => {
        await removeNotification(id);
        setItems((all) => all.filter((x) => x.id !== id));
    };

    const clear = () => {
        if (items.length === 0) return;
        showActionSheet({
            title: 'Ștergi toate notificările?',
            actions: [
                {
                    label: 'Șterge tot',
                    destructive: true,
                    onPress: async () => {
                        await clearNotifications();
                        setItems([]);
                    },
                },
            ],
        });
    };

    return (
        <Screen>
            <Header
                title="Notificări"
                right={items.length > 0 ? <IconButton name="trash" onPress={clear} accessibilityLabel="Șterge tot" /> : undefined}
            />
            {!ready ? null : items.length === 0 ? (
                <EmptyState
                    title="Nicio notificare"
                    subtitle={
                        getCachedRole() === 'HERO'
                            ? 'Aici afli când primești o misiune nouă. Apasă pe notificare și te duce direct la ea.'
                            : 'Aici vei vedea cererile trimise, mesajele și noutățile din Superfix.'
                    }
                    style={{ flex: 1, justifyContent: 'center' }}
                />
            ) : (
                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false}>
                    {items.map((n) => {
                        const meta = ICON[n.type] || ICON.info;
                        const content = (
                            <View
                                className="flex-row"
                                style={{ gap: 12, backgroundColor: n.read ? colors.surface : 'rgba(224,57,76,0.04)', borderRadius: radius.lg, borderWidth: 1, borderColor: n.read ? colors.hairline : 'rgba(224,57,76,0.18)', padding: 14 }}
                            >
                                <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: meta.bg, alignItems: 'center', justifyContent: 'center' }}>
                                    <Icon name={meta.name} size={20} color={meta.color} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
                                        <Text className="font-sans-bold" style={{ fontSize: 14.5, color: colors.ink, flex: 1 }} numberOfLines={1}>{n.title}</Text>
                                        <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft }}>{timeAgo(n.createdAt)}</Text>
                                    </View>
                                    {n.body ? (
                                        <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft, marginTop: 2, lineHeight: 19 }}>{n.body}</Text>
                                    ) : null}
                                </View>
                                <View className="items-center" style={{ gap: 6, justifyContent: 'center' }}>
                                    {!n.read && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red }} />}
                                    {n.route ? <Icon name="forward" size={16} color={colors.muted} /> : null}
                                </View>
                            </View>
                        );
                        return (
                            <SwipeableRow key={n.id} onDelete={() => removeOne(n.id)} containerStyle={{ marginBottom: 10 }}>
                                {n.route ? (
                                    <PressableScale
                                        onPress={() => router.push({ pathname: n.route as never, params: n.params })}
                                        haptic={false}
                                        scaleTo={0.99}
                                        accessibilityLabel={n.title}
                                    >
                                        {content}
                                    </PressableScale>
                                ) : (
                                    content
                                )}
                            </SwipeableRow>
                        );
                    })}
                </ScrollView>
            )}
        </Screen>
    );
}
