import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Alert, ActivityIndicator } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { Card, Button } from './ui/Base';
import { Icon, IconName } from './ui/Icon';
import { ComicButton } from './ui/Comic';
import { FieldLabel, Input } from './ui/Form';
import { useToast } from './ui/Toast';
import { addNotification } from '../services/notifications';
import { BILLING, SubscriptionState } from '../config/billing';
import {
    getSubscriptionStatus,
    startCheckout,
    applyPromoCode,
    cancelSubscription,
    reactivateSubscription,
} from '../services/subscription';
import { notifySuccess, notifyError } from '../utils/haptics';
import { colors, radius } from '../theme/tokens';

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString('ro-RO') : '-');

const billingOffer = (state?: SubscriptionState | null) => {
    const hasServerPrice = typeof state?.priceBani === 'number' && Number.isFinite(state.priceBani) && state.priceBani >= 0;
    const amount = hasServerPrice ? state!.priceBani! / 100 : BILLING.listingPrice;
    const currency = String(state?.currency || BILLING.currency).toUpperCase();
    const interval = String(state?.interval || BILLING.interval).toLowerCase();
    const intervalLabel: Record<string, string> = {
        month: 'lună', monthly: 'lună', luna: 'lună',
        year: 'an', yearly: 'an', an: 'an',
        week: 'săptămână', weekly: 'săptămână',
    };
    return {
        price: `${amount.toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${currency}`,
        interval: intervalLabel[interval] || interval,
        fromServer: hasServerPrice && !!state?.currency && !!state?.interval,
    };
};

type Tone = { bg: string; fg: string; icon: IconName; label: string };

