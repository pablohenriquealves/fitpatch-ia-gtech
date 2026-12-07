/** Alinhado ao corpo esperado pelo back-end (`backend/src/types/workout.ts`). */
export interface WorkoutCheckInRequest {
  baseWorkoutRoutine: string;
  availableTimeMinutes: number;
  fatigueLevel: number;
  energyLevel?: number;
  historyNotes: string;
}

/** Exercício extraído da sugestão em JSON da API (streaming-safe). */
export interface ParsedExercise {
  id: string;
  name: string;
  setsAndReps: string;
  rest: string;
  load: string;
  note?: string;
}

/** Sugestão de treino parseada a partir do JSON em streaming. */
export interface ParsedWorkout {
  disclaimer: string;
  focus: string;
  exercises: ParsedExercise[];
}

export const EXPERIENCE_LEVELS = [
  "Iniciante",
  "Intermediário",
  "Avançado",
] as const;

export const MAIN_GOALS = [
  "Hipertrofia",
  "Força",
  "Emagrecimento / Condicionamento",
  "Saúde / Manutenção",
] as const;

export const EQUIPMENT_OPTIONS = [
  "Academia completa",
  "Academia básica / condomínio",
  "Em casa com halteres/elásticos",
  "Peso do corpo",
] as const;

export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export type MainGoal = (typeof MAIN_GOALS)[number];
export type EquipmentOption = (typeof EQUIPMENT_OPTIONS)[number];

export interface UserProfile {
  name?: string | null;
  age?: number | null;
  weightKg?: number | null;
  heightCm?: number | null;
  experienceLevel?: ExperienceLevel | null;
  goal?: MainGoal | null;
  equipment?: EquipmentOption | null;
  restrictions?: string | null;
}

export interface ExerciseLog {
  loadDone: string;
  repsDone: string;
}

export interface ActiveWorkoutState {
  workout: ParsedWorkout;
  checkInParams: WorkoutCheckInRequest;
  exerciseLogs: Record<string, ExerciseLog>;
  doneIds: string[];
}

export interface SwapExerciseRequest {
  currentExercise: ParsedExercise;
  otherExercises: ParsedExercise[];
  checkInParams: WorkoutCheckInRequest;
}
