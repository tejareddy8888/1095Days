import React, { Suspense } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  borderRadius,
  colors,
  kanji,
  shadows,
  spacing,
  textStyles,
  typography,
} from '@/constants/theme';
import { DayCounter } from '@/components/ui/DayCounter';
import { StatTile } from '@/components/ui/StatTile';
import { useSettingsStore } from '@/stores/settingsStore';
import { useDeepWorkStore } from '@/stores/deepWorkStore';
import { useGoalStore } from '@/stores/goalStore';
import { useSyncStore } from '@/stores/syncStore';
import { useIdentityStore } from '@/stores/identityStore';
import { useTaskStore } from '@/stores/taskStore';
import { deepWorkHours, goalCompletionRate, dokodoDayKeys, currentStreak } from '@/utils/metrics';
import { horizonDayIndex, preceptForDay } from '@/utils/horizon';

const GlobalCaptureBar = React.lazy(() => import('@/components/tasks/GlobalCaptureBar').then(m => ({ default: m.GlobalCaptureBar })));
const InboxList = React.lazy(() => import('@/components/tasks/InboxList').then(m => ({ default: m.InboxList })));
const TimeBlockTimeline = React.lazy(() => import('@/components/timeline/TimeBlockTimeline').then(m => ({ default: m.TimeBlockTimeline })));
const UnscheduledStrip = React.lazy(() => import('@/components/timeline/UnscheduledStrip').then(m => ({ default: m.UnscheduledStrip })));
import { toLocalDateKey } from '@/utils/date';

// Musashi's Dokkōdō — fallback rotation when identityStore.northStar has no
// codeOfConduct precepts yet (see utils/horizon.ts preceptForDay).
const PRECEPTS = [
  'Accept everything just the way it is.',
  'Do not seek pleasure for its own sake.',
  'Do nothing which is of no use.',
  'Think lightly of yourself and deeply of the world.',
];

/**
 * Command Center (Today) — spec §16. The one screen the whole daily loop is
 * reachable from: horizon countdown, output metrics (deep-work hours, goal
 * completion), today's blocks, capture, and a live sync-status chip. All driven
 * by real store data, gated on every source store's hydration so numbers never
 * flash a faked "0" during the cold-boot rehydration race.
 */
export default function TodayScreen() {
  const settingsHydrated = useSettingsStore((s) => s.hydrated);
  const deepWorkHydrated = useDeepWorkStore((s) => s.hydrated);
  const goalsHydrated = useGoalStore((s) => s.hydrated);
  const identityHydrated = useIdentityStore((s) => s.hydrated);
  const deepWorkHistory = useDeepWorkStore((s) => s.history);
  const goals = useGoalStore((s) => s.goals);
  const northStar = useIdentityStore((s) => s.northStar);
  const online = useSyncStore((s) => s.online);
  const pendingCount = useSyncStore((s) => s.outbox.length);
  const tasks = useTaskStore((s) => s.tasks);
  const tasksHydrated = useTaskStore((s) => s.hydrated);
  const hydrated = settingsHydrated && deepWorkHydrated && goalsHydrated && identityHydrated && tasksHydrated;

  const dayIndex = northStar ? horizonDayIndex(northStar.horizonStartDate) : 0;
  const precept = preceptForDay(northStar?.codeOfConduct ?? [], dayIndex, PRECEPTS);

  if (!hydrated) {
    return <SafeAreaView style={styles.container} edges={['top']} />;
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayDeepWorkHours = deepWorkHours(deepWorkHistory, startOfToday.getTime());
  const goalRate = Math.round(goalCompletionRate(goals));
  
  const dokodoKeys = dokodoDayKeys(tasks);
  const dokodoStreak = currentStreak(dokodoKeys, toLocalDateKey(startOfToday));

  const syncLabel = !online
    ? `Offline · ${pendingCount} pending`
    : pendingCount > 0
    ? `Syncing… ${pendingCount}`
    : 'Synced';
  const syncDotColor = !online ? colors.textTertiary : pendingCount > 0 ? colors.primary : colors.success;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ─── Header ─────────────────────────────────────────────── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.wordmark}>Dokodo</Text>
            <Text style={styles.wordmarkKanji}>{kanji.wordmark}</Text>
          </View>
          <View style={styles.syncChip}>
            <View style={[styles.syncDot, { backgroundColor: syncDotColor }]} />
            <Text style={styles.syncText}>{syncLabel}</Text>
          </View>
        </View>

        {/* ─── Horizon countdown ──────────────────────────────────── */}
        <View style={styles.card}>
          <DayCounter startTimestamp={northStar?.horizonStartDate} total={northStar?.horizonDays} />
          <Text style={styles.precept}>&ldquo;{precept}&rdquo;</Text>
        </View>

        {/* ─── Output metrics ─────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <StatTile label="Deep Work" value={`${todayDeepWorkHours}h`} framed style={styles.statTile} />
          </View>
          <View style={styles.statCol}>
            <StatTile label="Goals" value={`${goalRate}%`} framed style={styles.statTile} />
          </View>
          <View style={styles.statCol}>
            <StatTile label="Streak" value={`${dokodoStreak}d`} framed style={styles.statTile} />
          </View>
        </View>

        {/* ─── Today's blocks ─────────────────────────────────────── */}
        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionKanji}>{kanji.way}</Text>
          <Text style={styles.sectionLabel}>Today&rsquo;s blocks</Text>
        </View>
        <Suspense fallback={<View style={{ height: 60 }} />}>
          <UnscheduledStrip date={toLocalDateKey(new Date())} />
        </Suspense>
        <Suspense fallback={<View style={{ height: 350 }} />}>
          <TimeBlockTimeline date={toLocalDateKey(new Date())} />
        </Suspense>

        {/* ─── Capture ────────────────────────────────────────────── */}
        <Suspense fallback={<View style={{ height: 44 }} />}>
          <GlobalCaptureBar />
        </Suspense>

        <Suspense fallback={<View style={{ height: 100 }} />}>
          <InboxList />
        </Suspense>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing['6xl'],
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  wordmark: {
    ...textStyles.h2,
  },
  wordmarkKanji: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.lg,
    color: colors.primary,
    letterSpacing: 2,
    marginTop: spacing.xxs,
  },
  syncChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: borderRadius.full,
    backgroundColor: colors.textTertiary,
  },
  syncText: {
    ...textStyles.labelSmall,
    marginBottom: 0,
  },
  card: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.card,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadows.md,
  },
  precept: {
    ...textStyles.bodySmall,
    fontStyle: 'italic',
    color: colors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCol: {
    flex: 1,
    gap: spacing.xs,
  },
  statTile: {
    ...shadows.md,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  sectionKanji: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.lg,
    color: colors.primary,
  },
  sectionLabel: {
    ...textStyles.label,
  },
  emptyBlocks: {
    alignItems: 'flex-start',
  },
  emptyTitle: {
    ...textStyles.h4,
  },
  emptyBody: {
    ...textStyles.bodySmall,
  },
  captureBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderLight,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xs,
  },
  capturePlus: {
    width: 26,
    height: 26,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureInput: {
    flex: 1,
    color: colors.textPrimary,
    fontFamily: typography.fontFamily.regular,
    fontSize: textStyles.body.fontSize,
    paddingVertical: spacing.xs,
  },
  captureKanji: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.md,
    color: colors.textTertiary,
  },
  capturedList: {
    gap: spacing.sm,
  },
  capturedChip: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  capturedText: {
    ...textStyles.body,
  },
  capturedNote: {
    ...textStyles.labelSmall,
    marginBottom: 0,
  },
});
