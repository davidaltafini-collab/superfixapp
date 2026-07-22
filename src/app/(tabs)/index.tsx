import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, FlatList, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Icon, categoryIcon } from '../../components/ui/Icon';
import { PressableScale } from '../../components/ui/Press';
import { StaggerItem, useStaggerWindow } from '../../components/ui/Stagger';
import { Card, Tag, Stars, SectionHeader } from '../../components/ui/Base';
import { RailCardSkeleton } from '../../components/ui/Skeleton';
import { ComicShadow, ComicButton, Halftone } from '../../components/ui/Comic';
import { Logo } from '../../components/ui/Logo';
import { OfflineBanner } from '../../components/OfflineBanner';
import { Image } from 'expo-image';
import { searchHeroes } from '../../services/dataService';
import { Hero, JobCategory } from '../../types';
import { colors, radius, shadow } from '../../theme/tokens';
import { optimizeImage } from '../../utils/imageUrl';

const DEFAULT_AVATAR = 'https://super-fix.ro/revizie.png';
const CATEGORIES = Object.values(JobCategory);

export default function Home() {
  const insets = useSafeAreaInsets();
  const [topHeroes, setTopHeroes] = useState<Hero[]>([]);
  const [loadingTop, setLoadingTop] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const railStagger = useStaggerWindow(!loadingTop && topHeroes.length > 0);

  const load = useCallback(async () => {
    const { data } = await searchHeroes({ page: 1, limit: 8 });
    setTopHeroes(Array.isArray(data.heroes) ? data.heroes : []);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      await load();
      if (alive) setLoadingTop(false);
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return (
    <Screen>
      <View style={{ paddingTop: insets.top }}>
        <OfflineBanner />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 28 }}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} colors={[colors.red]} />}
      >
        {/* Brand + prompt — centrat, cu emblema deasupra */}
        <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
          <View style={{ alignItems: 'center' }}>
            <Logo size={60} />
            <Text className="font-heading uppercase" style={{ fontSize: 32, color: colors.ink, lineHeight: 42, textAlign: 'center', marginTop: 14 }}>
              Cheamă un <Text style={{ color: colors.red }}>erou</Text>
            </Text>
            <Text className="font-sans" style={{ fontSize: 15, color: colors.inkSoft, marginTop: 4, textAlign: 'center', maxWidth: 300 }}>
              Meseriași de încredere, evaluați, gata de misiune.
            </Text>
          </View>

          {/* Căutare (tappable → lista de eroi, cu search-ul nativ deschis).
              `focus` = timestamp: mereu altă valoare, ca Eroi să re-focuseze și când tabul e deja montat. */}
          <PressableScale onPress={() => router.push(`/heroes?focus=${Date.now()}`)} haptic={false} accessibilityLabel="Caută un erou" containerStyle={{ alignSelf: 'stretch' }}>
            <View
              className="flex-row items-center bg-surface border border-line"
              style={{ marginTop: 20, borderRadius: radius.md, paddingHorizontal: 14, height: 52, ...shadow.card }}
            >
              <Icon name="search" size={20} color={colors.muted} />
              <Text className="font-sans" style={{ marginLeft: 10, fontSize: 15, color: colors.muted }}>
                Caută un erou sau o problemă...
              </Text>
            </View>
          </PressableScale>
        </View>

        {/* Categorii */}
        <View style={{ paddingHorizontal: 20, marginTop: 28 }}>
          <SectionHeader title="Pe ce ai nevoie?" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
            {CATEGORIES.map((cat) => (
              <CategoryTile key={cat} label={cat} />
            ))}
          </View>
        </View>

        {/* Eroi de top */}
        <View style={{ marginTop: 30 }}>
          <View style={{ paddingHorizontal: 20 }}>
            <SectionHeader title="Eroi de top" actionLabel="Vezi toți" onAction={() => router.push('/heroes')} />
          </View>
          {loadingTop ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}>
              {[0, 1, 2].map((i) => (
                <RailCardSkeleton key={i} />
              ))}
            </ScrollView>
          ) : topHeroes.length === 0 ? (
            <Text className="font-sans" style={{ paddingHorizontal: 20, color: colors.inkSoft }}>
              Momentan nu sunt eroi disponibili.
            </Text>
          ) : (
            <FlatList
              data={topHeroes}
              keyExtractor={(h) => h.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }}
              renderItem={({ item, index }) => (
                <StaggerItem index={index} enabled={railStagger}>
                  <RailCard hero={item} />
                </StaggerItem>
              )}
            />
          )}
        </View>

        {/* Bandă recrutare — momentul „semnătură" comic */}
        <View style={{ paddingHorizontal: 20, marginTop: 34 }}>
          <ComicShadow offset={6} style={{ transform: [{ rotate: '-1deg' }] }}>
            <View className="bg-super-blue border-4 border-black" style={{ padding: 22, overflow: 'hidden' }}>
              <Halftone />
              <Text className="font-heading uppercase text-white" style={{ fontSize: 22, lineHeight: 26 }}>
                Ești meseriaș cu{'\n'}puteri speciale?
              </Text>
              <Text className="font-sans text-white/80" style={{ fontSize: 14, marginTop: 8, marginBottom: 18 }}>
                Intră în echipă, primești misiuni din zona ta și îți construiești reputația.
              </Text>
              <ComicButton
                label="Înscrie-te în echipă"
                color="bg-comic-yellow"
                textColor="text-black"
                icon="shield"
                iconColor={colors.ink}
                onPress={() => router.push('/register')}
              />
            </View>
          </ComicShadow>
        </View>
      </ScrollView>
    </Screen>
  );
}

