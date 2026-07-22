import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, ScrollView, Alert, ActivityIndicator, Modal, Linking, Pressable, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { Screen } from '../components/ui/Screen';
import { Header } from '../components/ui/Header';
import { Logo } from '../components/ui/Logo';
import { Icon, IconName } from '../components/ui/Icon';
import { Card, IconButton, Button } from '../components/ui/Base';
import { PressableScale } from '../components/ui/Press';
import { ComicButton, Halftone } from '../components/ui/Comic';
import { LiquidTile } from '../components/ui/Glass';
import { StaggerItem } from '../components/ui/Stagger';
import { FieldLabel, Input } from '../components/ui/Form';
import { EmptyState } from '../components/ui/EmptyState';
import { MissionCardSkeleton } from '../components/ui/Skeleton';
import { LocationPreview } from '../components/ui/LocationPreview';
import { useJobLocation } from '../hooks/useJobLocation';
import { useToast } from '../components/ui/Toast';
import { CameraCapture } from '../components/CameraCapture';
import { loginHero, logoutUser, getHeroById, getMyMissionsResult, updateMissionStatus } from '../services/dataService';
import { getRole, getToken, getHeroId } from '../services/storage';
import { refreshRole } from '../services/authState';
import { trackNewMissions } from '../services/missionAlerts';
import { uploadMedia } from '../services/mediaUpload';
import { onSessionExpired } from '../services/session';
import { syncPushToken, unregisterPushToken } from '../services/push';
import { navigateToJob } from '../utils/navApps';
import { showActionSheet } from '../utils/actionSheet';
import { notifySuccess, notifyError } from '../utils/haptics';
import { Hero, ServiceRequest } from '../types';
import { missionStatusMeta } from '../constants/missionStatus';
import { colors, radius, shadow } from '../theme/tokens';

const ACTIVE_STATES = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'];

/** Navighează la detaliul unei misiuni (ETA/traseu/jurnal). Un singur punct, refolosit. */
function openMissionDetail(mission: ServiceRequest) {
    router.push({
        pathname: '/mission/[id]',
        params: {
            id: mission.id,
            clientName: mission.clientName,
            clientPhone: mission.clientPhone || '',
            description: mission.description || '',
            address: mission.address || '',
            lat: typeof mission.lat === 'number' ? String(mission.lat) : '',
            lng: typeof mission.lng === 'number' ? String(mission.lng) : '',
            status: mission.status,
            date: new Date(mission.date).toISOString(),
        },
    });
}

