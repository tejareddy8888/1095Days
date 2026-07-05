import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { WeightLog } from '@/types';

const screenWidth = Dimensions.get('window').width;

interface WeightChartProps {
  history: WeightLog[];
  unit: string;
}

export default function WeightChart({ history, unit }: WeightChartProps) {
  if (history.length < 2) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>Need at least 2 logs to show a chart</Text>
      </View>
    );
  }

  // Last 7 logs for the chart, sorted chronologically
  const recentLogs = [...history]
    .sort((a, b) => a.date - b.date)
    .slice(-7);

  const labels = recentLogs.map((log) => {
    const date = new Date(log.date);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  });

  const data = recentLogs.map((log) => log.weight);

  const firstWeight = history[history.length - 1].weight;
  const lastWeight = history[0].weight;
  const change = lastWeight - firstWeight;
  const changePercent = ((change / firstWeight) * 100).toFixed(1);
  const isLoss = change < 0;

  const chartConfig = {
    backgroundGradientFrom: colors.backgroundSecondary,
    backgroundGradientTo: colors.backgroundSecondary,
    color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // colors.primary (coral)
    labelColor: (opacity = 1) => `rgba(110, 118, 129, ${opacity})`, // colors.textTertiary
    strokeWidth: 2,
    propsForDots: {
      r: "4",
      strokeWidth: "2",
      stroke: colors.primary,
    },
    decimalPlaces: 1,
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.currentLabel}>Current Weight</Text>
          <Text style={styles.currentValue}>{lastWeight} {unit}</Text>
        </View>
        <View style={styles.changeContainer}>
          <Text style={[styles.changeValue, { color: isLoss ? colors.primary : colors.error }]}>
            {isLoss ? '' : '+'}{change.toFixed(1)} {unit}
          </Text>
          <Text style={styles.changePercent}>({changePercent}%)</Text>
        </View>
      </View>

      <LineChart
        data={{
          labels,
          datasets: [{ data }],
        }}
        width={screenWidth - spacing.lg * 2 - spacing.md * 2}
        height={180}
        chartConfig={chartConfig}
        bezier
        style={styles.chart}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.xs,
  },
  currentLabel: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  currentValue: {
    ...textStyles.h2,
    color: colors.textPrimary,
  },
  changeContainer: {
    alignItems: 'flex-end',
  },
  changeValue: {
    ...textStyles.h4,
    fontWeight: 'bold',
  },
  changePercent: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
  },
  chart: {
    borderRadius: borderRadius.lg,
    marginVertical: spacing.sm,
  },
  emptyContainer: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing['3xl'],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    ...textStyles.bodySmall,
    color: colors.textTertiary,
  },
});