export function SubscriptionPanel({ onChanged }: { onChanged?: () => void }) {
    const toast = useToast();
    const [state, setState] = useState<SubscriptionState | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [promo, setPromo] = useState('');

    const refresh = useCallback(async () => {
        setLoading(true);
        setState(await getSubscriptionStatus());
        setLoading(false);
        onChanged?.();
    }, [onChanged]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    const openCheckout = async (url: string) => {
        await WebBrowser.openBrowserAsync(url);
        await refresh();
    };

    const performCheckout = async () => {
        const termsVersion = state?.termsVersion?.trim();
        if (!termsVersion) {
            notifyError();
            Alert.alert(
                'Termenii nu sunt disponibili',
                'Oferta nu poate fi confirmată momentan deoarece serverul nu a trimis versiunea termenilor. Actualizează și încearcă din nou.',
            );
            return;
        }
        setBusy(true);
        const checkout = await startCheckout(termsVersion);
        setBusy(false);
        if (checkout.url) await openCheckout(checkout.url);
        else {
            notifyError();
            Alert.alert('Plata nu este disponibilă', checkout.message || 'Nu am putut porni plata. Încearcă din nou.');
        }
    };

    const confirmCheckout = (purpose: 'activate' | 'replace-card') => {
        const termsVersion = state?.termsVersion?.trim();
        if (!termsVersion) {
            notifyError();
            Alert.alert(
                'Termenii nu sunt disponibili',
                'Oferta nu poate fi confirmată momentan deoarece serverul nu a trimis versiunea termenilor. Actualizează și încearcă din nou.',
            );
            return;
        }
        const offer = billingOffer(state);
        const replacingCard = purpose === 'replace-card';
        Alert.alert(
            replacingCard ? 'Schimbi cardul salvat?' : 'Continui către plata securizată?',
            replacingCard
                ? `Vei deschide checkout-ul NETOPIA pentru a valida un card nou. Cardul actual rămâne activ până când cel nou este confirmat. Abonamentul este ${offer.price}/${offer.interval}, conform Termenilor versiunea ${termsVersion}.`
                : `Confirmi oferta de ${offer.price}/${offer.interval} și Termenii versiunea ${termsVersion}. Datele cardului sunt introduse numai în checkout-ul securizat NETOPIA.`,
            [
                { text: 'Anulează', style: 'cancel' },
                {
                    text: replacingCard ? 'Accept și schimb cardul' : 'Accept și continuă',
                    onPress: performCheckout,
                },
            ],
        );
    };

    const handleActivate = () => confirmCheckout('activate');

    const handleChangeCard = () => confirmCheckout('replace-card');

    const handlePromo = async () => {
        if (!promo.trim()) return;
        setBusy(true);
        const r = await applyPromoCode(promo.trim());
        setBusy(false);
        if (r.success) {
            notifySuccess();
            setPromo('');
            toast.success('Cod rezervat', 'Gratuitatea se activează după validarea cardului.');
            addNotification({ type: 'success', title: 'Cod promo rezervat', body: 'Gratuitatea se activează după validarea metodei de plată.' });
            refresh();
        } else {
            notifyError();
            Alert.alert('Cod invalid', r.message || 'Codul promoțional nu este valabil.');
        }
    };

    const handleCancel = () => {
        Alert.alert(
            'Anulează abonamentul',
            'Nu se mai face următoarea debitare. Profilul rămâne activ până la finalul perioadei deja plătite, apoi se arhivează. Sigur continui?',
            [
                { text: 'Nu', style: 'cancel' },
                {
                    text: 'Da, anulează',
                    style: 'destructive',
                    onPress: async () => {
                        setBusy(true);
                        const ok = await cancelSubscription();
                        setBusy(false);
                        if (ok) refresh();
                        else Alert.alert('Eroare', 'Anularea a eșuat.');
                    },
                },
            ]
        );
    };

    const performReactivate = async () => {
        setBusy(true);
        const r = await reactivateSubscription();
        setBusy(false);
        if (r.ok && r.paymentUrl) await openCheckout(r.paymentUrl);
        else if (r.ok) refresh();
        else Alert.alert('Eroare', 'Reactivarea a eșuat.');
    };

    const handleReactivate = () => {
        const offer = billingOffer(state);
        const beforeExpiry = !!state?.cancelAtPeriodEnd && (state.status === 'ACTIVE' || state.status === 'FREE');
        Alert.alert(
            beforeExpiry ? 'Repornești reînnoirea?' : 'Reactivezi abonamentul?',
            beforeExpiry
                ? `Profilul rămâne activ și reînnoirea de ${offer.price}/${offer.interval} va fi reluată la ${fmt(state?.subscriptionEndsAt)}.`
                : `Abonamentul va fi reactivat folosind metoda de plată salvată. Oferta curentă este ${offer.price}/${offer.interval}.`,
            [
                { text: 'Anulează', style: 'cancel' },
                { text: 'Da, reactivează', onPress: performReactivate },
            ],
        );
    };

    if (loading)
        return (
            <Card padded style={{ alignItems: 'center', paddingVertical: 22 }}>
                <ActivityIndicator color={colors.red} />
            </Card>
        );

    const s = state!;
    const offer = billingOffer(s);
    const price = offer.price;
    const intervalSuffix = `/${offer.interval}`;
    const renewalStopped = s.cancelAtPeriodEnd && (s.status === 'ACTIVE' || s.status === 'FREE');

    const TONES: Record<string, Tone> = {
        ACTIVE: { bg: 'rgba(31,164,99,0.12)', fg: colors.green, icon: 'check', label: 'Abonament activ' },
        FREE: { bg: 'rgba(30,51,87,0.10)', fg: colors.navy, icon: 'spark', label: 'An gratuit activ' },
        PAST_DUE: { bg: 'rgba(232,129,12,0.14)', fg: colors.warn, icon: 'alert', label: 'Plată eșuată' },
        ACTION_REQUIRED: { bg: 'rgba(232,129,12,0.14)', fg: colors.warn, icon: 'shield', label: 'Revalidare card necesară' },
        PAYMENT_REVIEW: { bg: 'rgba(232,129,12,0.14)', fg: colors.warn, icon: 'alert', label: 'Plată în verificare' },
        CANCELLED: { bg: colors.surfaceAlt, fg: colors.inkSoft, icon: 'offline', label: 'Profil arhivat' },
        NONE: { bg: 'rgba(224,57,76,0.10)', fg: colors.red, icon: 'shield', label: 'Cont inactiv' },
    };
    const tone = renewalStopped
        ? { bg: 'rgba(232,129,12,0.14)', fg: colors.warn, icon: 'offline' as IconName, label: 'Reînnoire oprită' }
        : TONES[s.status] || TONES.NONE;

    const body =
        renewalStopped
            ? `Reînnoirea este oprită. Profilul rămâne listat până la ${fmt(s.subscriptionEndsAt)}, fără o nouă debitare. Poți reactiva înainte de expirare.`
            : s.status === 'ACTIVE'
            ? `Ești listat public. Următoarea plată: ${fmt(s.nextChargeAt)}.`
            : s.status === 'FREE'
              ? `Ești listat gratuit până la ${fmt(s.subscriptionEndsAt)}. Apoi ${price}${intervalSuffix}, anulezi oricând.`
              : s.status === 'PAST_DUE'
                ? 'Ultima plată nu a reușit. Reia plata ca să rămâi listat în căutări.'
                : s.status === 'ACTION_REQUIRED'
                  ? 'Banca solicită o nouă autentificare 3-D Secure. Redeschide checkout-ul securizat pentru a valida cardul.'
                  : s.status === 'PAYMENT_REVIEW'
                    ? 'Răspunsul procesatorului este în curs de verificare. Nu retrimitem plata automat, pentru a evita o taxare dublă.'
                : s.status === 'CANCELLED'
                  ? 'Abonamentul e anulat și profilul e ascuns din căutări. Reactivează ca să apari din nou.'
                  : 'Activează-ți abonamentul ca să fii listat și să primești misiuni din zona ta.';

    return (
        <Card padded>
            {/* Antet stare */}
            <View className="flex-row items-center" style={{ gap: 10, marginBottom: 14 }}>
                <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={tone.icon} size={20} color={tone.fg} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: tone.fg, letterSpacing: 0.4 }}>{tone.label}</Text>
                    <Text className="font-heading" style={{ fontSize: 22, color: colors.ink }}>
                        {price}<Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft }}>{intervalSuffix}</Text>
                    </Text>
                </View>
            </View>

            <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, lineHeight: 21, marginBottom: 16 }}>{body}</Text>

            {!offer.fromServer && (
                <Text className="font-sans" style={{ fontSize: 11, color: colors.warn, lineHeight: 16, marginTop: -8, marginBottom: 14 }}>
                    Preț afișat temporar din configurația aplicației; oferta finală va fi confirmată de server înainte de checkout.
                </Text>
            )}

            {/* Beneficii — doar când nu e activ, ca să motiveze activarea */}
            {(s.status === 'NONE' || s.status === 'CANCELLED' || s.status === 'PAST_DUE' || s.status === 'ACTION_REQUIRED') && (
                <View style={{ gap: 8, marginBottom: 16 }}>
                    <Benefit text="Apari în căutările clienților din zona ta" />
                    <Benefit text="Primești misiuni și notificări direct" />
                    <Benefit text="Profil public cu recenzii și reputație" />
                </View>
            )}

            {busy && <ActivityIndicator color={colors.red} style={{ marginBottom: 12 }} />}

            {(s.status === 'NONE' || s.status === 'PAST_DUE' || s.status === 'ACTION_REQUIRED') && (
                <>
                    <ComicButton
                        label={s.status === 'PAST_DUE' ? 'Reia plata' : s.status === 'ACTION_REQUIRED' ? 'Revalidează cardul' : 'Adaugă card și activează'}
                        icon="shield"
                        onPress={handleActivate}
                        disabled={busy}
                    />
                    <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft, textAlign: 'center', marginTop: 8, lineHeight: 17 }}>
                        Continuarea necesită acceptarea{' '}
                        <Text
                            style={{ color: colors.navy, textDecorationLine: 'underline' }}
                            onPress={() => router.push('/legal/terms')}
                        >
                            Termenilor și Condițiilor
                        </Text>
                        {s.termsVersion ? `, versiunea ${s.termsVersion}` : ''}.
                    </Text>
                    {s.status === 'NONE' && (
                        <>
                            <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft, textAlign: 'center', marginTop: 8, lineHeight: 17 }}>
                                Cardul este introdus numai în checkout-ul securizat NETOPIA; Superfix nu vede datele cardului. Apoi {price}{intervalSuffix}.
                            </Text>
                            <View style={{ height: 1, backgroundColor: colors.hairline, marginVertical: 16 }} />
                            <FieldLabel text="Ai cod promo? (an gratuit)" />
                            <View className="flex-row" style={{ gap: 8 }}>
                                <Input
                                    placeholder="Ex: SUPERFIX2026"
                                    autoCapitalize="characters"
                                    value={promo}
                                    onChangeText={setPromo}
                                    containerStyle={{ flex: 1, marginBottom: 0 }}
                                />
                                <Button label="Aplică" variant="secondary" size="sm" tone={colors.navy} onPress={handlePromo} disabled={busy} />
                            </View>
                        </>
                    )}
                </>
            )}

            {(s.status === 'ACTIVE' || s.status === 'FREE') && (
                <View style={{ gap: 8 }}>
                    {renewalStopped ? (
                        <ComicButton
                            label="Reactivează reînnoirea"
                            icon="refresh"
                            color="bg-super-green"
                            onPress={handleReactivate}
                            disabled={busy}
                        />
                    ) : (
                        <Button label="Anulează abonamentul" variant="ghost" onPress={handleCancel} disabled={busy} haptic={false} />
                    )}
                    <Button
                        label={s.cardMask ? `Schimbă cardul ${s.cardMask}` : 'Schimbă cardul'}
                        icon="shield"
                        variant="secondary"
                        onPress={handleChangeCard}
                        disabled={busy}
                    />
                    <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft, textAlign: 'center', lineHeight: 17 }}>
                        Checkout conform{' '}
                        <Text
                            style={{ color: colors.navy, textDecorationLine: 'underline' }}
                            onPress={() => router.push('/legal/terms')}
                        >
                            Termenilor și Condițiilor
                        </Text>
                        {s.termsVersion ? `, versiunea ${s.termsVersion}` : ''}.
                    </Text>
                </View>
            )}

            {s.status === 'CANCELLED' && (
                <ComicButton label="Reactivează" icon="refresh" color="bg-super-green" onPress={handleReactivate} disabled={busy} />
            )}
        </Card>
    );
}

function Benefit({ text }: { text: string }) {
    return (
        <View className="flex-row items-center" style={{ gap: 10 }}>
            <Icon name="check" size={18} color={colors.green} />
            <Text className="font-sans" style={{ fontSize: 13.5, color: colors.ink, flex: 1 }}>{text}</Text>
        </View>
    );
}
