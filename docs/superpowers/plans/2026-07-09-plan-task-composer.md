# Plan Tab Task Composer — 2026-07-09

## Goal

The Plan tab's `+` button must open a **task composer screen** (full-height modal sheet) where the user creates a real, named task:

1. `+` → composer opens
2. Title input
3. Date + start time + duration (end time derived and displayed)
4. Reminder choice
5. Goal tagging
6. Context preview: the selected time window plus the free/busy time immediately before and after it on that day's timeline
7. Full-day tasks (presets: Vacation, Support Family or Friend, Party) that skip the time fields

On save: a Task is created in `taskStore`; timed tasks also get a linked TimeBlock on the timeline (`taskIds: [taskId]`) so they render in the Plan day view. Full-day tasks appear in a strip above the timeline.

This replaces the FAB→BlockEditorSheet flow (BlockEditorSheet stays for long-press editing of existing blocks).

## Global Constraints

- **Styling:** only tokens from `constants/theme.ts` (`colors`, `spacing`, `textStyles`, `borderRadius`, `typography`). No hardcoded hex. Follow the modal-sheet pattern of `components/tasks/TaskDetailSheet.tsx` / `components/timeline/BlockEditorSheet.tsx` (overlay + bottom sheet, `KeyboardAvoidingView` with `behavior: Platform.OS === 'ios' ? 'padding' : undefined`).
- **IDs:** stores already generate them (`generateId('tsk')`, `generateId('blk')`) — do not generate IDs in components.
- **State:** all business logic through existing Zustand stores: `useTaskStore.createTask`, `useTimelineStore.createBlock`, `useGoalStore`. Do not bypass stores or write to AsyncStorage directly.
- **Types:** `Task` lives in `types/index.ts` (~line 307). `TimeBlock`/`BlockType` same file (~line 343). `Task.reminderAt` is epoch ms; `scheduleTaskReminder` fires automatically from `taskStore.createTask` when `reminderAt` is set.
- **Dates:** use `toLocalDateKey` from `utils/date.ts` for `'YYYY-MM-DD'` keys.
- **No new dependencies.** No date-picker libs — use stepper/chip UIs like BlockEditorSheet.
- **Tests:** ts-jest, Node env; component tests follow `components/tasks/__tests__/tasks.test.tsx` (react-test-renderer with `jest-setup.ts` mocks). Never mock the stores under test — use real store instances.
- **Quality gate per task:** `npm run typecheck` (0 errors), `npm run lint` (0 errors; ~230 pre-existing warnings acceptable), `npx jest` relevant suites green.
- **Commit only files your task touches.** The working tree has unrelated dirty files (`app.json`, `package.json`, `package-lock.json`, `modules/polar-sensor/ios/PolarSensorModule.swift`) — never `git add -A`.
- **Touch & a11y (ui-ux-pro-max §1–2, binding):** every interactive element ≥44×44pt effective target — the BlockEditorSheet stepper buttons are 32×32 visual, so copies of that pattern MUST add `hitSlop` to reach 44pt (check circles in Tasks 9/11 included). No gesture-only interactions: sliders, swipes, and drags always ship with a tap alternative. `accessibilityRole`/`accessibilityLabel` on all controls.

## Task 1: Task type extension + TaskComposerSheet component

**Files:**
- `types/index.ts` — add `allDay?: boolean | null;` to `Task`.
- NEW `components/tasks/TaskComposerSheet.tsx`
- NEW `components/tasks/__tests__/taskComposer.test.tsx`

**Component spec — `TaskComposerSheet`:**

```ts
interface Props {
  visible: boolean;
  date: string;                 // 'YYYY-MM-DD' — the Plan tab's selected day
  initialStartMin?: number;     // prefill start (default: next full hour)
  onClose: () => void;
  onSaved?: (result: { taskId: string; blockId?: string; startMin?: number; allDay: boolean }) => void;
}
```

