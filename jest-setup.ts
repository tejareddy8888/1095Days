// @ts-ignore
global.__DEV__ = true;

import '@testing-library/jest-native/extend-expect';

// Mock react-native
jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: jest.fn((objs) => objs.ios),
  },
  PermissionsAndroid: {
    request: jest.fn().mockResolvedValue('granted'),
    PERMISSIONS: {
      ACCESS_FINE_LOCATION: 'ACCESS_FINE_LOCATION',
    },
    RESULTS: {
      GRANTED: 'granted',
    },
  },
  NativeModules: {},
  StyleSheet: {
    create: (s: any) => s,
    hairlineWidth: 1,
    absoluteFillObject: {},
    flatten: (s: any) => s,
  },
  Dimensions: {
    get: jest.fn().mockReturnValue({ width: 375, height: 812 }),
  },
  View: 'View',
  Text: 'Text',
  TextInput: 'TextInput',
  TouchableOpacity: 'TouchableOpacity',
  TouchableWithoutFeedback: 'TouchableWithoutFeedback',
  Modal: 'Modal',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  ScrollView: 'ScrollView',
  FlatList: (props: any) => {
    const React = require('react');
    return React.createElement(
      'FlatList',
      props,
      props.data?.map((item: any, index: number) => 
        React.createElement('View', { key: index }, props.renderItem({ item, index }))
      )
    );
  },
  Pressable: 'Pressable',
  ActivityIndicator: 'ActivityIndicator',
  Switch: 'Switch',
  Animated: 'Animated',
  Image: 'Image',
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock Expo Haptics
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn().mockResolvedValue(true),
  impactAsync: jest.fn().mockResolvedValue(true),
  NotificationFeedbackType: {
    Success: 'success',
  },
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
  },
}));

// Mock Notifee
jest.mock('@notifee/react-native', () => {
  const notifee = {
    createChannel: jest.fn().mockResolvedValue(true),
    displayNotification: jest.fn().mockResolvedValue(true),
    requestPermission: jest.fn().mockResolvedValue({ status: 'granted' }),
    stopForegroundService: jest.fn().mockResolvedValue(true),
    cancelNotification: jest.fn().mockResolvedValue(true),
    createTriggerNotification: jest.fn().mockResolvedValue(true),
    setNotificationCategories: jest.fn().mockResolvedValue(true),
    onBackgroundEvent: jest.fn(),
  };
  return {
    __esModule: true,
    default: notifee,
    TriggerType: { TIMESTAMP: 0, INTERVAL: 1 },
    AndroidImportance: { DEFAULT: 3, LOW: 2, HIGH: 4 },
    AndroidColor: { RED: 'red', GREY: 'grey' },
    EventType: { ACTION_PRESS: 1 },
  };
});

// Mock BLE PLX
jest.mock('@sfourdrinier/react-native-ble-plx', () => ({
  BleManager: jest.fn().mockImplementation(() => ({
    state: jest.fn().mockResolvedValue('PoweredOn'),
    onStateChange: jest.fn(),
    startDeviceScan: jest.fn(),
    stopDeviceScan: jest.fn(),
    connectToDevice: jest.fn(),
    onDeviceDisconnected: jest.fn(),
    cancelConnection: jest.fn().mockResolvedValue(true),
    setLogLevel: jest.fn(),
  })),
  State: { PoweredOn: 'PoweredOn' },
  LogLevel: { Verbose: 'Verbose' },
}));

// Mock Expo Notifications
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('test-id'),
  cancelScheduledNotificationAsync: jest.fn(),
}));

// Mock Expo Router
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn().mockReturnValue({}),
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
  useSegments: jest.fn().mockReturnValue([]),
  useRootNavigationState: jest.fn().mockReturnValue({ key: 'test' }),
}));

// Mock Expo Constants
jest.mock('expo-constants', () => ({
  expoConfig: {
    extra: {},
  },
}));

// Mock NetInfo
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn().mockResolvedValue({ isConnected: true }),
}));

// Mock Reanimated
(global as any).ReanimatedDataMock = { now: () => Date.now() };

// Mock react-native-health
jest.mock('react-native-health', () => ({
  initHealthKit: jest.fn(),
  getHeartRateSamples: jest.fn(),
  getDailyStepCountSamples: jest.fn(),
  Constants: {
    Permissions: {
      HeartRate: 'HeartRate',
      Steps: 'Steps',
    }
  }
}));

// Mock @expo/vector-icons
jest.mock('@expo/vector-icons', () => {
  const { View } = require('react-native');
  return {
    Ionicons: View,
    MaterialCommunityIcons: View,
    FontAwesome5: View,
    Feather: View,
  };
});

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn().mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Mock the local Polar sensor native module — Node env has no native side.
const polarListeners: Record<string, Array<(...a: any[]) => void>> = {};
jest.mock('@/modules/polar-sensor', () => ({
  startScan: jest.fn(),
  stopScan: jest.fn(),
  connect: jest.fn().mockResolvedValue(undefined),
  disconnect: jest.fn().mockResolvedValue(undefined),
  startHrStream: jest.fn().mockResolvedValue(undefined),
  startAccStream: jest.fn().mockResolvedValue(undefined),
  stopStreams: jest.fn().mockResolvedValue(undefined),
  getBatteryLevel: jest.fn().mockResolvedValue(88),
  addListener: (event: string, cb: (...a: any[]) => void) => {
    (polarListeners[event] ||= []).push(cb);
    return { remove: () => {
      polarListeners[event] = (polarListeners[event] || []).filter((f) => f !== cb);
    } };
  },
  // test helper — emit a fake native event
  __emit: (event: string, payload: any) => {
    (polarListeners[event] || []).forEach((cb) => cb(payload));
  },
}));

// Mock expo-calendar
jest.mock('expo-calendar', () => ({
  requestCalendarPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getCalendarsAsync: jest.fn().mockResolvedValue([]),
  createCalendarAsync: jest.fn().mockResolvedValue('test-cal-id'),
  getEventsAsync: jest.fn().mockResolvedValue([]),
  createEventAsync: jest.fn().mockResolvedValue('test-event-id'),
  updateEventAsync: jest.fn().mockResolvedValue('test-event-id'),
  deleteEventAsync: jest.fn().mockResolvedValue(undefined),
  getDefaultCalendarAsync: jest.fn().mockResolvedValue({ source: { id: 'default', name: 'Default', isLocalAccount: true } }),
  EntityTypes: { EVENT: 'event' },
  CalendarAccessLevel: { OWNER: 'owner' },
}));
