import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { authedFetch } from './dataService';

// Comportamentul notificărilor primite cât timp aplicația e în prim-plan.
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

// Cere permisiunea și întoarce Expo Push Token (sau null dacă nu se poate obține).
export const registerForPushNotifications = async (): Promise<string | null> => {
    if (!Device.isDevice) return null; // emulatoarele nu primesc push real

    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'Notificări Superfix',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#E03A4E',
        });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
        const req = await Notifications.requestPermissionsAsync();
        status = req.status;
    }
    if (status !== 'granted') return null;

    // projectId vine din EAS (`eas init` îl pune în extra.eas.projectId). Fără el,
    // getExpoPushTokenAsync aruncă → tratăm grațios (push se activează după `eas init`).
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
        console.warn('[push] Lipsește projectId (rulează `eas init`). Token push neobținut.');
        return null;
    }
    try {
        const token = await Notifications.getExpoPushTokenAsync({ projectId });
        return token.data;
    } catch (e) {
        console.warn('[push] getExpoPushTokenAsync error:', e);
        return null;
    }
};

// Obține tokenul și îl trimite la backend (autentificat ca erou). Idempotent.
export const syncPushToken = async (): Promise<void> => {
    const token = await registerForPushNotifications();
    if (!token) return;
    try {
        await authedFetch('/push/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, platform: Platform.OS }),
        });
    } catch {
        /* noop */
    }
};

// Se apelează best-effort înainte de logout, cât sesiunea eroului este încă validă.
export const unregisterPushToken = async (): Promise<void> => {
    const token = await registerForPushNotifications();
    if (!token) return;
    try {
        await authedFetch('/push/unregister', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
        });
    } catch {
        /* logout-ul local trebuie să rămână disponibil offline */
    }
};

// Navighează când userul apasă o notificare (foreground/background + cold start).
// Notificările pot purta `data.url` (ex. '/portal') → deschidem ecranul relevant.
export function usePushNavigation() {
    useEffect(() => {
        let mounted = true;
        const go = (url: unknown) => {
            if (typeof url === 'string' && url) router.push(url as never);
        };
        Notifications.getLastNotificationResponseAsync().then((response) => {
            if (mounted) go(response?.notification.request.content.data?.url);
        });
        const sub = Notifications.addNotificationResponseReceivedListener((response) => {
            go(response.notification.request.content.data?.url);
        });
        return () => {
            mounted = false;
            sub.remove();
        };
    }, []);
}
