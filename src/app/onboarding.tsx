import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, router } from 'expo-router';
import { Screen } from '../components/ui/Screen';
import { Header } from '../components/ui/Header';
import { Icon } from '../components/ui/Icon';
import { Card, Chip } from '../components/ui/Base';
import { FieldLabel, Input } from '../components/ui/Form';
import { PressableScale } from '../components/ui/Press';
import { ComicButton } from '../components/ui/Comic';
import { RomaniaMap } from '../components/RomaniaMap';
import { COUNTIES } from '../constants/zones';
import { uploadMedia } from '../services/mediaUpload';
import { notifySuccess, notifyError } from '../utils/haptics';
import { colors, radius } from '../theme/tokens';
import { API_URL, authedFetch } from '../services/dataService';
import { getRole, setHeroId, setRole, setToken } from '../services/storage';
import { refreshRole } from '../services/authState';

const ALL_CODES = COUNTIES.map((c) => c.code);

const extractOnboardingToken = (value: string) => {
    const text = value.trim();
    if (!text) return '';
    try {
        const url = new URL(text);
        const token = url.searchParams.get('token');
        if (token) return token.trim();
    } catch {
        // Not a full URL; continue with partial query or raw code.
    }
    const queryMatch = text.match(/[?&]token=([^&\s]+)/);
    if (queryMatch?.[1]) return decodeURIComponent(queryMatch[1]).trim();
    return text.length >= 32 ? text : '';
};

