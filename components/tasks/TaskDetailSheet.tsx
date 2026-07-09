import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskStore } from '@/stores/taskStore';
import { useCaptureStore } from '@/stores/captureStore';
import { useGoalStore } from '@/stores/goalStore';
import theme from '@/constants/theme';
import { CaptureItem } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { ProgressSlider } from './ProgressSlider';

interface Props {
  capture?: CaptureItem;
  taskId?: string;
  onClose: () => void;
  visible?: boolean;
}

const TaskDetailSheetInner = ({ capture, taskId, onClose, visible = true }: Props) => {
  const task = useTaskStore((state) => state.tasks).find((t) => t.id === taskId);
  const createTask = useTaskStore((state) => state.createTask);
  const updateTask = useTaskStore((state) => state.updateTask);
  const setTaskProgress = useTaskStore((state) => state.setTaskProgress);
  const markProcessed = useCaptureStore((state) => state.markProcessed);
  const activeGoals = useGoalStore((state) => state.goals).filter(g => g.status === 'active');

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [scheduledDate, setScheduledDate] = useState('');
  const [estimateMin, setEstimateMin] = useState('');
  const [reminderAt, setReminderAt] = useState('');
  const [progress, setProgress] = useState(0);
  const [isProcessMode, setIsProcessMode] = useState(false);
  
  const { bottom } = useSafeAreaInsets();

  const prevVisible = useRef(false);

  useEffect(() => {
    if (visible && !prevVisible.current) {
      if (task) {
        setIsProcessMode(false);
        setTitle(task.title);
        setNotes(task.notes || '');
        setGoalId(task.goalId || null);
        setScheduledDate(task.scheduledDate || '');
        setEstimateMin(task.estimateMin !== undefined && task.estimateMin !== null ? task.estimateMin.toString() : '');
        setReminderAt(task.reminderAt !== undefined && task.reminderAt !== null ? task.reminderAt.toString() : '');
        if (task.status === 'done') setProgress(100);
        else setProgress(task.progressPct || 0);
      } else if (capture) {
        setIsProcessMode(true);
        setTitle(capture.text);
        setNotes('');
        setGoalId(null);
        setScheduledDate('');
        setEstimateMin('');
        setReminderAt('');
        setProgress(0);
      } else {
        setIsProcessMode(false);
        setTitle('');
        setNotes('');
        setGoalId(null);
        setScheduledDate('');
        setEstimateMin('');
        setReminderAt('');
        setProgress(0);
      }
    }
    prevVisible.current = !!visible;
  }, [visible, task, capture]);

  const handleSave = () => {
    if (!title.trim()) return;

    if (estimateMin.trim() !== '' && !/^\d+$/.test(estimateMin.trim())) {
      Alert.alert('Invalid Input', 'Please enter a valid number for duration.');
      return;
    }
    if (reminderAt.trim() !== '' && !/^\d+$/.test(reminderAt.trim())) {
      Alert.alert('Invalid Input', 'Please enter a valid number for reminder.');
      return;
    }
    if (scheduledDate.trim() !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate.trim())) {
      Alert.alert('Invalid Input', 'Please enter a valid date in YYYY-MM-DD format.');
      return;
    }

    let finalTaskId = taskId;
    const parsedEstimate = estimateMin.trim() !== '' ? parseInt(estimateMin.trim(), 10) : null;
    const parsedReminder = reminderAt.trim() !== '' ? parseInt(reminderAt.trim(), 10) : null;

    if (!taskId) {
      finalTaskId = createTask({
        title: title.trim(),
        notes: notes.trim() || null,
        goalId: goalId,
        scheduledDate: scheduledDate.trim() || null,
        estimateMin: parsedEstimate,
        reminderAt: parsedReminder,
      });
      if (progress > 0) {
        setTaskProgress(finalTaskId, progress);
      }
      if (capture) {
        markProcessed(capture.id, finalTaskId);
      }
    } else if (taskId) {
      updateTask(taskId, {
        title: title.trim(),
        notes: notes.trim() || null,
        goalId: goalId,
        scheduledDate: scheduledDate.trim() || null,
        estimateMin: parsedEstimate,
        reminderAt: parsedReminder,
      });
      setTaskProgress(taskId, progress);
    }

    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView 
        style={styles.overlay} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{isProcessMode ? 'Process Capture' : 'Edit Task'}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.content}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Task title"
              placeholderTextColor={theme.colors.textTertiary}
            />

            <Text style={styles.label}>Notes</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Additional details..."
              placeholderTextColor={theme.colors.textTertiary}
              multiline
              numberOfLines={4}
            />

            {activeGoals.length > 0 && (
              <>
                <Text style={styles.label}>Goal</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chipContent}>
                  <TouchableOpacity
                    style={[styles.chip, goalId === null && styles.chipSelected]}
                    onPress={() => setGoalId(null)}
                  >
                    <Text style={[styles.chipText, goalId === null && styles.chipTextSelected]}>None</Text>
                  </TouchableOpacity>
                  {activeGoals.map(goal => (
                    <TouchableOpacity
                      key={goal.id}
                      style={[styles.chip, goalId === goal.id && styles.chipSelected]}
                      onPress={() => setGoalId(goal.id)}
                    >
                      <Text style={[styles.chipText, goalId === goal.id && styles.chipTextSelected]}>{goal.title}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <Text style={styles.label}>Scheduled Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={scheduledDate}
              onChangeText={setScheduledDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.colors.textTertiary}
            />

            <Text style={styles.label}>Duration Estimate (minutes)</Text>
            <TextInput
              style={styles.input}
              value={estimateMin}
              onChangeText={setEstimateMin}
              placeholder="e.g. 30"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="numeric"
            />

            <Text style={styles.label}>Reminder (epoch ms)</Text>
            <TextInput
              style={styles.input}
              value={reminderAt}
              onChangeText={setReminderAt}
              placeholder="e.g. 1718000000000"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="numeric"
            />

            <View style={styles.divider} />
            <ProgressSlider progress={progress} onChange={setProgress} />
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: bottom > 0 ? bottom : theme.spacing.lg }]}>
            <Button 
              title={capture ? "Convert to Task" : "Save Task"} 
              onPress={handleSave} 
              variant="primary"
              fullWidth
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export const TaskDetailSheet = React.memo(TaskDetailSheetInner);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.overlay,
  },
  sheet: {
    backgroundColor: theme.colors.backgroundSecondary,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    maxHeight: '80%',
    zIndex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  title: {
    ...theme.textStyles.h3,
  },
  closeBtn: {
    padding: theme.spacing.xs,
  },
  content: {
    padding: theme.spacing.lg,
  },
  label: {
    ...theme.textStyles.label,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.backgroundTertiary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.lg,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  chipScroll: {
    marginBottom: theme.spacing.lg,
  },
  chipContent: {
    gap: theme.spacing.sm,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.backgroundTertiary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipSelected: {
    backgroundColor: theme.colors.primaryMuted,
    borderColor: theme.colors.primary,
  },
  chipText: {
    ...theme.textStyles.bodySmall,
    color: theme.colors.textSecondary,
  },
  chipTextSelected: {
    color: theme.colors.primary,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.borderLight,
    marginVertical: theme.spacing.lg,
  },
  footer: {
    padding: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
});
