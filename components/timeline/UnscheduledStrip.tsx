import React from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { useTaskStore } from '@/stores/taskStore';
import { useTimelineStore } from '@/stores/timelineStore';
import { useUIStore } from '@/stores/uiStore';
import { colors, textStyles, borderRadius, spacing } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  date: string;
  onTaskPress?: (taskId: string) => void;
}

export const UnscheduledStrip: React.FC<Props> = React.memo(({ date, onTaskPress }) => {
  const tasks = useTaskStore((s) => s.tasks);
  // Select stable reference; deriving inside the selector returns a new array
  // every snapshot and causes an infinite re-render loop.
  const allBlocks = useTimelineStore((s) => s.blocks);
  const blocks = allBlocks.filter((b) => b.date === date);
  const { selectedTaskIdForTimeline, setSelectedTaskIdForTimeline } = useUIStore();

  const scheduledTaskIds = new Set<string>();
  blocks.forEach((b) => b.taskIds.forEach((id) => scheduledTaskIds.add(id)));

  const unscheduledTasks = tasks.filter(
    (t) =>
      t.scheduledDate === date &&
      (t.status === 'todo' || t.status === 'doing') &&
      !scheduledTaskIds.has(t.id)
  );

  if (unscheduledTasks.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.headerText}>Unscheduled Today</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {unscheduledTasks.map((task) => {
          const isSelected = selectedTaskIdForTimeline === task.id;
          return (
            <Pressable
              key={task.id}
              style={[styles.taskChip, isSelected && styles.selectedChip, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
              onPress={() => {
                if (onTaskPress) {
                  onTaskPress(task.id);
                } else {
                  setSelectedTaskIdForTimeline(isSelected ? null : task.id);
                }
              }}
            >
              <Text style={[styles.taskTitle, isSelected && styles.selectedTitle]}>
                {task.title}
              </Text>
              {task.goalId && <Ionicons name="flag" size={12} color={isSelected ? colors.primary : colors.textSecondary} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  headerText: {
    ...textStyles.label,
    marginBottom: spacing.xs,
  },
  scrollContent: {
    gap: spacing.sm,
  },
  taskChip: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  selectedChip: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  taskTitle: {
    ...textStyles.bodySmall,
    color: colors.textPrimary,
  },
  selectedTitle: {
    color: colors.primary,
    fontWeight: 'bold',
  },
});

UnscheduledStrip.displayName = 'UnscheduledStrip';

