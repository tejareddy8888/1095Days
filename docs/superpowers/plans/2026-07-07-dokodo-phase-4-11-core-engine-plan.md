# Phases 4–11: Core Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) to implement this plan task-by-task.

**Goal:** Implement the complete core productivity loop of Dokodo, from capturing raw thoughts to placing them on a daily timeline, managing goals, and syncing with the device calendar.

## Global Constraints
- Use the existing LWW sync pattern from `syncStore`. All new stores must register pull handlers and enqueue mutations.
- Keep components memoized and lazy-loaded.
- Stick to the existing theme (`constants/theme.ts`).

---

### Task 1: Foundation Types & Stores
**Goal:** Define all data models and initialize the Zustand stores.

- [ ] **Step 1:** Update `types/index.ts`
  Add interfaces for: `CaptureItem`, `Task`, `Goal`, `TimeBlock`, `Protocol`.
- [ ] **Step 2:** Create `stores/captureStore.ts`
  Implement LWW sync store for `CaptureItem` (add, markProcessed, delete).
- [ ] **Step 3:** Create `stores/taskStore.ts`
  Implement LWW sync store for `Task` (create, update, complete, drop).
- [ ] **Step 4:** Create `stores/goalStore.ts`
  Implement LWW sync store for `Goal` (create, update, progress derived from linked tasks).
- [ ] **Step 5:** Create `stores/timelineStore.ts`
  Implement LWW sync store for `TimeBlock` and `Protocol`.

### Task 2: Phase 4 & 5 - Capture Inbox & Task Engine
**Goal:** Build the global capture bar and the Inbox/Task list UI.

- [ ] **Step 1:** Create `components/tasks/GlobalCaptureBar.tsx`
  A simple text input that lives at the top of the Today screen. Enter key creates a `CaptureItem`.
- [ ] **Step 2:** Create `components/tasks/InboxList.tsx`
  Displays unprocessed captures. Tapping a capture opens a modal to convert it to a Task.
- [ ] **Step 3:** Create `components/tasks/TaskDetailSheet.tsx`
  Modal to edit Task properties (Date, Reminder, Duration, Notes).

### Task 3: Phase 6 - Task Reminders
**Goal:** Hook up Notifee to trigger reminders for tasks.

- [ ] **Step 1:** Update `utils/notifications.ts`
  Add `scheduleTaskReminder(task: Task)` and `cancelTaskReminder(taskId: string)`.
- [ ] **Step 2:** Hook into `taskStore`
  When a task is updated with `reminderAt`, call the scheduling function.

### Task 4: Phase 7 - Goals
**Goal:** Build the Goals tab (`app/(tabs)/goals.tsx`).

- [ ] **Step 1:** Create `components/goals/GoalList.tsx`
  Group goals by Monthly and Weekly.
- [ ] **Step 2:** Create `components/goals/GoalEditor.tsx`
  Modal to create/edit a goal, assign it to a Pillar.
- [ ] **Step 3:** Connect Progress
  Compute goal progress based on linked tasks in `taskStore`.

### Task 5: Phase 8 & 9 - Daily Plan & Time-block Timeline
**Goal:** Build the Today view timeline.

- [ ] **Step 1:** Create `components/timeline/TimeBlockTimeline.tsx`
  Vertical list covering 00:00 to 23:59.
- [ ] **Step 2:** Create `components/timeline/UnscheduledStrip.tsx`
  Horizontal list of today's tasks not yet placed on the timeline.
- [ ] **Step 3:** Implement drag/tap placement
  Allow assigning tasks to time blocks.

### Task 6: Phase 10 & 11 - Protocols & Calendar Sync
**Goal:** Add preset routines and iOS Calendar overlay.

- [ ] **Step 1:** Create `components/timeline/ProtocolApplier.tsx`
  Dropdown to inject "Morning Routine" or "Evening Wind-down" blocks.
- [ ] **Step 2:** Implement `utils/deviceCalendar.ts`
  Use `expo-calendar` to fetch today's events.
- [ ] **Step 3:** Overlay Calendar Events
  Render read-only calendar events alongside `TimeBlock` elements on the timeline.
