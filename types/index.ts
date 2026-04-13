/**
 * Core type definitions for the FitnessTracker app.
 * These types are used across all features.
 */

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
}

// ─── Unit Types ────────────────────────────────────────────────────

export type WeightUnit = 'kg' | 'lbs' | 'machine';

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
}

// ─── Workout Types (placeholders for Phase 3) ──────────────────────

export interface WorkoutSet {
  id: string;
  setNumber: number;
  reps?: number;
  weight?: number;
  duration?: number; // seconds
  distance?: number; // in user's preferred unit
  completed: boolean;
  isWarmup: boolean;
  restTime?: number; // seconds
  timestamp?: number;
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
  rpe?: number; // 1-10
  heartRateReadings?: HeartRateReading[];
  calories?: number;
  trimp?: number;
  recoveryHR?: number;
  peakHR?: number;
  hrvRMSSD?: number;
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
}
