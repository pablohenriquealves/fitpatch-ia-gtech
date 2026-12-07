import { PlusSquare, Share, X } from "lucide-react";

interface IosInstallModalProps {
  open: boolean;
  onClose: () => void;
}

export function IosInstallModal({ open, onClose }: IosInstallModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="ios-install-title"
              className="text-base font-bold text-white"
            >
              Instalar FitPatch IA
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Adicione o app à sua tela de início pelo Safari em 3 passos:
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:border-red-500/50 hover:text-white"
            aria-label="Fechar instruções"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="mt-4 space-y-3 text-sm text-zinc-300">
          <li className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
              1
            </span>
            <span className="leading-relaxed">
              Tocar no botão{" "}
              <strong className="inline-flex items-center gap-1 text-white">
                Compartilhar <Share className="inline h-3.5 w-3.5 text-red-500" />
              </strong>{" "}
              na barra inferior do Safari.
            </span>
          </li>

          <li className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
              2
            </span>
            <span className="leading-relaxed">
              Rolar e selecionar{" "}
              <strong className="inline-flex items-center gap-1 text-white">
                Adicionar à Tela de Início{" "}
                <PlusSquare className="inline h-3.5 w-3.5 text-red-500" />
              </strong>
              .
            </span>
          </li>

          <li className="flex items-start gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">
              3
            </span>
            <span className="leading-relaxed">
              Confirmar tocando em{" "}
              <strong className="text-white">Adicionar</strong>.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full cursor-pointer rounded-xl bg-red-600 py-3 text-sm font-semibold text-white transition hover:bg-red-500"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}
