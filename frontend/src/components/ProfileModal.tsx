import { updateProfile } from "firebase/auth";
import { Loader2, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { auth } from "../services/firebase.js";
import { saveUserProfile } from "../services/apiClient.js";
import {
  EQUIPMENT_OPTIONS,
  EXPERIENCE_LEVELS,
  MAIN_GOALS,
  type EquipmentOption,
  type ExperienceLevel,
  type MainGoal,
  type UserProfile,
} from "../types/workout.js";

interface ProfileModalProps {
  open: boolean;
  initialProfile: UserProfile;
  fallbackName?: string;
  onClose: () => void;
  onSaved: (profile: UserProfile) => void;
}

export function ProfileModal({
  open,
  initialProfile,
  fallbackName = "",
  onClose,
  onSaved,
}: ProfileModalProps) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [weightKg, setWeightKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [experienceLevel, setExperienceLevel] =
    useState<ExperienceLevel | null>(null);
  const [goal, setGoal] = useState<MainGoal | null>(null);
  const [equipment, setEquipment] = useState<EquipmentOption | null>(null);
  const [restrictions, setRestrictions] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initialProfile.name ?? fallbackName ?? "");
    setAge(initialProfile.age != null ? String(initialProfile.age) : "");
    setWeightKg(
      initialProfile.weightKg != null ? String(initialProfile.weightKg) : "",
    );
    setHeightCm(
      initialProfile.heightCm != null ? String(initialProfile.heightCm) : "",
    );
    setExperienceLevel(initialProfile.experienceLevel ?? null);
    setGoal(initialProfile.goal ?? null);
    setEquipment(initialProfile.equipment ?? null);
    setRestrictions(initialProfile.restrictions ?? "");
    setError(null);
  }, [open, initialProfile, fallbackName]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAge = age.trim() ? Number(age) : null;
    const parsedWeight = weightKg.trim() ? Number(weightKg) : null;
    const parsedHeight = heightCm.trim() ? Number(heightCm) : null;

    if (parsedAge !== null && (parsedAge < 14 || parsedAge > 100)) {
      setError("Idade deve estar entre 14 e 100 anos.");
      return;
    }
    if (parsedWeight !== null && (parsedWeight < 30 || parsedWeight > 300)) {
      setError("Peso deve estar entre 30 e 300 kg.");
      return;
    }
    if (parsedHeight !== null && (parsedHeight < 100 || parsedHeight > 250)) {
      setError("Altura deve estar entre 100 e 250 cm.");
      return;
    }

    const payload: UserProfile = {
      name: name.trim() || null,
      age: parsedAge !== null ? Math.round(parsedAge) : null,
      weightKg: parsedWeight,
      heightCm: parsedHeight !== null ? Math.round(parsedHeight) : null,
      experienceLevel,
      goal,
      equipment,
      restrictions: restrictions.trim() || null,
    };

    setSaving(true);
    try {
      const saved = await saveUserProfile(payload);
      if (auth.currentUser && payload.name) {
        await updateProfile(auth.currentUser, {
          displayName: payload.name,
        }).catch(() => undefined);
      }
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar o perfil.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="profile-modal-title" className="text-base font-bold text-white">
              Meu Perfil
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Personalize suas sugestões de treino (todos os campos são opcionais).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:border-red-500/50 hover:text-white"
            aria-label="Fechar perfil"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div
              className="rounded-xl border border-red-900/80 bg-red-950/40 px-3 py-2.5 text-xs text-red-200"
              role="alert"
            >
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Nome
            </label>
            <input
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Como prefere ser chamado"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500/60"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Idade (anos)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={14}
                max={100}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Ex: 28"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Peso (kg)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={30}
                max={300}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="Ex: 75"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500/60"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Altura (cm)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={100}
                max={250}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="Ex: 176"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500/60"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Nível de Experiência
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EXPERIENCE_LEVELS.map((lvl) => {
                const active = experienceLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setExperienceLevel(active ? null : lvl)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs transition ${
                      active
                        ? "border-red-600 bg-red-950/60 font-medium text-white"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-white"
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Objetivo Principal
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MAIN_GOALS.map((item) => {
                const active = goal === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setGoal(active ? null : item)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs transition ${
                      active
                        ? "border-red-600 bg-red-950/60 font-medium text-white"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-white"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Local / Equipamentos
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EQUIPMENT_OPTIONS.map((item) => {
                const active = equipment === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setEquipment(active ? null : item)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs transition ${
                      active
                        ? "border-red-600 bg-red-950/60 font-medium text-white"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-white"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-400">
                Restrições ou Desconfortos
              </label>
              <span className="text-[11px] text-zinc-500">
                {restrictions.length}/150
              </span>
            </div>
            <input
              type="text"
              maxLength={150}
              value={restrictions}
              onChange={(e) => setRestrictions(e.target.value)}
              placeholder="Ex: Desconforto no ombro esquerdo"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-500/60"
            />
          </div>

          <p className="text-xs leading-relaxed text-zinc-500">
            Seus dados são utilizados exclusivamente para personalizar as
            sugestões de treino na sua conta.
          </p>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900 py-3 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Salvando..." : "Salvar perfil"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
