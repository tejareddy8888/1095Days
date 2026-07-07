import { useSyncStore } from '../syncStore';
import * as sync from '@/utils/sync';

const reset = () =>
  useSyncStore.setState({
    outbox: [],
    nextSeq: 1,
    lastSyncAt: null,
    online: false,
    authState: 'unknown',
  });

beforeEach(() => {
  reset();
  jest.restoreAllMocks();
});

describe('enqueue', () => {
  it('appends entries with monotonic seq and full payload', () => {
    const { enqueue } = useSyncStore.getState();
    enqueue('profiles', 'upsert', 'profile', { north_star: null, updated_at: 1 });
    enqueue('tasks', 'delete', 'tsk_1');
    const { outbox, nextSeq } = useSyncStore.getState();
    expect(outbox.map((e) => e.seq)).toEqual([1, 2]);
    expect(nextSeq).toBe(3);
    expect(outbox[0]).toMatchObject({ table: 'profiles', op: 'upsert', rowId: 'profile' });
    expect(outbox[1]).toMatchObject({ table: 'tasks', op: 'delete', rowId: 'tsk_1', payload: undefined });
  });
});

describe('drain', () => {
  it('removes drained entries and keeps failed ones for retry', async () => {
    const { enqueue } = useSyncStore.getState();
    enqueue('tasks', 'upsert', 't1', { id: 't1' });
    enqueue('goals', 'upsert', 'g1', { id: 'g1' });
    jest.spyOn(sync, 'getSupabase').mockReturnValue({} as never);
    jest.spyOn(sync, 'drainOutbox').mockResolvedValue({ drained: [1], error: new Error('boom') });
    await useSyncStore.getState().drain();
    const { outbox } = useSyncStore.getState();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].rowId).toBe('g1');
  });

  it('no-ops in local-only mode (no client)', async () => {
    useSyncStore.getState().enqueue('tasks', 'upsert', 't1', { id: 't1' });
    jest.spyOn(sync, 'getSupabase').mockReturnValue(null);
    await useSyncStore.getState().drain();
    expect(useSyncStore.getState().outbox).toHaveLength(1);
  });
});
