import type { ParsedExercise, ParsedWorkout } from "../types/workout.js";

const PLACEHOLDER = "...";

interface RawExerciseJson {
  nome?: unknown;
  seriesRepeticoes?: unknown;
  descanso?: unknown;
  cargaSugerida?: unknown;
  dicaExecucao?: unknown;
}

interface RawWorkoutJson {
  aviso?: unknown;
  focoDoDia?: unknown;
  exercicios?: unknown;
}

function stripJsonFences(rawText: string): string {
  const trimmed = rawText.trim();
  return trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function asNonEmptyString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function mapRawExercise(raw: RawExerciseJson, index: number): ParsedExercise {
  const tip = asNonEmptyString(raw.dicaExecucao);
  return {
    id: `ex-${index}`,
    name: asNonEmptyString(raw.nome) || PLACEHOLDER,
    setsAndReps: asNonEmptyString(raw.seriesRepeticoes) || PLACEHOLDER,
    rest: asNonEmptyString(raw.descanso) || PLACEHOLDER,
    load: asNonEmptyString(raw.cargaSugerida) || PLACEHOLDER,
    ...(tip ? { note: tip } : {}),
  };
}

/**
 * Extrai o valor de uma propriedade string JSON já fechada por aspas.
 */
function extractJsonStringField(text: string, fieldName: string): string {
  const escaped = fieldName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`"${escaped}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, "s");
  const match = text.match(re);
  if (!match) return "";
  try {
    const parsed = JSON.parse(`"${match[1]}"`);
    return typeof parsed === "string" ? parsed.trim() : "";
  } catch {
    return match[1].trim();
  }
}

/**
 * Extrai objetos `{ ... }` já completos dentro do array `"exercicios": [...]` durante streaming.
 */
function extractCompletedExercises(text: string): ParsedExercise[] {
  const arrayKeyMatch = text.match(/"exercicios"\s*:\s*\[/);
  if (!arrayKeyMatch || arrayKeyMatch.index === undefined) {
    return [];
  }

  let i = arrayKeyMatch.index + arrayKeyMatch[0].length;
  const exercises: ParsedExercise[] = [];
  let inString = false;
  let escaped = false;
  let depth = 0;
  let objStart = -1;

  for (; i < text.length; i++) {
    const ch = text[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === "]" && depth === 0) {
      break;
    }

    if (ch === "{") {
      if (depth === 0) {
        objStart = i;
      }
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && objStart !== -1) {
        const slice = text.slice(objStart, i + 1);
        try {
          const rawObj = JSON.parse(slice) as RawExerciseJson;
          exercises.push(mapRawExercise(rawObj, exercises.length));
        } catch {
          // Ignora objeto malformado durante streaming parcial
        }
        objStart = -1;
      }
    }
  }

  return exercises;
}

/**
 * Converte o JSON em streaming da API em aviso + foco + cards de exercício.
 * Funciona tanto com o JSON completo quanto com chunks parciais durante o streaming.
 */
export function parseAdaptedWorkoutText(rawText: string): ParsedWorkout {
  const text = stripJsonFences(rawText);
  if (!text) {
    return { disclaimer: "", focus: "", exercises: [] };
  }

  try {
    const parsed = JSON.parse(text) as RawWorkoutJson;
    if (parsed && typeof parsed === "object") {
      const rawExercises = Array.isArray(parsed.exercicios)
        ? parsed.exercicios
        : [];
      return {
        disclaimer: asNonEmptyString(parsed.aviso),
        focus: asNonEmptyString(parsed.focoDoDia),
        exercises: rawExercises.map((item, idx) =>
          mapRawExercise((item ?? {}) as RawExerciseJson, idx),
        ),
      };
    }
  } catch {
    // Fallback para parsing progressivo enquanto o JSON ainda está incompleto
  }

  return {
    disclaimer: extractJsonStringField(text, "aviso"),
    focus: extractJsonStringField(text, "focoDoDia"),
    exercises: extractCompletedExercises(text),
  };
}
