import { useIdentityStore } from '../identityStore';
import { useSyncStore } from '../syncStore';
import { NorthStar } from '@/types';

const ns = (statement: string): NorthStar => ({
  strategyStatement: statement,
  pillars: [],
  codeOfConduct: [],
  horizonStartDate: 1700000000000,
  horizonDays: 1095,
});

beforeEach(() => {
  useIdentityStore.setState({ northStar: null, updatedAt: 0 });
  useSyncStore.setState({ outbox: [], nextSeq: 1 });
});

describe('setNorthStar', () => {
  it('persists state and enqueues a full-row profiles upsert (no user_id in payload)', () => {
    useIdentityStore.getState().setNorthStar(ns('Master the way'));
    const { northStar, updatedAt } = useIdentityStore.getState();
    expect(northStar?.strategyStatement).toBe('Master the way');
    expect(updatedAt).toBeGreaterThan(0);

    const { outbox } = useSyncStore.getState();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ table: 'profiles', op: 'upsert', rowId: 'profile' });
    expect(outbox[0].payload).toEqual({ north_star: northStar, updated_at: updatedAt });
    expect(outbox[0].payload).not.toHaveProperty('user_id');
  });
});

describe('actions', () => {
  it('initializes North Star with default Dokkodo precepts', () => {
    useIdentityStore.getState().initializeNorthStar();
    const state = useIdentityStore.getState();
    expect(state.northStar).not.toBeNull();
    expect(state.northStar?.codeOfConduct.length).toBe(21);
    expect(state.northStar?.horizonDays).toBe(1095);
  });

  it('updates strategy statement', () => {
    useIdentityStore.getState().initializeNorthStar();
    useIdentityStore.getState().updateStrategyStatement('New Strategy');
    expect(useIdentityStore.getState().northStar?.strategyStatement).toBe('New Strategy');
  });

  it('updates pillars', () => {
    useIdentityStore.getState().initializeNorthStar();
    const newPillars = [{ id: '1', title: 'Strength', statements: [] }];
    useIdentityStore.getState().updatePillars(newPillars);
    expect(useIdentityStore.getState().northStar?.pillars).toEqual(newPillars);
  });
});

describe('applyRemote (LWW)', () => {
  it('applies remote when strictly newer', () => {
    useIdentityStore.setState({ northStar: ns('old'), updatedAt: 100 });
    useIdentityStore.getState().applyRemote(ns('remote'), 200);
    expect(useIdentityStore.getState().northStar?.strategyStatement).toBe('remote');
    expect(useIdentityStore.getState().updatedAt).toBe(200);
  });

  it('keeps local when local is newer or equal (outbox will push it up)', () => {
    useIdentityStore.setState({ northStar: ns('local'), updatedAt: 200 });
    useIdentityStore.getState().applyRemote(ns('remote'), 200);
    expect(useIdentityStore.getState().northStar?.strategyStatement).toBe('local');
  });
});

describe('pull handler registration', () => {
  it('merges a pulled profiles row through the registry', () => {
    const { getPullHandler } = require('../syncStore');
    const handler = getPullHandler('profiles');
    expect(handler).toBeDefined();
    handler!({ north_star: ns('from cloud'), updated_at: 999 });
    expect(useIdentityStore.getState().northStar?.strategyStatement).toBe('from cloud');
    expect(useIdentityStore.getState().updatedAt).toBe(999);
  });

  it('coerces a string updated_at (PostgREST bigint serialization) before LWW', () => {
    const { getPullHandler } = require('../syncStore');
    getPullHandler('profiles')!({ north_star: ns('stringly'), updated_at: '999' });
    expect(useIdentityStore.getState().northStar?.strategyStatement).toBe('stringly');
    expect(useIdentityStore.getState().updatedAt).toBe(999);
  });
});
