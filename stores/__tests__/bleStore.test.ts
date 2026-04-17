import { useBLEStore } from '../bleStore';
import { BleManager } from '@sfourdrinier/react-native-ble-plx';

// Mock initial state
const initialState = useBLEStore.getState();

describe('BLEStore', () => {
  beforeEach(() => {
    useBLEStore.setState(initialState);
    jest.clearAllMocks();
  });

  it('should initialize BleManager', () => {
    useBLEStore.getState().initialize();
    const state = useBLEStore.getState();
    
    expect(state.manager).not.toBeNull();
    expect(BleManager).toHaveBeenCalled();
  });

  it('should start scanning', async () => {
    useBLEStore.getState().initialize();
    await useBLEStore.getState().startScan();
    
    const state = useBLEStore.getState();
    expect(state.isScanning).toBe(true);
    expect(state.status).toBe('scanning');
    expect(state.manager?.startDeviceScan).toHaveBeenCalled();
  });

  it('should stop scanning', () => {
    useBLEStore.getState().initialize();
    useBLEStore.getState().stopScan();
    
    const state = useBLEStore.getState();
    expect(state.isScanning).toBe(false);
    expect(state.manager?.stopDeviceScan).toHaveBeenCalled();
  });

  it('should disconnect from device', async () => {
    const mockDevice = {
      id: 'test-id',
      cancelConnection: jest.fn().mockResolvedValue(true),
    } as any;

    useBLEStore.setState({ connectedDevice: mockDevice, status: 'connected' });
    
    await useBLEStore.getState().disconnect();
    
    const state = useBLEStore.getState();
    expect(state.connectedDevice).toBeNull();
    expect(state.status).toBe('disconnected');
    expect(mockDevice.cancelConnection).toHaveBeenCalled();
  });
});