export default function HeroPortal({ redirectAuthedToMissions = false }: { redirectAuthedToMissions?: boolean }) {
    const insets = useSafeAreaInsets();
    const toast = useToast();
    const [authed, setAuthed] = useState<boolean | null>(null);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPass, setShowPass] = useState(false);

    const [hero, setHero] = useState<Hero | null>(null);
    const [missions, setMissions] = useState<ServiceRequest[]>([]);
    const [missionsError, setMissionsError] = useState(false);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [tab, setTab] = useState<'ACTIVE' | 'HISTORY'>('ACTIVE');
    const [showInfo, setShowInfo] = useState(false);

    const [showCamera, setShowCamera] = useState(false);
    const [cameraMode, setCameraMode] = useState<'START' | 'FINISH'>('START');
    const [missionId, setMissionId] = useState<string | null>(null);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);

    const refresh = useCallback(async () => {
        setLoading(true);
        setMissionsError(false);
        const id = await getHeroId();
        if (id) {
            const h = await getHeroById(id);
            if (h) setHero(h);
        }
        const { data, error } = await getMyMissionsResult();
        setMissions(data);
        setMissionsError(error);
        setLoading(false);
        if (!error) trackNewMissions(data); // alimentează centrul de notificări (misiuni noi)
    }, []);

    // Pull-to-refresh: păstrează dashboard-ul vizibil, fără să declanșeze skeleton-ul de loading.
    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        setMissionsError(false);
        const id = await getHeroId();
        if (id) {
            const h = await getHeroById(id);
            if (h) setHero(h);
        }
        const { data, error } = await getMyMissionsResult();
        setMissions(data);
        setMissionsError(error);
        setRefreshing(false);
        if (!error) trackNewMissions(data);
    }, []);

    const pushSynced = useRef(false);
    const checkAuth = useCallback(async () => {
        const token = await getToken();
        const role = await getRole();
        if (token && role === 'HERO') {
            setAuthed(true);
            refresh();
            if (!pushSynced.current) {
                pushSynced.current = true;
                syncPushToken();
            }
            if (redirectAuthedToMissions) {
                setTimeout(() => router.replace('/missions'), 0);
            }
        } else {
            setAuthed(false);
        }
    }, [redirectAuthedToMissions, refresh]);

    useFocusEffect(
        useCallback(() => {
            checkAuth();
        }, [checkAuth])
    );

    useEffect(() => onSessionExpired(() => {
        setHero(null);
        setMissions([]);
        setAuthed(false);
    }), []);

    const handleLogin = async () => {
        const ok = await loginHero(username, password);
        if (ok) {
            notifySuccess();
            toast.success('Bine ai revenit, erou!');
            setUsername('');
            setPassword('');
            await refreshRole();
            await checkAuth();
        } else {
            notifyError();
            toast.error('Date incorecte', 'Verifică numele de cod și parola.');
        }
    };

    const handleLogout = async () => {
        await unregisterPushToken();
        await logoutUser();
        pushSynced.current = false;
        setHero(null);
        setMissions([]);
        setAuthed(false);
        await refreshRole(); // revine la bara de client
    };

    const changeStatus = async (id: string, newStatus: string) => {
        if (newStatus === 'IN_PROGRESS') {
            setMissionId(id);
            setCameraMode('START');
            setShowCamera(true);
            return;
        }
        if (newStatus === 'COMPLETED') {
            setMissionId(id);
            setCameraMode('FINISH');
            setShowCamera(true);
            return;
        }
        const updated = await updateMissionStatus(id, newStatus, null);
        if (!updated) {
            Alert.alert('Eroare', 'Statusul misiunii nu a putut fi actualizat. Reîncearcă.');
            return;
        }
        refresh();
    };

    const onPhoto = async (localUri: string) => {
        if (!missionId) return;
        const newStatus = cameraMode === 'START' ? 'IN_PROGRESS' : 'COMPLETED';
        setShowCamera(false);
        setUploadingPhoto(true);
        try {
            const url = await uploadMedia(localUri, 'image/jpeg', 'image');
            if (!url) {
                Alert.alert('Upload nereușit', 'Poza nu a putut fi încărcată. Statusul nu a fost modificat; încearcă din nou.');
                return;
            }
            const updated = await updateMissionStatus(missionId, newStatus, url);
            if (!updated) {
                Alert.alert('Eroare', 'Poza a fost încărcată, dar statusul nu a putut fi modificat. Reîncearcă.');
                return;
            }
            if (newStatus === 'COMPLETED') notifySuccess();
            refresh();
        } catch {
            Alert.alert('Eroare de conexiune', 'Poza nu a putut fi trimisă. Statusul nu a fost modificat.');
        } finally {
            setUploadingPhoto(false);
            setMissionId(null);
        }
    };

    // === LOADING AUTH ===
    if (authed === null)
        return (
            <Screen>
                <Header title="Portal eroi" />
                <ActivityIndicator size="large" color={colors.red} style={{ marginTop: 60 }} />
            </Screen>
        );

    // === LOGIN ===
    if (!authed)
        return (
            <Screen>
                <Header title="Portal eroi" back onBack={() => router.back()} />
                <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 22 }} keyboardShouldPersistTaps="handled">
                    <View style={{ alignItems: 'center', marginBottom: 22 }}>
                        <Logo size={64} />
                        <Text className="font-heading uppercase" style={{ fontSize: 24, color: colors.ink, marginTop: 12 }}>Acces eroi</Text>
                        <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, marginTop: 4 }}>Intră cu datele primite de la echipă.</Text>
                    </View>
                    <Card padded>
                        <FieldLabel text="Nume de cod" />
                        <Input placeholder="Ex: SuperMeseriaș" autoCapitalize="none" textContentType="username" autoComplete="username" value={username} onChangeText={setUsername} />
                        <FieldLabel text="Parolă" />
                        <View style={{ position: 'relative', justifyContent: 'center' }}>
                            <Input placeholder="••••••" secureTextEntry={!showPass} textContentType="password" autoComplete="current-password" value={password} onChangeText={setPassword} inputStyle={{ paddingRight: 48 }} containerStyle={{ marginBottom: 18 }} />
                            <Pressable onPress={() => setShowPass((v) => !v)} hitSlop={12} style={({ pressed }) => ({ position: 'absolute', right: 12, top: 13, opacity: pressed ? 0.5 : 1 })}>
                                <Icon name={showPass ? 'eye-off' : 'eye'} size={20} color={colors.muted} />
                            </Pressable>
                        </View>
                        <ComicButton label="Intră în bază" icon="tab-portal-on" onPress={handleLogin} />
                        <Button
                            label="Ai uitat parola?"
                            variant="ghost"
                            onPress={() => Linking.openURL(`${process.env.EXPO_PUBLIC_WEB_URL || 'https://super-fix.ro'}/reset-password?role=HERO`)}
                            haptic={false}
                        />
                    </Card>

                    <View style={{ alignItems: 'center', marginTop: 24 }}>
                        <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, marginBottom: 10 }}>Ești meseriaș cu superputeri?</Text>
                        <Button label="Vino în echipă" variant="secondary" size="sm" tone={colors.navy} icon="spark" onPress={() => router.push('/register')} />
                    </View>
                </ScrollView>
            </Screen>
        );

    // === DASHBOARD ===
    // Un meseriaș jonglează MAI MULTE lucrări în paralel (una așteaptă piese, alta e în lucru azi).
    // De aceea NU există o „misiune curentă" unică: toate rămân vizibile, statusul colorează cardul.
    const active = missions.filter((m) => ACTIVE_STATES.includes(m.status));
    const history = missions.filter((m) => !ACTIVE_STATES.includes(m.status));
    const list = tab === 'ACTIVE' ? active : history;

    return (
        <Screen>
            <ScrollView
                // Jos: loc pentru tab bar-ul nativ plutitor (iOS 26) — altfel acoperă ultimul card.
                // NU folosim contentInsetAdjustmentBehavior aici: HUD-ul navy își face singur safe-area sus.
                contentContainerStyle={{ paddingBottom: 40 + insets.bottom + 56 }}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} colors={[colors.red]} />}
            >
                {/* HUD navy cu glass */}
                <View style={{ backgroundColor: colors.navy, paddingTop: insets.top + 12, paddingBottom: 22, paddingHorizontal: 20, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, overflow: 'hidden' }}>
                    <Halftone />
                    <View className="flex-row items-start justify-between">
                        <View style={{ flex: 1 }}>
                            <Text className="font-sans text-white/60" style={{ fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase' }}>Conectat la rețea</Text>
                            <Text className="font-heading uppercase text-white" style={{ fontSize: 27, marginTop: 2 }}>
                                Salut, <Text style={{ color: colors.yellow }}>{hero?.alias || 'erou'}</Text>
                            </Text>
                        </View>
                        <IconButton name="logout" onPress={handleLogout} accessibilityLabel="Deconectare" bg="rgba(255,255,255,0.14)" color="#fff" />
                    </View>

                    {/* Statistici — Liquid Glass nativ (iOS 26) cu fallback glass simulat. Tint navy: text alb, contrast real. */}
                    <View className="flex-row" style={{ gap: 10, marginTop: 16 }}>
                        <LiquidTile tint="navy" rounded={radius.md} style={{ flex: 1 }} contentStyle={{ padding: 14 }}>
                            <View className="flex-row items-center" style={{ gap: 6 }}>
                                <Icon name="shield" size={16} color={colors.green} />
                                <Text className="font-sans text-white/80" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.3 }}>Încredere</Text>
                            </View>
                            <Text className="font-heading text-white" style={{ fontSize: 24, marginTop: 4 }}>{hero?.trustFactor ?? 50}%</Text>
                        </LiquidTile>
                        <LiquidTile tint="navy" rounded={radius.md} style={{ flex: 1 }} contentStyle={{ padding: 14 }}>
                            <View className="flex-row items-center" style={{ gap: 6 }}>
                                <Icon name="trophy" size={16} color={colors.yellow} />
                                <Text className="font-sans text-white/80" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.3 }}>Misiuni</Text>
                            </View>
                            <Text className="font-heading text-white" style={{ fontSize: 24, marginTop: 4 }}>{hero?.missionsCompleted ?? 0}</Text>
                        </LiquidTile>
                    </View>

                    <View className="flex-row" style={{ gap: 8, marginTop: 14 }}>
                        <HudChip icon="alert" label="Cum funcționează" onPress={() => setShowInfo(true)} />
                    </View>
                </View>

                <View style={{ paddingHorizontal: 16, marginTop: 18, gap: 16 }}>
                    {/* Mesaj HQ — doar când e ceva de semnalat (apel nou în așteptare) */}
                    {active.some((m) => m.status === 'PENDING') && (
                        <View style={{ backgroundColor: 'rgba(224,57,76,0.08)', borderRadius: radius.lg, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                            <Icon name="spark" size={22} color={colors.red} />
                            <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, flex: 1, lineHeight: 20 }}>
                                Ai apeluri noi! Un răspuns rapid crește factorul de încredere.
                            </Text>
                        </View>
                    )}

                    {/* Tabs */}
                    <View className="flex-row" style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4, gap: 4 }}>
                        <SegTab label={`Active (${active.length})`} active={tab === 'ACTIVE'} onPress={() => setTab('ACTIVE')} />
                        <SegTab label={`Istoric (${history.length})`} active={tab === 'HISTORY'} onPress={() => setTab('HISTORY')} />
                    </View>

                    {/* Lista misiuni */}
                    {loading && (
                        <View style={{ gap: 16 }}>
                            <MissionCardSkeleton />
                            <MissionCardSkeleton />
                        </View>
                    )}
                    {!loading && missionsError && (
                        <EmptyState
                            title="Eroare de încărcare"
                            subtitle="Nu am putut aduce misiunile. Verifică conexiunea și încearcă din nou."
                            actionLabel="Reîncearcă"
                            actionIcon="refresh"
                            onAction={refresh}
                        />
                    )}
                    {!loading && !missionsError && list.length === 0 && (
                        <EmptyState
                            title={tab === 'ACTIVE' ? 'Nicio misiune activă' : 'Istoric gol'}
                            subtitle={tab === 'ACTIVE' ? 'Când un client te cheamă, misiunea apare aici.' : 'Misiunile finalizate vor apărea aici.'}
                            size={104}
                        />
                    )}
                    {!loading && !missionsError && list.map((m, i) => (
                        <StaggerItem key={m.id} index={i}>
                            <MissionCard mission={m} heroAlias={hero?.alias} isActive={tab === 'ACTIVE'} onChange={changeStatus} />
                        </StaggerItem>
                    ))}

                </View>
            </ScrollView>

            {/* Camera */}
            <CameraCapture
                visible={showCamera}
                onClose={() => setShowCamera(false)}
                onCapture={onPhoto}
                label={cameraMode === 'START' ? 'POZĂ LA ÎNCEPUTUL LUCRĂRII' : 'POZĂ CU REZULTATUL FINAL'}
            />

            {/* Overlay încărcare poză */}
            <Modal visible={uploadingPhoto} transparent animationType="fade">
                <View style={{ flex: 1, backgroundColor: 'rgba(11,15,22,0.8)', alignItems: 'center', justifyContent: 'center' }}>
                    <ActivityIndicator size="large" color={colors.yellow} />
                    <Text className="font-heading uppercase text-white" style={{ marginTop: 12 }}>Se încarcă poza...</Text>
                </View>
            </Modal>

            {/* Info modal */}
            <Modal visible={showInfo} transparent animationType="slide" onRequestClose={() => setShowInfo(false)}>
                <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
                    <Pressable style={{ flex: 1 }} onPress={() => setShowInfo(false)} />
                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: 20, paddingBottom: insets.bottom + 20, maxHeight: '82%' }}>
                        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 999, backgroundColor: colors.line, marginBottom: 14 }} />
                        <View className="flex-row items-center justify-between" style={{ marginBottom: 14 }}>
                            <Text className="font-heading uppercase" style={{ fontSize: 20, color: colors.ink }}>Cum funcționează</Text>
                            <IconButton name="close" onPress={() => setShowInfo(false)} accessibilityLabel="Închide" />
                        </View>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <InfoRow icon="shield" color={colors.navy} title="Factorul de încredere" text="Cu cât scorul e mai mare, cu atât apari mai sus în lista de eroi. Mai mult Trust = mai mulți clienți." />
                            <InfoRow icon="trophy" color={colors.green} title="Cum câștigi puncte" text="+5 pentru o misiune finalizată cu poze. +2 pentru o recenzie de 5 stele." />
                            <InfoRow icon="alert" color={colors.red} title="Cum pierzi puncte" text="-1 dacă refuzi o misiune. -2 pentru o recenzie de o stea." />
                            <InfoRow icon="camera" color={colors.navy} title="De ce contează pozele" text="Pozele (început/final) sunt dovada muncii tale. Fără ele, încrederea crește mai greu." />
                        </ScrollView>
                        <View style={{ marginTop: 8 }}>
                            <ComicButton label="Am înțeles, la treabă!" onPress={() => setShowInfo(false)} />
                        </View>
                    </View>
                </View>
            </Modal>

        </Screen>
    );
}

