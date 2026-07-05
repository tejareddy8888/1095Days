import { useHikingStore } from '../hikingStore';
import { useSettingsStore } from '../settingsStore';
import { GpsCoordinate } from '../../types';

// Mock notifications utility
jest.mock('@/utils/notifications', () => ({
  startHikingForegroundService: jest.fn().mockResolvedValue(true),
  updateHikingNotification: jest.fn().mockResolvedValue(true),
  stopHikingForegroundService: jest.fn().mockResolvedValue(true),
}));

// Mock HealthKit utility
jest.mock('@/utils/healthKit', () => ({
  saveHikeToHealthKit: jest.fn().mockResolvedValue(true),
}));

// Mock expo-location
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestBackgroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getCurrentPositionAsync: jest.fn().mockResolvedValue({
    coords: {
      latitude: 51.5074,
      longitude: -0.1278,
      altitude: 100,
      accuracy: 5,
      speed: 1,
    },
  }),
  watchPositionAsync: jest.fn().mockResolvedValue({
    remove: jest.fn(),
  }),
  Accuracy: {
    BestForNavigation: 6,
    Balanced: 3,
    High: 4,
    Low: 2,
    Lowest: 1,
  },
}));

// Mock expo-sensors
jest.mock('expo-sensors', () => ({
  Barometer: {
    isAvailableAsync: jest.fn().mockResolvedValue(false),
  },
}));

const initialState = useHikingStore.getState();

describe('HikingStore', () => {
  beforeEach(() => {
    useHikingStore.setState(initialState);
    jest.clearAllMocks();
  });

  it('should start a new hike', async () => {
    const started = await useHikingStore.getState().startHike('Morning Hike');
    expect(started).toBe(true);

    const state = useHikingStore.getState();
    expect(state.activeHike).not.toBeNull();
    expect(state.activeHike?.name).toBe('Morning Hike');
    expect(state.activeHike?.route).toHaveLength(0);
    expect(state.activeHike?.currentAltitude).toBe(100);
  });

  it('should add GPS coordinates to route and update distance', async () => {
    // Start hike to initialize
    await useHikingStore.getState().startHike('Hike');
    
    // Add first point
    const pt1: GpsCoordinate = {
      latitude: 51.5074,
      longitude: -0.1278,
      altitude: 100,
      timestamp: Date.now(),
      speed: 1.2,
      accuracy: 5,
    };
    useHikingStore.getState().addGpsPoint(pt1);

    // Add second point (~11 meters away)
    const pt2: GpsCoordinate = {
      latitude: 51.5075,
      longitude: -0.1278,
      altitude: 105, // barometer is mocked as disabled, so GPS alt is used fallback
      timestamp: Date.now() + 5000,
      speed: 1.5,
      accuracy: 5,
    };
    useHikingStore.getState().addGpsPoint(pt2);

    const state = useHikingStore.getState();
    expect(state.activeHike?.route).toHaveLength(2);
    expect(state.activeHike?.totalDistance).toBeGreaterThan(0);
    expect(state.activeHike?.currentAltitude).toBe(105);
  });

  it('should pause and resume a hike', async () => {
    await useHikingStore.getState().startHike('Hike');
    
    useHikingStore.getState().pauseHike();
    let state = useHikingStore.getState();
    expect(state.activeHike?.isPaused).toBe(true);
    expect(state.activeHike?.pausedAt).toBeDefined();

    // Fast forward time slightly and resume
    await useHikingStore.getState().resumeHike();
    state = useHikingStore.getState();
    expect(state.activeHike?.isPaused).toBe(false);
    expect(state.activeHike?.pausedAt).toBeUndefined();
    expect(state.activeHike?.totalPausedDuration).toBeGreaterThanOrEqual(0);
  });

  it('should add heart rate readings and calculate calories', async () => {
    // Set user profile
    useSettingsStore.setState({
      userProfile: {
        weight: 70,
        age: 30,
        gender: 'male',
        weightUnit: 'kg',
        distanceUnit: 'km',
        restTimerDefault: 60,
        barWeight: 20,
      },
    });

    await useHikingStore.getState().startHike('Hike');

    // Add two readings to trigger Keytel calorie calculations
    useHikingStore.getState().addHeartRateReading({
      timestamp: Date.now(),
      hr: 130,
    });
    
    useHikingStore.getState().addHeartRateReading({
      timestamp: Date.now() + 60000, // 1 minute later
      hr: 140,
    });

    const state = useHikingStore.getState();
    expect(state.activeHike?.heartRateReadings).toHaveLength(2);
    expect(state.activeHike?.calories).toBeGreaterThan(0);
    expect(state.activeHike?.trimp).toBeGreaterThan(0);
  });

  it('should finish a hike and move it to history', async () => {
    await useHikingStore.getState().startHike('Hike');

    const pt: GpsCoordinate = {
      latitude: 51.5074,
      longitude: -0.1278,
      altitude: 100,
      timestamp: Date.now(),
      speed: 1,
      accuracy: 5,
    };
    useHikingStore.getState().addGpsPoint(pt);

    useHikingStore.getState().addHeartRateReading({
      timestamp: Date.now(),
      hr: 130,
    });

    const hikeId = useHikingStore.getState().finishHike();
    expect(hikeId).toBeDefined();

    const state = useHikingStore.getState();
    expect(state.activeHike).toBeNull();
    expect(state.hikeHistory).toHaveLength(1);
    expect(state.hikeHistory[0].id).toBe(hikeId);
    expect(state.hikeHistory[0].averageHeartRate).toBe(130);
  });

  it('should discard a hike', async () => {
    await useHikingStore.getState().startHike('Hike');
    useHikingStore.getState().discardHike();

    const state = useHikingStore.getState();
    expect(state.activeHike).toBeNull();
    expect(state.hikeHistory).toHaveLength(0);
  });
});
