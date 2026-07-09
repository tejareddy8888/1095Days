import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTimelineStore } from '@/stores/timelineStore';
import { useTaskStore } from '@/stores/taskStore';
import { useGoalStore } from '@/stores/goalStore';
import { colors, textStyles, borderRadius, spacing, typography } from '@/constants/theme';

interface Props {
  visible: boolean;
  date: string; // 'YYYY-MM-DD'
  initialStartMin?: number;
  editTaskId?: string;
  onClose: () => void;
  onSaved?: (result: { taskId: string; blockId?: string; startMin?: number; allDay: boolean }) => void;
}

export const formatTime = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

export const computeFreeWindow = (blocks: any[], targetMin: number) => {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin);
  let start = 0;
  let end = 1440;
  
  const overlapping = sorted.find(b => targetMin >= b.startMin && targetMin < b.endMin);
  if (overlapping) {
    return { overlap: overlapping.label };
  }
  
  for (const b of sorted) {
    if (b.endMin <= targetMin) {
      start = Math.max(start, b.endMin);
    }
    if (b.startMin > targetMin) {
      end = Math.min(end, b.startMin);
      break;
    }
  }
  return { start, end };
};

const DURATIONS = [15, 30, 45, 60, 90, 120];
const PRESETS = ['Vacation', 'Support Family or Friend', 'Party'];

