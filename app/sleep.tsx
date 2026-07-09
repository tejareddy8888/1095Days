import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, textStyles, borderRadius, kanji } from '@/constants/theme';
import { StatTile, Button } from '@/components/ui';
import { useSleepStore } from '@/stores/sleepStore';
import type { RecoveryCategory } from '@/utils/recovery';
import type { SleepStageType, SleepSession } from '@/types';

// Category -> theme color. Reuses the HR-zone spectrum so "good" recovery
// reads on the same visual language as an easy training zone, and "poor"
// reads like a peak/alarm zone.
const CATEGORY_COLOR: Record<RecoveryCategory, string> = {
  calibrating: colors.textTertiary,
  insufficient: colors.textTertiary,
  'very poor': colors.hrZone5,
  poor: colors.hrZone4,
  compromised: colors.warning,
  ok: colors.hrZone3,
  good: colors.hrZone2,
  'very good': colors.hrZone1,
};

// Hypnogram band colors — reuses the HR-zone spectrum per theme convention.
const STAGE_COLOR: Record<SleepStageType, string> = {
  wake: colors.hrZone5,
  rem: colors.hrZone3,
  nrem: colors.hrZone1,
};

const STAGE_LABEL: Record<SleepStageType, string> = {
  wake: 'Wake',
  nrem: 'NREM',
  rem: 'REM',
};

