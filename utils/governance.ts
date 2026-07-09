/**
 * Weekly Governance engine (Phase 15): finds "no-use" tasks (scheduled this
 * week, never completed) and plans their reschedule for survivors. Pure
 * functions only — no I/O, no store access. The screen (app/governance.tsx)
 * calls these and applies the results via taskStore actions.
 */
import { toLocalDateKey } from '@/utils/date';
import type { Task } from '@/types';

/** Parse a 'YYYY-MM-DD' key back into a local Date (midnight). */
function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Monday-based week bounds for the week containing `todayKey`, computed on
 * real calendar dates (not string arithmetic on the keys).
 */
export function weekBounds(todayKey: string): {
  startKey: string;
  endKey: string;
  nextWeekStartKey: string;
} {
  const today = parseDateKey(todayKey);
  const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(today, mondayOffset);

  return {
    startKey: toLocalDateKey(monday),
    endKey: toLocalDateKey(addDays(monday, 6)),
    nextWeekStartKey: toLocalDateKey(addDays(monday, 7)),
  };
}

/**
 * "No-use" tasks: still `todo` (i.e. never completed) with a `scheduledDate`
 * falling within [weekStartKey, weekEndKey] inclusive. These are the drop
 * candidates the Optimize step lists.
 */
export function findNoUseTasks(tasks: Task[], weekStartKey: string, weekEndKey: string): Task[] {
  return tasks.filter(
    (t) =>
      t.status === 'todo' &&
      !!t.scheduledDate &&
      t.scheduledDate >= weekStartKey &&
      t.scheduledDate <= weekEndKey,
  );
}

/**
 * `todo` tasks in the week not flagged as no-use. Under the current no-use
 * definition (any todo task in-week) this is always empty — the real
 * keep/drop split is user-driven in the wizard's Optimize step, which starts
 * from findNoUseTasks and lets the user toggle individual rows to "keep".
 * ponytail: kept as documented complement for symmetry/testability; not
 * exercised by app/governance.tsx today.
 */
export function findSurvivors(tasks: Task[], weekStartKey: string, weekEndKey: string): Task[] {
  const noUseIds = new Set(findNoUseTasks(tasks, weekStartKey, weekEndKey).map((t) => t.id));
  return tasks.filter(
    (t) =>
      t.status === 'todo' &&
      !!t.scheduledDate &&
      t.scheduledDate >= weekStartKey &&
      t.scheduledDate <= weekEndKey &&
      !noUseIds.has(t.id),
  );
}

/** Maps survivor task ids to a new scheduledDate (typically next week's start). */
export function planReschedule(
  taskIds: string[],
  targetDateKey: string,
): { id: string; scheduledDate: string }[] {
  return taskIds.map((id) => ({ id, scheduledDate: targetDateKey }));
}
