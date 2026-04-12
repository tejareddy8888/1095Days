# FitnessTracker — Task Progress

## Phase 0: Project Scaffolding & Design System
- [x] 0.1 Init Expo project with TypeScript (iOS-first) — manual bootstrap (npm perms workaround), bun install
- [x] 0.2 Configure ESLint + Prettier — babel, metro, tsconfig set up
- [x] 0.3 Design system: colors, spacing, typography (`theme.ts`) — dark theme, HR zones, shadows, animations
- [x] 0.4 Bottom tab navigator with 5 tabs (Home, History, Workout, Exercises, Settings) — cyan FAB center button
- [x] 0.5 Reusable UI components: Button, Card, Input, Badge — all with variants, sizes

## Phase 1: Exercise Database & Exercise List Screen
- [x] 1.1 Define Exercise data model + schema — (using Zustand + persisted storage instead for ~100 curated exercises to minimize mobile setup complexity early on)
- [x] 1.2 Seed public dataset — parsed and cleaned ~90 common exercises (strength, bodyweight, cardio, stretching) with muscle groups and instructions
- [x] 1.3 Build searchable Exercise List Screen — added search bar, multi-category filter pills, alphabetical grouping, dynamic UI rows
- [x] 1.4 Build Exercise Detail Screen — layout implemented with badges, muscle group chips, and mechanics/instructions
- [x] 1.5 Implement "Add Custom Exercise" flow — built modal to create exercises that are persisted to local storage

## Phase 2: Workout Templates
- [x] 2.1 Define Template + TemplateExercise data models
- [x] 2.2 Template List screen
- [x] 2.3 Template Builder screen
- [x] 2.4 Edit & Delete template
- [x] 2.5 Pre-seed example templates

## Phase 3: Active Workout Session — Core Logging
- [x] 3.1 Define Workout + WorkoutExercise + Set data models
- [x] 3.2 Active Session screen layout
- [x] 3.3 "Start Empty Workout" flow
- [x] 3.4 "Start from Template" flow
- [x] 3.5 Set completion + quick-entry inputs
- [x] 3.6 Previous lift reference
- [x] 3.7 Auto-save (live persistence)
- [x] 3.8 Finish/Discard workout

## Phase 4: Rest Timer
- [x] 4.1 Rest Timer component (countdown)
- [x] 4.2 Auto-trigger on set completion
- [x] 4.3 Timer notification (background alert + haptics)
- [x] 4.4 Settings: default rest time per user preference

## Phase 5: Cardio & Duration/Distance Support
- [x] 5.1 Toggle exercise type support in UI
- [x] 5.2 Duration/Distance input fields
- [x] 5.3 RPE slider (1-10)
- [x] 5.4 Workout summary screen

## Phase 6: History & Workout Log
- [x] 6.1 History List screen
- [x] 6.2 Workout Detail screen (Summary View)
- [x] 6.3 Calendar view toggle — added react-native-calendars
- [x] 6.4 Exercise History tab — detailed history in Exercise Detail

## Phase 7: Progress Visualization & Personal Records
- [x] 7.1 Volume chart (Dashboard)
- [x] 7.2 Exercise-specific charts — Volume, Max Weight, Est. 1RM
- [x] 7.3 Personal Records detection
- [x] 7.4 PR badges/highlights in active session
- [x] 7.5 Records tab on Exercise Detail — All-time bests and PR history
- [x] 7.6 Dashboard (Home tab)

## Phase 8: Polar H10 BLE Integration
- [x] 8.1 BLE permissions setup (iOS)
- [x] 8.2 BLE device scanning
- [x] 8.3 Device connection + HR streaming
- [x] 8.4 Live HR display in active session
- [x] 8.5 HR zone indicator
- [x] 8.6 HR data persistence (every 5s)
- [x] 8.7 HR chart on workout summary
- [x] 8.8 Calorie estimation from HR (Keytel formula)
- [x] 8.9 Battery level display

## Phase 9: Plate Calculator & Utilities
- [x] 9.1 Plate Calculator modal
- [x] 9.2 Configurable bar weight
- [x] 9.3 Unit conversion toggle (kg ↔ lbs)
- [x] 9.4 User Profile expanded (Age, Weight, Gender)

## Phase 10: Polish & Offline Reliability
- [x] 10.1 Offline-first validation — using Zustand persist + MMKV/AsyncStorage
- [x] 10.2 Auto-save stress testing — state persisted on every change
- [x] 10.3 Haptic feedback on key actions — implemented with expo-haptics
- [x] 10.4 Onboarding screen (first launch) — added multi-step profile setup
- [x] 10.5 App icon + splash screen — configured in app.json
- [ ] 10.6 Performance audit
