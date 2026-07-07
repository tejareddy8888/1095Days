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

function fakeAuthDb(opts: { session?: boolean; signInError?: boolean }) {
  return {
    auth: {
      getSession: jest
        .fn()
        .mockResolvedValue({ data: { session: opts.session ? { user: { id: 'u1' } } : null } }),
      signInAnonymously: jest
        .fn()
        .mockResolvedValue(opts.signInError ? { error: new Error('offline') } : { data: {}, error: null }),
    },
  } as never;
}

describe('sync', () => {
  it('restores cached session, drains, pulls profile into the registered handler', async () => {
    const db = fakeAuthDb({ session: true });
    jest.spyOn(sync, 'getSupabase').mockReturnValue(db);
    jest.spyOn(sync, 'drainOutbox').mockResolvedValue({ drained: [] });
    jest.spyOn(sync, 'pullProfile').mockResolvedValue({ north_star: null, updated_at: 7 });
    const handler = jest.fn();
    const { registerPullHandler } = require('../syncStore');
    registerPullHandler('profiles', handler);

    await useSyncStore.getState().sync();

    expect(useSyncStore.getState().authState).toBe('signedIn');
    expect(handler).toHaveBeenCalledWith({ north_star: null, updated_at: 7 });
    expect(useSyncStore.getState().lastSyncAt).not.toBeNull();
  });

  it('signs in anonymously when no cached session exists', async () => {
    const db = fakeAuthDb({ session: false });
    jest.spyOn(sync, 'getSupabase').mockReturnValue(db);
    jest.spyOn(sync, 'drainOutbox').mockResolvedValue({ drained: [] });
    jest.spyOn(sync, 'pullProfile').mockResolvedValue(null);

    await useSyncStore.getState().sync();

    expect((db as any).auth.signInAnonymously).toHaveBeenCalled();
    expect(useSyncStore.getState().authState).toBe('signedIn');
  });

  it('degrades to signedOut when anonymous sign-in fails (offline) without throwing', async () => {
    const db = fakeAuthDb({ session: false, signInError: true });
    jest.spyOn(sync, 'getSupabase').mockReturnValue(db);

    await expect(useSyncStore.getState().sync()).resolves.toBeUndefined();
    expect(useSyncStore.getState().authState).toBe('signedOut');
    expect(useSyncStore.getState().lastSyncAt).toBeNull();
  });

  it('no-ops silently in local-only mode', async () => {
    jest.spyOn(sync, 'getSupabase').mockReturnValue(null);
    await expect(useSyncStore.getState().sync()).resolves.toBeUndefined();
    expect(useSyncStore.getState().authState).toBe('unknown');
  });

  it('ignores overlapping sync calls (in-flight guard)', async () => {
    let release!: (v: unknown) => void;
    const gate = new Promise((r) => {
      release = r;
    });
    const db = {
      auth: { getSession: jest.fn().mockReturnValue(gate), signInAnonymously: jest.fn() },
    } as never;
    jest.spyOn(sync, 'getSupabase').mockReturnValue(db);
    jest.spyOn(sync, 'drainOutbox').mockResolvedValue({ drained: [] });
    jest.spyOn(sync, 'pullProfile').mockResolvedValue(null);

    const first = useSyncStore.getState().sync();
    const second = useSyncStore.getState().sync(); // should no-op immediately
    release({ data: { session: { user: { id: 'u1' } } } });
    await Promise.all([first, second]);

    expect((db as any).auth.getSession).toHaveBeenCalledTimes(1);
  });

  it('keeps signedIn when a post-auth step fails (signedOut only means sign-in failed)', async () => {
    useSyncStore.getState().enqueue('tasks', 'upsert', 't1', { id: 't1' }); // make drain non-trivial
    const db = fakeAuthDb({ session: true });
    jest.spyOn(sync, 'getSupabase').mockReturnValue(db);
    jest.spyOn(sync, 'drainOutbox').mockRejectedValue(new Error('network blip'));

    await expect(useSyncStore.getState().sync()).resolves.toBeUndefined();

    expect(useSyncStore.getState().authState).toBe('signedIn');
    expect(useSyncStore.getState().lastSyncAt).toBeNull();
    expect(useSyncStore.getState().outbox).toHaveLength(1); // entry retained for retry
  });
});
