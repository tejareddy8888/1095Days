import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { colors, spacing, textStyles, typography, kanji } from '@/constants/theme';
import { useDeepWorkStore } from '@/stores/deepWorkStore';
import { useTimelineStore } from '@/stores/timelineStore';
import { Button, SwordCutStrike } from '@/components/ui';

// In-character line for the finish stamp — the Dokodo voice: terse, martial.
const COMPLETION_LINE = 'One stroke. No wasted motion.';

// ponytail: no target-duration field on DeepWorkSession yet, so the ring fills
// against the tied TimeBlock's length when known, else a 50min default sprint.
// Add a real target field if sessions need a user-configurable length.
const DEFAULT_TARGET_SECONDS = 50 * 60;
const RING_SIZE = 260;
const RING_STROKE = 14;

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export default function DeepWorkScreen() {
  const insets = useSafeAreaInsets();
  const { blockId } = useLocalSearchParams<{ blockId?: string }>();
  const { activeSession, startSession, stopSession } = useDeepWorkStore();
  const block = useTimelineStore((s) => (blockId ? s.blocks.find((b) => b.id === blockId) : undefined));

  const [, setTick] = useState(0);
  const [justCompleted, setJustCompleted] = useState<{ durationSeconds: number } | null>(null);

  // Live MM:SS readout while a session is running.
  useEffect(() => {
    if (!activeSession) return;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  const elapsedSeconds = activeSession ? Math.floor((Date.now() - activeSession.startedAt) / 1000) : 0;
  const targetSeconds = block ? Math.max(60, (block.endMin - block.startMin) * 60) : DEFAULT_TARGET_SECONDS;
  const progress = Math.max(0, Math.min(1, elapsedSeconds / targetSeconds));

  const radius = (RING_SIZE - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;

  const handleStart = () => {
    setJustCompleted(null);
    startSession(blockId);
  };

  const handleStop = () => {
    const before = activeSession;
    stopSession();
    if (before) {
      setJustCompleted({ durationSeconds: Math.floor((Date.now() - before.startedAt) / 1000) });
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Text style={styles.watermark}>{kanji.execute}</Text>

      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn} testID="deep-work-close">
          <Ionicons name="chevron-down" size={28} color={colors.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <Text style={styles.label}>{block?.label || 'Deep Work'}</Text>

        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={radius}
              stroke={colors.backgroundTertiary}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            {(activeSession || justCompleted) && (
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={radius}
                stroke={colors.primary}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${circumference * (justCompleted ? 1 : progress)} ${circumference}`}
                transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
              />
            )}
          </Svg>
          <View style={styles.ringCenter}>
            {justCompleted ? (
              <>
                <Text style={styles.stamp}>{kanji.done}</Text>
                <Text style={styles.timer} testID="deep-work-timer">
                  {formatElapsed(justCompleted.durationSeconds)}
                </Text>
              </>
            ) : (
              <Text style={styles.timer} testID="deep-work-timer">
                {formatElapsed(elapsedSeconds)}
              </Text>
            )}
          </View>
          {justCompleted && (
            <View style={styles.strikeOverlay} pointerEvents="none">
              <SwordCutStrike trigger={justCompleted.durationSeconds} size={RING_SIZE} />
            </View>
          )}
        </View>

        {justCompleted && <Text style={styles.completionLine}>{COMPLETION_LINE}</Text>}

        <View style={styles.actions}>
          {activeSession ? (
            <Button title="Stop" variant="danger" size="lg" onPress={handleStop} testID="deep-work-stop" />
          ) : (
            <Button title={justCompleted ? 'Start Another' : 'Start'} variant="primary" size="lg" onPress={handleStart} testID="deep-work-start" />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  watermark: {
    position: 'absolute',
    top: '18%',
    alignSelf: 'center',
    fontFamily: typography.fontFamily.displayBold,
    fontSize: 280,
    color: colors.backgroundSecondary,
    opacity: 0.5,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  closeBtn: {
    padding: spacing.sm,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing['2xl'],
  },
  label: {
    ...textStyles.label,
    color: colors.textSecondary,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timer: {
    fontFamily: typography.fontFamily.monoBold,
    fontSize: typography.fontSize['5xl'],
    color: colors.textPrimary,
  },
  stamp: {
    fontFamily: typography.fontFamily.displayBold,
    fontSize: typography.fontSize['3xl'],
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  strikeOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionLine: {
    ...textStyles.bodySmall,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingHorizontal: spacing['4xl'],
  },
  actions: {
    width: '100%',
    paddingHorizontal: spacing['4xl'],
  },
});
