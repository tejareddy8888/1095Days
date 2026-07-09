import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useJournalStore, sortEntriesDesc } from '@/stores/journalStore';
import { JOURNAL_PROMPTS, RESISTANCE_LABELS } from '@/data/journalPrompts';
import { JournalEntry } from '@/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { toLocalDateKey } from '@/utils/date';
import theme from '@/constants/theme';

interface DayGroup {
  dateKey: string;
  entries: JournalEntry[];
}

/** entries is already date-desc, so same-day entries land in contiguous runs. */
function groupByDay(entries: JournalEntry[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const entry of entries) {
    const dateKey = toLocalDateKey(new Date(entry.date));
    const last = groups[groups.length - 1];
    if (last && last.dateKey === dateKey) {
      last.entries.push(entry);
    } else {
      groups.push({ dateKey, entries: [entry] });
    }
  }
  return groups;
}

function formatDayLabel(dateKey: string): string {
  if (dateKey === toLocalDateKey(new Date())) return 'Today';
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === toLocalDateKey(yesterday)) return 'Yesterday';

  // Parse the 'YYYY-MM-DD' key as local components — Date.parse would read it
  // as UTC midnight and can roll the label back a day in negative-offset zones.
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const JournalEntryCard = React.memo(({ entry }: { entry: JournalEntry }) => {
  const prompt = entry.promptId ? JOURNAL_PROMPTS.find((p) => p.id === entry.promptId) : undefined;

  return (
    <Card variant="outlined" style={styles.entryCard}>
      {prompt && <Text style={styles.promptText}>{prompt.text}</Text>}
      <Text style={styles.body} numberOfLines={4}>
        {entry.body}
      </Text>
      {entry.resistance !== 'none' && (
        <Badge text={RESISTANCE_LABELS[entry.resistance]} variant="warning" style={styles.badge} />
      )}
    </Card>
  );
});
JournalEntryCard.displayName = 'JournalEntryCard';

export const JournalHistory = React.memo(() => {
  const entries = useJournalStore((s) => s.entries);
  const groups = groupByDay(sortEntriesDesc(entries));

  if (groups.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyKanji}>{theme.kanji.reflect}</Text>
        <Text style={styles.emptyText}>No entries yet. Your shadow journal starts here.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {groups.map((group) => (
        <View key={group.dateKey} style={styles.day}>
          <Text style={styles.dayLabel}>{formatDayLabel(group.dateKey)}</Text>
          {group.entries.map((entry) => (
            <JournalEntryCard key={entry.id} entry={entry} />
          ))}
        </View>
      ))}
    </View>
  );
});
JournalHistory.displayName = 'JournalHistory';

const styles = StyleSheet.create({
  container: {
    gap: theme.spacing.xl,
  },
  day: {
    gap: theme.spacing.sm,
  },
  dayLabel: {
    ...theme.textStyles.label,
  },
  entryCard: {
    gap: theme.spacing.xs,
  },
  promptText: {
    ...theme.textStyles.labelSmall,
    color: theme.colors.primary,
  },
  body: {
    ...theme.textStyles.body,
  },
  badge: {
    marginTop: theme.spacing.xxs,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing['4xl'],
    gap: theme.spacing.sm,
  },
  emptyKanji: {
    fontSize: 40,
    color: theme.colors.primary,
    opacity: 0.35,
  },
  emptyText: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
    textAlign: 'center',
  },
});
