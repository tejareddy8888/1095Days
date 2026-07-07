/**
 * Template store — manages user-created workout routines.
 *
 * Persisted to AsyncStorage via Zustand.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Template } from '@/types';
import { useSyncStore, registerPullHandler } from './syncStore';

// Seed data representing a basic PPL routine
const seedTemplates: Template[] = [
  {
    id: 'tpl_push_day',
    name: 'Push Day (Chest, Shoulders, Triceps)',
    createdAt: Date.now() - 1000000,
    updatedAt: Date.now() - 1000000,
    exercises: [
      { exerciseId: 'Barbell_Bench_Press_-_Medium_Grip', order: 0, defaultSets: 3, defaultReps: 8 },
      { exerciseId: 'Standing_Military_Press', order: 1, defaultSets: 3, defaultReps: 8 },
      { exerciseId: 'Incline_Dumbbell_Press', order: 2, defaultSets: 3, defaultReps: 10 },
      { exerciseId: 'Side_Lateral_Raise', order: 3, defaultSets: 3, defaultReps: 15 },
      { exerciseId: 'Triceps_Pushdown', order: 4, defaultSets: 3, defaultReps: 12 },
    ],
  },
  {
    id: 'tpl_pull_day',
    name: 'Pull Day (Back, Biceps)',
    createdAt: Date.now() - 800000,
    updatedAt: Date.now() - 800000,
    exercises: [
      { exerciseId: 'Barbell_Deadlift', order: 0, defaultSets: 1, defaultReps: 5 },
      { exerciseId: 'Pullups', order: 1, defaultSets: 3, defaultReps: 8 },
      { exerciseId: 'Bent_Over_Barbell_Row', order: 2, defaultSets: 3, defaultReps: 8 },
      { exerciseId: 'Face_Pull', order: 3, defaultSets: 3, defaultReps: 15 },
      { exerciseId: 'Barbell_Curl', order: 4, defaultSets: 3, defaultReps: 10 },
    ],
  },
  {
    id: 'tpl_leg_day',
    name: 'Leg Day (Quads, Hams, Calves)',
    createdAt: Date.now() - 600000,
    updatedAt: Date.now() - 600000,
    exercises: [
      { exerciseId: 'Barbell_Squat', order: 0, defaultSets: 3, defaultReps: 5 },
      { exerciseId: 'Leg_Press', order: 1, defaultSets: 3, defaultReps: 10 },
      { exerciseId: 'Romanian_Deadlift', order: 2, defaultSets: 3, defaultReps: 8 },
      { exerciseId: 'Leg_Extensions', order: 3, defaultSets: 3, defaultReps: 12 },
      { exerciseId: 'Standing_Calf_Raises', order: 4, defaultSets: 4, defaultReps: 15 },
    ],
  },
];

interface TemplateStore {
  templates: Template[];
  hydrated: boolean;

  // Actions
  addTemplate: (template: Omit<Template, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTemplate: (id: string, updates: Partial<Omit<Template, 'id' | 'createdAt' | 'updatedAt'>>) => void;
  deleteTemplate: (id: string) => void;
  getTemplateById: (id: string) => Template | undefined;
  setHydrated: () => void;
  initializeSync: () => void;
}

function generateId(): string {
  return `tpl_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export const useTemplateStore = create<TemplateStore>()(
  persist(
    (set, get) => ({
      templates: seedTemplates,
      hydrated: false,

      addTemplate: (data) => {
        const newTemplate: Template = {
          ...data,
          id: generateId(),
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((state) => ({ templates: [...state.templates, newTemplate] }));
        useSyncStore.getState().enqueue('templates', 'upsert', newTemplate.id, newTemplate as unknown as Record<string, unknown>);
      },

      updateTemplate: (id, updates) => {
        let updatedTemplate: Template | undefined;
        set((state) => {
          const templates = state.templates.map((tpl) =>
            tpl.id === id ? { ...tpl, ...updates, updatedAt: Date.now() } : tpl
          );
          updatedTemplate = templates.find((tpl) => tpl.id === id);
          return { templates };
        });
        if (updatedTemplate) {
          useSyncStore.getState().enqueue('templates', 'upsert', id, updatedTemplate as unknown as Record<string, unknown>);
        }
      },

      deleteTemplate: (id) => {
        set((state) => ({
          templates: state.templates.filter((tpl) => tpl.id !== id),
        }));
        useSyncStore.getState().enqueue('templates', 'delete', id, undefined);
      },

      getTemplateById: (id) => {
        return get().templates.find((tpl) => tpl.id === id);
      },

      setHydrated: () => {
        set({ hydrated: true });
      },

      initializeSync: () => {
        registerPullHandler('templates', (updates: any) => {
          if (!updates || updates.length === 0) return;
          set((state) => {
            let changed = false;
            const newTemplates = [...state.templates];
            for (const update of updates) {
              const idx = newTemplates.findIndex(t => t.id === update.recordId);
              if (update.operation === 'delete') {
                if (idx >= 0) {
                  newTemplates.splice(idx, 1);
                  changed = true;
                }
              } else {
                const payload = update.payload as Template;
                if (idx >= 0) {
                  const currentUpdatedAt = newTemplates[idx].updatedAt || 0;
                  const newUpdatedAt = payload.updatedAt || 0;
                  if (newUpdatedAt > currentUpdatedAt) {
                    newTemplates[idx] = payload;
                    changed = true;
                  }
                } else {
                  newTemplates.push(payload);
                  changed = true;
                }
              }
            }
            if (!changed) return state;
            return { templates: newTemplates };
          });
        });
      },
    }),
    {
      name: 'template-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
