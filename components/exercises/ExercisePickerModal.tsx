import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  FlatList,
  Pressable,
  TextInput,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useExerciseStore } from '@/stores/exerciseStore';
import { Exercise } from '@/types';
import { Button } from '@/components/ui';
import AddExerciseModal from './AddExerciseModal';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelectExercises: (exercises: Exercise[]) => void;
  /** Optionally pass already selected exercises to pre-check them */
  initialSelectedIds?: string[];
  /** Allow selecting multiple exercises vs just one */
  multiSelect?: boolean;
}

export default function ExercisePickerModal({
  visible,
  onClose,
  onSelectExercises,
  initialSelectedIds = [],
  multiSelect = true,
}: Props) {
  const { exercises } = useExerciseStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(initialSelectedIds));
  const [showAddModal, setShowAddModal] = useState(false);

  // Reset internal state ONLY when the modal becomes visible
  React.useEffect(() => {
    if (visible) {
      setSelectedIds(new Set(initialSelectedIds));
      setSearchQuery('');
    }
  }, [visible]); // IMPORTANT: Do not include initialSelectedIds here. Since it defaults to `[]`, it changes reference every render and causes infinite resets!

  const filteredExercises = useMemo(() => {
    // BUGFIX: MUST clone the array before sorting so we don't mutate the Zustand store
    let result = [...exercises];
    
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (ex) =>
          ex.name.toLowerCase().includes(q) ||
          ex.primaryMuscles.some((m) => m.toLowerCase().includes(q))
      );
    }
    // Sort selected to the top, then alphabetically
    result.sort((a, b) => {
      const aSel = selectedIds.has(a.id);
      const bSel = selectedIds.has(b.id);
      if (aSel && !bSel) return -1;
      if (!aSel && bSel) return 1;
      return a.name.localeCompare(b.name);
    });
    return result;
  }, [exercises, searchQuery, selectedIds]);

  const toggleSelection = (exercise: Exercise) => {
    if (multiSelect) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(exercise.id)) {
          next.delete(exercise.id);
        } else {
          next.add(exercise.id);
        }
        return next;
      });
    } else {
      setSelectedIds(new Set([exercise.id]));
    }
  };

  const handleDone = () => {
    const selectedExercises = exercises.filter((ex) => selectedIds.has(ex.id));
    onSelectExercises(selectedExercises);
    onClose();
  };

  if (!visible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1000, backgroundColor: colors.background }]}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Cancel</Text>
          </Pressable>
          <Text style={styles.title}>Add Exercise</Text>
          <Pressable onPress={handleDone} style={styles.doneButton}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color={colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            testID="exercise-search-input"
          />
          {searchQuery !== '' && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>

        {selectedIds.size > 0 && multiSelect && (
          <View style={styles.selectionCount}>
            <Text style={styles.selectionCountText}>
              {selectedIds.size} exercise{selectedIds.size > 1 ? 's' : ''} selected
            </Text>
          </View>
        )}

        {/* List */}
        <FlatList
          data={filteredExercises}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isSelected = selectedIds.has(item.id);
            return (
              <Pressable
                style={[styles.exerciseRow, isSelected && styles.exerciseRowSelected]}
                onPress={() => toggleSelection(item)}
                testID={`exercise-row-${item.id}`}
              >
                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName}>{item.name}</Text>
                  <Text style={styles.exerciseMeta}>
                    {item.primaryMuscles.join(', ')} ·{' '}
                    {item.equipment ? item.equipment : 'Bodyweight'}
                  </Text>
                </View>
                <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                  {isSelected && <Ionicons name="checkmark" size={16} color={colors.background} />}
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No exercises found</Text>
              <Pressable style={styles.createButton} onPress={() => setShowAddModal(true)}>
                <Ionicons name="add" size={20} color={colors.primary} />
                <Text style={styles.createButtonText}>Create custom exercise</Text>
              </Pressable>
            </View>
          }
        />
      </SafeAreaView>

      <AddExerciseModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  closeButton: {
    padding: spacing.xs,
  },
  closeText: {
    ...textStyles.body,
    color: colors.textSecondary,
  },
  title: {
    ...textStyles.h4,
  },
  doneButton: {
    padding: spacing.xs,
  },
  doneText: {
    ...textStyles.body,
    fontWeight: '600',
    color: colors.primary,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: borderRadius.md,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    ...textStyles.body,
    flex: 1,
    color: colors.textPrimary,
  },
  selectionCount: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  selectionCountText: {
    ...textStyles.labelSmall,
    color: colors.primary,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing['6xl'],
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  exerciseRowSelected: {
    backgroundColor: colors.primaryMuted,
    marginHorizontal: -spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  exerciseInfo: {
    flex: 1,
    paddingRight: spacing.md,
  },
  exerciseName: {
    ...textStyles.body,
    fontWeight: '500',
    marginBottom: 2,
  },
  exerciseMeta: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.textTertiary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  emptyState: {
    paddingTop: spacing['4xl'],
    alignItems: 'center',
  },
  emptyText: {
    ...textStyles.body,
    color: colors.textSecondary,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primaryMuted,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  createButtonText: {
    ...textStyles.body,
    color: colors.primary,
    fontWeight: '600',
  },
});
