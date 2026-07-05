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

interface TabBarIconProps {
  name: TabIconName;
  color: string;
  focused: boolean;
  isCenter?: boolean;
}

function TabBarIcon({ name, color, focused, isCenter }: TabBarIconProps) {
  if (isCenter) {
    return (
      <View style={styles.centerButton}>
        <Ionicons name={name} size={28} color={colors.textInverse} />
      </View>
    );
  }
  return <Ionicons name={name} size={tabBar.iconSize} color={color} />;
}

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
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarButtonTestID: 'home-tab',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'home' : 'home-outline'}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarButtonTestID: 'history-tab',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'time' : 'time-outline'}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="workout"
        options={{
          title: 'Workout',
          tabBarButtonTestID: 'workout-tab',
          tabBarAccessibilityLabel: 'Workout',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name="add"
              color={color}
              focused={focused}
              isCenter
            />
          ),
          tabBarLabel: () => null,
        }}
      />
      <Tabs.Screen
        name="exercises"
        options={{
          title: 'Exercises',
          tabBarButtonTestID: 'exercises-tab',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'barbell' : 'barbell-outline'}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarButtonTestID: 'settings-tab',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              name={focused ? 'settings' : 'settings-outline'}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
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
  centerButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
});
