import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    View,
    Text,
    TextInput,
    ScrollView,
    Platform,
    Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Icon } from '../../components/ui/Icon';
import { Avatar, IconButton } from '../../components/ui/Base';
import { PressableScale } from '../../components/ui/Press';
import { EmptyState } from '../../components/ui/EmptyState';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { getMessages, sendMessage, seedGreeting, ChatMessage } from '../../services/chat';
import { upsertConversation, recordOutgoing, markConversationRead } from '../../services/conversations';
import { dayLabel } from '../../utils/time';
import { notifyError, tapLight } from '../../utils/haptics';
import { colors, radius, shadow } from '../../theme/tokens';

const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

const hourLabel = (iso: string) => new Date(iso).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });

export default function ChatScreen() {
    const params = useLocalSearchParams<{ id: string; name?: string; avatar?: string; seed?: string; phone?: string; subtitle?: string }>();
    const conversationId = String(params.id || 'unknown');
    const name = params.name ? String(params.name) : 'Conversație';
    const avatar = params.avatar ? String(params.avatar) : undefined;
    const phone = params.phone ? String(params.phone) : undefined;
    const subtitle = params.subtitle ? String(params.subtitle) : undefined;

    const insets = useSafeAreaInsets();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [text, setText] = useState('');
    const [ready, setReady] = useState(false);
    const [sending, setSending] = useState(false);
    const scrollRef = useRef<ScrollView>(null);
    const latestMessageId = useRef<string | null>(null);

    // Tastatură: înălțime măsurată nativ (fix „golul alb" de sub compozitor — vezi hook).
    const kbHeight = useKeyboardHeight();
    const kbVisible = kbHeight > 0;

    // Când urcă tastatura, ținem conversația lipită de compozitor (ca în Messages/WhatsApp).
    useEffect(() => {
        if (kbVisible) requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }, [kbVisible]);

    const seedText = params.seed ? String(params.seed) : `Salut! Sunt ${name}. Cu ce te pot ajuta?`;

    // Sincronizare scurtă doar cât ecranul este vizibil. Modul local anonim folosește
    // același flux, fără trafic de rețea, iar conturile CLIENT/HERO citesc de pe server.
    useFocusEffect(
        useCallback(() => {
            let active = true;
            let loading = false;

            const load = async (initial: boolean) => {
                if (loading) return;
                loading = true;
                try {
                    const next = initial
                        ? await seedGreeting(conversationId, seedText)
                        : await getMessages(conversationId);
                    if (!active) return;

                    const latest = next[next.length - 1];
                    const receivedNewMessage =
                        !initial &&
                        !!latest &&
                        latest.id !== latestMessageId.current &&
                        latest.sender === 'THEM';

                    latestMessageId.current = latest?.id ?? null;
                    setMessages((current) => {
                        const unchanged =
                            current.length === next.length &&
                            current.every((message, index) =>
                                message.id === next[index]?.id && message.text === next[index]?.text
                            );
                        return unchanged ? current : next;
                    });
                    setReady(true);

                    if (initial) {
                        await upsertConversation({ id: conversationId, name, avatar, subtitle, phone });
                    }
                    if (initial || receivedNewMessage) {
                        await markConversationRead(conversationId);
                    }
                } catch {
                    if (active && initial) setReady(true);
                } finally {
                    loading = false;
                }
            };

            void load(true);
            const poll = setInterval(() => void load(false), 5_000);

            return () => {
                active = false;
                clearInterval(poll);
            };
        }, [avatar, conversationId, name, phone, seedText, subtitle])
    );

    const scrollToEnd = () => requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    const hasOnlyLocalGreeting =
        messages.length === 1 && messages[0]?.id.startsWith('seed_');

    // Tap pe antet → „cine e celălalt": clientul deschide PROFILUL eroului,
    // eroul deschide MISIUNEA (dosarul) clientului. Id-ul conversației codifică ambele capete.
    const openPeer = () => {
        if (conversationId.startsWith('hero:')) {
            router.push(`/hero/${conversationId.slice(5)}`);
        } else if (conversationId.startsWith('mission:')) {
            router.push({
                pathname: '/mission/[id]',
                params: { id: conversationId.slice(8), clientName: name, clientPhone: phone || '' },
            });
        }
    };
    const peerLinked = conversationId.startsWith('hero:') || conversationId.startsWith('mission:');

    const send = async () => {
        const t = text.trim();
        if (!t || sending) return;
        tapLight();
        setText('');
        setSending(true);
        try {
            const msg = await sendMessage(conversationId, t);
            latestMessageId.current = msg.id;
            setMessages((current) =>
                current.some((item) => item.id === msg.id) ? current : [...current, msg]
            );
            await recordOutgoing(conversationId, t);
            scrollToEnd();
        } catch {
            setText(t);
            notifyError();
            Alert.alert('Mesaj netrimis', 'Verifică internetul și încearcă din nou.');
        } finally {
            setSending(false);
        }
    };

    return (
        <Screen>
            {/* Header chat (avatar + nume + acțiuni) */}
            <View style={{ paddingTop: insets.top, backgroundColor: colors.surface }}>
                <View className="flex-row items-center" style={{ height: 56, paddingHorizontal: 8, gap: 6 }}>
                    <IconButton name="back" onPress={() => router.back()} accessibilityLabel="Înapoi" bg="transparent" />
                    {/* Tap pe identitate → profilul eroului (client) / misiunea clientului (erou). */}
                    <PressableScale
                        onPress={openPeer}
                        disabled={!peerLinked}
                        haptic={false}
                        scaleTo={0.98}
                        accessibilityLabel={`Deschide ${name}`}
                        containerStyle={{ flex: 1 }}
                    >
                        <View className="flex-row items-center" style={{ gap: 6 }}>
                            <Avatar uri={avatar} size={40} rounded={radius.pill} />
                            <View style={{ flex: 1 }}>
                                <Text className="font-heading" numberOfLines={1} style={{ fontSize: 17, color: colors.ink }}>{name}</Text>
                                <Text className="font-sans" numberOfLines={1} style={{ fontSize: 12, color: colors.inkSoft }}>
                                    {subtitle || (peerLinked ? (conversationId.startsWith('hero:') ? 'Vezi profilul' : 'Vezi misiunea') : '')}
                                </Text>
                            </View>
                        </View>
                    </PressableScale>
                    {phone ? (
                        <IconButton name="phone" onPress={() => Linking.openURL(`tel:${phone}`)} accessibilityLabel="Sună" color={colors.green} />
                    ) : null}
                </View>
                <View style={{ height: 1, backgroundColor: colors.hairline }} />
            </View>

            {/* Corpul chat + compozitor. paddingBottom = exact înălțimea tastaturii (măsurată nativ). */}
            <View style={{ flex: 1, paddingBottom: kbHeight }}>
                {ready && (messages.length === 0 || hasOnlyLocalGreeting) ? (
                    <ScrollView ref={scrollRef} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
                        <EmptyState
                            title="Începe conversația"
                            subtitle={`Scrie-i lui ${name} despre ce ai nevoie. Răspunde cât poate de repede.`}
                            size={104}
                        />
                    </ScrollView>
                ) : (
                    <ScrollView
                        ref={scrollRef}
                        contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
                        showsVerticalScrollIndicator={false}
                        onContentSizeChange={scrollToEnd}
                    >
                        {messages.map((m, i) => {
                            const showDay = i === 0 || !sameDay(m.createdAt, messages[i - 1].createdAt);
                            return (
                                <View key={m.id}>
                                    {showDay && (
                                        <View style={{ alignItems: 'center', marginVertical: 12 }}>
                                            <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 }}>
                                                <Text className="font-sans-bold" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.3 }}>{dayLabel(m.createdAt)}</Text>
                                            </View>
                                        </View>
                                    )}
                                    <Bubble message={m} />
                                </View>
                            );
                        })}
                    </ScrollView>
                )}

                {/* Bară input */}
                <View
                    className="flex-row items-end"
                    style={{
                        paddingHorizontal: 12,
                        paddingTop: 10,
                        paddingBottom: kbVisible ? 10 : insets.bottom > 0 ? insets.bottom : 12,
                        gap: 10,
                        backgroundColor: colors.surface,
                        borderTopWidth: 1,
                        borderTopColor: colors.hairline,
                    }}
                >
                    <View style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: Platform.OS === 'ios' ? 12 : 6, maxHeight: 120, justifyContent: 'center' }}>
                        <TextInput
                            placeholder="Scrie un mesaj..."
                            placeholderTextColor={colors.muted}
                            className="font-sans"
                            style={{ fontSize: 15, color: colors.ink, maxHeight: 100 }}
                            value={text}
                            onChangeText={setText}
                            multiline
                        />
                    </View>
                    <PressableScale onPress={send} scaleTo={0.9} haptic={false} disabled={!text.trim() || sending} accessibilityLabel="Trimite">
                        <View style={{ width: 46, height: 46, borderRadius: radius.pill, backgroundColor: text.trim() && !sending ? colors.red : colors.line, alignItems: 'center', justifyContent: 'center', ...shadow.card }}>
                            <Icon name="send" size={20} color="#fff" />
                        </View>
                    </PressableScale>
                </View>
            </View>
        </Screen>
    );
}

function Bubble({ message }: { message: ChatMessage }) {
    const mine = message.sender === 'ME';
    return (
        <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
            <View
                style={{
                    maxWidth: '82%',
                    backgroundColor: mine ? colors.red : colors.surfaceAlt,
                    borderRadius: radius.lg,
                    borderBottomRightRadius: mine ? 6 : radius.lg,
                    borderBottomLeftRadius: mine ? radius.lg : 6,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                }}
            >
                <Text className="font-sans" style={{ fontSize: 15, color: mine ? '#fff' : colors.ink, lineHeight: 21 }}>
                    {message.text}
                </Text>
            </View>
            <Text className="font-sans" style={{ fontSize: 10.5, color: colors.inkSoft, marginTop: 3, marginHorizontal: 4 }}>
                {hourLabel(message.createdAt)}
            </Text>
        </View>
    );
}
