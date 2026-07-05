import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, textStyles, borderRadius } from '@/constants/theme';
import { Workout } from '@/types';

const screenWidth = Dimensions.get('window').width;

interface RecoveryCorrelationChartProps {
  history: Workout[];
}

export default function RecoveryCorrelationChart({ history }: RecoveryCorrelationChartProps) {
  const chartData = useMemo(() => {
    // Get last 10 workouts with HRV data
    const dataPoints = [...history]
      .filter(wk => wk.hrvRMSSD && wk.hrvRMSSD > 0)
      .sort((a, b) => a.startedAt - b.startedAt)
      .slice(-10);

    if (dataPoints.length < 3) return null;

    return {
      labels: dataPoints.map(wk => {
        const d = new Date(wk.startedAt);
        return `${d.getMonth() + 1}/${d.getDate()}`;
      }),
      datasets: [
        {
          data: dataPoints.map(wk => wk.hrvRMSSD || 0),
          color: (opacity = 1) => `rgba(79, 141, 247, ${opacity})`, // HRV - zone1 blue
          strokeWidth: 2,
        },
        {
          data: dataPoints.map(wk => (wk.trimp || 0) / 2), // Normalized TRIMP for scale
          color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // TRIMP - coral
          strokeWidth: 2,
        }
      ],
      legend: ["HRV (ms)", "Load (TRIMP/2)"]
    };
  }, [history]);

  if (!chartData) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recovery vs Load Correlation</Text>
      <LineChart
        data={chartData}
        width={screenWidth - spacing.lg * 2 - spacing.lg * 2}
        height={200}
        chartConfig={{
          backgroundGradientFrom: colors.backgroundSecondary,
          backgroundGradientTo: colors.backgroundSecondary,
          color: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
          labelColor: (opacity = 1) => colors.textTertiary,
          decimalPlaces: 0,
          propsForDots: { r: "3" }
        }}
        bezier
        style={styles.chart}
      />
      <Text style={styles.hint}>
        High Load + Dropping HRV = Deload recommended.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xl,
  },
  title: {
    ...textStyles.label,
    marginBottom: spacing.md,
    color: colors.textSecondary,
  },
  chart: {
    borderRadius: borderRadius.lg,
    marginVertical: spacing.sm,
  },
  hint: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});
