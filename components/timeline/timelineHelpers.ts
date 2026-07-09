import { TimeBlock } from '@/types';

export interface TimeGap {
  startMin: number;
  endMin: number;
  duration: number;
}

export function computeGaps(blocks: TimeBlock[], minGap: number = 45): TimeGap[] {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin);
  const gaps: TimeGap[] = [];
  let currentEnd = 0;
  for (const block of sorted) {
    if (block.startMin > currentEnd) {
      const duration = block.startMin - currentEnd;
      if (duration >= minGap) {
        gaps.push({ startMin: currentEnd, endMin: block.startMin, duration });
      }
    }
    currentEnd = Math.max(currentEnd, block.endMin);
  }
  if (1440 > currentEnd) {
    const duration = 1440 - currentEnd;
    if (duration >= minGap) {
      gaps.push({ startMin: currentEnd, endMin: 1440, duration });
    }
  }
  return gaps;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) {
    return m > 0 ? h + 'h ' + m + 'm' : h + 'h';
  }
  return m + ' min';
}

export function formatTimeRange(startMin: number, endMin: number): string {
  const formatTime = (m: number) => {
    const h = Math.floor(m / 60).toString().padStart(2, '0');
    const min = (m % 60).toString().padStart(2, '0');
    return h + ':' + min;
  };
  return formatTime(startMin) + ' – ' + formatTime(endMin);
}

export function nowLineTop(minuteOfDay: number, hourHeight: number = 60): number {
  return (minuteOfDay / 60) * hourHeight;
}
