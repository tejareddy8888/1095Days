import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { GpsCoordinate } from '@/types';
import { haversineDistance } from '@/utils/gps';

const screenWidth = Dimensions.get('window').width;

interface ElevationChartProps {
  route: GpsCoordinate[];
  distanceUnit: 'km' | 'mi';
  height?: number;
  sparkline?: boolean;
}

export function ElevationChart({
  route,
  distanceUnit,
  height = 120,
  sparkline = false,
}: ElevationChartProps) {
  // Filter points with valid altitude
  const validPoints = route.filter((p) => p.altitude !== null);

  if (validPoints.length < 2) {
    return (
      <View style={[styles.emptyContainer, { height }]}>
        <Text style={styles.emptyText}>
          {sparkline ? 'Waiting for elevation data...' : 'Not enough elevation data to show chart'}
        </Text>
      </View>
    );
  }

  // Calculate cumulative distance and altitude for each point
  let cumulativeDistance = 0;
  const chartDataPoints = validPoints.map((pt, index) => {
    if (index > 0) {
      const prev = validPoints[index - 1];
      const d = haversineDistance(
        prev.latitude,
        prev.longitude,
        pt.latitude,
        pt.longitude
      );
      cumulativeDistance += d;
    }
    const distVal =
      distanceUnit === 'mi'
        ? cumulativeDistance / 1609.344
        : cumulativeDistance / 1000;
    const altVal =
      pt.altitude !== null
        ? distanceUnit === 'mi'
          ? pt.altitude * 3.28084
          : pt.altitude
        : 0;

    return { distance: distVal, altitude: altVal };
  });

  // Downsample to max 12 points for display
  const maxPoints = 12;
  let sampledPoints = chartDataPoints;
  if (chartDataPoints.length > maxPoints) {
    sampledPoints = [];
    const step = (chartDataPoints.length - 1) / (maxPoints - 1);
    for (let i = 0; i < maxPoints; i++) {
      const index = Math.round(i * step);
      sampledPoints.push(chartDataPoints[index]);
    }
  }

  const yData = sampledPoints.map((p) => p.altitude);
  const xLabels = sampledPoints.map((p, index) => {
    // Only show start, middle, and end labels for full mode
    if (sparkline) return '';
    if (index === 0) return 'Start';
    if (index === Math.floor(sampledPoints.length / 2))
      return `${p.distance.toFixed(1)} ${distanceUnit}`;
    if (index === sampledPoints.length - 1)
      return `${p.distance.toFixed(1)} ${distanceUnit}`;
    return '';
  });

  // Calculate elevation extremes for label styling
  const minAlt = Math.min(...yData);
  const maxAlt = Math.max(...yData);
  const altDiff = maxAlt - minAlt;

  // Add padding to chart vertical boundaries so it's not cut off
  const padding = altDiff > 10 ? altDiff * 0.1 : 5;
  const chartMin = Math.max(0, Math.floor(minAlt - padding));
  const chartMax = Math.ceil(maxAlt + padding);

  const chartConfig = {
    backgroundGradientFrom: sparkline ? 'transparent' : colors.backgroundSecondary,
    backgroundGradientTo: sparkline ? 'transparent' : colors.backgroundSecondary,
    color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // colors.primary (coral)
    labelColor: (opacity = 1) => `rgba(110, 118, 129, ${opacity})`, // colors.textTertiary
    strokeWidth: 2,
    propsForDots: {
      r: '0',
    },
    propsForBackgroundLines: {
      strokeDasharray: '4',
      stroke: sparkline ? 'transparent' : colors.border,
    },
    decimalPlaces: 0,
  };

  const chartWidth = sparkline
    ? screenWidth - spacing.xl * 2
    : screenWidth - spacing.lg * 2 - spacing.md * 2;

  return (
    <View style={[styles.container, sparkline && styles.sparklineContainer]}>
      {!sparkline && (
        <View style={styles.header}>
          <Text style={styles.title}>Elevation Profile</Text>
          <Text style={styles.sub}>
            Range: {Math.round(minAlt)} - {Math.round(maxAlt)}{' '}
            {distanceUnit === 'mi' ? 'ft' : 'm'}
          </Text>
        </View>
      )}

      <LineChart
        data={{
          labels: xLabels,
          datasets: [
            {
              data: yData,
              color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`,
            },
          ],
        }}
        width={chartWidth}
        height={height}
        chartConfig={chartConfig}
        bezier
        withDots={false}
        withInnerLines={!sparkline}
        withOuterLines={!sparkline}
        withVerticalLines={false}
        withHorizontalLines={!sparkline}
        withVerticalLabels={!sparkline}
        withHorizontalLabels={!sparkline}
        fromZero={false}
        yAxisInterval={1}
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
  sparklineContainer: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    padding: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sub: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  emptyText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.sm,
    color: colors.textTertiary,
  },
  chart: {
    marginVertical: 4,
    borderRadius: borderRadius.lg,
  },
});
