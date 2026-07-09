import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useGoalStore } from '@/stores/goalStore';
import { useGoalProgress } from '@/hooks/useGoalProgress';
import { Goal } from '@/types';
import { Card } from '@/components/ui/Card';
import theme from '@/constants/theme';
import { useIdentityStore } from '@/stores/identityStore';

interface GoalItemProps {
  goal: Goal;
  onPress: (id: string) => void;
}

const GoalItem = React.memo(({ goal, onPress }: GoalItemProps) => {
  const progress = useGoalProgress(goal.id);
  // `?? []` inside the selector would mint a new array every snapshot → infinite loop.
  const pillars = useIdentityStore((state) => state.northStar?.pillars);
  const pillar = pillars?.find((p) => p.id === goal.pillarId);

  const progressPercentage = Math.round(progress * 100);

  return (
    <TouchableOpacity onPress={() => onPress(goal.id)} activeOpacity={0.7}>
      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.goalTitle}>{goal.title}</Text>
          {pillar && (
            <Text style={styles.pillarName}>{pillar.name}</Text>
          )}
        </View>
        <Text style={styles.dates}>
          {goal.periodStart} to {goal.periodEnd}
        </Text>
        
        <View style={styles.progressContainer}>
          <View style={styles.progressBarBg}>
            <View 
              style={[
                styles.progressBarFill, 
                { width: `${progressPercentage}%` }
              ]} 
            />
          </View>
          <Text style={styles.progressText}>{progressPercentage}%</Text>
        </View>
      </Card>
    </TouchableOpacity>
  );
});

interface GoalListProps {
  onEditGoal: (id: string) => void;
}

export const GoalList = React.memo(({ onEditGoal }: GoalListProps) => {
  // Select stable reference; deriving inside the selector returns a new array
  // every snapshot and causes an infinite re-render loop.
  const allGoals = useGoalStore((state) => state.goals);
  const goals = allGoals.filter(g => g.status === 'active');

  const monthlyGoals = goals.filter((g) => g.scope === 'monthly');
  const weeklyGoals = goals.filter((g) => g.scope === 'weekly');

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {monthlyGoals.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Monthly Goals</Text>
          {monthlyGoals.map((g) => (
            <GoalItem key={g.id} goal={g} onPress={onEditGoal} />
          ))}
        </View>
      )}

      {weeklyGoals.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly Goals</Text>
          {weeklyGoals.map((g) => (
            <GoalItem key={g.id} goal={g} onPress={onEditGoal} />
          ))}
        </View>
      )}

      {goals.length === 0 && (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No active goals. Tap + to create one.</Text>
        </View>
      )}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  container: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing['7xl'],
  },
  section: {
    marginBottom: theme.spacing.xl,
  },
  sectionTitle: {
    ...theme.textStyles.h4,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  card: {
    marginBottom: theme.spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.xs,
  },
  goalTitle: {
    ...theme.textStyles.h4,
    flex: 1,
  },
  pillarName: {
    ...theme.textStyles.labelSmall,
    color: theme.colors.info,
    backgroundColor: theme.colors.infoMuted,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    overflow: 'hidden',
  },
  dates: {
    ...theme.textStyles.bodySmall,
    marginBottom: theme.spacing.md,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  progressBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: theme.colors.backgroundTertiary,
    borderRadius: theme.borderRadius.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.success,
    borderRadius: theme.borderRadius.full,
  },
  progressText: {
    ...theme.textStyles.dataSmall,
    color: theme.colors.textSecondary,
    width: 45,
    textAlign: 'right',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing['4xl'],
  },
  emptyText: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
  },
});

GoalItem.displayName = 'GoalItem';
GoalList.displayName = 'GoalList';