function CategoryTile({ label }: { label: string }) {
  return (
    <PressableScale
      onPress={() => router.push(`/heroes?category=${encodeURIComponent(label)}`)}
      accessibilityLabel={label}
      containerStyle={{ width: '23.5%' }}
    >
      <View
        className="bg-surface border border-line items-center"
        style={{ borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 4, ...shadow.card }}
      >
        <View
          style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 7 }}
        >
          <Icon name={categoryIcon(label)} size={22} color={colors.navy} />
        </View>
        <Text className="font-sans-bold" numberOfLines={1} style={{ fontSize: 10.5, color: colors.ink }}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}

function RailCard({ hero }: { hero: Hero }) {
  const reviews = hero.reviews || [];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  return (
    <PressableScale
      onPress={() => router.push(`/hero/${hero.slug || hero.id}`)}
      accessibilityLabel={hero.alias}
    >
      <Card style={{ width: 168, overflow: 'hidden' }}>
        <View style={{ height: 112, backgroundColor: colors.surfaceAlt }}>
          <Image
            source={{ uri: optimizeImage(hero.avatarUrl || DEFAULT_AVATAR, { width: 400, crop: true }) }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={150}
          />
          <View style={{ position: 'absolute', top: 8, left: 8 }}>
            <Tag label={String(hero.category)} icon={categoryIcon(hero.category as string)} bg="rgba(255,255,255,0.92)" color={colors.navy} />
          </View>
        </View>
        <View style={{ padding: 12 }}>
          <Text className="font-heading" numberOfLines={1} style={{ fontSize: 17, color: colors.ink }}>
            {hero.alias}
          </Text>
          <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Stars rating={avg} count={reviews.length} size={13} />
          </View>
          <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icon name="shield" size={14} color={colors.green} />
            <Text className="font-sans-bold" style={{ fontSize: 12.5, color: colors.inkSoft }}>
              {hero.trustFactor}% încredere
            </Text>
          </View>
          <Text className="font-heading" style={{ fontSize: 16, color: colors.red, marginTop: 8 }}>
            {hero.hourlyRate} RON<Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft }}>/h</Text>
          </Text>
        </View>
      </Card>
    </PressableScale>
  );
}
