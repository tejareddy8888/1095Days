import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  Pressable,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, spacing, textStyles, borderRadius, typography } from '@/constants/theme';
import { useExerciseStore, ExerciseFilters } from '@/stores/exerciseStore';
import { allCategories, allMuscleGroups, allEquipment } from '@/data/exercises';
import { Badge } from '@/components/ui';
import { Exercise, MuscleGroup, ExerciseCategory, EquipmentType, ExerciseType } from '@/types';
import AddExerciseModal from '@/components/exercises/AddExerciseModal';

// ─── Filter Pill Component ──────────────────────────────────────────

interface FilterPillProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

function FilterPill({ label, active, onPress }: FilterPillProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.filterPill, active && styles.filterPillActive]}
    >
      <Text style={[styles.filterText, active && styles.filterTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

// ─── Exercise Row Component ─────────────────────────────────────────

interface ExerciseRowProps {
  exercise: Exercise;
  onPress: (exercise: Exercise) => void;
}

function ExerciseRow({ exercise, onPress }: ExerciseRowProps) {
  const muscleLabel =
    exercise.primaryMuscles.length > 0
      ? exercise.primaryMuscles
          .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
          .join(', ')
      : 'General';

  const equipmentLabel = exercise.equipment
    ? exercise.equipment.charAt(0).toUpperCase() + exercise.equipment.slice(1)
    : 'No equipment';

  return (
    <Pressable
      style={({ pressed }) => [styles.exerciseRow, pressed && styles.exerciseRowPressed]}
      onPress={() => onPress(exercise)}
    >
      {/* Icon */}
      <View style={styles.exerciseIcon}>
        <Ionicons
          name={
            exercise.exerciseType === 'cardio'
              ? 'bicycle-outline'
              : exercise.exerciseType === 'bodyweight'
              ? 'body-outline'
              : 'barbell-outline'
          }
          size={20}
          color={colors.primary}
        />
      </View>

      {/* Text */}
      <View style={styles.exerciseInfo}>
        <View style={styles.exerciseNameRow}>
          <Text style={styles.exerciseName} numberOfLines={1}>
            {exercise.name}
          </Text>
          {exercise.isCustom && (
            <Badge text="Custom" variant="primary" size="sm" style={styles.customBadge} />
          )}
        </View>
        <Text style={styles.exerciseMeta} numberOfLines={1}>
          {muscleLabel} · {equipmentLabel}
        </Text>
      </View>

      {/* Chevron */}
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );
}

// ─── Section Header ──────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionHeaderText}>{title}</Text>
    </View>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────

export default function ExercisesScreen() {
  const {
    filters,
    setFilter,
    resetFilters,
    getFilteredExercises,
  } = useExerciseStore();

  const [showAddModal, setShowAddModal] = useState(false);

  const filteredExercises = useMemo(() => getFilteredExercises(), [filters]);

  // Group exercises by first letter for the alphabet index
  const groupedData = useMemo(() => {
    const groups: { title: string; data: Exercise[] }[] = [];
    let currentLetter = '';

    filteredExercises.forEach((exercise) => {
      const firstLetter = exercise.name.charAt(0).toUpperCase();
      if (firstLetter !== currentLetter) {
        currentLetter = firstLetter;
        groups.push({ title: firstLetter, data: [] });
      }
      groups[groups.length - 1].data.push(exercise);
    });

    return groups;
  }, [filteredExercises]);

  // Flatten for FlatList with section headers
  const flatData = useMemo(() => {
    const items: ({ type: 'header'; title: string } | { type: 'exercise'; exercise: Exercise })[] = [];
    groupedData.forEach((group) => {
      items.push({ type: 'header', title: group.title });
      group.data.forEach((exercise) => {
        items.push({ type: 'exercise', exercise });
      });
    });
    return items;
  }, [groupedData]);

  const handleExercisePress = useCallback((exercise: Exercise) => {
    router.push({
      pathname: '/exercise/[id]',
      params: { id: exercise.id },
    });
  }, []);

  const exerciseTypeFilters: { label: string; value: ExerciseType | 'all' }[] = [
    { label: 'All', value: 'all' },
    { label: 'Strength', value: 'strength' },
    { label: 'Cardio', value: 'cardio' },
    { label: 'Bodyweight', value: 'bodyweight' },
  ];

  const hasActiveFilters =
    filters.search !== '' ||
    filters.category !== 'all' ||
    filters.muscleGroup !== 'all' ||
    filters.equipment !== 'all' ||
    filters.exerciseType !== 'all';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Exercises</Text>
          <Pressable style={styles.addButton} onPress={() => setShowAddModal(true)}>
            <Ionicons name="add-circle" size={28} color={colors.primary} />
          </Pressable>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons
            name="search"
            size={18}
            color={colors.textTertiary}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises, muscles, equipment..."
            placeholderTextColor={colors.textTertiary}
            value={filters.search}
            onChangeText={(text) => setFilter('search', text)}
            returnKeyType="search"
            autoCorrect={false}
          />
          {filters.search !== '' && (
            <Pressable onPress={() => setFilter('search', '')}>
              <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
            </Pressable>
          )}
        </View>

        {/* Type Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {exerciseTypeFilters.map((f) => (
            <FilterPill
              key={f.value}
              label={f.label}
              active={filters.exerciseType === f.value}
              onPress={() => setFilter('exerciseType', f.value)}
            />
          ))}

          {/* Muscle group filter dropdown indicator */}
          <Pressable
            style={[
              styles.filterPill,
              filters.muscleGroup !== 'all' && styles.filterPillActive,
            ]}
            onPress={() => {
              // Cycle through a few common muscle groups or show picker
              const groups: (MuscleGroup | 'all')[] = [
                'all', 'chest', 'shoulders', 'biceps', 'triceps',
                'quadriceps', 'hamstrings', 'glutes', 'lats', 'abdominals',
              ];
              const currentIdx = groups.indexOf(filters.muscleGroup as MuscleGroup | 'all');
              const nextIdx = (currentIdx + 1) % groups.length;
              setFilter('muscleGroup', groups[nextIdx]);
            }}
          >
            <Ionicons
              name="body-outline"
              size={14}
              color={filters.muscleGroup !== 'all' ? colors.textInverse : colors.textSecondary}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                styles.filterText,
                filters.muscleGroup !== 'all' && styles.filterTextActive,
              ]}
            >
              {filters.muscleGroup === 'all'
                ? 'Muscle'
                : (filters.muscleGroup as string).charAt(0).toUpperCase() +
                  (filters.muscleGroup as string).slice(1)}
            </Text>
          </Pressable>

          {hasActiveFilters && (
            <Pressable style={styles.clearButton} onPress={resetFilters}>
              <Ionicons name="close" size={14} color={colors.error} />
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          )}
        </ScrollView>

        {/* Results Count */}
        <Text style={styles.resultCount}>
          {filteredExercises.length} exercise{filteredExercises.length !== 1 ? 's' : ''}
        </Text>

        {/* Exercise List */}
        <FlatList
          data={flatData}
          keyExtractor={(item, index) =>
            item.type === 'header' ? `header-${item.title}` : `exercise-${item.exercise.id}`
          }
          renderItem={({ item }) => {
            if (item.type === 'header') {
              return <SectionHeader title={item.title} />;
            }
            return (
              <ExerciseRow
                exercise={item.exercise}
                onPress={handleExercisePress}
              />
            );
          }}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🔍</Text>
              <Text style={styles.emptyText}>No exercises found</Text>
              <Text style={styles.emptySubtext}>
                Try adjusting your search or filters
              </Text>
            </View>
          }
        />
      </View>

      {/* Add Exercise Modal */}
      <AddExerciseModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
      />
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
    paddingTop: spacing.sm,
  },
  title: {
    ...textStyles.h1,
  },
  addButton: {
    padding: spacing.xs,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: colors.textPrimary,
    fontSize: textStyles.body.fontSize,
  },
  filterScroll: {
    flexGrow: 0,
    marginBottom: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  filterTextActive: {
    fontFamily: typography.fontFamily.semibold,
    color: colors.textInverse,
    fontWeight: '600',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xxs,
  },
  clearText: {
    ...textStyles.bodySmall,
    color: colors.error,
  },
  resultCount: {
    ...textStyles.labelSmall,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  listContent: {
    paddingBottom: spacing['7xl'],
  },
  sectionHeader: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginTop: spacing.sm,
  },
  sectionHeaderText: {
    ...textStyles.label,
    color: colors.primary,
    fontSize: 14,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  exerciseRowPressed: {
    backgroundColor: colors.backgroundTertiary,
  },
  exerciseIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  exerciseInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  exerciseNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  exerciseName: {
    ...textStyles.body,
    fontWeight: '500',
    flexShrink: 1,
  },
  customBadge: {
    marginLeft: spacing.xs,
  },
  exerciseMeta: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    marginTop: 2,
  },
  emptyState: {
    paddingTop: spacing['6xl'],
    alignItems: 'center',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.lg,
  },
  emptyText: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...textStyles.bodySmall,
    textAlign: 'center',
  },
});
