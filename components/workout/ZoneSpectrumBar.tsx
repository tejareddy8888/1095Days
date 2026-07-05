import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { HR_ZONE_COLORS, HR_ZONE_LABELS } from '@/utils/hrZones';

interface ZoneSpectrumBarProps {
  /** Seconds spent in each of the 5 zones, index 0 = zone 1. */
  seconds: number[];
  showLegend?: boolean;
  height?: number;
}

function fmt(sec: number): string {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

/** Stacked time-in-zone bar using the HR-zone spectrum (blue → red). */
export function ZoneSpectrumBar({ seconds, showLegend = true, height = 12 }: ZoneSpectrumBarProps) {
  const total = seconds.reduce((a, b) => a + b, 0);

  return (
    <View>
      <View style={[styles.track, { height, borderRadius: height / 2 }]}>
        {total > 0 ? (
          seconds.map((s, i) =>
            s > 0 ? (
              <View
                key={i}
                style={{ flex: s, backgroundColor: HR_ZONE_COLORS[i] }}
              />
            ) : null,
          )
        ) : (
          <View style={styles.empty} />
        )}
      </View>

      {showLegend && (
        <View style={styles.legend}>
          {HR_ZONE_LABELS.map((label, i) => (
            <View key={label} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: HR_ZONE_COLORS[i] }]} />
              <Text style={styles.legendValue}>{total > 0 ? fmt(seconds[i] || 0) : '—'}</Text>
              <Text style={styles.legendLabel}>Z{i + 1}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.backgroundTertiary,
    width: '100%',
  },
  empty: {
    flex: 1,
    backgroundColor: colors.backgroundTertiary,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  legendItem: {
    alignItems: 'center',
    flex: 1,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: spacing.xs,
  },
  legendValue: {
    fontFamily: typography.fontFamily.monoSemibold,
    fontSize: typography.fontSize.xs,
    color: colors.textPrimary,
  },
  legendLabel: {
    fontFamily: typography.fontFamily.medium,
    fontSize: 10,
    color: colors.textTertiary,
    letterSpacing: 0.5,
    marginTop: 1,
  },
});
