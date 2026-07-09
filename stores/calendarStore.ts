import { create } from 'zustand';
import { fetchDayEvents, CalendarEvent } from '@/utils/deviceCalendar';

interface CalendarStore {
  eventsByDate: Record<string, CalendarEvent[]>;
  loading: Record<string, boolean>;
  fetchEvents: (date: string) => Promise<void>;
}

export const useCalendarStore = create<CalendarStore>((set, get) => ({
  eventsByDate: {},
  loading: {},
  fetchEvents: async (date) => {
    // Prevent duplicate concurrent fetches
    if (get().loading[date]) return;

    set((state) => ({ loading: { ...state.loading, [date]: true } }));

    try {
      const events = await fetchDayEvents(date);
      set((state) => ({
        eventsByDate: { ...state.eventsByDate, [date]: events },
      }));
    } finally {
      set((state) => ({
        loading: { ...state.loading, [date]: false },
      }));
    }
  },
}));
