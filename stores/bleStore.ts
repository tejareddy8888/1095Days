import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, PermissionsAndroid } from 'react-native';
import type { BleManager, Device, BleError, Characteristic } from '@sfourdrinier/react-native-ble-plx';

let BleManagerVar: any = null;
let State: any = null;
let LogLevel: any = null;

if (Platform.OS !== 'web') {
  try {
    const bleplx = require('@sfourdrinier/react-native-ble-plx');
    BleManagerVar = bleplx.BleManager;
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
  lastConnectedDeviceId: string | null;
  isScanning: boolean;
  discoveredDevices: Device[];
  heartRate: number;
  rrIntervals: number[];
  batteryLevel: number;
  status: 'disconnected' | 'scanning' | 'connecting' | 'connected';
  error: string | null;
  bluetoothState: string;
  isDemoMode: boolean;

  // Actions
  initialize: () => void;
  startScan: () => Promise<void>;
  stopScan: () => void;
  connectToDevice: (device: Device | string) => Promise<void>;
  disconnect: () => Promise<void>;
  forgetDevice: () => void;
  clearRRIntervals: () => void;
  setupMonitoring: (device: Device) => Promise<void>;
  autoConnect: () => Promise<void>;
  setDemoMode: (enabled: boolean) => void;
}

let simulationInterval: any = null;

function startHrSimulation(set: any, get: any) {
  if (simulationInterval) clearInterval(simulationInterval);
  
  let hr = 75;
  set({ heartRate: hr, batteryLevel: 95 });

  simulationInterval = setInterval(() => {
    // Fluctuate HR slightly
    const delta = (Math.random() - 0.45) * 4; // slight bias to increase HR
    hr = Math.round(hr + delta);
    if (hr < 60) hr = 60;
    if (hr > 165) hr = 165;

    // Simulate RR intervals (approx 60000/HR ms)
    const baseRR = Math.round(60000 / hr);
    const count = Math.floor(Math.random() * 2) + 1; // 1 or 2 RR intervals per second
    const rrIntervals: number[] = [];
    for (let i = 0; i < count; i++) {
      const noise = Math.round((Math.random() - 0.5) * 40);
      rrIntervals.push(baseRR + noise);
    }

    set((state: any) => ({
      heartRate: hr,
      rrIntervals: [...state.rrIntervals, ...rrIntervals].slice(-100),
    }));
  }, 1000);
}

function stopHrSimulation(set: any) {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }
  set({ heartRate: 0, rrIntervals: [], batteryLevel: 0 });
}

