import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { Button } from '@/components/ui';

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

  const workout = history.find((w) => w.id === id);

  const [rpe, setRpe] = useState<number | undefined>(workout?.rpe);
  const [notes, setNotes] = useState<string>(workout?.notes || '');

  // If workout not found (shouldn't happen), go back
  useEffect(() => {
    if (!workout) {
      router.replace('/');
    }
  }, [workout]);

  if (!workout) return null;

  const handleDone = () => {
    updateHistoryWorkout(workout.id, { rpe, notes });
    router.replace('/');
  };

  const totalVolume = workout.exercises.reduce((acc, ex) => {
    const exerciseVolume = ex.sets.reduce((setAcc, set) => {
      return setAcc + (set.weight || 0) * (set.reps || 0);
    }, 0);
    return acc + exerciseVolume;
  }, 0);

  const totalSets = workout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);

  // HR Chart Data
  const hasHRData = (workout.heartRateReadings?.length || 0) > 2;
  let hrChartData = null;
  if (hasHRData && workout.heartRateReadings) {
    // Sample readings if too many (max 20 for chart clarity)
    const readings = workout.heartRateReadings;
    const step = Math.ceil(readings.length / 20);
    const sampled = readings.filter((_, i) => i % step === 0);
    
    hrChartData = {
      labels: sampled.map((_, i) => i % 5 === 0 ? `${i*5}s` : ''),
      datasets: [{
        data: sampled.map(r => r.hr),
        color: (opacity = 1) => `rgba(239, 83, 80, ${opacity})`, // hrZone5
      }]
    };
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Workout Summary</Text>
            <Text style={styles.subtitle}>{workout.name || 'Untitled Workout'}</Text>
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
            {workout.peakHR && (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Est. VO2 Max</Text>
                <Text style={styles.statValue}>{Math.round(15.3 * (workout.peakHR / 60))}</Text>
              </View>
            )}
            {workout.recoveryHR && workout.peakHR ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>HR Recovery</Text>
                <Text style={styles.statValue}>{workout.peakHR - workout.recoveryHR} bpm drop</Text>
              </View>
            ) : null}          </View>

          {/* Heart Rate Chart */}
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
                    color: (opacity = 1) => `rgba(239, 83, 80, ${opacity})`,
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

          {/* RPE Selector */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>How hard was it? (RPE 1-10)</Text>
            <View style={styles.rpeContainer}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <Pressable
                  key={num}
                  style={[
                    styles.rpeButton,
                    rpe === num && styles.rpeButtonActive,
                  ]}
                  onPress={() => setRpe(num)}
                >
                  <Text
                    style={[
                      styles.rpeText,
                      rpe === num && styles.rpeTextActive,
                    ]}
                  >
                    {num}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.rpeLabel}>
              {rpe ? `RPE ${rpe}: ${getRpeDescription(rpe)}` : 'Select exertion level'}
            </Text>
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

function getRpeDescription(rpe: number) {
  if (rpe <= 2) return 'Very Light';
  if (rpe <= 4) return 'Light';
  if (rpe <= 6) return 'Moderate';
  if (rpe <= 8) return 'Hard';
  if (rpe <= 9) return 'Very Hard';
  return 'Maximum Effort';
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
    ...textStyles.h3,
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
  rpeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  rpeButton: {
    width: '18%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
    marginBottom: spacing.xs,
  },
  rpeButtonActive: {
    backgroundColor: colors.primary,
  },
  rpeText: {
    ...textStyles.h4,
    color: colors.textPrimary,
  },
  rpeTextActive: {
    color: colors.textInverse,
  },
  rpeLabel: {
    ...textStyles.bodySmall,
    color: colors.primary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  notesInput: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    height: 120,
    textAlignVertical: 'top',
    color: colors.textPrimary,
    ...textStyles.body,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doneBtn: {
    marginTop: spacing.xl,
    marginBottom: spacing['3xl'],
  },
});
