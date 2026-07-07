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
