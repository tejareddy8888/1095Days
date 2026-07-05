import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';

interface StatTileProps {
  label: string;
  value: string | number;
  unit?: string;
  /** Tints the value (e.g. a zone color, PR coral). Defaults to primary text. */
  color?: string;
  /** Render on a raised surface with a hairline border. */
  framed?: boolean;
  align?: 'flex-start' | 'center';
  style?: ViewStyle;
}

/** A single physiology/volume metric — mono value, uppercase label. */
export function StatTile({
  label,
  value,
  unit,
  color = colors.textPrimary,
  framed = false,
  align = 'flex-start',
  style,
}: StatTileProps) {
  return (
    <View style={[styles.base, framed && styles.framed, { alignItems: align }, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueRow}>
        <Text style={[styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    justifyContent: 'center',
  },
  framed: {
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  label: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  value: {
    fontFamily: typography.fontFamily.monoBold,
    fontSize: typography.fontSize['2xl'],
    includeFontPadding: false,
  },
  unit: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.sm,
    color: colors.textTertiary,
    marginLeft: 3,
  },
});
