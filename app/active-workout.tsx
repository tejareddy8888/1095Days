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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DraggableFlatList, { 
  ScaleDecorator, 
  RenderItemParams 
} from 'react-native-draggable-flatlist';
import { Swipeable } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { colors, spacing, textStyles, borderRadius, typography, setTypeColors } from '@/constants/theme';
import { useWorkoutStore } from '@/stores/workoutStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { useTemplateStore } from '@/stores/templateStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useBLEStore } from '@/stores/bleStore';
import { Button } from '@/components/ui';
import ExercisePickerModal from '@/components/exercises/ExercisePickerModal';
import RestTimerOverlay from '@/components/workout/RestTimerOverlay';
import PlateCalculatorModal from '@/components/workout/PlateCalculatorModal';
import PlateQuickView from '@/components/workout/PlateQuickView';
import LiveHeartRate from '@/components/ble/LiveHeartRate';
import { startWorkoutForegroundService, stopWorkoutForegroundService } from '@/utils/notifications';
import { WorkoutSet, WorkoutExercise, SetType } from '@/types';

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
  const { id, setNumber, weight, reps, duration, distance, completed, weightUnit, weightString, type } = setInfo;
  const { userProfile } = useSettingsStore();

  const activeUnit = weightUnit || userProfile.weightUnit;
  const isCustom = activeUnit === 'custom';

  const prevDisplay = prevSet 
    ? (isCardio 
        ? `${prevSet.duration || 0}m · ${prevSet.distance || 0}${userProfile.distanceUnit}` 
        : `${prevSet.weightUnit === 'custom' ? (prevSet.weightString || '?') : (prevSet.weight || 0)}${prevSet.weightUnit || userProfile.weightUnit} × ${prevSet.reps || 0}`)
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

  const cycleUnit = () => {
    const units: ('kg' | 'lbs' | 'machine' | 'custom')[] = ['kg', 'lbs', 'machine', 'custom'];
    const currentIdx = units.indexOf(activeUnit);
    const nextUnit = units[(currentIdx + 1) % units.length];
    onUpdate(id, { weightUnit: nextUnit });
  };

  const cycleSetType = () => {
    const types: (SetType)[] = ['normal', 'warmup', 'topset', 'dropset', 'failure', 'myoreps'];
    const currentIdx = types.indexOf(type || 'normal');
    const nextType = types[(currentIdx + 1) % types.length];
    onUpdate(id, { type: nextType, isWarmup: nextType === 'warmup' });
  };

  const getTypeColor = () => {
    switch (type) {
      case 'warmup': return setTypeColors.warmup;
      case 'topset': return setTypeColors.topset;
      case 'dropset': return setTypeColors.dropset;
      case 'failure': return setTypeColors.failure;
      case 'myoreps': return setTypeColors.myoreps;
      default: return setTypeColors.normal;
    }
  };

  const renderRightActions = () => (
    <Pressable onPress={handleRemove} style={styles.swipeDeleteAction}>
      <Ionicons name="trash" size={20} color={colors.textInverse} />
    </Pressable>
  );

  return (
    <Swipeable 
      renderRightActions={renderRightActions}
      friction={2}
      rightThreshold={40}
    >
      <View style={[styles.setRow, completed && styles.setRowCompleted]}>
        <Pressable 
          onPress={cycleSetType}
          onLongPress={handleRemove} 
          style={styles.setNumberContainer}
        >
          <Text style={[styles.setNumber, { color: getTypeColor() }]}>
            {type === 'warmup' ? 'W' : type === 'dropset' ? 'D' : type === 'failure' ? 'F' : type === 'myoreps' ? 'M' : type === 'topset' ? 'T' : setNumber}
          </Text>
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
                  keyboardType={isCustom ? "default" : "decimal-pad"}
                  placeholder={activeUnit}
                  placeholderTextColor={colors.textTertiary}
                  value={isCustom ? (weightString || '') : (weight ? weight.toString() : '')}
                  onChangeText={(val) => {
                    if (isCustom) {
                      onUpdate(id, { weightString: val });
                    } else {
                      onUpdate(id, { weight: parseFloat(val.replace(',', '.')) || undefined });
                    }
                  }}
                />
                <Pressable onPress={cycleUnit} style={styles.unitBadge}>
                  <Text style={styles.unitBadgeText}>{activeUnit}</Text>
                </Pressable>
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
          <Pressable
            style={[styles.checkboxContainer, completed && styles.checkboxContainerCompleted]}
            onPress={() => {
              onUpdate(id, { completed: !completed });
              if (!completed) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              }
            }}
          >
            <View style={[styles.checkbox, completed && styles.checkboxActive]}>
              <Ionicons
                name="checkmark"
                size={18}
                color={completed ? colors.textInverse : colors.border}
              />
            </View>
          </Pressable>
        </View>
      </View>
    </Swipeable>
  );
}

