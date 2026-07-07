# Dokodo Phase 1 — Supabase Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Offline-first Supabase sync foundation — anonymous auth, persisted outbox with LWW merge, RLS-protected `profiles` table — proven end-to-end on a new `identityStore` (North Star round-trip).

**Architecture:** All writes stay local-first in Zustand/AsyncStorage exactly as today; synced mutations additionally append an `OutboxEntry` to a persisted `syncStore` queue. A drainer pushes entries in `seq` order as idempotent upserts/deletes on launch and NetInfo reconnect; a pull merges remote rows via last-write-wins on `updated_at`. `@supabase/supabase-js` is pure JS — the only new native module is netinfo.

**Tech Stack:** `@supabase/supabase-js` v2, `@react-native-community/netinfo`, Zustand 5 `persist`, ts-jest (Node env).

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-05-dokodo-personal-os-v1.1-supabase-design.md` §4 (architecture), §5 (data model), §9 Phase 1 row, §10 (testing).
- **Splash never gates on the network.** Hydration is local-only; `syncStore.initialize()` is fire-and-forget.
- **No keys configured ⇒ local-only mode**, zero errors, zero crashes (cold offline install acceptance).
- Instants are **epoch-ms `number`**; Postgres columns `bigint`. No `timestamptz` in the TS layer.
- IDs via `generateId(prefix)` — prefix **without** trailing underscore (`generateId('pil')` → `pil_…`).
- Every synced entity carries `updatedAt: number` (epoch ms), written on every mutation, drives LWW.
- Outbox payloads are **full rows** (no partial patches) and **never include `user_id`** — Postgres default `auth.uid()` fills it; RLS is the boundary.
- `profiles` upsert conflict key is `user_id`; every other table is `id`.
- Styling tokens from `constants/theme.ts` (no UI in this phase, but applies to any incidental change).
- Every task ends green: changed-file tests pass; phase ends with `npm run typecheck`, `npm run lint`, `npm test` all green.
- Zustand store pattern: `persist` + `createJSONStorage(() => AsyncStorage)` + `hydrated` flag + `onRehydrateStorage` → `setHydrated()` (copy `stores/weightStore.ts`).

## File Structure

- `eslint.config.js` — new (Task 1): expo flat config; `package.json` lint script → `expo lint`.
- `docs/SUPABASE_SETUP.md` — new (Task 2): human checklist to create the cloud project.
- `supabase/migrations/0001_profiles.sql` — new (Task 2): `profiles` table + RLS.
- `types/index.ts` — modified (Task 3): add `Pillar`, `Precept`, `NorthStar`, `OutboxEntry`.
- `utils/ids.ts` — new (Task 3): shared `generateId(prefix)`.
- `utils/sync.ts` — new (Tasks 4–5): Supabase client factory, `mergeLww`, `drainOutbox`, `pullProfile`. Pure/injectable — no store imports (keeps the store→util dependency one-way).
- `stores/syncStore.ts` — new (Tasks 6–7): persisted outbox, drain/sync/initialize, auth state, pull-handler registry.
- `stores/identityStore.ts` — new (Task 8): North Star store, enqueues to outbox, registers its pull handler.
- `app/_layout.tsx` — modified (Task 9): kick `syncStore.initialize()` alongside BLE init.
- Tests: `utils/__tests__/sync.test.ts`, `stores/__tests__/syncStore.test.ts`, `stores/__tests__/identityStore.test.ts`.

Dependency graph (no cycles): `identityStore → syncStore → utils/sync`; pull side inverted via `registerPullHandler` so `syncStore` never imports feature stores.

---

### Task 0: Housekeeping — commit Phase 0 acceptance fixes, cut Phase 1 branch

Phase 0 layout fixes (live-device-tested 2026-07-06) are sitting uncommitted; Phase 1 must not start on a dirty tree.

**Files:**
- Commit (already modified, do not edit): `app/(tabs)/index.tsx`, `app/(tabs)/body/exercises.tsx`, `app/active-hike.tsx`, `app/exercise/[id].tsx`, `app/workout-summary/[id].tsx`, `docs/superpowers/plans/2026-07-05-dokodo-phase-0-rebrand-foundation.md`

- [ ] **Step 1: Verify tree state matches expectation**

Run: `git status --short`
Expected: exactly the six files above modified, plus untracked `.agents/` and `docs/superpowers/specs/goal_modals/`. Anything else → stop and report.

- [ ] **Step 2: Verify green before committing**

Run: `npm run typecheck && npm test`
Expected: `tsc` exits 0; Jest `47 passed` (5 suites).

- [ ] **Step 3: Commit the Phase 0 fixes (tracked files only — leave `.agents/` and screenshots untouched)**

```bash
git add app/(tabs)/index.tsx "app/(tabs)/body/exercises.tsx" app/active-hike.tsx "app/exercise/[id].tsx" "app/workout-summary/[id].tsx" docs/superpowers/plans/2026-07-05-dokodo-phase-0-rebrand-foundation.md
git commit -m "fix(phase-0): layout defects surfaced by device acceptance pass

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Cut the Phase 1 branch**

