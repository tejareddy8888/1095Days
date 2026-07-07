import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WeightLog, WeightUnit } from '@/types';
import { useSettingsStore } from './settingsStore';
import { saveWeightToHealthKit } from '@/utils/healthKit';
import { useSyncStore } from './syncStore';

interface WeightStore {
  weightHistory: WeightLog[];
  hydrated: boolean;

  addWeightLog: (weight: number, unit: WeightUnit, date?: number) => void;
  removeWeightLog: (id: string) => void;
  setHydrated: () => void;
  initializeSync: () => void;
}

export const useWeightStore = create<WeightStore>()(
  persist(
    (set, get) => ({
      weightHistory: [],
      hydrated: false,

      addWeightLog: (weight, unit, date = Date.now()) => {
        const newLog: WeightLog = {
          id: `wl_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
          weight,
          unit,
          date,
          updatedAt: Date.now(),
        };

        set((state) => {
          // Keep history sorted by date descending
          const newHistory = [newLog, ...state.weightHistory].sort((a, b) => b.date - a.date);
          
          // Also update the current weight in user profile
          // Convert to kg if needed for the profile storage (profile weight is in kg as per comment in types)
          let weightInKg = weight;
          if (unit === 'lbs') weightInKg = weight * 0.453592;
          
          const settings = useSettingsStore.getState();
          settings.updateProfile({ weight: weightInKg });

          // Sync to HealthKit if enabled
          if (settings.userProfile.healthKitEnabled && (unit === 'kg' || unit === 'lbs')) {
            saveWeightToHealthKit(weight, unit as 'kg' | 'lbs', date).catch(console.error);
          }

          return { weightHistory: newHistory };
        });

        useSyncStore.getState().enqueue('weight_logs', 'upsert', newLog.id, newLog);
      },

      removeWeightLog: (id) => {
        set((state) => ({
          weightHistory: state.weightHistory.filter((log) => log.id !== id),
        }));
        useSyncStore.getState().enqueue('weight_logs', 'delete', id, null);
      },

      setHydrated: () => {
        set({ hydrated: true });
      },

      initializeSync: () => {
        useSyncStore.getState().registerPullHandler('weight_logs', (updates) => {
          set((state) => {
            const newHistory = [...state.weightHistory];
            for (const update of updates) {
              if (update.operation === 'delete') {
                const idx = newHistory.findIndex(l => l.id === update.recordId);
                if (idx >= 0) newHistory.splice(idx, 1);
              } else {
                const idx = newHistory.findIndex(l => l.id === update.recordId);
                if (idx >= 0) {
                  newHistory[idx] = update.payload as WeightLog;
                } else {
                  newHistory.push(update.payload as WeightLog);
                }
              }
            }
            return { weightHistory: newHistory.sort((a, b) => b.date - a.date) };
          });
        });
      },
    }),
    {
      name: 'weight-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
