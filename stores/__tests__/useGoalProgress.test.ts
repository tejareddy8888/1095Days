import { renderHook } from '@testing-library/react-native';
import { useGoalProgress } from '@/hooks/useGoalProgress';
import { useTaskStore } from '@/stores/taskStore';

describe('useGoalProgress', () => {
  beforeEach(() => {
    useTaskStore.setState({ tasks: [] });
  });

  it('returns 0 when there are no tasks', () => {
    const { result } = renderHook(() => useGoalProgress('g1'));
    expect(result.current).toBe(0);
  });

  it('calculates progress correctly for completed tasks', () => {
    useTaskStore.setState({
      tasks: [
        { id: 't1', goalId: 'g1', status: 'done' },
        { id: 't2', goalId: 'g1', status: 'todo' },
        { id: 't3', goalId: 'g2', status: 'done' }, // different goal
        { id: 't4', goalId: 'g1', status: 'dropped' }, // dropped, shouldn't count
      ] as any
    });

    const { result } = renderHook(() => useGoalProgress('g1'));
    expect(result.current).toBe(0.5); // 1 done out of 2 valid (done + todo)
  });
});