```bash
git checkout -b feature/dokodo-phase-1
```
Expected: `Switched to a new branch 'feature/dokodo-phase-1'`.

---

### Task 1: Resurrect lint (script is broken — eslint was never installed)

`npm run lint` currently fails with `eslint: command not found`; no config exists anywhere in git history. Spec §10 requires lint green every phase.

**Files:**
- Create: `eslint.config.js` (generated by expo)
- Modify: `package.json` (lint script + devDependencies)

- [ ] **Step 1: Let expo scaffold ESLint**

Run: `npx expo lint`
Expected: prompts/installs `eslint` + `eslint-config-expo`, writes `eslint.config.js`, then runs. First run may report findings — note them, don't fix yet.

- [ ] **Step 2: Point the npm script at expo lint (flat config rejects `--ext`)**

In `package.json` replace:
```json
"lint": "eslint . --ext .ts,.tsx",
```
with:
```json
"lint": "expo lint",
```

- [ ] **Step 3: Run and triage**

Run: `npm run lint`
Expected: exits 0. If **errors** (not warnings) appear: fix mechanically (unused imports, etc.) without behavior changes; re-run until 0 errors. Warnings: leave, list them in the commit body.

- [ ] **Step 4: Verify nothing broke**

Run: `npm run typecheck && npm test`
Expected: green, 47 passed.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json eslint.config.js
git commit -m "chore(lint): restore eslint via expo lint flat config

lint script was broken since baseline (eslint never installed).

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```
(Include any lint-fix file edits in the same commit.)

---

### Task 2: Dependencies, config placeholders, migration SQL, setup checklist

**Files:**
- Modify: `package.json` (via `npx expo install`), `app.json` (`extra`), `jest-setup.ts` (netinfo mock)
- Create: `supabase/migrations/0001_profiles.sql`, `docs/SUPABASE_SETUP.md`

**Interfaces:**
- Produces: `Constants.expoConfig.extra.supabaseUrl` / `.supabaseAnonKey` (empty-string placeholders — empty ⇒ local-only mode), the `profiles` table contract consumed by Tasks 4–8.

- [ ] **Step 1: Install deps (expo picks compatible versions)**

```bash
npx expo install @supabase/supabase-js @react-native-community/netinfo
```
Expected: both land in `package.json` `dependencies`.

- [ ] **Step 2: Add config placeholders to `app.json`**

Replace:
```json
    "extra": {
      "router": {}
    }
```
with:
```json
    "extra": {
      "router": {},
      "supabaseUrl": "",
      "supabaseAnonKey": ""
    }
