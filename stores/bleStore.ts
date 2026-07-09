import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, PermissionsAndroid } from 'react-native';
import * as Polar from '@/modules/polar-sensor';
import type { PolarDevice } from '@/modules/polar-sensor';

interface BLEState {
  connectedDevice: PolarDevice | null;
  lastConnectedDeviceId: string | null;
  isScanning: boolean;
  discoveredDevices: PolarDevice[];
  heartRate: number;
  rrIntervals: number[];
  batteryLevel: number;
  status: 'disconnected' | 'scanning' | 'connecting' | 'connected';
  error: string | null;
  bluetoothState: string;
  isDemoMode: boolean;
  initialized: boolean;

  initialize: () => void;
  startScan: () => Promise<void>;
  stopScan: () => void;
  connectToDevice: (device: PolarDevice | string) => Promise<void>;
  disconnect: () => Promise<void>;
  forgetDevice: () => void;
  clearRRIntervals: () => void;
  setupMonitoring: (deviceId: string) => Promise<void>;
  autoConnect: () => Promise<void>;
  setDemoMode: (enabled: boolean) => void;
}

let simulationInterval: any = null;
function startHrSimulation(set: any) {
  if (simulationInterval) clearInterval(simulationInterval);
  let hr = 75;
  set({ heartRate: hr, batteryLevel: 95 });
  simulationInterval = setInterval(() => {
    const delta = (Math.random() - 0.45) * 4;
    hr = Math.round(hr + delta);
    if (hr < 60) hr = 60;
    if (hr > 165) hr = 165;
    const baseRR = Math.round(60000 / hr);
    const count = Math.floor(Math.random() * 2) + 1;
    const rrIntervals: number[] = [];
    for (let i = 0; i < count; i++) rrIntervals.push(baseRR + Math.round((Math.random() - 0.5) * 40));
    set((state: any) => ({ heartRate: hr, rrIntervals: [...state.rrIntervals, ...rrIntervals].slice(-100) }));
  }, 1000);
}
function stopHrSimulation(set: any) {
  if (simulationInterval) { clearInterval(simulationInterval); simulationInterval = null; }
  set({ heartRate: 0, rrIntervals: [], batteryLevel: 0 });
}

export const useBLEStore = create<BLEState>()(
  persist(
    (set, get) => ({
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
      initialized: false,

      setDemoMode: (enabled) => {
        set({ isDemoMode: enabled });
        if (!enabled) get().disconnect();
      },

      setupMonitoring: async (deviceId: string) => {
        await Polar.startHrStream(deviceId);
        try {
          const level = await Polar.getBatteryLevel(deviceId);
          if (level > 0) set({ batteryLevel: level });
        } catch (e) { console.warn('Battery fetch error:', e); /* battery arrives via onBattery too */ }
      },

      initialize: () => {
        if (get().initialized || Platform.OS === 'web') return;
        set({ initialized: true });

        Polar.addListener('onDeviceFound', (d) => {
          const { discoveredDevices } = get();
          if (!discoveredDevices.find((x) => x.id === d.id)) {
            set({ discoveredDevices: [...discoveredDevices, d] });
          }
        });
        Polar.addListener('onConnected', ({ deviceId }) => {
          set({
            connectedDevice: { id: deviceId, name: get().connectedDevice?.name ?? null },
            status: 'connected',
            lastConnectedDeviceId: deviceId,
          });
          get().setupMonitoring(deviceId);
        });
        Polar.addListener('onDisconnected', () => {
          set({ connectedDevice: null, status: 'disconnected', heartRate: 0, rrIntervals: [] });
        });
        Polar.addListener('onHr', ({ bpm, rrMs }) => {
          set((state) => ({
            heartRate: bpm,
            rrIntervals: rrMs.length > 0 ? [...state.rrIntervals, ...rrMs].slice(-100) : state.rrIntervals,
          }));
        });
        Polar.addListener('onBattery', ({ level }) => set({ batteryLevel: level }));

        // TODO: Implement native Bluetooth state listener
        set({ bluetoothState: 'PoweredOn' });
        get().autoConnect();
      },

      autoConnect: async () => {
        const { lastConnectedDeviceId, status, connectedDevice, isDemoMode } = get();
        if (isDemoMode || lastConnectedDeviceId === 'mock-polar-h10') {
          if (status === 'connected' || connectedDevice) return;
          set({ status: 'connecting' });
          await new Promise((r) => setTimeout(r, 500));
          set({ connectedDevice: { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' }, status: 'connected', lastConnectedDeviceId: 'mock-polar-h10' });
          startHrSimulation(set);
          return;
        }
        if (!lastConnectedDeviceId || status === 'connected' || connectedDevice) return;
        try {
          set({ status: 'connecting' });
          await Polar.connect(lastConnectedDeviceId);
          // onConnected listener finishes the transition.
        } catch (e: any) {
          set({ status: 'disconnected', error: e?.message ?? 'Auto-connect failed' });
        }
      },

      forgetDevice: () => set({ lastConnectedDeviceId: null }),
      clearRRIntervals: () => set({ rrIntervals: [] }),

      startScan: async () => {
        const { isScanning, isDemoMode } = get();
        if (isScanning) return;

        if (Platform.OS === 'android') {
          try {
            const granted = await PermissionsAndroid.requestMultiple([
              PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
              PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
              PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            ]);
            const allGranted = Object.values(granted).every(
              (val) => val === PermissionsAndroid.RESULTS.GRANTED
            );
            if (!allGranted) {
              set({ error: 'Bluetooth permissions denied' });
              return;
            }
          } catch (err) {
            console.warn('Permission request error:', err);
            return;
          }
        }

        if (isDemoMode) {
          set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });
          setTimeout(() => {
            if (get().isScanning) set({ discoveredDevices: [{ id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' }] });
          }, 800);
          return;
        }
        set({ isScanning: true, discoveredDevices: [], status: 'scanning', error: null });
        Polar.startScan();
        setTimeout(() => get().stopScan(), 15000);
      },

      stopScan: () => {
        if (!get().isDemoMode) Polar.stopScan();
        set({ isScanning: false, status: get().connectedDevice ? 'connected' : 'disconnected' });
      },

      connectToDevice: async (deviceOrId) => {
        const id = typeof deviceOrId === 'string' ? deviceOrId : deviceOrId.id;
        const name = typeof deviceOrId === 'string' ? null : deviceOrId.name;
        const { isDemoMode } = get();
        if (isDemoMode || id === 'mock-polar-h10') {
          get().stopScan();
          set({ status: 'connecting', error: null });
          await new Promise((r) => setTimeout(r, 600));
          set({ connectedDevice: { id: 'mock-polar-h10', name: 'Polar H10 (Simulated)' }, status: 'connected', lastConnectedDeviceId: 'mock-polar-h10' });
          startHrSimulation(set);
          return;
        }
        try {
          get().stopScan();
          set({ status: 'connecting', error: null, connectedDevice: { id, name } });
          await Polar.connect(id);
          // onConnected listener sets status connected + lastConnectedDeviceId.
        } catch (e: any) {
          set({ error: e?.message ?? 'Connect failed', status: 'disconnected', connectedDevice: null });
        }
      },

      disconnect: async () => {
        const { connectedDevice, isDemoMode } = get();
        if (isDemoMode || connectedDevice?.id === 'mock-polar-h10') {
          stopHrSimulation(set);
          set({ connectedDevice: null, status: 'disconnected' });
          return;
        }
        if (connectedDevice) {
          try { await Polar.stopStreams(connectedDevice.id); await Polar.disconnect(connectedDevice.id); } catch (e) { console.warn('Disconnect error:', e); }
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
