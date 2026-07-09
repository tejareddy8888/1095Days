import React from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useGoalStore } from '@/stores/goalStore';
import { useTaskStore } from '@/stores/taskStore';
import { colors, textStyles, borderRadius, spacing } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';

export const ActiveGoalsStrip = React.memo(() => {
  const activeGoals = useGoalStore((state) => state.goals).filter(g => g.status === 'active');
  const tasks = useTaskStore((state) => state.tasks);

  if (activeGoals.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.headerText}>Active Goals</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {activeGoals.map((goal) => {
          // Count linked tasks
          const linkedTasks = tasks.filter(t => t.goalId === goal.id && t.status !== 'dropped');
          const completedTasks = linkedTasks.filter(t => t.status === 'done');
          const progress = linkedTasks.length > 0 ? Math.round((completedTasks.length / linkedTasks.length) * 100) : 0;

          return (
            <Pressable
              key={goal.id}
              accessibilityRole="button"
              accessibilityLabel={`Goal ${goal.title}, ${completedTasks.length} of ${linkedTasks.length} tasks done`}
              style={({ pressed }) => [styles.goalCard, pressed && styles.goalCardPressed]}
              onPress={() => router.push('/(tabs)/goals')}
            >
              <Text style={styles.goalTitle} numberOfLines={1}>{goal.title}</Text>
              <View style={styles.progressRow}>
                <Ionicons name="flag" size={12} color={colors.primary} />
                <Text style={styles.progressText}>{completedTasks.length}/{linkedTasks.length} tasks</Text>
              </View>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${progress}%` }]} />
              </View>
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
    gap: spacing.md,
  },
  goalCard: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    width: 200,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  goalCardPressed: {
    opacity: 0.7,
  },
  goalTitle: {
    ...textStyles.body,
    color: colors.textPrimary,
    fontWeight: 'bold',
    marginBottom: spacing.xs,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: 4,
  },
  progressText: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
  },
  progressBarBg: {
    height: 4,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
});

ActiveGoalsStrip.displayName = 'ActiveGoalsStrip';
