import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Linking, Alert, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Header } from '../../components/ui/Header';
import { Icon } from '../../components/ui/Icon';
import { Card, Button } from '../../components/ui/Base';
import { ComicButton } from '../../components/ui/Comic';
import { PressableScale } from '../../components/ui/Press';
import { LocationPreview } from '../../components/ui/LocationPreview';
import { WorkLog } from '../../components/mission/WorkLog';
import { useJobLocation } from '../../hooks/useJobLocation';
import { getRouteETA, formatDuration, RouteETA } from '../../utils/eta';
import { navigateToJob } from '../../utils/navApps';
import { watchLocation, getCurrentLocation, LocationWatcher } from '../../utils/location';
import { notifyError } from '../../utils/haptics';
import { missionStatusMeta } from '../../constants/missionStatus';
import { colors, radius } from '../../theme/tokens';

export default function MissionDetail() {
    const p = useLocalSearchParams<{
        id: string;
        clientName?: string;
        clientPhone?: string;
        description?: string;
        address?: string;
        lat?: string;
        lng?: string;
        status?: string;
        date?: string;
    }>();

    const missionId = String(p.id);
    const clientName = p.clientName ? String(p.clientName) : 'Client';
    const clientPhone = p.clientPhone ? String(p.clientPhone) : '';
    const description = p.description ? String(p.description) : '';
    const address = p.address ? String(p.address) : '';
    const rawLat = p.lat ? Number(p.lat) : NaN;
    const rawLng = p.lng ? Number(p.lng) : NaN;
    const status = p.status ? String(p.status) : 'PENDING';
    const meta = missionStatusMeta(status);

    // Locație rezolvată: coordonate exacte de la client, altfel geocodate din adresă (keyless).
    const loc = useJobLocation({
        lat: Number.isFinite(rawLat) ? rawLat : undefined,
        lng: Number.isFinite(rawLng) ? rawLng : undefined,
        address,
    });
    const coords = loc.coords;

    // ETA live
    const [eta, setEta] = useState<RouteETA | null>(null);
    const [etaLoading, setEtaLoading] = useState(false);
    const [watching, setWatching] = useState(false);
    const watcherRef = useRef<LocationWatcher | null>(null);

    const computeEta = useCallback(
        async (from: { lat: number; lng: number }) => {
            if (!coords) return;
            setEtaLoading(true);
            const r = await getRouteETA(from, coords);
            setEta(r);
            setEtaLoading(false);
        },
        [coords]
    );

    // ETA inițial (o citire) când avem coordonatele destinației.
    useEffect(() => {
        if (!coords) return;
        let alive = true;
        (async () => {
            const cur = await getCurrentLocation();
            if (alive && cur.ok) computeEta({ lat: cur.location.lat, lng: cur.location.lng });
        })();
        return () => {
            alive = false;
        };
    }, [coords, computeEta]);

    useEffect(() => () => watcherRef.current?.remove(), []);

    const toggleLive = async () => {
        if (watching) {
            watcherRef.current?.remove();
            watcherRef.current = null;
            setWatching(false);
            return;
        }
        setWatching(true);
        const cur = await getCurrentLocation();
        if (cur.ok) computeEta({ lat: cur.location.lat, lng: cur.location.lng });
        watcherRef.current = await watchLocation(
            (l) => computeEta(l),
            () => {
                setWatching(false);
                notifyError();
                Alert.alert('Locație', 'Activează locația (GPS) și permite accesul ca să urmărim ETA.');
            }
        );
    };

    const openChat = () =>
        router.push({
            pathname: '/chat/[id]',
            params: {
                id: `mission:${missionId}`,
                name: clientName,
                phone: clientPhone,
                seed: description || `Bună! Sunt ${clientName}, am nevoie de ajutor.`,
            },
        });

    return (
        <Screen>
            <Header title="Misiune" back onBack={() => router.back()} />
            {/* Tastatură: insets native (iOS) în loc de KeyboardAvoidingView — fără „golul alb"
                și fără compozitor blocat sub tastatură. Android: windowSoftInputMode resize. */}
            <ScrollView
                contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                automaticallyAdjustKeyboardInsets
            >
                    {/* Antet misiune */}
                    <View>
                        <View className="flex-row items-center justify-between" style={{ marginBottom: 8 }}>
                            {/* Badge-ul de status doar când ÎL ȘTIM (din portal); din chat vine fără → nu ghicim. */}
                            {p.status ? (
                                <View style={{ backgroundColor: meta.bg, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 }}>
                                    <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: meta.fg, letterSpacing: 0.4 }}>{meta.label}</Text>
                                </View>
                            ) : (
                                <View />
                            )}
                            {p.date ? <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft }}>{new Date(String(p.date)).toLocaleDateString('ro-RO')}</Text> : null}
                        </View>
                        <Text className="font-heading" style={{ fontSize: 24, color: colors.ink }}>{clientName}</Text>
                        {address ? (
                            <View className="flex-row items-center" style={{ gap: 5, marginTop: 4 }}>
                                <Icon name="location" size={14} color={colors.muted} />
                                <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, flex: 1 }}>{address}</Text>
                            </View>
                        ) : null}
                    </View>

                    {/* CARD TRASEU (stil Bolt): hartă mare + ETA proeminent + navighează */}
                    <TripCard
                        coords={coords}
                        loading={loc.loading}
                        approx={loc.approx}
                        address={address}
                        clientName={clientName}
                        eta={eta}
                        etaLoading={etaLoading}
                        watching={watching}
                        onToggleLive={toggleLive}
                        onNavigate={() => navigateToJob(coords ? { lat: coords.lat, lng: coords.lng, address } : { address })}
                    />

                    {/* Contact rapid */}
                    <View className="flex-row" style={{ gap: 10 }}>
                        <Button label="Sună" variant="secondary" tone={colors.green} icon="phone" onPress={() => clientPhone && Linking.openURL(`tel:${clientPhone}`)} disabled={!clientPhone} containerStyle={{ flex: 1 }} />
                        <Button label="Mesaj" variant="secondary" tone={colors.navy} icon="message" onPress={openChat} containerStyle={{ flex: 1 }} />
                    </View>

                    {/* Problema */}
                    {description ? (
                        <Card padded>
                            <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.5, marginBottom: 8 }}>Problema</Text>
                            <Text className="font-sans" style={{ fontSize: 14.5, color: colors.ink, lineHeight: 22 }}>{description}</Text>
                        </Card>
                    ) : null}

                    {/* JURNAL LUCRARE */}
                    <Card padded>
                        <Text className="font-heading uppercase" style={{ fontSize: 16, color: colors.ink }}>Jurnal lucrare</Text>
                        <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 2, marginBottom: 14 }}>
                            Notează pașii și pune poze de la lucrare (se salvează pe telefon).
                        </Text>
                        <WorkLog missionId={missionId} clientName={clientName} clientPhone={clientPhone} />
                    </Card>
            </ScrollView>
        </Screen>
    );
}

