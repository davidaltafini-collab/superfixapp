import React, { useEffect, useState } from 'react';
import { usePathname, router } from 'expo-router';
import { NativeTabs, Icon, Label, Badge, VectorIcon } from 'expo-router/unstable-native-tabs';
import { Ionicons } from '@expo/vector-icons';
import { getCachedRole, refreshRole, subscribeRole } from '../../services/authState';
import { unreadCount } from '../../services/notifications';
import { totalUnread } from '../../services/conversations';
import { colors } from '../../theme/tokens';

/**
 * Tab bar NATIVĂ (UITabBar real prin expo-router native tabs) — redesign Apple-style:
 *  • iOS 26: Liquid Glass de sistem pe bară + minimizare la scroll (`onScrollDown`).
 *  • SF Symbols pe iOS, iconițe vectoriale pe Android (VectorIcon).
 *  • Conștientă de rol (ca vechiul TabBar custom):
 *      CLIENT: Acasă · Mesaje · Eroi · Notificări · Cont   (portalul se deschide ca Stack)
 *      EROU:   Misiuni · Mesaje · Notificări · Cont        (index/eroi ascunse)
 * Notă: triggerii se dau ca ARRAY (nu Fragment) — NativeTabs își citește copiii direct.
 */

const badgeText = (n: number) => (n > 9 ? '9+' : String(n));

export default function TabsLayout() {
  const [role, setRole] = useState<string | null>(getCachedRole());
  const [msgUnread, setMsgUnread] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);
  const pathname = usePathname();

  useEffect(() => subscribeRole(() => setRole(getCachedRole())), []);

  // La fiecare navigare: badge-uri proaspete + rolul re-verificat (login/logout erou).
  useEffect(() => {
    totalUnread().then(setMsgUnread);
    unreadCount().then(setNotifUnread);
    refreshRole();
  }, [pathname]);

  const isHero = role === 'HERO';

  // Mod erou: taburile exclusiv de client redirecționează spre Misiuni.
  useEffect(() => {
    if (isHero && (pathname === '/' || pathname.startsWith('/heroes'))) {
      router.replace('/missions');
    }
  }, [isHero, pathname]);

  const messagesTrigger = (
    <NativeTabs.Trigger name="messages" key="messages">
      <Label>Mesaje</Label>
      <Icon
        sf={{ default: 'message', selected: 'message.fill' }}
        androidSrc={<VectorIcon family={Ionicons} name="chatbubble-outline" />}
      />
      <Badge hidden={msgUnread === 0}>{badgeText(msgUnread)}</Badge>
    </NativeTabs.Trigger>
  );

  const notificationsTrigger = (
    <NativeTabs.Trigger name="notifications" key="notifications">
      <Label>Notificări</Label>
      <Icon
        sf={{ default: 'bell', selected: 'bell.fill' }}
        androidSrc={<VectorIcon family={Ionicons} name="notifications-outline" />}
      />
      <Badge hidden={notifUnread === 0}>{badgeText(notifUnread)}</Badge>
    </NativeTabs.Trigger>
  );

  const accountTrigger = (
    <NativeTabs.Trigger name="account" key="account">
      <Label>Cont</Label>
      <Icon
        sf={{ default: 'person', selected: 'person.fill' }}
        androidSrc={<VectorIcon family={Ionicons} name="person-outline" />}
      />
    </NativeTabs.Trigger>
  );

  const adminTrigger = <NativeTabs.Trigger name="admin" key="admin" hidden />;

  const triggers = isHero
    ? [
        <NativeTabs.Trigger name="missions" key="missions">
          <Label>Misiuni</Label>
          <Icon
            sf={{ default: 'wrench.and.screwdriver', selected: 'wrench.and.screwdriver.fill' }}
            androidSrc={<VectorIcon family={Ionicons} name="construct-outline" />}
          />
        </NativeTabs.Trigger>,
        messagesTrigger,
        notificationsTrigger,
        accountTrigger,
        <NativeTabs.Trigger name="index" key="index" hidden />,
        <NativeTabs.Trigger name="heroes" key="heroes" hidden />,
        adminTrigger,
      ]
    : [
        <NativeTabs.Trigger name="index" key="index">
          <Label>Acasă</Label>
          <Icon
            sf={{ default: 'house', selected: 'house.fill' }}
            androidSrc={<VectorIcon family={Ionicons} name="home-outline" />}
          />
        </NativeTabs.Trigger>,
        messagesTrigger,
        <NativeTabs.Trigger name="heroes" key="heroes">
          <Label>Eroi</Label>
          <Icon
            sf={{ default: 'person.2', selected: 'person.2.fill' }}
            androidSrc={<VectorIcon family={Ionicons} name="people-outline" />}
          />
        </NativeTabs.Trigger>,
        notificationsTrigger,
        accountTrigger,
        adminTrigger,
      ];

  return (
    <NativeTabs tintColor={colors.red} badgeBackgroundColor={colors.red} minimizeBehavior="onScrollDown">
      {triggers}
    </NativeTabs>
  );
}
