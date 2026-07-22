import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Icon } from '../../components/ui/Icon';
import { IconButton } from '../../components/ui/Base';
import { PressableScale } from '../../components/ui/Press';
import { ComicButton } from '../../components/ui/Comic';
import { FieldLabel, Input } from '../../components/ui/Form';
import { LocationPreview } from '../../components/ui/LocationPreview';
import { useToast } from '../../components/ui/Toast';
import { createServiceRequest } from '../../services/dataService';
import { getClientProfile, saveClientProfile } from '../../services/clientProfile';
import { upsertConversation } from '../../services/conversations';
import { addNotification } from '../../services/notifications';
import { getCurrentLocation } from '../../utils/location';
import { isValidEmail, isValidPhoneRo } from '../../utils/validation';
import { notifySuccess, notifyError } from '../../utils/haptics';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { colors, radius, shadow } from '../../theme/tokens';

// Intrarea cardului: urcă hotărât + se „așază" cu spring (overshoot mic, se stinge sub ~350ms) —
// dialog viu, nu sheet care urcă tot ecranul. Conținutul intră apoi în cascadă scurtă (stagger).
const cardEnter = () => {
    'worklet';
    return {
        initialValues: { opacity: 0, transform: [{ translateY: 36 }, { scale: 0.9 }] },
        animations: {
            opacity: withTiming(1, { duration: 140 }),
            transform: [
                { translateY: withSpring(0, { damping: 15, stiffness: 250, mass: 0.9 }) },
                { scale: withSpring(1, { damping: 15, stiffness: 250, mass: 0.9 }) },
            ],
        },
    };
};

/**
 * CEREREA — dialog PLUTITOR peste profilul eroului (transparentModal), MINIMAL
 * (feedback user: „apeși, confirmi adresa, scrii problema, ATÂT"). Profilul rămâne vizibil
 * în spate. Adresa se ia singură la deschidere dacă nu o știm; contactul apare DOAR dacă
 * lipsește din profil. FĂRĂ checkbox de termeni (scos la cererea userului) — rămâne doar
 * nota pasivă de sub buton, cu link.
 */
