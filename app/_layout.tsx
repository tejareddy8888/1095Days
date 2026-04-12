import { Platform } from 'react-native';
import { useEffect } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { colors } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';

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
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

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
    <>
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
            presentation: 'fullScreenModal',
            animation: 'slide_from_bottom',
            gestureEnabled: false,
          }} 
        />
        <Stack.Screen
          name="+not-found"
          options={{ title: 'Not Found', headerShown: true }}
        />
      </Stack>
    </>
  );
}
