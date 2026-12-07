import { z } from "zod";

/**
 * Schema Zod para validar o corpo da requisição de check-in de treino.
 */
export const workoutCheckInSchema = z.object({
  baseWorkoutRoutine: z.string().min(1, "baseWorkoutRoutine é obrigatório"),
  availableTimeMinutes: z
    .number()
    .min(15, "Tempo mínimo: 15 minutos")
    .max(180, "Tempo máximo: 180 minutos"),
  fatigueLevel: z.number().min(1, "Nível mínimo: 1").max(5, "Nível máximo: 5"),
  energyLevel: z
    .number()
    .min(1, "Nível mínimo: 1")
    .max(5, "Nível máximo: 5")
    .optional(),
  historyNotes: z.string().optional(),
});

export type WorkoutCheckInRequest = z.infer<typeof workoutCheckInSchema>;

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

export const userProfileSchema = z.object({
  name: z.string().trim().max(80, "Nome deve ter no máximo 80 caracteres").optional().nullable(),
  age: z
    .number()
    .int("Idade deve ser um número inteiro")
    .min(14, "Idade mínima: 14 anos")
    .max(100, "Idade máxima: 100 anos")
    .optional()
    .nullable(),
  weightKg: z
    .number()
    .min(30, "Peso mínimo: 30 kg")
    .max(300, "Peso máximo: 300 kg")
    .optional()
    .nullable(),
  heightCm: z
    .number()
    .int("Altura deve ser um número inteiro em cm")
    .min(100, "Altura mínima: 100 cm")
    .max(250, "Altura máxima: 250 cm")
    .optional()
    .nullable(),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).optional().nullable(),
  goal: z.enum(MAIN_GOALS).optional().nullable(),
  equipment: z.enum(EQUIPMENT_OPTIONS).optional().nullable(),
  restrictions: z
    .string()
    .trim()
    .max(150, "Restrições devem ter no máximo 150 caracteres")
    .optional()
    .nullable(),
});

export type UserProfile = z.infer<typeof userProfileSchema>;

export const exerciseItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  setsAndReps: z.string().min(1),
  rest: z.string().min(1),
  load: z.string().min(1),
  note: z.string().optional().nullable(),
});

export const exerciseLogSchema = z.object({
  loadDone: z.string().max(20),
  repsDone: z.string().max(20),
});

export const activeWorkoutPayloadSchema = z.object({
  workout: z.object({
    disclaimer: z.string().optional().default(""),
    focus: z.string(),
    exercises: z.array(exerciseItemSchema).min(1),
  }),
  checkInParams: workoutCheckInSchema,
  exerciseLogs: z.record(z.string(), exerciseLogSchema).default({}),
  doneIds: z.array(z.string()).default([]),
});

export type ActiveWorkoutPayload = z.infer<typeof activeWorkoutPayloadSchema>;

export const swapExerciseRequestSchema = z.object({
  currentExercise: exerciseItemSchema,
  otherExercises: z.array(exerciseItemSchema).default([]),
  checkInParams: workoutCheckInSchema,
});

export type SwapExerciseRequest = z.infer<typeof swapExerciseRequestSchema>;