```

- [ ] **Step 3: Mock netinfo in `jest-setup.ts`** (append after the expo-constants mock)

```ts
// Mock NetInfo
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn().mockResolvedValue({ isConnected: true }),
}));
```

- [ ] **Step 4: Write the migration**

Create `supabase/migrations/0001_profiles.sql`:
```sql
-- Phase 1: profiles — one row per anonymous uid.
-- north_star holds the embedded NorthStar jsonb (spec §5); updated_at is app-written epoch ms (LWW).
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid(),
  north_star jsonb,
  device_meta jsonb,
  data jsonb,
  updated_at bigint not null default 0
);

alter table public.profiles enable row level security;

create policy "own rows" on public.profiles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

- [ ] **Step 5: Write the human setup checklist**

Create `docs/SUPABASE_SETUP.md`:
```markdown
# Supabase Project Setup (Phase 1 — one-time, ~10 min)

1. Create project at https://supabase.com/dashboard — free tier, any region near you.
   (Known caveat: free tier pauses after ~1 week idle; outbox absorbs it.)
2. Enable anonymous sign-ins: Dashboard → Authentication → Sign In / Up →
   toggle **Allow anonymous sign-ins** ON.
3. Apply the migration: Dashboard → SQL Editor → paste
   `supabase/migrations/0001_profiles.sql` → Run.
4. Copy credentials: Dashboard → Settings → API →
   - Project URL → `app.json` → `expo.extra.supabaseUrl`
   - `anon` public key → `expo.extra.supabaseAnonKey`
   (Both ship in the binary by design; RLS is the security boundary.)
5. Rebuild the dev client (netinfo is a native module): `npm run ios`.

Verify later (Phase 1 acceptance): after setting a North Star in-app while online,
SQL Editor → `select user_id, north_star, updated_at from profiles;` shows your row.
```

- [ ] **Step 6: Verify**

Run: `npm run typecheck && npm test && npm run lint`
Expected: all green (nothing imports the new deps yet).

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json app.json jest-setup.ts supabase/ docs/SUPABASE_SETUP.md
git commit -m "feat(sync): add supabase-js + netinfo, profiles migration, setup checklist

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

> **User action (parallel, non-blocking):** walk `docs/SUPABASE_SETUP.md` steps 1–4 whenever convenient; code tasks don't depend on it until final acceptance.

---

### Task 3: Shared types + `generateId` helper

**Files:**
- Modify: `types/index.ts` (append)
- Create: `utils/ids.ts`
- Test: folded into Task 8's identityStore tests (helper is a one-liner; YAGNI on a dedicated suite)

**Interfaces:**
- Produces:
  - `generateId(prefix: string): string` — returns `` `${prefix}_${Date.now()}_${rand}` ``
  - Types `Pillar`, `Precept`, `NorthStar`, `OutboxEntry` exactly as below.

- [ ] **Step 1: Append types to `types/index.ts`**

```ts
// ── Dokodo Personal OS (spec §5) ──────────────────────────────────────────

export interface Pillar {
  id: string;          // pil_…
  order: number;
  name: string;
  description?: string;
}

export interface Precept {
  id: string;          // prc_…
  order: number;
  text: string;
}

// Lives as north_star jsonb on the profiles row — not its own table.
export interface NorthStar {
  strategyStatement: string;
  pillars: Pillar[];
  codeOfConduct: Precept[];
  horizonStartDate: number; // epoch ms
  horizonDays: number;      // default 1095
}

// Persisted sync outbox entry (spec §4).
export interface OutboxEntry {
  seq: number;                        // monotonic, preserves order
  table: string;                      // e.g. 'profiles'
  op: 'upsert' | 'delete';
  rowId: string;                      // prefixed generateId id ('profile' sentinel for profiles)
  payload?: Record<string, unknown>;  // full row for upsert (LWW — no partial patches, never user_id)
  ts: number;                         // epoch ms, written into updated_at
}
```

- [ ] **Step 2: Create `utils/ids.ts`**

```ts
// Shared id helper (existing stores carry local copies; new code uses this one).
export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}
```

