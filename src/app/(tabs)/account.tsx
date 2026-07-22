import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Linking, Pressable, Modal, ActivityIndicator, Alert, Share } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Screen } from '../../components/ui/Screen';
import { Header } from '../../components/ui/Header';
import { Logo } from '../../components/ui/Logo';
import { Icon, IconName } from '../../components/ui/Icon';
import { PressableScale } from '../../components/ui/Press';
import { Card, IconButton, Button } from '../../components/ui/Base';
import { ComicButton } from '../../components/ui/Comic';
import { SubscriptionPanel } from '../../components/SubscriptionPanel';
import { logoutUser, deleteMyAccount } from '../../services/dataService';
import { unregisterPushToken } from '../../services/push';
import { getRole, getHeroId } from '../../services/storage';
import { refreshRole } from '../../services/authState';
import { unreadCount } from '../../services/notifications';
import { notifySuccess, notifyError } from '../../utils/haptics';
import { COMPANY } from '../../config/company';
import { colors, radius } from '../../theme/tokens';
import { getReferralSummary, ReferralSummary } from '../../services/referrals';

export default function Account() {
  const [role, setRole] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [unread, setUnread] = useState(0);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [referral, setReferral] = useState<ReferralSummary | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const [r, u] = await Promise.all([getRole(), unreadCount()]);
        const referralData = r === 'HERO' ? await getReferralSummary() : null;
        if (alive) {
          setRole(r);
          setUnread(u);
          setReferral(referralData);
          setReady(true);
        }
      })();
      return () => {
        alive = false;
      };
    }, [])
  );

  const logout = async () => {
    if (isHero) await unregisterPushToken();
    await logoutUser();
    setRole(null);
    await refreshRole(); // sincronizează bara (mod erou → client)
  };

  const openHeroProfile = async () => {
    const id = await getHeroId();
    if (!id) {
      Alert.alert('Profil indisponibil', 'Nu am putut identifica profilul tău. Deloghează-te și intră din nou.');
      return;
    }
    router.push('/onboarding');
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    const ok = await deleteMyAccount();
    setDeleting(false);
    setShowDelete(false);
    if (ok) {
      notifySuccess();
      setRole(null);
      await refreshRole(); // revine la bara de client
      Alert.alert('Cont șters', 'Contul tău și toate datele asociate au fost șterse definitiv.');
    } else {
      notifyError();
      Alert.alert('Eroare', 'Nu am putut șterge contul. Verifică conexiunea și încearcă din nou.');
    }
  };

  const isHero = role === 'HERO';
  const isAdmin = role === 'ADMIN';

  const shareReferral = async () => {
    if (!referral) return;
    await Share.share({
      message: `Intră în liga Superfix cu invitația mea ${referral.code}. Primești ${referral.inviteeFreeMonths} luni gratuite după verificarea cardului: ${referral.shareUrl}`,
      url: referral.shareUrl,
    });
  };
  const isClient = role === 'CLIENT';

  return (
    <Screen>
      <Header
        title="Cont"
        right={isHero || isAdmin || isClient ? <IconButton name="logout" onPress={logout} accessibilityLabel="Deconectează-te" /> : undefined}
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} contentInsetAdjustmentBehavior="automatic">
        {/* Emblemă brand (long-press ≈800ms = intrare secretă Admin) */}
        <Pressable
          onLongPress={() => router.push('/admin')}
          delayLongPress={800}
          accessibilityLabel="Superfix"
          style={{ alignItems: 'center', marginTop: 6, marginBottom: 18 }}
        >
          <Logo size={84} />
          <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, marginTop: 8 }}>
            Echipa ta de eroi locali.
          </Text>
        </Pressable>

        {/* Contul meu — notificări (toți) + datele clientului (cine cheamă eroi). */}
        {ready && (
          <View style={{ marginBottom: 22 }}>
            <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 }}>
              Contul meu
            </Text>
            <Card>
              <Row
                icon="tab-notifications-on"
                label="Notificări"
                sub={unread > 0 ? `${unread} necitite` : 'Cereri, mesaje și noutăți'}
                badge={unread}
                onPress={() => router.push('/notifications')}
                last={isAdmin}
              />
              {isHero && (
                <>
                  <Divider />
                  <Row icon="tab-account-on" label="Profilul meu de erou" sub="Poză, descriere, zone de acțiune, tarif" onPress={openHeroProfile} last />
                </>
              )}
              {!isHero && !isAdmin && (
                <>
                  <Divider />
                  <Row
                    icon="tab-account-on"
                    label="Profilul meu"
                    sub={isClient ? 'Cont conectat · date sincronizate' : 'Intră în cont sau salvează date local'}
                    onPress={() => router.push('/profile')}
                    last
                  />
                </>
              )}
            </Card>
          </View>
        )}

        {/* EROU: listarea și abonamentul locuiesc AICI (nu în portal) — activare/anulare/promo. */}
        {ready && isHero && (
          <View style={{ marginBottom: 22 }}>
            <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 }}>
              Invită un prieten
            </Text>
            <Card padded>
              <Text className="font-heading uppercase" style={{ fontSize: 18, color: colors.ink }}>Codul tău: {referral?.code || 'Se încarcă'}</Text>
              <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, marginTop: 6, lineHeight: 20 }}>
                Prietenul primește {referral?.inviteeFreeMonths ?? 12} luni gratuite. Tu primești {referral?.inviterRewardMonths ?? 1} lună la fiecare {referral?.threshold ?? 5} conturi aprobate și cu card verificat.
              </Text>
              {referral ? (
                <>
                  <Text className="font-sans-bold" style={{ fontSize: 13, color: colors.navy, marginTop: 12, marginBottom: 10 }}>
                    {referral.qualified} validați · {referral.progress}/{referral.threshold} până la următoarea lună
                  </Text>
                  <Button label="Trimite invitația" variant="secondary" tone={colors.navy} icon="tab-heroes-on" onPress={shareReferral} haptic={false} />
                </>
              ) : null}
            </Card>
          </View>
        )}

        {ready && isHero && (
          <View style={{ marginBottom: 22 }}>
            <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 }}>
              Listare și abonament
            </Text>
            <SubscriptionPanel onChanged={() => {}} />
          </View>
        )}

        {!ready ? null : isHero ? null : isAdmin ? (
          <Card padded>
            <Text className="font-heading uppercase" style={{ fontSize: 18, color: colors.ink }}>Panou administrare</Text>
            <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, marginTop: 4, marginBottom: 16 }}>
              Ești autentificat ca administrator.
            </Text>
            <ComicButton label="Deschide panoul" icon="tab-admin-on" color="bg-super-blue" onPress={() => router.push('/admin')} />
          </Card>
        ) : (
          <Card padded>
            <Text className="font-heading uppercase" style={{ fontSize: 18, color: colors.ink }}>Ești meseriaș?</Text>
            <Text className="font-sans" style={{ fontSize: 13.5, color: colors.inkSoft, marginTop: 4, marginBottom: 16 }}>
              Intră în liga Superfix: primești misiuni din zona ta și îți construiești reputația.
            </Text>
            <ComicButton label="Intră în portal" icon="tab-portal-on" onPress={() => router.push('/portal')} />
            <Button label="Devino erou" variant="secondary" tone={colors.navy} icon="spark" onPress={() => router.push('/register')} haptic={false} containerStyle={{ marginTop: 12 }} />
          </Card>
        )}

        {/* Linkuri */}
        <View style={{ marginTop: 22 }}>
          <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 }}>
            Informații
          </Text>
          <Card>
            <Row icon="doc" label="Termeni și condiții" onPress={() => router.push('/legal/terms')} />
            <Divider />
            <Row icon="privacy" label="Politica de confidențialitate" onPress={() => router.push('/legal/privacy')} />
            <Divider />
            <Row icon="settings" label="Politica de cookies" onPress={() => router.push('/legal/cookies')} />
            <Divider />
            <Row icon="shield" label="GDPR: drepturile tale" onPress={() => router.push('/legal/gdpr')} />
            <Divider />
            <Row icon="message" label="Contact" sub={COMPANY.supportEmail} onPress={() => Linking.openURL(`mailto:${COMPANY.supportEmail}`)} last />
          </Card>
        </View>

        {/* Zonă periculoasă — doar erou, la coada paginii (mutată din portal). */}
        {ready && isHero && (
          <View style={{ marginTop: 22 }}>
            <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 }}>
              Setări cont
            </Text>
            <Card padded>
              <Text className="font-sans-bold" style={{ fontSize: 14.5, color: colors.ink }}>Șterge contul</Text>
              <Text className="font-sans" style={{ fontSize: 13, color: colors.inkSoft, marginTop: 4, marginBottom: 14, lineHeight: 19 }}>
                Definitiv. Profilul, misiunile și recenziile dispar și nu pot fi recuperate.
              </Text>
              <Button label="Șterge contul definitiv" variant="destructive" icon="trash" onPress={() => setShowDelete(true)} haptic={false} />
            </Card>
          </View>
        )}

        <Text className="font-sans" style={{ fontSize: 11.5, color: colors.inkSoft, textAlign: 'center', marginTop: 22 }}>
          © {new Date().getFullYear()} {COMPANY.legalName}
        </Text>
      </ScrollView>

      {/* Confirmare ștergere cont */}
      <Modal visible={showDelete} transparent animationType="fade" onRequestClose={() => !deleting && setShowDelete(false)}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Card padded style={{ width: '100%', maxWidth: 380 }}>
            <View style={{ alignItems: 'center', marginBottom: 4 }}>
              <View style={{ width: 64, height: 64, borderRadius: radius.pill, backgroundColor: 'rgba(224,57,76,0.10)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="alert" size={34} color={colors.red} />
              </View>
            </View>
            <Text className="font-heading uppercase" style={{ fontSize: 20, color: colors.ink, textAlign: 'center', marginTop: 10, marginBottom: 8 }}>Ștergi contul?</Text>
            <Text className="font-sans" style={{ fontSize: 14, color: colors.inkSoft, textAlign: 'center', lineHeight: 21, marginBottom: 18 }}>
              Definitiv. Dispar profilul, misiunile, pozele și recenziile. Dacă ai abonament activ, se oprește.
            </Text>
            {deleting ? (
              <ActivityIndicator size="large" color={colors.red} />
            ) : (
              <>
                <ComicButton label="Șterge definitiv" icon="trash" color="bg-super-red" onPress={handleDeleteAccount} />
                <Button label="Anulează" variant="ghost" onPress={() => setShowDelete(false)} haptic={false} style={{ marginTop: 4 }} />
              </>
            )}
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

function Row({
  icon,
  label,
  sub,
  onPress,
  last = false,
  badge = 0,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  onPress: () => void;
  last?: boolean;
  badge?: number;
}) {
  return (
    <PressableScale onPress={onPress} haptic={false} scaleTo={0.99} accessibilityLabel={label}>
      <View className="flex-row items-center" style={{ paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}>
        <View style={{ width: 34, height: 34, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={17} color={colors.navy} />
        </View>
        <View style={{ flex: 1 }}>
          <Text className="font-sans-bold" style={{ fontSize: 14.5, color: colors.ink }}>{label}</Text>
          {sub ? <Text className="font-sans" style={{ fontSize: 12.5, color: colors.inkSoft, marginTop: 1 }}>{sub}</Text> : null}
        </View>
        {badge > 0 ? (
          <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, marginRight: 4 }}>
            <Text className="font-sans-bold" style={{ fontSize: 11.5, color: '#fff' }}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        ) : null}
        <Icon name="forward" size={18} color={colors.muted} />
      </View>
    </PressableScale>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.hairline, marginLeft: 62 }} />;
}
