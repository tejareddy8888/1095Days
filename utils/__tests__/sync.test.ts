import { mergeLww, getSupabase, drainOutbox, pullProfile } from '../sync';
import { OutboxEntry } from '@/types';

type Call = { table: string; op: string; rows?: unknown[]; onConflict?: string; eqCol?: string; eqVal?: string };

function fakeDb(failOnCall?: number) {
  const calls: Call[] = [];
  let n = 0;
  const shouldFail = () => failOnCall !== undefined && ++n === failOnCall;
  const db = {
    from: (table: string) => ({
      upsert: (rows: unknown[], opts: { onConflict: string }) => {
        calls.push({ table, op: 'upsert', rows, onConflict: opts.onConflict });
        return Promise.resolve({ error: shouldFail() ? new Error('boom') : null });
      },
      delete: () => ({
        eq: (col: string, val: string) => {
          calls.push({ table, op: 'delete', eqCol: col, eqVal: val });
          return Promise.resolve({ error: shouldFail() ? new Error('boom') : null });
        },
      }),
      select: () => ({
        maybeSingle: () =>
          Promise.resolve({ data: { north_star: { strategyStatement: 's' }, updated_at: 42 }, error: null }),
      }),
    }),
  };
  return { db: db as never, calls };
}

const entry = (seq: number, table: string, rowId: string, op: 'upsert' | 'delete' = 'upsert'): OutboxEntry => ({
  seq,
  table,
  op,
  rowId,
  payload: op === 'upsert' ? { id: rowId, updated_at: seq } : undefined,
  ts: seq,
});

describe('drainOutbox', () => {
  it('drains in seq order and batches consecutive same-table upserts into one call', async () => {
    const { db, calls } = fakeDb();
    const res = await drainOutbox(db, [entry(1, 'tasks', 't1'), entry(2, 'tasks', 't2'), entry(3, 'profiles', 'profile')]);
    expect(res.error).toBeUndefined();
    expect(res.drained).toEqual([1, 2, 3]);
    expect(calls).toHaveLength(2); // one batched tasks upsert + one profiles upsert
    expect(calls[0]).toMatchObject({ table: 'tasks', op: 'upsert', onConflict: 'id' });
    expect((calls[0].rows as unknown[]).length).toBe(2);
    expect(calls[1]).toMatchObject({ table: 'profiles', onConflict: 'user_id' });
  });

  it('dedupes same-row upserts within a batch, keeping the latest payload', async () => {
    const { db, calls } = fakeDb();
    const res = await drainOutbox(db, [entry(1, 'tasks', 't1'), entry(2, 'tasks', 't1')]);
    expect(res.drained).toEqual([1, 2]);
    expect(calls).toHaveLength(1);
    const rows = calls[0].rows as { updated_at: number }[];
    expect(rows).toHaveLength(1);          // Postgres rejects two conflicting rows in one upsert
    expect(rows[0].updated_at).toBe(2);    // latest wins
  });

  it('stops at first failure, reporting only what drained (retry on next trigger)', async () => {
    const { db, calls } = fakeDb(2);
    const res = await drainOutbox(db, [entry(1, 'tasks', 't1'), entry(2, 'goals', 'g1'), entry(3, 'goals', 'g2')]);
    expect(res.drained).toEqual([1]);
    expect(res.error).toBeDefined();
    expect(calls).toHaveLength(2); // third batch never attempted
  });

  it('handles deletes by rowId and is idempotent on re-drain', async () => {
    const entries = [entry(1, 'tasks', 't1', 'delete')];
    const { db, calls } = fakeDb();
    const first = await drainOutbox(db, entries);
    const second = await drainOutbox(fakeDb().db, entries); // same entries again
    expect(first.drained).toEqual([1]);
    expect(calls).toEqual([{ table: 'tasks', op: 'delete', eqCol: 'id', eqVal: 't1' }]);
    expect(second.drained).toEqual([1]); // at-least-once delivery is safe
  });
});

describe('pullProfile', () => {
  it('returns the row from profiles', async () => {
    const { db } = fakeDb();
    const row = await pullProfile(db);
    expect(row).toEqual({ north_star: { strategyStatement: 's' }, updated_at: 42 });
  });
});

describe('mergeLww', () => {
  const e = (id: string, updatedAt: number, v: string) => ({ id, updatedAt, v });

  it('keeps local when local is newer (entry is still in the outbox)', () => {
    const merged = mergeLww([e('a', 200, 'local')], [e('a', 100, 'remote')]);
    expect(merged).toEqual([e('a', 200, 'local')]);
  });

  it('takes remote when remote is strictly newer', () => {
    const merged = mergeLww([e('a', 100, 'local')], [e('a', 200, 'remote')]);
    expect(merged).toEqual([e('a', 200, 'remote')]);
  });

  it('keeps local on equal timestamps (no churn)', () => {
    const merged = mergeLww([e('a', 100, 'local')], [e('a', 100, 'remote')]);
    expect(merged).toEqual([e('a', 100, 'local')]);
  });

  it('unions rows that exist on only one side', () => {
    const merged = mergeLww([e('a', 1, 'local')], [e('b', 2, 'remote')]);
    expect(merged).toHaveLength(2);
    expect(merged.map((x) => x.id).sort()).toEqual(['a', 'b']);
  });
});

describe('getSupabase', () => {
  it('returns null when no keys are configured (local-only mode)', () => {
    // jest-setup mocks expo-constants with extra: {}
    expect(getSupabase()).toBeNull();
  });
});
