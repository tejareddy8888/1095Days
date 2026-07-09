import { ResistanceTag } from '@/types';

export interface JournalPrompt {
  id: string;
  text: string;
}

/** Seeded reflection / shadow-work prompts for the evening journal entry flow. */
export const JOURNAL_PROMPTS: JournalPrompt[] = [
  { id: 'jp_1', text: 'What did you avoid today, and why?' },
  { id: 'jp_2', text: 'Where did resistance show up — in your body, your excuses, your silence?' },
  { id: 'jp_3', text: 'What emotion did you not let yourself feel?' },
  { id: 'jp_4', text: 'What would you have done differently if no one was watching?' },
  { id: 'jp_5', text: 'What pattern repeated itself today?' },
  { id: 'jp_6', text: 'What are you pretending not to know?' },
  { id: 'jp_7', text: 'Where did you perform instead of being real?' },
  { id: 'jp_8', text: 'What small thing deserves more credit than you gave it?' },
];

/** All resistance tags, in the order they're offered as chips. */
export const RESISTANCE_TAGS: ResistanceTag[] = ['none', 'avoidance', 'fear', 'distraction', 'fatigue', 'doubt'];

export const RESISTANCE_LABELS: Record<ResistanceTag, string> = {
  none: 'None',
  avoidance: 'Avoidance',
  fear: 'Fear',
  distraction: 'Distraction',
  fatigue: 'Fatigue',
  doubt: 'Doubt',
};
