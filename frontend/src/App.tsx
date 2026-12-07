import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  Dumbbell,
  Loader2,
  LogOut,
  Trash2,
  User,
  UserCog,
} from "lucide-react";
import { AuthForm } from "./components/AuthForm.js";
import { CheckInForm } from "./components/CheckInForm.js";
import { ExerciseCard } from "./components/ExerciseCard.js";
import { IosInstallModal } from "./components/IosInstallModal.js";
import { ProfileModal } from "./components/ProfileModal.js";
import {
  ExerciseCardSkeleton,
  FocusSkeleton,
} from "./components/WorkoutSkeletons.js";
import { parseAdaptedWorkoutText } from "./utils/parseWorkoutText.js";
import { streamWorkoutGeneration } from "./services/workoutStream.js";
import {
  deleteActiveWorkout,
  fetchActiveWorkout,
  fetchUserProfile,
  finishWorkoutApi,
  saveActiveWorkout,
  swapExerciseApi,
} from "./services/apiClient.js";
import { logout } from "./services/authService.js";
import { useAuth } from "./hooks/useAuth.js";
import { usePwaInstall } from "./hooks/usePwaInstall.js";
import type {
  ActiveWorkoutState,
  ExerciseLog,
  ParsedWorkout,
  UserProfile,
  WorkoutCheckInRequest,
} from "./types/workout.js";

type WorkoutScreen = "form" | "workout";

function getActiveStorageKey(uid: string): string {
  return `fitpatch_active_workout_${uid}`;
}

function getProfileOnboardedKey(uid: string): string {
  return `fitpatch_profile_onboarded_${uid}`;
}

function hasProfileDetails(profile: UserProfile): boolean {
  return Boolean(
    profile.age != null ||
      profile.weightKg != null ||
      profile.heightCm != null ||
      profile.experienceLevel ||
      profile.goal ||
      profile.equipment ||
      profile.restrictions?.trim(),
  );
}

