import { horizonDayIndex, preceptForDay } from '../horizon';
import type { Precept } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('horizonDayIndex', () => {
  it('returns 0 for the start instant itself', () => {
    expect(horizonDayIndex(1000, 1000)).toBe(0);
  });

  it('returns 0 for any time within the first day', () => {
    expect(horizonDayIndex(0, DAY_MS - 1)).toBe(0);
  });

  it('counts whole days elapsed', () => {
    expect(horizonDayIndex(0, DAY_MS * 3 + 500)).toBe(3);
  });

  it('never goes negative when now is before the start date', () => {
    expect(horizonDayIndex(DAY_MS * 10, 0)).toBe(0);
  });

  it('defaults now to Date.now() when omitted', () => {
    const start = Date.now() - DAY_MS * 5;
    expect(horizonDayIndex(start)).toBe(5);
  });
});

describe('preceptForDay', () => {
  const precepts: Precept[] = [
    { id: 'prc_1', order: 1, text: 'First precept.' },
    { id: 'prc_2', order: 2, text: 'Second precept.' },
    { id: 'prc_3', order: 3, text: 'Third precept.' },
  ];
  const fallback = ['Fallback A', 'Fallback B'];

  it('picks the precept matching the day index', () => {
    expect(preceptForDay(precepts, 0, fallback)).toBe('First precept.');
    expect(preceptForDay(precepts, 1, fallback)).toBe('Second precept.');
    expect(preceptForDay(precepts, 2, fallback)).toBe('Third precept.');
  });

  it('wraps around once the day index exceeds the precept count', () => {
    expect(preceptForDay(precepts, 3, fallback)).toBe('First precept.');
    expect(preceptForDay(precepts, 4, fallback)).toBe('Second precept.');
    expect(preceptForDay(precepts, 7, fallback)).toBe('Second precept.');
  });

  it('uses the fallback list (rotating) when precepts is empty', () => {
    expect(preceptForDay([], 0, fallback)).toBe('Fallback A');
    expect(preceptForDay([], 1, fallback)).toBe('Fallback B');
    expect(preceptForDay([], 2, fallback)).toBe('Fallback A');
  });
});
