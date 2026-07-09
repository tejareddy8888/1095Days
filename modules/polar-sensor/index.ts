import { requireNativeModule, EventEmitter } from 'expo-modules-core';
import type {
  PolarDevice, HrSample, AccBatch, PolarSensorEvents,
} from './src/PolarSensor.types';

const Native = requireNativeModule('PolarSensor');
const emitter = new EventEmitter<PolarSensorEvents>(Native as any);

export function startScan(): void { Native.startScan(); }
export function stopScan(): void { Native.stopScan(); }
export function connect(deviceId: string): Promise<void> { return Native.connect(deviceId); }
export function disconnect(deviceId: string): Promise<void> { return Native.disconnect(deviceId); }
export function startHrStream(deviceId: string): Promise<void> { return Native.startHrStream(deviceId); }
export function startAccStream(deviceId: string, sampleRate = 52, range = 8): Promise<void> {
  return Native.startAccStream(deviceId, sampleRate, range);
}
export function stopStreams(deviceId: string): Promise<void> { return Native.stopStreams(deviceId); }
export function getBatteryLevel(deviceId: string): Promise<number> { return Native.getBatteryLevel(deviceId); }

export function addListener<K extends keyof PolarSensorEvents>(
  event: K, listener: PolarSensorEvents[K],
) {
  return emitter.addListener(event as any, listener as (...args: any[]) => void);
}

export type { PolarDevice, HrSample, AccBatch, PolarSensorEvents };