function HudChip({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
    return (
        <PressableScale onPress={onPress} haptic accessibilityLabel={label}>
            <View className="flex-row items-center" style={{ gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 }}>
                <Icon name={icon} size={15} color="#fff" />
                <Text className="font-sans-bold" style={{ fontSize: 12.5, color: '#fff' }}>{label}</Text>
            </View>
        </PressableScale>
    );
}

function SegTab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    return (
        <PressableScale onPress={onPress} haptic={false} accessibilityLabel={label} containerStyle={{ flex: 1 }}>
            <View style={{ paddingVertical: 11, borderRadius: radius.sm, backgroundColor: active ? colors.surface : 'transparent', alignItems: 'center', ...(active ? shadow.card : {}) }}>
                <Text className="font-sans-bold uppercase" style={{ fontSize: 13.5, color: active ? colors.ink : colors.muted, letterSpacing: 0.3 }}>{label}</Text>
            </View>
        </PressableScale>
    );
}

function InfoRow({ icon, color, title, text }: { icon: IconName; color: string; title: string; text: string }) {
    return (
        <View className="flex-row" style={{ gap: 12, marginBottom: 18 }}>
            <View style={{ width: 38, height: 38, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={icon} size={19} color={color} />
            </View>
            <View style={{ flex: 1 }}>
                <Text className="font-sans-bold" style={{ fontSize: 14.5, color: colors.ink, marginBottom: 2 }}>{title}</Text>
                <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, lineHeight: 20 }}>{text}</Text>
            </View>
        </View>
    );
}

