/**
 * Core type definitions for the FitnessTracker app.
 * These types are used across all features.
 */

import type { NightlyRecovery } from '@/utils/recovery';

// ─── Exercise Types ────────────────────────────────────────────────

export type ExerciseCategory =
  | 'strength'
  | 'stretching'
  | 'plyometrics'
  | 'strongman'
  | 'powerlifting'
  | 'cardio'
  | 'olympic weightlifting'
  | 'crossfit';

export type ExerciseForce = 'push' | 'pull' | 'static' | null;

export type ExerciseLevel = 'beginner' | 'intermediate' | 'expert';

export type ExerciseMechanic = 'compound' | 'isolation' | null;

export type MuscleGroup =
  | 'abdominals'
  | 'abductors'
  | 'adductors'
  | 'biceps'
  | 'calves'
  | 'chest'
  | 'forearms'
  | 'glutes'
  | 'hamstrings'
  | 'lats'
  | 'lower back'
  | 'middle back'
  | 'neck'
  | 'quadriceps'
  | 'shoulders'
  | 'traps'
  | 'triceps';

export type EquipmentType =
  | 'barbell'
  | 'dumbbell'
  | 'cable'
  | 'machine'
  | 'kettlebells'
  | 'bands'
  | 'medicine ball'
  | 'exercise ball'
  | 'foam roll'
  | 'e-z curl bar'
  | 'body only'
  | 'other'
  | null;

/** The workout type determines which input fields are shown during logging */
export type ExerciseType = 'strength' | 'cardio' | 'bodyweight';

export interface Exercise {
  id: string;
  name: string;
  force: ExerciseForce;
  level: ExerciseLevel;
  mechanic: ExerciseMechanic;
  equipment: EquipmentType;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  instructions: string[];
  category: ExerciseCategory;
  images: string[];
  /** Whether this exercise was created by the user */
  isCustom: boolean;
  /** Determines the logging UI: reps/weight vs duration/distance */
  exerciseType: ExerciseType;
  updatedAt: number;
}

// ─── Unit Types ────────────────────────────────────────────────────

export type WeightUnit = 'kg' | 'lbs' | 'machine' | 'custom';

export type DistanceUnit = 'km' | 'mi';

// ─── User Profile ──────────────────────────────────────────────────
export interface UserProfile {
  name?: string;
  age?: number;
  weight?: number; // in kg
  height?: number; // in cm
  gender?: 'male' | 'female' | 'other';
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  restTimerDefault: number; // seconds
  barWeight: number; // kg
  restingHeartRate?: number;
  maxHeartRate?: number;
  healthKitEnabled?: boolean;
  weightReminderEnabled?: boolean;
  weightReminderTime?: string; // HH:mm
}

// ─── Weight Tracking Types ─────────────────────────────────────────

export interface WeightLog {
  id: string;
  weight: number;
  unit: WeightUnit;
  date: number;
  updatedAt: number;
}

// ─── Workout Types (placeholders for Phase 3) ──────────────────────

export type SetType = 'normal' | 'warmup' | 'dropset' | 'failure' | 'myoreps' | 'topset';

export interface WorkoutSet {
  id: string;
  setNumber: number;
  reps?: number;
  weight?: number;
  weightString?: string; // For 'custom' weight type
  weightUnit?: WeightUnit; // Per-set unit override
  duration?: number; // seconds
  distance?: number; // in user's preferred unit
  completed: boolean;
  isWarmup: boolean;
  type?: SetType;
  restTime?: number; // seconds
  timestamp?: number;
  rir?: number; // Reps in Reserve
  rpe?: number; // Rate of Perceived Exertion (1-10)
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  order: number;
  sets: WorkoutSet[];
  notes?: string;
}