export default function RequestSheet() {
    const p = useLocalSearchParams<{ heroId: string; alias?: string; phone?: string; avatar?: string; category?: string }>();
    const requestNonce = useRef(`${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
    const heroId = String(p.heroId);
    const alias = p.alias ? String(p.alias) : 'Eroul';
    const heroPhone = p.phone ? String(p.phone) : '';
    const heroAvatar = p.avatar ? String(p.avatar) : '';
    const heroCategory = p.category ? String(p.category) : '';
    const toast = useToast();
    const insets = useSafeAreaInsets();
    const { height: winH } = useWindowDimensions();
    const keyboard = useKeyboardHeight();
    const reduced = useReducedMotion();

    const [form, setForm] = useState({ name: '', phone: '', email: '', desc: '', address: '' });
    const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
    const [locating, setLocating] = useState(false);
    const [needContact, setNeedContact] = useState(false); // câmpuri contact doar dacă lipsesc din profil
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);
    const autoLocated = useRef(false);

    const locate = async (silent = false) => {
        if (locating) return;
        setLocating(true);
        const res = await getCurrentLocation();
        setLocating(false);
        if (res.ok) {
            setCoords({ lat: res.location.lat, lng: res.location.lng });
            if (res.location.address) setForm((f) => ({ ...f, address: res.location.address as string }));
            if (!silent) notifySuccess();
        } else if (!silent) {
            notifyError();
            Alert.alert('Locație', res.reason === 'denied' ? 'Permite accesul la locație din Setări sau scrie adresa manual.' : 'Nu am putut prelua locația. Scrie adresa manual.');
        }
    };

    // Pre-completare din profil; dacă nu știm adresa deloc → o luăm singuri (fluxul „confirmi adresa").
    useEffect(() => {
        (async () => {
            const prof = await getClientProfile();
            setForm((f) => ({ ...f, name: prof.name || '', phone: prof.phone || '', email: prof.email || '', address: prof.address || '' }));
            if (typeof prof.lat === 'number' && typeof prof.lng === 'number') setCoords({ lat: prof.lat, lng: prof.lng });
            setNeedContact(!(prof.name && isValidPhoneRo(prof.phone || '') && isValidEmail(prof.email || '')));
            if (!prof.address && !autoLocated.current) {
                autoLocated.current = true;
                locate(true);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const submit = async () => {
        if (!form.address.trim() && !coords) {
            notifyError();
            Alert.alert('Adresa', 'Confirmă unde e lucrarea: folosește locația sau scrie adresa.');
            return;
        }
        if (!form.desc.trim()) {
            notifyError();
            Alert.alert('Problema', 'Scrie pe scurt ce ai nevoie.');
            return;
        }
        if (!form.name || !isValidPhoneRo(form.phone) || !isValidEmail(form.email)) {
            notifyError();
            setNeedContact(true);
            Alert.alert('Datele tale', 'Completează numele, un telefon și un email valide — le ținem minte pentru data viitoare.');
            return;
        }

        setSubmitting(true);
        await saveClientProfile({ name: form.name, phone: form.phone, email: form.email, address: form.address || undefined, lat: coords?.lat, lng: coords?.lng });

        const result = await createServiceRequest({
            heroId,
            clientName: form.name,
            clientEmail: form.email,
            clientPhone: form.phone,
            description: form.desc,
            address: form.address || undefined,
            lat: coords?.lat,
            lng: coords?.lng,
            status: 'PENDING',
            date: new Date().toISOString(),
            clientNonce: requestNonce.current,
        });
        if (!result.ok) {
            setSubmitting(false);
            notifyError();
            Alert.alert('Cererea nu a fost trimisă', result.message);
            return;
        }
        const requestId = result.id;
        const conversationId = result.conversationId || `hero:${heroId}`;
        const chatParams = { id: conversationId, name: alias, avatar: heroAvatar, phone: heroPhone, subtitle: heroCategory };
        await upsertConversation({
            id: conversationId,
            name: alias,
            avatar: heroAvatar || undefined,
            subtitle: heroCategory || undefined,
            phone: heroPhone || undefined,
            requestId,
            address: form.address || undefined,
            lat: coords?.lat,
            lng: coords?.lng,
        });
        addNotification({ type: 'success', title: 'Cerere trimisă', body: `Către ${alias}. Te va contacta în curând.`, route: '/chat/[id]', params: chatParams });
        setSubmitting(false);
        notifySuccess();
        setSuccess(true);
        setTimeout(() => {
            router.back();
            toast.success('Semnal trimis!', `${alias} te va contacta în curând.`);
        }, 1500);
    };

    // Cardul nu depășește spațiul liber (fereastră − tastatură − safe-area) → scroll intern.
    const maxCardH = winH - keyboard - insets.top - (keyboard > 0 ? 40 : 110);

    // Cascada secțiunilor din card: rise-up scurt, decalat; totul se încheie sub ~400ms.
    // Reduced motion: doar fade (Motion Lock: păstrezi opacity, scoți transform).
    const enterSection = (delay: number) =>
        reduced ? FadeIn.duration(160).delay(delay) : FadeInDown.duration(240).delay(delay);

    return (
        <View style={{ flex: 1 }}>
            {/* Scrim — fade propriu, tap oriunde în afara cardului închide */}
            <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}>
                <Pressable style={{ flex: 1 }} onPress={() => router.back()} accessibilityLabel="Închide cererea" />
            </Animated.View>

            {/* paddingBottom cu tastatura: cardul se re-centrează în spațiul rămas (LayoutAnimation
                din useKeyboardHeight animează mutarea — KAV e stricat pe iOS 26). */}
            <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'center', padding: 16, paddingBottom: keyboard > 0 ? keyboard + 12 : 16 + insets.bottom }}>
                <Animated.View entering={reduced ? FadeIn.duration(160) : cardEnter} style={[{ borderRadius: radius.xl }, shadow.raised]}>
                    <View style={{ borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface }}>
                        {success ? (
                            <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 28 }}>
                                {/* Momentul de „delight": bifa POCNEȘTE cu spring, textul o urmează. */}
                                <Animated.View entering={reduced ? FadeIn.duration(160) : ZoomIn.springify().damping(15).stiffness(260)}>
                                    <Icon name="check" size={56} color={colors.green} />
                                </Animated.View>
                                <Animated.View entering={enterSection(90)} style={{ alignItems: 'center' }}>
                                    <Text className="font-heading uppercase" style={{ fontSize: 22, color: colors.ink, marginTop: 14 }}>Semnal trimis!</Text>
                                    <Text className="font-sans" style={{ fontSize: 14.5, color: colors.inkSoft, textAlign: 'center', marginTop: 6, lineHeight: 21 }}>
                                        {alias} te va contacta în curând.
                                    </Text>
                                </Animated.View>
                            </View>
                        ) : (
                            <ScrollView
                                style={{ maxHeight: maxCardH }}
                                contentContainerStyle={{ padding: 20 }}
                                keyboardShouldPersistTaps="handled"
                                showsVerticalScrollIndicator={false}
                                alwaysBounceVertical={false}
                            >
                                {/* Antet minimal */}
                                <Animated.View entering={enterSection(30)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                                    <Text className="font-heading uppercase" style={{ fontSize: 20, color: colors.ink, flex: 1 }} numberOfLines={1}>
                                        Cheamă {alias}
                                    </Text>
                                    <IconButton name="close" onPress={() => router.back()} accessibilityLabel="Închide" />
                                </Animated.View>

                                {/* 1 · ADRESA */}
                                <Animated.View entering={enterSection(80)}>
                                    <FieldLabel text="Adresa lucrării" />
                                    <Input placeholder="Stradă, număr, oraș" value={form.address} onChangeText={(t: string) => setForm({ ...form, address: t })} containerStyle={{ marginBottom: 10 }} />
                                    {coords ? (
                                        // entering se declanșează și când harta apare MAI TÂRZIU (auto-localizare).
                                        <Animated.View entering={FadeIn.duration(220)} style={{ marginBottom: 10 }}>
                                            <LocationPreview lat={coords.lat} lng={coords.lng} label={form.address || undefined} height={120} />
                                        </Animated.View>
                                    ) : null}
                                    <PressableScale onPress={() => locate()} disabled={locating} haptic={false} accessibilityLabel="Folosește locația mea" containerStyle={{ marginBottom: 18 }}>
                                        <View className="flex-row items-center justify-center" style={{ gap: 8, height: 44, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line }}>
                                            {locating ? <ActivityIndicator size="small" color={colors.navy} /> : <Icon name="navigate" size={16} color={colors.navy} />}
                                            <Text className="font-sans-bold" style={{ fontSize: 13.5, color: colors.navy }}>
                                                {locating ? 'Preiau locația…' : coords ? 'Actualizează locația' : 'Folosește locația mea'}
                                            </Text>
                                        </View>
                                    </PressableScale>
                                </Animated.View>

                                {/* 2 · PROBLEMA */}
                                <Animated.View entering={enterSection(130)}>
                                    <FieldLabel text="Ce problemă ai?" />
                                    <Input
                                        placeholder="Descrie pe scurt ce ai nevoie…"
                                        multiline
                                        value={form.desc}
                                        onChangeText={(t: string) => setForm({ ...form, desc: t })}
                                        style={{ minHeight: 96, textAlignVertical: 'top' }}
                                        containerStyle={{ marginBottom: 18 }}
                                    />
                                </Animated.View>

                                {/* Contact — DOAR prima dată (apoi vine din profil, invizibil) */}
                                {needContact && (
                                    <Animated.View entering={enterSection(160)} style={{ marginBottom: 6 }}>
                                        <FieldLabel text="Numele tău" />
                                        <Input placeholder="Nume și prenume" textContentType="name" autoComplete="name" value={form.name} onChangeText={(t: string) => setForm({ ...form, name: t })} />
                                        <FieldLabel text="Telefon" />
                                        <Input placeholder="07xxxxxxxx" keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" value={form.phone} onChangeText={(t: string) => setForm({ ...form, phone: t })} />
                                        <FieldLabel text="Email" />
                                        <Input placeholder="email@exemplu.ro" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" autoComplete="email" value={form.email} onChangeText={(t: string) => setForm({ ...form, email: t })} />
                                    </Animated.View>
                                )}

                                <Animated.View entering={enterSection(190)}>
                                    {submitting ? (
                                        <ActivityIndicator size="large" color={colors.red} style={{ marginVertical: 10 }} />
                                    ) : (
                                        <ComicButton label="Trimite cererea" icon="send" onPress={submit} />
                                    )}

                                    {/* Nota legală pasivă — fără checkbox, fără pas în plus. */}
                                    <Text className="font-sans" style={{ fontSize: 11.5, color: colors.muted, textAlign: 'center', marginTop: 12, lineHeight: 16 }}>
                                        Trimițând cererea ești de acord cu{' '}
                                        <Text style={{ color: colors.inkSoft, textDecorationLine: 'underline' }} onPress={() => router.push('/legal/terms')}>
                                            Termenii și Condițiile
                                        </Text>
                                        .
                                    </Text>
                                </Animated.View>
                            </ScrollView>
                        )}
                    </View>
                </Animated.View>
            </View>
        </View>
    );
}
