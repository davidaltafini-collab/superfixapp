import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    Pressable,
    Linking,
    Alert,
    ActivityIndicator,
    StyleSheet,
    LayoutAnimation,
} from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Icon, categoryIcon } from '../../components/ui/Icon';
import { PressableScale } from '../../components/ui/Press';
import { Card, Tag, Stars, IconButton, Button } from '../../components/ui/Base';
import { ComicButton } from '../../components/ui/Comic';
import { FieldLabel, Input } from '../../components/ui/Form';
import { LiquidTile, GlassSheet } from '../../components/ui/Glass';
import { RomaniaMap } from '../../components/RomaniaMap';
import { getHeroBySlug, getHeroById, addReview } from '../../services/dataService';
import { getItem, getRole, setItem } from '../../services/storage';
import { Hero } from '../../types';
import { getCountyName } from '../../constants/zones';
import { notifySuccess, notifyError } from '../../utils/haptics';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { colors, radius, shadow } from '../../theme/tokens';
import { optimizeImage } from '../../utils/imageUrl';

const DEFAULT_AVATAR = 'https://super-fix.ro/revizie.png';
// Câte județe arătăm compact în „Arie de acoperire"; restul stau sub „+N altele".
const AREAS_PREVIEW = 6;

function HeroVideo({ uri }: { uri: string }) {
    const player = useVideoPlayer(uri, (p) => {
        p.muted = true;
    });
    // Videourile de prezentare sunt filmate cu telefonul (vertical) → container PORTRET 9:16,
    // centrat, ca un reel. Înainte: cutie orizontală 200px cu benzi negre pe lateral (arăta rupt).
    return (
        <View style={{ alignItems: 'center' }}>
            <VideoView
                player={player}
                style={{ width: '70%', aspectRatio: 9 / 16, borderRadius: radius.md, backgroundColor: '#000' }}
                contentFit="cover"
                nativeControls
            />
        </View>
    );
}

