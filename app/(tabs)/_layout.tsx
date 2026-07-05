import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, tabBar, typography } from '@/constants/theme';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActiveWorkoutBanner from '@/components/workout/ActiveWorkoutBanner';
import ActiveHikeBanner from '@/components/hiking/ActiveHikeBanner';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useHikingStore } from '@/stores/hikingStore';

type TabIconName = React.ComponentProps<typeof Ionicons>['name'];

interface TabDef {
  name: string;
  title: string;
  icon: TabIconName;
  iconOutline: TabIconName;
}

const TAB_DEFS: TabDef[] = [
  { name: 'index', title: 'Today', icon: 'sunny', iconOutline: 'sunny-outline' },
  { name: 'plan', title: 'Plan', icon: 'calendar', iconOutline: 'calendar-outline' },
  { name: 'goals', title: 'Goals', icon: 'flag', iconOutline: 'flag-outline' },
  { name: 'reflect', title: 'Reflect', icon: 'journal', iconOutline: 'journal-outline' },
  { name: 'body', title: 'Body', icon: 'barbell', iconOutline: 'barbell-outline' },
  { name: 'settings', title: 'Settings', icon: 'settings', iconOutline: 'settings-outline' },
];

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { activeWorkout } = useWorkoutStore();
  const { activeHike } = useHikingStore();
  const hasBanner = !!activeWorkout || !!activeHike;

  return (
    <View style={{ flex: 1 }}>
      {hasBanner && (
        <View style={{ paddingTop: insets.top, backgroundColor: colors.backgroundSecondary }}>
          <ActiveWorkoutBanner />
          <ActiveHikeBanner />
        </View>
      )}
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: tabBar.activeColor,
          tabBarInactiveTintColor: tabBar.inactiveColor,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabBarLabel,
          headerShown: false,
          tabBarHideOnKeyboard: true,
        }}
      >
        {TAB_DEFS.map(({ name, title, icon, iconOutline }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarButtonTestID: `${name === 'index' ? 'today' : name}-tab`,
              tabBarIcon: ({ color, focused }) => (
                <Ionicons name={focused ? icon : iconOutline} size={tabBar.iconSize} color={color} />
              ),
            }}
          />
        ))}
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: tabBar.backgroundColor,
    borderTopColor: tabBar.borderColor,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: tabBar.height,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 8,
  },
  tabBarLabel: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: tabBar.labelSize,
    fontWeight: typography.fontWeight.medium,
    letterSpacing: 0.3,
  },
});