function TripCard({
    coords,
    loading,
    approx,
    address,
    clientName,
    eta,
    etaLoading,
    watching,
    onToggleLive,
    onNavigate,
}: {
    coords: { lat: number; lng: number } | null;
    loading: boolean;
    approx: boolean;
    address: string;
    clientName: string;
    eta: RouteETA | null;
    etaLoading: boolean;
    watching: boolean;
    onToggleLive: () => void;
    onNavigate: () => void;
}) {
    // Fără nicio locație (nici coordonate, nici adresă rezolvabilă)
    if (!coords && !loading) {
        return (
            <Card padded>
                <View className="flex-row items-center" style={{ gap: 10 }}>
                    <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="map" size={20} color={colors.muted} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text className="font-sans-bold" style={{ fontSize: 14, color: colors.ink }}>Fără locație</Text>
                        <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 1 }}>
                            {address ? 'Nu am găsit adresa pe hartă. Sună clientul pentru detalii.' : 'Această cerere nu are adresă. Sună clientul.'}
                        </Text>
                    </View>
                </View>
                {address ? (
                    <View style={{ marginTop: 12 }}>
                        <ComicButton label="Caută în Waze" icon="navigate" color="bg-super-blue" onPress={onNavigate} />
                    </View>
                ) : null}
            </Card>
        );
    }

    return (
        <Card style={{ overflow: 'hidden' }}>
            {/* Hartă mare */}
            {coords ? (
                <LocationPreview lat={coords.lat} lng={coords.lng} label={address || clientName} height={188} rounded={0} />
            ) : (
                <View style={{ height: 188, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color={colors.navy} />
                    <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft }}>Caut locația pe hartă…</Text>
                </View>
            )}

            {/* Bandă ETA + navighează */}
            <View style={{ padding: 16, gap: 14 }}>
                <View className="flex-row items-center" style={{ gap: 12 }}>
                    <View style={{ width: 46, height: 46, borderRadius: radius.md, backgroundColor: 'rgba(30,51,87,0.08)', alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="car" size={22} color={colors.navy} />
                    </View>
                    <View style={{ flex: 1 }}>
                        {etaLoading && !eta ? (
                            <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft }}>Calculez timpul până la client…</Text>
                        ) : eta ? (
                            <>
                                <Text className="font-heading" style={{ fontSize: 22, color: colors.ink }}>
                                    {formatDuration(eta.durationMin)} <Text style={{ fontSize: 15, color: colors.inkSoft }}>· {eta.distanceKm} km</Text>
                                </Text>
                                <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft, marginTop: 1 }}>
                                    {eta.approx ? 'estimare în linie dreaptă' : 'timp de mers cu mașina'}{watching ? ' · live' : ''}
                                    {approx ? ' · adresă aproximativă' : ''}
                                </Text>
                            </>
                        ) : (
                            <>
                                <Text className="font-sans-bold" style={{ fontSize: 15, color: colors.ink }}>Pornește urmărirea live</Text>
                                <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft, marginTop: 1 }}>Ca să vezi cât faci până la client.</Text>
                            </>
                        )}
                    </View>
                    <PressableScale onPress={onToggleLive} haptic accessibilityLabel={watching ? 'Oprește urmărirea' : 'Pornește urmărirea'}>
                        <View className="flex-row items-center" style={{ gap: 6, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: watching ? 'rgba(224,57,76,0.10)' : colors.surfaceAlt, borderWidth: 1, borderColor: watching ? colors.red : colors.line }}>
                            {watching && <ActivityIndicator size="small" color={colors.red} />}
                            <Text className="font-sans-bold" style={{ fontSize: 13, color: watching ? colors.red : colors.navy }}>{watching ? 'Oprește' : 'Live'}</Text>
                        </View>
                    </PressableScale>
                </View>
                <ComicButton label="Navighează (Waze)" icon="navigate" color="bg-super-blue" onPress={onNavigate} />
            </View>
        </Card>
    );
}
