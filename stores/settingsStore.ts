import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WeightUnit, DistanceUnit, UserProfile } from '@/types';

interface SettingsStore {
  userProfile: UserProfile;
  isOnboarded: boolean;
  hydrated: boolean;

  updateProfile: (updates: Partial<UserProfile>) => void;
  setOnboarded: (value: boolean) => void;
  setHydrated: () => void;
}

const DEFAULT_PROFILE: UserProfile = {
  weightUnit: 'kg',
  distanceUnit: 'km',
  restTimerDefault: 90, // general default
  barWeight: 20, // kg
  healthKitEnabled: false,
  weightReminderEnabled: false,
  weightReminderTime: '08:00',
};

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      userProfile: DEFAULT_PROFILE,
      isOnboarded: false,
      hydrated: false,

      updateProfile: (updates) => {
        set((state) => ({
          userProfile: { ...state.userProfile, ...updates },
        }));
      },

      setOnboarded: (value) => {
        set({ isOnboarded: value });
      },

      setHydrated: () => {
        set({ hydrated: true });
      },
    }),
    {
      name: 'settings-store',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
      },
    }
  )
);
