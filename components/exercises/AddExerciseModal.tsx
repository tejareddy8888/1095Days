import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  Pressable,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useExerciseStore } from '@/stores/exerciseStore';
import { Button, Input } from '@/components/ui';
import {
  ExerciseCategory,
  ExerciseType,
  MuscleGroup,
  EquipmentType,
  ExerciseForce,
  ExerciseLevel,
  ExerciseMechanic,
} from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const exerciseTypes: { label: string; value: ExerciseType }[] = [
  { label: '🏋️ Strength', value: 'strength' },
  { label: '🏃 Cardio', value: 'cardio' },
  { label: '🤸 Bodyweight', value: 'bodyweight' },
];

const muscleGroupOptions: { label: string; value: MuscleGroup }[] = [
  { label: 'Chest', value: 'chest' },
  { label: 'Shoulders', value: 'shoulders' },
  { label: 'Biceps', value: 'biceps' },
  { label: 'Triceps', value: 'triceps' },
  { label: 'Lats', value: 'lats' },
  { label: 'Middle Back', value: 'middle back' },
  { label: 'Lower Back', value: 'lower back' },
  { label: 'Quadriceps', value: 'quadriceps' },
  { label: 'Hamstrings', value: 'hamstrings' },
  { label: 'Glutes', value: 'glutes' },
  { label: 'Calves', value: 'calves' },
  { label: 'Abdominals', value: 'abdominals' },
  { label: 'Forearms', value: 'forearms' },
  { label: 'Traps', value: 'traps' },
  { label: 'Neck', value: 'neck' },
];

const equipmentOptions: { label: string; value: EquipmentType }[] = [
  { label: 'Barbell', value: 'barbell' },
  { label: 'Dumbbell', value: 'dumbbell' },
  { label: 'Cable', value: 'cable' },
  { label: 'Machine', value: 'machine' },
  { label: 'Kettlebells', value: 'kettlebells' },
  { label: 'Bands', value: 'bands' },
  { label: 'Body Only', value: 'body only' },
  { label: 'Other', value: 'other' },
];

export default function AddExerciseModal({ visible, onClose }: Props) {
  const { addCustomExercise } = useExerciseStore();

  const [name, setName] = useState('');
  const [exerciseType, setExerciseType] = useState<ExerciseType>('strength');
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleGroup>('chest');
  const [equipment, setEquipment] = useState<EquipmentType>('barbell');
  const [instructions, setInstructions] = useState('');
  const [error, setError] = useState('');

  const resetForm = () => {
    setName('');
    setExerciseType('strength');
    setPrimaryMuscle('chest');
    setEquipment('barbell');
    setInstructions('');
    setError('');
  };

  const handleSave = () => {
    if (!name.trim()) {
      setError('Exercise name is required');
      return;
    }

    const categoryMap: Record<ExerciseType, ExerciseCategory> = {
      strength: 'strength',
      cardio: 'cardio',
      bodyweight: 'strength',
    };

    addCustomExercise({
      name: name.trim(),
      exerciseType,
      category: categoryMap[exerciseType],
      primaryMuscles: [primaryMuscle],
      secondaryMuscles: [],
      equipment,
      force: exerciseType === 'cardio' ? null : 'push',
      level: 'beginner' as ExerciseLevel,
      mechanic: null as ExerciseMechanic,
      instructions: instructions
        .split('\n')
        .filter((line) => line.trim() !== ''),
    });

    resetForm();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modal}
      >
        {/* Header */}
        <View style={styles.modalHeader}>
          <Pressable onPress={() => { resetForm(); onClose(); }}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Text style={styles.modalTitle}>New Exercise</Text>
          <Pressable onPress={handleSave}>
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.modalContent}
          contentContainerStyle={styles.modalContentInner}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Name */}
          <Input
            label="Exercise Name"
            placeholder="e.g., Cable Fly"
            value={name}
            onChangeText={(text) => {
              setName(text);
              setError('');
            }}
            error={error}
            autoFocus
          />

          {/* Exercise Type */}
          <Text style={styles.fieldLabel}>Type</Text>
          <View style={styles.optionRow}>
            {exerciseTypes.map((t) => (
              <Pressable
                key={t.value}
                style={[
                  styles.optionCard,
                  exerciseType === t.value && styles.optionCardActive,
                ]}
                onPress={() => setExerciseType(t.value)}
              >
                <Text style={styles.optionEmoji}>{t.label.split(' ')[0]}</Text>
                <Text
                  style={[
                    styles.optionLabel,
                    exerciseType === t.value && styles.optionLabelActive,
                  ]}
                >
                  {t.label.split(' ')[1]}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Primary Muscle */}
          <Text style={styles.fieldLabel}>Primary Muscle</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {muscleGroupOptions.map((m) => (
              <Pressable
                key={m.value}
                style={[
                  styles.chip,
                  primaryMuscle === m.value && styles.chipActive,
                ]}
                onPress={() => setPrimaryMuscle(m.value)}
              >
                <Text
                  style={[
                    styles.chipText,
                    primaryMuscle === m.value && styles.chipTextActive,
                  ]}
                >
                  {m.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Equipment */}
          <Text style={styles.fieldLabel}>Equipment</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {equipmentOptions.map((e) => (
              <Pressable
                key={e.value}
                style={[
                  styles.chip,
                  equipment === e.value && styles.chipActive,
                ]}
                onPress={() => setEquipment(e.value)}
              >
                <Text
                  style={[
                    styles.chipText,
                    equipment === e.value && styles.chipTextActive,
                  ]}
                >
                  {e.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Instructions */}
          <Text style={styles.fieldLabel}>Instructions (optional)</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Enter instructions, one step per line..."
            placeholderTextColor={colors.textTertiary}
            value={instructions}
            onChangeText={setInstructions}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cancelText: {
    ...textStyles.body,
    color: colors.textSecondary,
  },
  modalTitle: {
    ...textStyles.h4,
  },
  saveText: {
    ...textStyles.body,
    color: colors.primary,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
  },
  modalContentInner: {
    padding: spacing.lg,
    paddingBottom: spacing['7xl'],
  },
  fieldLabel: {
    ...textStyles.label,
    marginBottom: spacing.md,
    marginTop: spacing.lg,
  },
  optionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  optionCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  optionEmoji: {
    fontSize: 24,
    marginBottom: spacing.xs,
  },
  optionLabel: {
    ...textStyles.bodySmall,
    fontWeight: '500',
  },
  optionLabelActive: {
    color: colors.primary,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textInverse,
    fontWeight: '600',
  },
  textArea: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.lg,
    color: colors.textPrimary,
    fontSize: textStyles.body.fontSize,
    minHeight: 120,
  },
});
