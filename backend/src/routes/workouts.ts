import { Router, type Response } from "express";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { generateSwapExercise } from "../services/gemini.js";
import {
  appendWorkoutHistory,
  clearActiveWorkout,
  getActiveWorkout,
  getUserProfile,
  saveActiveWorkout,
} from "../services/store.js";
import {
  activeWorkoutPayloadSchema,
  swapExerciseRequestSchema,
} from "../types/workout.js";

export const workoutsRouter = Router();

workoutsRouter.use(requireAuth);

workoutsRouter.get("/active", (req: AuthenticatedRequest, res: Response) => {
  const active = getActiveWorkout(req.userId!);
  res.json({ activeWorkout: active });
});

workoutsRouter.put("/active", (req: AuthenticatedRequest, res: Response) => {
  const parsed = activeWorkoutPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Dados de treino ativo inválidos",
      details: parsed.error.errors,
    });
    return;
  }

  const saved = saveActiveWorkout(req.userId!, parsed.data);
  res.json({ activeWorkout: saved });
});

workoutsRouter.delete("/active", (req: AuthenticatedRequest, res: Response) => {
  clearActiveWorkout(req.userId!);
  res.json({ ok: true });
});

workoutsRouter.post("/finish", (req: AuthenticatedRequest, res: Response) => {
  const parsed = activeWorkoutPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Dados do treino finalizado inválidos",
      details: parsed.error.errors,
    });
    return;
  }

  const saved = appendWorkoutHistory(req.userId!, parsed.data);
  res.json({ finishedWorkout: saved });
});

workoutsRouter.post(
  "/swap-exercise",
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = swapExerciseRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: "Dados para troca de exercício inválidos",
          details: parsed.error.errors,
        });
        return;
      }

      const profile = getUserProfile(req.userId!);
      const replacement = await generateSwapExercise(parsed.data, profile);

      res.json({
        exercise: {
          id: parsed.data.currentExercise.id,
          name: replacement.nome,
          setsAndReps: replacement.seriesRepeticoes,
          rest: replacement.descanso,
          load: replacement.cargaSugerida,
          ...(replacement.dicaExecucao ? { note: replacement.dicaExecucao } : {}),
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Erro ao substituir exercício";
      res.status(500).json({ error: message });
    }
  },
);
