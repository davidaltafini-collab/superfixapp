import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, FlatList, RefreshControl } from 'react-native';
import type { SearchBarCommands } from 'react-native-screens';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Screen } from '../../../components/ui/Screen';
import { Icon, categoryIcon } from '../../../components/ui/Icon';
import { PressableScale } from '../../../components/ui/Press';
import { Chip, Card } from '../../../components/ui/Base';
import { StaggerItem, useStaggerWindow } from '../../../components/ui/Stagger';
import { ComicButton } from '../../../components/ui/Comic';
import { EmptyState } from '../../../components/ui/EmptyState';
import { HeroListSkeleton } from '../../../components/ui/Skeleton';
import { HeroCard } from '../../../components/HeroCard';
import { OfflineBanner } from '../../../components/OfflineBanner';
import { RomaniaMap } from '../../../components/RomaniaMap';
import { searchHeroes } from '../../../services/dataService';
import { getItem } from '../../../services/storage';
import { Hero, JobCategory } from '../../../types';
import { getCountyName } from '../../../constants/zones';
import { colors, radius } from '../../../theme/tokens';

const PAGE_SIZE = 15;

export default function HeroesList() {
    const params = useLocalSearchParams<{ category?: string; focus?: string }>();

    const [heroes, setHeroes] = useState<Hero[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);

    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const listStagger = useStaggerWindow(!loading && heroes.length > 0);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(false);

    const [filterCategory, setFilterCategory] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [filterCounties, setFilterCounties] = useState<string[]>([]);
    const [allCategories, setAllCategories] = useState<string[]>([]);
    const [showMap, setShowMap] = useState(false);

    const reqIdRef = useRef(0);
    // null! : SearchBarProps.ref cere RefObject non-null; până se atașează bara, folosim `?.`.
    const searchRef = useRef<SearchBarCommands>(null!);

    // Preluare param categorie (din Home). Autofocus pe search = `autoFocus` pe bara nativă.
    useEffect(() => {
        if (params.category) setFilterCategory(String(params.category));
    }, [params.category]);

    // Tap pe căutarea din Acasă → deschidem search-ul nativ cu tastatura. `autoFocus` acționează
    // doar la PRIMA montare a tabului; când Eroi e deja montat, focusăm imperativ bara
    // (param `focus` = timestamp, deci mereu diferit). Mic delay: tranziția de tab întâi.
    useEffect(() => {
        if (!params.focus) return;
        const t = setTimeout(() => searchRef.current?.focus(), 320);
        return () => clearTimeout(t);
    }, [params.focus]);

    // Categoriile: enum-ul implicit + cele custom salvate de admin.
    useEffect(() => {
        (async () => {
            const defaultCats = Object.values(JobCategory);
            const stored = await getItem('superfix_full_categories');
            const customCats: string[] = stored ? JSON.parse(stored) : [];
            setAllCategories(Array.from(new Set([...defaultCats, ...customCats])).sort());
        })();
    }, []);

    // Debounce la search (300ms) ca să nu lovim API-ul la fiecare tastă.
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300);
        return () => clearTimeout(t);
    }, [searchTerm]);

    const fetchPage = useCallback(
        async (pageToLoad: number, replace: boolean, reqId: number) => {
            const { data, error: failed } = await searchHeroes({
                page: pageToLoad,
                limit: PAGE_SIZE,
                category: filterCategory,
                search: debouncedSearch,
                counties: filterCounties,
            });
            if (reqId !== reqIdRef.current) return;
            if (failed) {
                if (replace) {
                    setError(true);
                    setHeroes([]);
                }
                return;
            }
            const pageHeroes = Array.isArray(data.heroes) ? data.heroes : [];
            setError(false);
            setHasMore(Boolean(data.hasMore));
            setPage(data.page || pageToLoad);
            setTotal(typeof data.total === 'number' ? data.total : pageHeroes.length);
            setHeroes((prev) => {
                if (replace) return pageHeroes;
                const seen = new Set(prev.map((h) => h.id));
                return [...prev, ...pageHeroes.filter((h) => !seen.has(h.id))];
            });
        },
        [filterCategory, debouncedSearch, filterCounties]
    );

    useEffect(() => {
        const reqId = ++reqIdRef.current;
        setLoading(true);
        setError(false);
        setHasMore(true);
        fetchPage(1, true, reqId).finally(() => {
            if (reqId === reqIdRef.current) setLoading(false);
        });
    }, [fetchPage]);

    const loadMore = useCallback(() => {
        if (loading || loadingMore || !hasMore || heroes.length === 0) return;
        const reqId = reqIdRef.current;
        setLoadingMore(true);
        fetchPage(page + 1, false, reqId).finally(() => setLoadingMore(false));
    }, [loading, loadingMore, hasMore, heroes.length, page, fetchPage]);

    const retry = useCallback(() => {
        const reqId = ++reqIdRef.current;
        setLoading(true);
        setError(false);
        setHasMore(true);
        fetchPage(1, true, reqId).finally(() => {
            if (reqId === reqIdRef.current) setLoading(false);
        });
    }, [fetchPage]);

    // Pull-to-refresh: păstrează lista vizibilă, arată doar spinner-ul de refresh (nu skeleton).
    const onRefresh = useCallback(() => {
        const reqId = ++reqIdRef.current;
        setRefreshing(true);
        setError(false);
        setHasMore(true);
        fetchPage(1, true, reqId).finally(() => {
            if (reqId === reqIdRef.current) setRefreshing(false);
        });
    }, [fetchPage]);

    const toggleCounty = useCallback(
        (code: string) =>
            setFilterCounties((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code])),
        []
    );

    const resetFilters = useCallback(() => {
        setFilterCategory('ALL');
        setSearchTerm('');
        setFilterCounties([]);
    }, []);

    const listHeader = (
        <View style={{ paddingBottom: 4 }}>
            <OfflineBanner />

            {/* Search = bara NATIVĂ din header (UISearchController) — vezi Stack.Screen mai jos. */}

            {/* Filtru zonă — pliabil */}
            <PressableScale
                onPress={() => setShowMap((s) => !s)}
                haptic={false}
                accessibilityLabel="Filtru zonă"
            >
                <View
                    className="flex-row items-center justify-between bg-surface border border-line"
                    style={{ borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12 }}
                >
                    <View className="flex-row items-center" style={{ gap: 8 }}>
                        <Icon name="location" size={18} color={colors.red} />
                        <Text className="font-sans-bold" style={{ fontSize: 14, color: colors.ink }}>
                            {filterCounties.length > 0
                                ? `${filterCounties.length} ${filterCounties.length === 1 ? 'județ selectat' : 'județe selectate'}`
                                : 'Filtrează după zonă'}
                        </Text>
                    </View>
                    <Icon name={showMap ? 'back' : 'forward'} size={18} color={colors.muted} />
                </View>
            </PressableScale>

            {/* Județe selectate (chips), vizibile și când harta e închisă */}
            {filterCounties.length > 0 && (
                <View className="flex-row flex-wrap" style={{ gap: 8, marginTop: 10 }}>
                    {filterCounties.map((code) => (
                        // Pill translucid SUBTIL (negru ~18%, cerut de user): destul cât să separe
                        // scrisul de fundal, fără să fie o pastilă opacă.
                        <Pressable
                            key={code}
                            onPress={() => toggleCounty(code)}
                            className="flex-row items-center"
                            style={({ pressed }) => ({ backgroundColor: 'rgba(11,15,22,0.18)', borderRadius: radius.pill, paddingLeft: 11, paddingRight: 7, paddingVertical: 5, gap: 5, minHeight: 34, opacity: pressed ? 0.6 : 1 })}
                        >
                            <Text className="font-sans-bold" style={{ fontSize: 12, color: colors.ink }}>{getCountyName(code)}</Text>
                            <Icon name="close" size={13} color={colors.inkSoft} />
                        </Pressable>
                    ))}
                    <Pressable onPress={() => setFilterCounties([])} className="flex-row items-center" style={({ pressed }) => ({ paddingVertical: 6, paddingHorizontal: 6, gap: 4, minHeight: 44, opacity: pressed ? 0.55 : 1 })}>
                        <Icon name="trash" size={14} color={colors.inkSoft} />
                        <Text className="font-sans-bold" style={{ fontSize: 12.5, color: colors.inkSoft }}>Șterge</Text>
                    </Pressable>
                </View>
            )}

            {showMap && (
                <Card style={{ marginTop: 10 }} padded>
                    <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginBottom: 10 }}>
                        Apasă pe județele unde ai nevoie de ajutor.
                    </Text>
                    <RomaniaMap value={filterCounties} onToggle={toggleCounty} />
                </Card>
            )}

            {/* Categorii */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: 16 }}
                contentContainerStyle={{ gap: 8, paddingRight: 8 }}
                keyboardShouldPersistTaps="handled"
            >
                <Chip
                    label="Toți"
                    active={filterCategory === 'ALL'}
                    activeBg={colors.navy}
                    onPress={() => setFilterCategory('ALL')}
                />
                {allCategories.map((cat) => (
                    <Chip
                        key={cat}
                        label={cat}
                        icon={categoryIcon(cat)}
                        active={filterCategory === cat}
                        activeBg={colors.red}
                        onPress={() => setFilterCategory(cat)}
                    />
                ))}
            </ScrollView>

            {/* Contor rezultate */}
            {!loading && !error && (
                <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 14, marginBottom: 2 }}>
                    {total} {total === 1 ? 'erou disponibil' : 'eroi disponibili'}
                </Text>
            )}
        </View>
    );

    return (
        <Screen>
            {/* Header NATIV: large title care se comprimă + search bar de sistem (Apple-style). */}
            <Stack.Screen
                options={{
                    title: 'Eroi',
                    headerSearchBarOptions: {
                        ref: searchRef,
                        placeholder: 'Caută erou (nume, alias)…',
                        cancelButtonText: 'Anulează',
                        hideWhenScrolling: false,
                        autoFocus: !!params.focus,
                        tintColor: colors.red,
                        autoCapitalize: 'none',
                        onChangeText: (e) => setSearchTerm(e.nativeEvent.text),
                    },
                }}
            />
            <FlatList
                data={heroes}
                keyExtractor={(item) => item.id}
                contentInsetAdjustmentBehavior="automatic"
                renderItem={({ item, index }) => (
                    <StaggerItem index={index} enabled={listStagger}>
                        <HeroCard hero={item} />
                    </StaggerItem>
                )}
                ListHeaderComponent={listHeader}
                contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
                ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
                keyboardShouldPersistTaps="handled"
                onEndReached={loadMore}
                onEndReachedThreshold={0.6}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} colors={[colors.red]} />}
                ListFooterComponent={
                    loadingMore ? <ActivityIndicator color={colors.red} style={{ marginTop: 20 }} /> : null
                }
                ListEmptyComponent={
                    loading ? (
                        <HeroListSkeleton count={4} />
                    ) : error ? (
                        <Card padded style={{ marginTop: 16, alignItems: 'center', paddingVertical: 32 }}>
                            <Icon name="offline" size={40} color={colors.muted} />
                            <Text className="font-heading uppercase" style={{ fontSize: 18, color: colors.ink, marginTop: 12, textAlign: 'center' }}>
                                Nu am putut încărca eroii
                            </Text>
                            <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, textAlign: 'center', marginTop: 6, marginBottom: 18 }}>
                                Verifică conexiunea la internet și încearcă din nou.
                            </Text>
                            <ComicButton label="Reîncearcă" icon="refresh" onPress={retry} />
                        </Card>
                    ) : (
                        <EmptyState
                            title="Niciun erou găsit"
                            subtitle="Nu avem eroi care să corespundă criteriilor tale. Încearcă altă zonă sau categorie."
                            actionLabel="Resetează căutarea"
                            actionIcon="refresh"
                            onAction={resetFilters}
                            style={{ marginTop: 8 }}
                        />
                    )
                }
            />
        </Screen>
    );
}