UI (top to bottom inside a bottom sheet, scrollable):
1. Sheet handle + title "New Task".
2. **Title** `TextInput`, placeholder "What will you do?", autoFocus, maxLength 80.
3. **Full-day toggle row**: label "Full-day" + `Switch`. When ON, hide start-time/duration/context-preview rows and show a **preset chips row**: `Vacation`, `Support Family or Friend`, `Party` — tapping a chip sets the title to the preset text (user can still edit).
4. **Date row**: label "Date" + value showing the sheet's working date (formatted `Wed, Jul 9`) with `‹`/`›` steppers to shift ±1 day starting from the `date` prop.
5. **Starts row** (hidden when full-day): `‹ HH:MM ›` stepper in 15-min increments (pattern from BlockEditorSheet), clamped to [0, 23:45].
6. **Duration row** (hidden when full-day): chips `15m 30m 45m 1h 1h30 2h` (minutes: 15/30/45/60/90/120), default 60. Below the row show derived summary: `13:00 – 14:00 (1h)`.
7. **Context preview** (hidden when full-day): using `useTimelineStore` blocks for the working date, compute the free window around the chosen slot: the gap between the end of the previous block (or 00:00) and the start of the next block (or 24:00). Render one line, e.g. `Free 11:30 – 15:00` in `textStyles.bodySmall`; if the chosen window overlaps an existing block, instead render `Overlaps "<block label>"` in `colors.warning`. This satisfies requirement 6 (show selected time plus surrounding slack).
8. **Reminder row**: chips `None / At start / 15m before / 1h before` (default None). For full-day tasks: `None / Morning (9:00)`. Compute `reminderAt` as epoch ms from working date + start time minus the offset (9:00 for full-day Morning).
9. **Goal row**: horizontal chips `None` + active goals from `useGoalStore` (`status === 'active'`), exactly like TaskDetailSheet's goal chips.
10. **CTA pill** "Add Task" (disabled until title non-empty), styled like BlockEditorSheet's CTA.

Save logic:
- Always: `createTask({ title, goalId, scheduledDate: workingDate, reminderAt, estimateMin: allDay ? null : duration, allDay })`.
- Timed only: `createBlock(workingDate, startMin, min(1440, startMin + duration), title, 'shallow')` then `updateBlock(blockId, { taskIds: [taskId] })` — OR create then update; both store methods exist. (No `createBlock` overload takes taskIds.)
- Call `onSaved({ taskId, blockId, startMin, allDay })`, then `onClose()`.
- Time-math helpers (`formatTime`, free-window computation) must be pure functions exported from the component file (or a small `utils/timeWindow.ts`) so tests can hit them directly.

**Tests (`taskComposer.test.tsx`):**
- Free-window computation: empty day → `0..1440`; blocks `[540–600, 720–780]` with slot 630 → window `600..720`; overlap detection when slot intersects a block.
- Reminder math: date `2026-07-10`, start 13:00, "15m before" → epoch of 12:45 local.
- Render test: renders when `visible`, CTA disabled with empty title, save path creates task + linked block in real stores (assert `useTaskStore.getState().tasks` and `useTimelineStore.getState().blocks`, and block.taskIds contains the task id).

## Task 2: Wire composer into Plan tab

**Files:**
- `app/(tabs)/plan.tsx`

Spec:
- Lazy-load `TaskComposerSheet` like the other plan components.
- FAB `+` → open `TaskComposerSheet` with `date={dateKey}`, `initialStartMin` = next full hour (`(new Date().getHours() + 1) * 60`, clamp ≤ 1380).
- Timeline empty-slot tap (`onSlotPress(minute)`) → open composer prefilled with that minute (instead of BlockEditorSheet).
- Long-press block → keep existing BlockEditorSheet edit flow unchanged.
- `onSaved`: if timed, `setFocusMinute(startMin)` and `scrollRef.current?.scrollToEnd({ animated: true })` (existing pattern).
- Remove now-unused create-mode plumbing of BlockEditorSheet (`openEditorForNew`) but keep edit mode.
- Verify: `npm run typecheck`, `npm run lint`, full `npx jest` still green.

## Task 3: Full-day strip on Plan tab

**Files:**
- NEW `components/timeline/FullDayStrip.tsx`
- `app/(tabs)/plan.tsx` (render it between the date nav and ProtocolApplier)
- NEW or extend test: `components/timeline/__tests__/fullDayStrip.test.tsx`

Spec:
- `FullDayStrip({ date })`: from `useTaskStore`, select tasks where `scheduledDate === date && allDay && status !== 'dropped'`. Render null when empty.
- Header label "Full-day" (`textStyles.label`), then horizontal chip row: each chip shows a `sunny-outline` Ionicon + task title; `done` tasks render with strikethrough + `colors.textTertiary`.
- Tap chip → `completeTask(id)` if todo; a11y role button with label `"Mark <title> done"`.
- Style: match UnscheduledStrip (no extra horizontal padding — parent pads).
- Test: renders only matching tasks; tap marks done (assert store state).

