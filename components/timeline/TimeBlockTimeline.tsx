import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Modal, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useTimelineStore } from '@/stores/timelineStore';
import { useTaskStore } from '@/stores/taskStore';
import { useCalendarStore } from '@/stores/calendarStore';
import { useUIStore } from '@/stores/uiStore';
import { colors, textStyles, borderRadius, spacing, typography } from '@/constants/theme';
import { Task, TimeBlock } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { toLocalDateKey } from '@/utils/date';
import { computeGaps, formatDuration, formatTimeRange, nowLineTop } from './timelineHelpers';
import { ProgressSheet } from '@/components/tasks/ProgressSheet';

interface Props {
  date: string;
  focusMinute?: number | null;
  onSlotPress?: (minute: number) => void;
  onBlockLongPress?: (block: TimeBlock) => void;
}

const HOUR_HEIGHT = 60;
const TIMELINE_HEIGHT = 24 * HOUR_HEIGHT;
const VIEWPORT_HEIGHT = 350;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const offsetForMinute = (minute: number) =>
  Math.max(0, Math.min(nowLineTop(minute) - HOUR_HEIGHT, TIMELINE_HEIGHT - VIEWPORT_HEIGHT));

const getTypeIcon = (type: string): keyof typeof Ionicons.glyphMap => {
  switch (type) {
    case 'deep': return 'flash';
    case 'shallow': return 'mail';
    case 'rest': return 'bed';
    case 'fuel': return 'restaurant';
    case 'train': return 'barbell';
    case 'calendar': return 'calendar';
    default: return 'ellipse';
  }
};

const getTypeColor = (type: string) => {
  switch (type) {
    case 'deep': return colors.info;
    case 'shallow': return colors.warning;
    case 'rest': return colors.textSecondary;
    case 'fuel': return colors.success;
    case 'train': return colors.primary;
    case 'calendar': return colors.textTertiary;
    default: return colors.borderLight;
  }
};

