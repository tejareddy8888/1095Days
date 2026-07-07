import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, textStyles, borderRadius, shadows } from '@/constants/theme';
import { useExerciseStore } from '@/stores/exerciseStore';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { Badge } from '@/components/ui';
import { MuscleGroup, WorkoutExercise, WorkoutSet } from '@/types';

const screenWidth = Dimensions.get('window').width;

type Tab = 'about' | 'history' | 'charts' | 'records';

/** Pretty-print a muscle group name */
function formatMuscle(muscle: MuscleGroup): string {
  return muscle
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(timestamp));
}

function calculate1RM(weight: number, reps: number, rpe?: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1 && (!rpe || rpe >= 10)) return weight;
  
  // Adjust reps based on RPE (RPE 10 = 0 RIR, RPE 9 = 1 RIR, etc.)
  const effectiveReps = reps + (10 - (rpe || 10));
  
  if (effectiveReps > 12) return weight * (1 + effectiveReps / 30); // Epley
  return weight * (36 / (37 - effectiveReps)); // Brzycki
}

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getExerciseById, deleteCustomExercise } = useExerciseStore();
  const { history, personalRecords } = useWorkoutStore();
  const { userProfile } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<Tab>('about');

  const exercise = getExerciseById(id ?? '');

  const exerciseHistory = useMemo(() => {
    const results: { workoutDate: number; workoutId: string; workoutName: string; exerciseData: WorkoutExercise }[] = [];
    history.forEach(wk => {
      const ex = wk.exercises.find(e => e.exerciseId === id);
      if (ex) {
        results.push({
          workoutDate: wk.completedAt || wk.startedAt,
          workoutId: wk.id,
          workoutName: wk.name || 'Untitled Workout',
          exerciseData: ex,
        });
      }
    });
    return results.sort((a, b) => b.workoutDate - a.workoutDate);
  }, [history, id]);

  const volumeChartData = useMemo(() => {
    if (exerciseHistory.length < 2) return null;
    const recent = [...exerciseHistory].reverse().slice(-10);
    return {
      labels: recent.map(h => {
        const d = new Date(h.workoutDate);
        return `${d.getMonth()+1}/${d.getDate()}`;
      }),
      datasets: [{
        data: recent.map(h => h.exerciseData.sets.reduce((acc, s) => acc + (s.weight || 0) * (s.reps || 0), 0))
      }]
    };
  }, [exerciseHistory]);

  const maxWeightChartData = useMemo(() => {
    if (exerciseHistory.length < 2) return null;
    const recent = [...exerciseHistory].reverse().slice(-10);
    return {
      labels: recent.map(h => {
        const d = new Date(h.workoutDate);
        return `${d.getMonth()+1}/${d.getDate()}`;
      }),
      datasets: [{
        data: recent.map(h => Math.max(...h.exerciseData.sets.map(s => s.weight || 0)))
      }]
    };
  }, [exerciseHistory]);

  const est1RMChartData = useMemo(() => {
    if (exerciseHistory.length < 2) return null;
    const recent = [...exerciseHistory].reverse().slice(-10);
    return {
      labels: recent.map(h => {
        const d = new Date(h.workoutDate);
        return `${d.getMonth()+1}/${d.getDate()}`;
      }),
      datasets: [{
        data: recent.map(h => Math.max(...h.exerciseData.sets.map(s => calculate1RM(s.weight || 0, s.reps || 0, s.rpe))))
      }]
    };
  }, [exerciseHistory]);

  const allTimeBests = useMemo(() => {
    const bests: Record<number, { weight: number; date: number; workoutId: string }> = {};
    exerciseHistory.forEach(h => {
      h.exerciseData.sets.forEach(s => {
        if (!s.reps || !s.weight) return;
        if (!bests[s.reps] || s.weight > bests[s.reps].weight) {
          bests[s.reps] = { weight: s.weight, date: h.workoutDate, workoutId: h.workoutId };
        }
      });
    });
    return Object.entries(bests)
      .map(([reps, data]) => ({ reps: parseInt(reps), ...data }))
      .sort((a, b) => a.reps - b.reps);
  }, [exerciseHistory]);

  const exercisePRs = useMemo(() => {
    return personalRecords
      .filter(pr => pr.exerciseId === id)
      .map(pr => {
        const workout = history.find(wk => wk.id === pr.workoutId);
        return { ...pr, workoutName: workout?.name || 'Untitled Workout' };
      });
  }, [personalRecords, id, history]);

  if (!exercise) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Exercise not found</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backLink}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const handleDelete = () => {
    deleteCustomExercise(exercise.id);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={colors.primary} />
          <Text style={styles.backText}>Exercises</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>{exercise.name}</Text>
          {exercise.isCustom && (
            <Badge text="Custom" variant="primary" size="md" />
          )}
        </View>

        {/* Custom Tabs */}
        <View style={styles.tabsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {(['about', 'history', 'charts', 'records'] as Tab[]).map((tab) => (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={[styles.tab, activeTab === tab && styles.activeTab]}
              >
                <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {activeTab === 'about' && (
          <>
            {/* Quick Info Bar */}
            <View style={styles.infoBar}>
              <View style={styles.infoItem}>
                <Ionicons name="fitness-outline" size={16} color={colors.primary} />
                <Text style={styles.infoText}>
                  {exercise.category.charAt(0).toUpperCase() + exercise.category.slice(1)}
                </Text>
              </View>
              {exercise.equipment && (
                <View style={styles.infoItem}>
                  <Ionicons name="barbell-outline" size={16} color={colors.primary} />
                  <Text style={styles.infoText}>
                    {exercise.equipment.charAt(0).toUpperCase() + exercise.equipment.slice(1)}
                  </Text>
                </View>
              )}
              <View style={styles.infoItem}>
                <Ionicons name="speedometer-outline" size={16} color={colors.primary} />
                <Text style={styles.infoText}>
                  {exercise.level.charAt(0).toUpperCase() + exercise.level.slice(1)}
                </Text>
              </View>
            </View>

            {/* Muscles Section */}
            <Text style={styles.sectionTitle}>Target Muscles</Text>
            <View style={styles.muscleSection}>
              {exercise.primaryMuscles.length > 0 && (
                <View style={styles.muscleGroup}>
                  <Text style={styles.muscleLabel}>Primary</Text>
                  <View style={styles.muscleChips}>
                    {exercise.primaryMuscles.map((m) => (
                      <View key={m} style={styles.muscleChipPrimary}>
                        <Text style={styles.muscleChipTextPrimary}>{formatMuscle(m)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {exercise.secondaryMuscles.length > 0 && (
                <View style={styles.muscleGroup}>
                  <Text style={styles.muscleLabel}>Secondary</Text>
                  <View style={styles.muscleChips}>
                    {exercise.secondaryMuscles.map((m) => (
                      <View key={m} style={styles.muscleChipSecondary}>
                        <Text style={styles.muscleChipTextSecondary}>{formatMuscle(m)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>

            {/* Instructions */}
            {exercise.instructions.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Instructions</Text>
                <View style={styles.instructionsCard}>
                  {exercise.instructions.map((step, i) => (
                    <View key={i} style={styles.instructionStep}>
                      <View style={styles.stepNumber}>
                        <Text style={styles.stepNumberText}>{i + 1}</Text>
                      </View>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Delete button for custom exercises */}
            {exercise.isCustom && (
              <Pressable style={styles.deleteButton} onPress={handleDelete}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
                <Text style={styles.deleteText}>Delete Custom Exercise</Text>
              </Pressable>
            )}
          </>
        )}

        {activeTab === 'history' && (
          <View style={styles.historyList}>
            {exerciseHistory.length > 0 ? (
              exerciseHistory.map((h, idx) => (
                <View key={idx} style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <View>
                      <Text style={styles.historyDate}>{formatDate(h.workoutDate)}</Text>
                      <Text style={styles.historyWorkoutName}>{h.workoutName}</Text>
                    </View>
                    <Pressable onPress={() => router.push({ pathname: '/workout-summary/[id]', params: { id: h.workoutId } })}>
                      <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                    </Pressable>
                  </View>
                  <View style={styles.setsTable}>
                    {h.exerciseData.sets.map((set, sIdx) => (
                      <View key={sIdx} style={styles.setRow}>
                        <Text style={styles.setNum}>Set {set.setNumber}</Text>
                        <Text style={styles.setValue}>
                          {exercise.exerciseType === 'cardio' 
                            ? `${set.duration || 0}m · ${set.distance || 0}${userProfile.distanceUnit}`
                            : `${set.weight || 0}${userProfile.weightUnit} × ${set.reps || 0}`}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="time-outline" size={48} color={colors.textTertiary} />
                <Text style={styles.emptyText}>No history yet</Text>
              </View>
            )}
          </View>
        )}

        {activeTab === 'charts' && (
          <View style={styles.chartsContainer}>
            {volumeChartData ? (
              <>
                <View style={styles.chartCard}>
                  <Text style={styles.chartTitle}>Total Volume ({userProfile.weightUnit})</Text>
                  <LineChart
                    data={volumeChartData}
                    width={screenWidth - spacing.lg * 2}
                    height={180}
                    chartConfig={{
                      backgroundGradientFrom: colors.backgroundSecondary,
                      backgroundGradientTo: colors.backgroundSecondary,
                      color: (opacity = 1) => `rgba(79, 141, 247, ${opacity})`, // zone1 blue
                      labelColor: (opacity = 1) => colors.textTertiary,
                      decimalPlaces: 0,
                      propsForDots: { r: "4", strokeWidth: "2", stroke: colors.primary }
                    }}
                    bezier
                    style={{ borderRadius: borderRadius.lg }}
                  />
                </View>

                <View style={styles.chartCard}>
                  <Text style={styles.chartTitle}>Max Weight ({userProfile.weightUnit})</Text>
                  <LineChart
                    data={maxWeightChartData!}
                    width={screenWidth - spacing.lg * 2}
                    height={180}
                    chartConfig={{
                      backgroundGradientFrom: colors.backgroundSecondary,
                      backgroundGradientTo: colors.backgroundSecondary,
                      color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // coral / live
                      labelColor: (opacity = 1) => colors.textTertiary,
                      decimalPlaces: 1,
                    }}
                    bezier
                    style={{ borderRadius: borderRadius.lg }}
                  />
                </View>

                <View style={styles.chartCard}>
                  <Text style={styles.chartTitle}>Estimated 1RM ({userProfile.weightUnit})</Text>
                  <LineChart
                    data={est1RMChartData!}
                    width={screenWidth - spacing.lg * 2}
                    height={180}
                    chartConfig={{
                      backgroundGradientFrom: colors.backgroundSecondary,
                      backgroundGradientTo: colors.backgroundSecondary,
                      color: (opacity = 1) => `rgba(232, 169, 59, ${opacity})`, // amber
                      labelColor: (opacity = 1) => colors.textTertiary,
                      decimalPlaces: 1,
                    }}
                    bezier
                    style={{ borderRadius: borderRadius.lg }}
                  />
                </View>
              </>
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="analytics-outline" size={48} color={colors.textTertiary} />
                <Text style={styles.emptyText}>Not enough data for charts</Text>
                <Text style={styles.emptySubtext}>Log at least 2 sessions to see progress</Text>
              </View>
            )}
          </View>
        )}

        {activeTab === 'records' && (
          <View style={styles.recordsContainer}>
            <Text style={styles.sectionTitle}>Personal Records</Text>
            <View style={styles.prList}>
              {exercisePRs.length > 0 ? (
                exercisePRs.map(pr => (
                  <View key={pr.id} style={styles.recordCard}>
                    <View style={styles.recordIconContainer}>
                      <Ionicons 
                        name={pr.type === 'maxWeight' ? 'barbell' : pr.type === 'maxReps' ? 'repeat' : 'time'} 
                        size={20} 
                        color={colors.primary} 
                      />
                    </View>
                    <View style={styles.recordInfo}>
                      <Text style={styles.recordType}>
                        {pr.type === 'maxWeight' ? 'Max Weight' : pr.type === 'maxReps' ? 'Max Reps' : 'Max Time'}
                      </Text>
                      <Text style={styles.recordWorkout}>{pr.workoutName}</Text>
                      <Text style={styles.recordDate}>{formatDate(pr.date)}</Text>
                    </View>
                    <Text style={styles.recordValue}>
                      {pr.type === 'maxWeight' ? `${pr.value}${userProfile.weightUnit}` : pr.value}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyTextSmall}>No records yet</Text>
              )}
            </View>

            {exercise.exerciseType !== 'cardio' && allTimeBests.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>All-Time Bests</Text>
                <View style={styles.bestsTable}>
                  <View style={styles.bestsHeader}>
                    <Text style={styles.bestHeaderCell}>Reps</Text>
                    <Text style={styles.bestHeaderCell}>Weight</Text>
                    <Text style={[styles.bestHeaderCell, { flex: 2 }]}>Date</Text>
                  </View>
                  {allTimeBests.map((best, idx) => (
                    <Pressable 
                      key={idx} 
                      style={styles.bestRow}
                      onPress={() => router.push({ pathname: '/workout-summary/[id]', params: { id: best.workoutId } })}
                    >
                      <Text style={styles.bestCell}>{best.reps}</Text>
                      <Text style={[styles.bestCell, { color: colors.primary, fontWeight: '700' }]}>
                        {best.weight}{userProfile.weightUnit}
                      </Text>
                      <Text style={[styles.bestCell, { flex: 2, color: colors.textTertiary }]}>
                        {formatDate(best.date)}
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textTertiary} />
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </View>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  backLink: {
    ...textStyles.body,
    color: colors.primary,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    ...textStyles.body,
    color: colors.primary,
    marginLeft: spacing.xxs,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['7xl'],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
    flexWrap: 'wrap',
  },
  title: {
    ...textStyles.h2,
    flex: 1,
  },
  tabsContainer: {
    marginBottom: spacing.xl,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: 4,
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
  },
  tab: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    minWidth: 80,
  },
  activeTab: {
    backgroundColor: colors.backgroundTertiary,
    ...shadows.sm,
  },
  tabText: {
    ...textStyles.bodySmall,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  activeTabText: {
    color: colors.primary,
  },
  infoBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    marginBottom: spacing['3xl'],
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  infoText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  sectionTitle: {
    ...textStyles.h4,
    marginBottom: spacing.md,
  },
  muscleSection: {
    marginBottom: spacing['3xl'],
  },
  muscleGroup: {
    marginBottom: spacing.md,
  },
  muscleLabel: {
    ...textStyles.labelSmall,
    marginBottom: spacing.sm,
  },
  muscleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  muscleChipPrimary: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryMuted,
  },
  muscleChipTextPrimary: {
    ...textStyles.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
  muscleChipSecondary: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundTertiary,
  },
  muscleChipTextSecondary: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  instructionsCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing['3xl'],
  },
  instructionStep: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primaryMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  stepNumberText: {
    ...textStyles.bodySmall,
    color: colors.primary,
    fontWeight: '700',
    fontSize: 11,
  },
  stepText: {
    ...textStyles.body,
    flex: 1,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    marginTop: spacing.lg,
  },
  deleteText: {
    ...textStyles.body,
    color: colors.error,
  },
  // History Tab
  historyList: {
    gap: spacing.md,
  },
  historyCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  historyDate: {
    ...textStyles.body,
    fontWeight: '600',
  },
  historyWorkoutName: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  setsTable: {
    gap: spacing.xs,
  },
  setRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  setNum: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  setValue: {
    ...textStyles.bodySmall,
    fontWeight: '500',
  },
  emptyState: {
    paddingVertical: spacing['7xl'],
    alignItems: 'center',
  },
  emptyText: {
    ...textStyles.h4,
    color: colors.textTertiary,
    marginTop: spacing.md,
  },
  emptySubtext: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  // Charts Tab
  chartsContainer: {
    gap: spacing.xl,
  },
  chartCard: {
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chartTitle: {
    ...textStyles.label,
    marginBottom: spacing.md,
    color: colors.textSecondary,
  },
  // Records Tab
  recordsContainer: {
    gap: spacing.md,
  },
  prList: {
    gap: spacing.sm,
  },
  recordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  recordIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  recordInfo: {
    flex: 1,
  },
  recordType: {
    ...textStyles.body,
    fontWeight: '700',
  },
  recordWorkout: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  recordDate: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    fontSize: 10,
  },
  recordValue: {
    ...textStyles.h3,
    color: colors.primary,
  },
  emptyTextSmall: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  bestsTable: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  bestsHeader: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundTertiary,
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  bestHeaderCell: {
    flex: 1,
    ...textStyles.labelSmall,
    color: colors.textSecondary,
  },
  bestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  bestCell: {
    flex: 1,
    ...textStyles.bodySmall,
  },
});
