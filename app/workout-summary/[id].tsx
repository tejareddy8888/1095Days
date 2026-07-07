import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, textStyles, borderRadius, typography } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { Button } from '@/components/ui';
import { ZoneSpectrumBar } from '@/components/workout/ZoneSpectrumBar';
import { getHrZone } from '@/utils/hrZones';

import { HeartRateReading } from '@/types';
import { loadTimeSeriesCache } from '@/utils/timeSeriesCache';

const screenWidth = Dimensions.get('window').width;

// ─── Format Utils ────────────────────────────────────────────────────

function formatDuration(seconds: number = 0) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function WorkoutSummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history, updateHistoryWorkout } = useWorkoutStore();
  const { getExerciseById } = useExerciseStore();
  const { userProfile } = useSettingsStore();

  const workout = history.find((w) => w.id === id);

  const [notes, setNotes] = useState<string>(workout?.notes || '');
  const [hrData, setHrData] = useState<HeartRateReading[]>([]);
  const [loading, setLoading] = useState(true);

  // Lazy load HR data
  useEffect(() => {
    let isMounted = true;
    if (id) {
      setLoading(true);
      loadTimeSeriesCache<HeartRateReading>(id, 'hr')
        .then(data => {
          if (isMounted) {
            setHrData(data || []);
          }
        })
        .catch(error => {
          console.error('Error loading time series data:', error);
        })
        .finally(() => {
          if (isMounted) {
            setLoading(false);
          }
        });
    }
    return () => {
      isMounted = false;
    };
  }, [id]);

  // If workout not found (shouldn't happen), go back
  useEffect(() => {
    if (!workout) {
      router.replace('/');
    }
  }, [workout]);

  const handleDone = () => {
    if (workout) {
      updateHistoryWorkout(workout.id, { notes });
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const totalVolume = workout
    ? workout.exercises.reduce((acc, ex) => {
        const exerciseVolume = ex.sets.reduce((setAcc, set) => {
          return setAcc + (set.weight || 0) * (set.reps || 0);
        }, 0);
        return acc + exerciseVolume;
      }, 0)
    : 0;

  const totalSets = workout ? workout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0) : 0;

  // Time-in-zone: bucket the gap before each reading into its HR zone.
  const { zoneSeconds, hasZoneData } = useMemo(() => {
    const zones = [0, 0, 0, 0, 0];
    const readings = hrData;
    for (let i = 1; i < readings.length; i++) {
      const dt = (readings[i].timestamp - readings[i - 1].timestamp) / 1000;
      if (dt <= 0 || dt > 30) continue; // skip gaps / pauses
      const z = getHrZone(readings[i - 1].hr, userProfile).index;
      if (z >= 1 && z <= 5) zones[z - 1] += dt;
    }
    return {
      zoneSeconds: zones,
      hasZoneData: zones.some((s) => s > 0),
    };
  }, [hrData, userProfile]);

  // HR Chart Data
  const hasHRData = hrData.length > 2;
  const hrChartData = useMemo(() => {
    if (!hasHRData) return null;
    const readings = hrData;
    const step = Math.ceil(readings.length / 20);
    const sampled = readings.filter((_, i) => i % step === 0);
    
    return {
      labels: sampled.map((_, i) => i % 5 === 0 ? `${i*5}s` : ''),
      datasets: [{
        data: sampled.map(r => r.hr),
        color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // live coral / hrZone5
      }]
    };
  }, [hrData, hasHRData]);

  if (!workout) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Pressable onPress={handleDone} style={styles.backButton} hitSlop={10}>
              <Ionicons name="chevron-back" size={28} color={colors.primary} />
            </Pressable>
            <View style={styles.headerTextContainer}>
              <Text style={styles.title}>Workout Summary</Text>
              <Text style={styles.subtitle} numberOfLines={1}>{workout.name || 'Untitled Workout'}</Text>
            </View>
          </View>

          {/* Stats Overview */}
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Duration</Text>
              <Text style={styles.statValue}>{formatDuration(workout.duration)}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Volume</Text>
              <Text style={styles.statValue}>{totalVolume}kg</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Sets</Text>
              <Text style={styles.statValue}>{totalSets}</Text>
            </View>
            {workout.calories ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Calories</Text>
                <Text style={styles.statValue}>{workout.calories}</Text>
              </View>
            ) : null}
            {workout.trimp ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>TRIMP Load</Text>
                <Text style={styles.statValue}>{workout.trimp}</Text>
              </View>
            ) : null}
            {workout.recoveryHR && workout.peakHR ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>HR Recovery</Text>
                <Text style={styles.statValue}>{workout.peakHR - workout.recoveryHR} bpm drop</Text>
              </View>
            ) : null}
            {workout.peakHR ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Peak HR</Text>
                <Text style={styles.statValue}>{workout.peakHR} bpm</Text>
              </View>
            ) : null}
            {workout.hrvRMSSD ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>HRV (RMSSD)</Text>
                <Text style={styles.statValue}>{workout.hrvRMSSD} ms</Text>
              </View>
            ) : null}
            {!!workout.peakHR && (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Est. VO2 Max</Text>
                <Text style={styles.statValue}>{Math.round(15.3 * (workout.peakHR / 60))}</Text>
              </View>
            )}
          </View>

          {/* Heart Rate Chart */}
          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: spacing.xl }} />
          ) : (
            <>
              {hasHRData && hrChartData && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Heart Rate Performance</Text>
                  <View style={styles.chartContainer}>
                    <LineChart
                      data={hrChartData}
                      width={screenWidth - spacing.lg * 2}
                      height={180}
                      chartConfig={{
                        backgroundGradientFrom: colors.backgroundSecondary,
                        backgroundGradientTo: colors.backgroundSecondary,
                        color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`,
                        labelColor: (opacity = 1) => colors.textTertiary,
                        decimalPlaces: 0,
                        propsForDots: { r: "0" }, // hide dots for cleaner line
                      }}
                      bezier
                      style={{ borderRadius: borderRadius.lg }}
                    />
                  </View>
                </View>
              )}

              {/* Time in Zone */}
              {hasZoneData && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Time in Zone</Text>
                  <ZoneSpectrumBar seconds={zoneSeconds} />
                </View>
              )}
            </>
          )}

          {/* Exercises Done */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Exercises</Text>
            {workout.exercises.map((wkEx) => {
              const dbEx = getExerciseById(wkEx.exerciseId);
              return (
                <View key={wkEx.id} style={styles.exerciseSummaryRow}>
                  <Text style={styles.exerciseName}>{dbEx?.name || 'Unknown'}</Text>
                  <Text style={styles.exerciseSetsText}>
                    {wkEx.sets.length} sets
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <TextInput
              style={styles.notesInput}
              placeholder="How did you feel? Any injuries or wins?"
              placeholderTextColor={colors.textTertiary}
              multiline
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          <Button
            title="Done"
            variant="primary"
            onPress={handleDone}
            style={styles.doneBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}



const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 0,
    padding: spacing.xs,
  },
  headerTextContainer: {
    alignItems: 'center',
  },
  title: {
    ...textStyles.h1,
    color: colors.primary,
  },
  subtitle: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing['2xl'],
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  statBox: {
    alignItems: 'center',
    minWidth: '28%',
    flex: 1,
  },
  statLabel: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
  },
  statValue: {
    ...textStyles.dataMedium,
    color: colors.textPrimary,
  },
  section: {
    marginBottom: spacing['2xl'],
  },
  sectionTitle: {
    ...textStyles.h4,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  chartContainer: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  exerciseSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  exerciseName: {
    ...textStyles.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  exerciseSetsText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },

  notesInput: {
    ...textStyles.body,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    height: 120,
    textAlignVertical: 'top',
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doneBtn: {
    marginTop: spacing.xl,
    marginBottom: spacing['3xl'],
  },
});
