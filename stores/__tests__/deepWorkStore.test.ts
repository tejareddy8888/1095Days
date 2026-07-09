import { useDeepWorkStore } from '../deepWorkStore';
import { startDeepWorkForegroundService, stopDeepWorkForegroundService } from '@/utils/notifications';

jest.mock('@/utils/notifications', () => ({
  startDeepWorkForegroundService: jest.fn().mockResolvedValue(undefined),
  stopDeepWorkForegroundService: jest.fn().mockResolvedValue(undefined),
}));

const initialState = useDeepWorkStore.getState();

describe('deepWorkStore', () => {
  beforeEach(() => {
    useDeepWorkStore.setState(initialState);
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('startSession creates an active session tied to a blockId', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);

    const id = useDeepWorkStore.getState().startSession('blk_1');

    const state = useDeepWorkStore.getState();
    expect(state.activeSession).toEqual(
      expect.objectContaining({
        id,
        blockId: 'blk_1',
        startedAt: 1000,
        durationSeconds: 0,
        status: 'active',
      })
    );
    expect(startDeepWorkForegroundService).toHaveBeenCalledWith(1000);
  });

  it('startSession is idempotent while a session is already active', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);

    const id1 = useDeepWorkStore.getState().startSession();
    const id2 = useDeepWorkStore.getState().startSession('some-other-block');

    expect(id2).toBe(id1);
    expect(useDeepWorkStore.getState().activeSession?.blockId).toBeUndefined();
    expect(startDeepWorkForegroundService).toHaveBeenCalledTimes(1);
  });

  it('stopSession moves the session to history with the correct durationSeconds', () => {
    const nowSpy = jest.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1_000_000);
    useDeepWorkStore.getState().startSession('blk_2');

    nowSpy.mockReturnValue(1_000_000 + 90_000); // 90 seconds later
    const id = useDeepWorkStore.getState().stopSession();

    const state = useDeepWorkStore.getState();
    expect(state.activeSession).toBeNull();
    expect(state.history).toHaveLength(1);
    expect(state.history[0]).toEqual(
      expect.objectContaining({
        id,
        blockId: 'blk_2',
        startedAt: 1_000_000,
        endedAt: 1_000_000 + 90_000,
        durationSeconds: 90,
        status: 'completed',
      })
    );
    expect(stopDeepWorkForegroundService).toHaveBeenCalledTimes(1);
  });

  it('stopSession is a no-op when there is no active session', () => {
    const id = useDeepWorkStore.getState().stopSession();

    expect(id).toBeUndefined();
    expect(useDeepWorkStore.getState().history).toHaveLength(0);
    expect(stopDeepWorkForegroundService).not.toHaveBeenCalled();
  });

  it('persists only activeSession, history, and hydrated (no transient fields)', () => {
    jest.spyOn(Date, 'now').mockReturnValue(2000);
    useDeepWorkStore.getState().startSession('blk_3');

    const state = useDeepWorkStore.getState();
    const dataKeys = Object.keys(state).filter((k) => typeof (state as any)[k] !== 'function');

    expect(dataKeys.sort()).toEqual(['activeSession', 'history', 'hydrated']);
  });
});
