// Heart-rate zone resolution (Karvonen / HR-reserve), shared by the live
// readouts so the BPM hero, the live chip, and any zone visual agree.
import { colors } from '@/constants/theme';

export interface HrProfile {
  age?: number;
  restingHeartRate?: number;
  maxHeartRate?: number;
}

export interface HrZone {
  /** 1..5, or 0 when there is no signal. */
  index: number;
  color: string;
  label: string;
  /** %HRR (Karvonen) of the current beat, 0..100+. */
  percent: number;
}

export const HR_ZONE_COLORS = [
  colors.hrZone1,
  colors.hrZone2,
  colors.hrZone3,
  colors.hrZone4,
  colors.hrZone5,
] as const;

export const HR_ZONE_LABELS = ['Warmup', 'Fat Burn', 'Aerobic', 'Anaerobic', 'Peak'] as const;

/**
 * Resolve the live HR zone for a given heart rate using HR-reserve (Karvonen)
 * when a resting HR is known, falling back to %max otherwise.
 */
export function getHrZone(heartRate: number, profile: HrProfile): HrZone {
  if (!heartRate || heartRate <= 0) {
    return { index: 0, color: colors.textTertiary, label: '---', percent: 0 };
  }

  const age = profile.age || 30;
  const rhr = profile.restingHeartRate || 60;
  const maxHR = profile.maxHeartRate || 220 - age;
  const hrr = maxHR - rhr;
  const intensity = hrr > 0 ? (heartRate - rhr) / hrr : heartRate / maxHR;
  const percent = Math.max(0, intensity * 100);

  let index: number;
  if (percent < 50) index = 1;
  else if (percent < 60) index = 2;
  else if (percent < 70) index = 3;
  else if (percent < 80) index = 4;
  else index = 5;

  return {
    index,
    color: HR_ZONE_COLORS[index - 1],
    label: HR_ZONE_LABELS[index - 1],
    percent,
  };
}
