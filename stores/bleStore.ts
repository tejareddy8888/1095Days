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
}

export const useBLEStore = create<BLEState>((set, get) => ({
  manager: null,
  connectedDevice: null,
  isScanning: false,
  discoveredDevices: [],
  heartRate: 0,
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
      }, true);
    } catch (error) {
      console.warn('Failed to initialize BleManager.', error);
    }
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

    // Check state before scanning
    const state = await manager.state();
    if (state !== 'PoweredOn') {
      set({ error: `Bluetooth is not ready (State: ${state}). Please ensure Bluetooth is enabled.` });
      return;
    }

    set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });

    // Scanning with null filter for discovery debugging
    manager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        console.error('Scan Error:', error);
        set({ error: error.message, isScanning: false, status: 'disconnected' });
        return;
      }

      if (device) {
        const name = device.name || device.localName || 'Unknown Device';
        const isPolar = name.toLowerCase().includes('polar');
        const hasHR = device.serviceUUIDs?.includes(HR_SERVICE_UUID.toLowerCase()) || 
                      device.serviceUUIDs?.includes(HR_SERVICE_UUID.toUpperCase());

        if (isPolar || hasHR) {
          const { discoveredDevices } = get();
          if (!discoveredDevices.find((d) => d.id === device.id)) {
            set({ discoveredDevices: [...discoveredDevices, device] });
          }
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
            const decodedHR = decodeHeartRate(characteristic.value);
            set({ heartRate: decodedHR });
          }
        }
      );

      // Read Battery Level once (and maybe occasionally)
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
        set({ connectedDevice: null, status: 'disconnected', heartRate: 0 });
      });

    } catch (e: any) {
      set({ error: e.message, status: 'disconnected' });
    }
  },

  disconnect: async () => {
    const { connectedDevice } = get();
    if (connectedDevice) {
      await connectedDevice.cancelConnection();
      set({ connectedDevice: null, status: 'disconnected', heartRate: 0 });
    }
  },
}));

/**
 * Decodes the Heart Rate Measurement characteristic value.
 * Standard GATT format: 
 * - Byte 0: Flags
 * - Byte 1: Heart Rate Value (8-bit or 16-bit)
 */
function decodeHeartRate(base64Value: string): number {
  const buffer = Buffer.from(base64Value, 'base64');
  const flags = buffer.readUInt8(0);
  const is16Bit = flags & 0x01;
  
  if (is16Bit) {
    return buffer.readUInt16LE(1);
  } else {
    return buffer.readUInt8(1);
  }
}
