import React, { Suspense, useState, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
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
import { toLocalDateKey } from '@/utils/date';
import { useTimelineStore } from '@/stores/timelineStore';

const ProtocolApplier = React.lazy(() =>
  import('@/components/timeline/ProtocolApplier').then((m) => ({
    default: m.ProtocolApplier,
  })),
);
const UnscheduledStrip = React.lazy(() =>
  import('@/components/timeline/UnscheduledStrip').then((m) => ({
    default: m.UnscheduledStrip,
  })),
);
const ActiveGoalsStrip = React.lazy(() =>
  import('@/components/goal/ActiveGoalsStrip').then((m) => ({
    default: m.ActiveGoalsStrip,
  })),
);
const TimeBlockTimeline = React.lazy(() =>
  import('@/components/timeline/TimeBlockTimeline').then((m) => ({
    default: m.TimeBlockTimeline,
  })),
);

/**
 * Plan tab — full day planner with date navigation, protocol applier,
 * unscheduled task strip, and a 24-hour time-block timeline.
 */
export default function PlanScreen() {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const createBlock = useTimelineStore((s) => s.createBlock);

  const dateKey = toLocalDateKey(selectedDate);

  // ── Date navigation ────────────────────────────────────────────
  const goBack = useCallback(() => {
    setSelectedDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 1);
      return d;
    });
  }, []);

  const goForward = useCallback(() => {
    setSelectedDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 1);
      return d;
    });
  }, []);

  const goToday = useCallback(() => {
    setSelectedDate(new Date());
  }, []);

  // ── Display date like "Mon, Jul 7" ────────────────────────────
  const displayDate = selectedDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const isToday = dateKey === toLocalDateKey(new Date());

  // ── FAB handler ───────────────────────────────────────────────
  const handleAddBlock = useCallback(() => {
    const now = new Date();
    const currentHour = now.getHours();
    const startMin = currentHour * 60;
    const endMin = startMin + 60;
    createBlock(dateKey, startMin, endMin, 'New Block', 'shallow');
  }, [dateKey, createBlock]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ─── Header ─────────────────────────────────────────────── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Plan</Text>
            <Text style={styles.titleKanji}>{kanji.way}</Text>
          </View>
        </View>

        {/* ─── Date navigation ────────────────────────────────────── */}
        <View style={styles.dateNav}>
          <Pressable onPress={goBack} hitSlop={12} style={styles.navArrow}>
            <Ionicons
              name="chevron-back"
              size={22}
              color={colors.textSecondary}
            />
          </Pressable>

          <Pressable onPress={goToday}>
            <Text style={styles.dateText}>{displayDate}</Text>
            {!isToday && (
              <Text style={styles.todayHint}>Tap for today</Text>
            )}
          </Pressable>

          <Pressable onPress={goForward} hitSlop={12} style={styles.navArrow}>
            <Ionicons
              name="chevron-forward"
              size={22}
              color={colors.textSecondary}
            />
          </Pressable>
        </View>

        {/* ─── Protocol applier ───────────────────────────────────── */}
        <Suspense fallback={<View style={{ height: 40 }} />}>
          <ProtocolApplier date={dateKey} />
        </Suspense>

        {/* ─── Unscheduled strip ──────────────────────────────────── */}
        <Suspense fallback={<View style={{ height: 60 }} />}>
          <UnscheduledStrip date={dateKey} />
        </Suspense>

        {/* ─── Active Goals strip ─────────────────────────────────── */}
        <Suspense fallback={<View style={{ height: 100 }} />}>
          <ActiveGoalsStrip />
        </Suspense>

        {/* ─── Time block timeline ────────────────────────────────── */}
        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionKanji}>{kanji.way}</Text>
          <Text style={styles.sectionLabel}>Timeline</Text>
        </View>

        <Suspense fallback={<View style={{ height: 350 }} />}>
          <TimeBlockTimeline date={dateKey} />
        </Suspense>
      </ScrollView>

      {/* ─── FAB: Add Block ───────────────────────────────────────── */}
      <Pressable style={styles.fab} onPress={handleAddBlock}>
        <Ionicons name="add" size={28} color={colors.textInverse} />
      </Pressable>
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
    paddingBottom: spacing['7xl'],
    gap: spacing.lg,
  },

  // Header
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

  // Date navigation
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.card,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  navArrow: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: {
    fontFamily: typography.fontFamily.display,
    fontSize: typography.fontSize.xl,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  todayHint: {
    ...textStyles.labelSmall,
    textAlign: 'center',
    marginTop: spacing.xxs,
  },

  // Section labels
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

  // FAB
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing['5xl'],
    width: 56,
    height: 56,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lg,
  },
});
