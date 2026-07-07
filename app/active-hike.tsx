import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import MapView, { Polyline, Marker, PROVIDER_DEFAULT } from 'react-native-maps';

import { colors, spacing, textStyles, borderRadius, typography } from '@/constants/theme';
import { useHikingStore } from '@/stores/hikingStore';
import { useBLEStore } from '@/stores/bleStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { HikeStatTile } from '@/components/hiking/HikeStatTile';
import { ElevationChart } from '@/components/hiking/ElevationChart';
import { getHrZone } from '@/utils/hrZones';
import {
  formatDuration,
  formatDistance,
  formatPace,
  formatElevation,
  elevationUnit,
  formatDistanceWithUnit,
} from '@/utils/gps';
import { updateHikingNotification } from '@/utils/notifications';

const IS_WEB = Platform.OS === 'web';
const screenHeight = Dimensions.get('window').height;

export default function ActiveHike() {
  const router = useRouter();
  const {
    activeHike,
    pauseHike,
    resumeHike,
    finishHike,
    discardHike,
  } = useHikingStore();

  const { heartRate, connectedDevice } = useBLEStore();
  const { userProfile } = useSettingsStore();

  const [tick, setTick] = useState(0);
  const [followUser, setFollowUser] = useState(true);
  const [screenLocked, setScreenLocked] = useState(false);
  const mapRef = useRef<MapView | null>(null);

  // Redirect if no active hike
  useEffect(() => {
    if (!activeHike) {
      router.replace('/(tabs)/body/workout');
    }
  }, [activeHike]);

  // Keep screen updated with elapsed time
  useEffect(() => {
    if (activeHike && !activeHike.isPaused) {
      const interval = setInterval(() => {
        setTick((t) => t + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeHike, activeHike?.isPaused]);

  // Record Polar H10 heart rate readings during active hike
  useEffect(() => {
    if (activeHike && !activeHike.isPaused && connectedDevice && heartRate > 0) {
      const interval = setInterval(() => {
        const { rrIntervals, clearRRIntervals } = useBLEStore.getState();
        const hr = useBLEStore.getState().heartRate;
        if (hr > 0) {
          useHikingStore.getState().addHeartRateReading({
            timestamp: Date.now(),
            hr,
            rrIntervals: [...rrIntervals],
          });
          clearRRIntervals();

          // Also update notification with latest stats
          const state = useHikingStore.getState();
          if (state.activeHike && !state.activeHike.isPaused) {
            const distStr = formatDistanceWithUnit(
              state.activeHike.totalDistance,
              userProfile.distanceUnit
            );
            const elevStr = `${formatElevation(
              state.activeHike.elevationGain,
              userProfile.distanceUnit
            )} ${elevationUnit(userProfile.distanceUnit)}`;

            updateHikingNotification(
              state.activeHike.name,
              hr,
              distStr,
              elevStr
            ).catch(console.error);
          }
        }
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [activeHike, activeHike?.isPaused, connectedDevice, heartRate]);

  // Auto-pan map to center on last coordinate
  useEffect(() => {
    if (
      !IS_WEB &&
      followUser &&
      activeHike &&
      activeHike.route.length > 0 &&
      mapRef.current
    ) {
      const lastPoint = activeHike.route[activeHike.route.length - 1];
      mapRef.current.animateToRegion({
        latitude: lastPoint.latitude,
        longitude: lastPoint.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      });
    }
  }, [activeHike?.route.length, followUser]);

  if (!activeHike) return null;

  // Calculate duration
  const elapsedMs = activeHike.isPaused
    ? (activeHike.pausedAt || Date.now()) - activeHike.startedAt - activeHike.totalPausedDuration
    : Date.now() - activeHike.startedAt - activeHike.totalPausedDuration;
  const durationSeconds = Math.max(0, Math.floor(elapsedMs / 1000));

  // HR Zone coloring
  const hrZone = getHrZone(heartRate, {
    age: userProfile.age,
    restingHeartRate: userProfile.restingHeartRate,
    maxHeartRate: userProfile.maxHeartRate,
  });

  const handlePause = () => {
    if (screenLocked) return;
    pauseHike();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  };

  const handleResume = () => {
    if (screenLocked) return;
    resumeHike().catch(console.error);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const handleFinish = () => {
    if (screenLocked) return;
    const finishId = finishHike();
    if (finishId) {
      router.replace({
        pathname: '/hike-summary',
        params: { id: finishId },
      });
    }
  };

  const handleDiscard = () => {
    if (screenLocked) return;
    const confirmDiscard = () => {
      discardHike();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    };

    if (Platform.OS === 'web') {
      const ok = window.confirm('Are you sure you want to discard this hike? All data will be lost.');
      if (ok) confirmDiscard();
    } else {
      Alert.alert(
        'Discard Hike',
        'Are you sure you want to discard this hike? All data will be lost.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: confirmDiscard },
        ]
      );
    }
  };

  const toggleLock = () => {
    setScreenLocked(!screenLocked);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* ─── Header ────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Pressable 
          onPress={handleDiscard}
          style={styles.discardButton}
          disabled={screenLocked}
        >
          <Text style={[styles.discardText, screenLocked && styles.disabledText]}>Discard</Text>
        </Pressable>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>{activeHike.name}</Text>
          <View style={styles.statusRow}>
            <View 
              style={[
                styles.statusDot, 
                { backgroundColor: activeHike.isPaused ? colors.textTertiary : '#10B981' }
              ]} 
            />
            <Text style={styles.statusText}>
              {activeHike.isPaused ? 'PAUSED' : 'LIVE'}
            </Text>
          </View>
        </View>

        <View style={styles.headerSpace} />
      </View>

      {/* ─── Map View / Web Placeholder ────────────────────────────── */}
      <View style={styles.mapContainer}>
        {IS_WEB ? (
          <View style={styles.webMapPlaceholder}>
            <Ionicons name="trail-sign-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.webMapText}>Maps require native dev builds</Text>
            {activeHike.route.length > 0 && (
              <Text style={styles.webMapCoords}>
                Current Coordinate: {activeHike.route[activeHike.route.length - 1].latitude.toFixed(5)}, {activeHike.route[activeHike.route.length - 1].longitude.toFixed(5)}
              </Text>
            )}
          </View>
        ) : (
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_DEFAULT}
            showsUserLocation={true}
            showsMyLocationButton={false}
            onPanDrag={() => setFollowUser(false)}
            initialRegion={
              activeHike.route.length > 0
                ? {
                    latitude: activeHike.route[activeHike.route.length - 1].latitude,
                    longitude: activeHike.route[activeHike.route.length - 1].longitude,
                    latitudeDelta: 0.005,
                    longitudeDelta: 0.005,
                  }
                : undefined
            }
          >
            {activeHike.route.length > 0 && (
              <>
                <Polyline
                  coordinates={activeHike.route}
                  strokeColor={colors.primary}
                  strokeWidth={4}
                />
                <Marker
                  coordinate={activeHike.route[0]}
                  title="Start"
                  pinColor="green"
                />
              </>
            )}
          </MapView>
        )}

        {!IS_WEB && !followUser && (
          <Pressable 
            onPress={() => setFollowUser(true)}
            style={styles.recenterButton}
          >
            <Ionicons name="locate" size={20} color={colors.textPrimary} />
            <Text style={styles.recenterText}>Center</Text>
          </Pressable>
        )}
      </View>

      {/* ─── Stats Dashboard ───────────────────────────────────────── */}
      <View style={styles.dashboard}>
        <View style={styles.statsRow}>
          <HikeStatTile
            label="Duration"
            value={formatDuration(durationSeconds)}
            icon={<Ionicons name="time-outline" size={14} color={colors.textTertiary} />}
          />
          <HikeStatTile
            label="Distance"
            value={formatDistance(activeHike.totalDistance, userProfile.distanceUnit)}
            unit={userProfile.distanceUnit}
            icon={<Ionicons name="footsteps-outline" size={14} color={colors.textTertiary} />}
          />
        </View>

        <View style={styles.statsRow}>
          <HikeStatTile
            label="Avg Pace"
            value={formatPace(activeHike.averagePace, userProfile.distanceUnit)}
            unit={`/${userProfile.distanceUnit}`}
            icon={<Ionicons name="speedometer-outline" size={14} color={colors.textTertiary} />}
          />
          <HikeStatTile
            label="Heart Rate"
            value={connectedDevice && heartRate > 0 ? heartRate : '---'}
            unit="BPM"
            color={connectedDevice && heartRate > 0 ? hrZone.color : colors.textTertiary}
            icon={<Ionicons name="heart-outline" size={14} color={connectedDevice && heartRate > 0 ? hrZone.color : colors.textTertiary} />}
          />
        </View>

        <View style={styles.statsRow}>
          <HikeStatTile
            label="Elev Gain"
            value={`+${formatElevation(activeHike.elevationGain, userProfile.distanceUnit)}`}
            unit={elevationUnit(userProfile.distanceUnit)}
            icon={<Ionicons name="trending-up-outline" size={14} color={colors.textTertiary} />}
          />
          <HikeStatTile
            label="Altitude"
            value={formatElevation(activeHike.currentAltitude, userProfile.distanceUnit)}
            unit={elevationUnit(userProfile.distanceUnit)}
            icon={<Ionicons name="trail-sign-outline" size={14} color={colors.textTertiary} />}
          />
        </View>
      </View>

      {/* ─── Elevation Sparkline ───────────────────────────────────── */}
      {activeHike.route.length > 1 && (
        <View style={styles.chartContainer}>
          <ElevationChart
            route={activeHike.route}
            distanceUnit={userProfile.distanceUnit}
            height={50}
            sparkline={true}
          />
        </View>
      )}

      {/* ─── Bottom Controls ───────────────────────────────────────── */}
      <View style={styles.controlsContainer}>
        {/* Lock button */}
        <Pressable 
          onLongPress={toggleLock}
          style={[styles.lockButton, screenLocked && styles.lockButtonActive]}
        >
          <Ionicons 
            name={screenLocked ? "lock-closed" : "lock-open"} 
            size={22} 
            color={colors.textInverse} 
          />
          <Text style={styles.lockText}>
            {screenLocked ? 'Hold to Unlock' : 'Hold to Lock'}
          </Text>
        </Pressable>

        {/* Action buttons */}
        {!screenLocked && (
          <View style={styles.actionButtonsRow}>
            {activeHike.isPaused ? (
              <>
                <Pressable 
                  onPress={handleFinish}
                  style={[styles.actionButton, styles.finishButton]}
                >
                  <Ionicons name="checkmark-circle-outline" size={24} color={colors.textInverse} />
                  <Text style={styles.buttonLabel}>Finish</Text>
                </Pressable>
                <Pressable 
                  onPress={handleResume}
                  style={[styles.actionButton, styles.resumeButton]}
                >
                  <Ionicons name="play" size={24} color={colors.textInverse} />
                  <Text style={styles.buttonLabel}>Resume</Text>
                </Pressable>
              </>
            ) : (
              <Pressable 
                onPress={handlePause}
                style={[styles.actionButton, styles.pauseButton]}
              >
                <Ionicons name="pause" size={24} color={colors.textInverse} />
                <Text style={styles.buttonLabel}>Pause</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  discardButton: {
    paddingVertical: spacing.xs,
  },
  discardText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.sm,
    color: colors.primary,
  },
  disabledText: {
    color: colors.textTertiary,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  headerTitle: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.fontSize.md,
    color: colors.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: 9,
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  headerSpace: {
    width: 60, // approximate equal balance for alignment
  },
  mapContainer: {
    height: screenHeight * 0.32,
    width: '100%',
    position: 'relative',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  webMapPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  webMapText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.fontSize.sm,
    color: colors.textSecondary,
  },
  webMapCoords: {
    fontFamily: typography.fontFamily.mono,
    fontSize: typography.fontSize.xs,
    color: colors.textTertiary,
    marginTop: spacing.md,
  },
  recenterButton: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  recenterText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.xs,
    color: colors.textPrimary,
  },
  dashboard: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.sm,
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chartContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xs,
  },
  controlsContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  lockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lockButtonActive: {
    backgroundColor: colors.primary,
    borderColor: 'transparent',
  },
  lockText: {
    fontFamily: typography.fontFamily.semibold,
    fontSize: typography.fontSize.sm,
    color: colors.textInverse,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  pauseButton: {
    backgroundColor: colors.primary,
  },
  resumeButton: {
    backgroundColor: '#10B981', // green
  },
  finishButton: {
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonLabel: {
    fontFamily: typography.fontFamily.bold,
    fontSize: typography.fontSize.md,
    color: colors.textInverse,
  },
});
