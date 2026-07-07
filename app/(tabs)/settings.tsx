import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Platform, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useBLEStore } from '@/stores/bleStore';
import { WeightUnit, DistanceUnit } from '@/types';
import BleScannerModal from '@/components/ble/BleScannerModal';
import { requestHealthKitPermissions, syncWeightHistoryToHealthKit, syncWorkoutHistoryToHealthKit } from '@/utils/healthKit';
import { scheduleWeightReminder, cancelWeightReminder } from '@/utils/notifications';
import { useWeightStore } from '@/stores/weightStore';

interface SettingsRowProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value?: string;
  showChevron?: boolean;
  onPress?: () => void;
  color?: string;
}

function SettingsRow({ icon, label, value, showChevron = true, onPress, color = colors.primary }: SettingsRowProps) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.rowLeft}>
        <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        <Text style={styles.rowLabel}>{label}</Text>
      </View>
      <View style={styles.rowRight}>
        {value && <Text style={styles.rowValue}>{value}</Text>}
        {showChevron && (
          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
        )}
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { userProfile, updateProfile } = useSettingsStore();
  const { 
    connectedDevice, 
    lastConnectedDeviceId, 
    status, 
    batteryLevel, 
    disconnect, 
    forgetDevice, 
    autoConnect,
    isDemoMode,
    setDemoMode
  } = useBLEStore();
  const { history } = useWorkoutStore();
  const { weightHistory } = useWeightStore();
  const [showScanner, setShowScanner] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncHealthKit = async () => {
    if (isSyncing) return;
    
    setIsSyncing(true);
    try {
      const workoutCount = await syncWorkoutHistoryToHealthKit(history);
      const weightCount = await syncWeightHistoryToHealthKit(weightHistory);
      
      Alert.alert(
        'Sync Complete', 
        `Successfully synced ${workoutCount} workouts and ${weightCount} weight logs to Apple Health.`
      );
    } catch (error: any) {
      Alert.alert('Sync Failed', error.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportData = async () => {
    if (history.length === 0) {
      Alert.alert('No Data', 'You have no workouts to export yet.');
      return;
    }
    
    try {
      const data = JSON.stringify(history, null, 2);
      await Share.share({
        message: data,
        title: 'Workout Data Export',
      });
    } catch (error: any) {
      Alert.alert('Export Failed', error.message);
    }
  };

  const handleUpdateRestTimer = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Default Rest Timer',
        'Enter rest time in seconds',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Save', 
            onPress: (val?: string) => {
              const num = parseInt(val || '0');
              if (num > 0) updateProfile({ restTimerDefault: num });
            }
          },
        ],
        'plain-text',
        userProfile.restTimerDefault.toString(),
        'number-pad'
      );
    } else {
      const val = prompt('Enter rest time in seconds', userProfile.restTimerDefault.toString());
      if (val) {
        const num = parseInt(val);
        if (num > 0) updateProfile({ restTimerDefault: num });
      }
    }
  };

  const handleUpdateWeight = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Current Weight',
        `Enter your weight in ${userProfile.weightUnit}`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: (val?: string) => {
            const num = parseFloat(val || '0');
            if (num > 0) updateProfile({ weight: num });
          }},
        ],
        'plain-text',
        userProfile.weight?.toString() || '',
        'decimal-pad'
      );
    } else {
      const val = prompt(`Enter weight in ${userProfile.weightUnit}`, userProfile.weight?.toString() || '');
      if (val) {
        const num = parseFloat(val);
        if (num > 0) updateProfile({ weight: num });
      }
    }
  };

  const handleUpdateAge = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Age',
        'Enter your age',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: (val?: string) => {
            const num = parseInt(val || '0');
            if (num > 0) updateProfile({ age: num });
          }},
        ],
        'plain-text',
        userProfile.age?.toString() || '',
        'number-pad'
      );
    } else {
      const val = prompt('Enter age', userProfile.age?.toString() || '');
      if (val) {
        const num = parseInt(val);
        if (num > 0) updateProfile({ age: num });
      }
    }
  };

  const handleUpdateRestingHR = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Resting Heart Rate',
        'Enter your resting heart rate (BPM)',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: (val?: string) => {
            const num = parseInt(val || '0');
            if (num > 0) updateProfile({ restingHeartRate: num });
          }},
        ],
        'plain-text',
        userProfile.restingHeartRate?.toString() || '60',
        'number-pad'
      );
    } else {
      const val = prompt('Enter resting heart rate', userProfile.restingHeartRate?.toString() || '60');
      if (val) {
        const num = parseInt(val);
        if (num > 0) updateProfile({ restingHeartRate: num });
      }
    }
  };

  const handleUpdateMaxHR = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Max Heart Rate',
        'Enter your max heart rate (leave empty for 220-age)',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: (val?: string) => {
            const num = parseInt(val || '0');
            if (num > 0) updateProfile({ maxHeartRate: num });
            else updateProfile({ maxHeartRate: undefined });
          }},
        ],
        'plain-text',
        userProfile.maxHeartRate?.toString() || '',
        'number-pad'
      );
    } else {
      const val = prompt('Enter max heart rate', userProfile.maxHeartRate?.toString() || '');
      if (val) {
        const num = parseInt(val);
        if (num > 0) updateProfile({ maxHeartRate: num });
      }
    }
  };

  const handleUpdateGender = () => {
    Alert.alert('Gender', 'Select your gender for calorie estimation', [
      { text: 'Male', onPress: () => updateProfile({ gender: 'male' }) },
      { text: 'Female', onPress: () => updateProfile({ gender: 'female' }) },
      { text: 'Other', onPress: () => updateProfile({ gender: 'other' }) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const toggleWeightUnit = () => {
    const nextUnit: WeightUnit = userProfile.weightUnit === 'kg' ? 'lbs' : 'kg';
    updateProfile({ weightUnit: nextUnit });
  };

  const toggleDistanceUnit = () => {
    const nextUnit: DistanceUnit = userProfile.distanceUnit === 'km' ? 'mi' : 'km';
    updateProfile({ distanceUnit: nextUnit });
  };

  const handleBlePress = () => {
    if (connectedDevice) {
      Alert.alert(
        'Polar H10 Connected',
        `Device: ${connectedDevice.name}\nBattery: ${batteryLevel}%`,
        [
          { text: 'Close', style: 'cancel' },
          { 
            text: 'Forget Device', 
            style: 'destructive', 
            onPress: () => {
              forgetDevice();
              disconnect();
            } 
          },
          { text: 'Disconnect', style: 'default', onPress: () => disconnect() },
        ]
      );
    } else if (lastConnectedDeviceId) {
      Alert.alert(
        'Polar H10 Remembered',
        `Device ID: ${lastConnectedDeviceId}\nStatus: ${status}`,
        [
          { text: 'Close', style: 'cancel' },
          { text: 'Forget Device', style: 'destructive', onPress: () => forgetDevice() },
          { text: 'Reconnect', style: 'default', onPress: () => autoConnect() },
          { text: 'Scan New', style: 'default', onPress: () => setShowScanner(true) },
        ]
      );
    } else {
      setShowScanner(true);
    }
  };

  const toggleHealthKit = async () => {
    if (userProfile.healthKitEnabled) {
      updateProfile({ healthKitEnabled: false });
    } else {
      const granted = await requestHealthKitPermissions();
      if (granted) {
        updateProfile({ healthKitEnabled: true });
        Alert.alert('HealthKit Enabled', 'Workouts and weight will now sync to Apple Health.');
      } else {
        Alert.alert('Permission Denied', 'Please enable HealthKit permissions in iOS Settings > Health.');
      }
    }
  };

  const toggleWeightReminder = () => {
    const nextValue = !userProfile.weightReminderEnabled;
    updateProfile({ weightReminderEnabled: nextValue });
    
    if (nextValue) {
      scheduleWeightReminder(userProfile.weightReminderTime || '08:00');
    } else {
      cancelWeightReminder();
    }
  };

  const handleUpdateReminderTime = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Reminder Time',
        'Enter time in HH:mm format (24h)',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Save', 
            onPress: (val?: string) => {
              if (val && /^([01]\d|2[0-3]):([0-5]\d)$/.test(val)) {
                updateProfile({ weightReminderTime: val });
                if (userProfile.weightReminderEnabled) {
                  scheduleWeightReminder(val);
                }
              } else {
                Alert.alert('Invalid Time', 'Please use HH:mm format.');
              }
            }
          },
        ],
        'plain-text',
        userProfile.weightReminderTime || '08:00'
      );
    } else {
      const val = prompt('Enter reminder time (HH:mm)', userProfile.weightReminderTime || '08:00');
      if (val && /^([01]\d|2[0-3]):([0-5]\d)$/.test(val)) {
        updateProfile({ weightReminderTime: val });
        if (userProfile.weightReminderEnabled) {
          scheduleWeightReminder(val);
        }
      }
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Settings</Text>

        {/* Profile Section */}
        <Text style={styles.sectionLabel}>Personal Profile</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="person-outline" 
            label="Gender" 
            value={userProfile.gender ? userProfile.gender.charAt(0).toUpperCase() + userProfile.gender.slice(1) : 'Not set'} 
            onPress={handleUpdateGender}
          />
          <SettingsRow 
            icon="calendar-outline" 
            label="Age" 
            value={userProfile.age ? `${userProfile.age}` : 'Not set'} 
            onPress={handleUpdateAge}
          />
          <SettingsRow 
            icon="heart-outline" 
            label="Resting HR" 
            value={userProfile.restingHeartRate ? `${userProfile.restingHeartRate} BPM` : '60 BPM (Default)'} 
            onPress={handleUpdateRestingHR}
          />
          <SettingsRow 
            icon="pulse-outline" 
            label="Max HR" 
            value={userProfile.maxHeartRate ? `${userProfile.maxHeartRate} BPM` : (userProfile.age ? `${220 - userProfile.age} BPM (Auto)` : 'Not set')} 
            onPress={handleUpdateMaxHR}
          />
          <SettingsRow 
            icon="scale-outline" 
            label="Weight" 
            value={userProfile.weight ? `${userProfile.weight} ${userProfile.weightUnit}` : 'Not set'} 
            onPress={handleUpdateWeight}
          />
        </View>

        {/* Units Section */}
        <Text style={styles.sectionLabel}>Units</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="options-outline" 
            label="Weight Unit" 
            value={userProfile.weightUnit.toUpperCase()} 
            onPress={toggleWeightUnit}
          />
          <SettingsRow 
            icon="navigate-outline" 
            label="Distance Unit" 
            value={userProfile.distanceUnit.toUpperCase()} 
            onPress={toggleDistanceUnit}
          />
        </View>

        {/* Export Section */}
        <Text style={styles.sectionLabel}>Data & Export</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="download-outline" 
            label="Export Workouts (JSON)" 
            onPress={handleExportData}
          />
        </View>

        {/* Workout Section */}
        <Text style={styles.sectionLabel}>Workout Defaults</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="timer-outline" 
            label="Rest Timer" 
            value={`${userProfile.restTimerDefault}s`} 
            onPress={handleUpdateRestTimer}
          />
          <SettingsRow 
            icon="barbell-outline" 
            label="Bar Weight" 
            value={`${userProfile.barWeight} ${userProfile.weightUnit}`} 
            onPress={() => {
              if (Platform.OS === 'ios') {
                Alert.prompt('Bar Weight', 'Enter default bar weight', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Save', onPress: (v?: string) => updateProfile({ barWeight: parseFloat(v || '0') }) }
                ], 'plain-text', userProfile.barWeight.toString());
              } else {
                const v = prompt('Bar Weight', userProfile.barWeight.toString());
                if (v) updateProfile({ barWeight: parseFloat(v) });
              }
            }}
          />
        </View>

        {/* Hardware Section */}
        <Text style={styles.sectionLabel}>Hardware</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="bluetooth-outline" 
            label="Connect Polar H10" 
            value={connectedDevice ? 'Connected' : (lastConnectedDeviceId ? 'Remembered' : 'Disconnected')} 
            color={connectedDevice ? colors.primary : (lastConnectedDeviceId ? colors.info : colors.textTertiary)}
            onPress={handleBlePress}
          />
          <SettingsRow 
            icon="flask-outline" 
            label="Simulate Polar H10" 
            value={isDemoMode ? 'On' : 'Off'} 
            color={isDemoMode ? colors.primary : colors.textTertiary}
            onPress={() => setDemoMode(!isDemoMode)}
          />
        </View>

        {/* Reminders & Integrations Section */}
        <Text style={styles.sectionLabel}>Reminders & Integrations</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="notifications-outline" 
            label="Daily Weigh-in Reminder" 
            value={userProfile.weightReminderEnabled ? 'On' : 'Off'} 
            onPress={toggleWeightReminder}
          />
          {userProfile.weightReminderEnabled && (
            <SettingsRow 
              icon="time-outline" 
              label="Reminder Time" 
              value={userProfile.weightReminderTime || '08:00'} 
              onPress={handleUpdateReminderTime}
            />
          )}
          <SettingsRow 
            icon="heart-outline" 
            label="Apple Health Sync" 
            value={userProfile.healthKitEnabled ? 'Connected' : 'Disconnected'} 
            onPress={toggleHealthKit}
          />
          {userProfile.healthKitEnabled && (
            <SettingsRow 
              icon="sync-outline" 
              label={isSyncing ? "Syncing..." : "Sync All Past Data"} 
              onPress={handleSyncHealthKit}
              showChevron={!isSyncing}
            />
          )}
        </View>

        {/* Identity */}
        <Text style={styles.sectionLabel}>Identity</Text>
        <View style={styles.section}>
          <SettingsRow 
            icon="compass-outline" 
            label="View North Star" 
            onPress={() => router.push('/identity')}
          />
        </View>

        {/* About */}
        <Text style={styles.sectionLabel}>About</Text>
        <View style={styles.section}>
          <SettingsRow icon="information-circle-outline" label="Version" value="1.0.0" showChevron={false} />
        </View>
      </ScrollView>

      <BleScannerModal visible={showScanner} onClose={() => setShowScanner(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['5xl'],
  },
  title: {
    ...textStyles.h1,
    marginBottom: spacing['3xl'],
  },
  sectionLabel: {
    ...textStyles.label,
    marginBottom: spacing.md,
    marginTop: spacing.lg,
  },
  section: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  rowLabel: {
    ...textStyles.body,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowValue: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    fontWeight: '600',
  },
});
