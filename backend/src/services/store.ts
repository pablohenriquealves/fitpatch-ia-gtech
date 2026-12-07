import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ActiveWorkoutPayload, UserProfile } from "../types/workout.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

export interface StoredActiveWorkout extends ActiveWorkoutPayload {
  status: "EM_ANDAMENTO";
  updatedAt: string;
}

export interface FinishedWorkoutRecord {
  id: string;
  finishedAt: string;
  focus: string;
  checkInParams: ActiveWorkoutPayload["checkInParams"];
  exercises: Array<{
    name: string;
    setsAndReps: string;
    loadDone: string;
    repsDone: string;
    done: boolean;
  }>;
}

interface UserDataRecord {
  profile: (UserProfile & { updatedAt: string }) | null;
  activeWorkout: StoredActiveWorkout | null;
  history: FinishedWorkoutRecord[];
}

interface StoreData {
  users: Record<string, UserDataRecord>;
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      return { users: {} };
    }
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed || typeof parsed !== "object" || !parsed.users) {
      return { users: {} };
    }
    return parsed;
  } catch {
    return { users: {} };
  }
}

function writeStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, STORE_FILE);
}

function ensureUserRecord(store: StoreData, userId: string): UserDataRecord {
  if (!store.users[userId]) {
    store.users[userId] = {
      profile: null,
      activeWorkout: null,
      history: [],
    };
  }
  return store.users[userId];
}

export function getUserProfile(userId: string): UserProfile | null {
  const store = readStore();
  return store.users[userId]?.profile ?? null;
}

export function upsertUserProfile(
  userId: string,
  profile: UserProfile,
): UserProfile & { updatedAt: string } {
  const store = readStore();
  const record = ensureUserRecord(store, userId);
  const next = {
    ...record.profile,
    ...profile,
    updatedAt: new Date().toISOString(),
  };
  record.profile = next;
  writeStore(store);
  return next;
}

export function getActiveWorkout(userId: string): StoredActiveWorkout | null {
  const store = readStore();
  return store.users[userId]?.activeWorkout ?? null;
}

export function saveActiveWorkout(
  userId: string,
  payload: ActiveWorkoutPayload,
): StoredActiveWorkout {
  const store = readStore();
  const record = ensureUserRecord(store, userId);
  const next: StoredActiveWorkout = {
    ...payload,
    status: "EM_ANDAMENTO",
    updatedAt: new Date().toISOString(),
  };
  record.activeWorkout = next;
  writeStore(store);
  return next;
}

export function clearActiveWorkout(userId: string): void {
  const store = readStore();
  const record = ensureUserRecord(store, userId);
  record.activeWorkout = null;
  writeStore(store);
}

export function appendWorkoutHistory(
  userId: string,
  payload: ActiveWorkoutPayload,
): FinishedWorkoutRecord {
  const store = readStore();
  const record = ensureUserRecord(store, userId);
  const doneSet = new Set(payload.doneIds);

  const entry: FinishedWorkoutRecord = {
    id: `wk_${Date.now()}`,
    finishedAt: new Date().toISOString(),
    focus: payload.workout.focus,
    checkInParams: payload.checkInParams,
    exercises: payload.workout.exercises.map((ex) => {
      const log = payload.exerciseLogs[ex.id];
      return {
        name: ex.name,
        setsAndReps: ex.setsAndReps,
        loadDone: log?.loadDone ?? "",
        repsDone: log?.repsDone ?? "",
        done: doneSet.has(ex.id),
      };
    }),
  };

  record.history.unshift(entry);
  if (record.history.length > 30) {
    record.history = record.history.slice(0, 30);
  }
  record.activeWorkout = null;
  writeStore(store);
  return entry;
}

export function getRecentFinishedWorkouts(
  userId: string,
  limit = 3,
): FinishedWorkoutRecord[] {
  const store = readStore();
  const history = store.users[userId]?.history ?? [];
  return history.slice(0, limit);
}