function formatCategory(category: RecoveryCategory): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function Hypnogram({ session }: { session: SleepSession }) {
  const totalMs = session.stages.reduce((acc, s) => acc + (s.endMs - s.startMs), 0);
  if (totalMs === 0) return null;

  return (
    <View>
      <View style={styles.hypnogramBar}>
        {session.stages.map((stage, i) => (
          <View
            key={i}
            style={{
              flex: stage.endMs - stage.startMs,
              backgroundColor: STAGE_COLOR[stage.stage],
            }}
          />
        ))}
      </View>
      <View style={styles.legendRow}>
        {(['wake', 'nrem', 'rem'] as SleepStageType[]).map((stage) => (
          <View key={stage} style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: STAGE_COLOR[stage] }]} />
            <Text style={styles.legendLabel}>{STAGE_LABEL[stage]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Trend({ sessions }: { sessions: SleepSession[] }) {
  const nights = [...sessions].reverse().slice(-14); // oldest -> newest, last 14
  if (nights.length < 2) return null;

  return (
    <View style={styles.trendRow}>
      {nights.map((s) => {
        const scaled = s.recovery.ansScaled; // -10..10
        const heightPct = 15 + (Math.max(-10, Math.min(10, scaled)) + 10) / 20 * 85; // 15..100%
        return (
          <View key={s.id} style={styles.trendBarTrack}>
            <View
              style={[
                styles.trendBar,
                { height: `${heightPct}%`, backgroundColor: CATEGORY_COLOR[s.recovery.category] },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

export default function SleepScreen() {
  const hydrated = useSleepStore((s) => s.hydrated);
  const sessions = useSleepStore((s) => s.sessions);
  const importSampleNight = useSleepStore((s) => s.importSampleNight);

  if (!hydrated) {
    return <SafeAreaView style={styles.container} edges={['top']} />;
  }

  const latest = sessions[0];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={colors.primary} />
        </Pressable>
        <Text style={styles.title}>Sleep & Recovery</Text>
        <Text style={styles.titleKanji}>{kanji.reflect}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!latest ? (
          <View style={styles.emptyState}>
            <Ionicons name="moon-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No nights logged yet</Text>
            <Text style={styles.emptySubtext}>
              Overnight capture needs the Polar H10 chest strap connected while you sleep — not yet
              wired up on this build. Import a sample night to preview readiness scoring.
            </Text>
            <Button title="Import Sample Night" onPress={importSampleNight} variant="primary" style={styles.importButton} />
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroLabel}>Last Night&apos;s Recovery</Text>
              <Text style={[styles.heroCategory, { color: CATEGORY_COLOR[latest.recovery.category] }]}>
                {formatCategory(latest.recovery.category)}
              </Text>
              <Text style={[styles.heroScore, { color: CATEGORY_COLOR[latest.recovery.category] }]}>
                {latest.recovery.category === 'calibrating' || latest.recovery.category === 'insufficient'
                  ? '—'
                  : `${latest.recovery.ansScaled > 0 ? '+' : ''}${latest.recovery.ansScaled.toFixed(1)}`}
              </Text>
              <Text style={styles.heroHint}>
                {latest.recovery.category === 'calibrating'
                  ? 'Calibrating — needs 7 nights of baseline data'
                  : latest.recovery.category === 'insufficient'
                  ? 'Not enough clean beats to score this night'
                  : 'ANS charge vs. your 28-day baseline'}
              </Text>
            </View>

            <View style={styles.statsGrid}>
              <StatTile
                label="Resting HR"
                value={latest.recovery.meanHR > 0 ? Math.round(latest.recovery.meanHR) : '--'}
                unit="bpm"
                framed
                style={styles.statTile}
              />
              <StatTile
                label="RMSSD"
                value={latest.recovery.rmssd > 0 ? Math.round(latest.recovery.rmssd) : '--'}
                unit="ms"
                framed
                style={styles.statTile}
              />
              <StatTile
                label="Breathing"
                value={latest.recovery.breathingRate > 0 ? Math.round(latest.recovery.breathingRate) : '--'}
                unit="br/min"
                framed
                style={styles.statTile}
              />
              <StatTile
                label="Sleep Score"
                value={latest.sleepScore}
                unit="/100"
                color={colors.primary}
                framed
                style={styles.statTile}
              />
            </View>

            <Text style={styles.sectionTitle}>Hypnogram (experimental)</Text>
            <Hypnogram session={latest} />

            {sessions.length > 1 && (
              <>
                <Text style={styles.sectionTitle}>Recovery Trend</Text>
                <Trend sessions={sessions} />
              </>
            )}

            <Pressable onPress={importSampleNight} style={styles.importSampleRow}>
              <Ionicons name="add-circle-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.importSampleText}>Import another sample night</Text>
            </Pressable>
          </>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
  },
  title: {
    ...textStyles.h3,
    color: colors.textPrimary,
  },
  titleKanji: {
    ...textStyles.h4,
    color: colors.textTertiary,
    width: 40,
    textAlign: 'right',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing['5xl'],
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing['4xl'],
    marginTop: spacing['5xl'],
  },
  emptyText: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  importButton: {
    marginTop: spacing.md,
  },
  hero: {
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing['2xl'],
    marginBottom: spacing.xl,
  },
  heroLabel: {
    ...textStyles.label,
    color: colors.textTertiary,
    marginBottom: spacing.sm,
  },
  heroCategory: {
    ...textStyles.h2,
  },
  heroScore: {
    fontFamily: textStyles.dataLarge.fontFamily,
    fontSize: textStyles.dataMedium.fontSize,
    marginTop: spacing.xs,
  },
  heroHint: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  statTile: {
    flex: 1,
    minWidth: '45%',
  },
  sectionTitle: {
    ...textStyles.h4,
    marginBottom: spacing.md,
  },
  hypnogramBar: {
    flexDirection: 'row',
    height: 40,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  legendRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.xl,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: borderRadius.sm,
  },
  legendLabel: {
    ...textStyles.labelSmall,
    color: colors.textSecondary,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 80,
    gap: spacing.xs,
    marginBottom: spacing.xl,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  trendBarTrack: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  trendBar: {
    width: '100%',
    borderRadius: borderRadius.sm,
    minHeight: 4,
  },
  importSampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  importSampleText: {
    ...textStyles.bodySmall,
    color: colors.textSecondary,
  },
});
