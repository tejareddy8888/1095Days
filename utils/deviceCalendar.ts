/**
 * Device Calendar Utility
 *
 * Wraps `expo-calendar` to request permissions and fetch day events
 * from the device calendar (iOS). Gracefully handles the case where
 * `expo-calendar` is not installed or unavailable.
 */

import * as Calendar from "expo-calendar";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CalendarEvent {
  id: string;
  title: string;
  /** Minutes elapsed since midnight */
  startMin: number;
  /** Minutes elapsed since midnight */
  endMin: number;
  isAllDay: boolean;
  calendarColor?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert a Date to the number of minutes elapsed since midnight **local time**. */
function minutesFromMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Request calendar read-access from the user.
 *
 * @returns `true` when permission is granted, `false` otherwise.
 */
export async function requestCalendarAccess(): Promise<boolean> {
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    return status === "granted";
  } catch {
    // expo-calendar not available or another runtime error
    return false;
  }
}

/**
 * Fetch events for a single calendar day.
 *
 * @param date – ISO date string in `YYYY-MM-DD` format.
 * @returns An array of {@link CalendarEvent} objects. All-day events are
 *          included with `isAllDay: true` (they can be filtered out of a
 *          timeline by the caller). Returns an empty array when permissions
 *          have not been granted or `expo-calendar` is unavailable.
 */
export async function fetchDayEvents(
  date: string,
): Promise<CalendarEvent[]> {
  try {
    // ---- permission gate ----
    const granted = await requestCalendarAccess();
    if (!granted) return [];

    // ---- date window (midnight → midnight) ----
    const [year, month, day] = date.split("-").map(Number);
    const startDate = new Date(year, month - 1, day, 0, 0, 0, 0);
    const endDate = new Date(year, month - 1, day + 1, 0, 0, 0, 0);

    // ---- fetch all calendar IDs ----
    const calendars = await Calendar.getCalendarsAsync(
      Calendar.EntityTypes.EVENT,
    );
    const calendarIds = calendars.map((c: Calendar.Calendar) => c.id);

    if (calendarIds.length === 0) return [];

    // ---- fetch events ----
    const rawEvents = await Calendar.getEventsAsync(
      calendarIds,
      startDate,
      endDate,
    );

    // ---- map to our lightweight shape ----
    const events: CalendarEvent[] = rawEvents.map((e: Calendar.Event) => {
      const start = new Date(e.startDate);
      const end = new Date(e.endDate);

      // Look up the calendar colour when available
      const cal = calendars.find((c: Calendar.Calendar) => c.id === e.calendarId);

      return {
        id: e.id,
        title: e.title ?? "(untitled)",
        startMin: minutesFromMidnight(start),
        endMin: minutesFromMidnight(end),
        isAllDay: e.allDay ?? false,
        calendarColor: cal?.color ?? undefined,
      };
    });

    return events;
  } catch {
    // expo-calendar not installed / native module missing – degrade silently
    return [];
  }
}
