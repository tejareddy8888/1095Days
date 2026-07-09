import { Platform } from 'react-native';
import { useEffect } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { colors } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBLEStore } from '@/stores/bleStore';
import { useSyncStore } from '@/stores/syncStore';
import '@/stores/identityStore'; // registers the profiles pull handler
import { setupNotifications, scheduleGovernanceReminder } from '@/utils/notifications';
import { evaluateDailyStreak } from '@/utils/streakEngine';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Keep the native splash up until fonts + persisted state are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { isOnboarded, hydrated } = useSettingsStore();
  const { initialize } = useBLEStore();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
    JetBrainsMono_700Bold,
  });
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (Platform.OS !== 'web') {
      initialize();
      useSyncStore.getState().initialize(); // fire-and-forget — splash gates on local hydration only
      setupNotifications()
        .then(() => scheduleGovernanceReminder()) // idempotent weekly Sunday 18:00 trigger
        .catch(console.error);
    }
  }, [initialize]);

  // Note: the workout intentionally keeps running when the app is backgrounded.
  // The Notifee foreground service keeps tracking alive; HR is recorded via the
  // BLE subscription in workoutStore (works in the background). Pausing is only
  // user-initiated (notification action). A killed workout is still persisted
  // and recoverable from the Workout tab's "Active — tap to resume" card.

  useEffect(() => {
    if (Platform.OS === 'web') return;

    async function requestPermissions() {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        console.log('Notification permissions not granted');
      }
    }
    requestPermissions();
  }, []);

  useEffect(() => {
    if (!hydrated || !navigationState?.key) return;

    const inOnboardingGroup = segments[0] === 'onboarding';

    // Delay navigation to the next tick to ensure the navigator is fully mounted
    // and ready to handle navigation actions.
    const timeout = setTimeout(() => {
      if (!isOnboarded && !inOnboardingGroup) {
        // Redirect to onboarding if not onboarded
        router.replace('/onboarding');
      } else if (isOnboarded && inOnboardingGroup) {
        // Redirect to home if already onboarded but trying to access onboarding
        router.replace('/(tabs)');
      }
    }, 1);

    return () => clearTimeout(timeout);
  }, [isOnboarded, hydrated, segments, navigationState?.key]);

  // Reveal the app only once fonts and persisted state are both ready.
  useEffect(() => {
    if (fontsLoaded && hydrated) {
      SplashScreen.hideAsync().catch(() => {});
      evaluateDailyStreak();
    }
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen 
          name="active-workout" 
          options={{ 
            animation: 'slide_from_bottom',
            gestureEnabled: true,
          }} 
        />
        <Stack.Screen
          name="+not-found"
          options={{ title: 'Not Found', headerShown: true }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}
