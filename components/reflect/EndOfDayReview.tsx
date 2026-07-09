import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput } from 'react-native';
import { useTaskStore } from '@/stores/taskStore';
import { useJournalStore } from '@/stores/journalStore';
import { toLocalDateKey } from '@/utils/date';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { colors, textStyles, spacing, borderRadius } from '@/constants/theme';
import { ResistanceTag } from '@/types';
import { RESISTANCE_TAGS, RESISTANCE_LABELS } from '@/data/journalPrompts';

export const EndOfDayReview = React.memo(() => {
  const today = toLocalDateKey(new Date());
  const tasks = useTaskStore((state) => state.tasks);
  const completeTask = useTaskStore((state) => state.completeTask);
  const dropTask = useTaskStore((state) => state.dropTask);
  const updateTask = useTaskStore((state) => state.updateTask);
  const addEntry = useJournalStore((state) => state.addEntry);

  const reviewTasks = tasks.filter(t => t.scheduledDate === today && (t.status === 'todo' || t.status === 'doing'));

  const [currentIndex, setCurrentIndex] = useState(0);
  const [reflectionMode, setReflectionMode] = useState(false);
  const [reflectionText, setReflectionText] = useState('');
  const [resistance, setResistance] = useState<ResistanceTag>('none');

  if (reviewTasks.length === 0 || currentIndex >= reviewTasks.length) {
    return null; // All done or nothing to review
  }

  const currentTask = reviewTasks[currentIndex];

  const handleDone = () => {
    completeTask(currentTask.id);
    setCurrentIndex(i => i + 1);
  };

  const handleNotDone = () => {
    setReflectionMode(true);
  };

  const submitReflectionAndAction = (action: 'reschedule' | 'drop') => {
    if (reflectionText.trim()) {
      addEntry({
        body: `Task not done: ${currentTask.title}\nReason: ${reflectionText}`,
        resistance,
        promptId: 'eod_review',
      });
    }

    if (action === 'drop') {
      dropTask(currentTask.id);
    } else {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      updateTask(currentTask.id, { scheduledDate: toLocalDateKey(tomorrow) });
    }

    setReflectionMode(false);
    setReflectionText('');
    setResistance('none');
    setCurrentIndex(i => i + 1);
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.header}>End of Day Review</Text>
      <Text style={styles.taskTitle}>{currentTask.title}</Text>
      <Text style={styles.progressText}>{currentIndex + 1} of {reviewTasks.length}</Text>

      {!reflectionMode ? (
        <View style={styles.actionRow}>
          <Button title="Done" onPress={handleDone} variant="primary" style={{ flex: 1 }} />
          <Button title="Not Done" onPress={handleNotDone} variant="secondary" style={{ flex: 1 }} />
        </View>
      ) : (
        <View style={styles.reflectionContainer}>
          <Text style={styles.label}>Why wasn&rsquo;t this completed?</Text>
          <TextInput
            style={styles.input}
            value={reflectionText}
            onChangeText={setReflectionText}
            placeholder="Reflection..."
            placeholderTextColor={colors.textTertiary}
            multiline
          />
          <Text style={styles.label}>Where did resistance show up?</Text>
          <View style={styles.chipRow}>
            {RESISTANCE_TAGS.map((tag) => (
              <Pressable
                key={tag}
                style={[styles.chip, resistance === tag && styles.chipActive]}
                onPress={() => setResistance(tag)}
              >
                <Text style={[styles.chipText, resistance === tag && styles.chipTextActive]}>
                  {RESISTANCE_LABELS[tag]}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.actionRow}>
            <Button title="Reschedule" onPress={() => submitReflectionAndAction('reschedule')} variant="primary" style={{ flex: 1 }} />
            <Button title="Drop" onPress={() => submitReflectionAndAction('drop')} variant="secondary" style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { ...textStyles.label, color: colors.primary },
  taskTitle: { ...textStyles.h3, color: colors.textPrimary },
  progressText: { ...textStyles.bodySmall, color: colors.textSecondary },
  actionRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  reflectionContainer: { gap: spacing.md, marginTop: spacing.sm },
  label: { ...textStyles.label },
  input: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    minHeight: 80,
    ...textStyles.body,
    color: colors.textPrimary,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
  },
  chipActive: {
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  chipText: { ...textStyles.bodySmall, color: colors.textSecondary },
  chipTextActive: { color: colors.primary, fontWeight: '600' },
});

EndOfDayReview.displayName = 'EndOfDayReview';
