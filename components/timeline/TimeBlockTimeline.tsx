import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useTimelineStore } from '@/stores/timelineStore';
import { useTaskStore } from '@/stores/taskStore';
import { useCalendarStore } from '@/stores/calendarStore';
import { useUIStore } from '@/stores/uiStore';
import { colors, textStyles, borderRadius, spacing, typography } from '@/constants/theme';
import { TimeBlock } from '@/types';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  date: string;
  /** Minute-of-day to scroll into view (e.g. a freshly created block). */
  focusMinute?: number | null;
  /** Tap on an empty slot — receives the tapped minute-of-day. */
  onSlotPress?: (minute: number) => void;
  /** Long-press on a block (e.g. to edit it). */
  onBlockLongPress?: (block: TimeBlock) => void;
}

const HOUR_HEIGHT = 60;
const TIMELINE_HEIGHT = 24 * HOUR_HEIGHT;
const VIEWPORT_HEIGHT = 350;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const offsetForMinute = (minute: number) =>
  Math.max(0, Math.min((minute / 60) * HOUR_HEIGHT - HOUR_HEIGHT, TIMELINE_HEIGHT - VIEWPORT_HEIGHT));

export const TimeBlockTimeline: React.FC<Props> = React.memo(({ date, focusMinute, onSlotPress, onBlockLongPress }) => {
  // Select stable reference; deriving inside the selector returns a new array
  // every snapshot and causes an infinite re-render loop.
  const allBlocks = useTimelineStore((s) => s.blocks);
  const localBlocks = useMemo(() => allBlocks.filter((b) => b.date === date), [allBlocks, date]);
  const updateBlock = useTimelineStore((s) => s.updateBlock);
  const tasks = useTaskStore((s) => s.tasks);
  
  const calendarEvents = useCalendarStore((s) => s.eventsByDate[date] || []);
  const fetchCalendarEvents = useCalendarStore((s) => s.fetchEvents);

  const { selectedTaskIdForTimeline, setSelectedTaskIdForTimeline } = useUIStore();
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    fetchCalendarEvents(date);
  }, [date, fetchCalendarEvents]);

  const blocks = useMemo(() => {
    const pushedCalendarIds = new Set(localBlocks.map(b => b.calendarEventId).filter(Boolean));
    const ghostBlocks: TimeBlock[] = calendarEvents
      .filter(e => !e.isAllDay && !pushedCalendarIds.has(e.id))
      .map(e => ({
        id: `ghost-${e.id}`,
        date,
        startMin: e.startMin,
        endMin: e.endMin,
        label: e.title,
        type: 'calendar',
        taskIds: [],
        calendarEventId: e.id,
        createdAt: 0,
        updatedAt: 0,
      }));
    return [...localBlocks, ...ghostBlocks];
  }, [localBlocks, calendarEvents, date]);

  // Open at "now" instead of 00:00 so the day's active hours are visible;
  // scroll to a freshly created block when focusMinute changes.
  useEffect(() => {
    const minute = focusMinute ?? new Date().getHours() * 60;
    scrollRef.current?.scrollTo({ y: offsetForMinute(minute), animated: focusMinute != null });
  }, [focusMinute]);

  // Tap an empty slot → report the tapped hour so the parent can open the editor.
  const handleSlotPress = useCallback(
    (e: { nativeEvent: { locationY: number } }) => {
      const hour = Math.min(23, Math.floor(e.nativeEvent.locationY / HOUR_HEIGHT));
      onSlotPress?.(hour * 60);
    },
    [onSlotPress],
  );

  const handleBlockPress = useCallback((block: TimeBlock) => {
    if (selectedTaskIdForTimeline) {
      if (!block.taskIds.includes(selectedTaskIdForTimeline)) {
        updateBlock(block.id, { taskIds: [...block.taskIds, selectedTaskIdForTimeline] });
      }
      setSelectedTaskIdForTimeline(null);
      return;
    }

    if (block.type === 'deep') {
      router.push({ pathname: '/deep-work', params: { blockId: block.id } });
    }
  }, [selectedTaskIdForTimeline, updateBlock, setSelectedTaskIdForTimeline]);

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ height: TIMELINE_HEIGHT }}
      >
        {/* Render background lines for hours */}
        {HOURS.map((hour) => (
          <View key={hour} style={[styles.hourLineContainer, { top: hour * HOUR_HEIGHT }]}>
            <Text style={styles.hourText}>
              {hour.toString().padStart(2, '0')}:00
            </Text>
            <View style={styles.hourLine} />
          </View>
        ))}

        {/* Tap an empty slot to add a block at that hour (blocks sit on top) */}
        {onSlotPress ? (
          <Pressable
            accessibilityLabel="Add block at tapped hour"
            style={styles.slotPressLayer}
            onPress={handleSlotPress}
          />
        ) : null}

        {/* Render Blocks */}
        {blocks.map((block) => {
          const top = (block.startMin / 60) * HOUR_HEIGHT;
          const height = ((block.endMin - block.startMin) / 60) * HOUR_HEIGHT;

          // Resolve tasks
          const blockTasks = block.taskIds
            .map(id => tasks.find(t => t.id === id))
            .filter(Boolean);

          return (
            <Pressable
              key={block.id}
              onPress={() => handleBlockPress(block)}
              onLongPress={onBlockLongPress ? () => onBlockLongPress(block) : undefined}
              style={[
                styles.block,
                { top, height },
                block.type === 'deep' && styles.blockTypeDeep,
                block.type === 'shallow' && styles.blockTypeShallow,
                block.type === 'rest' && styles.blockTypeRest,
                block.type === 'fuel' && styles.blockTypeFuel,
                block.type === 'train' && styles.blockTypeTrain,
                block.type === 'calendar' && styles.blockTypeCalendar,
              ]}
            >
              <Text style={styles.blockLabel}>{block.label}</Text>
              {blockTasks.map((t, idx) => (
                <View key={t?.id || idx} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                  <Text style={styles.blockTask} numberOfLines={1}>
                    • {t?.title}
                  </Text>
                  {t?.goalId && <Ionicons name="flag" size={10} color={colors.primary} style={{ marginLeft: 4 }} />}
                </View>
              ))}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
    height: VIEWPORT_HEIGHT, // Fixed height to scroll within
  },
  slotPressLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TIMELINE_HEIGHT,
  },
  hourLineContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  hourText: {
    fontFamily: typography.fontFamily.mono,
    fontSize: 10,
    color: colors.textTertiary,
    width: 40,
  },
  hourLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  block: {
    position: 'absolute',
    left: 50,
    right: spacing.sm,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.sm,
    padding: spacing.xs,
    borderLeftWidth: 3,
    borderColor: colors.borderLight,
    overflow: 'hidden',
  },
  blockLabel: {
    ...textStyles.labelSmall,
    color: colors.textPrimary,
  },
  blockTask: {
    ...textStyles.bodySmall,
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  blockTypeDeep: { borderColor: colors.info },
  blockTypeShallow: { borderColor: colors.warning },
  blockTypeRest: { borderColor: colors.textSecondary },
  blockTypeFuel: { borderColor: colors.success },
  blockTypeTrain: { borderColor: colors.primary },
  blockTypeCalendar: {
    backgroundColor: colors.backgroundTertiary,
    borderColor: colors.borderLight,
    borderStyle: 'dashed',
    opacity: 0.8,
  },
});

TimeBlockTimeline.displayName = 'TimeBlockTimeline';

