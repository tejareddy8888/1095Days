import { create } from 'zustand';
import { Platform, PermissionsAndroid } from 'react-native';
import type { Device, BleError, Characteristic } from '@sfourdrinier/react-native-ble-plx';

let BleManager: any = null;
let State: any = null;
if (Platform.OS !== 'web') {
  try {
    const bleplx = require('@sfourdrinier/react-native-ble-plx');
    BleManager = bleplx.BleManager;
    State = bleplx.State;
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

  initialize: () => {
    if (get().manager) return;
    if (!BleManager) {
      console.warn('BleManager is not available in this environment');
      return;
    }
    
    try {
      const manager = new BleManager();
      set({ manager });

      // Monitor Bluetooth State
      const subscription = manager.onStateChange((state: any) => {
        if (State && state === State.PoweredOn) {
          subscription.remove();
        }
      }, true);
    } catch (error) {
      console.warn('Failed to initialize BleManager. You might be running in Expo Go or Web without custom native modules.', error);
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

    set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });

    manager.startDeviceScan([HR_SERVICE_UUID], null, (error, device) => {
      if (error) {
        set({ error: error.message, isScanning: false, status: 'disconnected' });
        return;
      }

      if (device && (device.name?.includes('Polar') || device.localName?.includes('Polar'))) {
        const { discoveredDevices } = get();
        if (!discoveredDevices.find((d) => d.id === device.id)) {
          set({ discoveredDevices: [...discoveredDevices, device] });
        }
      }
    });

    // Auto-stop scan after 10 seconds
    setTimeout(() => {
      get().stopScan();
    }, 10000);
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
