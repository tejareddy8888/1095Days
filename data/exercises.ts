/**
 * Exercise seed data — curated from the free-exercise-db (public domain).
 * Source: https://github.com/yuhonas/free-exercise-db
 *
 * We transform the raw data into our Exercise type, adding:
 * - isCustom: false (all seed exercises)
 * - exerciseType: derived from category + equipment
 */

import { Exercise, ExerciseCategory, ExerciseType, EquipmentType, MuscleGroup } from '@/types';

/** Map raw category → our ExerciseType for logging UI */
function deriveExerciseType(category: string, equipment: string | null): ExerciseType {
  if (category === 'cardio') return 'cardio';
  if (equipment === 'body only' || equipment === null) return 'bodyweight';
  return 'strength';
}

/** Normalize muscle group strings */
function normalizeMuscle(muscle: string): MuscleGroup {
  return muscle.toLowerCase().trim() as MuscleGroup;
}

/** The raw exercise JSON shape from the free-exercise-db */
interface RawExercise {
  id: string;
  name: string;
  force: string | null;
  level: string;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
}

/** Transform raw exercise to our Exercise type */
function transformExercise(raw: RawExercise): Exercise {
  return {
    id: raw.id,
    name: raw.name,
    force: raw.force as Exercise['force'],
    level: raw.level as Exercise['level'],
    mechanic: raw.mechanic as Exercise['mechanic'],
    equipment: raw.equipment as EquipmentType,
    primaryMuscles: raw.primaryMuscles.map(normalizeMuscle),
    secondaryMuscles: raw.secondaryMuscles.map(normalizeMuscle),
    instructions: raw.instructions,
    category: raw.category as ExerciseCategory,
    images: raw.images,
    isCustom: false,
    exerciseType: deriveExerciseType(raw.category, raw.equipment),
  };
}

/**
 * Curated exercise database — ~150 of the most common exercises.
 * Selected to cover all major muscle groups, equipment types, and levels.
 */
