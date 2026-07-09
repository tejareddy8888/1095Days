/**
 * Metrics engine (Phase 14): Deep Work hours, goal completion, and day-based
 * streaks. Pure functions only — no I/O, no store access. Callers (screens)
 * supply store data.
 */
import { toLocalDateKey } from '@/utils/date';
import type { DeepWorkSession, Goal, Task } from '@/types';

/** Parse a 'YYYY-MM-DD' key back into a local Date (midnight) — inverse of toLocalDateKey. */
function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** The local calendar day `deltaDays` away from `key` (negative to go back). */
function shiftDateKey(key: string, deltaDays: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d);
}

/**
 * Total Deep Work hours across completed sessions, optionally restricted to
 * those that ended at or after `sinceMs`. Rounded to 1 decimal.
 */
export function deepWorkHours(sessions: DeepWorkSession[], sinceMs?: number): number {
  const totalSeconds = sessions
    .filter((s) => s.status === 'completed' && s.endedAt !== undefined)
    .filter((s) => sinceMs === undefined || (s.endedAt as number) >= sinceMs)
    .reduce((sum, s) => sum + s.durationSeconds, 0);
  return Math.round((totalSeconds / 3600) * 10) / 10;
}

/** Deep Work hours bucketed by local calendar day of `endedAt`, each rounded to 1 decimal. */
export function deepWorkHoursByDay(sessions: DeepWorkSession[]): Record<string, number> {
  const secondsByDay: Record<string, number> = {};
  for (const s of sessions) {
    if (s.status !== 'completed' || s.endedAt === undefined) continue;
    const key = toLocalDateKey(new Date(s.endedAt));
    secondsByDay[key] = (secondsByDay[key] ?? 0) + s.durationSeconds;
  }
  const hoursByDay: Record<string, number> = {};
  for (const key of Object.keys(secondsByDay)) {
    hoursByDay[key] = Math.round((secondsByDay[key] / 3600) * 10) / 10;
  }
  return hoursByDay;
}

/**
 * Percentage (0..100) of goals with status 'done' out of all non-dropped
 * goals. 0 when there are no non-dropped goals (including an empty list).
 */
export function goalCompletionRate(goals: Goal[]): number {
  const eligible = goals.filter((g) => g.status !== 'dropped');
  if (eligible.length === 0) return 0;
  const done = eligible.filter((g) => g.status === 'done').length;
  return (done / eligible.length) * 100;
}

/**
 * Current streak length (days) ending at `todayKey`. If `todayKey` itself
 * isn't in `dateKeys` (today not yet logged), counting starts from the day
 * before instead, so an unfinished today doesn't zero out the streak.
 */
export function currentStreak(dateKeys: string[], todayKey: string): number {
  const active = new Set(dateKeys);
  let cursor = active.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);

  let streak = 0;
  while (active.has(cursor)) {
    streak++;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive calendar days present in `dateKeys`. */
export function longestStreak(dateKeys: string[]): number {
  const unique = Array.from(new Set(dateKeys)).sort();
  if (unique.length === 0) return 0;

  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    run = shiftDateKey(unique[i - 1], 1) === unique[i] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return longest;
}

/** Dedupe local calendar-day keys from items carrying a `date` or `endedAt` epoch-ms timestamp. */
export function activeDayKeys(items: { date?: number; endedAt?: number }[]): string[] {
  const keys = new Set<string>();
  for (const item of items) {
    const ts = item.endedAt ?? item.date;
    if (ts !== undefined) keys.add(toLocalDateKey(new Date(ts)));
  }
  return Array.from(keys);
}

/** 
 * Returns the date keys for 'Dokodo Days' — days where at least 1 task was 
 * completed and 0 tasks were left incomplete (pending).
 */
export function dokodoDayKeys(tasks: Task[]): string[] {
  const statsByDay: Record<string, { done: number; pending: number }> = {};
  
  for (const t of tasks) {
    if (!t.scheduledDate) continue;
    
    if (!statsByDay[t.scheduledDate]) {
      statsByDay[t.scheduledDate] = { done: 0, pending: 0 };
    }
    
    if (t.status === 'done') {
      statsByDay[t.scheduledDate].done++;
    } else if (t.status !== 'dropped') {
      statsByDay[t.scheduledDate].pending++;
    }
  }
  
  const dokodoKeys: string[] = [];
  for (const [dateKey, stats] of Object.entries(statsByDay)) {
    if (stats.done > 0 && stats.pending === 0) {
      dokodoKeys.push(dateKey);
    }
  }
  
  return dokodoKeys;
}
