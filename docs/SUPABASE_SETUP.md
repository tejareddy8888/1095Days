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
