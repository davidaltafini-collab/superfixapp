import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    TextInput,
    Alert,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Linking,
} from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../components/ui/Screen';
import { Header } from '../components/ui/Header';
import { Icon } from '../components/ui/Icon';
import { PressableScale } from '../components/ui/Press';
import { ComicButton } from '../components/ui/Comic';
import { Button, Card } from '../components/ui/Base';
import { useToast } from '../components/ui/Toast';
import { getClientProfile, saveClientProfile, ClientProfile } from '../services/clientProfile';
import {
    getMyClientProfile,
    loginClient,
    registerClient,
    updateMyClientProfile,
} from '../services/clientAccount';
import { getRole } from '../services/storage';
import { getCurrentLocation } from '../utils/location';
import { isValidEmail, isValidPhoneRo } from '../utils/validation';
import { notifySuccess, notifyError } from '../utils/haptics';
import { colors, radius } from '../theme/tokens';

type AuthMode = 'login' | 'register';

const EMPTY_PROFILE: ClientProfile = { name: '', phone: '', email: '' };

export default function ProfileScreen() {
    const toast = useToast();
    const [role, setRole] = useState<string | null>(null);
    const [profile, setProfile] = useState<ClientProfile>(EMPTY_PROFILE);
    const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
    const [authMode, setAuthMode] = useState<AuthMode>('login');
    const [auth, setAuth] = useState({ name: '', email: '', phone: '', password: '' });
    const [showLocalProfile, setShowLocalProfile] = useState(false);
    const [locating, setLocating] = useState(false);
    const [saving, setSaving] = useState(false);
    const [authenticating, setAuthenticating] = useState(false);
    const [loadingRemote, setLoadingRemote] = useState(false);
    const [profileError, setProfileError] = useState('');
    const [ready, setReady] = useState(false);

    const applyRemoteProfile = (remoteProfile: ClientProfile) => {
        setProfile({ ...EMPTY_PROFILE, ...remoteProfile });
        if (typeof remoteProfile.lat === 'number' && typeof remoteProfile.lng === 'number') {
            setCoords({ lat: remoteProfile.lat, lng: remoteProfile.lng });
        } else {
            setCoords(null);
        }
    };

    useEffect(() => {
        let alive = true;
        (async () => {
            const [storedRole, localProfile] = await Promise.all([getRole(), getClientProfile()]);
            if (!alive) return;

            setRole(storedRole);
            setProfile(localProfile);
            setAuth((current) => ({
                ...current,
                name: localProfile.name,
                email: localProfile.email,
                phone: localProfile.phone,
            }));
            setShowLocalProfile(Boolean(localProfile.name || localProfile.phone || localProfile.email || localProfile.address));
            if (typeof localProfile.lat === 'number' && typeof localProfile.lng === 'number') {
                setCoords({ lat: localProfile.lat, lng: localProfile.lng });
            }

            if (storedRole === 'CLIENT') {
                setLoadingRemote(true);
                const result = await getMyClientProfile();
                if (!alive) return;
                setLoadingRemote(false);
                if (result.ok) {
                    applyRemoteProfile(result.data);
                } else if (result.status === 401 || result.status === 403) {
                    setRole(null);
                    setProfileError('Sesiunea a expirat. Intră din nou în cont.');
                } else {
                    setProfileError(result.message);
                }
            }

            if (alive) setReady(true);
        })();
        return () => {
            alive = false;
        };
    }, []);

    const set = (patch: Partial<ClientProfile>) => setProfile((current) => ({ ...current, ...patch }));
    const setAuthField = (patch: Partial<typeof auth>) => setAuth((current) => ({ ...current, ...patch }));

    const retryRemoteProfile = async () => {
        setLoadingRemote(true);
        setProfileError('');
        const result = await getMyClientProfile();
        setLoadingRemote(false);
        if (result.ok) {
            applyRemoteProfile(result.data);
            return;
        }
        if (result.status === 401 || result.status === 403) setRole(null);
        setProfileError(result.message);
    };

    const useMyLocation = async () => {
        if (locating) return;
        setLocating(true);
        const result = await getCurrentLocation();
        setLocating(false);
        if (result.ok) {
            setCoords({ lat: result.location.lat, lng: result.location.lng });
            if (result.location.address) set({ address: result.location.address });
            notifySuccess();
            return;
        }

        notifyError();
        Alert.alert(
            'Locație',
            result.reason === 'denied'
                ? 'Permite accesul la locație din Setări ca să completăm automat adresa.'
                : result.reason === 'unavailable'
                  ? 'Activează locația (GPS) și încearcă din nou.'
                  : 'Nu am putut prelua locația. Scrie adresa manual.'
        );
    };

    const validateProfile = (requireEmail: boolean): boolean => {
        if (!profile.name.trim()) {
            notifyError();
            Alert.alert('Atenție', 'Completează numele.');
            return false;
        }
        if (!isValidPhoneRo(profile.phone)) {
            notifyError();
            Alert.alert('Telefon invalid', 'Introdu un număr valid (ex: 07xxxxxxxx).');
            return false;
        }
        if (requireEmail && !profile.email.trim()) {
            notifyError();
            Alert.alert('Email necesar', 'Completează adresa de email a contului.');
            return false;
        }
        if (profile.email && !isValidEmail(profile.email)) {
            notifyError();
            Alert.alert('Email invalid', 'Introdu o adresă de email validă sau lasă câmpul gol.');
            return false;
        }
        return true;
    };

    const save = async () => {
        const isClient = role === 'CLIENT';
        if (!validateProfile(isClient)) return;

        const contact = {
            name: profile.name.trim(),
            phone: profile.phone.trim(),
            email: profile.email.trim().toLowerCase(),
        };
        setSaving(true);

        if (isClient) {
            const result = await updateMyClientProfile({
                ...contact,
                address: profile.address?.trim() || undefined,
                lat: coords?.lat,
                lng: coords?.lng,
            });
            if (!result.ok) {
                setSaving(false);
                if (result.status === 401 || result.status === 403) setRole(null);
                notifyError();
                toast.error('Profil nesalvat', result.message);
                return;
            }
            applyRemoteProfile(result.data);
        } else {
            await saveClientProfile({
                ...contact,
                address: profile.address?.trim() || undefined,
                lat: coords?.lat,
                lng: coords?.lng,
            });
        }

        setSaving(false);
        notifySuccess();
        toast.success(
            'Profil salvat',
            isClient ? 'Datele contului sunt sincronizate.' : 'Datele rămân salvate pe acest telefon.'
        );
        router.back();
    };

    const submitAuth = async () => {
        const email = auth.email.trim().toLowerCase();
        if (!isValidEmail(email)) {
            notifyError();
            toast.error('Email invalid', 'Introdu o adresă de email validă.');
            return;
        }
        if (!auth.password) {
            notifyError();
            toast.error('Parolă necesară', 'Completează parola contului.');
            return;
        }
        if (authMode === 'register') {
            if (!auth.name.trim()) {
                notifyError();
                toast.error('Nume necesar', 'Completează numele și prenumele.');
                return;
            }
            if (!isValidPhoneRo(auth.phone)) {
                notifyError();
                toast.error('Telefon invalid', 'Introdu un număr valid (ex: 07xxxxxxxx).');
                return;
            }
            if (auth.password.length < 10 || !/[a-z]/.test(auth.password) || !/[A-Z]/.test(auth.password) || !/\d/.test(auth.password)) {
                notifyError();
                toast.error('Parolă prea slabă', 'Folosește minimum 10 caractere, literă mare, literă mică și cifră.');
                return;
            }
        }

        setAuthenticating(true);
        setProfileError('');
        const result =
            authMode === 'register'
                ? await registerClient({
                      name: auth.name.trim(),
                      email,
                      phone: auth.phone.trim(),
                      password: auth.password,
                  })
                : await loginClient({ email, password: auth.password });

        if (!result.ok) {
            setAuthenticating(false);
            notifyError();
            toast.error(authMode === 'register' ? 'Contul nu a fost creat' : 'Nu te-am putut conecta', result.message);
            return;
        }

        setRole('CLIENT');
        setAuth((current) => ({ ...current, password: '' }));
        if (result.data) applyRemoteProfile(result.data);
        if (authMode === 'register' && !result.data) {
            const registeredProfile = { name: auth.name.trim(), email, phone: auth.phone.trim() };
            setProfile((current) => ({ ...current, ...registeredProfile }));
            await saveClientProfile(registeredProfile);
        }

        const remote = await getMyClientProfile();
        if (remote.ok) {
            applyRemoteProfile(remote.data);
        } else {
            setProfileError(remote.message);
        }
        setAuthenticating(false);
        notifySuccess();
        toast.success(authMode === 'register' ? 'Cont creat' : 'Bine ai revenit', 'Datele tale sunt sincronizate.');
    };

    const isClient = role === 'CLIENT';

    return (
        <Screen>
            <Header title={isClient ? 'Contul meu' : 'Profilul meu'} back onBack={() => router.back()} />
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
                >
                    {!ready ? (
                        <ActivityIndicator color={colors.red} style={{ marginTop: 30 }} />
                    ) : isClient ? (
                        <>
                            <View className="flex-row items-center" style={{ gap: 8, marginBottom: 18 }}>
                                <View
                                    style={{
                                        width: 30,
                                        height: 30,
                                        borderRadius: radius.pill,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: 'rgba(31,164,99,0.12)',
                                    }}
                                >
                                    <Icon name="check" size={16} color={colors.green} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text className="font-sans-bold" style={{ fontSize: 14, color: colors.ink }}>
                                        Cont Superfix activ
                                    </Text>
                                    <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 1 }}>
                                        Datele de contact se păstrează în contul tău.
                                    </Text>
                                </View>
                            </View>

                            {loadingRemote ? (
                                <ActivityIndicator color={colors.red} style={{ marginVertical: 28 }} />
                            ) : (
                                <>
                                    {profileError ? (
                                        <Card padded style={{ marginBottom: 18, borderColor: colors.red }}>
                                            <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, lineHeight: 19 }}>
                                                {profileError}
                                            </Text>
                                            <Button
                                                label="Reîncearcă"
                                                variant="secondary"
                                                size="sm"
                                                onPress={retryRemoteProfile}
                                                containerStyle={{ marginTop: 10 }}
                                            />
                                        </Card>
                                    ) : null}
                                    <ProfileFields
                                        profile={profile}
                                        onChange={set}
                                        coords={coords}
                                        locating={locating}
                                        onUseLocation={useMyLocation}
                                        emailRequired
                                        addressHint="Adresa și locația se sincronizează în cont pentru cereri rapide."
                                    />
                                    {saving ? (
                                        <ActivityIndicator size="large" color={colors.red} />
                                    ) : (
                                        <ComicButton label="Salvează profilul" icon="check" onPress={save} />
                                    )}
                                </>
                            )}
                        </>
                    ) : (
                        <>
                            <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, lineHeight: 21, marginBottom: 18 }}>
                                Intră în cont ca să-ți păstrezi datele și când schimbi telefonul. Poți continua și fără cont.
                            </Text>

                            <Card padded>
                                <View className="flex-row" style={{ gap: 8, marginBottom: 18 }}>
                                    <Button
                                        label="Intră în cont"
                                        variant={authMode === 'login' ? 'filled' : 'secondary'}
                                        size="sm"
                                        tone={colors.navy}
                                        onPress={() => setAuthMode('login')}
                                        containerStyle={{ flex: 1 }}
                                    />
                                    <Button
                                        label="Creează cont"
                                        variant={authMode === 'register' ? 'filled' : 'secondary'}
                                        size="sm"
                                        tone={colors.navy}
                                        onPress={() => setAuthMode('register')}
                                        containerStyle={{ flex: 1 }}
                                    />
                                </View>

                                {profileError ? (
                                    <Text className="font-sans" style={{ fontSize: 13, color: colors.red, lineHeight: 18, marginBottom: 14 }}>
                                        {profileError}
                                    </Text>
                                ) : null}

                                {authMode === 'register' ? (
                                    <>
                                        <FieldLabel text="Nume și prenume" />
                                        <Input
                                            placeholder="Ex: Popescu Ion"
                                            textContentType="name"
                                            autoComplete="name"
                                            value={auth.name}
                                            onChangeText={(value: string) => setAuthField({ name: value })}
                                        />

                                        <FieldLabel text="Telefon" />
                                        <Input
                                            placeholder="07xxxxxxxx"
                                            keyboardType="phone-pad"
                                            textContentType="telephoneNumber"
                                            autoComplete="tel"
                                            value={auth.phone}
                                            onChangeText={(value: string) => setAuthField({ phone: value })}
                                        />
                                    </>
                                ) : null}

                                <FieldLabel text="Email" />
                                <Input
                                    placeholder="email@exemplu.ro"
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    textContentType="emailAddress"
                                    autoComplete="email"
                                    value={auth.email}
                                    onChangeText={(value: string) => setAuthField({ email: value })}
                                />

                                <FieldLabel text="Parolă" />
                                <Input
                                    placeholder={authMode === 'register' ? 'Minim 10, literă mare/mică și cifră' : 'Parola contului'}
                                    secureTextEntry
                                    textContentType={authMode === 'register' ? 'newPassword' : 'password'}
                                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                                    value={auth.password}
                                    onChangeText={(value: string) => setAuthField({ password: value })}
                                    style={{ marginBottom: 20 }}
                                    onSubmitEditing={submitAuth}
                                />

                                {authenticating ? (
                                    <ActivityIndicator size="large" color={colors.red} />
                                ) : (
                                    <ComicButton
                                        label={authMode === 'register' ? 'Creează contul' : 'Intră în cont'}
                                        icon="tab-account-on"
                                        onPress={submitAuth}
                                    />
                                )}
                                {authMode === 'login' && (
                                    <Button
                                        label="Ai uitat parola?"
                                        variant="ghost"
                                        onPress={() => Linking.openURL(`${process.env.EXPO_PUBLIC_WEB_URL || 'https://super-fix.ro'}/reset-password?role=CLIENT`)}
                                        haptic={false}
                                    />
                                )}
                            </Card>

                            <View className="flex-row items-center" style={{ gap: 12, marginVertical: 22 }}>
                                <View style={{ height: 1, flex: 1, backgroundColor: colors.hairline }} />
                                <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.4 }}>
                                    Fără cont
                                </Text>
                                <View style={{ height: 1, flex: 1, backgroundColor: colors.hairline }} />
                            </View>

                            <Button
                                label={showLocalProfile ? 'Ascunde datele locale' : 'Editează datele de pe telefon'}
                                variant="secondary"
                                icon={showLocalProfile ? 'close' : 'tab-account-on'}
                                tone={colors.navy}
                                onPress={() => setShowLocalProfile((value) => !value)}
                                containerStyle={{ marginBottom: showLocalProfile ? 20 : 0 }}
                            />

                            {showLocalProfile ? (
                                <>
                                    <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft, lineHeight: 19, marginBottom: 16 }}>
                                        Aceste date sunt folosite doar pentru completarea rapidă a cererilor și rămân pe dispozitiv.
                                    </Text>
                                    <ProfileFields
                                        profile={profile}
                                        onChange={set}
                                        coords={coords}
                                        locating={locating}
                                        onUseLocation={useMyLocation}
                                    />
                                    {saving ? (
                                        <ActivityIndicator size="large" color={colors.red} />
                                    ) : (
                                        <ComicButton label="Salvează pe telefon" icon="check" onPress={save} />
                                    )}
                                </>
                            ) : null}
                        </>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </Screen>
    );
}