export default function Onboarding() {
    const { token } = useLocalSearchParams<{ token: string }>();
    const inviteToken = token as string | undefined;
    const [isHero, setIsHero] = useState(false);
    const [manualLink, setManualLink] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [form, setForm] = useState({
        alias: '',
        description: '',
        hourlyRate: '100',
        actionAreas: [] as string[],
        avatarUrl: '',
        videoUrl: '',
    });
    const [uploading, setUploading] = useState<null | 'avatarUrl' | 'videoUrl'>(null);
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);

    useEffect(() => { getRole().then((role) => setIsHero(role === 'HERO')); }, []);

    const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
    const toggleArea = (code: string) =>
        setForm((f) => ({
            ...f,
            actionAreas: f.actionAreas.includes(code) ? f.actionAreas.filter((a) => a !== code) : [...f.actionAreas, code],
        }));
    const toggleAll = () => set({ actionAreas: form.actionAreas.length === ALL_CODES.length ? [] : ALL_CODES });

    const openManualOnboarding = () => {
        const parsedToken = extractOnboardingToken(manualLink);
        if (!parsedToken) {
            notifyError();
            Alert.alert('Cod lipsă', 'Lipește linkul complet din email sau codul de onboarding.');
            return;
        }
        router.replace({ pathname: '/onboarding', params: { token: parsedToken } });
    };

    const pickMedia = async (field: 'avatarUrl' | 'videoUrl') => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
            Alert.alert('Permisiune necesară', 'Avem nevoie de acces la galerie.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: field === 'videoUrl' ? ['videos'] : ['images'],
            quality: 0.8,
        });
        if (result.canceled || !result.assets?.length) return;
        const asset = result.assets[0];
        setUploading(field);
        const url = await uploadMedia(
            asset.uri,
            asset.mimeType || (field === 'videoUrl' ? 'video/mp4' : 'image/jpeg'),
            field === 'videoUrl' ? 'video' : 'image',
            { onboardingToken: inviteToken }
        );
        setUploading(null);
        if (url) {
            notifySuccess();
            set({ [field]: url } as Partial<typeof form>);
        } else {
            notifyError();
            Alert.alert('Eroare', 'Încărcarea a eșuat. Încearcă din nou.');
        }
    };

    const submit = async () => {
        if (!inviteToken && !isHero) return;
        if (!form.alias.trim()) {
            notifyError();
            Alert.alert('Atenție', 'Orice erou are nevoie de un nume! Alege-ți numele de erou.');
            return;
        }
        if (inviteToken && (password.length < 10 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password))) {
            notifyError();
            Alert.alert('Parolă prea slabă', 'Folosește minimum 10 caractere, literă mare, literă mică și cifră.');
            return;
        }
        if (inviteToken && password !== confirmPassword) {
            notifyError();
            Alert.alert('Parole diferite', 'Confirmarea parolei nu corespunde.');
            return;
        }
        setSubmitting(true);
        try {
            const profile = { ...form, hourlyRate: Number(form.hourlyRate) || 100 };
            const res = inviteToken ? await fetch(`${API_URL}/auth/hero-onboarding/complete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: inviteToken, password, ...profile }),
            }) : await authedFetch('/hero/me/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(profile),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success !== false) {
                if (inviteToken && data.token) {
                    await setToken(data.token);
                    await setRole('HERO');
                    if (data.heroId) await setHeroId(data.heroId);
                    await refreshRole();
                    setIsHero(true);
                }
                notifySuccess();
                setSuccess(true);
            } else {
                notifyError();
                Alert.alert('Eroare', data.error || 'A apărut o eroare la salvare.');
            }
        } catch {
            notifyError();
            Alert.alert('Eroare', 'Problemă de server. Încearcă din nou.');
        } finally {
            setSubmitting(false);
        }
    };

    // Fără invitație și fără sesiune de erou: poartă de acces.
    if (!inviteToken && !isHero)
        return (
            <Screen>
                <Header title="Zona de echipare" back onBack={() => router.back()} />
                <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
                    <Card padded>
                        <View style={{ alignItems: 'center', marginBottom: 8 }}>
                            <View style={{ width: 72, height: 72, borderRadius: radius.pill, backgroundColor: 'rgba(30,51,87,0.10)', alignItems: 'center', justifyContent: 'center' }}>
                                <Icon name="shield" size={38} color={colors.navy} />
                            </View>
                        </View>
                        <Text className="font-heading uppercase" style={{ fontSize: 20, color: colors.ink, textAlign: 'center', marginTop: 10, marginBottom: 8 }}>
                            Doar pentru eroi aprobați
                        </Text>
                        <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, textAlign: 'center', lineHeight: 21, marginBottom: 20 }}>
                            Această pagină se deschide din linkul primit pe email după aprobare. Lipește-l mai jos dacă l-ai primit.
                        </Text>
                        <FieldLabel text="Link sau cod onboarding" />
                        <Input
                            placeholder="Lipește aici linkul din email"
                            autoCapitalize="none"
                            value={manualLink}
                            onChangeText={setManualLink}
                            containerStyle={{ marginBottom: 16 }}
                        />
                        <ComicButton label="Deschide formularul" icon="arrow-right" onPress={openManualOnboarding} />
                    </Card>
                </View>
            </Screen>
        );

    // === Succes ===
    if (success)
        return (
            <Screen>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
                    <View style={{ width: 96, height: 96, borderRadius: radius.pill, backgroundColor: 'rgba(31,164,99,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="check" size={56} color={colors.green} />
                    </View>
                    <Text className="font-heading uppercase" style={{ fontSize: 26, color: colors.ink, textAlign: 'center', marginTop: 20 }}>
                        Misiune îndeplinită!
                    </Text>
                    <Text className="font-sans" style={{ fontSize: 15, color: colors.inkSoft, textAlign: 'center', marginTop: 10, lineHeight: 22, maxWidth: 320 }}>
                        Profilul tău a fost trimis spre evaluare. În curând te vei mândri cu numele{' '}
                        <Text className="font-sans-bold" style={{ color: colors.ink }}>{form.alias}</Text>.
                    </Text>
                    <View style={{ marginTop: 28, alignSelf: 'stretch', maxWidth: 320, width: '100%' }}>
                        <ComicButton label="Mergi la aplicație" icon="tab-home-on" onPress={() => router.replace('/')} />
                    </View>
                </View>
            </Screen>
        );

    return (
        <Screen>
            <Header title="Echipează-te" back onBack={() => router.back()} />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 44 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <Text className="font-heading uppercase" style={{ fontSize: 28, color: colors.ink, lineHeight: 32 }}>
                        Profilul tău <Text style={{ color: colors.red }}>public</Text>
                    </Text>
                    <Text className="font-sans" style={{ fontSize: 15, color: colors.inkSoft, marginTop: 8, marginBottom: 22, lineHeight: 22 }}>
                        Așa te văd clienții. Completează-l ca să primești cât mai multe misiuni.
                    </Text>

                    {/* Identitate */}
                    <Card padded style={{ marginBottom: 16 }}>
                        <SectionTitle icon="spark" text="Identitate" />
                        <FieldLabel text="Nume de erou (alias)" required />
                        <Input placeholder="Ex: Fulgerul Instalator" value={form.alias} onChangeText={(t) => set({ alias: t })} />
                        <FieldLabel text="Descriere" />
                        <Input multiline placeholder="Spune-le clienților ce superputeri ai..." value={form.description} onChangeText={(t) => set({ description: t })} />
                        <FieldLabel text="Tarif orar (RON)" />
                        <Input keyboardType="number-pad" value={form.hourlyRate} onChangeText={(t) => set({ hourlyRate: t.replace(/[^0-9]/g, '') })} containerStyle={{ marginBottom: 0 }} />
                        {inviteToken ? (
                            <View style={{ marginTop: 16 }}>
                                <FieldLabel text="Alege parola" required />
                                <Input secureTextEntry autoCapitalize="none" value={password} onChangeText={setPassword} placeholder="Minimum 10 caractere" />
                                <FieldLabel text="Confirmă parola" required />
                                <Input secureTextEntry autoCapitalize="none" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Repetă parola" containerStyle={{ marginBottom: 0 }} />
                            </View>
                        ) : null}
                    </Card>

                    {/* Materiale */}
                    <Card padded style={{ marginBottom: 16 }}>
                        <SectionTitle icon="camera" text="Materiale" />
                        <View className="flex-row" style={{ gap: 12 }}>
                            <MediaTile
                                label="Poză profil"
                                onPress={() => pickMedia('avatarUrl')}
                                loading={uploading === 'avatarUrl'}
                                imageUri={form.avatarUrl}
                                done={!!form.avatarUrl}
                                icon="camera"
                            />
                            <MediaTile
                                label="Video (opțional)"
                                onPress={() => pickMedia('videoUrl')}
                                loading={uploading === 'videoUrl'}
                                done={!!form.videoUrl}
                                icon="spark"
                            />
                        </View>
                    </Card>

                    {/* Zona */}
                    <Card padded style={{ marginBottom: 22 }}>
                        <View className="flex-row items-center justify-between" style={{ marginBottom: 14 }}>
                            <SectionTitle icon="location" text="Zona ta" noMargin />
                            <PressableScale onPress={toggleAll} haptic={false} accessibilityLabel="Toată România">
                                <View style={{ backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
                                    <Text className="text-white font-sans-bold" style={{ fontSize: 11.5 }}>
                                        {form.actionAreas.length === ALL_CODES.length ? 'Deselectează' : 'Toată România'}
                                    </Text>
                                </View>
                            </PressableScale>
                        </View>
                        <RomaniaMap value={form.actionAreas} onToggle={toggleArea} />
                        <View className="flex-row flex-wrap" style={{ gap: 8, marginTop: 14 }}>
                            {COUNTIES.map((county) => (
                                <Chip
                                    key={county.code}
                                    label={county.name}
                                    active={form.actionAreas.includes(county.code)}
                                    activeBg={colors.red}
                                    onPress={() => toggleArea(county.code)}
                                />
                            ))}
                        </View>
                        <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 14, textAlign: 'center' }}>
                            {form.actionAreas.length} {form.actionAreas.length === 1 ? 'județ selectat' : 'județe selectate'}
                        </Text>
                    </Card>

                    {submitting ? (
                        <ActivityIndicator size="large" color={colors.red} style={{ marginVertical: 8 }} />
                    ) : (
                        <ComicButton label="Trimite profilul" icon="send" onPress={submit} />
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </Screen>
    );
}

function SectionTitle({ icon, text, noMargin }: { icon: any; text: string; noMargin?: boolean }) {
    return (
        <View className="flex-row items-center" style={{ gap: 8, marginBottom: noMargin ? 0 : 14 }}>
            <View style={{ width: 30, height: 30, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={icon} size={16} color={colors.navy} />
            </View>
            <Text className="font-heading uppercase" style={{ fontSize: 16, color: colors.ink, letterSpacing: 0.3 }}>{text}</Text>
        </View>
    );
}

function MediaTile({
    label,
    onPress,
    loading,
    imageUri,
    done,
    icon,
}: {
    label: string;
    onPress: () => void;
    loading?: boolean;
    imageUri?: string;
    done?: boolean;
    icon: any;
}) {
    return (
        <PressableScale onPress={onPress} disabled={loading} accessibilityLabel={label} containerStyle={{ flex: 1 }}>
            <View
                style={{
                    height: 116,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: done ? colors.green : colors.line,
                    backgroundColor: colors.surfaceAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    gap: 6,
                }}
            >
                {imageUri ? (
                    <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                ) : loading ? (
                    <ActivityIndicator color={colors.red} />
                ) : (
                    <>
                        <Icon name={done ? 'check' : icon} size={24} color={done ? colors.green : colors.navy} />
                        <Text className="font-sans-bold" style={{ fontSize: 12.5, color: done ? colors.green : colors.inkSoft, textAlign: 'center', paddingHorizontal: 6 }}>
                            {done ? 'Încărcat' : label}
                        </Text>
                    </>
                )}
            </View>
        </PressableScale>
    );
}