export interface Workout {
  id: string;
  name?: string;
  templateId?: string;
  startedAt: number;
  completedAt?: number;
  duration?: number; // seconds
  exercises: WorkoutExercise[];
  notes?: string;
  heartRateReadings?: HeartRateReading[];
  calories?: number;
  trimp?: number;
  recoveryHR?: number;
  peakHR?: number;
  hrvRMSSD?: number;
  rpe?: number; // Session RPE (1-10)
  isDraft?: boolean;
  pausedAt?: number;
  totalPausedDuration?: number; // total milliseconds paused
  updatedAt: number;
}

// ─── Template Types (placeholders for Phase 2) ─────────────────────

export interface TemplateExercise {
  exerciseId: string;
  order: number;
  defaultSets: number;
  defaultReps?: number;
  defaultWeight?: number;
  defaultDuration?: number;
  defaultDistance?: number;
}

export interface Template {
  id: string;
  name: string;
  exercises: TemplateExercise[];
  createdAt: number;
  updatedAt: number;
  lastUsedAt?: number;
}

// ─── Heart Rate Types (placeholders for Phase 8) ───────────────────

export type HRZone = 'rest' | 'warmup' | 'fatburn' | 'cardio' | 'peak';

export interface HeartRateReading {
  timestamp: number;
  hr: number;
  rrIntervals?: number[];
}

// ─── Personal Records ──────────────────────────────────────────────

export type PRType = 'maxWeight' | 'maxReps' | 'maxVolume' | 'maxDuration' | 'maxDistance';

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  type: PRType;
  value: number;
  date: number;
  workoutId: string;
  updatedAt: number;
}

// ─── Hiking / GPS Types ────────────────────────────────────────────

export interface GpsCoordinate {
  latitude: number;
  longitude: number;
  altitude: number | null;       // meters above sea level (from GPS or barometer)
  timestamp: number;             // epoch ms
  speed: number | null;          // m/s
  accuracy: number | null;       // horizontal accuracy in meters
}

export interface HikeData {
  id: string;                    // hk_xxxxx
  name: string;
  startedAt: number;
  completedAt?: number;
  duration?: number;             // seconds (excluding paused time)

  // GPS data
  route: GpsCoordinate[];        // Full GPS track
  totalDistance: number;          // meters
  elevationGain: number;         // meters
  elevationLoss: number;         // meters
  maxAltitude: number | null;
  minAltitude: number | null;
  currentAltitude: number | null;
  averageSpeed: number;          // m/s
  currentSpeed: number;          // m/s
  averagePace: number;           // seconds per km

  // HR data (same pipeline as gym workouts)
  heartRateReadings: HeartRateReading[];
  averageHeartRate?: number;
  peakHR?: number;
  calories?: number;
  trimp?: number;
  hrvRMSSD?: number;

  // State
  isPaused: boolean;
  pausedAt?: number;
  totalPausedDuration: number;   // ms
  notes?: string;
  updatedAt: number;
}

// ── Dokodo Personal OS (spec §5) ──────────────────────────────────────────

export interface Pillar {
  id: string;          // pil_…
  order: number;
  name: string;
  description?: string;
}

export interface Precept {
  id: string;          // prc_…
  order: number;
  text: string;
}

// Lives as north_star jsonb on the profiles row — not its own table.
export interface NorthStar {
  strategyStatement: string;
  pillars: Pillar[];
  codeOfConduct: Precept[];
  horizonStartDate: number; // epoch ms
  horizonDays: number;      // default 1095
}

// Persisted sync outbox entry (spec §4).
export interface OutboxEntry {
  seq: number;                        // monotonic, preserves order
  table: string;                      // e.g. 'profiles'
  op: 'upsert' | 'delete';
  rowId: string;                      // prefixed generateId id ('profile' sentinel for profiles)
  payload?: Record<string, unknown>;  // full row for upsert (LWW — no partial patches, never user_id)
  ts: number;                         // epoch ms, written into updated_at
}

// ── Dokodo Foundation Types (Task 1) ──────────────────────────────────────

export interface CaptureItem {
  id: string; 
  text: string; 
  createdAt: number; 
  updatedAt: number;
  processed: boolean; 
  processedAt?: number; 
  taskId?: string; // taskId = resulting task (audit/undo)
}

