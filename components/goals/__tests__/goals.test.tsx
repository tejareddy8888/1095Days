import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { GoalList } from '../GoalList';
import { GoalEditor } from '../GoalEditor';
import { useGoalStore } from '@/stores/goalStore';
import { useIdentityStore } from '@/stores/identityStore';
import { Alert } from 'react-native';

jest.mock('@/stores/goalStore');
jest.mock('@/stores/identityStore');
jest.mock('@/hooks/useGoalProgress', () => ({
  useGoalProgress: () => 0.5,
}));

jest.mock('react-native', () => {
  const reactNative = jest.requireActual('react-native');
  return new Proxy(reactNative, {
    get: (target, prop) => {
      if (prop === 'Alert') return { alert: jest.fn() };
      return target[prop];
    }
  });
});

describe('Goals Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useIdentityStore as unknown as jest.Mock).mockImplementation((selector) => {
      const state = { northStar: { pillars: [{ id: 'p1', name: 'Health' }] } };
      return selector ? selector(state) : state;
    });
  });

  describe('GoalList', () => {
    it('renders goals by scope and calls onEditGoal when pressed', () => {
      const mockGoals = [
        { id: 'g1', title: 'Monthly Goal 1', scope: 'monthly', status: 'active', pillarId: 'p1', periodStart: '2023-01-01', periodEnd: '2023-01-31' },
        { id: 'g2', title: 'Weekly Goal 1', scope: 'weekly', status: 'active', pillarId: 'p1', periodStart: '2023-01-01', periodEnd: '2023-01-07' },
      ];
      
      (useGoalStore as unknown as jest.Mock).mockImplementation((selector) => {
        const state = { goals: mockGoals };
        return selector ? selector(state) : state;
      });
      
      const onEditGoal = jest.fn();
      const { getByText } = render(<GoalList onEditGoal={onEditGoal} />);
      
      expect(getByText('Monthly Goals')).toBeTruthy();
      expect(getByText('Monthly Goal 1')).toBeTruthy();
      expect(getByText('Weekly Goals')).toBeTruthy();
      expect(getByText('Weekly Goal 1')).toBeTruthy();
      
      fireEvent.press(getByText('Monthly Goal 1'));
      expect(onEditGoal).toHaveBeenCalledWith('g1');
    });

    it('renders empty state when no active goals', () => {
      (useGoalStore as unknown as jest.Mock).mockImplementation((selector) => {
        const state = { goals: [] };
        return selector ? selector(state) : state;
      });
      
      const { getByText } = render(<GoalList onEditGoal={jest.fn()} />);
      expect(getByText('No active goals. Tap + to create one.')).toBeTruthy();
    });
  });

  describe('GoalEditor', () => {
    it('calls updateGoal when goalId is provided', () => {
      const mockUpdate = jest.fn();
      (useGoalStore as unknown as jest.Mock).mockImplementation((selector) => {
        const state = {
          goals: [{ id: 'g1', title: 'Goal 1', scope: 'monthly', status: 'active', pillarId: 'p1', periodStart: '2023-01-01', periodEnd: '2023-01-31' }],
          updateGoal: mockUpdate,
        };
        return selector ? selector(state) : state;
      });

      const { getByDisplayValue, getByText } = render(<GoalEditor visible={true} goalId="g1" onClose={jest.fn()} />);
      
      expect(getByDisplayValue('Goal 1')).toBeTruthy();
      
      fireEvent.press(getByText('Update Goal'));
      expect(mockUpdate).toHaveBeenCalledWith('g1', expect.objectContaining({
        title: 'Goal 1'
      }));
    });
  });
});