- [ ] **Step 3: Verify + commit**

Run: `npm run typecheck`
Expected: exit 0.

```bash
git add types/index.ts utils/ids.ts
git commit -m "feat(sync): NorthStar/OutboxEntry types and shared generateId

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: `utils/sync.ts` — client factory + LWW merge (TDD)

**Files:**
- Create: `utils/sync.ts`
- Test: `utils/__tests__/sync.test.ts`

**Interfaces:**
- Consumes: `OutboxEntry` from `@/types` (Task 3).
- Produces:
  - `getSupabase(): SupabaseClient | null` — lazy singleton; **null when `extra.supabaseUrl`/`supabaseAnonKey` are unset/empty** (local-only mode).
  - `mergeLww<T extends { id: string; updatedAt: number }>(local: T[], remote: T[]): T[]` — pure; remote wins only when strictly newer.

- [ ] **Step 1: Write failing tests**

Create `utils/__tests__/sync.test.ts`:
```ts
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npx jest utils/__tests__/sync.test.ts`
Expected: FAIL — `Cannot find module '../sync'`.

- [ ] **Step 3: Implement `utils/sync.ts`**

```ts
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

let client: SupabaseClient | null | undefined;

/**
 * Lazy Supabase client. Returns null when URL/anon key are not configured
 * (app.json extra) — the app then runs local-only, by design.
 */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const extra = Constants.expoConfig?.extra ?? {};
  const url = typeof extra.supabaseUrl === 'string' ? extra.supabaseUrl : '';
  const anonKey = typeof extra.supabaseAnonKey === 'string' ? extra.supabaseAnonKey : '';
  client =
    url && anonKey
      ? createClient(url, anonKey, {
          auth: {
            storage: AsyncStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
          },
        })
      : null;
  return client;
}

/**
 * Last-write-wins merge on updatedAt (epoch ms). Local wins ties —
 * a newer local entity is already in the outbox and will push up.
 */
