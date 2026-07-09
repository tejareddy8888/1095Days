import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, typography, borderRadius, kanji } from '@/constants/theme';
import { Button, StatTile } from '@/components/ui';
import { useTaskStore } from '@/stores/taskStore';
import { useDeepWorkStore } from '@/stores/deepWorkStore';
import { useGoalStore } from '@/stores/goalStore';
import { toLocalDateKey } from '@/utils/date';
import { deepWorkHours, goalCompletionRate, currentStreak, activeDayKeys } from '@/utils/metrics';
import { weekBounds, findNoUseTasks, planReschedule } from '@/utils/governance';
import type { Task } from '@/types';

type Step = 'reflect' | 'optimize' | 'schedule';
const STEPS: Step[] = ['reflect', 'optimize', 'schedule'];
const STEP_LABEL: Record<Step, string> = { reflect: 'Reflect', optimize: 'Optimize', schedule: 'Schedule' };
const STEP_KANJI: Record<Step, string> = { reflect: kanji.reflect, optimize: kanji.way, schedule: kanji.execute };

export default function GovernanceScreen() {
  const tasksHydrated = useTaskStore((s) => s.hydrated);
  const tasks = useTaskStore((s) => s.tasks);
  const dropTask = useTaskStore((s) => s.dropTask);
  const updateTask = useTaskStore((s) => s.updateTask);

  const deepWorkHydrated = useDeepWorkStore((s) => s.hydrated);
  const deepWorkHistory = useDeepWorkStore((s) => s.history);

  const goalsHydrated = useGoalStore((s) => s.hydrated);
  const goals = useGoalStore((s) => s.goals);

  const [stepIndex, setStepIndex] = useState(0);
  const [keepIds, setKeepIds] = useState<Set<string>>(new Set());
  const step = STEPS[stepIndex];

  const { startKey, endKey, nextWeekStartKey } = useMemo(
    () => weekBounds(toLocalDateKey(new Date())),
    [],
  );

  const noUseTasks = useMemo(
    () => findNoUseTasks(tasks, startKey, endKey),
    [tasks, startKey, endKey],
  );

  const weekGoals = useMemo(
    () => goals.filter((g) => g.periodStart <= endKey && g.periodEnd >= startKey),
    [goals, startKey, endKey],
  );

  const weekStartMs = useMemo(() => new Date(startKey).getTime(), [startKey]);

  const streak = useMemo(() => {
    const doneDates = tasks
      .filter((t) => t.status === 'done' && t.completedAt)
      .map((t) => ({ date: t.completedAt }));
    const dateKeys = activeDayKeys([...deepWorkHistory, ...doneDates]);
    return currentStreak(dateKeys, toLocalDateKey(new Date()));
  }, [tasks, deepWorkHistory]);

  const toggleKeep = (id: string) => {
    setKeepIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const dropIds = noUseTasks.filter((t) => !keepIds.has(t.id)).map((t) => t.id);
  const keepTaskIds = noUseTasks.filter((t) => keepIds.has(t.id)).map((t) => t.id);

  const handleFinish = () => {
    for (const id of dropIds) dropTask(id);
    for (const { id, scheduledDate } of planReschedule(keepTaskIds, nextWeekStartKey)) {
      updateTask(id, { scheduledDate });
    }
    router.back();
  };

  const hydrated = tasksHydrated && deepWorkHydrated && goalsHydrated;

  if (!hydrated) {
    return <SafeAreaView style={styles.container} edges={['top']} />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} testID="governance-close">
          <Ionicons name="close" size={24} color={colors.textSecondary} />
        </Pressable>
        <View style={styles.dots}>
          {STEPS.map((s, i) => (
            <View key={s} style={[styles.dot, i === stepIndex && styles.dotActive]} />
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{STEP_LABEL[step]}</Text>
          <Text style={styles.titleKanji}>{STEP_KANJI[step]}</Text>
        </View>

        {step === 'reflect' && (
          <View style={styles.statsGrid}>
            <StatTile
              label="Deep Work"
              value={deepWorkHours(deepWorkHistory, weekStartMs)}
              unit="hrs"
              framed
              style={styles.statTile}
            />
            <StatTile
              label="Goals Done"
              value={Math.round(goalCompletionRate(weekGoals))}
              unit="%"
              framed
              style={styles.statTile}
            />
            <StatTile label="Streak" value={streak} unit="days" framed style={styles.statTile} />
          </View>
        )}

        {step === 'optimize' && (
          <View style={styles.list}>
            {noUseTasks.length === 0 ? (
              <Text style={styles.empty}>No stale tasks this week — nothing to optimize.</Text>
            ) : (
              <>
                <Text style={styles.hint}>
                  These tasks were scheduled this week but never finished. Keep the ones worth
                  rescheduling — the rest get dropped.
                </Text>
                {noUseTasks.map((t: Task) => {
                  const keep = keepIds.has(t.id);
                  return (
                    <Pressable
                      key={t.id}
                      style={styles.row}
                      onPress={() => toggleKeep(t.id)}
                      testID={`governance-task-${t.id}`}
                    >
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {t.title}
                      </Text>
                      <View style={[styles.badge, keep ? styles.badgeKeep : styles.badgeDrop]}>
                        <Text style={styles.badgeText}>{keep ? 'Keep' : 'Drop'}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </>
            )}
          </View>
        )}

        {step === 'schedule' && (
          <View style={styles.list}>
            <Text style={styles.hint}>
              {dropIds.length} task{dropIds.length !== 1 ? 's' : ''} will be dropped.{' '}
              {keepTaskIds.length} kept task{keepTaskIds.length !== 1 ? 's' : ''} will move to{' '}
              {nextWeekStartKey}.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.actions}>
        {stepIndex > 0 && (
          <Button
            title="Back"
            variant="secondary"
            onPress={() => setStepIndex((i) => i - 1)}
            style={styles.actionBtn}
          />
        )}
        {step !== 'schedule' ? (
          <Button
            title="Next"
            variant="primary"
            onPress={() => setStepIndex((i) => i + 1)}
            style={styles.actionBtn}
            testID="governance-next"
          />
        ) : (
          <Button
            title="Finish"
            variant="primary"
            onPress={handleFinish}
            style={styles.actionBtn}
            testID="governance-finish"
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  closeBtn: {
    padding: spacing.sm,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginRight: spacing['2xl'],
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundTertiary,
  },
  dotActive: {
    backgroundColor: colors.primary,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing['3xl'],
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    ...textStyles.h2,
  },
  titleKanji: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.lg,
    color: colors.primary,
    letterSpacing: 2,
    marginTop: spacing.xxs,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statTile: {
    flex: 1,
  },
  list: {
    gap: spacing.md,
  },
  hint: {
    ...textStyles.bodySmall,
  },
  empty: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowTitle: {
    ...textStyles.body,
    flex: 1,
    marginRight: spacing.md,
  },
  badge: {
    borderRadius: borderRadius.full,
    paddingVertical: spacing.xxs,
    paddingHorizontal: spacing.md,
  },
  badgeKeep: {
    backgroundColor: colors.successMuted,
  },
  badgeDrop: {
    backgroundColor: colors.errorMuted,
  },
  badgeText: {
    ...textStyles.labelSmall,
    color: colors.textPrimary,
    textTransform: 'none',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.xl,
  },
  actionBtn: {
    flex: 1,
  },
});