export type TaskStatus = 'todo' | 'doing' | 'done' | 'dropped';

export interface Task {
  id: string; 
  title: string; 
  notes?: string | null;
  status: TaskStatus;
  goalId?: string | null; 
  pillarId?: string | null;
  scheduledDate?: string | null;   // 'YYYY-MM-DD'
  reminderAt?: number | null;      // epoch ms
  isDeepWork?: boolean | null;
  estimateMin?: number | null;
  allDay?: boolean | null;
  repeat?: 'daily' | 'weekly' | 'monthly' | null;
  progressPct?: number | null;
  createdAt: number; 
  updatedAt: number;
  startedAt?: number; 
  completedAt?: number; 
  droppedAt?: number;
}

export type GoalScope = 'daily' | 'monthly' | 'weekly';
export type GoalStatus = 'active' | 'done' | 'dropped';

export interface Goal {
  id: string; 
  title: string; 
  scope: GoalScope;
  pillarId?: string;
  parentGoalId?: string;
  periodStart: string; 
  periodEnd: string;      // 'YYYY-MM-DD'
  status: GoalStatus;
  createdAt: number; 
  updatedAt: number; 
  completedAt?: number; 
  droppedAt?: number;
}

export type BlockType = 'deep' | 'shallow' | 'rest' | 'fuel' | 'train' | 'calendar';

export interface TimeBlock {
  id: string; 
  date: string;        // 'YYYY-MM-DD'
  startMin: number; 
  endMin: number; // minutes from midnight
  label: string; 
  type: BlockType;
  taskIds: string[];               // single source of truth for block↔task membership + ordering
  workoutId?: string;              // when type==='train', links to the Body workout/hike it represents
  calendarEventId?: string;        // present if mirrored from a synced device event (read-only)
  createdAt: number; 
  updatedAt: number;
}

export interface ProtocolBlockTemplate {
  startMin: number;
  endMin: number;
  label: string;
  type: BlockType;
}

export interface Protocol {
  id: string;
  name: string;
  description?: string;
  blocks: ProtocolBlockTemplate[];
  createdAt: number;
  updatedAt: number;
}

// ── Deep Work (Phase 12) ───────────────────────────────────────────────────

export type DeepWorkStatus = 'active' | 'completed';

export interface DeepWorkSession {
  id: string;               // dw_…
  blockId?: string;         // TimeBlock this session is tied to, if any
  startedAt: number;        // epoch ms
  endedAt?: number;         // epoch ms, set on stop
  durationSeconds: number;  // computed on stop; live elapsed is derived from startedAt while active
  status: DeepWorkStatus;
  updatedAt: number;
}

// ── Shadow Journal (Phase 13) ───────────────────────────────────────────────

export type ResistanceTag = 'none' | 'avoidance' | 'fear' | 'distraction' | 'fatigue' | 'doubt';

export interface JournalEntry {
  id: string;               // jr_…
  date: number;              // epoch ms — when the entry was written
  promptId?: string;         // JournalPrompt.id shown when writing, if any
  body: string;
  resistance: ResistanceTag;
  createdAt: number;
  updatedAt: number;
}

// ── Sleep & Recovery (Phase 21 data model / 22 UI / 23 staging) ────────────
// Live overnight BLE capture (Phase 19 native module) is out of scope here —
// this models a night from any RR source (dev import now, live capture later).

export type SleepStageType = 'wake' | 'nrem' | 'rem';

export interface SleepStage {
  startMs: number;
  endMs: number;
  stage: SleepStageType;
}

export interface SleepSession {
  id: string;               // sl_…
  startedAt: number;         // epoch ms
  endedAt: number;           // epoch ms
  rrIntervals: number[];     // raw RR series (ms) for the whole night
  recovery: NightlyRecovery; // Phase 20 engine output over the recovery window
  stages: SleepStage[];      // Phase 23 coarse wake/NREM/REM staging
  sleepScore: number;        // 0..100, experimental
  createdAt: number;
  updatedAt: number;
}