export function mergeLww<T extends { id: string; updatedAt: number }>(
  local: T[],
  remote: T[],
): T[] {
  const byId = new Map<string, T>(local.map((e) => [e.id, e]));
  for (const r of remote) {
    const l = byId.get(r.id);
    if (!l || r.updatedAt > l.updatedAt) byId.set(r.id, r);
  }
  return [...byId.values()];
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx jest utils/__tests__/sync.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add utils/sync.ts utils/__tests__/sync.test.ts
git commit -m "feat(sync): supabase client factory (null in local-only mode) + LWW merge

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 5: `utils/sync.ts` — outbox drainer + profile pull (TDD)

The highest-risk logic in the phase (spec §10): ordering, batching, dedupe, stop-on-failure, idempotence.

**Files:**
- Modify: `utils/sync.ts` (append)
- Test: `utils/__tests__/sync.test.ts` (append)

**Interfaces:**
- Consumes: `OutboxEntry` (Task 3).
- Produces:
  - `drainOutbox(db: SupabaseClient, entries: OutboxEntry[]): Promise<{ drained: number[]; error?: unknown }>` — `drained` = seqs confirmed written, in order; on first failure returns what succeeded plus `error`.
  - `pullProfile(db: SupabaseClient): Promise<Record<string, unknown> | null>` — the caller's own `profiles` row or null.
  - Conflict-key rule: `profiles` → `user_id`, everything else → `id`.

- [ ] **Step 1: Append failing tests**

Append to `utils/__tests__/sync.test.ts`:
```ts
import { drainOutbox, pullProfile } from '../sync';
import { OutboxEntry } from '@/types';

type Call = { table: string; op: string; rows?: unknown[]; onConflict?: string; eqVal?: string };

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
        eq: (_col: string, val: string) => {
          calls.push({ table, op: 'delete', eqVal: val });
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
    const first = await drainOutbox(fakeDb().db, entries);
    const second = await drainOutbox(fakeDb().db, entries); // same entries again
    expect(first.drained).toEqual([1]);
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npx jest utils/__tests__/sync.test.ts`
Expected: FAIL — `drainOutbox is not a function` (or equivalent).

- [ ] **Step 3: Implement — append to `utils/sync.ts`**

```ts
import { OutboxEntry } from '@/types';

// profiles rows are keyed by uid; everything else by the app's prefixed id.
const CONFLICT_KEY: Record<string, string> = { profiles: 'user_id' };

/**
 * Push entries in seq order. Consecutive upserts to the same table are batched
 * into one upsert call (deduped by rowId, latest payload wins — Postgres rejects
 * two conflicting rows in a single statement). First failure stops the drain;
 * caller retries on the next trigger. Upserts are idempotent → at-least-once is safe.
 */
export async function drainOutbox(
  db: SupabaseClient,
  entries: OutboxEntry[],
): Promise<{ drained: number[]; error?: unknown }> {
  const drained: number[] = [];
  const sorted = [...entries].sort((a, b) => a.seq - b.seq);
  let i = 0;
  while (i < sorted.length) {
    const head = sorted[i];
    try {
      if (head.op === 'upsert') {
        const batch: OutboxEntry[] = [];
        while (i + batch.length < sorted.length) {
          const next = sorted[i + batch.length];
          if (next.op !== 'upsert' || next.table !== head.table) break;
          batch.push(next);
        }
        const latestByRow = new Map<string, OutboxEntry>();
        for (const b of batch) latestByRow.set(b.rowId, b); // seq-ordered → last set wins
        const rows = [...latestByRow.values()].map((b) => b.payload);
        const { error } = await db
          .from(head.table)
          .upsert(rows, { onConflict: CONFLICT_KEY[head.table] ?? 'id' });
        if (error) return { drained, error };
        drained.push(...batch.map((b) => b.seq));
        i += batch.length;
      } else {
        const { error } = await db.from(head.table).delete().eq('id', head.rowId);
        if (error) return { drained, error };
        drained.push(head.seq);
        i += 1;
      }
    } catch (error) {
      return { drained, error };
    }
  }
  return { drained };
}

/** Fetch the caller's own profiles row (RLS scopes to auth.uid()). Null if absent/error. */
export async function pullProfile(db: SupabaseClient): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await db.from('profiles').select().maybeSingle();
    if (error || !data) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx jest utils/__tests__/sync.test.ts`
Expected: PASS, 11 tests.

- [ ] **Step 5: Commit**

```bash
git add utils/sync.ts utils/__tests__/sync.test.ts
git commit -m "feat(sync): ordered idempotent outbox drainer with batching + profile pull

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 6: `stores/syncStore.ts` — persisted outbox + pull-handler registry (TDD)

**Files:**
- Create: `stores/syncStore.ts`
- Test: `stores/__tests__/syncStore.test.ts`

**Interfaces:**
- Consumes: `getSupabase`, `drainOutbox` from `@/utils/sync`; `OutboxEntry` from `@/types`.
- Produces (used by Tasks 7–9):
  - `useSyncStore` with state `{ outbox: OutboxEntry[]; nextSeq: number; lastSyncAt: number | null; online: boolean; authState: 'unknown' | 'signedIn' | 'signedOut'; hydrated: boolean }` — `pendingCount` for UI = `useSyncStore((s) => s.outbox.length)`.
  - Actions: `enqueue(table, op, rowId, payload?)`, `drain(): Promise<void>`, `setHydrated()` (plus Task 7's `sync`, `initialize`).
  - `registerPullHandler(table: string, handler: (row: Record<string, unknown>) => void): void` — feature stores register merge callbacks; `syncStore` never imports feature stores (no import cycle).

- [ ] **Step 1: Write failing tests**

Create `stores/__tests__/syncStore.test.ts`:
```ts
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npx jest stores/__tests__/syncStore.test.ts`
Expected: FAIL — `Cannot find module '../syncStore'`.

- [ ] **Step 3: Implement `stores/syncStore.ts`**

```ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OutboxEntry } from '@/types';
import * as sync from '@/utils/sync';

