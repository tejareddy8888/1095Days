import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { useSettingsStore } from '@/stores/settingsStore';

interface PlateQuickViewProps {
  weight: number;
}

const METRIC_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const IMPERIAL_PLATES = [45, 35, 25, 10, 5, 2.5];

export default function PlateQuickView({ weight }: PlateQuickViewProps) {
  const { userProfile } = useSettingsStore();
  
  const barWeight = userProfile.barWeight;
  const availablePlates = userProfile.weightUnit === 'lbs' ? IMPERIAL_PLATES : METRIC_PLATES;

  if (weight <= barWeight) return null;

  let remainingPerSide = (weight - barWeight) / 2;
  const platesPerSide: { plate: number; count: number }[] = [];

  availablePlates.forEach((plate) => {
    const count = Math.floor(remainingPerSide / plate);
    if (count > 0) {
      platesPerSide.push({ plate, count });
      remainingPerSide -= count * plate;
    }
  });

  if (platesPerSide.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Plates (per side):</Text>
      <View style={styles.platesContainer}>
        {platesPerSide.map((item, index) => (
          <View key={index} style={styles.plateBadge}>
            <Text style={styles.plateText}>{item.plate} × {item.count}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: borderRadius.md,
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  label: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    fontSize: 10,
  },
  platesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  plateBadge: {
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primary,
  },
  plateText: {
    ...textStyles.labelSmall,
    color: colors.primary,
    fontSize: 10,
    fontWeight: 'bold',
  },
});
