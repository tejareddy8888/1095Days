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
});