type AuthState = 'unknown' | 'signedIn' | 'signedOut';

// Feature stores register how a pulled row merges into their state.
// Inverts the dependency: syncStore never imports feature stores.
type PullHandler = (row: Record<string, unknown>) => void;
const pullHandlers: Record<string, PullHandler> = {};
export function registerPullHandler(table: string, handler: PullHandler): void {
  pullHandlers[table] = handler;
}
export function getPullHandler(table: string): PullHandler | undefined {
  return pullHandlers[table];
}

interface SyncStore {
  outbox: OutboxEntry[];
  nextSeq: number;
  lastSyncAt: number | null;
  online: boolean;      // ephemeral, refreshed by NetInfo listener on launch
  authState: AuthState; // ephemeral, refreshed by initialize()

  enqueue: (
    table: string,
    op: 'upsert' | 'delete',
    rowId: string,
    payload?: Record<string, unknown>,
  ) => void;
  drain: () => Promise<void>;

  hydrated: boolean;
  setHydrated: () => void;
}

export const useSyncStore = create<SyncStore>()(
  persist(
    (set, get) => ({
      outbox: [],
      nextSeq: 1,
      lastSyncAt: null,
      online: false,
      authState: 'unknown',
      hydrated: false,

      enqueue: (table, op, rowId, payload) => {
        set((state) => ({
          outbox: [
            ...state.outbox,
            { seq: state.nextSeq, table, op, rowId, payload, ts: Date.now() },
          ],
          nextSeq: state.nextSeq + 1,
        }));
      },

      drain: async () => {
        const db = sync.getSupabase();
        const { outbox } = get();
        if (!db || outbox.length === 0) return;
        const { drained } = await sync.drainOutbox(db, outbox);
        if (drained.length > 0) {
          const done = new Set(drained);
          set((state) => ({ outbox: state.outbox.filter((e) => !done.has(e.seq)) }));
        }
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'sync-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);
```

- [ ] **Step 4: Run to verify pass**

Run: `npx jest stores/__tests__/syncStore.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add stores/syncStore.ts stores/__tests__/syncStore.test.ts
git commit -m "feat(sync): persisted outbox store with drain + pull-handler registry

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 7: `syncStore` — anonymous auth, NetInfo trigger, `sync()`/`initialize()` (TDD)

**Files:**
- Modify: `stores/syncStore.ts`
- Test: `stores/__tests__/syncStore.test.ts` (append)

**Interfaces:**
- Consumes: `getSupabase`, `pullProfile` (Tasks 4–5); `registerPullHandler` registry (Task 6); NetInfo.
- Produces:
  - `sync(): Promise<void>` — ensure session (restore or `signInAnonymously`) → drain → pull `profiles` → dispatch to registered handler → stamp `lastSyncAt`.
  - `initialize(): void` — registers NetInfo listener (reconnect ⇒ `sync()`), fires one `sync()`; **never awaited by callers** (splash independence).

- [ ] **Step 1: Append failing tests**

Append to `stores/__tests__/syncStore.test.ts`:
```ts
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
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx jest stores/__tests__/syncStore.test.ts`
Expected: FAIL — `sync is not a function`.

- [ ] **Step 3: Implement — add to `stores/syncStore.ts`**

Add import at top:
```ts
import NetInfo from '@react-native-community/netinfo';
```

Add to the `SyncStore` interface:
```ts
  sync: () => Promise<void>;
  initialize: () => void;
```

Add implementations inside the store creator (after `drain`):
```ts
      sync: async () => {
        const db = sync.getSupabase();
        if (!db) return; // local-only mode — no keys configured
        try {
          const { data } = await db.auth.getSession();
          if (!data.session) {
            const { error } = await db.auth.signInAnonymously();
            if (error) {
              set({ authState: 'signedOut' }); // offline or cloud down — retry on reconnect
              return;
            }
          }
          set({ authState: 'signedIn' });
          await get().drain();
          const row = await sync.pullProfile(db);
          if (row) getPullHandler('profiles')?.(row);
          set({ lastSyncAt: Date.now() });
        } catch {
          set({ authState: 'signedOut' }); // never throw into callers — cloud is optional
        }
      },

      initialize: () => {
        NetInfo.addEventListener((state) => {
          const online = !!state.isConnected;
          set({ online });
          if (online) get().sync();
        });
        get().sync(); // fire-and-forget; splash gates on local hydration only
      },
```

- [ ] **Step 4: Run to verify pass**

Run: `npx jest stores/__tests__/syncStore.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add stores/syncStore.ts stores/__tests__/syncStore.test.ts
git commit -m "feat(sync): anonymous auth + NetInfo-triggered sync loop

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 8: `stores/identityStore.ts` — North Star round-trip proof (TDD)

**Files:**
- Create: `stores/identityStore.ts`
- Test: `stores/__tests__/identityStore.test.ts`

**Interfaces:**
- Consumes: `useSyncStore.enqueue` + `registerPullHandler` (Task 6); `NorthStar` type (Task 3); `generateId` (Task 3, for Phase 3 UI to build pillars/precepts — store itself takes complete objects).
- Produces:
  - `useIdentityStore` with `{ northStar: NorthStar | null; updatedAt: number; hydrated: boolean }`.
  - `setNorthStar(ns: NorthStar): void` — writes state + enqueues `profiles` upsert `{ north_star, updated_at }`.
  - `applyRemote(ns: NorthStar | null, remoteUpdatedAt: number): void` — LWW: applies only when strictly newer.
  - Side effect on import: registers the `profiles` pull handler.

- [ ] **Step 1: Write failing tests**

Create `stores/__tests__/identityStore.test.ts`:
```ts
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
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx jest stores/__tests__/identityStore.test.ts`
Expected: FAIL — `Cannot find module '../identityStore'`.

- [ ] **Step 3: Implement `stores/identityStore.ts`**

```ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NorthStar } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';

interface IdentityStore {
  northStar: NorthStar | null;
  updatedAt: number; // epoch ms of last local mutation — drives LWW
  hydrated: boolean;

  setNorthStar: (ns: NorthStar) => void;
  applyRemote: (ns: NorthStar | null, remoteUpdatedAt: number) => void;
  setHydrated: () => void;
}

export const useIdentityStore = create<IdentityStore>()(
  persist(
    (set, get) => ({
      northStar: null,
      updatedAt: 0,
      hydrated: false,

      setNorthStar: (ns) => {
        const updatedAt = Date.now();
        set({ northStar: ns, updatedAt });
        // Full-row LWW payload; user_id is filled server-side by auth.uid().
        useSyncStore.getState().enqueue('profiles', 'upsert', 'profile', {
          north_star: ns,
          updated_at: updatedAt,
        });
      },

      applyRemote: (ns, remoteUpdatedAt) => {
        if (remoteUpdatedAt > get().updatedAt) {
          set({ northStar: ns, updatedAt: remoteUpdatedAt });
        }
      },

      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'identity-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    },
  ),
);

// Merge pulled profiles rows (module import registers this once).
registerPullHandler('profiles', (row) => {
  useIdentityStore
    .getState()
    .applyRemote(
      (row.north_star as NorthStar | null) ?? null,
      typeof row.updated_at === 'number' ? row.updated_at : 0,
    );
});
```

- [ ] **Step 4: Run to verify pass**

Run: `npx jest stores/__tests__/identityStore.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add stores/identityStore.ts stores/__tests__/identityStore.test.ts
git commit -m "feat(identity): North Star store synced via outbox (LWW round-trip)

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 9: Bootstrap in `app/_layout.tsx` + full phase gates

**Files:**
- Modify: `app/_layout.tsx`

**Interfaces:**
- Consumes: `useSyncStore.initialize` (Task 7); importing `@/stores/identityStore` runs its pull-handler registration (Task 8).

- [ ] **Step 1: Wire initialize**

In `app/_layout.tsx`, add imports:
```ts
import { useSyncStore } from '@/stores/syncStore';
import '@/stores/identityStore'; // registers the profiles pull handler
```

Locate the existing BLE init effect (~line 63–68):
```ts
      initialize();
```
and extend the same effect (keep BLE untouched) by adding after the BLE `initialize()` call:
```ts
      useSyncStore.getState().initialize(); // fire-and-forget — splash gates on local hydration only
```
(If the effect's dependency array or structure differs on read, keep the rule: called once on mount, never awaited, after BLE init.)

- [ ] **Step 2: Full verification gates**

Run: `npm run typecheck && npm run lint && npm test`
Expected: typecheck exit 0; lint 0 errors; Jest — all suites pass (47 pre-existing + ~18 new).

- [ ] **Step 3: Commit**

```bash
git add app/_layout.tsx
git commit -m "feat(sync): bootstrap syncStore on launch, splash stays network-independent

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 10: Device acceptance (user-driven — netinfo is a native module)

No code. Requires `docs/SUPABASE_SETUP.md` steps 1–4 done and keys in `app.json`.

- [ ] **Step 1: Rebuild dev client on the iPhone**

Run: `npm run ios` (physical device — netinfo pods must link).
Expected: app boots; fitness + hiking unaffected.

- [ ] **Step 2: Acceptance checklist (spec §9 Phase 1 row)**

- [ ] Online launch → Supabase Dashboard → Authentication → Users shows one anonymous user.
- [ ] Round-trip: set a North Star (until Phase 3 UI, via a temporary call or dev screen — e.g. `useIdentityStore.getState().setNorthStar({...})` from a debug button); SQL Editor `select user_id, north_star, updated_at from profiles;` shows the row. Delete the row remotely is NOT part of acceptance (LWW keeps local).
- [ ] Airplane mode → set/edit North Star → row does **not** change in dashboard; reconnect → row updates (outbox drained).
- [ ] Cold install with airplane mode on → app boots to onboarding/dashboard normally, no hang, no error banner storm.
- [ ] `npm run typecheck && npm run lint && npm test` green on final tree.

- [ ] **Step 3: Mark plan complete, update this checklist, commit doc**

```bash
git add docs/superpowers/plans/2026-07-06-dokodo-phase-1-supabase-foundation.md
git commit -m "chore(plan): Phase 1 acceptance pass complete

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

## Self-Review Notes

- **Spec coverage:** Phase 1 row deliverables → Task 2 (checklist, deps, keys, RLS migration), Tasks 4–7 (`utils/sync.ts` + `syncStore` outbox/drain/pull/LWW), Task 7 (anonymous auth, cached session), Task 8 (pattern proven on `identityStore`), Task 9 (bootstrap, splash independence), Task 10 (acceptance incl. airplane-mode + cold-offline). Lint gate (spec §10 "every phase lands with lint green") → Task 1.
- **Deliberate scope cuts (ponytail, spec-sanctioned):** no per-table pull loop (only `profiles` exists — add the loop in Phase 2 when tables multiply); no `expo-device` metadata on profiles (optional in spec, add when linking matters); no sync-status UI (Phase 16); no partialize of ephemeral fields (NetInfo listener corrects `online` immediately on launch; matches codebase's no-partialize pattern); seq batching only for *consecutive* same-table upserts (preserves cross-table ordering guarantees).
- **Type consistency check:** `OutboxEntry` fields match spec §4/§5 verbatim; `drainOutbox` returns `{ drained: number[]; error?: unknown }` consumed identically in Task 6 tests and impl; `registerPullHandler`/`getPullHandler` names consistent across Tasks 6–8; `profiles` conflict key `user_id` consistent between Task 5 impl and its tests.