## Task 4: Notes on create

**Files:** `components/tasks/TaskComposerSheet.tsx`, test extension.

- Add a **Notes** multiline `TextInput` (pattern: TaskDetailSheet's notes field) between the Goal row and the CTA. Saved via `createTask({ ..., notes })`. Collapsed to a single "Add notes" row until tapped (progressive disclosure).

## Task 5: Recurrence

**Files:** `types/index.ts`, `stores/taskStore.ts`, `components/tasks/TaskComposerSheet.tsx`, test `stores/__tests__/taskStore.repeat.test.ts`.

- `Task.repeat?: 'daily' | 'weekly' | 'monthly' | null`.
- Composer: **Repeat** chips row `None / Daily / Weekly / Monthly` (default None).
- Materialization rule (keep it dumb): when `completeTask` runs on a task with `repeat`, create the next occurrence — same fields, `scheduledDate` advanced by the rule, status `todo`, no linked block (user places it). No infinite pre-generation, no RRULE.
- Tests: complete daily task on 2026-07-09 → new todo task dated 2026-07-10; weekly → +7d; monthly → same day next month (clamp month-end); non-repeating spawns nothing.

## Task 6: Drag-to-place unscheduled chips

**Files:** `components/timeline/UnscheduledStrip.tsx`, `components/timeline/TimeBlockTimeline.tsx`, `app/(tabs)/plan.tsx`.

- Long-press an unscheduled chip → drag (react-native-gesture-handler, already a dependency) with a floating ghost chip; drop onto the timeline creates a 60-min block at the drop hour with `taskIds: [task.id]`, title = task title, type `'shallow'`.
- Existing tap-to-place flow stays (drag is additive, not a replacement).
- Drop outside timeline = cancel (spring back). Use a movement threshold before drag starts (avoid accidental drags while scrolling the strip).
- Manual verification steps in report (gesture code; unit-test the drop-position→minute math only).

## Task 7: Calendar event ghosts

**Files:** `utils/deviceCalendar.ts` (new), `components/timeline/TimeBlockTimeline.tsx`, `app.json` (permission strings), test for the mapping function.

- Dependency: `expo-calendar` (approved exception to the no-new-deps rule — required for OS calendar read).
- `getDayEvents(date): Promise<{ title, startMin, endMin }[]>` — read-only, permission requested lazily on first Plan-tab visit; denial = feature silently off (no nagging).
- Timeline renders ghost blocks: dashed border, `colors.textTertiary` label, 📅 prefix, non-interactive, behind real blocks.
- Test: event→minute mapping incl. cross-midnight clamping; permission-denied path returns [].

## Task 8: Week ribbon date navigation

**Files:** `components/timeline/WeekRibbon.tsx` (new), `app/(tabs)/plan.tsx`.

Reference: `docs/superpowers/specs/goal_modals/IMG_9298.PNG` (Structured's day header) + locked skin decision #1 in `docs/superpowers/specs/2026-07-05-dokodo-personal-os-v1.1-supabase-design.md` (Structured softness, Dokodo charcoal/vermillion soul).

- Header shows `9 July 2026 ›` (tap → jump to today) above a Mon–Sun ribbon: 7 day cells (weekday label + day number), selected day = filled `colors.primary` circle, today = outlined.
- Under each day cell, up to 3 tiny dots colored by that day's block types (from `timelineStore`); >3 blocks → 3 dots + overflow styling. No dots = free day.
- Swipe left/right on the ribbon shifts the visible week; selecting a day drives the existing `selectedDate` state (replaces the current `‹ date ›` arrows row). Swipe is enhancement-only (ui-ux-pro-max `gesture-alternative` / horizontal-swipe caution): small `‹ ›` week-step buttons flank the ribbon as the tap path, and the ribbon swipe must not capture vertical scroll (horizontal pan activation threshold).
- Keep `toLocalDateKey`; week starts Monday.
- Test: week-window computation (given any date → its Mon–Sun range) as a pure exported helper.

## Task 9: Structured-style timeline rendering

**Files:** `components/timeline/TimeBlockTimeline.tsx`, small style additions in `constants/theme.ts` only if a token is genuinely missing.

Reference: IMG_9298 timeline anatomy + locked spec decision #3 (icon bubbles on a connecting line, visible gaps, spare-time rows).

- Each block renders as: **icon bubble** (type icon on a colored pill — colors from the existing blockType palette; bubble height stretches with duration like Structured's "Clean Up" pill) on a continuous vertical **connecting line**, with content to the right: time-range label `09:45 – 10:30 (45 min)` in mono font, block title, linked-task rows (existing).
- **Check circle** on the right edge for blocks with linked tasks: tap completes all linked todo tasks (`completeTask`); completed state = filled circle + strikethrough title. Blocks without tasks get no circle (no fake affordance).
- **Gap rows:** free gaps ≥ 45 min between consecutive blocks render an inline hint row on the line: `Spare 1h 20m` (`textStyles.bodySmall`, `colors.textTertiary`), non-interactive except tap = open composer prefilled at gap start (reuses Task 2's `onSlotPress`).
- Blocks keep existing behaviors: tap (task-place / deep-work nav), long-press (BlockEditorSheet).
- Radii/spacing per skin decision #1 (18–24 radii, soft cards, no hard borders). Dark-mode contrast per ui-ux-pro-max §6 (labels ≥ 4.5:1).
- Hour grid + tap-to-add layer + scroll-to-now from the current implementation are preserved underneath.
- Test: gap computation (blocks → gap list with ≥45-min filter, midnight edges) as pure exported helper; completion tap marks store tasks done.

## Task 10: Now line on today's timeline

**Files:** `components/timeline/TimeBlockTimeline.tsx`, test extension.

- When the rendered `date` is today (`toLocalDateKey(new Date())`), draw a horizontal **now line** across the timeline at the current minute: 2px line in `colors.live` (fallback `colors.primary`) with a small filled dot on the left edge and a `HH:MM` mono label.
- Position `(minuteOfDay / 60) × HOUR_HEIGHT`; re-computes every 60s while mounted (single `setInterval`, cleared on unmount); line sits above hour grid, below block pills.
- Not rendered for past/future dates.
- Initial scroll-to-now (already implemented) centers this line.
- Test: pure position helper `nowLineTop(minuteOfDay)`; renders only when date === today.

## Task 11: Mandatory task progress (finished / unfinished / percent slider)

**Files:** `types/index.ts`, `stores/taskStore.ts`, `components/tasks/ProgressSheet.tsx` (new), `components/timeline/TimeBlockTimeline.tsx` (check-circle wiring), `components/tasks/TaskDetailSheet.tsx` (progress row), tests.

- Model: `Task.progressPct?: number | null` (0–100). Rules in `taskStore`: `completeTask` sets `progressPct: 100`; new `setTaskProgress(id, pct)` clamps 0–100, sets `status: 'done'` + `completedAt` when pct === 100, reverts `done → todo` (clearing `completedAt`) when a done task drops below 100.
- `ProgressSheet({ taskId, visible, onClose })`: compact bottom sheet with three mandatory choices — **Finished** (100), **Unfinished** (0), or **percent slider**. Sheet only closes via one of the three (or backdrop = cancel, no change). Slider: custom RNGH pan track (no new dependency — `@react-native-community/slider` not added), 5%-steps, live % readout, vermillion fill. **Gesture alternative (mandatory):** `−`/`+` 5%-step buttons flanking the track and preset chips `25 / 50 / 75` — slider must never be the only way to set a percentage. Slider gets `accessibilityRole="adjustable"` with increment/decrement actions.
- Timeline check circle (Task 9) now opens `ProgressSheet` (single linked task) or a task list → per-task ProgressSheet (multiple). Partial progress renders the circle as a progress ring (border arc or % text inside — implementer's choice, token colors only).
- `TaskDetailSheet` gains a read/write progress row using the same slider component.
- Tests: store rules (100 → done+completedAt; done + 40 → todo, completedAt cleared; clamping); slider value→pct math; circle tap opens sheet.

## Out of scope

- Android-specific reminder channels, RRULE-grade recurrence (custom intervals, end dates), calendar write-back, drag-to-resize blocks, block `done` field for task-less blocks (check circle only where linked tasks exist), progress history/audit trail.
