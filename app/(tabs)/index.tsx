import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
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

// Musashi's Dokkōdō — seeded until identityStore (Phase 3) owns the editable set.
// ponytail: static seed, rotate by day; swap for identityStore.codeOfConduct later.
const PRECEPTS = [
  'Accept everything just the way it is.',
  'Do not seek pleasure for its own sake.',
  'Do nothing which is of no use.',
  'Think lightly of yourself and deeply of the world.',
];

/**
 * Command Center (Today) — spec §16. The one screen the whole daily loop is
 * reachable from: horizon countdown, output metrics, today's blocks, capture.
 *
 * Presentational scaffold: its data stores land in later phases. Each section
 * is marked TODO(phase N); until then it renders the real layout + tokens with
 * honest empty states — never faked numbers.
 */
export default function TodayScreen() {
  const hydrated = useSettingsStore((s) => s.hydrated);

  // ponytail: session-local until captureStore (Phase 4) persists the inbox.
  const [draft, setDraft] = useState('');
  const [captured, setCaptured] = useState<string[]>([]);

  const dayIndex = 0; // TODO(phase 3): derive from identityStore.horizonStartDate
  const precept = PRECEPTS[dayIndex % PRECEPTS.length];

  const submitCapture = () => {
    const text = draft.trim();
    if (!text) return;
    setCaptured((prev) => [text, ...prev]);
    setDraft('');
  };

  if (!hydrated) {
    return <SafeAreaView style={styles.container} edges={['top']} />;
  }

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
            <Text style={styles.wordmark}>Dokodo</Text>
            <Text style={styles.wordmarkKanji}>{kanji.wordmark}</Text>
          </View>
          {/* TODO(phase 1): wire syncStore { online, pendingCount, lastSyncAt } */}
          <View style={styles.syncChip}>
            <View style={styles.syncDot} />
            <Text style={styles.syncText}>Local only</Text>
          </View>
        </View>

        {/* ─── Horizon countdown ──────────────────────────────────── */}
        {/* TODO(phase 3): pass identityStore.horizonStartDate as startTimestamp */}
        <View style={styles.card}>
          <DayCounter />
          <Text style={styles.precept}>&ldquo;{precept}&rdquo;</Text>
        </View>

        {/* ─── Output metrics ─────────────────────────────────────── */}
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            {/* TODO(phase 14): utils/metrics.deepWorkHoursForDate(today) */}
            <StatTile label="Deep Work" value="—" framed style={styles.statTile} />
            <Text style={styles.statHint}>Timer arrives Phase 12</Text>
          </View>
          <View style={styles.statCol}>
            {/* TODO(phase 14): utils/metrics.goalCompletion(week) */}
            <StatTile label="Goals" value="—" framed style={styles.statTile} />
            <Text style={styles.statHint}>Goals arrive Phase 7</Text>
          </View>
        </View>

        {/* ─── Today's blocks ─────────────────────────────────────── */}
        <View style={styles.sectionLabelRow}>
          <Text style={styles.sectionKanji}>{kanji.way}</Text>
          <Text style={styles.sectionLabel}>Today&rsquo;s blocks</Text>
        </View>
        {/* TODO(phase 9): planStore.TimeBlock[] for today via toLocalDateKey */}
        <View style={[styles.card, styles.emptyBlocks]}>
          <Text style={styles.emptyTitle}>The day is unwritten.</Text>
          <Text style={styles.emptyBody}>
            Capture what&rsquo;s on your mind, then shape it into blocks on Plan.
          </Text>
        </View>

        {/* ─── Capture ────────────────────────────────────────────── */}
        <View style={styles.captureBar}>
          <View style={styles.capturePlus}>
            <Ionicons name="add" size={18} color={colors.textInverse} />
          </View>
          <TextInput
            style={styles.captureInput}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={submitCapture}
            placeholder="Capture a task…"
            placeholderTextColor={colors.textTertiary}
            returnKeyType="done"
            accessibilityLabel="Capture a task to your inbox"
          />
          <Text style={styles.captureKanji}>{kanji.capture}</Text>
        </View>

        {captured.length > 0 && (
          <View style={styles.capturedList}>
            {captured.map((item, i) => (
              <View key={`${i}-${item}`} style={styles.capturedChip}>
                <Text style={styles.capturedText} numberOfLines={1}>{item}</Text>
              </View>
            ))}
            <Text style={styles.capturedNote}>
              Held this session — persists once Capture (Phase 4) ships.
            </Text>
          </View>
        )}
      </ScrollView>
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
  statHint: {
    ...textStyles.labelSmall,
    marginBottom: 0,
    paddingHorizontal: spacing.xs,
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
