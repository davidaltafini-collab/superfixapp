import '../global.css';

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '../components/ui/Toast';
import * as SplashScreen from 'expo-splash-screen';
import * as Sentry from '@sentry/react-native';
import { useFonts, Anton_400Regular } from '@expo-google-fonts/anton';
import { ComicNeue_400Regular, ComicNeue_700Bold } from '@expo-google-fonts/comic-neue';
import { Inter_400Regular, Inter_700Bold, Inter_900Black } from '@expo-google-fonts/inter';
import { usePushNavigation } from '../services/push';

// === Crash reporting (Sentry) ===
// Activ doar dacă pui EXPO_PUBLIC_SENTRY_DSN în .env. Fără DSN e no-op complet,
// deci e sigur să rămână în cod până configurezi proiectul Sentry.
Sentry.init({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    enabled: !!process.env.EXPO_PUBLIC_SENTRY_DSN && !__DEV__,
    tracesSampleRate: 0.2,
    debug: false,
});

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootLayout() {
    const [loaded] = useFonts({
        Anton_400Regular,
        ComicNeue_400Regular,
        ComicNeue_700Bold,
        Inter_400Regular,
        Inter_700Bold,
        Inter_900Black,
    });

    usePushNavigation();

    useEffect(() => {
        if (loaded) SplashScreen.hideAsync().catch(() => {});
    }, [loaded]);

    if (!loaded) return null;

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
                <StatusBar style="light" />
                <ToastProvider>
                    <Stack
                        screenOptions={{
                            headerShown: false,
                            contentStyle: { backgroundColor: '#f8fafc' },
                            // Swipe stânga→dreapta = înapoi (iOS): activat + din toată suprafața, nu doar de pe margine.
                            gestureEnabled: true,
                            fullScreenGestureEnabled: true,
                        }}
                    >
                        <Stack.Screen name="(tabs)" />
                        <Stack.Screen name="hero/[slug]" />
                        <Stack.Screen name="portal" />
                        <Stack.Screen name="register" />
                        <Stack.Screen name="profile" />
                        <Stack.Screen name="chat/[id]" />
                        <Stack.Screen name="mission/[id]" />
                        {/* Cererea = dialog PLUTITOR (transparentModal): profilul eroului rămâne vizibil
                            în spate, cardul intră cu spring pe mijloc (feedback user: pageSheet-ul care
                            urca până sus părea prea mult). NU formSheet cu detents — buggy pe iOS 26
                            (conținutul cădea la fund). gestureEnabled off: se închide din X / tap pe scrim. */}
                        <Stack.Screen
                            name="request/[heroId]"
                            options={{
                                presentation: 'transparentModal',
                                animation: 'fade',
                                gestureEnabled: false,
                                contentStyle: { backgroundColor: 'transparent' },
                            }}
                        />
                        <Stack.Screen name="onboarding" />
                        <Stack.Screen name="legal/[doc]" />
                    </Stack>
                </ToastProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}

export default Sentry.wrap(RootLayout);
