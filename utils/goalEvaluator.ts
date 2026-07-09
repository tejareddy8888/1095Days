import { useGoalStore } from '@/stores/goalStore';
import { useTaskStore } from '@/stores/taskStore';
import { toLocalDateKey } from '@/utils/date';

export function evaluateDailyGoals(): boolean {
  const goals = useGoalStore.getState().goals.filter(g => g.scope === 'daily' && g.status === 'active');
  const tasks = useTaskStore.getState().tasks;
  const today = toLocalDateKey(new Date());

  if (goals.length === 0) return true; // No daily goals to track

  let allCompleted = true;

  for (const goal of goals) {
    const linkedTasks = tasks.filter(t => t.goalId === goal.id && t.scheduledDate === today && t.status !== 'dropped');
    const completedTasks = linkedTasks.filter(t => t.status === 'done');
    
    if (linkedTasks.length === 0 || completedTasks.length === 0) {
      allCompleted = false;
      break;
    }
  }

  return allCompleted;
}
