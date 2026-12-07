import { Check, RefreshCw } from "lucide-react";
import type { ParsedExercise } from "../types/workout.js";

export interface ExerciseCardProps {
  exercise: ParsedExercise;
  index: number;
  done: boolean;
  loadDone: string;
  repsDone: string;
  swapping?: boolean;
  canSwap?: boolean;
  onToggleDone: () => void;
  onChangeLoadDone: (value: string) => void;
  onChangeRepsDone: (value: string) => void;
  onSwap?: () => void;
}

function Row({ label, value }: { label: string; value: string }) {
  if (value === "") return null;
  return (
    <div className="text-sm">
      <span className="text-neutral-500">{label}: </span>
      <span className="text-neutral-400">{value}</span>
    </div>
  );
}

export function ExerciseCard({
  exercise,
  index,
  done,
  loadDone,
  repsDone,
  swapping = false,
  canSwap = true,
  onToggleDone,
  onChangeLoadDone,
  onChangeRepsDone,
  onSwap,
}: ExerciseCardProps) {
  const { name, setsAndReps, rest, load, note } = exercise;

  return (
    <div
      className={`w-full rounded-xl border border-zinc-800 bg-neutral-900 p-4 transition-opacity ${
        done ? "opacity-50" : "opacity-100"
      }`}
    >
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-white">
              <span className="mr-2 text-red-500">{index + 1}</span>
              {name}
            </h3>
          </div>

          <div className="mt-2 space-y-1.5">
            <Row label="Séries e repetições" value={setsAndReps} />
            <Row label="Descanso" value={rest} />
            <Row label="Carga sugerida" value={load} />
            {note !== undefined && note !== "" && (
              <Row label="Dica de execução" value={note} />
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs text-neutral-500">
                Carga realizada
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="kg"
                min={0}
                value={loadDone}
                onChange={(e) => onChangeLoadDone(e.target.value)}
                disabled={swapping}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2.5 text-sm text-white outline-none ring-red-500/20 focus:ring-1 disabled:opacity-50"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-neutral-500">
                Reps feitas
              </span>
              <input
                type="number"
                inputMode="numeric"
                placeholder="0"
                min={0}
                value={repsDone}
                onChange={(e) => onChangeRepsDone(e.target.value)}
                disabled={swapping}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2.5 text-sm text-white outline-none ring-red-500/20 focus:ring-1 disabled:opacity-50"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col items-center justify-start gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleDone}
            disabled={swapping}
            className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
              done
                ? "border-red-600 bg-red-600 text-white"
                : "border-zinc-800 bg-zinc-950 text-neutral-400 hover:border-red-500/50 hover:text-red-500"
            } disabled:opacity-50`}
            aria-label={done ? "Desmarcar concluído" : "Concluir exercício"}
          >
            <Check className="h-6 w-6" strokeWidth={2.5} />
          </button>

          {onSwap && (
            <button
              type="button"
              onClick={onSwap}
              disabled={!canSwap || swapping}
              title="Trocar exercício"
              aria-label="Trocar exercício"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 text-neutral-400 transition hover:border-red-500/50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshCw
                className={`h-4 w-4 ${swapping ? "animate-spin text-red-500" : ""}`}
              />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
