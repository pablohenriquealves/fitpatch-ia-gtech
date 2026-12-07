import { useCallback, useMemo, useState } from "react";
import { ArrowLeft, Download, Dumbbell, LogOut, User } from "lucide-react";
import { AuthForm } from "./components/AuthForm.js";
import { CheckInForm } from "./components/CheckInForm.js";
import { ExerciseCard } from "./components/ExerciseCard.js";
import { IosInstallModal } from "./components/IosInstallModal.js";
import {
  ExerciseCardSkeleton,
  FocusSkeleton,
} from "./components/WorkoutSkeletons.js";
import { parseAdaptedWorkoutText } from "./utils/parseWorkoutText.js";
import { streamWorkoutGeneration } from "./services/workoutStream.js";
import { logout } from "./services/authService.js";
import { useAuth } from "./hooks/useAuth.js";
import { usePwaInstall } from "./hooks/usePwaInstall.js";
import type { WorkoutCheckInRequest } from "./types/workout.js";

type WorkoutScreen = "form" | "workout";

export default function App() {
  const { user, authState } = useAuth();
  const { isStandalone, hasNativePrompt, promptInstall } = usePwaInstall();
  const [screen, setScreen] = useState<WorkoutScreen>("form");
  const [streamedText, setStreamedText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showIosInstallModal, setShowIosInstallModal] = useState(false);
  const [doneIds, setDoneIds] = useState<ReadonlySet<string>>(() => new Set());

  const parsedWorkout = useMemo(
    () => parseAdaptedWorkoutText(streamedText),
    [streamedText],
  );

  const showFocusSkeleton = loading && !parsedWorkout.focus.trim();
  const showExerciseSkeletons = loading && parsedWorkout.exercises.length === 0;

  const toggleExerciseDone = useCallback((id: string) => {
    setDoneIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const runGeneration = useCallback((payload: WorkoutCheckInRequest) => {
    setError(null);
    setStreamedText("");
    setDoneIds(new Set());
    setLoading(true);
    setScreen("workout");

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setLoading(false);
    };

    void streamWorkoutGeneration(payload, {
      onTextChunk: (text) => {
        setStreamedText((prev) => prev + text);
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

  const backToForm = () => {
    setScreen("form");
    setStreamedText("");
    setDoneIds(new Set());
    setError(null);
    setLoading(false);
  };

  const finalizeWorkout = () => {
    backToForm();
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
  const displayName = user?.displayName || user?.email?.split("@")[0] || "Usuário";

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {/* Overlay para fechar o menu ao clicar fora — deve vir ANTES do header
          para não sobrepor o dropdown (backdrop-blur cria stacking context) */}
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
                  <div className="px-4 py-3 border-b border-neutral-800">
                    <p className="text-sm font-medium text-white truncate">{displayName}</p>
                    <p className="text-xs text-neutral-500 truncate">{user?.email}</p>
                  </div>
                  <div className="p-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors"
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
          <div className="flex flex-col gap-5 pb-24">
            <button
              type="button"
              onClick={backToForm}
              className="inline-flex items-center gap-2 text-sm text-neutral-400 transition hover:text-red-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Novo check-in
            </button>

            {error && (
              <div
                className="rounded-xl border border-red-900/80 bg-red-950/40 px-4 py-3 text-sm text-red-200"
                role="alert"
              >
                {error}
              </div>
            )}

            {parsedWorkout.disclaimer && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 px-4 py-3 text-xs leading-relaxed text-neutral-400">
                {parsedWorkout.disclaimer}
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
                    {parsedWorkout.focus.trim() || "—"}
                  </p>
                )}
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-medium text-neutral-400">
                Exercícios
                {parsedWorkout.exercises.length > 0 && (
                  <span className="text-neutral-500">
                    {" "}
                    ·{" "}
                    {
                      parsedWorkout.exercises.filter((ex) => doneIds.has(ex.id))
                        .length
                    }{" "}
                    de {parsedWorkout.exercises.length}
                  </span>
                )}
              </h2>

              <div className="flex flex-col gap-3">
                {parsedWorkout.exercises.map((ex, index) => (
                  <ExerciseCard
                    key={ex.id}
                    exercise={ex}
                    index={index}
                    done={doneIds.has(ex.id)}
                    onToggleDone={() => toggleExerciseDone(ex.id)}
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
                onClick={finalizeWorkout}
                className="w-full rounded-xl bg-red-600 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-red-500"
              >
                Finalizar treino
              </button>
            </div>
          </div>
        )}
      </main>

      <IosInstallModal
        open={showIosInstallModal}
        onClose={() => setShowIosInstallModal(false)}
      />
    </div>
  );
}
