import { Precept } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days elapsed since horizonStartDate, floored at 0 (never negative). */
export function horizonDayIndex(horizonStartDate: number, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - horizonStartDate) / DAY_MS));
}

/**
 * Rotates through `precepts` by day index, wrapping around. Falls back to
 * rotating through `fallback` strings when `precepts` is empty.
 */
export function preceptForDay(precepts: Precept[], dayIndex: number, fallback: string[]): string {
  if (precepts.length === 0) {
    return fallback[dayIndex % fallback.length];
  }
  return precepts[dayIndex % precepts.length].text;
}
