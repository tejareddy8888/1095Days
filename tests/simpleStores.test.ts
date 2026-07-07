import { useWeightStore } from '../stores/weightStore';
import { useSyncStore } from '../stores/syncStore';

const mockEnqueue = jest.fn();
const mockRegisterPullHandler = jest.fn();
jest.mock('../stores/syncStore', () => ({
  useSyncStore: { getState: jest.fn(() => ({ enqueue: mockEnqueue, registerPullHandler: mockRegisterPullHandler })) }
}));

describe('weightStore', () => {
  it('enqueues on addWeightLog', () => {
    const enqueueMock = useSyncStore.getState().enqueue;
    useWeightStore.getState().addWeightLog(75, 'kg');
    expect(enqueueMock).toHaveBeenCalledWith('weight_logs', 'upsert', expect.any(String), expect.objectContaining({ weight: 75 }));
  });
});
