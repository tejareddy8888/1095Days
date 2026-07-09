import {
  deepWorkHours,
  deepWorkHoursByDay,
  goalCompletionRate,
  currentStreak,
  longestStreak,
  activeDayKeys,
} from '../metrics';
import type { DeepWorkSession, Goal } from '@/types';

function session(overrides: Partial<DeepWorkSession>): DeepWorkSession {
  return {
    id: 'dw_test',
    startedAt: 0,
    durationSeconds: 0,
    status: 'completed',
    updatedAt: 0,
    ...overrides,
  };
}

function goal(overrides: Partial<Goal>): Goal {
  return {
    id: 'goal_test',
    title: 'test goal',
    scope: 'weekly',
    periodStart: '2024-01-01',
    periodEnd: '2024-01-07',
    status: 'active',
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

const day15_9am = new Date(2024, 0, 15, 9).getTime();
const day15_2pm = new Date(2024, 0, 15, 14).getTime();
const day16_9am = new Date(2024, 0, 16, 9).getTime();
const day16_midnight = new Date(2024, 0, 16, 0).getTime();

const sessions: DeepWorkSession[] = [
  session({ id: 'dw1', endedAt: day15_9am, durationSeconds: 3600 }), // 1.0h, day 15
  session({ id: 'dw2', endedAt: day15_2pm, durationSeconds: 1800 }), // 0.5h, day 15
  session({ id: 'dw3', endedAt: day16_9am, durationSeconds: 900 }), // 0.25h, day 16
  session({ id: 'dw4', status: 'active', endedAt: undefined, durationSeconds: 0 }), // in progress, excluded
];

describe('deepWorkHours', () => {
  it('sums durationSeconds across completed sessions, excluding an in-progress one', () => {
    // (3600 + 1800 + 900) / 3600 = 1.75 -> rounds to 1.8
    expect(deepWorkHours(sessions)).toBeCloseTo(1.8, 5);
  });

  it('filters to sessions ending at or after sinceMs', () => {
    // only dw3 (day16) qualifies: 900 / 3600 = 0.25 -> rounds to 0.3
    expect(deepWorkHours(sessions, day16_midnight)).toBeCloseTo(0.3, 5);
  });

  it('returns 0 for no sessions', () => {
    expect(deepWorkHours([])).toBe(0);
  });
});

describe('deepWorkHoursByDay', () => {
  it('buckets completed sessions by local calendar day of endedAt', () => {
    const byDay = deepWorkHoursByDay(sessions);
    expect(byDay['2024-01-15']).toBeCloseTo(1.5, 5); // dw1 + dw2 = 5400s
    expect(byDay['2024-01-16']).toBeCloseTo(0.3, 5); // dw3 = 900s -> rounds to 0.3
    expect(Object.keys(byDay).sort()).toEqual(['2024-01-15', '2024-01-16']);
  });
});

describe('goalCompletionRate', () => {
  it('computes % done out of non-dropped goals', () => {
    const goals = [
      goal({ status: 'done' }),
      goal({ status: 'done' }),
      goal({ status: 'active' }),
      goal({ status: 'dropped' }), // excluded from denominator
    ];
    // done=2, eligible=3 -> 66.666...%
    expect(goalCompletionRate(goals)).toBeCloseTo(66.667, 2);
  });

  it('returns 0 when every goal is dropped', () => {
    const goals = [goal({ status: 'dropped' }), goal({ status: 'dropped' })];
    expect(goalCompletionRate(goals)).toBe(0);
  });

  it('returns 0 for an empty list', () => {
    expect(goalCompletionRate([])).toBe(0);
  });
});

describe('currentStreak', () => {
  it('counts back from yesterday when today is not yet logged', () => {
    const dateKeys = ['2024-01-13', '2024-01-14', '2024-01-15'];
    expect(currentStreak(dateKeys, '2024-01-16')).toBe(3);
  });

  it('counts back from today when today is logged', () => {
    const dateKeys = ['2024-01-15', '2024-01-16'];
    expect(currentStreak(dateKeys, '2024-01-16')).toBe(2);
  });

  it('stops at a gap', () => {
    const dateKeys = ['2024-01-10', '2024-01-14', '2024-01-15'];
    expect(currentStreak(dateKeys, '2024-01-15')).toBe(2); // 15, 14 -> 13 missing
  });

  it('returns 0 when neither today nor yesterday is logged', () => {
    const dateKeys = ['2024-01-10'];
    expect(currentStreak(dateKeys, '2024-01-16')).toBe(0);
  });
});

describe('longestStreak', () => {
  it('finds the longest run across a gap, ignoring duplicates', () => {
    const dateKeys = [
      '2024-01-10',
      '2024-01-11',
      '2024-01-11', // duplicate
      '2024-01-12',
      '2024-01-15',
      '2024-01-16',
    ];
    expect(longestStreak(dateKeys)).toBe(3); // 10,11,12
  });

  it('returns 0 for an empty list', () => {
    expect(longestStreak([])).toBe(0);
  });
});

describe('activeDayKeys', () => {
  it('dedupes to unique local day keys from date or endedAt timestamps', () => {
    const items = [
      { endedAt: day15_9am },
      { date: day15_2pm }, // same calendar day as above, different field
      { endedAt: day16_9am },
      {}, // no timestamp -> ignored
    ];
    expect(activeDayKeys(items).sort()).toEqual(['2024-01-15', '2024-01-16']);
  });
});
