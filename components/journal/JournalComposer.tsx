import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useJournalStore } from '@/stores/journalStore';
import { JOURNAL_PROMPTS, RESISTANCE_TAGS, RESISTANCE_LABELS } from '@/data/journalPrompts';
import { ResistanceTag } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import theme from '@/constants/theme';

// Deterministic "prompt of the day" so re-opening the tab doesn't reshuffle it —
// the shuffle button below still lets you skip to a different one before writing.
function promptIndexForToday(): number {
  const days = Math.floor(Date.now() / 86_400_000);
  return days % JOURNAL_PROMPTS.length;
}

export const JournalComposer = React.memo(() => {
  const addEntry = useJournalStore((s) => s.addEntry);

  const [promptIndex, setPromptIndex] = useState(promptIndexForToday);
  const [body, setBody] = useState('');
  const [resistance, setResistance] = useState<ResistanceTag>('none');

  const prompt = JOURNAL_PROMPTS[promptIndex];

  const shufflePrompt = () => {
    setPromptIndex((i) => (i + 1) % JOURNAL_PROMPTS.length);
  };

  const handleSave = () => {
    if (!body.trim()) {
      Alert.alert('Empty entry', 'Write a few words before saving.');
      return;
    }

    addEntry({ body: body.trim(), resistance, promptId: prompt.id });

    setBody('');
    setResistance('none');
    shufflePrompt();
  };

  return (
    <Card style={styles.card}>
      <View style={styles.promptRow}>
        <Text style={styles.kanji}>{theme.kanji.reflect}</Text>
        <Text style={styles.prompt}>{prompt.text}</Text>
        <TouchableOpacity onPress={shufflePrompt} hitSlop={10} style={styles.shuffleBtn}>
          <Ionicons name="shuffle" size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.body}
        value={body}
        onChangeText={setBody}
        placeholder="Write freely for a few minutes..."
        placeholderTextColor={theme.colors.textTertiary}
        multiline
        textAlignVertical="top"
      />

      <Text style={styles.label}>Where did resistance show up?</Text>
      <View style={styles.chipRow}>
        {RESISTANCE_TAGS.map((tag) => (
          <TouchableOpacity
            key={tag}
            style={[styles.chip, resistance === tag && styles.chipActive]}
            onPress={() => setResistance(tag)}
          >
            <Text style={[styles.chipText, resistance === tag && styles.chipTextActive]}>
              {RESISTANCE_LABELS[tag]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Button title="Save entry" onPress={handleSave} variant="primary" fullWidth />
    </Card>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: theme.spacing.md,
  },
  promptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  kanji: {
    fontFamily: theme.typography.fontFamily.display,
    fontSize: theme.typography.fontSize.xl,
    color: theme.colors.primary,
  },
  prompt: {
    ...theme.textStyles.body,
    flex: 1,
    fontFamily: theme.typography.fontFamily.displayMedium,
  },
  shuffleBtn: {
    padding: theme.spacing.xxs,
  },
  body: {
    backgroundColor: theme.colors.backgroundTertiary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    minHeight: 120,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
  label: {
    ...theme.textStyles.label,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  chip: {
    backgroundColor: theme.colors.backgroundTertiary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.full,
  },
  chipActive: {
    backgroundColor: theme.colors.primaryMuted,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  chipText: {
    ...theme.textStyles.bodySmall,
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
});

JournalComposer.displayName = 'JournalComposer';