function ProfileFields({
    profile,
    onChange,
    coords,
    locating,
    onUseLocation,
    emailRequired = false,
    addressHint,
}: {
    profile: ClientProfile;
    onChange: (patch: Partial<ClientProfile>) => void;
    coords: { lat: number; lng: number } | null;
    locating: boolean;
    onUseLocation: () => void;
    emailRequired?: boolean;
    addressHint?: string;
}) {
    return (
        <>
            <FieldLabel text="Nume și prenume" />
            <Input
                placeholder="Ex: Popescu Ion"
                textContentType="name"
                autoComplete="name"
                value={profile.name}
                onChangeText={(value: string) => onChange({ name: value })}
            />

            <FieldLabel text="Telefon" />
            <Input
                placeholder="07xxxxxxxx"
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel"
                value={profile.phone}
                onChangeText={(value: string) => onChange({ phone: value })}
            />

            <FieldLabel text={emailRequired ? 'Email' : 'Email (opțional)'} />
            <Input
                placeholder="email@exemplu.ro"
                keyboardType="email-address"
                autoCapitalize="none"
                textContentType="emailAddress"
                autoComplete="email"
                value={profile.email}
                onChangeText={(value: string) => onChange({ email: value })}
            />

            <FieldLabel text="Adresă (opțional)" />
            <Input
                placeholder="Stradă, număr, oraș"
                textContentType="fullStreetAddress"
                autoComplete="street-address"
                value={profile.address || ''}
                onChangeText={(value: string) => onChange({ address: value })}
            />
            {addressHint ? (
                <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft, lineHeight: 17, marginTop: -7, marginBottom: 12 }}>
                    {addressHint}
                </Text>
            ) : null}
            <PressableScale
                onPress={onUseLocation}
                disabled={locating}
                haptic={false}
                accessibilityLabel="Folosește locația mea"
                containerStyle={{ marginTop: addressHint ? 0 : -4, marginBottom: 24 }}
            >
                <View
                    className="flex-row items-center justify-center"
                    style={{
                        gap: 8,
                        height: 46,
                        borderRadius: radius.md,
                        backgroundColor: coords ? 'rgba(30,51,87,0.08)' : colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: coords ? colors.navy : colors.line,
                    }}
                >
                    {locating ? (
                        <ActivityIndicator size="small" color={colors.navy} />
                    ) : (
                        <Icon name={coords ? 'check' : 'location'} size={18} color={coords ? colors.green : colors.navy} />
                    )}
                    <Text className="font-sans-bold" style={{ fontSize: 14, color: colors.navy }}>
                        {locating ? 'Preiau locația…' : coords ? 'Locație salvată' : 'Folosește locația mea'}
                    </Text>
                </View>
            </PressableScale>
        </>
    );
}

function FieldLabel({ text }: { text: string }) {
    return (
        <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.4, marginBottom: 6 }}>
            {text}
        </Text>
    );
}

function Input({ style, ...rest }: any) {
    return (
        <TextInput
            placeholderTextColor={colors.muted}
            className="font-sans"
            style={[
                {
                    borderWidth: 1,
                    borderColor: colors.line,
                    borderRadius: radius.md,
                    backgroundColor: colors.surface,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    fontSize: 15,
                    color: colors.ink,
                    marginBottom: 14,
                },
                style,
            ]}
            {...rest}
        />
    );
}
