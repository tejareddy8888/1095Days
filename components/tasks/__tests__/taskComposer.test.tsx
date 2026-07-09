import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { TaskComposerSheet, computeFreeWindow } from '../TaskComposerSheet';
import { useTaskStore } from '@/stores/taskStore';
import { useTimelineStore } from '@/stores/timelineStore';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: (props: any) => null,
}));

describe('TaskComposerSheet', () => {
  beforeEach(() => {
    // Reset Zustand stores
    useTaskStore.setState({ tasks: [] });
    useTimelineStore.setState({ blocks: [] });
  });

  describe('Pure functions', () => {
    it('computes free window correctly', () => {
      // Empty day
      expect(computeFreeWindow([], 600)).toEqual({ start: 0, end: 1440 });

      // Blocks at 540-600 and 720-780, target 630
      const blocks = [
        { id: 'b1', startMin: 540, endMin: 600, label: 'Block 1', type: 'shallow', taskIds: [], date: '2026-07-09', createdAt: 0, updatedAt: 0 },
        { id: 'b2', startMin: 720, endMin: 780, label: 'Block 2', type: 'shallow', taskIds: [], date: '2026-07-09', createdAt: 0, updatedAt: 0 },
      ];
      expect(computeFreeWindow(blocks, 630)).toEqual({ start: 600, end: 720 });

      // Overlap
      expect(computeFreeWindow(blocks, 550)).toEqual({ overlap: 'Block 1' });
    });
  });

  describe('Component', () => {
    it('renders and saves a timed task with linked block', () => {
      const onSavedMock = jest.fn();
      const onCloseMock = jest.fn();

      console.log('TaskComposerSheet:', typeof TaskComposerSheet);
      const { getByPlaceholderText, getByText } = render(
        <TaskComposerSheet visible={true} date="2026-07-10" initialStartMin={780} onClose={onCloseMock} onSaved={onSavedMock} />
      );

      // Input title
      const input = getByPlaceholderText('What will you do?');
      fireEvent.changeText(input, 'Write code');

      // Click Add Task
      fireEvent.press(getByText('Add Task'));

      // Check stores
      const tasks = useTaskStore.getState().tasks;
      expect(tasks).toHaveLength(1);
      expect(tasks[0].title).toBe('Write code');
      expect(tasks[0].scheduledDate).toBe('2026-07-10');
      expect(tasks[0].allDay).toBe(false);

      const blocks = useTimelineStore.getState().blocks;
      expect(blocks).toHaveLength(1);
      expect(blocks[0].date).toBe('2026-07-10');
      expect(blocks[0].startMin).toBe(780);
      expect(blocks[0].endMin).toBe(840); // 60 min default
      expect(blocks[0].taskIds).toContain(tasks[0].id);

      expect(onSavedMock).toHaveBeenCalledWith({
        taskId: tasks[0].id,
        blockId: blocks[0].id,
        startMin: 780,
        allDay: false
      });
      expect(onCloseMock).toHaveBeenCalled();
    });

    it('reminder math is correct for 15m before', () => {
      const onSavedMock = jest.fn();
      const onCloseMock = jest.fn();

      const { getByPlaceholderText, getByText } = render(
        <TaskComposerSheet visible={true} date="2026-07-10" initialStartMin={780} onClose={onCloseMock} onSaved={onSavedMock} />
      ); // 780 min = 13:00

      fireEvent.changeText(getByPlaceholderText('What will you do?'), 'Test reminder');
      fireEvent.press(getByText('15m before'));
      fireEvent.press(getByText('Add Task'));

      const tasks = useTaskStore.getState().tasks;
      expect(tasks).toHaveLength(1);
      
      const expectedDate = new Date(2026, 6, 10, 12, 45).getTime(); // month is 0-indexed, so 6 is July. 13:00 - 15m = 12:45.
      expect(tasks[0].reminderAt).toBe(expectedDate);
    });
  });
});
