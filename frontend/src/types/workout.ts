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
