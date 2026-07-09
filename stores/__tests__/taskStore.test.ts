import { useTaskStore } from '../taskStore';
import { scheduleTaskReminder, cancelTaskReminder } from '@/utils/notifications';

jest.mock('@/utils/notifications', () => ({
  scheduleTaskReminder: jest.fn(),
  cancelTaskReminder: jest.fn(),
  scheduleDailyGoalReminder: jest.fn(),
  cancelDailyGoalReminder: jest.fn(),
}));

describe('taskStore', () => {
  beforeEach(() => {
    useTaskStore.setState({ tasks: [], hydrated: true });
    jest.clearAllMocks();
  });

  it('schedules a reminder when creating a task with reminderAt', () => {
    const taskId = useTaskStore.getState().createTask({
      title: 'Test Task',
      reminderAt: 123456789,
    });
    
    expect(scheduleTaskReminder).toHaveBeenCalledTimes(1);
    expect(scheduleTaskReminder).toHaveBeenCalledWith(
      expect.objectContaining({ id: taskId, title: 'Test Task', reminderAt: 123456789 })
    );
  });

  it('schedules a reminder when updating a task with reminderAt', () => {
    const taskId = useTaskStore.getState().createTask({
      title: 'Test Task',
    });
    
    expect(scheduleTaskReminder).not.toHaveBeenCalled();

    useTaskStore.getState().updateTask(taskId, {
      reminderAt: 123456789,
    });

    expect(scheduleTaskReminder).toHaveBeenCalledTimes(1);
    expect(scheduleTaskReminder).toHaveBeenCalledWith(
      expect.objectContaining({ id: taskId, title: 'Test Task', reminderAt: 123456789 })
    );
  });

  it('cancels a reminder when clearing reminderAt', () => {
    const taskId = useTaskStore.getState().createTask({
      title: 'Test Task',
      reminderAt: 123456789,
    });
    
    expect(scheduleTaskReminder).toHaveBeenCalledTimes(1);

    useTaskStore.getState().updateTask(taskId, {
      reminderAt: null,
    });

    expect(cancelTaskReminder).toHaveBeenCalledTimes(1);
    expect(cancelTaskReminder).toHaveBeenCalledWith(taskId);
  });

  it('cancels a reminder when completing a task', () => {
    const taskId = useTaskStore.getState().createTask({
      title: 'Test Task',
      reminderAt: 123456789,
    });

    useTaskStore.getState().updateTask(taskId, {
      status: 'done',
    });

    expect(cancelTaskReminder).toHaveBeenCalledTimes(1);
    expect(cancelTaskReminder).toHaveBeenCalledWith(taskId);
  });

  it('reschedules a reminder when reverting a task from done to todo', () => {
    const taskId = useTaskStore.getState().createTask({
      title: 'Test Task',
      reminderAt: 123456789,
    });

    useTaskStore.getState().updateTask(taskId, {
      status: 'done',
    });

    expect(cancelTaskReminder).toHaveBeenCalledTimes(1);

    useTaskStore.getState().updateTask(taskId, {
      status: 'todo',
    });

    // Called once on create, once on reverting to todo
    expect(scheduleTaskReminder).toHaveBeenCalledTimes(2);
    expect(scheduleTaskReminder).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: taskId, status: 'todo' })
    );
  });

  describe('setTaskProgress', () => {
    it('sets progressPct and clamps between 0 and 100', () => {
      const taskId = useTaskStore.getState().createTask({ title: 'Task' });
      
      useTaskStore.getState().setTaskProgress(taskId, 50);
      expect(useTaskStore.getState().tasks[0].progressPct).toBe(50);
      
      useTaskStore.getState().setTaskProgress(taskId, 150);
      expect(useTaskStore.getState().tasks[0].progressPct).toBe(100);
      
      useTaskStore.getState().setTaskProgress(taskId, -20);
      expect(useTaskStore.getState().tasks[0].progressPct).toBe(0);
    });

    it('sets status to done and completedAt when progress reaches 100', () => {
      const taskId = useTaskStore.getState().createTask({ title: 'Task' });
      
      useTaskStore.getState().setTaskProgress(taskId, 100);
      
      const task = useTaskStore.getState().tasks[0];
      expect(task.progressPct).toBe(100);
      expect(task.status).toBe('done');
      expect(task.completedAt).toBeDefined();
    });

    it('reverts done task to todo and clears completedAt when progress drops below 100', () => {
      const taskId = useTaskStore.getState().createTask({ title: 'Task', reminderAt: 123456 });
      
      useTaskStore.getState().setTaskProgress(taskId, 100);
      expect(useTaskStore.getState().tasks[0].status).toBe('done');
      expect(cancelTaskReminder).toHaveBeenCalled();
      
      useTaskStore.getState().setTaskProgress(taskId, 80);
      
      const task = useTaskStore.getState().tasks[0];
      expect(task.progressPct).toBe(80);
      expect(task.status).toBe('todo');
      expect(task.completedAt).toBeUndefined();
      
      expect(scheduleTaskReminder).toHaveBeenCalledTimes(2); // Once on create, once on revert
    });
  });
});
