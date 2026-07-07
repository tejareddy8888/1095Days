import { saveTimeSeriesChunks } from '../utils/timeSeriesCache';
import { useSyncStore } from '../stores/syncStore';

const mockEnqueue = jest.fn();
jest.mock('../stores/syncStore', () => ({
  useSyncStore: { getState: jest.fn(() => ({ enqueue: mockEnqueue })) }
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
}));

describe('timeSeriesCache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should chunk and enqueue data correctly', async () => {
    const data = new Array(1200).fill({ bpm: 100 });
    await saveTimeSeriesChunks('wk_1', 'workout', 'hr', data);
    expect(mockEnqueue).toHaveBeenCalledTimes(3); // 1200 / 500 = 2 chunks of 500, 1 of 200
  });
});