export const TaskComposerSheet: React.FC<Props> = ({ visible, date, initialStartMin = 60, editTaskId, onClose, onSaved }) => {
  const createTask = useTaskStore(s => s.createTask);
  const updateTask = useTaskStore(s => s.updateTask);
  const createBlock = useTimelineStore(s => s.createBlock);
  const updateBlock = useTimelineStore(s => s.updateBlock);
  const deleteBlock = useTimelineStore(s => s.deleteBlock);
  const blocks = useTimelineStore(s => s.blocks);
  const activeGoals = useGoalStore(s => s.goals).filter(g => g.status === 'active');

  const [title, setTitle] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [workingDate, setWorkingDate] = useState(date);
  const [startMin, setStartMin] = useState(initialStartMin);
  const [duration, setDuration] = useState(60);
  
  const [reminder, setReminder] = useState<'none' | 'start' | '15m' | '1h' | 'morning'>('none');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    if (visible) {
      if (editTaskId) {
        const task = useTaskStore.getState().tasks.find(t => t.id === editTaskId);
        if (task) {
          setTitle(task.title);
          setAllDay(!!task.allDay);
          setWorkingDate(task.scheduledDate || date);
          
          let foundStartMin = initialStartMin;
          let foundDuration = 60;
          const linkedBlock = useTimelineStore.getState().blocks.find(b => b.taskIds.includes(task.id));
          if (linkedBlock) {
             foundStartMin = linkedBlock.startMin;
             foundDuration = linkedBlock.endMin - linkedBlock.startMin;
          }
          setStartMin(foundStartMin);
          setDuration(foundDuration);
          
          setReminder('none');
          setGoalId(task.goalId || null);
          setRepeat(task.repeat || 'none');
          setNotes(task.notes || '');
          setShowNotes(!!task.notes);
        }
      } else {
        setTitle('');
        setAllDay(false);
        setWorkingDate(date);
        setStartMin(initialStartMin);
        setDuration(60);
        setReminder('none');
        setGoalId(null);
        setRepeat('none');
        setNotes('');
        setShowNotes(false);
      }
    }
  }, [visible, editTaskId, date, initialStartMin]);

  const shiftDate = (delta: number) => {
    const d = new Date(workingDate);
    d.setUTCDate(d.getUTCDate() + delta);
    setWorkingDate(d.toISOString().split('T')[0]);
  };

  const shiftStart = (delta: number) => {
    setStartMin(prev => Math.max(0, Math.min(24 * 60 - 15, prev + delta)));
  };

  const canSave = title.trim().length > 0;

  const handleSave = () => {
    if (!canSave) return;
    
    let reminderAt = null;
    
    const [year, month, day] = workingDate.split('-').map(Number);
    const dateAtMidnight = new Date(year, month - 1, day);
    
    if (reminder !== 'none') {
      if (allDay && reminder === 'morning') {
        reminderAt = dateAtMidnight.getTime() + 9 * 60 * 60 * 1000;
      } else if (!allDay) {
        const startMs = dateAtMidnight.getTime() + startMin * 60 * 1000;
        if (reminder === 'start') reminderAt = startMs;
        else if (reminder === '15m') reminderAt = startMs - 15 * 60 * 1000;
        else if (reminder === '1h') reminderAt = startMs - 60 * 60 * 1000;
      }
    }

    if (editTaskId) {
      updateTask(editTaskId, {
        title: title.trim(),
        goalId,
        scheduledDate: workingDate,
        reminderAt,
        estimateMin: allDay ? null : duration,
        allDay,
        notes: notes.trim() || null,
        repeat: repeat === 'none' ? null : repeat,
      });

      const existingBlock = blocks.find(b => b.taskIds.includes(editTaskId));

      if (allDay) {
        if (existingBlock) {
          deleteBlock(existingBlock.id);
        }
        onSaved?.({ taskId: editTaskId, allDay });
      } else {
        const endMin = Math.min(1440, startMin + duration);
        if (existingBlock) {
          updateBlock(existingBlock.id, {
            date: workingDate,
            startMin,
            endMin,
            label: title.trim(),
          });
          onSaved?.({ taskId: editTaskId, blockId: existingBlock.id, startMin, allDay });
        } else {
          const blockId = createBlock(workingDate, startMin, endMin, title.trim(), 'shallow');
          updateBlock(blockId, { taskIds: [editTaskId] });
          onSaved?.({ taskId: editTaskId, blockId, startMin, allDay });
        }
      }
    } else {
      const taskId = createTask({
        title: title.trim(),
        goalId,
        scheduledDate: workingDate,
        reminderAt,
        estimateMin: allDay ? null : duration,
        allDay,
        notes: notes.trim() || null,
        repeat: repeat === 'none' ? null : repeat,
      });

      let blockId = undefined;

      if (!allDay) {
        const endMin = Math.min(1440, startMin + duration);
        blockId = createBlock(workingDate, startMin, endMin, title.trim(), 'shallow');
        updateBlock(blockId, { taskIds: [taskId] });
      }

      onSaved?.({ taskId, blockId, startMin, allDay });
    }

    onClose();
  };

  const dateBlocks = blocks.filter(b => b.date === workingDate);
  const freeWindow = computeFreeWindow(dateBlocks, startMin);
  
  const workingDateObj = new Date(workingDate + 'T12:00:00');
  const dateLabel = workingDateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.overlay} onPress={onClose}>
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>New Task</Text>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
              <TextInput
                style={styles.titleInput}
                placeholder="What will you do?"
                placeholderTextColor={colors.textTertiary}
                value={title}
                onChangeText={setTitle}
                autoFocus
                returnKeyType="done"
                maxLength={80}
              />

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Full-day</Text>
                <Switch
                  value={allDay}
                  onValueChange={(val) => {
                    setAllDay(val);
                    if (val && reminder !== 'none' && reminder !== 'morning') setReminder('none');
                    if (!val && reminder === 'morning') setReminder('none');
                  }}
                  trackColor={{ false: colors.borderLight, true: colors.primary }}
                  accessibilityRole="switch"
                  accessibilityLabel="Full-day toggle"
                />
              </View>

              {allDay && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {PRESETS.map(p => (
                    <Pressable
                      key={p}
                      accessibilityRole="button"
                      accessibilityLabel={`Preset: ${p}`}
                      style={styles.chip}
                      onPress={() => setTitle(p)}
                    >
                      <Text style={styles.chipText}>{p}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Date</Text>
                <View style={styles.stepper}>
                  <Pressable accessibilityLabel="Previous day" onPress={() => shiftDate(-1)} style={styles.stepBtn} hitSlop={8}>
                    <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
                  </Pressable>
                  <Text style={styles.dateText}>{dateLabel}</Text>
                  <Pressable accessibilityLabel="Next day" onPress={() => shiftDate(1)} style={styles.stepBtn} hitSlop={8}>
                    <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                  </Pressable>
                </View>
              </View>

              {!allDay && (
                <>
                  <View style={styles.row}>
                    <Text style={styles.rowLabel}>Starts</Text>
                    <View style={styles.stepper}>
                      <Pressable accessibilityLabel="Earlier" onPress={() => shiftStart(-15)} style={styles.stepBtn} hitSlop={8}>
                        <Ionicons name="chevron-back" size={18} color={colors.textSecondary} />
                      </Pressable>
                      <Text style={styles.timeText}>{formatTime(startMin)}</Text>
                      <Pressable accessibilityLabel="Later" onPress={() => shiftStart(15)} style={styles.stepBtn} hitSlop={8}>
                        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.row}>
                    <Text style={styles.rowLabel}>Duration</Text>
                    <View style={styles.durationRow}>
                      {DURATIONS.map((d) => {
                        const selected = d === duration;
                        return (
                          <Pressable
                            key={d}
                            accessibilityRole="button"
                            accessibilityLabel={`${d} minutes`}
                            onPress={() => setDuration(d)}
                            style={[styles.durationChip, selected && styles.durationChipSelected]}
                          >
                            <Text style={[styles.durationText, selected && styles.durationTextSelected]}>
                              {d < 60 ? `${d}m` : `${Math.floor(d / 60)}h${d % 60 ? '30' : ''}`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <Text style={styles.summaryText}>
                    {formatTime(startMin)} – {formatTime(Math.min(24 * 60, startMin + duration))} ({duration < 60 ? `${duration}m` : `${Math.floor(duration / 60)}h${duration % 60 ? '30' : ''}`})
                  </Text>
                  
                  <View style={styles.contextBox}>
                    {freeWindow.overlap ? (
                      <Text style={styles.overlapText}>Overlaps &quot;{freeWindow.overlap}&quot;</Text>
                    ) : (
                      <Text style={styles.freeText}>Free {formatTime(freeWindow.start!)} – {formatTime(freeWindow.end!)}</Text>
                    )}
                  </View>
                </>
              )}

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Reminder</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRowSmall}>
                  {['none', ...(allDay ? ['morning'] : ['start', '15m', '1h'])].map(r => {
                    const label = r === 'none' ? 'None' : r === 'morning' ? 'Morning (9:00)' : r === 'start' ? 'At start' : r === '15m' ? '15m before' : '1h before';
                    return (
                      <Pressable
                        key={r}
                        accessibilityRole="button"
                        style={[styles.chip, reminder === r && styles.chipSelected]}
                        onPress={() => setReminder(r as any)}
                      >
                        <Text style={[styles.chipText, reminder === r && styles.chipTextSelected]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Repeat</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRowSmall}>
                  {['none', 'daily', 'weekly', 'monthly'].map(r => {
                    const label = r === 'none' ? 'None' : r.charAt(0).toUpperCase() + r.slice(1);
                    return (
                      <Pressable
                        key={r}
                        accessibilityRole="button"
                        style={[styles.chip, repeat === r && styles.chipSelected]}
                        onPress={() => setRepeat(r as any)}
                      >
                        <Text style={[styles.chipText, repeat === r && styles.chipTextSelected]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.row}>
                <Text style={styles.rowLabel}>Goal</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRowSmall}>
                  <Pressable
                    accessibilityRole="button"
                    style={[styles.chip, goalId === null && styles.chipSelected]}
                    onPress={() => setGoalId(null)}
                  >
                    <Text style={[styles.chipText, goalId === null && styles.chipTextSelected]}>None</Text>
                  </Pressable>
                  {activeGoals.map(g => (
                    <Pressable
                      key={g.id}
                      accessibilityRole="button"
                      style={[styles.chip, goalId === g.id && styles.chipSelected]}
                      onPress={() => setGoalId(g.id)}
                    >
                      <Text style={[styles.chipText, goalId === g.id && styles.chipTextSelected]}>{g.title}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {!showNotes ? (
                <Pressable onPress={() => setShowNotes(true)} style={styles.notesTrigger} hitSlop={8}>
                  <Text style={styles.notesTriggerText}>+ Add notes</Text>
                </Pressable>
              ) : (
                <View style={styles.notesContainer}>
                  <Text style={styles.rowLabel}>Notes</Text>
                  <TextInput
                    style={styles.notesInput}
                    placeholder="Additional details..."
                    placeholderTextColor={colors.textTertiary}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={4}
                  />
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={!canSave}
                onPress={handleSave}
                style={({ pressed }) => [styles.cta, !canSave && styles.ctaDisabled, pressed && canSave && styles.ctaPressed]}
              >
                <Text style={styles.ctaText}>{editTaskId ? 'Save Task' : 'Add Task'}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.backgroundTertiary,
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    maxHeight: '90%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: borderRadius.full,
    backgroundColor: colors.borderLight,
    alignSelf: 'center',
    marginBottom: spacing.lg,
  },
  sheetTitle: {
    ...textStyles.h4,
    marginBottom: spacing.lg,
  },
  titleInput: {
    ...textStyles.body,
    color: colors.textPrimary,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 48,
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  rowLabel: {
    ...textStyles.label,
    flexShrink: 0,
    marginRight: spacing.md,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.lg,
    color: colors.textPrimary,
    minWidth: 64,
    textAlign: 'center',
  },
  dateText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.md,
    color: colors.textPrimary,
    minWidth: 100,
    textAlign: 'center',
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  durationChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  durationChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  durationText: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  durationTextSelected: {
    color: colors.primary,
  },
  summaryText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  contextBox: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  overlapText: {
    ...textStyles.bodySmall,
    color: colors.warning,
  },
  freeText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  chipRowSmall: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexShrink: 1,
  },
  chip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.backgroundSecondary,
  },
  chipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  chipText: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  chipTextSelected: {
    color: colors.primary,
  },
  notesTrigger: {
    marginBottom: spacing.lg,
    alignItems: 'center',
  },
  notesTriggerText: {
    ...textStyles.labelSmall,
    color: colors.primary,
  },
  notesContainer: {
    marginBottom: spacing.lg,
  },
  notesInput: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...textStyles.body,
    color: colors.textPrimary,
    minHeight: 80,
    textAlignVertical: 'top',
    marginTop: spacing.xs,
  },
  cta: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  ctaPressed: {
    opacity: 0.85,
  },
  ctaDisabled: {
    opacity: 0.4,
  },
  ctaText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.md,
    color: colors.textInverse,
  },
});
