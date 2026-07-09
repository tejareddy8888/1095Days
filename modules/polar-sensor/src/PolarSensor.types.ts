export type PolarDevice = { id: string; name: string | null };
export type HrSample = { deviceId: string; bpm: number; rrMs: number[] };
export type AccSample = { x: number; y: number; z: number; timeStamp: number };
export type AccBatch = { deviceId: string; samples: AccSample[] };

export type PolarSensorEvents = {
  onDeviceFound: (device: PolarDevice) => void;
  onConnected: (event: { deviceId: string }) => void;
  onDisconnected: (event: { deviceId: string }) => void;
  onHr: (event: HrSample) => void;
  onAcc: (event: AccBatch) => void;
  onBattery: (event: { deviceId: string; level: number }) => void;
};
