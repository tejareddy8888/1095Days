import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Polyline, Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { LineChart } from 'react-native-chart-kit';

import { loadTimeSeriesCache } from '@/utils/timeSeriesCache';
import { HeartRateReading, GpsCoordinate } from '@/types';

import { colors, spacing, textStyles, borderRadius, typography } from '@/constants/theme';
import { useHikingStore } from '@/stores/hikingStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { Button } from '@/components/ui';
import { ElevationChart } from '@/components/hiking/ElevationChart';
import {
  formatDuration,
  formatDistance,
  formatPace,
  formatElevation,
  elevationUnit,
} from '@/utils/gps';

const IS_WEB = Platform.OS === 'web';
const screenWidth = Dimensions.get('window').width;

export default function HikeSummary() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { hikeHistory, updateHistoricalHikeNotes } = useHikingStore();
  const { userProfile } = useSettingsStore();
  const mapRef = useRef<MapView | null>(null);

  const hike = hikeHistory.find((h) => h.id === id);
  const [notes, setNotes] = useState<string>(hike?.notes || '');

  const [hrData, setHrData] = useState<HeartRateReading[]>([]);
  const [routeData, setRouteData] = useState<GpsCoordinate[]>([]);
  const [loading, setLoading] = useState(true);

  // Lazy load time series data
  useEffect(() => {
    let isMounted = true;
    if (id) {
      setLoading(true);
      Promise.all([
        loadTimeSeriesCache<HeartRateReading>(id, 'hr'),
        loadTimeSeriesCache<GpsCoordinate>(id, 'gps')
      ])
        .then(([hr, gps]) => {
          if (isMounted) {
            setHrData(hr || []);
            setRouteData(gps || []);
            setLoading(false);
          }
        })
        .catch(error => {
          console.error('Error loading time series data:', error);
          if (isMounted) {
            setLoading(false);
          }
        });
    }
    return () => {
      isMounted = false;
    };
  }, [id]);

  useEffect(() => {
    if (!hike) {
      router.replace('/');
    }
  }, [hike, router]);

  // Fit map coordinates
  useEffect(() => {
    if (!IS_WEB && mapRef.current && routeData && routeData.length > 0) {
      setTimeout(() => {
        mapRef.current?.fitToCoordinates(routeData, {
          edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
          animated: false,
        });
      }, 500);
    }
  }, [routeData]);

  const handleDone = () => {
    if (hike) {
      updateHistoricalHikeNotes(hike.id, notes);
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const hrReadings = hrData;
  const hasHRData = hrReadings.length > 2;

  // Format heart rate chart data
  const hrChartData = useMemo(() => {
    if (!hasHRData) return null;
    const step = Math.ceil(hrReadings.length / 20);
    const sampled = hrReadings.filter((_, i) => i % step === 0);

    return {
      labels: sampled.map((_, i) => {
        // Show timestamp progress or elapsed minutes
        if (i === 0) return '0m';
        if (i === Math.floor(sampled.length / 2)) {
          const totalMs = sampled[i].timestamp - hrReadings[0].timestamp;
          return `${Math.round(totalMs / 60000)}m`;
        }
        if (i === sampled.length - 1) {
          const totalMs = sampled[i].timestamp - hrReadings[0].timestamp;
          return `${Math.round(totalMs / 60000)}m`;
        }
        return '';
      }),
      datasets: [
        {
          data: sampled.map((r) => r.hr),
          color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`, // primary coral
        },
      ],
    };
  }, [hrReadings, hasHRData]);

  // Duration formatted nicely for summary card
  const formatSummaryDuration = (totalSeconds?: number) => {
    if (!totalSeconds) return '--';
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    if (h > 0) {
      return `${h}h ${m}m ${s}s`;
    }
    return `${m}m ${s}s`;
  };

  if (!hike) return null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={handleDone} style={styles.backButton} hitSlop={10}>
              <Ionicons name="chevron-back" size={28} color="#10B981" />
            </Pressable>
            <View style={styles.headerTextContainer}>
              <Text style={styles.title}>Hike Summary</Text>
              <Text style={styles.subtitle}>{hike.name}</Text>
            </View>
          </View>

          {/* Map View */}
          <View style={styles.mapContainer}>
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : IS_WEB ? (
              <View style={styles.webMapPlaceholder}>
                <Ionicons name="map-outline" size={32} color={colors.textTertiary} />
                <Text style={styles.webMapText}>Map not supported on Web</Text>
              </View>
            ) : (
              <MapView
                ref={mapRef}
                style={styles.map}
                provider={PROVIDER_DEFAULT}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
              >
                {routeData.length > 0 && (
                  <>
                    <Polyline
                      coordinates={routeData}
                      strokeColor={colors.primary}
                      strokeWidth={4}
                    />
                    <Marker
                      coordinate={routeData[0]}
                      title="Start"
                      pinColor="green"
                    />
                    <Marker
                      coordinate={routeData[routeData.length - 1]}
                      title="Finish"
                      pinColor="red"
                    />
                  </>
                )}
              </MapView>
            )}
          </View>

          {/* Stats Overview */}
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Distance</Text>
              <Text style={styles.statValue}>
                {formatDistance(hike.totalDistance, userProfile.distanceUnit)}
              </Text>
              <Text style={styles.statSub}>{userProfile.distanceUnit}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Duration</Text>
              <Text style={styles.statValue}>{formatSummaryDuration(hike.duration)}</Text>
              <Text style={styles.statSub}>elapsed</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Avg Pace</Text>
              <Text style={styles.statValue}>
                {formatPace(hike.averagePace, userProfile.distanceUnit)}
              </Text>
              <Text style={styles.statSub}>/{userProfile.distanceUnit}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Elev Gain</Text>
              <Text style={styles.statValue}>
                +{formatElevation(hike.elevationGain, userProfile.distanceUnit)}
              </Text>
              <Text style={styles.statSub}>{elevationUnit(userProfile.distanceUnit)}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Elev Loss</Text>
              <Text style={styles.statValue}>
                -{formatElevation(hike.elevationLoss, userProfile.distanceUnit)}
              </Text>
              <Text style={styles.statSub}>{elevationUnit(userProfile.distanceUnit)}</Text>
            </View>

            {hike.averageHeartRate ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Avg HR</Text>
                <Text style={styles.statValue}>{hike.averageHeartRate}</Text>
                <Text style={styles.statSub}>BPM</Text>
              </View>
            ) : null}

            {hike.peakHR ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Peak HR</Text>
                <Text style={styles.statValue}>{hike.peakHR}</Text>
                <Text style={styles.statSub}>BPM</Text>
              </View>
            ) : null}

            {hike.calories ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>Calories</Text>
                <Text style={styles.statValue}>{hike.calories}</Text>
                <Text style={styles.statSub}>kcal</Text>
              </View>
            ) : null}

            {hike.trimp ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>TRIMP</Text>
                <Text style={styles.statValue}>{hike.trimp}</Text>
                <Text style={styles.statSub}>load</Text>
              </View>
            ) : null}

            {hike.hrvRMSSD ? (
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>HRV (RMSSD)</Text>
                <Text style={styles.statValue}>{hike.hrvRMSSD}</Text>
                <Text style={styles.statSub}>ms</Text>
              </View>
            ) : null}
          </View>

          {/* Elevation Profile Chart */}
          {loading ? null : (
            <>
              {routeData.length > 2 && (
                <View style={styles.section}>
                  <ElevationChart
                    route={routeData}
                    distanceUnit={userProfile.distanceUnit}
                    height={160}
                  />
                </View>
              )}

              {/* Heart Rate Chart */}
              {hasHRData && hrChartData && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Heart Rate Over Time</Text>
                  <View style={styles.chartContainer}>
                    <LineChart
                      data={hrChartData}
                      width={screenWidth - spacing.lg * 2 - spacing.md * 2}
                      height={160}
                      chartConfig={{
                        backgroundGradientFrom: colors.backgroundSecondary,
                        backgroundGradientTo: colors.backgroundSecondary,
                        color: (opacity = 1) => `rgba(255, 77, 94, ${opacity})`,
                        labelColor: (opacity = 1) => colors.textTertiary,
                        decimalPlaces: 0,
                        propsForDots: { r: '0' },
                      }}
                      bezier
                      style={{ borderRadius: borderRadius.lg }}
                    />
                  </View>
                </View>
              )}
            </>
          )}

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <TextInput
              style={styles.notesInput}
              placeholder="Add details about the trail, weather, or how you felt..."
              placeholderTextColor={colors.textTertiary}
              multiline
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          {/* Done Button */}
          <Button
            title="Done"
            variant="primary"
            onPress={handleDone}
            style={styles.doneBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 0,
    padding: spacing.xs,
  },
  headerTextContainer: {
    alignItems: 'center',
  },
  title: {
    ...textStyles.h1,
    color: '#10B981', // green for hike summary
  },
  subtitle: {
    ...textStyles.h4,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  mapContainer: {
    height: 160,
    width: '100%',
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xl,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  webMapPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
  },
  webMapText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
    backgroundColor: colors.backgroundSecondary,
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  statBox: {
    alignItems: 'center',
    minWidth: '28%',
    flex: 1,
  },
  statLabel: {
    ...textStyles.labelSmall,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
    fontSize: 9,
  },
  statValue: {
    ...textStyles.dataMedium,
    color: colors.textPrimary,
  },
  statSub: {
    fontFamily: typography.fontFamily.mono,
    fontSize: 9,
    color: colors.textTertiary,
    marginTop: 2,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...textStyles.h4,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: typography.fontSize.sm,
  },
  chartContainer: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  notesInput: {
    ...textStyles.body,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    height: 100,
    textAlignVertical: 'top',
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doneBtn: {
    marginTop: spacing.md,
    marginBottom: spacing['3xl'],
  },
});