function readLocalActiveWorkout(uid: string): ActiveWorkoutState | null {
  try {
    const raw = localStorage.getItem(getActiveStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveWorkoutState;
    if (
      parsed &&
      parsed.workout &&
      Array.isArray(parsed.workout.exercises) &&
      parsed.workout.exercises.length > 0 &&
      parsed.checkInParams
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const { user, authState } = useAuth();
  const { isStandalone, hasNativePrompt, promptInstall } = usePwaInstall();

  const [screen, setScreen] = useState<WorkoutScreen>("form");
  const [streamedText, setStreamedText] = useState("");
  const [activeWorkoutOverride, setActiveWorkoutOverride] =
    useState<ParsedWorkout | null>(null);
  const [checkInParams, setCheckInParams] =
    useState<WorkoutCheckInRequest | null>(null);
  const [exerciseLogs, setExerciseLogs] = useState<Record<string, ExerciseLog>>(
    {},
  );
  const [doneIds, setDoneIds] = useState<ReadonlySet<string>>(() => new Set());

  const [loading, setLoading] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showIosInstallModal, setShowIosInstallModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile>({});

  const streamedTextRef = useRef("");
  streamedTextRef.current = streamedText;

  const parsedStreamingWorkout = useMemo(
    () => parseAdaptedWorkoutText(streamedText),
    [streamedText],
  );

  const currentWorkout = activeWorkoutOverride ?? parsedStreamingWorkout;

  const showFocusSkeleton = loading && !currentWorkout.focus.trim();
  const showExerciseSkeletons =
    loading && currentWorkout.exercises.length === 0;

  // Carrega perfil e restaura treino ativo ao autenticar (F5-safe)
  useEffect(() => {
    if (authState !== "authenticated" || !user?.uid) {
      return;
    }

    const uid = user.uid;
    let cancelled = false;

    const localSaved = readLocalActiveWorkout(uid);
    if (localSaved) {
      setActiveWorkoutOverride(localSaved.workout);
      setCheckInParams(localSaved.checkInParams);
      setExerciseLogs(localSaved.exerciseLogs ?? {});
      setDoneIds(new Set(localSaved.doneIds ?? []));
      setScreen("workout");
    }

    void fetchUserProfile()
      .then((profile) => {
        if (cancelled) return;
        setUserProfile(profile);
        if (!localSaved && !hasProfileDetails(profile)) {
          try {
            const alreadyOnboarded = localStorage.getItem(
              getProfileOnboardedKey(uid),
            );
            if (!alreadyOnboarded) {
              setShowProfileModal(true);
            }
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {
        if (cancelled || localSaved) return;
        try {
          const alreadyOnboarded = localStorage.getItem(
            getProfileOnboardedKey(uid),
          );
          if (!alreadyOnboarded) {
            setShowProfileModal(true);
          }
        } catch {
          // ignore storage errors
        }
      });

    void fetchActiveWorkout()
      .then((remoteSaved) => {
        if (cancelled || !remoteSaved) return;
        if (!localSaved) {
          setActiveWorkoutOverride(remoteSaved.workout);
          setCheckInParams(remoteSaved.checkInParams);
          setExerciseLogs(remoteSaved.exerciseLogs ?? {});
          setDoneIds(new Set(remoteSaved.doneIds ?? []));
          setScreen("workout");
          try {
            localStorage.setItem(
              getActiveStorageKey(uid),
              JSON.stringify(remoteSaved),
            );
          } catch {
            // ignore quota errors
          }
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [authState, user?.uid]);

  // Salvamento contínuo do treino ativo (localStorage imediato + backend debounced)
  useEffect(() => {
    if (
      authState !== "authenticated" ||
      !user?.uid ||
      screen !== "workout" ||
      loading ||
      !checkInParams ||
      currentWorkout.exercises.length === 0
    ) {
      return;
    }

    const state: ActiveWorkoutState = {
      workout: currentWorkout,
      checkInParams,
      exerciseLogs,
      doneIds: Array.from(doneIds),
    };

    try {
      localStorage.setItem(getActiveStorageKey(user.uid), JSON.stringify(state));
    } catch {
      // ignore quota errors
    }

    const timer = window.setTimeout(() => {
      void saveActiveWorkout(state).catch(() => undefined);
    }, 600);

    return () => window.clearTimeout(timer);
  }, [
    authState,
    user?.uid,
    screen,
    loading,
    checkInParams,
    currentWorkout,
    exerciseLogs,
    doneIds,
  ]);

  const clearActiveState = useCallback(() => {
    if (user?.uid) {
      try {
        localStorage.removeItem(getActiveStorageKey(user.uid));
      } catch {
        // ignore
      }
    }
    setScreen("form");
    setStreamedText("");
    setActiveWorkoutOverride(null);
    setCheckInParams(null);
    setExerciseLogs({});
    setDoneIds(new Set());
    setConfirmDiscard(false);
    setSwappingId(null);
    setError(null);
    setLoading(false);
  }, [user?.uid]);

  const toggleExerciseDone = useCallback((id: string) => {
    setDoneIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const updateExerciseLog = useCallback(
    (id: string, field: keyof ExerciseLog, value: string) => {
      setExerciseLogs((prev) => ({
        ...prev,
        [id]: {
          loadDone: prev[id]?.loadDone ?? "",
          repsDone: prev[id]?.repsDone ?? "",
          [field]: value,
        },
      }));
    },
    [],
  );

  const runGeneration = useCallback((payload: WorkoutCheckInRequest) => {
    setError(null);
    setStreamedText("");
    streamedTextRef.current = "";
    setActiveWorkoutOverride(null);
    setCheckInParams(payload);
    setExerciseLogs({});
    setDoneIds(new Set());
    setConfirmDiscard(false);
    setLoading(true);
    setScreen("workout");

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const finalParsed = parseAdaptedWorkoutText(streamedTextRef.current);
      if (finalParsed.exercises.length > 0) {
        setActiveWorkoutOverride(finalParsed);
      }
      setLoading(false);
    };

    void streamWorkoutGeneration(payload, {
      onTextChunk: (text) => {
        setStreamedText((prev) => {
          const next = prev + text;
          streamedTextRef.current = next;
          return next;
        });
      },
      onDone: () => {
        finish();
      },
      onError: (message) => {
        setError(message);
        finish();
      },
    }).catch((e: unknown) => {
      setError(
        e instanceof Error ? e.message : "Falha ao conectar ao servidor.",
      );
      finish();
    });
  }, []);

  const handleBackToCheckIn = () => {
    clearActiveState();
    void deleteActiveWorkout().catch(() => undefined);
  };

  const handleDiscardWorkout = async () => {
    clearActiveState();
    void deleteActiveWorkout().catch(() => undefined);
  };

  const handleFinalizeWorkout = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      if (checkInParams && currentWorkout.exercises.length > 0) {
        await finishWorkoutApi({
          workout: currentWorkout,
          checkInParams,
          exerciseLogs,
          doneIds: Array.from(doneIds),
        }).catch(() => undefined);
      }
      clearActiveState();
    } finally {
      setFinishing(false);
    }
  };

  const handleSwapExercise = async (exerciseId: string) => {
    if (!checkInParams || loading || swappingId) return;
    const target = currentWorkout.exercises.find((e) => e.id === exerciseId);
    if (!target) return;

    setError(null);
    setSwappingId(exerciseId);
    try {
      const otherExercises = currentWorkout.exercises.filter(
        (e) => e.id !== exerciseId,
      );
      const replacement = await swapExerciseApi({
        currentExercise: target,
        otherExercises,
        checkInParams,
      });

      const baseWorkout = activeWorkoutOverride ?? parsedStreamingWorkout;
      const updatedExercises = baseWorkout.exercises.map((ex) =>
        ex.id === exerciseId ? replacement : ex,
      );

      setActiveWorkoutOverride({
        ...baseWorkout,
        exercises: updatedExercises,
      });

      // Limpa logs e status concluído apenas do exercício substituído
      setExerciseLogs((prev) => {
        const next = { ...prev };
        delete next[exerciseId];
        return next;
      });
      setDoneIds((prev) => {
        if (!prev.has(exerciseId)) return prev;
        const next = new Set(prev);
        next.delete(exerciseId);
        return next;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível trocar o exercício.",
      );
    } finally {
      setSwappingId(null);
    }
  };

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logout();
  };

  const handleInstallClick = async () => {
    setShowUserMenu(false);
    if (hasNativePrompt) {
      await promptInstall();
      return;
    }
    setShowIosInstallModal(true);
  };

  // --- Loading state (Firebase verificando sessão) ---
  if (authState === "loading") {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-neutral-400">
          <Dumbbell className="h-10 w-10 text-red-500 animate-pulse" />
          <p className="text-sm">Carregando...</p>
        </div>
      </div>
    );
  }

  // --- Não autenticado ---
  if (authState === "unauthenticated") {
    return (
      <div className="min-h-screen bg-neutral-950 text-white">
        <header className="border-b border-neutral-800 bg-neutral-950/90 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-lg items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Dumbbell className="h-8 w-8 text-red-500" strokeWidth={2} />
              <div>
                <h1 className="text-lg font-bold tracking-tight">FitPatch IA</h1>
                <p className="text-xs text-neutral-400">Treino adaptado ao seu dia</p>
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-lg px-4 py-6">
          <AuthForm />
        </main>
      </div>
    );
  }

  // --- Autenticado ---
  const displayName =
    userProfile.name?.trim() ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Usuário";

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {/* Overlay para fechar o menu ao clicar fora */}
      {showUserMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowUserMenu(false)}
        />
      )}

      <header className="relative z-50 border-b border-neutral-800 bg-neutral-950/90 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-8 w-8 text-red-500" strokeWidth={2} />
            <div>
              <h1 className="text-lg font-bold tracking-tight">FitPatch IA</h1>
              <p className="text-xs text-neutral-400">Treino adaptado ao seu dia</p>
            </div>
          </div>

          {/* Ações à direita: botão de instalação PWA + botão de perfil */}
          <div className="flex items-center gap-2">
            {!isStandalone && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-zinc-800 bg-neutral-900 text-neutral-300 transition hover:border-red-500/50 hover:text-white"
                aria-label="Instalar aplicativo"
                title="Instalar aplicativo"
              >
                <Download className="h-5 w-5" />
              </button>
            )}

            {/* Botão de perfil / menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-zinc-800 bg-neutral-900 text-neutral-300 transition hover:border-red-500/50 hover:text-white"
                aria-label="Menu do usuário"
              >
                <User className="h-5 w-5" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-neutral-800 bg-neutral-900 shadow-xl">
                  <div className="border-b border-neutral-800 px-4 py-3">
                    <p className="truncate text-sm font-medium text-white">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-neutral-500">
                      {user?.email}
                    </p>
                  </div>
                  <div className="p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowUserMenu(false);
                        setShowProfileModal(true);
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-neutral-300 transition-colors hover:bg-neutral-800 hover:text-white"
                    >
                      <UserCog className="h-4 w-4" />
                      Meu Perfil
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-neutral-300 transition-colors hover:bg-neutral-800 hover:text-white"
                    >
                      <LogOut className="h-4 w-4" />
                      Sair
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-6">
        {screen === "form" && (
          <CheckInForm onSubmit={runGeneration} loading={loading} />
        )}

        {screen === "workout" && (
          <div className="flex flex-col gap-5 pb-28">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleBackToCheckIn}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-neutral-200 transition hover:border-red-500/50 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Gerar novo treino
              </button>

              {!confirmDiscard ? (
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(true)}
                  disabled={loading}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-neutral-400 transition hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Desistir do treino
                </button>
              ) : (
                <div className="flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/30 px-2.5 py-1.5 text-xs">
                  <span className="text-red-200">Descartar?</span>
                  <button
                    type="button"
                    onClick={handleDiscardWorkout}
                    className="cursor-pointer rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-500"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className="cursor-pointer rounded border border-zinc-700 px-2 py-0.5 text-neutral-300 hover:bg-zinc-800"
                  >
                    Não
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div
                className="rounded-xl border border-red-900/80 bg-red-950/40 px-4 py-3 text-sm text-red-200"
                role="alert"
              >
                {error}
              </div>
            )}

            {currentWorkout.disclaimer && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 px-4 py-3 text-xs leading-relaxed text-neutral-400">
                {currentWorkout.disclaimer}
              </div>
            )}

            <section className="rounded-xl border border-neutral-800 bg-neutral-900 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-red-500">
                Foco do dia
              </h2>
              <div className="mt-2">
                {showFocusSkeleton ? (
                  <FocusSkeleton />
                ) : (
                  <p className="text-sm leading-relaxed text-white">
                    {currentWorkout.focus.trim() || "—"}
                  </p>
                )}
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-medium text-neutral-400">
                Exercícios
                {currentWorkout.exercises.length > 0 && (
                  <span className="text-neutral-500">
                    {" "}
                    ·{" "}
                    {
                      currentWorkout.exercises.filter((ex) =>
                        doneIds.has(ex.id),
                      ).length
                    }{" "}
                    de {currentWorkout.exercises.length}
                  </span>
                )}
              </h2>

              <div className="flex flex-col gap-3">
                {currentWorkout.exercises.map((ex, index) => (
                  <ExerciseCard
                    key={ex.id}
                    exercise={ex}
                    index={index}
                    done={doneIds.has(ex.id)}
                    loadDone={exerciseLogs[ex.id]?.loadDone ?? ""}
                    repsDone={exerciseLogs[ex.id]?.repsDone ?? ""}
                    swapping={swappingId === ex.id}
                    canSwap={!loading && swappingId === null}
                    onToggleDone={() => toggleExerciseDone(ex.id)}
                    onChangeLoadDone={(val) =>
                      updateExerciseLog(ex.id, "loadDone", val)
                    }
                    onChangeRepsDone={(val) =>
                      updateExerciseLog(ex.id, "repsDone", val)
                    }
                    onSwap={() => void handleSwapExercise(ex.id)}
                  />
                ))}
                {showExerciseSkeletons &&
                  [0, 1, 2].map((i) => (
                    <ExerciseCardSkeleton key={`sk-${i}`} />
                  ))}
              </div>
            </section>
          </div>
        )}

        {screen === "workout" && (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-800 bg-neutral-950/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
            <div className="mx-auto max-w-lg">
              <button
                type="button"
                onClick={() => void handleFinalizeWorkout()}
                disabled={loading || finishing}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {finishing && <Loader2 className="h-4 w-4 animate-spin" />}
                {finishing ? "Finalizando..." : "Finalizar treino"}
              </button>
            </div>
          </div>
        )}
      </main>

      <ProfileModal
        open={showProfileModal}
        initialProfile={userProfile}
        fallbackName={user?.displayName ?? ""}
        onClose={() => {
          if (user?.uid) {
            try {
              localStorage.setItem(getProfileOnboardedKey(user.uid), "1");
            } catch {
              // ignore
            }
          }
          setShowProfileModal(false);
        }}
        onSaved={(saved) => {
          if (user?.uid) {
            try {
              localStorage.setItem(getProfileOnboardedKey(user.uid), "1");
            } catch {
              // ignore
            }
          }
          setUserProfile(saved);
        }}
      />

      <IosInstallModal
        open={showIosInstallModal}
        onClose={() => setShowIosInstallModal(false)}
      />
    </div>
  );
}
