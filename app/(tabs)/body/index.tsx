import React from 'react';
import { View, Text, StyleSheet, ScrollView, Dimensions, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import MuscleFrequencyMap from '@/components/workout/MuscleFrequencyMap';
import RecoveryCorrelationChart from '@/components/workout/RecoveryCorrelationChart';
import WeightChart from '@/components/workout/WeightChart';
import ResumeWorkoutBanner from '@/components/workout/ResumeWorkoutBanner';
import { useWeightStore } from '@/stores/weightStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBLEStore } from '@/stores/bleStore';
import { useHikingStore } from '@/stores/hikingStore';
import { formatDistance, formatElevation, elevationUnit } from '@/utils/gps';
import { BpmHero } from '@/components/workout/BpmHero';
import { DayCounter } from '@/components/ui';
import { Alert, Platform } from 'react-native';

const screenWidth = Dimensions.get('window').width;

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function HomeScreen() {
  const { history, personalRecords, lastFinishedWorkoutId, clearLastFinishedWorkout } = useWorkoutStore();
  const { getExerciseById } = useExerciseStore();
  const { weightHistory, addWeightLog } = useWeightStore();
  const { userProfile } = useSettingsStore();
  const { heartRate, connectedDevice } = useBLEStore();
  const { hikeHistory, lastFinishedHikeId, clearLastFinishedHike, activeHike, startHike } = useHikingStore();

  // Journey start = first ever logged day; idle hero falls back to last peak HR.
  const journeyStart = history.length
    ? history.reduce((min, w) => Math.min(min, w.startedAt), history[0].startedAt)
    : undefined;
  const lastWorkout = history.length
    ? history.reduce((latest, w) => (w.startedAt > latest.startedAt ? w : latest), history[0])
    : undefined;
  const isLive = !!connectedDevice && heartRate > 0;
  const heroHeartRate = isLive ? heartRate : lastWorkout?.peakHR ?? 0;

  React.useEffect(() => {
    if (lastFinishedWorkoutId) {
      const id = lastFinishedWorkoutId;
      clearLastFinishedWorkout();
      router.replace({
        pathname: '/workout-summary/[id]',
        params: { id },
      });
    }
  }, [lastFinishedWorkoutId, clearLastFinishedWorkout]);

  React.useEffect(() => {
    if (lastFinishedHikeId) {
      const id = lastFinishedHikeId;
      clearLastFinishedHike();
      router.replace({
        pathname: '/hike-summary',
        params: { id },
      });
    }
  }, [lastFinishedHikeId, clearLastFinishedHike]);

  const handleLogWeight = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        'Log Weight',
        `Enter your weight in ${userProfile.weightUnit}`,
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Log', 
            onPress: (val?: string) => {
              const num = parseFloat(val || '0');
              if (num > 0) addWeightLog(num, userProfile.weightUnit);
            }
          },
        ],
        'plain-text',
        '',
        'decimal-pad'
      );
    } else {
      const val = prompt(`Enter weight in ${userProfile.weightUnit}`);
      if (val) {
        const num = parseFloat(val);
        if (num > 0) addWeightLog(num, userProfile.weightUnit);
      }
    }
  };

  // Calculate overall stats
  const totalWorkouts = history.length;
  const totalDuration = history.reduce((acc, wk) => acc + (wk.duration || 0), 0);
  const totalPRs = personalRecords.length;

  const totalVolume = history.reduce((acc, wk) => {
    const wkVolume = wk.exercises.reduce((exAcc, ex) => {
      const exVol = ex.sets.reduce((setAcc, set) => setAcc + ((set.weight || 0) * (set.reps || 0)), 0);
      return exAcc + exVol;
    }, 0);
    return acc + wkVolume;
  }, 0);

  // Physiology Stats
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const last7DaysWorkouts = history.filter(wk => wk.completedAt && wk.completedAt >= sevenDaysAgo);
  const sevenDayTrimp = Math.round(last7DaysWorkouts.reduce((acc, wk) => acc + (wk.trimp || 0), 0));

  let recoveryHoursRemaining = 0;
  let lastHRV = 0;
  let lastVO2Max = 0;
  if (history.length > 0) {
    const latestWorkout = [...history].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))[0];
    if (latestWorkout && latestWorkout.completedAt && latestWorkout.trimp) {
      const hoursSinceCompleted = (now - latestWorkout.completedAt) / (1000 * 60 * 60);
      // Rough estimation: 200 TRIMP = 48 hours recovery
      const estimatedRecoveryHours = Math.min(72, (latestWorkout.trimp / 200) * 48);
      recoveryHoursRemaining = Math.max(0, Math.round(estimatedRecoveryHours - hoursSinceCompleted));
    }
    if (latestWorkout?.hrvRMSSD) {
      lastHRV = latestWorkout.hrvRMSSD;
    }
    if (latestWorkout?.peakHR) {
      lastVO2Max = Math.round(15.3 * (latestWorkout.peakHR / 60));
    }
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayWorkouts = history.filter(wk => wk.completedAt && wk.completedAt >= startOfDay.getTime());
  const todayTrimp = todayWorkouts.reduce((acc, wk) => acc + (wk.trimp || 0), 0);
  const baselineSleep = 8;
  const sleepNeed = Math.min(12, baselineSleep + (todayTrimp / 100) * 1).toFixed(1);

  // Prepare chart data (Last 6 workouts Volume)
  const recentWorkouts = [...history]
    .sort((a, b) => a.startedAt - b.startedAt) // chronological
    .slice(-6); // last 6

  let chartLabels = [''];
  let chartData = [0];

  if (recentWorkouts.length > 0) {
    chartLabels = recentWorkouts.map(wk => {
      const date = new Date(wk.startedAt);
      return `${date.getMonth() + 1}/${date.getDate()}`;
    });
    
    chartData = recentWorkouts.map(wk => {
      return wk.exercises.reduce((exAcc, ex) => {
        return exAcc + ex.sets.reduce((setAcc, set) => setAcc + ((set.weight || 0) * (set.reps || 0)), 0);
      }, 0);
    });
  }

  const chartConfig = {
    backgroundGradientFrom: colors.backgroundSecondary,
    backgroundGradientTo: colors.backgroundSecondary,
    color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // colors.primary (coral)
    labelColor: (opacity = 1) => `rgba(110, 118, 129, ${opacity})`, // colors.textTertiary
    strokeWidth: 2,
    barPercentage: 0.5,
    useShadowColorFromDataset: false,
    propsForDots: {
      r: "4",
      strokeWidth: "2",
      stroke: colors.primary,
    },
    decimalPlaces: 0,
  };

  // Recent PRs
  const recentPRs = [...personalRecords]
    .sort((a, b) => b.date - a.date)
    .slice(0, 3);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.greeting}>Good evening</Text>
          <DayCounter startTimestamp={journeyStart} />
        </View>

        <View style={styles.heroBlock}>
          <BpmHero
            heartRate={heroHeartRate}
            profile={userProfile}
            connected={isLive}
            subtitle={
              isLive
                ? `Live · ${connectedDevice?.name ?? 'Polar H10'}`
                : lastWorkout?.peakHR
                ? 'Last session peak'
                : undefined
            }
          />
        </View>

        <ResumeWorkoutBanner />

        <Pressable style={styles.quickAction} onPress={() => router.push('/body/workout')}>
          <Text style={styles.quickActionTitle}>Ready to train?</Text>
          <Text style={styles.quickActionSubtitle}>
            Start a new workout now
          </Text>
        </Pressable>

        {/* Hiking Quick Action */}
        <Pressable 
          style={[styles.quickAction, styles.hikingQuickAction]} 
          onPress={async () => {
            if (activeHike) {
              router.push('/active-hike');
            } else {
              router.push('/body/workout');
            }
          }}
        >
          <View style={styles.hikingQuickActionRow}>
            <View>
              <Text style={styles.hikingQuickActionTitle}>
                {activeHike ? 'Active Hike' : hikeHistory.length > 0 ? 'Last Hike' : 'Go for a Hike?'}
              </Text>
              <Text style={styles.hikingQuickActionSubtitle}>
                {activeHike 
                  ? 'Hike in progress — Tap to resume' 
                  : hikeHistory.length > 0 
                    ? `${formatDistance(hikeHistory[0].totalDistance, userProfile.distanceUnit)} ${userProfile.distanceUnit} · ↑${formatElevation(hikeHistory[0].elevationGain, userProfile.distanceUnit)} ${elevationUnit(userProfile.distanceUnit)}` 
                    : 'Start tracking GPS & HR now'}
              </Text>
            </View>
            <Ionicons name="trail-sign" size={24} color="#10B981" />
          </View>
        </Pressable>

        <View style={styles.bodyNavRow}>
          <Pressable style={styles.bodyNavPill} onPress={() => router.push('/body/history')}>
            <Text style={styles.bodyNavLabel}>History</Text>
          </Pressable>
          <Pressable style={styles.bodyNavPill} onPress={() => router.push('/body/exercises')}>
            <Text style={styles.bodyNavLabel}>Exercises</Text>
          </Pressable>
        </View>

        <Pressable style={[styles.bodyNavPill, styles.sleepNavPill]} onPress={() => router.push('/sleep')}>
          <View style={styles.sleepRow}>
            <Ionicons name="moon-outline" size={16} color={colors.textSecondary} />
            <Text style={styles.bodyNavLabel}>Sleep & Recovery</Text>
          </View>
        </Pressable>

        <View style={styles.weightSection}>
          <View style={styles.sectionHeader}>
            <Pressable onPress={() => router.push('/weight-history')} style={styles.weightHeaderLeft}>
              <Text style={styles.sectionTitle}>Body Weight</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </Pressable>
            <Pressable onPress={handleLogWeight} style={styles.logWeightButton}>
              <Ionicons name="add" size={20} color={colors.primary} />
              <Text style={styles.logWeightText}>Log Weight</Text>
            </Pressable>
          </View>
          <WeightChart history={weightHistory} unit={userProfile.weightUnit} />
        </View>

        {/* Physiology Section */}
        <Text style={styles.sectionTitle}>Readiness & Recovery</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{recoveryHoursRemaining}h</Text>
            <Text style={styles.statLabel}>Recovery</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{sleepNeed}h</Text>
            <Text style={styles.statLabel}>Sleep Need</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{lastHRV || '--'}</Text>
            <Text style={styles.statLabel}>Last HRV (ms)</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{lastVO2Max || '--'}</Text>
            <Text style={styles.statLabel}>VO2 Max</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{sevenDayTrimp}</Text>
            <Text style={styles.statLabel}>7-Day Load</Text>
          </View>
        </View>

        <RecoveryCorrelationChart history={history} />

        <Text style={styles.sectionTitle}>Muscle Group Frequency (7 Days)</Text>
        <View style={{ marginBottom: spacing['3xl'] }}>
          <MuscleFrequencyMap history={history} days={7} />
        </View>

        <Text style={styles.sectionTitle}>All Time Stats</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalWorkouts}</Text>
            <Text style={styles.statLabel}>Workouts</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalVolume}</Text>
            <Text style={styles.statLabel}>Volume (kg)</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{formatDuration(totalDuration)}</Text>
            <Text style={styles.statLabel}>Duration</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalPRs}</Text>
            <Text style={styles.statLabel}>PRs</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Volume Tracking (Last 6)</Text>
        {recentWorkouts.length > 0 ? (
          <View style={styles.chartContainer}>
            <LineChart
              data={{
                labels: chartLabels,
                datasets: [
                  {
                    data: chartData,
                  },
                ],
              }}
              width={screenWidth - spacing.lg * 2}
              height={220}
              chartConfig={chartConfig}
              bezier
              style={{
                borderRadius: borderRadius.xl,
              }}
            />
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No data yet</Text>
            <Text style={styles.emptyStateSubtext}>Complete workouts to see your volume chart</Text>
          </View>
        )}

        {recentPRs.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Recent PRs 🏆</Text>
            <View style={styles.prList}>
              {recentPRs.map(pr => {
                const ex = getExerciseById(pr.exerciseId);
                const isWeight = pr.type === 'maxWeight';
                const label = isWeight ? 'Max Weight' : pr.type === 'maxReps' ? 'Max Reps' : 'Max Time';
                const val = isWeight ? `${pr.value}kg` : pr.type === 'maxReps' ? `${pr.value} reps` : `${pr.value}s`;
                return (
                  <View key={pr.id} style={styles.prCard}>
                    <View style={styles.prIcon}>
                      <Ionicons name="trophy" size={20} color={colors.background} />
                    </View>
                    <View style={styles.prInfo}>
                      <Text style={styles.prExerciseName}>{ex?.name || 'Unknown'}</Text>
                      <Text style={styles.prLabel}>{label}</Text>
                    </View>
                    <Text style={styles.prValue}>{val}</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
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
  header: {
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  greeting: {
    ...textStyles.label,
    color: colors.textTertiary,
  },
  title: {
    ...textStyles.h1,
  },
  heroBlock: {
    alignItems: 'center',
    marginBottom: spacing['3xl'],
  },
  quickAction: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.xl,
    padding: spacing['2xl'],
    marginBottom: spacing.xl,
  },
  hikingQuickAction: {
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing['3xl'],
  },
  hikingQuickActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hikingQuickActionTitle: {
    ...textStyles.h4,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  hikingQuickActionSubtitle: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  quickActionTitle: {
    ...textStyles.h4,
    color: colors.textInverse,
    marginBottom: spacing.xs,
  },
  quickActionSubtitle: {
    ...textStyles.bodySmall,
    color: colors.backgroundSecondary,
  },
  weightSection: {
    marginBottom: spacing['3xl'],
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  weightHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  logWeightButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  logWeightText: {
    ...textStyles.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
  sectionTitle: {
    ...textStyles.h4,
    marginBottom: spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing['3xl'],
  },
  statCard: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: {
    ...textStyles.dataMedium,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  statLabel: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  chartContainer: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyState: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing['4xl'],
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyStateText: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  emptyStateSubtext: {
    ...textStyles.bodySmall,
    textAlign: 'center',
    color: colors.textTertiary,
  },
  prList: {
    gap: spacing.sm,
  },
  prCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  prInfo: {
    flex: 1,
  },
  prExerciseName: {
    ...textStyles.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  prLabel: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  prValue: {
    ...textStyles.h4,
    color: colors.primary,
  },
  bodyNavRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  bodyNavPill: {
    flex: 1,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  bodyNavLabel: {
    ...textStyles.buttonSmall,
    color: colors.textPrimary,
  },
  sleepNavPill: {
    marginTop: spacing.md,
  },
  sleepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