export const useBLEStore = create<BLEState>()(
  persist(
    (set, get) => ({
      manager: null,
      connectedDevice: null,
      lastConnectedDeviceId: null,
      isScanning: false,
      discoveredDevices: [],
      heartRate: 0,
      rrIntervals: [],
      batteryLevel: 0,
      status: 'disconnected',
      error: null,
      bluetoothState: 'Unknown',
      isDemoMode: false,

      setDemoMode: (enabled) => {
        set({ isDemoMode: enabled });
        if (!enabled) {
          get().disconnect();
        }
      },

      setupMonitoring: async (device: Device) => {
        const { manager } = get();
        if (!manager) return;

        try {
          await device.discoverAllServicesAndCharacteristics();
          
          // Subscribe to Heart Rate
          device.monitorCharacteristicForService(
            HR_SERVICE_UUID,
            HR_CHARACTERISTIC_UUID,
            (error, characteristic) => {
              if (error) {
                console.log('HR Monitor Error:', error);
                // If we get an error, it might be a disconnection
                if (error.errorCode === 201) { // Device disconnected
                   set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
                }
                return;
              }
              if (characteristic?.value) {
                const decoded = decodeHeartRate(characteristic.value);
                set((state) => ({ 
                  heartRate: decoded.hr,
                  rrIntervals: decoded.rrIntervals.length > 0 
                    ? [...state.rrIntervals, ...decoded.rrIntervals].slice(-100) 
                    : state.rrIntervals
                }));
              }
            }
          );

          // Read Battery Level once
          try {
            const battChar = await device.readCharacteristicForService(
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
            console.log('Device disconnected naturally');
            set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
          });
        } catch (error) {
          console.error('Failed to setup monitoring:', error);
        }
      },

      initialize: () => {
        if (get().manager) return;
        if (!BleManagerVar) {
          console.warn('BleManager is not available in this environment');
          return;
        }
        
        try {
          // Add State Restoration for iOS to survive being killed by the OS in the background.
          const manager = new BleManagerVar({
            restoreStateIdentifier: 'FitnessTrackerRestorationId',
            restoreStateFunction: (restoredState: any) => {
              if (restoredState == null) {
                console.log('BLE restoration: No state to restore');
              } else {
                console.log('BLE restoration: Restored state found', restoredState.connectedPeripherals.length, 'devices');
                const restoredDevice = restoredState.connectedPeripherals[0];
                if (restoredDevice) {
                  set({ connectedDevice: restoredDevice, status: 'connected', lastConnectedDeviceId: restoredDevice.id });
                  // We need to re-monitor characteristics if we were restored
                  get().setupMonitoring(restoredDevice);
                }
              }
            },
          });
          if (LogLevel) {
            manager.setLogLevel(LogLevel.Verbose);
          }
          set({ manager });

          // Monitor Bluetooth State
          manager.onStateChange((state: any) => {
            console.log('Bluetooth state change:', state);
            set({ bluetoothState: state });
            if (state === 'PoweredOn') {
               // Auto-connect if we have a saved device
               get().autoConnect();
            }
          }, true);
        } catch (error) {
          console.warn('Failed to initialize BleManager.', error);
        }
      },

      autoConnect: async () => {
        const { manager, lastConnectedDeviceId, status, connectedDevice, isDemoMode } = get();
        if (isDemoMode || lastConnectedDeviceId === 'mock-polar-h10') {
          if (status === 'connected' || connectedDevice) return;
          console.log('Attempting simulated auto-connect');
          set({ status: 'connecting' });
          await new Promise((resolve) => setTimeout(resolve, 500));
          const mockDevice = { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' } as any;
          set({ connectedDevice: mockDevice, status: 'connected', lastConnectedDeviceId: 'mock-polar-h10' });
          startHrSimulation(set, get);
          return;
        }

        if (!manager || !lastConnectedDeviceId || status === 'connected' || connectedDevice) return;

        console.log('Attempting auto-connect to:', lastConnectedDeviceId);
        
        try {
          // Check if already connected by OS
          const connectedDevices = await manager.connectedDevices([HR_SERVICE_UUID]);
          const alreadyConnected = connectedDevices.find(d => d.id === lastConnectedDeviceId);
          
          if (alreadyConnected) {
            console.log('Device already connected by OS, setting up monitoring');
            set({ connectedDevice: alreadyConnected, status: 'connected' });
            await get().setupMonitoring(alreadyConnected);
            return;
          }

          // Try to connect directly if device is known to OS
          set({ status: 'connecting' });
          const device = await manager.connectToDevice(lastConnectedDeviceId);
          set({ connectedDevice: device, status: 'connected' });
          await get().setupMonitoring(device);
        } catch (error) {
          console.log('Auto-connect failed (device probably not in range):', error);
          set({ status: 'disconnected' });
        }
      },

      forgetDevice: () => {
        set({ lastConnectedDeviceId: null });
      },

      clearRRIntervals: () => {
        set({ rrIntervals: [] });
      },

      startScan: async () => {
        const { manager, isScanning, isDemoMode } = get();
        if (isDemoMode) {
          if (isScanning) return;
          set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });
          setTimeout(() => {
            if (get().isScanning) {
              set({
                discoveredDevices: [
                  { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' } as any
                ],
              });
            }
          }, 800);
          return;
        }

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
        const { manager, isDemoMode } = get();
        if (!isDemoMode) {
          manager?.stopDeviceScan();
        }
        set({ isScanning: false, status: get().connectedDevice ? 'connected' : 'disconnected' });
      },

      connectToDevice: async (deviceOrId: Device | string) => {
        const { manager, isDemoMode } = get();
        const id = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId.id;

        if (isDemoMode || id === 'mock-polar-h10') {
          get().stopScan();
          set({ status: 'connecting', error: null });
          await new Promise((resolve) => setTimeout(resolve, 600));
          const mockDevice = { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' } as any;
          set({ connectedDevice: mockDevice, status: 'connected', lastConnectedDeviceId: 'mock-polar-h10' });
          startHrSimulation(set, get);
          return;
        }

        if (!manager) return;

        try {
          get().stopScan();
          set({ status: 'connecting', error: null });

          const connectedDevice = await manager.connectToDevice(id);
          set({ connectedDevice, status: 'connected', lastConnectedDeviceId: id });

          // Setup monitoring (discover services and monitor heart rate)
          await get().setupMonitoring(connectedDevice);

        } catch (e: any) {
          set({ error: e.message, status: 'disconnected' });
        }
      },

      disconnect: async () => {
        const { connectedDevice, isDemoMode } = get();
        if (isDemoMode || (connectedDevice && connectedDevice.id === 'mock-polar-h10')) {
          stopHrSimulation(set);
          set({ connectedDevice: null, status: 'disconnected' });
          return;
        }
        if (connectedDevice) {
          await connectedDevice.cancelConnection();
          set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
        }
      },
    }),
    {
      name: 'ble-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ lastConnectedDeviceId: state.lastConnectedDeviceId }),
    }
  )
);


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

  const rrIntervals: number[] = [];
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
