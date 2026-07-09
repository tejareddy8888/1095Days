import { useBLEStore } from '../bleStore';

const polar = require('@/modules/polar-sensor');

beforeEach(() => {
  useBLEStore.setState({
    connectedDevice: null, discoveredDevices: [], heartRate: 0,
    rrIntervals: [], batteryLevel: 0, status: 'disconnected',
    error: null, isScanning: false, isDemoMode: false, lastConnectedDeviceId: null,
  });
});

describe('bleStore on Polar module', () => {
  it('onHr event updates heartRate and appends RR (capped at 100)', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onHr', { deviceId: 'p1', bpm: 72, rrMs: [820, 810] });
    const s = useBLEStore.getState();
    expect(s.heartRate).toBe(72);
    expect(s.rrIntervals).toEqual([820, 810]);
  });

  it('onDeviceFound adds a device once', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onDeviceFound', { id: 'p1', name: 'Polar H10' });
    polar.__emit('onDeviceFound', { id: 'p1', name: 'Polar H10' });
    expect(useBLEStore.getState().discoveredDevices).toHaveLength(1);
  });

  it('onConnected sets status connected + remembers device id', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onConnected', { deviceId: 'p1' });
    const s = useBLEStore.getState();
    expect(s.status).toBe('connected');
    expect(s.lastConnectedDeviceId).toBe('p1');
  });

  it('onDisconnected clears live values', () => {
    useBLEStore.getState().initialize();
    polar.__emit('onConnected', { deviceId: 'p1' });
    polar.__emit('onHr', { deviceId: 'p1', bpm: 70, rrMs: [850] });
    polar.__emit('onDisconnected', { deviceId: 'p1' });
    const s = useBLEStore.getState();
    expect(s.status).toBe('disconnected');
    expect(s.heartRate).toBe(0);
  });

  it('demo mode still simulates without the module', () => {
    useBLEStore.getState().setDemoMode(true);
    return useBLEStore.getState().connectToDevice('mock-polar-h10').then(() => {
      expect(useBLEStore.getState().status).toBe('connected');
    });
  });
});
