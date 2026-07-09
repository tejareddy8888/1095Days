import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

import { GlobalCaptureBar } from '../GlobalCaptureBar';
import { InboxList } from '../InboxList';
import { TaskDetailSheet } from '../TaskDetailSheet';
import { useCaptureStore } from '@/stores/captureStore';
import { useTaskStore } from '@/stores/taskStore';



// Mock the stores
jest.mock('@/stores/captureStore', () => ({
  useCaptureStore: jest.fn(),
}));

jest.mock('@/stores/taskStore', () => ({
  useTaskStore: jest.fn(),
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: (props: any) => null,
}));

describe('Tasks Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GlobalCaptureBar', () => {
    it('calls addCapture on submit', () => {
      const addCaptureMock = jest.fn();
      (useCaptureStore as unknown as jest.Mock).mockImplementation((selector) => {
        return selector({ addCapture: addCaptureMock });
      });

      const { getByPlaceholderText } = render(<GlobalCaptureBar />);
      
      const input = getByPlaceholderText('Capture a thought...');
      fireEvent.changeText(input, 'New capture');
      fireEvent(input, 'submitEditing');

      expect(addCaptureMock).toHaveBeenCalledWith('New capture');
    });
  });

  describe('InboxList', () => {
    it('renders captures and opens modal', () => {
      const captures = [
        { id: '1', text: 'Inbox item 1', processed: false },
        { id: '2', text: 'Inbox item 2', processed: false },
      ];
      
      (useCaptureStore as unknown as jest.Mock).mockImplementation((selector) => {
        return selector({ captures });
      });

      (useTaskStore as unknown as jest.Mock).mockImplementation((selector) => {
        return selector({ tasks: [] });
      });

      const { getByText } = render(<InboxList />);
      
      expect(getByText('Inbox (2)')).toBeTruthy();
      expect(getByText('Inbox item 1')).toBeTruthy();
      expect(getByText('Inbox item 2')).toBeTruthy();
    });
  });
  
  describe('TaskDetailSheet', () => {
    it('populates fields from capture and saves as task', () => {
      const capture = { id: 'cap1', text: 'Captured task', processed: false };
      const createTaskMock = jest.fn().mockReturnValue('task1');
      const updateTaskMock = jest.fn();
      const markProcessedMock = jest.fn();
      const onCloseMock = jest.fn();
      
      (useTaskStore as unknown as jest.Mock).mockImplementation((selector) => {
        return selector({
          tasks: [],
          createTask: createTaskMock,
          updateTask: updateTaskMock,
        });
      });
      
      (useCaptureStore as unknown as jest.Mock).mockImplementation((selector) => {
        return selector({
          markProcessed: markProcessedMock,
        });
      });
      
      const { getByDisplayValue, getByText, getByPlaceholderText } = render(
        <TaskDetailSheet capture={capture as any} onClose={onCloseMock} />
      );
      
      expect(getByDisplayValue('Captured task')).toBeTruthy();
      
      fireEvent.changeText(getByPlaceholderText('Additional details...'), 'Some notes');
      fireEvent.changeText(getByPlaceholderText('YYYY-MM-DD'), '2026-07-08');
      fireEvent.changeText(getByPlaceholderText('e.g. 30'), '45');
      fireEvent.changeText(getByPlaceholderText('e.g. 1718000000000'), '1718000000000');

      fireEvent.press(getByText('Convert to Task'));
      
      expect(createTaskMock).toHaveBeenCalledWith({
        title: 'Captured task',
        notes: 'Some notes',
        goalId: null,
        scheduledDate: '2026-07-08',
        estimateMin: 45,
        reminderAt: 1718000000000,
      });
      expect(markProcessedMock).toHaveBeenCalledWith('cap1', 'task1');
      expect(updateTaskMock).not.toHaveBeenCalled();
      expect(onCloseMock).toHaveBeenCalled();
    });
  });
});
