import { useTaskStore } from '@/stores/taskStore';
import { useIdentityStore } from '@/stores/identityStore';
import { toLocalDateKey } from '@/utils/date';

export function evaluateDailyStreak() {
  const { currentStreak, streakWarningCount, lastEvaluatedDate, updateStreak } = useIdentityStore.getState();
  const today = toLocalDateKey(new Date());

  if (lastEvaluatedDate === today) return;

  if (!lastEvaluatedDate) {
    updateStreak(1, 0, today);
    return;
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterdayDate);

  const lastDate = new Date(lastEvaluatedDate);
  const missedDays = Math.max(0, Math.floor((yesterdayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)));

  const tasks = useTaskStore.getState().tasks;
  const yesterdayTasks = tasks.filter(t => t.scheduledDate === yesterdayKey && t.status !== 'dropped');
  const completedYesterday = yesterdayTasks.filter(t => t.status === 'done');
  
  const completionRate = yesterdayTasks.length > 0 ? completedYesterday.length / yesterdayTasks.length : 0;
  const activeTaskAdded = completedYesterday.length > 0; // Simple approximation for now
  
  const isWin = completionRate >= 0.5 || activeTaskAdded;

  let newStreak = currentStreak;
  let newWarnings = streakWarningCount;

  if (missedDays > 0) {
    newWarnings += missedDays;
  }

  if (isWin) {
    newStreak += 1;
    newWarnings = 0;
  } else {
    newWarnings += 1;
  }

  if (newWarnings > 2) {
    newStreak = 0;
    newWarnings = 0;
  }

  updateStreak(newStreak, newWarnings, today);
}