function StatPill({ icon, value, label, color }: { icon: 'shield' | 'trophy' | 'star'; value: string; label: string; color: string }) {
    // Liquid Glass NATIV pe iOS 26 (refractă poza blurată din spate); fallback glass simulat.
    // Lizibilitate (feedback user „alb pe alb"): văl navy translucid peste glass-ul nativ (care se
    // adapta la poze deschise) + umbre FINE pe text — nuanțe, nu pastile negre opace.
    return (
        <LiquidTile
            tint="navy"
            scrim="rgba(21,36,63,0.35)"
            rounded={radius.md}
            style={{ flex: 1 }}
            contentStyle={{ paddingVertical: 12, alignItems: 'center', gap: 3 }}
        >
            <Icon name={icon} size={18} color={color} />
            <Text
                className="font-heading text-white"
                style={{ fontSize: 20, textShadowColor: 'rgba(11,15,22,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}
            >
                {value}
            </Text>
            <Text
                className="font-sans-bold text-white/90"
                style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.3, textShadowColor: 'rgba(11,15,22,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }}
            >
                {label}
            </Text>
        </LiquidTile>
    );
}

export default function HeroProfile() {
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const insets = useSafeAreaInsets();
    const [hero, setHero] = useState<Hero | null>(null);
    const [loading, setLoading] = useState(true);

    const [showReview, setShowReview] = useState(false);
    const [hasReviewed, setHasReviewed] = useState(false);
    const [review, setReview] = useState({ clientName: '', rating: 5, comment: '' });
    const [showAllAreas, setShowAllAreas] = useState(false);
    const reduced = useReducedMotion();

    const toggleAreas = () => {
        if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setShowAllAreas((s) => !s);
    };

    const fetchData = async () => {
        if (!slug) return;
        let data = await getHeroBySlug(String(slug));
        if (!data) data = await getHeroById(String(slug));
        if (!data) {
            Alert.alert('Eroare', 'Eroul nu a fost găsit.', [{ text: 'OK', onPress: () => router.back() }]);
            setLoading(false);
            return;
        }
        setHero(data);
        setLoading(false);
    };

    useEffect(() => {
        fetchData();
        (async () => {
            if (slug && (await getItem(`superfix_review_${slug}`))) setHasReviewed(true);
        })();
    }, [slug]);

    const reviews = hero?.reviews || [];
    const avg = reviews.length ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1) : '0.0';

    // „Cere ajutor" → sheet-ul NATIV de cerere (flux scurt; vezi app/request/[heroId].tsx).
    const openRequest = () => {
        if (!hero) return;
        router.push({
            pathname: '/request/[heroId]',
            params: {
                heroId: hero.id,
                alias: hero.alias,
                phone: hero.phone || '',
                avatar: hero.avatarUrl || '',
                category: String(hero.category),
            },
        });
    };

    const openChat = () => {
        if (!hero) return;
        router.push({
            pathname: '/chat/[id]',
            params: { id: `hero:${hero.id}`, name: hero.alias, avatar: hero.avatarUrl || '', phone: hero.phone || '', subtitle: String(hero.category) },
        });
    };

    const submitReview = async () => {
        if (!hero) return;
        if ((await getRole()) !== 'CLIENT') {
            Alert.alert('Ai nevoie de cont', 'Intră în contul personal ca să poți evalua o lucrare finalizată.', [
                { text: 'Mai târziu', style: 'cancel' },
                { text: 'Intră în cont', onPress: () => router.push('/profile') },
            ]);
            return;
        }
        if (!review.clientName || !review.comment) {
            Alert.alert('Atenție', 'Completează numele și comentariul.');
            return;
        }
        const ok = await addReview(hero.id, review);
        if (ok) {
            notifySuccess();
            setReview({ clientName: '', rating: 5, comment: '' });
            setShowReview(false);
            setHasReviewed(true);
            await setItem(`superfix_review_${slug}`, 'true');
            fetchData();
        } else {
            notifyError();
            Alert.alert('Eroare', 'A apărut o problemă la trimiterea recenziei.');
        }
    };

    if (loading)
        return (
            <Screen>
                <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12 }}>
                    <IconButton name="back" onPress={() => router.back()} accessibilityLabel="Înapoi" />
                </View>
                <ActivityIndicator size="large" color={colors.red} style={{ marginTop: 60 }} />
            </Screen>
        );
    if (!hero) return null;

    const level = Math.floor(hero.missionsCompleted / 10) + 1;
    const areas = Array.isArray(hero.actionAreas) ? hero.actionAreas : [];

    return (
        <Screen>
            {/* paddingBottom = înălțimea barei sticky (CTA + rând + safe-area) ca ultima recenzie să nu fie acoperită. */}
            <ScrollView contentContainerStyle={{ paddingBottom: 208 }} showsVerticalScrollIndicator={false} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
                {/* HERO BLOCK */}
                <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 8, paddingBottom: 24, paddingHorizontal: 20, overflow: 'hidden' }}>
                    {/* Fundal: poza eroului cu blur STATIC (expo-image blurRadius — NU BlurView live, ar fi în ScrollView) + scrim navy. */}
                    <Image
                        source={{ uri: optimizeImage(hero.avatarUrl || DEFAULT_AVATAR, { width: 600, crop: true }) }}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        blurRadius={20}
                        transition={200}
                    />
                    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(21,36,63,0.82)' }]} />
                    <PressableScale onPress={() => router.back()} hitSlop={8} accessibilityLabel="Înapoi"
                        style={{ width: 40, height: 40, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="back" size={22} color="#fff" />
                    </PressableScale>

                    <View style={{ alignItems: 'center', marginTop: 6 }}>
                        <View style={{ width: 124, height: 124, borderRadius: radius.xl, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
                            <Image
                                source={{ uri: optimizeImage(hero.avatarUrl || DEFAULT_AVATAR, { width: 400, crop: true }) }}
                                style={{ width: '100%', height: '100%' }}
                                contentFit="cover"
                                transition={150}
                            />
                        </View>

                        <View style={{ marginTop: 14, marginBottom: 6 }}>
                            <Tag label={String(hero.category)} icon={categoryIcon(hero.category as string)} bg={colors.yellow} color={colors.ink} />
                        </View>
                        <Text className="font-heading text-white" style={{ fontSize: 30, textAlign: 'center' }}>{hero.alias}</Text>
                        <Text
                            className="font-sans text-white/80"
                            style={{ fontSize: 13, marginTop: 2, textShadowColor: 'rgba(11,15,22,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}
                        >
                            Identitate secretă: {hero.realName || 'necunoscută'} · LVL {level}
                        </Text>

                        <View className="flex-row" style={{ gap: 10, marginTop: 18, alignSelf: 'stretch' }}>
                            <StatPill icon="shield" value={`${hero.trustFactor}%`} label="Încredere" color={colors.green} />
                            <StatPill icon="trophy" value={String(hero.missionsCompleted)} label="Misiuni" color={colors.yellow} />
                            <StatPill icon="star" value={`${avg}`} label={`${reviews.length} recenzii`} color={colors.yellow} />
                        </View>
                    </View>
                </View>

                <View style={{ padding: 16, gap: 16 }}>
                    {/* DOSAR */}
                    <Card padded>
                        <Text className="font-sans-bold uppercase" style={{ fontSize: 12, color: colors.inkSoft, letterSpacing: 0.5 }}>Dosar erou</Text>
                        <Text className="font-sans" style={{ fontSize: 15, color: colors.ink, lineHeight: 23, marginTop: 12 }}>
                            {hero.description}
                        </Text>
                    </Card>

                    {/* VIDEO */}
                    {hero.videoUrl ? (
                        <Card padded>
                            <Text className="font-sans-bold uppercase" style={{ fontSize: 12, color: colors.inkSoft, letterSpacing: 0.5 }}>Video prezentare</Text>
                            <View style={{ marginTop: 12 }}>
                                <HeroVideo uri={hero.videoUrl} />
                            </View>
                        </Card>
                    ) : null}

                    {/* ARIE DE ACOPERIRE */}
                    <Card padded>
                        <Text className="font-sans-bold uppercase" style={{ fontSize: 12, color: colors.inkSoft, letterSpacing: 0.5 }}>Arie de acoperire</Text>
                        <View style={{ marginTop: 12 }}>
                            <RomaniaMap value={areas} />
                        </View>
                        <View className="flex-row flex-wrap" style={{ gap: 8, marginTop: 12 }}>
                            {areas.length > 0 ? (
                                <>
                                    {(showAllAreas ? areas : areas.slice(0, AREAS_PREVIEW)).map((c) => (
                                        // Tentă navy TRANSLUCIDĂ (~14%) — nu pastile opace (cerut de user).
                                        <View key={c} style={{ backgroundColor: 'rgba(30,51,87,0.14)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
                                            <Text className="font-sans-bold" style={{ fontSize: 12.5, color: colors.navy }}>{getCountyName(c)}</Text>
                                        </View>
                                    ))}
                                    {areas.length > AREAS_PREVIEW && (
                                        // Singura pastilă plină = cea INTERACTIVĂ (extinde/strânge lista).
                                        <PressableScale
                                            onPress={toggleAreas}
                                            accessibilityLabel={showAllAreas ? 'Arată mai puține județe' : `Arată toate cele ${areas.length} județe`}
                                        >
                                            <View style={{ backgroundColor: colors.navy, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
                                                <Text className="font-sans-bold" style={{ fontSize: 12.5, color: '#fff' }}>
                                                    {showAllAreas ? 'Mai puține' : `+${areas.length - AREAS_PREVIEW} altele`}
                                                </Text>
                                            </View>
                                        </PressableScale>
                                    )}
                                </>
                            ) : (
                                <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft }}>Toată România (contactează pentru detalii).</Text>
                            )}
                        </View>
                    </Card>

                    {/* RECENZII */}
                    <View style={{ marginTop: 4 }}>
                        <View className="flex-row items-center justify-between" style={{ marginBottom: 12 }}>
                            <Text className="font-heading uppercase" style={{ fontSize: 19, color: colors.ink }}>Recenzii</Text>
                            {!hasReviewed && (
                                <PressableScale onPress={() => setShowReview((s) => !s)} haptic={false} accessibilityLabel="Adaugă recenzie">
                                    <View className="flex-row items-center" style={{ gap: 5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 }}>
                                        <Icon name={showReview ? 'close' : 'add'} size={15} color={colors.red} />
                                        <Text className="font-sans-bold" style={{ fontSize: 12.5, color: colors.red }}>{showReview ? 'Închide' : 'Recenzie'}</Text>
                                    </View>
                                </PressableScale>
                            )}
                        </View>

                        {showReview && !hasReviewed && (
                            <Card padded style={{ marginBottom: 14 }}>
                                <Text className="font-heading uppercase" style={{ fontSize: 15, color: colors.ink, marginBottom: 12 }}>Scrie o recenzie</Text>
                                <FieldLabel text="Numele tău" />
                                <Input
                                    placeholder="Ex: Popescu Ion"
                                    value={review.clientName}
                                    onChangeText={(t: string) => setReview({ ...review, clientName: t })}
                                />
                                <FieldLabel text="Nota" />
                                <View className="flex-row" style={{ marginBottom: 12 }}>
                                    {[1, 2, 3, 4, 5].map((s) => (
                                        <Pressable key={s} onPress={() => setReview({ ...review, rating: s })} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.55 : 1 })}>
                                            <Icon name={s <= review.rating ? 'star' : 'star-outline'} size={30} color={s <= review.rating ? colors.yellow : colors.muted} />
                                        </Pressable>
                                    ))}
                                </View>
                                <FieldLabel text="Comentariu" />
                                <Input
                                    multiline
                                    placeholder="Cum s-a descurcat eroul?"
                                    value={review.comment}
                                    onChangeText={(t: string) => setReview({ ...review, comment: t })}
                                    style={{ minHeight: 80, textAlignVertical: 'top' }}
                                />
                                <ComicButton label="Publică recenzia" onPress={submitReview} style={{ marginTop: 6 }} />
                            </Card>
                        )}

                        {hasReviewed && (
                            <Card padded style={{ marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <Icon name="check" size={22} color={colors.green} />
                                <Text className="font-sans-bold" style={{ fontSize: 14, color: colors.ink, flex: 1 }}>Mulțumim pentru feedback!</Text>
                            </Card>
                        )}

                        {reviews.length === 0 && !hasReviewed ? (
                            <Card padded style={{ alignItems: 'center', paddingVertical: 26 }}>
                                <Icon name="star-outline" size={34} color={colors.muted} />
                                <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, textAlign: 'center', marginTop: 10 }}>
                                    Încă nu sunt recenzii. Fii tu primul!
                                </Text>
                            </Card>
                        ) : (
                            <View style={{ gap: 12 }}>
                                {reviews.map((r) => (
                                    <Card key={r.id} padded>
                                        <View className="flex-row items-center justify-between" style={{ marginBottom: 8 }}>
                                            <Text className="font-heading" style={{ fontSize: 16, color: colors.ink }}>{r.clientName}</Text>
                                            <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft }}>
                                                {new Date(r.date).toLocaleDateString('ro-RO')}
                                            </Text>
                                        </View>
                                        <Stars rating={r.rating} size={14} />
                                        <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, lineHeight: 21, marginTop: 8 }}>
                                            {r.comment}
                                        </Text>
                                    </Card>
                                ))}
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>

            {/* BARĂ ACȚIUNI STICKY — material glass (conținutul curge pe sub ea, stil Maps).
                Primar „Cere ajutor" lat, sub el rând Sună / Chat egale. */}
            <GlassSheet
                tint="light"
                intensity={42}
                topOnly
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, ...shadow.raised }}
                contentStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 12,
                    paddingBottom: insets.bottom > 0 ? insets.bottom : 14,
                    gap: 10,
                }}
            >
                <ComicButton label="Cere ajutor" icon="send" onPress={openRequest} className="py-4" />

                <View className="flex-row" style={{ gap: 10 }}>
                    <Button
                        label="Sună"
                        variant="secondary"
                        tone={colors.green}
                        icon="phone"
                        onPress={() => hero.phone && Linking.openURL(`tel:${hero.phone}`)}
                        disabled={!hero.phone}
                        containerStyle={{ flex: 1 }}
                    />
                    <Button
                        label="Chat"
                        variant="secondary"
                        tone={colors.navy}
                        icon="message"
                        onPress={openChat}
                        containerStyle={{ flex: 1 }}
                    />
                </View>
            </GlassSheet>

        </Screen>
    );
}