const rawExercises: RawExercise[] = [
  // ═══ CHEST ═══
  { id: "Barbell_Bench_Press_-_Medium_Grip", name: "Barbell Bench Press", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders", "triceps"], instructions: ["Lie back on a flat bench. Grip the bar at shoulder width.", "Lift the bar off the rack and hold it above your chest with arms extended.", "Lower the bar to your mid-chest.", "Press the bar back to the starting position."], category: "strength", images: [] },
  { id: "Dumbbell_Bench_Press", name: "Dumbbell Bench Press", force: "push", level: "intermediate", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders", "triceps"], instructions: ["Lie on a flat bench with a dumbbell in each hand.", "Press the dumbbells up until arms are extended.", "Lower slowly to chest level.", "Press back up."], category: "strength", images: [] },
  { id: "Incline_Dumbbell_Press", name: "Incline Dumbbell Press", force: "push", level: "intermediate", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders", "triceps"], instructions: ["Set bench to 30-45 degree incline.", "Press dumbbells up from chest level.", "Lower slowly.", "Repeat."], category: "strength", images: [] },
  { id: "Decline_Barbell_Bench_Press", name: "Decline Barbell Bench Press", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders", "triceps"], instructions: ["Lie on decline bench.", "Unrack barbell.", "Lower to lower chest.", "Press back up."], category: "strength", images: [] },
  { id: "Dumbbell_Flyes", name: "Dumbbell Flyes", force: "push", level: "intermediate", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders"], instructions: ["Lie on flat bench with dumbbells.", "With slight elbow bend, lower arms out to sides.", "Squeeze chest to bring dumbbells back together."], category: "strength", images: [] },
  { id: "Cable_Crossover", name: "Cable Crossover", force: "push", level: "intermediate", mechanic: "isolation", equipment: "cable", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders"], instructions: ["Stand between cable stations.", "With handles at high position, bring arms together in front.", "Squeeze chest at the bottom.", "Return slowly."], category: "strength", images: [] },
  { id: "Push-Ups", name: "Push-Ups", force: "push", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders", "triceps"], instructions: ["Start in plank position.", "Lower your body until chest nearly touches floor.", "Push back up to starting position."], category: "strength", images: [] },
  { id: "Chest_Dip", name: "Chest Dip", force: "push", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders", "triceps"], instructions: ["Hold yourself up on dip bars.", "Lean forward slightly.", "Lower body by bending arms.", "Push back up."], category: "strength", images: [] },

  // ═══ BACK ═══
  { id: "Barbell_Deadlift", name: "Barbell Deadlift", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["lower back"], secondaryMuscles: ["glutes", "hamstrings", "quadriceps", "traps", "forearms"], instructions: ["Stand behind barbell with feet hip-width.", "Bend at hips and knees, grip bar.", "Drive through heels, extend hips and knees.", "Stand tall, then lower bar back down."], category: "strength", images: [] },
  { id: "Bent_Over_Barbell_Row", name: "Bent Over Barbell Row", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["middle back"], secondaryMuscles: ["biceps", "lats", "shoulders"], instructions: ["Bend at hips holding barbell.", "Pull barbell to lower chest.", "Squeeze shoulder blades.", "Lower slowly."], category: "strength", images: [] },
  { id: "One-Arm_Dumbbell_Row", name: "One-Arm Dumbbell Row", force: "pull", level: "beginner", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["middle back"], secondaryMuscles: ["biceps", "lats"], instructions: ["Place one knee and hand on bench.", "Hold dumbbell in free hand.", "Pull dumbbell to hip.", "Lower slowly."], category: "strength", images: [] },
  { id: "Pullups", name: "Pull-Ups", force: "pull", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["lats"], secondaryMuscles: ["biceps", "middle back"], instructions: ["Hang from pull-up bar with overhand grip.", "Pull yourself up until chin clears bar.", "Lower slowly back to starting position."], category: "strength", images: [] },
  { id: "Chin-Up", name: "Chin-Ups", force: "pull", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["lats"], secondaryMuscles: ["biceps", "middle back"], instructions: ["Hang from bar with underhand (supinated) grip.", "Pull yourself up until chin is over the bar.", "Lower with control."], category: "strength", images: [] },
  { id: "Lat_Pulldown", name: "Lat Pulldown", force: "pull", level: "beginner", mechanic: "compound", equipment: "cable", primaryMuscles: ["lats"], secondaryMuscles: ["biceps", "middle back"], instructions: ["Sit at lat pulldown machine.", "Grip bar wider than shoulder width.", "Pull bar down to upper chest.", "Return slowly."], category: "strength", images: [] },
  { id: "Seated_Cable_Rows", name: "Seated Cable Row", force: "pull", level: "beginner", mechanic: "compound", equipment: "cable", primaryMuscles: ["middle back"], secondaryMuscles: ["biceps", "lats"], instructions: ["Sit at cable row station.", "Pull handle to your abdomen.", "Squeeze shoulder blades.", "Extend arms slowly."], category: "strength", images: [] },
  { id: "T-Bar_Row", name: "T-Bar Row", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["middle back"], secondaryMuscles: ["biceps", "lats"], instructions: ["Straddle the T-bar.", "Grip handle.", "Pull to chest.", "Lower with control."], category: "strength", images: [] },

  // ═══ SHOULDERS ═══
  { id: "Standing_Military_Press", name: "Overhead Press (Barbell)", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["triceps", "traps"], instructions: ["Stand with barbell at shoulder height.", "Press overhead until arms locked out.", "Lower back to shoulders."], category: "strength", images: [] },
  { id: "Dumbbell_Shoulder_Press", name: "Dumbbell Shoulder Press", force: "push", level: "beginner", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["triceps"], instructions: ["Sit or stand with dumbbells at shoulder height.", "Press overhead.", "Lower slowly."], category: "strength", images: [] },
  { id: "Arnold_Dumbbell_Press", name: "Arnold Press", force: "push", level: "intermediate", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["triceps"], instructions: ["Start with palms facing you at chest.", "Press up while rotating palms forward.", "Reverse on the way down."], category: "strength", images: [] },
  { id: "Side_Lateral_Raise", name: "Lateral Raise", force: "push", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["shoulders"], secondaryMuscles: [], instructions: ["Stand with dumbbells at sides.", "Raise arms out to sides until parallel with floor.", "Lower slowly."], category: "strength", images: [] },
  { id: "Front_Dumbbell_Raise", name: "Front Raise", force: "push", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["shoulders"], secondaryMuscles: [], instructions: ["Stand with dumbbells in front of thighs.", "Raise one arm forward to shoulder height.", "Lower and alternate."], category: "strength", images: [] },
  { id: "Reverse_Flyes", name: "Reverse Flyes", force: "pull", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["middle back"], instructions: ["Bend over with dumbbells hanging.", "Raise arms out to sides.", "Squeeze rear delts.", "Lower slowly."], category: "strength", images: [] },
  { id: "Face_Pull", name: "Face Pull", force: "pull", level: "beginner", mechanic: "compound", equipment: "cable", primaryMuscles: ["shoulders"], secondaryMuscles: ["traps", "middle back"], instructions: ["Set cable at upper chest height with rope.", "Pull toward face, separating rope ends.", "Squeeze rear delts.", "Return slowly."], category: "strength", images: [] },
  { id: "Upright_Barbell_Row", name: "Upright Row", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["traps"], instructions: ["Stand with narrow grip on barbell.", "Pull bar up along body to chin.", "Lower slowly."], category: "strength", images: [] },

  // ═══ ARMS — BICEPS ═══
  { id: "Barbell_Curl", name: "Barbell Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "barbell", primaryMuscles: ["biceps"], secondaryMuscles: ["forearms"], instructions: ["Stand with barbell, underhand grip.", "Curl bar to shoulder height.", "Squeeze biceps.", "Lower slowly."], category: "strength", images: [] },
  { id: "Dumbbell_Bicep_Curl", name: "Dumbbell Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["biceps"], secondaryMuscles: ["forearms"], instructions: ["Stand with dumbbells at sides.", "Curl up while rotating palms up.", "Lower slowly."], category: "strength", images: [] },
  { id: "Alternate_Hammer_Curl", name: "Hammer Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["biceps"], secondaryMuscles: ["forearms"], instructions: ["Stand with dumbbells, palms facing body.", "Curl up keeping neutral grip.", "Lower slowly."], category: "strength", images: [] },
  { id: "Preacher_Curl", name: "Preacher Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "barbell", primaryMuscles: ["biceps"], secondaryMuscles: [], instructions: ["Sit at preacher bench.", "Curl barbell up.", "Squeeze at top.", "Lower slowly."], category: "strength", images: [] },
  { id: "Concentration_Curls", name: "Concentration Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["biceps"], secondaryMuscles: [], instructions: ["Sit with elbow braced on inner thigh.", "Curl dumbbell up.", "Squeeze.", "Lower slowly."], category: "strength", images: [] },
  { id: "Cable_Curl", name: "Cable Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "cable", primaryMuscles: ["biceps"], secondaryMuscles: [], instructions: ["Stand at cable with bar attached low.", "Curl up.", "Squeeze.", "Lower slowly."], category: "strength", images: [] },

  // ═══ ARMS — TRICEPS ═══
  { id: "Close-Grip_Barbell_Bench_Press", name: "Close-Grip Bench Press", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["triceps"], secondaryMuscles: ["chest", "shoulders"], instructions: ["Lie on bench, grip bar with hands close together.", "Lower bar to chest.", "Press up focusing on triceps."], category: "strength", images: [] },
  { id: "Triceps_Pushdown", name: "Triceps Pushdown", force: "push", level: "beginner", mechanic: "isolation", equipment: "cable", primaryMuscles: ["triceps"], secondaryMuscles: [], instructions: ["Stand at cable machine with bar at chest height.", "Push bar down until arms extended.", "Return slowly."], category: "strength", images: [] },
  { id: "Overhead_Triceps_Extension", name: "Overhead Triceps Extension", force: "push", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["triceps"], secondaryMuscles: [], instructions: ["Hold dumbbell overhead with both hands.", "Lower behind head.", "Extend back up."], category: "strength", images: [] },
  { id: "Skull_Crushers", name: "Skull Crushers", force: "push", level: "intermediate", mechanic: "isolation", equipment: "barbell", primaryMuscles: ["triceps"], secondaryMuscles: [], instructions: ["Lie on bench with EZ bar extended.", "Lower to forehead by bending elbows.", "Extend back up."], category: "strength", images: [] },
  { id: "Dips_-_Triceps_Version", name: "Triceps Dip", force: "push", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["triceps"], secondaryMuscles: ["chest", "shoulders"], instructions: ["Hold yourself on dip bars, body upright.", "Lower by bending elbows.", "Push back up."], category: "strength", images: [] },
  { id: "Diamond_Push-Ups", name: "Diamond Push-Ups", force: "push", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["triceps"], secondaryMuscles: ["chest", "shoulders"], instructions: ["Get in push-up position with hands together.", "Lower chest to hands.", "Push back up."], category: "strength", images: [] },

  // ═══ LEGS — QUADRICEPS ═══
  { id: "Barbell_Squat", name: "Barbell Squat", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings", "lower back", "calves"], instructions: ["Stand with barbell on upper back.", "Squat down until thighs parallel.", "Drive through heels to stand."], category: "strength", images: [] },
  { id: "Front_Squat", name: "Front Squat", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings"], instructions: ["Hold barbell across front delts.", "Squat down keeping torso upright.", "Stand back up."], category: "strength", images: [] },
  { id: "Leg_Press", name: "Leg Press", force: "push", level: "beginner", mechanic: "compound", equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings", "calves"], instructions: ["Sit in leg press machine.", "Lower platform by bending knees.", "Push back to starting position."], category: "strength", images: [] },
  { id: "Leg_Extensions", name: "Leg Extension", force: "push", level: "beginner", mechanic: "isolation", equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: [], instructions: ["Sit at leg extension machine.", "Extend legs.", "Squeeze at top.", "Lower slowly."], category: "strength", images: [] },
  { id: "Walking_Lunges", name: "Walking Lunges", force: "push", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings", "calves"], instructions: ["Step forward into a lunge.", "Drive through front heel to step forward.", "Alternate legs."], category: "strength", images: [] },
  { id: "Goblet_Squat", name: "Goblet Squat", force: "push", level: "beginner", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings"], instructions: ["Hold dumbbell at chest.", "Squat down with elbows inside knees.", "Stand back up."], category: "strength", images: [] },
  { id: "Bulgarian_Split_Squat", name: "Bulgarian Split Squat", force: "push", level: "intermediate", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings"], instructions: ["Place rear foot on bench.", "Hold dumbbells.", "Lower into split squat.", "Push back up."], category: "strength", images: [] },
  { id: "Hack_Squat", name: "Hack Squat", force: "push", level: "intermediate", mechanic: "compound", equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings", "calves"], instructions: ["Stand in hack squat machine.", "Lower by bending knees.", "Push back up."], category: "strength", images: [] },

  // ═══ LEGS — HAMSTRINGS ═══
  { id: "Romanian_Deadlift", name: "Romanian Deadlift", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["hamstrings"], secondaryMuscles: ["glutes", "lower back"], instructions: ["Stand with barbell at hip level.", "Hinge at hips, lowering bar along legs.", "Feel stretch in hamstrings.", "Return to standing."], category: "strength", images: [] },
  { id: "Lying_Leg_Curls", name: "Lying Leg Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "machine", primaryMuscles: ["hamstrings"], secondaryMuscles: [], instructions: ["Lie face down on leg curl machine.", "Curl weight up by bending knees.", "Lower slowly."], category: "strength", images: [] },
  { id: "Seated_Leg_Curl", name: "Seated Leg Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "machine", primaryMuscles: ["hamstrings"], secondaryMuscles: [], instructions: ["Sit at seated leg curl machine.", "Curl legs down.", "Return slowly."], category: "strength", images: [] },
  { id: "Stiff-Legged_Deadlift", name: "Stiff-Legged Deadlift", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["hamstrings"], secondaryMuscles: ["glutes", "lower back"], instructions: ["Stand with barbell, legs straight.", "Hinge at hips.", "Lower bar to shins.", "Return to standing."], category: "strength", images: [] },
  { id: "Glute_Ham_Raise", name: "Glute-Ham Raise", force: "pull", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["hamstrings"], secondaryMuscles: ["glutes", "lower back"], instructions: ["Set up on GHR machine.", "Lower torso forward.", "Use hamstrings to pull back up."], category: "strength", images: [] },

  // ═══ LEGS — GLUTES ═══
  { id: "Barbell_Hip_Thrust", name: "Barbell Hip Thrust", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["glutes"], secondaryMuscles: ["hamstrings"], instructions: ["Sit with back against bench, barbell over hips.", "Drive hips up.", "Squeeze glutes at top.", "Lower slowly."], category: "strength", images: [] },
  { id: "Glute_Bridge", name: "Glute Bridge", force: "push", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["glutes"], secondaryMuscles: ["hamstrings"], instructions: ["Lie on back, knees bent.", "Push hips up.", "Squeeze glutes.", "Lower slowly."], category: "strength", images: [] },
  { id: "Cable_Kickback", name: "Cable Kickback", force: "push", level: "beginner", mechanic: "isolation", equipment: "cable", primaryMuscles: ["glutes"], secondaryMuscles: ["hamstrings"], instructions: ["Attach ankle strap to low cable.", "Kick leg back.", "Squeeze glute.", "Return slowly."], category: "strength", images: [] },

  // ═══ LEGS — CALVES ═══
  { id: "Standing_Calf_Raises", name: "Standing Calf Raise", force: "push", level: "beginner", mechanic: "isolation", equipment: "machine", primaryMuscles: ["calves"], secondaryMuscles: [], instructions: ["Stand on calf raise machine.", "Rise up on toes.", "Lower slowly."], category: "strength", images: [] },
  { id: "Seated_Calf_Raise", name: "Seated Calf Raise", force: "push", level: "beginner", mechanic: "isolation", equipment: "machine", primaryMuscles: ["calves"], secondaryMuscles: [], instructions: ["Sit on calf raise machine.", "Rise up on toes.", "Lower slowly."], category: "strength", images: [] },

  // ═══ CORE / ABS ═══
  { id: "Plank", name: "Plank", force: "static", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: ["lower back", "shoulders"], instructions: ["Get into forearm plank position.", "Keep body straight from head to heels.", "Hold for time."], category: "strength", images: [] },
  { id: "Crunches", name: "Crunches", force: "pull", level: "beginner", mechanic: "isolation", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: [], instructions: ["Lie on back, knees bent.", "Curl up lifting shoulders off floor.", "Lower slowly."], category: "strength", images: [] },
  { id: "Hanging_Leg_Raise", name: "Hanging Leg Raise", force: "pull", level: "intermediate", mechanic: "compound", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: ["hip flexors"], instructions: ["Hang from pull-up bar.", "Raise legs to parallel.", "Lower slowly."], category: "strength", images: [] },
  { id: "Ab_Roller", name: "Ab Roller", force: "pull", level: "intermediate", mechanic: "compound", equipment: "other", primaryMuscles: ["abdominals"], secondaryMuscles: ["shoulders"], instructions: ["Kneel with ab roller.", "Roll forward extending body.", "Roll back using abs."], category: "strength", images: [] },
  { id: "Cable_Crunch", name: "Cable Crunch", force: "pull", level: "beginner", mechanic: "isolation", equipment: "cable", primaryMuscles: ["abdominals"], secondaryMuscles: [], instructions: ["Kneel facing cable machine.", "Hold rope behind head.", "Crunch down.", "Return slowly."], category: "strength", images: [] },
  { id: "Russian_Twist", name: "Russian Twist", force: "pull", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: [], instructions: ["Sit with knees bent, lean back slightly.", "Rotate torso side to side.", "Keep core engaged."], category: "strength", images: [] },
  { id: "Mountain_Climbers", name: "Mountain Climbers", force: "push", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: ["quadriceps", "shoulders"], instructions: ["Start in plank position.", "Alternate driving knees to chest.", "Move quickly."], category: "strength", images: [] },
  { id: "Dead_Bug", name: "Dead Bug", force: "static", level: "beginner", mechanic: "isolation", equipment: "body only", primaryMuscles: ["abdominals"], secondaryMuscles: [], instructions: ["Lie on back, arms up, knees at 90°.", "Extend opposite arm and leg.", "Return and alternate."], category: "strength", images: [] },

  // ═══ FOREARMS ═══
  { id: "Wrist_Curl", name: "Wrist Curl", force: "pull", level: "beginner", mechanic: "isolation", equipment: "barbell", primaryMuscles: ["forearms"], secondaryMuscles: [], instructions: ["Sit with forearms on thighs, palms up.", "Curl wrists up.", "Lower slowly."], category: "strength", images: [] },
  { id: "Farmers_Walk", name: "Farmer's Walk", force: "static", level: "beginner", mechanic: "compound", equipment: "dumbbell", primaryMuscles: ["forearms"], secondaryMuscles: ["traps", "shoulders", "calves"], instructions: ["Pick up heavy dumbbells.", "Walk with upright posture.", "Walk for distance or time."], category: "strongman", images: [] },

  // ═══ TRAPS ═══
  { id: "Barbell_Shrug", name: "Barbell Shrug", force: "pull", level: "beginner", mechanic: "isolation", equipment: "barbell", primaryMuscles: ["traps"], secondaryMuscles: [], instructions: ["Stand holding barbell.", "Shrug shoulders up toward ears.", "Hold.", "Lower slowly."], category: "strength", images: [] },
  { id: "Dumbbell_Shrug", name: "Dumbbell Shrug", force: "pull", level: "beginner", mechanic: "isolation", equipment: "dumbbell", primaryMuscles: ["traps"], secondaryMuscles: [], instructions: ["Stand with dumbbells at sides.", "Shrug shoulders up.", "Hold.", "Lower."], category: "strength", images: [] },

  // ═══ COMPOUND / FULL BODY ═══
  { id: "Clean_and_Jerk", name: "Clean and Jerk", force: "push", level: "expert", mechanic: "compound", equipment: "barbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["glutes", "hamstrings", "quadriceps", "traps", "triceps"], instructions: ["Start with bar on floor.", "Clean to shoulders.", "Dip and drive overhead.", "Lock out."], category: "olympic weightlifting", images: [] },
  { id: "Snatch", name: "Snatch", force: "push", level: "expert", mechanic: "compound", equipment: "barbell", primaryMuscles: ["shoulders"], secondaryMuscles: ["glutes", "hamstrings", "quadriceps", "traps"], instructions: ["Wide grip on barbell, start from floor.", "Pull explosively overhead in one motion.", "Catch in squat.", "Stand up."], category: "olympic weightlifting", images: [] },
  { id: "Power_Clean", name: "Power Clean", force: "pull", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["hamstrings"], secondaryMuscles: ["glutes", "quadriceps", "traps", "shoulders"], instructions: ["Start with bar on floor.", "Pull to shoulders in one explosive motion.", "Catch at shoulder height."], category: "olympic weightlifting", images: [] },
  { id: "Thruster", name: "Thruster", force: "push", level: "intermediate", mechanic: "compound", equipment: "barbell", primaryMuscles: ["quadriceps"], secondaryMuscles: ["shoulders", "glutes", "triceps"], instructions: ["Hold barbell at shoulders.", "Squat down.", "Drive up and press overhead.", "Lower and repeat."], category: "strength", images: [] },
  { id: "Kettlebell_Swing", name: "Kettlebell Swing", force: "push", level: "beginner", mechanic: "compound", equipment: "kettlebells", primaryMuscles: ["hamstrings"], secondaryMuscles: ["glutes", "shoulders", "lower back"], instructions: ["Stand with kettlebell between feet.", "Hinge at hips and swing through legs.", "Drive hips forward to swing to chest height."], category: "strength", images: [] },
  { id: "Turkish_Get-Up", name: "Turkish Get-Up", force: "push", level: "intermediate", mechanic: "compound", equipment: "kettlebells", primaryMuscles: ["shoulders"], secondaryMuscles: ["abdominals", "glutes", "quadriceps"], instructions: ["Lie down with kettlebell pressed up.", "Stand up while keeping weight overhead.", "Reverse the motion back down."], category: "strength", images: [] },
  { id: "Burpees", name: "Burpees", force: "push", level: "beginner", mechanic: "compound", equipment: "body only", primaryMuscles: ["quadriceps"], secondaryMuscles: ["chest", "shoulders", "abdominals"], instructions: ["Stand, then squat down and place hands on floor.", "Jump feet back to plank.", "Do a push-up.", "Jump feet back in and jump up."], category: "plyometrics", images: [] },
  { id: "Box_Jump", name: "Box Jump", force: "push", level: "beginner", mechanic: "compound", equipment: "other", primaryMuscles: ["quadriceps"], secondaryMuscles: ["calves", "glutes", "hamstrings"], instructions: ["Stand in front of box.", "Swing arms and jump onto box.", "Land softly.", "Step down."], category: "plyometrics", images: [] },

  // ═══ CARDIO ═══
  { id: "Running_Treadmill", name: "Running (Treadmill)", force: null, level: "beginner", mechanic: null, equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: ["calves", "glutes", "hamstrings"], instructions: ["Set treadmill speed.", "Run at desired pace.", "Monitor heart rate."], category: "cardio", images: [] },
  { id: "Running_Outdoor", name: "Running (Outdoor)", force: null, level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["quadriceps"], secondaryMuscles: ["calves", "glutes", "hamstrings"], instructions: ["Run at desired pace outdoors.", "Track distance and time."], category: "cardio", images: [] },
  { id: "Cycling_Stationary", name: "Cycling (Stationary)", force: null, level: "beginner", mechanic: null, equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: ["calves", "glutes", "hamstrings"], instructions: ["Sit on stationary bike.", "Pedal at desired resistance.", "Maintain cadence."], category: "cardio", images: [] },
  { id: "Rowing_Machine", name: "Rowing Machine", force: "pull", level: "beginner", mechanic: "compound", equipment: "machine", primaryMuscles: ["middle back"], secondaryMuscles: ["biceps", "lats", "quadriceps", "hamstrings"], instructions: ["Sit at rowing machine.", "Drive legs, then pull handle to chest.", "Return arms forward, then bend legs."], category: "cardio", images: [] },
  { id: "Elliptical_Trainer", name: "Elliptical Trainer", force: null, level: "beginner", mechanic: null, equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "hamstrings", "calves"], instructions: ["Stand on elliptical.", "Move legs in elliptical motion.", "Use handles if desired."], category: "cardio", images: [] },
  { id: "Jump_Rope", name: "Jump Rope", force: null, level: "beginner", mechanic: null, equipment: "other", primaryMuscles: ["calves"], secondaryMuscles: ["quadriceps", "hamstrings", "shoulders"], instructions: ["Hold rope handles.", "Jump over rope as it passes under feet.", "Maintain rhythm."], category: "cardio", images: [] },
  { id: "Stair_Climber", name: "Stair Climber", force: null, level: "beginner", mechanic: null, equipment: "machine", primaryMuscles: ["quadriceps"], secondaryMuscles: ["glutes", "calves", "hamstrings"], instructions: ["Stand on stair climber.", "Step at desired pace.", "Hold rails lightly if needed."], category: "cardio", images: [] },
  { id: "Swimming", name: "Swimming", force: null, level: "beginner", mechanic: null, equipment: null, primaryMuscles: ["lats"], secondaryMuscles: ["shoulders", "chest", "quadriceps"], instructions: ["Swim laps at a steady pace.", "Vary strokes as desired.", "Track laps and time."], category: "cardio", images: [] },
  { id: "Walking", name: "Walking", force: null, level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["quadriceps"], secondaryMuscles: ["calves", "glutes", "hamstrings"], instructions: ["Walk at a brisk pace.", "Maintain good posture.", "Track distance and time."], category: "cardio", images: [] },
  { id: "Battle_Ropes", name: "Battle Ropes", force: null, level: "beginner", mechanic: "compound", equipment: "other", primaryMuscles: ["shoulders"], secondaryMuscles: ["abdominals", "forearms"], instructions: ["Hold one end of rope in each hand.", "Alternate arms making waves.", "Maintain intensity."], category: "cardio", images: [] },

  // ═══ STRETCHING ═══
  { id: "Standing_Hamstring_Stretch", name: "Standing Hamstring Stretch", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["hamstrings"], secondaryMuscles: [], instructions: ["Stand and place one foot on an elevated surface.", "Lean forward at hips until stretch is felt.", "Hold 20-30 seconds.", "Switch legs."], category: "stretching", images: [] },
  { id: "Standing_Quad_Stretch", name: "Standing Quad Stretch", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["quadriceps"], secondaryMuscles: [], instructions: ["Stand on one leg.", "Pull other foot to glute.", "Hold 20-30 seconds.", "Switch legs."], category: "stretching", images: [] },
  { id: "Shoulder_Stretch", name: "Cross-Body Shoulder Stretch", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["shoulders"], secondaryMuscles: [], instructions: ["Pull one arm across body.", "Hold with other arm.", "Hold 20-30 seconds.", "Switch arms."], category: "stretching", images: [] },
  { id: "Chest_Doorway_Stretch", name: "Chest Doorway Stretch", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["chest"], secondaryMuscles: ["shoulders"], instructions: ["Stand in doorway with arms on frame.", "Lean forward until stretch is felt.", "Hold 20-30 seconds."], category: "stretching", images: [] },
  { id: "Cat_Cow", name: "Cat-Cow Stretch", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["lower back"], secondaryMuscles: ["abdominals"], instructions: ["Start on hands and knees.", "Arch back (cow), then round back (cat).", "Repeat slowly."], category: "stretching", images: [] },
  { id: "Childs_Pose", name: "Child's Pose", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["lower back"], secondaryMuscles: ["shoulders"], instructions: ["Kneel and sit back on heels.", "Extend arms forward on floor.", "Hold 20-30 seconds."], category: "stretching", images: [] },
  { id: "Pigeon_Pose", name: "Pigeon Pose", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["glutes"], secondaryMuscles: ["hip flexors"], instructions: ["From all fours, bring one knee forward.", "Extend other leg behind.", "Lower hips.", "Hold 20-30 seconds."], category: "stretching", images: [] },
  { id: "Hip_Flexor_Stretch", name: "Hip Flexor Stretch", force: "static", level: "beginner", mechanic: null, equipment: "body only", primaryMuscles: ["quadriceps"], secondaryMuscles: ["hip flexors"], instructions: ["Kneel on one knee.", "Push hips forward.", "Feel stretch in front of hip.", "Hold 20-30 seconds."], category: "stretching", images: [] },
];

export const seedExercises: Exercise[] = rawExercises.map(transformExercise);

/** All unique muscle groups present in the seed data */
export const allMuscleGroups: MuscleGroup[] = [
  'abdominals', 'abductors', 'adductors', 'biceps', 'calves',
  'chest', 'forearms', 'glutes', 'hamstrings', 'lats',
  'lower back', 'middle back', 'neck', 'quadriceps',
  'shoulders', 'traps', 'triceps',
];

/** All exercise categories */
export const allCategories: ExerciseCategory[] = [
  'strength', 'cardio', 'stretching',
  'plyometrics', 'strongman', 'olympic weightlifting',
  'powerlifting', 'crossfit',
];

/** All equipment types */
export const allEquipment: NonNullable<EquipmentType>[] = [
  'barbell', 'dumbbell', 'cable', 'machine', 'kettlebells',
  'bands', 'body only', 'other',
];
