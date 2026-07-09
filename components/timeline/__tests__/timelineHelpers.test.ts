import { computeGaps, formatDuration, formatTimeRange, nowLineTop } from '../timelineHelpers';
import { TimeBlock } from '@/types';

describe('timelineHelpers', () => {
  describe('computeGaps', () => {
    it('returns empty array if blocks cover the whole day', () => {
      const blocks: TimeBlock[] = [
        { id: '1', date: '2023-01-01', startMin: 0, endMin: 1440, label: 'All day', type: 'deep', taskIds: [], createdAt: 0, updatedAt: 0 }
      ];
      expect(computeGaps(blocks)).toEqual([]);
    });
    it('returns a gap at the beginning if blocks start later', () => {
      const blocks: TimeBlock[] = [
        { id: '1', date: '2023-01-01', startMin: 60, endMin: 1440, label: 'Later', type: 'deep', taskIds: [], createdAt: 0, updatedAt: 0 }
      ];
      const gaps = computeGaps(blocks);
      expect(gaps).toHaveLength(1);
      expect(gaps[0]).toEqual({ startMin: 0, endMin: 60, duration: 60 });
    });
    it('returns a gap at the end if blocks end earlier', () => {
      const blocks: TimeBlock[] = [
        { id: '1', date: '2023-01-01', startMin: 0, endMin: 1300, label: 'Earlier', type: 'deep', taskIds: [], createdAt: 0, updatedAt: 0 }
      ];
      const gaps = computeGaps(blocks);
      expect(gaps).toHaveLength(1);
      expect(gaps[0]).toEqual({ startMin: 1300, endMin: 1440, duration: 140 });
    });
    it('returns multiple gaps between blocks and handles minGap', () => {
      const blocks: TimeBlock[] = [
        { id: '1', date: '2023-01-01', startMin: 60, endMin: 120, label: '', type: 'deep', taskIds: [], createdAt: 0, updatedAt: 0 },
        { id: '2', date: '2023-01-01', startMin: 150, endMin: 200, label: '', type: 'deep', taskIds: [], createdAt: 0, updatedAt: 0 },
        { id: '3', date: '2023-01-01', startMin: 300, endMin: 400, label: '', type: 'deep', taskIds: [], createdAt: 0, updatedAt: 0 },
      ];
      const gaps = computeGaps(blocks, 45);
      expect(gaps).toEqual([
        { startMin: 0, endMin: 60, duration: 60 },
        { startMin: 200, endMin: 300, duration: 100 },
        { startMin: 400, endMin: 1440, duration: 1040 }
      ]);
    });
  });
  describe('formatDuration', () => {
    it('formats minutes < 60', () => {
      expect(formatDuration(45)).toBe('45 min');
    });
    it('formats exact hours', () => {
      expect(formatDuration(120)).toBe('2h');
    });
  });
  describe('formatTimeRange', () => {
    it('formats time range nicely', () => {
      expect(formatTimeRange(585, 630)).toBe('09:45 – 10:30');
    });
  });
  describe('nowLineTop', () => {
    it('calculates the correct vertical offset', () => {
      expect(nowLineTop(0)).toBe(0);
      expect(nowLineTop(60)).toBe(60);
      expect(nowLineTop(90)).toBe(90);
      expect(nowLineTop(1440)).toBe(1440);
    });
    it('supports custom hourHeight', () => {
      expect(nowLineTop(60, 100)).toBe(100);
      expect(nowLineTop(90, 100)).toBe(150);
    });
  });
});
