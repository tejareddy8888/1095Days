import { create } from 'zustand';

interface UIStore {
  selectedTaskIdForTimeline: string | null;
  setSelectedTaskIdForTimeline: (id: string | null) => void;
}

export const useUIStore = create<UIStore>((set) => ({
  selectedTaskIdForTimeline: null,
  setSelectedTaskIdForTimeline: (id) => set({ selectedTaskIdForTimeline: id }),
}));
