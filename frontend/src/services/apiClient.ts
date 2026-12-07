import { auth } from "./firebase.js";
import { getWorkoutApiBase } from "./workoutStream.js";
import type {
  ActiveWorkoutState,
  ParsedExercise,
  SwapExerciseRequest,
  UserProfile,
} from "../types/workout.js";

function apiUrl(path: string): string {
  const base = getWorkoutApiBase().replace(/\/$/, "");
  return `${base}${path}`;
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Erro HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.error || body.message || message;
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function fetchUserProfile(): Promise<UserProfile> {
  const res = await fetch(apiUrl("/api/profile"), {
    method: "GET",
    headers: await authHeaders(),
  });
  const data = await handleJson<{ profile: UserProfile }>(res);
  return data.profile ?? {};
}

export async function saveUserProfile(
  profile: UserProfile,
): Promise<UserProfile> {
  const res = await fetch(apiUrl("/api/profile"), {
    method: "PUT",
    headers: await authHeaders(),
    body: JSON.stringify(profile),
  });
  const data = await handleJson<{ profile: UserProfile }>(res);
  return data.profile;
}

export async function fetchActiveWorkout(): Promise<ActiveWorkoutState | null> {
  const res = await fetch(apiUrl("/api/workouts/active"), {
    method: "GET",
    headers: await authHeaders(),
  });
  const data = await handleJson<{ activeWorkout: ActiveWorkoutState | null }>(
    res,
  );
  return data.activeWorkout ?? null;
}

export async function saveActiveWorkout(
  state: ActiveWorkoutState,
): Promise<void> {
  const res = await fetch(apiUrl("/api/workouts/active"), {
    method: "PUT",
    headers: await authHeaders(),
    body: JSON.stringify(state),
  });
  await handleJson(res);
}

export async function deleteActiveWorkout(): Promise<void> {
  const res = await fetch(apiUrl("/api/workouts/active"), {
    method: "DELETE",
    headers: await authHeaders(),
  });
  await handleJson(res);
}

export async function finishWorkoutApi(
  state: ActiveWorkoutState,
): Promise<void> {
  const res = await fetch(apiUrl("/api/workouts/finish"), {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(state),
  });
  await handleJson(res);
}

export async function swapExerciseApi(
  payload: SwapExerciseRequest,
): Promise<ParsedExercise> {
  const res = await fetch(apiUrl("/api/workouts/swap-exercise"), {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await handleJson<{ exercise: ParsedExercise }>(res);
  return data.exercise;
}
