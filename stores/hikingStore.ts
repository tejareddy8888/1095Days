/**
 * Hiking store — manages GPS-tracked hiking sessions with Polar H10 HR integration.
 *
 * Follows the same patterns as workoutStore: Zustand with persist middleware,
 * foreground service notifications, and HealthKit sync.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Barometer } from 'expo-sensors';

import { HikeData, HeartRateReading, GpsCoordinate } from '@/types';
import { useSettingsStore } from './settingsStore';
import { useBLEStore } from './bleStore';
import {
  startHikingForegroundService,
  updateHikingNotification,
  stopHikingForegroundService,
} from '@/utils/notifications';
import { saveHikeToHealthKit } from '@/utils/healthKit';
import { saveTimeSeriesChunks } from '@/utils/timeSeriesCache';
import { useSyncStore, registerPullHandler } from './syncStore';
import {
  haversineDistance,
  calculateElevationChange,
  shouldAcceptGpsPoint,
  formatDistanceWithUnit,
  formatElevation,
  elevationUnit,
  calculatePace,
  ELEVATION_DEAD_BAND,
} from '@/utils/gps';

// ─── Types ────────────────────────────────────────────────────────

interface HikingStore {
  activeHike: HikeData | null;
  hikeHistory: HikeData[];
  lastFinishedHikeId: string | null;
  hydrated: boolean;

  // Actions
  startHike: (name?: string) => Promise<boolean>;
  addGpsPoint: (coord: GpsCoordinate) => void;
  addHeartRateReading: (reading: HeartRateReading) => void;
  pauseHike: () => void;
  resumeHike: () => Promise<void>;
  finishHike: () => string | undefined;
  discardHike: () => void;
  updateHikeNotes: (notes: string) => void;
  updateHistoricalHikeNotes: (id: string, notes: string) => void;
  clearLastFinishedHike: () => void;
  setHydrated: () => void;

  // Internal tracking refs (not persisted)
  _locationSub: Location.LocationSubscription | null;
  _barometerSub: { remove: () => void } | null;
  _lastElevationRef: number | null;
  _initialBaroPressure: number | null;
  _initialBaroAltitude: number | null;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

// ─── Store ────────────────────────────────────────────────────────

export const useHikingStore = create<HikingStore>()(
  persist(
    (set, get) => ({
      activeHike: null,
      hikeHistory: [],
      lastFinishedHikeId: null,
      hydrated: false,

      // Non-persisted refs
      _locationSub: null,
      _barometerSub: null,
      _lastElevationRef: null,
      _initialBaroPressure: null,
      _initialBaroAltitude: null,

      // ─── Start Hike ─────────────────────────────────────────

      startHike: async (name = 'Hike') => {
        try {
          // Request foreground location permission
          const { status: fgStatus } =
            await Location.requestForegroundPermissionsAsync();
          if (fgStatus !== 'granted') {
            console.warn('Foreground location permission denied');
            return false;
          }

          // Request background location permission
          const { status: bgStatus } =
            await Location.requestBackgroundPermissionsAsync();
          if (bgStatus !== 'granted') {
            console.warn('Background location permission denied — hike will only track in foreground');
          }

          // Get initial position for altitude reference
          const initialPos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.BestForNavigation,
          });

          const newHike: HikeData = {
            id: generateId('hk'),
            name,
            startedAt: Date.now(),
            route: [],
            totalDistance: 0,
            elevationGain: 0,
            elevationLoss: 0,
            maxAltitude: initialPos.coords.altitude,
            minAltitude: initialPos.coords.altitude,
            currentAltitude: initialPos.coords.altitude,
            averageSpeed: 0,
            currentSpeed: 0,
            averagePace: 0,
            heartRateReadings: [],
            isPaused: false,
            totalPausedDuration: 0,
            updatedAt: Date.now(),
          };

          set({
            activeHike: newHike,
            lastFinishedHikeId: null,
            _lastElevationRef: initialPos.coords.altitude,
          });

          // Start GPS watcher
          const locationSub = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.BestForNavigation,
              timeInterval: 3000,   // Every 3 seconds
              distanceInterval: 5,  // Or every 5 meters
            },
            (location) => {
              const { latitude, longitude, altitude, speed, accuracy } =
                location.coords;

              const state = get();
              const lastPoint =
                state.activeHike && state.activeHike.route.length > 0
                  ? state.activeHike.route[state.activeHike.route.length - 1]
                  : null;

              // Filter poor-quality readings
              if (
                !shouldAcceptGpsPoint(
                  latitude,
                  longitude,
                  accuracy,
                  speed,
                  lastPoint
                )
              ) {
                return;
              }

              const coord: GpsCoordinate = {
                latitude,
                longitude,
                altitude,
                timestamp: location.timestamp,
                speed,
                accuracy,
              };

              get().addGpsPoint(coord);
            }
          );

          set({ _locationSub: locationSub });

          // Start barometer for better elevation (if available)
          try {
            const baroAvailable = await Barometer.isAvailableAsync();
            if (baroAvailable) {
              Barometer.setUpdateInterval(2000);
              const baroSub = Barometer.addListener(
                ({ pressure, relativeAltitude }) => {
                  const state = get();
                  if (!state.activeHike || state.activeHike.isPaused) return;

                  // On iOS, relativeAltitude gives accurate relative changes
                  if (
                    relativeAltitude != null &&
                    Platform.OS === 'ios'
                  ) {
                    // Use barometric relative altitude for elevation tracking
                    const baseAlt =
                      state._initialBaroAltitude ??
                      (state.activeHike.route[0]?.altitude ?? 0);
                    if (state._initialBaroAltitude == null) {
                      set({ _initialBaroAltitude: baseAlt });
                    }

                    const currentAlt = baseAlt + relativeAltitude;

                    // Update elevation using barometric data
                    const { gain, loss, significantChange } =
                      calculateElevationChange(
                        state._lastElevationRef,
                        currentAlt,
                        ELEVATION_DEAD_BAND
                      );

                    if (significantChange && state.activeHike) {
                      set({
                        activeHike: {
                          ...state.activeHike,
                          currentAltitude: currentAlt,
                          elevationGain:
                            state.activeHike.elevationGain + gain,
                          elevationLoss:
                            state.activeHike.elevationLoss + loss,
                          maxAltitude:
                            state.activeHike.maxAltitude != null
                              ? Math.max(
                                  state.activeHike.maxAltitude,
                                  currentAlt
                                )
                              : currentAlt,
                          minAltitude:
                            state.activeHike.minAltitude != null
                              ? Math.min(
                                  state.activeHike.minAltitude,
                                  currentAlt
                                )
                              : currentAlt,
                        },
                        _lastElevationRef: currentAlt,
                      });
                    }
                  }
                }
              );
              set({ _barometerSub: baroSub });
            }
          } catch (err) {
            console.warn('Barometer not available:', err);
          }

          // Start foreground notification
          startHikingForegroundService(name).catch(console.error);

          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});

          return true;
        } catch (error) {
          console.error('Failed to start hike:', error);
          return false;
        }
      },

      // ─── Add GPS Point ──────────────────────────────────────

      addGpsPoint: (coord) => {
        const { activeHike, _lastElevationRef } = get();
        if (!activeHike || activeHike.isPaused) return;

        const route = activeHike.route;
        let distanceIncrement = 0;

        // Calculate distance increment from last point
        if (route.length > 0) {
          const last = route[route.length - 1];
          distanceIncrement = haversineDistance(
            last.latitude,
            last.longitude,
            coord.latitude,
            coord.longitude
          );
        }

        const newTotalDistance = activeHike.totalDistance + distanceIncrement;

        // Elevation from GPS (fallback when barometer unavailable)
        let newElevGain = activeHike.elevationGain;
        let newElevLoss = activeHike.elevationLoss;
        let newLastElev = _lastElevationRef;
        let newMaxAlt = activeHike.maxAltitude;
        let newMinAlt = activeHike.minAltitude;

        // Only use GPS altitude if barometer isn't handling it
        const baroSub = get()._barometerSub;
        if (!baroSub && coord.altitude != null) {
          const { gain, loss, significantChange } = calculateElevationChange(
            _lastElevationRef,
            coord.altitude,
            ELEVATION_DEAD_BAND
          );

          if (significantChange) {
            newElevGain += gain;
            newElevLoss += loss;
            newLastElev = coord.altitude;
          }

          newMaxAlt =
            newMaxAlt != null
              ? Math.max(newMaxAlt, coord.altitude)
              : coord.altitude;
          newMinAlt =
            newMinAlt != null
              ? Math.min(newMinAlt, coord.altitude)
              : coord.altitude;
        }

        // Calculate elapsed time (excluding paused duration)
        const elapsedMs =
          Date.now() - activeHike.startedAt - activeHike.totalPausedDuration;
        const elapsedSeconds = Math.max(1, Math.floor(elapsedMs / 1000));

        // Average speed and pace
        const avgSpeed =
          elapsedSeconds > 0 ? newTotalDistance / elapsedSeconds : 0;
        const avgPace = calculatePace(newTotalDistance, elapsedSeconds);

        set({
          activeHike: {
            ...activeHike,
            route: [...route, coord],
            totalDistance: newTotalDistance,
            elevationGain: newElevGain,
            elevationLoss: newElevLoss,
            maxAltitude: newMaxAlt,
            minAltitude: newMinAlt,
            currentAltitude: coord.altitude ?? activeHike.currentAltitude,
            averageSpeed: avgSpeed,
            currentSpeed: coord.speed ?? 0,
            averagePace: avgPace,
          },
          _lastElevationRef: newLastElev,
        });
      },

      // ─── Heart Rate ─────────────────────────────────────────

      addHeartRateReading: (reading) => {
        const { activeHike } = get();
        if (!activeHike) return;

        const readings = activeHike.heartRateReadings || [];
        const newReadings = [...readings, reading];

        let liveCalories = activeHike.calories || 0;
        let liveTrimp = activeHike.trimp || 0;

        if (newReadings.length > 1) {
          const lastReading = newReadings[newReadings.length - 2];
          const timeDiffMins =
            (reading.timestamp - lastReading.timestamp) / 60000;

          if (timeDiffMins > 0 && timeDiffMins < 5) {
            const { userProfile } = useSettingsStore.getState();
            const age = userProfile.age || 30;
            const weight = userProfile.weight || 70;
            const gender = userProfile.gender || 'male';
            const rhr = userProfile.restingHeartRate || 60;
            const mhr = userProfile.maxHeartRate || 220 - age;

            // Keytel et al. calorie formula
            let calDiff = 0;
            if (gender === 'male') {
              calDiff =
                ((-55.0969 +
                  0.6309 * reading.hr +
                  0.1988 * weight +
                  0.2017 * age) /
                  4.184) *
                timeDiffMins;
            } else {
              calDiff =
                ((-20.4022 +
                  0.4472 * reading.hr -
                  0.1263 * weight +
                  0.074 * age) /
                  4.184) *
                timeDiffMins;
            }
            if (calDiff > 0) liveCalories += calDiff;

            // TRIMP zone-weighted calculation (Karvonen)
            const hrr = mhr - rhr;
            const intensity =
              hrr > 0 ? (reading.hr - rhr) / hrr : reading.hr / mhr;

            let zoneWeight = 0;
            if (intensity >= 0.9) zoneWeight = 5;
            else if (intensity >= 0.8) zoneWeight = 4;
            else if (intensity >= 0.7) zoneWeight = 3;
            else if (intensity >= 0.6) zoneWeight = 2;
            else if (intensity >= 0.5) zoneWeight = 1;

            liveTrimp += zoneWeight * timeDiffMins;
          }
        }

        set({
          activeHike: {
            ...activeHike,
            heartRateReadings: newReadings,
            calories: liveCalories,
            trimp: liveTrimp,
          },
        });
      },

      // ─── Pause / Resume ─────────────────────────────────────

      pauseHike: () => {
        const { activeHike, _locationSub, _barometerSub } = get();
        if (!activeHike || activeHike.isPaused) return;

        // Stop GPS tracking
        _locationSub?.remove();
        _barometerSub?.remove();

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
          () => {}
        );

        set({
          activeHike: {
            ...activeHike,
            isPaused: true,
            pausedAt: Date.now(),
          },
          _locationSub: null,
          _barometerSub: null,
        });

        startHikingForegroundService(activeHike.name, undefined, true).catch(
          console.error
        );
      },

      resumeHike: async () => {
        const { activeHike } = get();
        if (!activeHike || !activeHike.isPaused) return;

        const now = Date.now();
        const pausedDuration = activeHike.pausedAt
          ? now - activeHike.pausedAt
          : 0;

        set({
          activeHike: {
            ...activeHike,
            isPaused: false,
            pausedAt: undefined,
            totalPausedDuration:
              activeHike.totalPausedDuration + pausedDuration,
          },
        });

        // Restart GPS watcher
        const locationSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 3000,
            distanceInterval: 5,
          },
          (location) => {
            const { latitude, longitude, altitude, speed, accuracy } =
              location.coords;

            const state = get();
            const lastPoint =
              state.activeHike && state.activeHike.route.length > 0
                ? state.activeHike.route[state.activeHike.route.length - 1]
                : null;

            if (
              !shouldAcceptGpsPoint(
                latitude,
                longitude,
                accuracy,
                speed,
                lastPoint
              )
            ) {
              return;
            }

            const coord: GpsCoordinate = {
              latitude,
              longitude,
              altitude,
              timestamp: location.timestamp,
              speed,
              accuracy,
            };

            get().addGpsPoint(coord);
          }
        );

        set({ _locationSub: locationSub });

        // Restart barometer
        try {
          const baroAvailable = await Barometer.isAvailableAsync();
          if (baroAvailable) {
            Barometer.setUpdateInterval(2000);
            const baroSub = Barometer.addListener(
              ({ pressure, relativeAltitude }) => {
                const state = get();
                if (!state.activeHike || state.activeHike.isPaused) return;

                if (relativeAltitude != null && Platform.OS === 'ios') {
                  const baseAlt =
                    state._initialBaroAltitude ??
                    (state.activeHike.route[0]?.altitude ?? 0);

                  const currentAlt = baseAlt + relativeAltitude;
                  const { gain, loss, significantChange } =
                    calculateElevationChange(
                      state._lastElevationRef,
                      currentAlt,
                      ELEVATION_DEAD_BAND
                    );

                  if (significantChange && state.activeHike) {
                    set({
                      activeHike: {
                        ...state.activeHike,
                        currentAltitude: currentAlt,
                        elevationGain:
                          state.activeHike.elevationGain + gain,
                        elevationLoss:
                          state.activeHike.elevationLoss + loss,
                        maxAltitude:
                          state.activeHike.maxAltitude != null
                            ? Math.max(state.activeHike.maxAltitude, currentAlt)
                            : currentAlt,
                        minAltitude:
                          state.activeHike.minAltitude != null
                            ? Math.min(state.activeHike.minAltitude, currentAlt)
                            : currentAlt,
                      },
                      _lastElevationRef: currentAlt,
                    });
                  }
                }
              }
            );
            set({ _barometerSub: baroSub });
          }
        } catch (err) {
          console.warn('Barometer not available on resume:', err);
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
          () => {}
        );

        const { userProfile } = useSettingsStore.getState();
        startHikingForegroundService(
          activeHike.name,
          undefined,
          false,
          formatDistanceWithUnit(
            activeHike.totalDistance,
            userProfile.distanceUnit
          ),
          `${formatElevation(activeHike.elevationGain, userProfile.distanceUnit)} ${elevationUnit(userProfile.distanceUnit)}`
        ).catch(console.error);
      },

      // ─── Finish Hike ────────────────────────────────────────

      finishHike: () => {
        const { activeHike, hikeHistory, _locationSub, _barometerSub } = get();
        if (!activeHike) return undefined;

        // Stop tracking
        _locationSub?.remove();
        _barometerSub?.remove();

        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});

        const completedAt = Date.now();
        const totalPaused =
          activeHike.totalPausedDuration +
          (activeHike.isPaused && activeHike.pausedAt
            ? completedAt - activeHike.pausedAt
            : 0);
        const durationSeconds = Math.floor(
          (completedAt - activeHike.startedAt - totalPaused) / 1000
        );

        // Calculate final HR stats
        const readings = activeHike.heartRateReadings || [];
        let peakHR = 0;
        let avgHR = 0;

        if (readings.length > 0) {
          peakHR = Math.max(...readings.map((r) => r.hr));
          avgHR = Math.round(
            readings.reduce((sum, r) => sum + r.hr, 0) / readings.length
          );
        }

        // Calculate HRV (RMSSD) from RR intervals
        let hrvRMSSD = 0;
        const allRR = readings.flatMap((r) => r.rrIntervals || []);
        if (allRR.length > 1) {
          let sumSquaredDiffs = 0;
          for (let i = 1; i < allRR.length; i++) {
            const diff = allRR[i] - allRR[i - 1];
            sumSquaredDiffs += diff * diff;
          }
          hrvRMSSD = Math.sqrt(sumSquaredDiffs / (allRR.length - 1));
        }

        const finishedHike: HikeData = {
          ...activeHike,
          completedAt,
          duration: durationSeconds,
          isPaused: false,
          pausedAt: undefined,
          totalPausedDuration: totalPaused,
          peakHR,
          averageHeartRate: avgHR,
          calories: activeHike.calories
            ? Math.round(activeHike.calories)
            : 0,
          trimp: activeHike.trimp
            ? Math.round(activeHike.trimp * 10) / 10
            : 0,
          hrvRMSSD: Math.round(hrvRMSSD * 10) / 10,
          averagePace: calculatePace(
            activeHike.totalDistance,
            durationSeconds
          ),
        };

        // Sync to HealthKit if enabled
        const { userProfile } = useSettingsStore.getState();
        if (userProfile.healthKitEnabled) {
          saveHikeToHealthKit(finishedHike).catch(console.error);
        }

        const hrReadings = finishedHike.heartRateReadings || [];
        if (hrReadings.length > 0) {
          saveTimeSeriesChunks(finishedHike.id, 'hike', 'hr', hrReadings).catch(console.error);
        }
        
        const route = finishedHike.route || [];
        if (route.length > 0) {
          saveTimeSeriesChunks(finishedHike.id, 'hike', 'gps', route).catch(console.error);
        }

        const strippedHike: HikeData = {
          ...finishedHike,
          heartRateReadings: [],
          route: [],
          updatedAt: Date.now(),
        };

        useSyncStore.getState().enqueue('hikes', 'upsert', strippedHike.id, strippedHike as any);

        set({
          hikeHistory: [strippedHike, ...hikeHistory],
          activeHike: null,
          lastFinishedHikeId: finishedHike.id,
          _locationSub: null,
          _barometerSub: null,
          _lastElevationRef: null,
          _initialBaroPressure: null,
          _initialBaroAltitude: null,
        });

        stopHikingForegroundService().catch(console.error);

        return finishedHike.id;
      },

      // ─── Discard Hike ───────────────────────────────────────

      discardHike: () => {
        const { _locationSub, _barometerSub } = get();
        _locationSub?.remove();
        _barometerSub?.remove();

        set({
          activeHike: null,
          _locationSub: null,
          _barometerSub: null,
          _lastElevationRef: null,
          _initialBaroPressure: null,
          _initialBaroAltitude: null,
        });

        stopHikingForegroundService().catch(console.error);
      },

      // ─── Misc ───────────────────────────────────────────────

      updateHikeNotes: (notes) => {
        const { activeHike } = get();
        if (!activeHike) return;
        set({ activeHike: { ...activeHike, notes } });
      },

      updateHistoricalHikeNotes: (id, notes) => {
        const { hikeHistory } = get();
        const updatedHistory = hikeHistory.map((hike) => {
          if (hike.id === id) {
            const updated = { ...hike, notes, updatedAt: Date.now() };
            const strippedHike: HikeData = {
              ...updated,
              heartRateReadings: [],
              route: [],
            };
            useSyncStore.getState().enqueue('hikes', 'upsert', strippedHike.id, strippedHike as any);
            return updated;
          }
          return hike;
        });
        set({ hikeHistory: updatedHistory });
      },

      clearLastFinishedHike: () => {
        set({ lastFinishedHikeId: null });
      },

      setHydrated: () => {
        set({ hydrated: true });
      },
    }),
    {
      name: 'hiking-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // Only persist these fields — subscriptions and refs are transient
        activeHike: state.activeHike,
        hikeHistory: state.hikeHistory,
        lastFinishedHikeId: state.lastFinishedHikeId,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);

registerPullHandler('hikes', (row) => {
  const { hikeHistory } = useHikingStore.getState();
  const existingIndex = hikeHistory.findIndex((h) => h.id === row.id);
  const incoming = row as unknown as HikeData;
  
  if (existingIndex >= 0) {
    const existing = hikeHistory[existingIndex];
    const currentUpdatedAt = existing.updatedAt || 0;
    const newUpdatedAt = incoming.updatedAt || 0;
    if (newUpdatedAt > currentUpdatedAt) {
      const newHistory = [...hikeHistory];
      newHistory[existingIndex] = { ...existing, ...incoming };
      useHikingStore.setState({ hikeHistory: newHistory });
    }
  } else {
    useHikingStore.setState({ hikeHistory: [incoming, ...hikeHistory] });
  }
});