export const TimeBlockTimeline: React.FC<Props> = React.memo(({ date, focusMinute, onSlotPress, onBlockLongPress }) => {
  const allBlocks = useTimelineStore((s) => s.blocks);
  const localBlocks = useMemo(() => allBlocks.filter((b) => b.date === date), [allBlocks, date]);
  const updateBlock = useTimelineStore((s) => s.updateBlock);
  const tasks = useTaskStore((s) => s.tasks);
  
  const calendarEvents = useCalendarStore((s) => s.eventsByDate[date] || []);
  const fetchCalendarEvents = useCalendarStore((s) => s.fetchEvents);

  const { selectedTaskIdForTimeline, setSelectedTaskIdForTimeline } = useUIStore();
  const scrollRef = useRef<ScrollView>(null);

  const isToday = date === toLocalDateKey(new Date());

  const [currentMinute, setCurrentMinute] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  const [progressTaskId, setProgressTaskId] = useState<string | null>(null);
  const [listBlockTasks, setListBlockTasks] = useState<Task[] | null>(null);

  useEffect(() => {
    if (!isToday) return;
    const now = new Date();
    setCurrentMinute(now.getHours() * 60 + now.getMinutes());
    const interval = setInterval(() => {
      const d = new Date();
      setCurrentMinute(d.getHours() * 60 + d.getMinutes());
    }, 60000);
    return () => clearInterval(interval);
  }, [isToday]);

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

  const gaps = useMemo(() => computeGaps(blocks, 45), [blocks]);

  useEffect(() => {
    const minute = focusMinute ?? (isToday ? new Date().getHours() * 60 + new Date().getMinutes() : new Date().getHours() * 60);
    scrollRef.current?.scrollTo({ y: offsetForMinute(minute), animated: focusMinute != null });
  }, [focusMinute, isToday]);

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

  const handleCheckPress = useCallback((blockTasks: any[]) => {
    const validTasks = blockTasks.filter(Boolean);
    if (validTasks.length === 1) {
      setProgressTaskId(validTasks[0].id);
    } else if (validTasks.length > 1) {
      setListBlockTasks(validTasks);
    }
  }, []);

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ height: TIMELINE_HEIGHT }}
      >
        <View style={styles.continuousLine} />

        {HOURS.map((hour) => (
          <View key={hour} style={[styles.hourLineContainer, { top: hour * HOUR_HEIGHT }]} pointerEvents="none">
            <Text style={styles.hourText}>
              {hour.toString().padStart(2, '0')}:00
            </Text>
            <View style={styles.hourLine} />
          </View>
        ))}

        {isToday && (
          <View style={[styles.nowLineContainer, { top: nowLineTop(currentMinute) }]} pointerEvents="none">
            <Text style={styles.nowText}>
              {Math.floor(currentMinute / 60).toString().padStart(2, '0')}:{(currentMinute % 60).toString().padStart(2, '0')}
            </Text>
            <View style={styles.nowDot} />
            <View style={styles.nowLine} />
          </View>
        )}

        {onSlotPress ? (
          <Pressable
            accessibilityLabel="Add block at tapped hour"
            style={styles.slotPressLayer}
            onPress={handleSlotPress}
          />
        ) : null}

        {gaps.map((gap, idx) => {
          const top = (gap.startMin / 60) * HOUR_HEIGHT;
          const height = (gap.duration / 60) * HOUR_HEIGHT;
          return (
            <Pressable 
              key={`gap-${idx}`}
              style={[styles.gapContainer, { top, height }]}
              onPress={() => onSlotPress?.(gap.startMin)}
            >
              <View style={styles.gapPill}>
                <Text style={styles.gapText}>Spare {formatDuration(gap.duration)}</Text>
              </View>
            </Pressable>
          );
        })}

        {blocks.map((block) => {
          const top = (block.startMin / 60) * HOUR_HEIGHT;
          const height = ((block.endMin - block.startMin) / 60) * HOUR_HEIGHT;

          const blockTasks = block.taskIds
            .map(id => tasks.find(t => t.id === id))
            .filter(Boolean);

          const hasTasks = blockTasks.length > 0;
          const allTasksDone = hasTasks && blockTasks.every(t => t?.status === 'done');
          const totalProgress = hasTasks ? blockTasks.reduce((sum, t) => sum + (t?.status === 'done' ? 100 : t?.progressPct || 0), 0) / blockTasks.length : 0;
          const isPartial = totalProgress > 0 && totalProgress < 100 && !allTasksDone;

          return (
            <Pressable
              key={block.id}
              onPress={() => handleBlockPress(block)}
              onLongPress={onBlockLongPress ? () => onBlockLongPress(block) : undefined}
              style={[
                styles.blockWrapper,
                { top, height },
              ]}
            >
              <View style={[styles.bubble, { backgroundColor: getTypeColor(block.type) }]}>
                <Ionicons name={getTypeIcon(block.type)} size={14} color={colors.white} style={styles.bubbleIcon} />
              </View>

              <View style={[styles.blockContent, block.type === 'calendar' && styles.blockContentCalendar]}>
                <View style={styles.blockTextContent}>
                  <Text style={styles.timeLabel}>
                    {formatTimeRange(block.startMin, block.endMin)} ({formatDuration(block.endMin - block.startMin)})
                  </Text>
                  <Text style={[styles.blockLabel, allTasksDone && styles.strikethrough]}>
                    {block.label}
                  </Text>
                  {blockTasks.map((t, idx) => (
                    <View key={t?.id || idx} style={styles.taskRow}>
                      <Text style={[styles.blockTask, t?.status === 'done' && styles.strikethrough]} numberOfLines={1}>
                        • {t?.title}
                      </Text>
                      {t?.goalId && <Ionicons name="flag" size={10} color={colors.primary} style={{ marginLeft: 4 }} />}
                    </View>
                  ))}
                </View>

                {hasTasks && (
                  <Pressable 
                    style={styles.checkCircleButton}
                    onPress={() => handleCheckPress(blockTasks)}
                    hitSlop={10}
                  >
                    {isPartial ? (
                      <View style={styles.progressRing}>
                        <Text style={styles.progressRingText}>{Math.round(totalProgress)}</Text>
                      </View>
                    ) : (
                      <Ionicons 
                        name={allTasksDone ? "checkmark-circle" : "ellipse-outline"} 
                        size={24} 
                        color={allTasksDone ? colors.success : colors.textTertiary} 
                      />
                    )}
                  </Pressable>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {progressTaskId && (
        <ProgressSheet 
          taskId={progressTaskId} 
          visible={!!progressTaskId} 
          onClose={() => setProgressTaskId(null)} 
        />
      )}

      {listBlockTasks && (
        <Modal visible={!!listBlockTasks} transparent animationType="fade" onRequestClose={() => setListBlockTasks(null)}>
          <View style={styles.listOverlay}>
            <TouchableOpacity style={styles.listBackdrop} activeOpacity={1} onPress={() => setListBlockTasks(null)} />
            <View style={styles.listModal}>
              <Text style={styles.listTitle}>Update Task Progress</Text>
              <ScrollView>
                {listBlockTasks.map(t => (
                  <TouchableOpacity 
                    key={t.id} 
                    style={styles.listItem}
                    onPress={() => {
                      setListBlockTasks(null);
                      setProgressTaskId(t.id);
                    }}
                  >
                    <Text style={styles.listItemText}>{t.title}</Text>
                    <Text style={styles.listItemPct}>{t.status === 'done' ? '100%' : `${t.progressPct || 0}%`}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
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
    height: VIEWPORT_HEIGHT,
  },
  continuousLine: {
    position: 'absolute',
    left: 62,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.borderLight,
    zIndex: 0,
  },
  slotPressLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TIMELINE_HEIGHT,
    zIndex: 1,
  },
  hourLineContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    zIndex: 0,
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
    marginLeft: 28,
  },
  gapContainer: {
    position: 'absolute',
    left: 63,
    right: spacing.sm,
    justifyContent: 'center',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  gapPill: {
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    transform: [{ translateX: -12 }],
  },
  gapText: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
  blockWrapper: {
    position: 'absolute',
    left: 51,
    right: spacing.sm,
    flexDirection: 'row',
    zIndex: 3,
  },
  bubble: {
    width: 24,
    borderRadius: 12,
    alignItems: 'center',
    paddingTop: 8,
    marginRight: spacing.md,
    zIndex: 4,
  },
  bubbleIcon: {
    opacity: 0.9,
  },
  blockContent: {
    flex: 1,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.card,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  blockContentCalendar: {
    borderStyle: 'dashed',
    opacity: 0.8,
  },
  blockTextContent: {
    flex: 1,
  },
  timeLabel: {
    fontFamily: typography.fontFamily.mono,
    fontSize: 11,
    color: colors.textTertiary,
    marginBottom: 4,
  },
  blockLabel: {
    ...textStyles.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  blockTask: {
    ...textStyles.bodySmall,
    fontSize: 12,
    color: colors.textSecondary,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  checkCircleButton: {
    marginLeft: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nowLineContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
    marginTop: -4,
  },
  nowText: {
    fontFamily: typography.fontFamily.mono,
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.live || colors.primary,
    width: 40,
    marginLeft: spacing.sm,
  },
  nowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.live || colors.primary,
    position: 'absolute',
    left: 58,
  },
  nowLine: {
    position: 'absolute',
    left: 62,
    right: 0,
    height: 2,
    backgroundColor: colors.live || colors.primary,
  },
  progressRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingText: {
    fontSize: 9,
    fontFamily: typography.fontFamily.mono,
    color: colors.primary,
    fontWeight: 'bold',
  },
  listOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  listModal: {
    width: '80%',
    maxHeight: '60%',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    zIndex: 1,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  listTitle: {
    ...textStyles.h3,
    marginBottom: spacing.md,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  listItemText: {
    ...textStyles.body,
    flex: 1,
  },
  listItemPct: {
    ...textStyles.bodySmall,
    color: colors.primary,
    fontWeight: 'bold',
  },
});

TimeBlockTimeline.displayName = 'TimeBlockTimeline';
