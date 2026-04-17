import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WeightLog, WeightUnit } from '@/types';
import { useSettingsStore } from './settingsStore';
import { saveWeightToHealthKit } from '@/utils/healthKit';

interface WeightStore {
  weightHistory: WeightLog[];
  hydrated: boolean;

  addWeightLog: (weight: number, unit: WeightUnit, date?: number) => void;
  removeWeightLog: (id: string) => void;
  setHydrated: () => void;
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
      },

      removeWeightLog: (id) => {
        set((state) => ({
          weightHistory: state.weightHistory.filter((log) => log.id !== id),
        }));
      },

      setHydrated: () => {
        set({ hydrated: true });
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
