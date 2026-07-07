import { createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { OutboxEntry } from '@/types';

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

// profiles rows are keyed by uid; everything else by the app's prefixed id.
const CONFLICT_KEY: Record<string, string> = { profiles: 'user_id' };

/**
 * Push entries in seq order. Consecutive upserts to the same table are batched
 * into one upsert call (deduped by rowId, latest payload wins — Postgres rejects
 * two conflicting rows in a single statement). First failure stops the drain;
 * caller retries on the next trigger. Upserts are idempotent → at-least-once is safe.
 *
 * ponytail: first failing batch blocks everything behind it (head-of-line) and the
 * outbox grows unbounded — add retry cap + dead-letter when Phase 2 multiplies tables.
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
        // payload-less upsert = malformed entry; purge (count as drained) rather than wedge the drain forever
        const rows = [...latestByRow.values()]
          .map((b) => b.payload)
          .filter((p): p is Record<string, unknown> => p !== undefined);
        const { error } = await db
          .from(head.table)
          .upsert(rows, { onConflict: CONFLICT_KEY[head.table] ?? 'id' });
        if (error) return { drained, error };
        drained.push(...batch.map((b) => b.seq));
        i += batch.length;
      } else {
        const { error } = await db
          .from(head.table)
          .delete()
          .eq(CONFLICT_KEY[head.table] ?? 'id', head.rowId);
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
