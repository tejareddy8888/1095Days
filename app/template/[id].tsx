import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useTemplateStore } from '@/stores/templateStore';
import { useExerciseStore } from '@/stores/exerciseStore';
import { TemplateExercise, Exercise } from '@/types';
import { Button, Input } from '@/components/ui';
import ExercisePickerModal from '@/components/exercises/ExercisePickerModal';

// ─── Editable Exercise Row ───────────────────────────────────────────

interface EditableExerciseRowProps {
  templateExercise: TemplateExercise;
  exercise: Exercise;
  onUpdate: (updates: Partial<TemplateExercise>) => void;
  onRemove: () => void;
}

function EditableExerciseRow({
  templateExercise,
  exercise,
  onUpdate,
  onRemove,
}: EditableExerciseRowProps) {
  const isCardio = exercise.exerciseType === 'cardio';

  return (
    <View style={styles.exerciseRow}>
      <View style={styles.exerciseHeader}>
        <View style={styles.exerciseNameContainer}>
          <Text style={styles.exerciseName}>{exercise.name}</Text>
          <Text style={styles.exerciseMeta}>
            {exercise.primaryMuscles.join(', ')}
          </Text>
        </View>
        <Pressable onPress={onRemove} style={styles.removeButton}>
          <Ionicons name="close-circle" size={24} color={colors.textTertiary} />
        </Pressable>
      </View>

      <View style={styles.configGrid}>
        <View style={styles.configItem}>
          <Text style={styles.configLabel}>Sets</Text>
          <TextInput
            style={styles.configInput}
            keyboardType="number-pad"
            value={templateExercise.defaultSets.toString()}
            onChangeText={(val) => onUpdate({ defaultSets: parseInt(val) || 1 })}
            testID={`exercise-sets-input-${templateExercise.exerciseId}`}
          />
        </View>

        {isCardio ? (
          <View style={styles.configItem}>
            <Text style={styles.configLabel}>Mins</Text>
            <TextInput
              style={styles.configInput}
              keyboardType="number-pad"
              value={templateExercise.defaultDuration?.toString() || ''}
              onChangeText={(val) => onUpdate({ defaultDuration: parseInt(val) || undefined })}
              placeholder="-"
              placeholderTextColor={colors.textTertiary}
              testID={`exercise-mins-input-${templateExercise.exerciseId}`}
            />
          </View>
        ) : (
          <View style={styles.configItem}>
            <Text style={styles.configLabel}>Reps</Text>
            <TextInput
              style={styles.configInput}
              keyboardType="number-pad"
              value={templateExercise.defaultReps?.toString() || ''}
              onChangeText={(val) => onUpdate({ defaultReps: parseInt(val) || undefined })}
              placeholder="-"
              placeholderTextColor={colors.textTertiary}
              testID={`exercise-reps-input-${templateExercise.exerciseId}`}
            />
          </View>
        )}
      </View>
    </View>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────

export default function TemplateBuilderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';

  const { getTemplateById, addTemplate, updateTemplate, deleteTemplate } = useTemplateStore();
  const { getExerciseById } = useExerciseStore();

  const [name, setName] = useState('');
  const [exercises, setExercises] = useState<TemplateExercise[]>([]);
  const [showPicker, setShowPicker] = useState(false);

  // Initialize data if editing an existing template
  useEffect(() => {
    if (!isNew && id) {
      const existing = getTemplateById(id);
      if (existing) {
        setName(existing.name);
        setExercises(existing.exercises);
      } else {
        router.back();
      }
    }
  }, [id, isNew]);

  const handleSave = () => {
    if (!name.trim()) {
      alert('Please enter a template name.');
      return;
    }
    if (exercises.length === 0) {
      alert('Please add at least one exercise.');
      return;
    }

    if (isNew) {
      addTemplate({ name: name.trim(), exercises });
    } else {
      updateTemplate(id, { name: name.trim(), exercises });
    }
    router.back();
  };

  const handleDelete = () => {
    // Basic JS confirm doesn't work perfectly in RN, we use Alert
    if (Platform.OS === 'web') {
      const ok = window.confirm('Are you sure you want to delete this template?');
      if (ok) {
        deleteTemplate(id);
        router.back();
      }
    } else {
      Alert.alert('Delete Template', 'Are you sure?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteTemplate(id);
            router.back();
          },
        },
      ]);
    }
  };

  const handleSelectExercises = (selectedDbExercises: Exercise[]) => {
    const newTemplateExercises = selectedDbExercises.map((dbEx, index) => {
      // Try to find if it already existed in the template
      const existing = exercises.find((e) => e.exerciseId === dbEx.id);
      if (existing) return existing;

      // Create new template exercise entry
      return {
        exerciseId: dbEx.id,
        order: exercises.length + index,
        defaultSets: 3,
        defaultReps: dbEx.exerciseType === 'cardio' ? undefined : 10,
        defaultDuration: dbEx.exerciseType === 'cardio' ? 15 : undefined,
      } as TemplateExercise;
    });

    setExercises((prev) => {
      // Keep existing exercises that weren't unselected in the picker?
      // For simplicity: the picker currently just ADDS exercises, we don't pass `initialSelectedIds`.
      // Let's just append them if they don't already exist.
      const toAdd = newTemplateExercises.filter(
        (nte) => !prev.some((pe) => pe.exerciseId === nte.exerciseId)
      );
      return [...prev, ...toAdd];
    });
  };

  const updateExercise = (index: number, updates: Partial<TemplateExercise>) => {
    const newExercises = [...exercises];
    newExercises[index] = { ...newExercises[index], ...updates };
    setExercises(newExercises);
  };

  const removeExercise = (index: number) => {
    const newExercises = [...exercises];
    newExercises.splice(index, 1);
    // re-order
    const reordered = newExercises.map((ex, i) => ({ ...ex, order: i }));
    setExercises(reordered);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.headerButton}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{isNew ? 'New Template' : 'Edit Template'}</Text>
          <Pressable onPress={handleSave} style={styles.headerButton}>
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.scrollView} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            {/* Name Input */}
            <View style={styles.nameSection}>
              <Text style={styles.sectionLabel}>Template Name</Text>
              <Input
                placeholder="e.g. Chest & Triceps"
                value={name}
                onChangeText={setName}
                autoFocus={isNew}
                testID="template-name-input"
              />
            </View>

            {/* Exercise List */}
            <View style={styles.exerciseSection}>
              <View style={styles.exerciseHeaderRow}>
                <Text style={styles.sectionLabel}>Exercises</Text>
              </View>

              {exercises.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>Add exercises to build your routine</Text>
                </View>
              ) : (
                <View style={styles.exerciseList}>
                  {exercises.map((templateEx, index) => {
                    const dbExercise = getExerciseById(templateEx.exerciseId);
                    if (!dbExercise) return null;

                    return (
                      <EditableExerciseRow
                        key={`${templateEx.exerciseId}-${index}`}
                        templateExercise={templateEx}
                        exercise={dbExercise}
                        onUpdate={(updates) => updateExercise(index, updates)}
                        onRemove={() => removeExercise(index)}
                      />
                    );
                  })}
                </View>
              )}

              <Button
                title="Add Exercise"
                variant="outline"
                icon={<Ionicons name="add" size={18} color={colors.primary} />}
                onPress={() => setShowPicker(true)}
                style={styles.addExerciseButton}
              />
            </View>

            {/* Danger Zone */}
            {!isNew && (
              <View style={styles.dangerZone}>
                <Pressable onPress={handleDelete} style={styles.deleteButton}>
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                  <Text style={styles.deleteText}>Delete Template</Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>

        <ExercisePickerModal
          visible={showPicker}
          onClose={() => setShowPicker(false)}
          onSelectExercises={handleSelectExercises}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...textStyles.h4,
  },
  headerButton: {
    padding: spacing.xs,
    minWidth: 60,
    alignItems: 'center',
  },
  cancelText: {
    ...textStyles.body,
    color: colors.textSecondary,
  },
  saveText: {
    ...textStyles.body,
    fontWeight: '600',
    color: colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['6xl'],
  },
  sectionLabel: {
    ...textStyles.label,
    marginBottom: spacing.md,
  },
  nameSection: {
    marginBottom: spacing['3xl'],
  },
  exerciseSection: {
    marginBottom: spacing['3xl'],
  },
  exerciseHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  emptyState: {
    padding: spacing.xl,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    marginBottom: spacing.md,
  },
  emptyText: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  exerciseList: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  exerciseRow: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  exerciseNameContainer: {
    flex: 1,
    paddingRight: spacing.md,
  },
  exerciseName: {
    ...textStyles.body,
    fontWeight: '600',
  },
  exerciseMeta: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    marginTop: 2,
  },
  removeButton: {
    padding: 2,
  },
  configGrid: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  configItem: {
    flex: 1,
  },
  configLabel: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  configInput: {
    ...textStyles.body,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    height: 40,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    textAlign: 'center',
  },
  addExerciseButton: {
    marginTop: spacing.xs,
  },
  dangerZone: {
    marginTop: spacing.xl,
    paddingTop: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  deleteButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.errorMuted,
    borderRadius: borderRadius.lg,
  },
  deleteText: {
    ...textStyles.body,
    fontWeight: '600',
    color: colors.error,
  },
});