function MissionCard({
    mission,
    heroAlias,
    isActive,
    onChange,
}: {
    mission: ServiceRequest;
    heroAlias?: string;
    isActive: boolean;
    onChange: (id: string, status: string) => void;
}) {
    const meta = missionStatusMeta(mission.status);
    const loc = useJobLocation(mission);
    const hasLocation = !!loc.coords || !!mission.address;
    const wazeTarget = loc.coords ? { lat: loc.coords.lat, lng: loc.coords.lng, address: mission.address } : { address: mission.address };

    const openChat = () =>
        router.push({
            pathname: '/chat/[id]',
            params: {
                id: `mission:${mission.id}`,
                name: mission.clientName,
                phone: mission.clientPhone || '',
                seed: mission.description || `Bună! Sunt ${mission.clientName}, am nevoie de ajutor.`,
            },
        });

    const openDetail = () => openMissionDetail(mission);

    // Acțiuni rapide la long-press (sheet nativ, stil Apple).
    const quickActions = () =>
        showActionSheet({
            title: mission.clientName,
            message: mission.address || undefined,
            actions: [
                { label: 'Vezi detalii misiune', onPress: openDetail },
                ...(mission.clientPhone ? [{ label: 'Sună clientul', onPress: () => Linking.openURL(`tel:${mission.clientPhone}`) }] : []),
                { label: 'Trimite mesaj', onPress: openChat },
                ...(hasLocation ? [{ label: 'Navighează (Waze)', onPress: () => navigateToJob(wazeTarget) }] : []),
            ],
        });

    return (
        <Card padded style={{ backgroundColor: meta.cardBg, borderColor: meta.cardBorder }}>
            {/* Info misiune (apăsabil → detaliu; long-press → acțiuni rapide) */}
            <PressableScale onPress={openDetail} onLongPress={quickActions} haptic={false} scaleTo={0.995} accessibilityLabel={`Detalii misiune ${mission.clientName}`}>
                <View>
                    {/* Status + dată */}
                    <View className="flex-row items-center justify-between" style={{ marginBottom: 12 }}>
                        <View style={{ backgroundColor: meta.bg, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 }}>
                            <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: meta.fg, letterSpacing: 0.4 }}>{meta.label}</Text>
                        </View>
                        <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft }}>{new Date(mission.date).toLocaleDateString('ro-RO')}</Text>
                    </View>

                    {/* Client */}
                    <Text className="font-heading" style={{ fontSize: 20, color: colors.ink }}>{mission.clientName}</Text>
                    {mission.address ? (
                        <View className="flex-row items-center" style={{ gap: 5, marginTop: 4 }}>
                            <Icon name="location" size={14} color={colors.muted} />
                            <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft, flex: 1 }} numberOfLines={1}>{mission.address}</Text>
                        </View>
                    ) : null}

                    {/* Descriere */}
                    <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 12, marginTop: 12 }}>
                        <Text className="font-sans" style={{ fontSize: 14, color: colors.ink, lineHeight: 21, fontStyle: 'italic' }}>"{mission.description}"</Text>
                    </View>

                    {/* Hint detaliu */}
                    <View className="flex-row items-center" style={{ gap: 4, marginTop: 10 }}>
                        <Text className="font-sans-bold" style={{ fontSize: 12.5, color: colors.navy }}>Vezi detalii, ETA și dosar</Text>
                        <Icon name="forward" size={14} color={colors.navy} />
                    </View>
                </View>
            </PressableScale>

            {/* Mini-hartă cu locația clientului (exactă sau geocodată din adresă; tap → harta nativă). */}
            {loc.coords ? (
                <View style={{ marginTop: 12 }}>
                    <LocationPreview lat={loc.coords.lat} lng={loc.coords.lng} label={mission.address || mission.clientName} height={130} />
                    {loc.approx ? (
                        <View className="flex-row items-center" style={{ gap: 4, marginTop: 6 }}>
                            <Icon name="location" size={12} color={colors.muted} />
                            <Text className="font-sans" style={{ fontSize: 11.5, color: colors.muted }}>Poziție aproximativă, după adresă</Text>
                        </View>
                    ) : null}
                </View>
            ) : loc.loading ? (
                <View style={{ marginTop: 12, height: 130, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color={colors.navy} />
                    <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft }}>Caut locația pe hartă…</Text>
                </View>
            ) : null}

            {/* Contact rapid */}
            <View className="flex-row" style={{ gap: 8, marginTop: 14 }}>
                <MiniAction icon="phone" label="Sună" color={colors.green} onPress={() => mission.clientPhone && Linking.openURL(`tel:${mission.clientPhone}`)} />
                <MiniAction icon="message" label="Mesaj" color={colors.navy} onPress={openChat} />
                {hasLocation && (
                    <MiniAction icon="location" label="Waze" color={colors.red} onPress={() => navigateToJob(wazeTarget)} />
                )}
            </View>

            {/* Acțiuni status — o singură familie de butoane (calme), nu Comic vs. outline amestecate */}
            {isActive && (
                <View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.hairline, gap: 10 }}>
                    {mission.status === 'PENDING' && (
                        <View className="flex-row" style={{ gap: 10 }}>
                            <Button label="Acceptă" variant="filled" tone={colors.green} icon="check" onPress={() => onChange(mission.id, 'ACCEPTED')} containerStyle={{ flex: 1 }} />
                            <Button label="Refuză" variant="secondary" tone={colors.inkSoft} onPress={() => onChange(mission.id, 'REJECTED')} haptic={false} containerStyle={{ flex: 1 }} />
                        </View>
                    )}
                    {mission.status === 'ACCEPTED' && (
                        <Button label="Am ajuns — începe (poză)" variant="filled" tone={colors.navy} icon="camera" onPress={() => onChange(mission.id, 'IN_PROGRESS')} />
                    )}
                    {mission.status === 'IN_PROGRESS' && (
                        <Button label="Misiune gata (poză finală)" variant="filled" tone={colors.green} icon="check" onPress={() => onChange(mission.id, 'COMPLETED')} />
                    )}
                </View>
            )}
        </Card>
    );
}

function MiniAction({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
    return (
        <PressableScale onPress={onPress} accessibilityLabel={label} containerStyle={{ flex: 1 }}>
            <View className="items-center justify-center" style={{ gap: 4, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
                <Icon name={icon} size={19} color={color} />
                <Text className="font-sans-bold" style={{ fontSize: 11.5, color: colors.inkSoft }}>{label}</Text>
            </View>
        </PressableScale>
    );
}
