import { Router, type Response } from "express";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { getUserProfile, upsertUserProfile } from "../services/store.js";
import { userProfileSchema } from "../types/workout.js";

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get("/", (req: AuthenticatedRequest, res: Response) => {
  const profile = getUserProfile(req.userId!);
  res.json({ profile: profile ?? {} });
});

function handleUpdateProfile(req: AuthenticatedRequest, res: Response) {
  const parsed = userProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Dados de perfil inválidos",
      details: parsed.error.errors,
    });
    return;
  }

  const saved = upsertUserProfile(req.userId!, parsed.data);
  res.json({ profile: saved });
}

profileRouter.put("/", handleUpdateProfile);
profileRouter.patch("/", handleUpdateProfile);
