import { Platform, AppState } from 'react-native';
import { useEffect, useRef } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Notifications from 'expo-notifications';
import { colors } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBLEStore } from '@/stores/bleStore';
import { useWorkoutStore } from '@/stores/workoutStore';
import { setupNotifications } from '@/utils/notifications';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export default function RootLayout() {
  const { isOnboarded, hydrated } = useSettingsStore();
  const { initialize } = useBLEStore();
  const { pauseWorkout, activeWorkout } = useWorkoutStore();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      initialize();
      setupNotifications().catch(console.error);
    }
  }, [initialize]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (
        appState.current.match(/active/) &&
        nextAppState.match(/inactive|background/)
      ) {
        // App is going into the background or inactive (e.g., closing/killing)
        if (useWorkoutStore.getState().activeWorkout) {
          pauseWorkout();
        }
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [pauseWorkout]);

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
