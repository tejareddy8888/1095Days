import * as PolarSensor from '@/modules/polar-sensor';

describe('polar-sensor facade (mocked)', () => {
  it('exposes the expected functions', () => {
    expect(typeof PolarSensor.connect).toBe('function');
    expect(typeof PolarSensor.startAccStream).toBe('function');
    expect(typeof PolarSensor.addListener).toBe('function');
  });

  it('addListener registers and the mock can emit', () => {
    const seen: any[] = [];
    const sub = PolarSensor.addListener('onHr', (e) => seen.push(e));
    // @ts-expect-error test-only helper on the mock
    require('@/modules/polar-sensor').__emit('onHr', { deviceId: 'x', bpm: 60, rrMs: [1000] });
    expect(seen[0].bpm).toBe(60);
    sub.remove();
  });
});
