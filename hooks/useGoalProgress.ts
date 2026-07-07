import { useTaskStore } from '@/stores/taskStore';

export function useGoalProgress(goalId: string): number {
  const tasks = useTaskStore(state => state.tasks);
  const linkedTasks = tasks.filter((t) => t.goalId === goalId && t.status !== 'dropped');
  if (linkedTasks.length === 0) return 0;
  
  const completedTasks = linkedTasks.filter((t) => t.status === 'done');
  return completedTasks.length / linkedTasks.length;
}