// ─── Active Exercise Card Component ─────────────────────────────────

interface ActiveExerciseCardProps {
  workoutExercise: WorkoutExercise;
  onOpenPlateCalc: (initialWeight?: number) => void;
  drag?: () => void;
  isActive?: boolean;
}

function ActiveExerciseCard({ workoutExercise, onOpenPlateCalc, drag, isActive }: ActiveExerciseCardProps) {
  const { getExerciseById } = useExerciseStore();
  const { addSet, removeSet, updateSet, removeExerciseFromActiveWorkout, history, autoFillFromPrevious } = useWorkoutStore();
  const { userProfile } = useSettingsStore();

  const dbExercise = getExerciseById(workoutExercise.exerciseId);

  const heaviestWeight = React.useMemo(() => {
    return Math.max(...workoutExercise.sets.map(s => s.weight || 0));
  }, [workoutExercise.sets]);

  const previousWorkoutEx = React.useMemo(() => {
    for (const hw of history) {
      const ex = hw.exercises.find(e => e.exerciseId === workoutExercise.exerciseId);
      if (ex) return ex;
    }
    return null;
  }, [history, workoutExercise.exerciseId]);

  if (!dbExercise) return null;

  const isCardio = dbExercise.exerciseType === 'cardio';
  const isBarbell = dbExercise.equipment === 'barbell';

   const handleOptions = () => {
     if (Platform.OS === 'web') {
       const ok = window.confirm(`Remove ${dbExercise.name} from workout?`);
       if (ok) removeExerciseFromActiveWorkout(workoutExercise.id);
     } else {
       const options: { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }[] = [
         { text: 'Cancel', style: 'cancel' },
         { text: 'Remove from Workout', style: 'destructive', onPress: () => removeExerciseFromActiveWorkout(workoutExercise.id) },
       ];

       if (!isCardio) {
         options.splice(1, 0, { 
           text: 'Plate Calculator', 
           style: 'default',
           onPress: () => onOpenPlateCalc(workoutExercise.sets[0]?.weight) 
         });
       }

       Alert.alert('Exercise Options', dbExercise.name, options);
     }
   };

  return (
    <View style={[styles.exerciseCard, isActive && styles.exerciseCardActive]}>
      {/* Header */}
      <View style={styles.exerciseHeader}>
        <View style={styles.exerciseHeaderLeft}>
          <Pressable onLongPress={drag} delayLongPress={100} style={styles.dragHandle}>
            <Ionicons name="menu" size={20} color={colors.textTertiary} />
          </Pressable>
          <Text style={styles.exerciseName}>{dbExercise.name}</Text>
          {previousWorkoutEx && (
            <Pressable 
              onPress={() => autoFillFromPrevious(workoutExercise.id, previousWorkoutEx)}
              style={styles.autoFillButton}
            >
              <Ionicons name="copy-outline" size={18} color={colors.primary} />
            </Pressable>
          )}
        </View>
        <Pressable onPress={handleOptions} style={styles.optionsButton}>
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.primary} />
        </Pressable>
      </View>

      {/* Table Headers */}
      <View style={styles.tableHeader}>
        <Text style={styles.colHeaderSet} numberOfLines={1}>Set</Text>
        <Text style={styles.colHeaderPrev} numberOfLines={1}>Prev</Text>
        <View style={styles.colHeaderInputs}>
          {isCardio ? (
            <>
              <Text style={styles.colHeaderLabel} numberOfLines={1}>Time</Text>
              <Text style={styles.colHeaderLabel} numberOfLines={1}>{userProfile.distanceUnit}</Text>
            </>
          ) : (
            <>
              <Text style={styles.colHeaderLabel} numberOfLines={1}>Weight</Text>
              <Text style={styles.colHeaderLabel} numberOfLines={1}>Reps</Text>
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
      <View style={styles.exerciseFooter}>
        <Pressable onPress={() => addSet(workoutExercise.id)} style={styles.addSetButton}>
          <Text style={styles.addSetText}>+ Add Set</Text>
        </Pressable>
        {isBarbell && heaviestWeight > 0 && (
          <PlateQuickView weight={heaviestWeight} />
        )}
      </View>
    </View>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────

export default function ActiveWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const { templateId } = useLocalSearchParams<{ templateId?: string }>();
  const {
    activeWorkout,
    startEmptyWorkout,
    startWorkoutFromTemplate,
    finishWorkout,
    discardWorkout,
    updateActiveWorkout,
    addExerciseToActiveWorkout,
    reorderExercises,
  } = useWorkoutStore();
  const { getTemplateById } = useTemplateStore();
  const { heartRate, connectedDevice } = useBLEStore();

  const [showPicker, setShowPicker] = useState(false);
  const [plateCalc, setPlateCalc] = useState<{ visible: boolean; initialWeight?: number }>({ visible: false });
  const [recoveryMode, setRecoveryMode] = useState<{ active: boolean; timeLeft: number }>({ active: false, timeLeft: 60 });
  const [, setTick] = useState(0);

  // Initialize
  // Initialize
  useEffect(() => {
    if (!activeWorkout) {
      if (templateId) {
        const template = getTemplateById(templateId);
        if (template) {
          startWorkoutFromTemplate(template);
          const newWk = useWorkoutStore.getState().activeWorkout;
          startWorkoutForegroundService(template.name, undefined, false, undefined, newWk?.startedAt);
        } else {
          startEmptyWorkout(); // fallback
          const newWk = useWorkoutStore.getState().activeWorkout;
          startWorkoutForegroundService('Empty Workout', undefined, false, undefined, newWk?.startedAt);
        }
      } else {
        startEmptyWorkout();
        const newWk = useWorkoutStore.getState().activeWorkout;
        startWorkoutForegroundService('Quick Workout', undefined, false, undefined, newWk?.startedAt);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]); // Only start on mount if no active workout exists

  // Live Timer
  useEffect(() => {
    if (activeWorkout && !recoveryMode.active) {
      const interval = setInterval(() => {
        setTick((t) => t + 1);

        // Update notification occasionally if no heart rate is active
        const now = new Date();
        if (now.getSeconds() === 0 && (!connectedDevice || heartRate === 0)) {
          const { exercises: dbExercises } = useExerciseStore.getState();
          const currentWkEx = activeWorkout.exercises[activeWorkout.exercises.length - 1];
          const dbEx = dbExercises.find(e => e.id === currentWkEx?.exerciseId);
          startWorkoutForegroundService(
            activeWorkout.name || 'Quick Workout', 
            undefined, 
            false, 
            dbEx?.name,
            activeWorkout.startedAt + (activeWorkout.totalPausedDuration || 0)
          );
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeWorkout, recoveryMode.active, connectedDevice, heartRate]);

  // Notification Update. HR recording lives in workoutStore's BLE subscription
  // (not a screen timer) so it keeps recording while the app is backgrounded.
  useEffect(() => {
    if (Platform.OS === 'ios') return; // Skip constant updates on iOS to avoid notification flooding
    if (activeWorkout && connectedDevice && heartRate > 0) {
      // Get current exercise name
      const { exercises: dbExercises } = useExerciseStore.getState();
      const currentWkEx = activeWorkout.exercises[activeWorkout.exercises.length - 1];
      const dbEx = dbExercises.find(e => e.id === currentWkEx?.exerciseId);
      const exerciseName = dbEx ? dbEx.name : undefined;

      const body = `HR: ${heartRate} BPM${exerciseName ? ` | ${exerciseName}` : ''}`;

      // Update notification immediately when HR changes (throttled by OS/library)
      startWorkoutForegroundService(
        activeWorkout.name || 'Quick Workout',
        heartRate,
        false,
        body,
        activeWorkout.startedAt + (activeWorkout.totalPausedDuration || 0)
      );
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
        router.replace('/(tabs)');
      }
    } else {
      Alert.alert('Cancel Workout', 'Are you sure you want to discard this workout?', [
        { text: 'Keep Tracking', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            discardWorkout();
            router.replace('/(tabs)');
          },
        },
      ]);
    }
  };

  const handleMinimize = () => {
    router.replace('/(tabs)');
  };

  const timerDisplay = formatTime(Date.now() - activeWorkout.startedAt - (activeWorkout.totalPausedDuration || 0));

  const renderItem = ({ item, drag, isActive }: RenderItemParams<WorkoutExercise>) => (
    <ScaleDecorator>
      <ActiveExerciseCard 
        workoutExercise={item} 
        onOpenPlateCalc={(weight) => setPlateCalc({ visible: true, initialWeight: weight })}
        drag={drag}
        isActive={isActive}
      />
    </ScaleDecorator>
  );

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Top Header / Status Bar Replacement to avoid Notch overlap */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, spacing.md) }]}>
        <View style={styles.topBarLeft}>
          <Pressable onPress={handleMinimize} style={styles.minimizeBtn}>
            <Ionicons name="chevron-down" size={28} color={colors.primary} />
          </Pressable>
          <View style={styles.timerContainer}>
            <Ionicons name="time" size={22} color={colors.primary} />
            <Text style={styles.timerText} testID="active-workout-timer">{timerDisplay}</Text>
          </View>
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

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <DraggableFlatList
          data={activeWorkout.exercises}
          onDragEnd={({ data }) => reorderExercises(data)}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={
            <TextInput
              style={styles.workoutNameInput}
              value={activeWorkout.name}
              onChangeText={(text) => updateActiveWorkout({ name: text })}
              placeholder="Workout Name"
              placeholderTextColor={colors.textTertiary}
            />
          }
          ListFooterComponent={
            <View style={styles.footerButtonsContainer}>
              <Button
                title="Add Exercise"
                variant="secondary"
                icon={<Ionicons name="add" size={18} color={colors.primary} />}
                onPress={() => setShowPicker(true)}
                style={styles.globalAddButton}
                testID="add-exercise-button"
              />
              <Button
                title="Discard Workout"
                variant="danger"
                icon={<Ionicons name="trash-outline" size={18} color={colors.white} />}
                onPress={handleCancel}
                style={styles.discardButton}
                testID="discard-workout-button"
              />
            </View>
          }
          contentContainerStyle={styles.content}
          style={styles.list}
          containerStyle={{ flex: 1 }}
        />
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
    </View>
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
    paddingBottom: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    zIndex: 10,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  minimizeBtn: {
    padding: spacing.xs,
    marginLeft: -spacing.xs,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  timerText: {
    ...textStyles.h4,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
   finishBtn: {
     paddingHorizontal: spacing.xl,
     backgroundColor: colors.primary,
     borderRadius: spacing.md,
   },
  list: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['7xl'],
  },
  workoutNameInput: {
    ...textStyles.h3,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  exercisesContainer: {
    gap: spacing.xl,
    marginBottom: spacing.xl,
  },
  globalAddButton: {
    marginTop: spacing.md,
  },
  footerButtonsContainer: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  discardButton: {
    marginTop: spacing.xs,
  },
  // Exercise Card
  exerciseCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing.xl,
  },
  exerciseCardActive: {
    borderColor: colors.primary,
    borderWidth: 1,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  exerciseHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  dragHandle: {
    padding: spacing.xs,
  },
  exerciseName: {
    ...textStyles.h4,
    color: colors.textPrimary,
    flex: 1,
  },
  autoFillButton: {
    padding: spacing.xs,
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
    flex: 2,
    justifyContent: 'space-around',
    gap: spacing.xs,
  },
  colHeaderLabel: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    flex: 1,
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
    ...textStyles.dataSmall,
    color: colors.textSecondary,
    textAlign: 'center',
    fontWeight: '700',
  },
  setNumberContainer: {
    width: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.xs,
  },
  setPrevious: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.sm,
    color: colors.textTertiary,
    flex: 1.2,
    textAlign: 'center',
  },
  inputsBlock: {
    flexDirection: 'row',
    flex: 2,
    justifyContent: 'space-around',
    gap: spacing.xs,
  },
  inputContainer: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    flex: 1,
    height: 38,
    position: 'relative',
    borderWidth: 1,
    borderColor: colors.border,
  },
  weightInputContainer: {},
  cellInput: {
    flex: 1,
    fontFamily: typography.fontFamily.monoSemibold,
    fontSize: typography.fontSize.lg,
    fontWeight: '600',
    textAlign: 'center',
    color: colors.textPrimary,
  },
  unitBadge: {
    position: 'absolute',
    top: -8,
    right: -4,
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unitBadgeText: {
    ...textStyles.labelSmall,
    color: colors.primary,
    fontSize: 9,
    fontWeight: 'bold',
  },
  actionsContainer: {
    width: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeDeleteAction: {
    backgroundColor: colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    width: 60,
    marginVertical: 4,
    borderRadius: borderRadius.lg,
  },
  deleteButton: {
    width: 28,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxContainer: {
    padding: spacing.xs,
  },
  checkbox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.backgroundTertiary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  checkboxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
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
  exerciseFooter: {
    flexDirection: 'column',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  recoveryOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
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

