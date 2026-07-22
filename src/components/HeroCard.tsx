import React from 'react';
import { View, Text, Linking } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Hero } from '../types';
import { Card, Tag, Stars } from './ui/Base';
import { Icon, categoryIcon } from './ui/Icon';
import { PressableScale } from './ui/Press';
import { showActionSheet } from '../utils/actionSheet';
import { colors } from '../theme/tokens';
import { optimizeImage } from '../utils/imageUrl';

const DEFAULT_AVATAR = 'https://super-fix.ro/revizie.png';

export function HeroCard({ hero }: { hero: Hero }) {
  const reviews = hero.reviews || [];
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const desc = hero.description?.trim() || 'Erou gata de acțiune.';

  const openProfile = () => router.push(`/hero/${hero.slug || hero.id}`);
  const openChat = () =>
    router.push({
      pathname: '/chat/[id]',
      params: { id: `hero:${hero.id}`, name: hero.alias, avatar: hero.avatarUrl || '', phone: hero.phone || '', subtitle: String(hero.category) },
    });

  // Acțiuni rapide la long-press (haptic + sheet nativ) — nu mai intri în profil pentru un telefon.
  const quickActions = () =>
    showActionSheet({
      title: hero.alias,
      message: `${hero.category} · ${hero.hourlyRate} RON/h`,
      actions: [
        { label: 'Vezi profilul', onPress: openProfile },
        ...(hero.phone ? [{ label: 'Sună', onPress: () => Linking.openURL(`tel:${hero.phone}`) }] : []),
        { label: 'Trimite mesaj', onPress: openChat },
      ],
    });

  return (
    <PressableScale
      onPress={openProfile}
      onLongPress={quickActions}
      scaleTo={0.985}
      accessibilityLabel={`${hero.alias}, ${hero.category}`}
    >
      <Card style={{ overflow: 'hidden' }}>
        {/* Imagine */}
        <View style={{ height: 168, backgroundColor: colors.surfaceAlt }}>
          <Image
            source={{ uri: optimizeImage(hero.avatarUrl || DEFAULT_AVATAR, { width: 700, crop: true }) }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={150}
          />
          <View style={{ position: 'absolute', top: 12, left: 12 }}>
            <Tag
              label={String(hero.category)}
              icon={categoryIcon(hero.category as string)}
              bg="rgba(255,255,255,0.94)"
              color={colors.navy}
            />
          </View>
          {reviews.length > 0 && (
            // Pill ALB (fix contrast: textul scorului e închis — pe fundal închis nu se citea).
            <View
              style={{ position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 }}
            >
              <Stars rating={avg} size={12} showValue />
            </View>
          )}
        </View>

        {/* Conținut */}
        <View style={{ padding: 16 }}>
          <View className="flex-row items-start justify-between" style={{ gap: 10 }}>
            <Text className="font-heading" numberOfLines={1} style={{ fontSize: 21, color: colors.ink, flex: 1 }}>
              {hero.alias}
            </Text>
            <Text className="font-heading" style={{ fontSize: 18, color: colors.red }}>
              {hero.hourlyRate}
              <Text className="font-sans" style={{ fontSize: 12, color: colors.inkSoft }}> RON/h</Text>
            </Text>
          </View>

          <Text className="font-sans" numberOfLines={2} style={{ fontSize: 13.5, color: colors.inkSoft, lineHeight: 19, marginTop: 6 }}>
            {desc}
          </Text>

          <View style={{ height: 1, backgroundColor: colors.hairline, marginVertical: 14 }} />

          <View className="flex-row items-center" style={{ gap: 18 }}>
            <Stat icon="shield" color={colors.green} text={`${hero.trustFactor}%`} label="încredere" />
            <Stat icon="trophy" color={colors.navy} text={String(hero.missionsCompleted)} label="misiuni" />
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Icon name="forward" size={20} color={colors.muted} />
            </View>
          </View>
        </View>
      </Card>
    </PressableScale>
  );
}

function Stat({ icon, color, text, label }: { icon: 'shield' | 'trophy'; color: string; text: string; label: string }) {
  return (
    <View className="flex-row items-center" style={{ gap: 6 }}>
      <Icon name={icon} size={16} color={color} />
      <Text className="font-sans-bold" style={{ fontSize: 14, color: colors.ink }}>
        {text}
      </Text>
      <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft }}>
        {label}
      </Text>
    </View>
  );
}
