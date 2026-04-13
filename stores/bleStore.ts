import { create } from 'zustand';
import { Platform, PermissionsAndroid } from 'react-native';
import type { Device, BleError, Characteristic } from '@sfourdrinier/react-native-ble-plx';

let BleManager: any = null;
let State: any = null;
let LogLevel: any = null;

if (Platform.OS !== 'web') {
  try {
    const bleplx = require('@sfourdrinier/react-native-ble-plx');
    BleManager = bleplx.BleManager;
    State = bleplx.State;
    LogLevel = bleplx.LogLevel;
  } catch (e) {
    console.warn('react-native-ble-plx is not available');
  }
}
import { Buffer } from 'buffer';

// Standard BLE UUIDs
const HR_SERVICE_UUID = '180d';
const HR_CHARACTERISTIC_UUID = '2a37';
const BATTERY_SERVICE_UUID = '180f';
const BATTERY_CHARACTERISTIC_UUID = '2a19';

interface BLEState {
  manager: BleManager | null;
  connectedDevice: Device | null;
  isScanning: boolean;
  discoveredDevices: Device[];
  heartRate: number;
  rrIntervals: number[];
  batteryLevel: number;
  status: 'disconnected' | 'scanning' | 'connecting' | 'connected';
  error: string | null;
  bluetoothState: string;

  // Actions
  initialize: () => void;
  startScan: () => Promise<void>;
  stopScan: () => void;
  connectToDevice: (device: Device) => Promise<void>;
  disconnect: () => Promise<void>;
  clearRRIntervals: () => void;
}

export const useBLEStore = create<BLEState>((set, get) => ({
  manager: null,
  connectedDevice: null,
  isScanning: false,
  discoveredDevices: [],
  heartRate: 0,
  rrIntervals: [],
  batteryLevel: 0,
  status: 'disconnected',
  error: null,
  bluetoothState: 'Unknown',

  initialize: () => {
    if (get().manager) return;
    if (!BleManager) {
      console.warn('BleManager is not available in this environment');
      return;
    }
    
    try {
      const manager = new BleManager();
      if (LogLevel) {
        manager.setLogLevel(LogLevel.Verbose);
      }
      set({ manager });

      // Monitor Bluetooth State
      manager.onStateChange((state: any) => {
        console.log('Bluetooth state change:', state);
        set({ bluetoothState: state });
        if (state === 'PoweredOn' && get().status === 'disconnected') {
           // We could auto-scan here, but we let startScan handle it.
        }
      }, true);
    } catch (error) {
      console.warn('Failed to initialize BleManager.', error);
    }
  },

  clearRRIntervals: () => {
    set({ rrIntervals: [] });
  },

  startScan: async () => {
    const { manager, isScanning } = get();
    if (!manager || isScanning) return;

    // Permissions check for Android
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        set({ error: 'Location permission denied' });
        return;
      }
    }

    // Wait for PoweredOn state before scanning
    let state = await manager.state();
    if (state !== 'PoweredOn') {
      console.log(`Bluetooth not ready (State: ${state}). Waiting for PoweredOn...`);
      // wait a bit for it to turn on (common on iOS right after init)
      await new Promise<void>((resolve) => {
        const sub = manager.onStateChange((newState: any) => {
          if (newState === 'PoweredOn') {
            sub.remove();
            resolve();
          }
        }, true);
        // Timeout after 3 seconds
        setTimeout(() => {
          sub.remove();
          resolve();
        }, 3000);
      });
      state = await manager.state();
      if (state !== 'PoweredOn') {
        set({ error: `Bluetooth is not ready (State: ${state}). Please ensure Bluetooth is enabled.` });
        return;
      }
    }

    set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });

    // Scanning with 180d filter to capture all HR monitors securely
    manager.startDeviceScan([HR_SERVICE_UUID], null, (error, device) => {
      if (error) {
        console.error('Scan Error:', error);
        set({ error: error.message, isScanning: false, status: 'disconnected' });
        return;
      }

      if (device) {
        const { discoveredDevices } = get();
        if (!discoveredDevices.find((d) => d.id === device.id)) {
          set({ discoveredDevices: [...discoveredDevices, device] });
        }
      }
    });

    // Auto-stop scan after 15 seconds
    setTimeout(() => {
      get().stopScan();
    }, 15000);
  },

  stopScan: () => {
    const { manager } = get();
    manager?.stopDeviceScan();
    set({ isScanning: false, status: get().connectedDevice ? 'connected' : 'disconnected' });
  },

  connectToDevice: async (device: Device) => {
    const { manager } = get();
    if (!manager) return;

    try {
      get().stopScan();
      set({ status: 'connecting', error: null });

      const connectedDevice = await manager.connectToDevice(device.id);
      await connectedDevice.discoverAllServicesAndCharacteristics();

      set({ connectedDevice, status: 'connected' });

      // Subscribe to Heart Rate
      connectedDevice.monitorCharacteristicForService(
        HR_SERVICE_UUID,
        HR_CHARACTERISTIC_UUID,
        (error, characteristic) => {
          if (error) {
            console.log('HR Monitor Error:', error);
            return;
          }
          if (characteristic?.value) {
            const decoded = decodeHeartRate(characteristic.value);
            set((state) => ({ 
              heartRate: decoded.hr,
              rrIntervals: decoded.rrIntervals.length > 0 
                ? [...state.rrIntervals, ...decoded.rrIntervals].slice(-100) // keep last 100 RR intervals for HRV calculation
                : state.rrIntervals
            }));
          }
        }
      );

      // Read Battery Level once
      try {
        const battChar = await connectedDevice.readCharacteristicForService(
          BATTERY_SERVICE_UUID,
          BATTERY_CHARACTERISTIC_UUID
        );
        if (battChar?.value) {
          const battery = Buffer.from(battChar.value, 'base64').readUInt8(0);
          set({ batteryLevel: battery });
        }
      } catch (e) {
        console.log('Battery Read Error:', e);
      }

      // Monitor disconnection
      manager.onDeviceDisconnected(device.id, () => {
        set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
      });

    } catch (e: any) {
      set({ error: e.message, status: 'disconnected' });
    }
  },

  disconnect: async () => {
    const { connectedDevice } = get();
    if (connectedDevice) {
      await connectedDevice.cancelConnection();
      set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
    }
  },
}));

/**
 * Decodes the Heart Rate Measurement characteristic value.
 * Standard GATT format: 
 * - Byte 0: Flags (Bit 0: 16-bit HR, Bit 3: Energy expended, Bit 4: RR-Interval)
 */
function decodeHeartRate(base64Value: string): { hr: number, rrIntervals: number[] } {
  const buffer = Buffer.from(base64Value, 'base64');
  const flags = buffer.readUInt8(0);
  const is16Bit = flags & 0x01;
  const hasRR = (flags & 0x10) !== 0;
  
  let hr = 0;
  let offset = 1;

  if (is16Bit) {
    hr = buffer.readUInt16LE(offset);
    offset += 2;
  } else {
    hr = buffer.readUInt8(offset);
    offset += 1;
  }

  // Energy expended flag (0x08)
  if ((flags & 0x08) !== 0) {
    offset += 2;
  }

  const rrIntervals = [];
  if (hasRR) {
    while (offset + 1 < buffer.length) {
      const rr = buffer.readUInt16LE(offset);
      // RR interval is in units of 1/1024 seconds. 
      // To get milliseconds: rr * (1000 / 1024) = rr / 1.024
      rrIntervals.push(Math.round(rr / 1.024));
      offset += 2;
    }
  }

  return { hr, rrIntervals };
}
