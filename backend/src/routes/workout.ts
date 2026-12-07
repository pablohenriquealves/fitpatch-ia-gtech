import { Router, type Response } from "express";
import { optionalAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import {
  workoutCheckInSchema,
  type WorkoutCheckInRequest,
} from "../types/workout.js";
import { generateWorkoutStream } from "../services/gemini.js";
import {
  getRecentFinishedWorkouts,
  getUserProfile,
} from "../services/store.js";

export const workoutRouter = Router();

/**
 * POST /api/workout/generate
 */
workoutRouter.post(
  "/generate",
  optionalAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const validationResult = workoutCheckInSchema.safeParse(req.body);
      if (!validationResult.success) {
        res.status(400).json({
          error: "Validação falhou",
          details: validationResult.error.errors,
        });
        return;
      }

      const validatedData: WorkoutCheckInRequest = validationResult.data;
      const userProfile = req.userId ? getUserProfile(req.userId) : null;
      const recentWorkouts = req.userId
        ? getRecentFinishedWorkouts(req.userId, 3)
        : [];

      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Transfer-Encoding", "chunked");
      res.setHeader("Cache-Control", "no-cache, no-transform");

      const stream = await generateWorkoutStream(validatedData, {
        userProfile,
        recentWorkouts,
      });

      for await (const chunk of stream) {
        res.write(chunk.text());
      }

      res.end();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Erro desconhecido ao gerar treino";

      res.status(500).json({
        error: "Erro ao gerar treino",
        message: errorMessage,
      });
    }
  },
);
