# Phase 24 — Unified Experience & UX Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the feature unification points (Goal-Task linkage, Daily Reflection, EOD Task Review, Dokodo Days Streak) and apply comprehensive UI/UX polish (keyboard handling, navigation, safe areas) using the `ui-ux-pro-max` skill.

---

### Task 1: Goal-Task Linkage
**Files:** `types/index.ts`, `app/(tabs)/plan.tsx`, `components/task/GlobalCaptureBar.tsx` (or equivalent), `stores/taskStore.ts`
- [ ] Add `goalId` selection to task capture UI.
- [ ] Surface active goals in a new `ActiveGoalsStrip` in the `Plan` tab.
- [ ] Render a goal badge/icon on tasks in the timeline and inbox if they are linked to a goal.

### Task 2: Daily Goal Reflection
**Files:** `types/index.ts`, `components/goal/GoalEditor.tsx`, `utils/notifications.ts`, `stores/goalStore.ts`
- [ ] Add `daily` to `GoalScope` type.
- [ ] Update `GoalEditor` UI to allow selecting "Daily".
- [ ] Write `evaluateDailyGoals()` utility to check if daily goals have completed tasks.
- [ ] Hook `evaluateDailyGoals()` into an 8 PM scheduled push notification.

### Task 3: Task Completion & EOD Reflection
**Files:** `app/(tabs)/reflect.tsx`, `components/reflect/EndOfDayReview.tsx`
- [ ] Build an `EndOfDayReview` carousel in the Reflect tab that queries `taskStore` for unfinished tasks scheduled for today.
- [ ] Present "Done" vs "Not Done" binary options.
- [ ] If "Not Done", open the `JournalComposer` for reflection and force the user to reschedule or drop the task.

### Task 4: Dokodo Days Streak System
**Files:** `stores/identityStore.ts`, `components/ui/DayCounter.tsx`, `utils/streakEngine.ts`
- [ ] Add `currentStreak`, `streakWarningCount`, `lastEvaluatedDate` to `identityStore.ts`.
- [ ] Build `evaluateDailyStreak()`: Requires >= 50% goal completion OR active task addition. Increases streak or issues warnings (1st, 2nd, then reset).
- [ ] Update `DayCounter.tsx` to display `currentStreak` and change styling to orange/red during warning states.

### Task 5: UI/UX Pro Max Polish
**Files:** Global search across all screens
- [ ] **Keyboard Overlay:** Ensure all text inputs (especially capture bars and journal composers) are wrapped in `KeyboardAvoidingView` or use `react-native-keyboard-aware-scroll-view` so the keyboard never obscures the input.
- [ ] **Navigation & Back Buttons:** Ensure all secondary pages have clear, accessible back buttons (e.g., `router.back()`) and handle Android hardware back button cleanly.
- [ ] **Touch Targets:** Verify all interactive elements (buttons, icons) meet the 44x44pt minimum touch target using `hitSlop` or padding.
- [ ] **Safe Areas:** Ensure headers and bottom tab bars respect `SafeAreaView` so content isn't hidden under notches or home indicators.

---
**Execution:**
Execute these tasks sequentially. Run tests and typechecks after each task. Commit cleanly.
