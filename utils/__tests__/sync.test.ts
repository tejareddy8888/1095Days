import { mergeLww, getSupabase } from '../sync';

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
