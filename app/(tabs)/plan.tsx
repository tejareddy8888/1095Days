import React, { Suspense, useState, useCallback, useRef, useEffect } from 'react';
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
import { TimeBlock } from '@/types';
import { BlockEditorSheet } from '@/components/timeline/BlockEditorSheet';
import { useTaskStore } from '@/stores/taskStore';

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
const TaskComposerSheet = React.lazy(() =>
  import('@/components/tasks/TaskComposerSheet').then((m) => ({
    default: m.TaskComposerSheet,
  })),
);

/**
 * Plan tab — full day planner with date navigation, protocol applier,
 * unscheduled task strip, and a 24-hour time-block timeline.
 */
export default function PlanScreen() {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [focusMinute, setFocusMinute] = useState<number | null>(null);
  
  // Block Editor state (for editing existing blocks)
  const [editorVisible, setEditorVisible] = useState(false);
  const [editorStartMin, setEditorStartMin] = useState(0);
  const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null);

  // Task Composer state (for new tasks/blocks)
  const [composerVisible, setComposerVisible] = useState(false);
  const [composerStartMin, setComposerStartMin] = useState(0);
  const [composerEditId, setComposerEditId] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);

  const dateKey = toLocalDateKey(selectedDate);
  const allDayTasks = useTaskStore((s) =>
    s.tasks.filter((t) => t.scheduledDate === dateKey && t.allDay && t.status !== 'dropped')
  );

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

  const generateRecurringTasks = useTaskStore(s => s.generateRecurringTasks);

  useEffect(() => {
    generateRecurringTasks(dateKey);
  }, [dateKey, generateRecurringTasks]);

  // ── Handlers ──────────────────────────────────────────────

  // Timeline empty-slot tap
  const handleSlotPress = useCallback((minute: number) => {
    setComposerStartMin(minute);
    setComposerVisible(true);
  }, []);

  // FAB → new block starting at the next full hour
  const handleAddBlock = useCallback(() => {
    let nextHourMin = (new Date().getHours() + 1) * 60;
    if (nextHourMin > 1380) nextHourMin = 1380;
    setComposerStartMin(nextHourMin);
    setComposerVisible(true);
  }, []);

  // Long-press a block → edit it
  const handleBlockLongPress = useCallback((block: TimeBlock) => {
    setEditingBlock(block);
    setEditorStartMin(block.startMin);
    setEditorVisible(true);
  }, []);

  // After saving an existing block edit
  const handleBlockSaved = useCallback((startMin: number) => {
    setFocusMinute(startMin);
    scrollRef.current?.scrollToEnd({ animated: true });
  }, []);

  // After saving a new task from composer
  const handleComposerSaved = useCallback(
    (result: { startMin?: number; allDay: boolean }) => {
      if (!result.allDay && result.startMin !== undefined) {
        setFocusMinute(result.startMin);
        scrollRef.current?.scrollToEnd({ animated: true });
      }
    },
    []
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        ref={scrollRef}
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
          <UnscheduledStrip 
            date={dateKey} 
            onTaskPress={(id) => {
              setComposerEditId(id);
              setComposerVisible(true);
            }} 
          />
        </Suspense>

        {/* ─── Active Goals strip ─────────────────────────────────── */}
        <Suspense fallback={<View style={{ height: 100 }} />}>
          <ActiveGoalsStrip />
        </Suspense>

        {/* ─── All-Day Tasks strip ─────────────────────────────────── */}
        {allDayTasks.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.allDayStrip}>
            {allDayTasks.map(task => (
              <Pressable
                key={task.id}
                onPress={() => {
                  setComposerEditId(task.id);
                  setComposerVisible(true);
                }}
                style={styles.allDayCapsule}
                hitSlop={8}
              >
                <Text style={styles.allDayText}>{task.title}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* ─── Time block timeline ────────────────────────────────── */}
        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionKanji}>{kanji.way}</Text>
          <Text style={styles.sectionLabel}>Timeline</Text>
        </View>

        <Suspense fallback={<View style={{ height: 350 }} />}>
          <TimeBlockTimeline
            date={dateKey}
            focusMinute={focusMinute}
            onSlotPress={handleSlotPress}
            onBlockLongPress={handleBlockLongPress}
          />
        </Suspense>
      </ScrollView>

      {/* ─── FAB: Add Block ───────────────────────────────────────── */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add time block"
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={handleAddBlock}
      >
        <Ionicons name="add" size={28} color={colors.textInverse} />
      </Pressable>

      {/* ─── Block editor sheet (Edit mode only) ──────────────────── */}
      <BlockEditorSheet
        visible={editorVisible}
        date={dateKey}
        initialStartMin={editorStartMin}
        block={editingBlock}
        onClose={() => setEditorVisible(false)}
        onSaved={handleBlockSaved}
      />

      {/* ─── Task Composer sheet (Create mode) ────────────────────── */}
      <Suspense fallback={null}>
        <TaskComposerSheet
          visible={composerVisible}
          date={dateKey}
          initialStartMin={composerStartMin}
          editTaskId={composerEditId || undefined}
          onClose={() => {
            setComposerVisible(false);
            setComposerEditId(null);
          }}
          onSaved={handleComposerSaved}
        />
      </Suspense>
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

  // All-Day Strip
  allDayStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  allDayCapsule: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    minHeight: 44,
    justifyContent: 'center',
    ...shadows.sm,
  },
  allDayText: {
    ...textStyles.bodySmall,
    fontFamily: typography.fontFamily.medium,
    color: colors.textPrimary,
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
  fabPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
