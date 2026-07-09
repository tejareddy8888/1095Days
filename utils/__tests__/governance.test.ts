import { weekBounds, findNoUseTasks, findSurvivors, planReschedule } from '../governance';
import type { Task } from '@/types';

function task(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: 'test task',
    status: 'todo',
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

describe('weekBounds', () => {
  it('finds Monday start / Sunday end for a mid-week day', () => {
    // 2026-03-04 is a Wednesday -> week is Mon 03-02 .. Sun 03-08
    expect(weekBounds('2026-03-04')).toEqual({
      startKey: '2026-03-02',
      endKey: '2026-03-08',
      nextWeekStartKey: '2026-03-09',
    });
  });

  it('treats Monday itself as the week start', () => {
    expect(weekBounds('2026-03-02')).toEqual({
      startKey: '2026-03-02',
      endKey: '2026-03-08',
      nextWeekStartKey: '2026-03-09',
    });
  });

  it('crosses a month boundary: a Sunday in early March maps back to a late-Feb Monday', () => {
    // 2026-03-01 is a Sunday -> its week started Mon 2026-02-23
    expect(weekBounds('2026-03-01')).toEqual({
      startKey: '2026-02-23',
      endKey: '2026-03-01',
      nextWeekStartKey: '2026-03-02',
    });
  });
});

describe('findNoUseTasks', () => {
  const startKey = '2026-03-02';
  const endKey = '2026-03-08';

  it('includes an in-week todo task', () => {
    const t = task({ id: 'a', status: 'todo', scheduledDate: '2026-03-05' });
    expect(findNoUseTasks([t], startKey, endKey)).toEqual([t]);
  });

  it('excludes done and dropped tasks', () => {
    const done = task({ id: 'b', status: 'done', scheduledDate: '2026-03-05' });
    const dropped = task({ id: 'c', status: 'dropped', scheduledDate: '2026-03-05' });
    expect(findNoUseTasks([done, dropped], startKey, endKey)).toEqual([]);
  });

  it('excludes tasks scheduled outside the week', () => {
    const before = task({ id: 'd', status: 'todo', scheduledDate: '2026-03-01' });
    const after = task({ id: 'e', status: 'todo', scheduledDate: '2026-03-09' });
    expect(findNoUseTasks([before, after], startKey, endKey)).toEqual([]);
  });

  it('excludes tasks with no scheduledDate', () => {
    const unscheduled = task({ id: 'f', status: 'todo' });
    expect(findNoUseTasks([unscheduled], startKey, endKey)).toEqual([]);
  });
});

describe('findSurvivors', () => {
  it('is always empty under the current no-use definition (documented complement)', () => {
    const tasks = [
      task({ id: 'a', status: 'todo', scheduledDate: '2026-03-05' }),
      task({ id: 'b', status: 'done', scheduledDate: '2026-03-05' }),
    ];
    expect(findSurvivors(tasks, '2026-03-02', '2026-03-08')).toEqual([]);
  });
});

describe('planReschedule', () => {
  it('maps ids to the target date', () => {
    expect(planReschedule(['a', 'b'], '2026-03-09')).toEqual([
      { id: 'a', scheduledDate: '2026-03-09' },
      { id: 'b', scheduledDate: '2026-03-09' },
    ]);
  });

  it('returns an empty array for no ids', () => {
    expect(planReschedule([], '2026-03-09')).toEqual([]);
  });
});
