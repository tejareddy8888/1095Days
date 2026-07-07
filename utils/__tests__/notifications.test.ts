import { scheduleTaskReminder, cancelTaskReminder } from '../notifications';
import notifee, { TriggerType } from '@notifee/react-native';

describe('notifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('scheduleTaskReminder', () => {
    it('does not schedule if reminderAt is missing or in the past', async () => {
      await scheduleTaskReminder({ id: 'task1', title: 'Task 1', status: 'todo', createdAt: 0, updatedAt: 0 });
      expect(notifee.createTriggerNotification).not.toHaveBeenCalled();

      await scheduleTaskReminder({ id: 'task1', title: 'Task 1', reminderAt: Date.now() - 10000, status: 'todo', createdAt: 0, updatedAt: 0 });
      expect(notifee.createTriggerNotification).not.toHaveBeenCalled();
    });

    it('schedules a notification for future reminderAt', async () => {
      const futureTime = Date.now() + 10000;
      await scheduleTaskReminder({ id: 'task1', title: 'Task 1', reminderAt: futureTime, status: 'todo', createdAt: 0, updatedAt: 0 });
      
      expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(1);
      expect(notifee.createTriggerNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'task-reminder-task1',
          title: 'Task Reminder',
        }),
        expect.objectContaining({
          type: TriggerType.TIMESTAMP,
          timestamp: futureTime,
        })
      );
    });
  });

  describe('cancelTaskReminder', () => {
    it('cancels the notification', async () => {
      await cancelTaskReminder('task1');
      expect(notifee.cancelNotification).toHaveBeenCalledWith('task-reminder-task1');
    });
  });
});
