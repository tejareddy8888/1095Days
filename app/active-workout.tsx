import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { useTemplateStore } from '@/stores/templateStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBLEStore } from '@/stores/bleStore';
import { Button } from '@/components/ui';
import ExercisePickerModal from '@/components/exercises/ExercisePickerModal';
import RestTimerOverlay from '@/components/workout/RestTimerOverlay';
import PlateCalculatorModal from '@/components/workout/PlateCalculatorModal';
import LiveHeartRate from '@/components/ble/LiveHeartRate';
import { WorkoutExercise, WorkoutSet, Exercise } from '@/types';

// ─── Format Utils ────────────────────────────────────────────────────

function formatTime(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// ─── Active Set Row Component ──────────────────────────────────────

interface SetRowProps {
  setInfo: WorkoutSet;
  prevSet?: WorkoutSet;
  workoutExerciseId: string;
  isCardio: boolean;
  onUpdate: (setId: string, updates: Partial<WorkoutSet>) => void;
  onRemove: (setId: string) => void;
}

function SetRow({ setInfo, prevSet, workoutExerciseId, isCardio, onUpdate, onRemove }: SetRowProps) {
  const { id, setNumber, weight, reps, duration, distance, completed } = setInfo;
  const { userProfile } = useSettingsStore();

  const prevDisplay = prevSet 
    ? (isCardio 
        ? `${prevSet.duration || 0}m · ${prevSet.distance || 0}${userProfile.distanceUnit}` 
        : `${prevSet.weight || 0}${userProfile.weightUnit} × ${prevSet.reps || 0}`)
    : '-';

  const handleRemove = () => {
    if (Platform.OS === 'web') {
      const ok = window.confirm(`Remove set ${setNumber}?`);
      if (ok) onRemove(id);
    } else {
      Alert.alert('Remove Set', `Are you sure you want to remove set ${setNumber}?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => onRemove(id) },
      ]);
    }
  };

  return (
    <View style={[styles.setRow, completed && styles.setRowCompleted]}>
      <Pressable onLongPress={handleRemove} style={styles.setNumberContainer}>
        <Text style={styles.setNumber}>{setNumber}</Text>
      </Pressable>

      {/* Previous info */}
      <Text style={styles.setPrevious}>{prevDisplay}</Text> 

      {/* Inputs block depending on exercise type */}
      <View style={styles.inputsBlock}>
        {isCardio ? (
          <>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.cellInput}
                keyboardType="number-pad"
                placeholder="min"
                placeholderTextColor={colors.textTertiary}
                value={duration ? duration.toString() : ''}
                onChangeText={(val) => onUpdate(id, { duration: parseInt(val) || undefined })}
              />
            </View>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.cellInput}
                keyboardType="decimal-pad"
                placeholder={userProfile.distanceUnit}
                placeholderTextColor={colors.textTertiary}
                value={distance ? distance.toString() : ''}
                onChangeText={(val) => onUpdate(id, { distance: parseFloat(val.replace(',', '.')) || undefined })}
              />
            </View>
          </>
        ) : (
          <>
            <View style={[styles.inputContainer, styles.weightInputContainer]}>
              <TextInput
                style={styles.cellInput}
                keyboardType="decimal-pad"
                placeholder={userProfile.weightUnit}
                placeholderTextColor={colors.textTertiary}
                value={weight ? weight.toString() : ''}
                onChangeText={(val) => onUpdate(id, { weight: parseFloat(val.replace(',', '.')) || undefined })}
              />
            </View>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.cellInput}
                keyboardType="number-pad"
                placeholder="reps"
                placeholderTextColor={colors.textTertiary}
                value={reps ? reps.toString() : ''}
                onChangeText={(val) => onUpdate(id, { reps: parseInt(val) || undefined })}
              />
            </View>
          </>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        {/* Delete button */}
        {!completed && (
          <Pressable onPress={handleRemove} style={styles.deleteButton}>
            <Ionicons name="trash-outline" size={16} color={colors.error} />
          </Pressable>
        )}

        {/* Checkbox */}
        <Pressable
          style={[styles.checkboxContainer, completed && styles.checkboxContainerCompleted]}
          onPress={() => onUpdate(id, { completed: !completed })}
        >
          <Ionicons
            name="checkmark"
            size={18}
            color={completed ? colors.textInverse : 'transparent'}
          />
        </Pressable>
      </View>
    </View>
  );
}

// ─── Active Exercise Card Component ─────────────────────────────────

interface ActiveExerciseCardProps {
  workoutExercise: WorkoutExercise;
  onOpenPlateCalc: (initialWeight?: number) => void;
}

function ActiveExerciseCard({ workoutExercise, onOpenPlateCalc }: ActiveExerciseCardProps) {
  const { getExerciseById } = useExerciseStore();
  const { addSet, removeSet, updateSet, removeExerciseFromActiveWorkout, history } = useWorkoutStore();
  const { userProfile } = useSettingsStore();

  const dbExercise = getExerciseById(workoutExercise.exerciseId);
  if (!dbExercise) return null;

  const isCardio = dbExercise.exerciseType === 'cardio';

  const previousWorkoutEx = React.useMemo(() => {
    for (const hw of history) {
      const ex = hw.exercises.find(e => e.exerciseId === workoutExercise.exerciseId);
      if (ex) return ex;
    }
    return null;
  }, [history, workoutExercise.exerciseId]);

  const handleOptions = () => {
    const options = [
      { text: 'Cancel', style: 'cancel' as const },
      { text: 'Remove from Workout', style: 'destructive' as const, onPress: () => removeExerciseFromActiveWorkout(workoutExercise.id) },
    ];

    if (!isCardio) {
      options.splice(1, 0, { 
        text: 'Plate Calculator', 
        style: 'default' as const,
        onPress: () => onOpenPlateCalc(workoutExercise.sets[0]?.weight) 
      });
    }

    if (Platform.OS === 'web') {
      const ok = window.confirm(`Remove ${dbExercise.name} from workout?`);
      if (ok) removeExerciseFromActiveWorkout(workoutExercise.id);
    } else {
      Alert.alert('Exercise Options', dbExercise.name, options);
    }
  };

  return (
    <View style={styles.exerciseCard}>
      {/* Header */}
      <View style={styles.exerciseHeader}>
        <Text style={styles.exerciseName}>{dbExercise.name}</Text>
        <Pressable onPress={handleOptions} style={styles.optionsButton}>
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.primary} />
        </Pressable>
      </View>

      {/* Table Headers */}
      <View style={styles.tableHeader}>
        <Text style={styles.colHeaderSet}>Set</Text>
        <Text style={styles.colHeaderPrev}>Previous</Text>
        <View style={styles.colHeaderInputs}>
          {isCardio ? (
            <>
              <Text style={styles.colHeaderLabel}>Time</Text>
              <Text style={styles.colHeaderLabel}>{userProfile.distanceUnit}</Text>
            </>
          ) : (
            <>
              <Text style={styles.colHeaderLabel}>{userProfile.weightUnit}</Text>
              <Text style={styles.colHeaderLabel}>Reps</Text>
            </>
          )}
        </View>
        <View style={styles.colHeaderCheck} />
      </View>

      {/* Rows */}
      {workoutExercise.sets.map((set, index) => {
        const prevSet = previousWorkoutEx?.sets[index];
        return (
          <SetRow
            key={set.id}
            setInfo={set}
            prevSet={prevSet}
            workoutExerciseId={workoutExercise.id}
            isCardio={isCardio}
            onUpdate={(setId, updates) => updateSet(workoutExercise.id, setId, updates)}
            onRemove={(setId) => removeSet(workoutExercise.id, setId)}
          />
        );
      })}

      {/* Footer / Add Set */}
      <Pressable onPress={() => addSet(workoutExercise.id)} style={styles.addSetButton}>
        <Text style={styles.addSetText}>+ Add Set</Text>
      </Pressable>
    </View>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────

export default function ActiveWorkoutScreen() {
  const { templateId } = useLocalSearchParams<{ templateId?: string }>();
  const {
    activeWorkout,
    startEmptyWorkout,
    startWorkoutFromTemplate,
    finishWorkout,
    discardWorkout,
    updateActiveWorkout,
    addExerciseToActiveWorkout,
    addHeartRateReading,
  } = useWorkoutStore();
  const { getTemplateById } = useTemplateStore();
  const { heartRate, connectedDevice } = useBLEStore();

  const [showPicker, setShowPicker] = useState(false);
  const [plateCalc, setPlateCalc] = useState<{ visible: boolean; initialWeight?: number }>({ visible: false });
  const [recoveryMode, setRecoveryMode] = useState<{ active: boolean; timeLeft: number }>({ active: false, timeLeft: 60 });
  const [, setTick] = useState(0);

  // Initialize
  useEffect(() => {
    if (!activeWorkout) {
      if (templateId) {
        const template = getTemplateById(templateId);
        if (template) {
          startWorkoutFromTemplate(template);
        } else {
          startEmptyWorkout(); // fallback
        }
      } else {
        startEmptyWorkout();
      }
    }
  }, [activeWorkout, templateId]);

  // Live Timer
  useEffect(() => {
    if (activeWorkout && !recoveryMode.active) {
      const interval = setInterval(() => {
        setTick((t) => t + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeWorkout, recoveryMode.active]);

  // HR Recording (every 5s)
  useEffect(() => {
    if (activeWorkout && connectedDevice && heartRate > 0) {
      const interval = setInterval(() => {
        const { rrIntervals, clearRRIntervals } = useBLEStore.getState();
        addHeartRateReading({
          timestamp: Date.now(),
          hr: heartRate,
          rrIntervals: [...rrIntervals],
        });
        clearRRIntervals();
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [activeWorkout, connectedDevice, heartRate]);

  // Recovery Timer
  useEffect(() => {
    if (recoveryMode.active && recoveryMode.timeLeft > 0) {
      const interval = setInterval(() => {
        setRecoveryMode((prev) => ({ ...prev, timeLeft: prev.timeLeft - 1 }));
      }, 1000);
      return () => clearInterval(interval);
    } else if (recoveryMode.active && recoveryMode.timeLeft <= 0) {
      finalizeWorkout();
    }
  }, [recoveryMode]);

  if (!activeWorkout) return null;

  const handleFinish = () => {
    if (connectedDevice && heartRate > 0) {
      setRecoveryMode({ active: true, timeLeft: 60 });
    } else {
      finalizeWorkout();
    }
  };

  const finalizeWorkout = () => {
    setRecoveryMode({ active: false, timeLeft: 0 });
    if (connectedDevice && heartRate > 0) {
      updateActiveWorkout({ recoveryHR: heartRate });
    }
    const workoutId = finishWorkout();
    if (workoutId) {
      router.replace({
        pathname: '/workout-summary/[id]',
        params: { id: workoutId },
      });
    } else {
      router.replace('/');
    }
  };

  const handleCancel = () => {
    if (Platform.OS === 'web') {
      const ok = window.confirm('Are you sure you want to discard this workout?');
      if (ok) {
        discardWorkout();
        router.back();
      }
    } else {
      Alert.alert('Cancel Workout', 'Are you sure you want to discard this workout?', [
        { text: 'Keep Tracking', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            discardWorkout();
            router.back();
          },
        },
      ]);
    }
  };

  const timerDisplay = formatTime(Date.now() - activeWorkout.startedAt);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Top Floating Bar */}
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <Pressable onPress={handleCancel} style={styles.timerContainer}>
              <Ionicons name="time-outline" size={20} color={colors.primary} />
              <Text style={styles.timerText}>{timerDisplay}</Text>
            </Pressable>
            <LiveHeartRate />
          </View>
          <Button 
            title="Finish" 
            variant="primary" 
            size="sm" 
            onPress={handleFinish} 
            style={styles.finishBtn} 
          />
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* Workout Name Header */}
          <TextInput
            style={styles.workoutNameInput}
            value={activeWorkout.name}
            onChangeText={(text) => updateActiveWorkout({ name: text })}
            placeholder="Workout Name"
            placeholderTextColor={colors.textTertiary}
          />

          {/* Exercises */}
          <View style={styles.exercisesContainer}>
            {activeWorkout.exercises.map((wkEx) => (
              <ActiveExerciseCard 
                key={wkEx.id} 
                workoutExercise={wkEx} 
                onOpenPlateCalc={(weight) => setPlateCalc({ visible: true, initialWeight: weight })}
              />
            ))}
          </View>

          {/* Add Exercise */}
          <Button
            title="Add Exercise"
            variant="secondary"
            icon={<Ionicons name="add" size={18} color={colors.primary} />}
            onPress={() => setShowPicker(true)}
            style={styles.globalAddButton}
          />
        </ScrollView>
      </KeyboardAvoidingView>

      <ExercisePickerModal
        visible={showPicker}
        onClose={() => setShowPicker(false)}
        onSelectExercises={(exercises) => {
          exercises.forEach((ex) => {
            addExerciseToActiveWorkout(
              ex.id,
              ex.exerciseType === 'cardio' ? 1 : 3, // default sets
              ex.exerciseType === 'cardio' ? undefined : 10,
              ex.exerciseType === 'cardio' ? 15 : undefined
            );
          });
        }}
      />

      <PlateCalculatorModal
        visible={plateCalc.visible}
        initialWeight={plateCalc.initialWeight}
        onClose={() => setPlateCalc({ visible: false })}
      />
      
      {/* Floating Rest Timer */}
      <RestTimerOverlay />

      {/* Recovery HR Modal */}
      <Modal visible={recoveryMode.active} transparent animationType="fade">
        <View style={styles.recoveryOverlay}>
          <View style={styles.recoveryContent}>
            <Text style={styles.recoveryTitle}>Measuring Recovery...</Text>
            <Text style={styles.recoveryText}>Please stay still. Capturing your heart rate drop for accurate fitness metrics.</Text>
            
            <View style={styles.recoveryPulseContainer}>
              <Ionicons name="heart" size={64} color={colors.error} />
              <Text style={styles.recoveryHRText}>{heartRate} BPM</Text>
            </View>

            <Text style={styles.recoveryCountdown}>{recoveryMode.timeLeft}s</Text>

            <Button title="Skip & Save" variant="outline" onPress={finalizeWorkout} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardAvoid: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    zIndex: 10,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  timerText: {
    ...textStyles.h4,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  finishBtn: {
    paddingHorizontal: spacing.xl,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['7xl'],
  },
  workoutNameInput: {
    ...textStyles.h1,
    color: colors.textPrimary,
    marginBottom: spacing['3xl'],
  },
  exercisesContainer: {
    gap: spacing.xl,
    marginBottom: spacing.xl,
  },
  globalAddButton: {
    marginTop: spacing.md,
  },
  // Exercise Card
  exerciseCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  exerciseName: {
    ...textStyles.h4,
    color: colors.primary,
  },
  optionsButton: {
    padding: spacing.xs,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  colHeaderSet: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    width: 32,
    textAlign: 'center',
  },
  colHeaderPrev: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    flex: 1,
    textAlign: 'center',
  },
  colHeaderInputs: {
    flexDirection: 'row',
    width: 140,
    justifyContent: 'space-around',
  },
  colHeaderLabel: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    width: 60,
    textAlign: 'center',
  },
  colHeaderCheck: {
    width: 64,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.lg,
  },
  setRowCompleted: {
    backgroundColor: colors.primaryMuted,
  },
  setNumber: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    fontWeight: '600',
  },
  setNumberContainer: {
    width: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  setPrevious: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    flex: 1,
    textAlign: 'center',
  },
  inputsBlock: {
    flexDirection: 'row',
    width: 140,
    justifyContent: 'space-around',
  },
  inputContainer: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    width: 60,
    height: 36,
  },
  weightInputContainer: {},
  cellInput: {
    flex: 1,
    color: colors.textPrimary,
    ...textStyles.body,
    textAlign: 'center',
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 64,
    justifyContent: 'flex-end',
  },
  deleteButton: {
    width: 28,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxContainer: {
    width: 36,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxContainerCompleted: {},
  addSetButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
  addSetText: {
    ...textStyles.body,
    color: colors.primary,
    fontWeight: '600',
  },
  recoveryOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recoveryContent: {
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.xl,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
    width: '80%',
  },
  recoveryTitle: {
    ...textStyles.h3,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  recoveryText: {
    ...textStyles.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  recoveryPulseContainer: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  recoveryHRText: {
    ...textStyles.h2,
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  recoveryCountdown: {
    ...textStyles.h1,
    color: colors.primary,
    marginBottom: spacing.xl,
  },
});

