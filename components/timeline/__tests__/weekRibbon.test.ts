import { getWeekWindow } from '../WeekRibbon';
import { toLocalDateKey } from '../../../utils/date';

describe('week-window computation', () => {
  it('returns Monday to Sunday for a mid-week date (Wednesday)', () => {
    const wednesday = new Date('2026-07-08T12:00:00Z');
    const week = getWeekWindow(wednesday);
    expect(week.length).toBe(7);
    expect(toLocalDateKey(week[0])).toBe('2026-07-06'); // Monday
    expect(toLocalDateKey(week[6])).toBe('2026-07-12'); // Sunday
  });

  it('returns Monday to Sunday for a Sunday', () => {
    const sunday = new Date('2026-07-12T12:00:00Z');
    const week = getWeekWindow(sunday);
    expect(toLocalDateKey(week[0])).toBe('2026-07-06'); // Monday
    expect(toLocalDateKey(week[6])).toBe('2026-07-12'); // Sunday
  });

  it('returns Monday to Sunday for a Monday', () => {
    const monday = new Date('2026-07-06T12:00:00Z');
    const week = getWeekWindow(monday);
    expect(toLocalDateKey(week[0])).toBe('2026-07-06'); // Monday
    expect(toLocalDateKey(week[6])).toBe('2026-07-12'); // Sunday
  });
});
