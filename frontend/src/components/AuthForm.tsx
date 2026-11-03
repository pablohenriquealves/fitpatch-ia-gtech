import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import {
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
  resetPassword,
  translateFirebaseError,
} from "../services/authService.js";

type AuthMode = "login" | "register" | "forgot";

const DEMO_EMAIL = "fitpatch@email.com";
const DEMO_PASSWORD = "fitpatch123";

export function AuthForm() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [formData, setFormData] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const clearMessages = () => {
    setError(null);
    setSuccessMsg(null);
  };

  const goTo = (next: AuthMode) => {
    setMode(next);
    setFormData({ name: "", email: "", password: "" });
    clearMessages();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ---------- Handlers ----------

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (mode === "login") {
        await loginWithEmail(formData.email, formData.password);
        // onAuthStateChanged no App.tsx detecta e redireciona automaticamente
      } else if (mode === "register") {
        if (!formData.name.trim()) {
          setError("Informe seu nome completo.");
          return;
        }
        await registerWithEmail(formData.name, formData.email, formData.password);
      } else if (mode === "forgot") {
        await resetPassword(formData.email);
        setSuccessMsg(
          `E-mail de redefinição enviado para ${formData.email}. Verifique sua caixa de entrada.`
        );
        setFormData({ name: "", email: "", password: "" });
      }
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? "";
      setError(translateFirebaseError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    clearMessages();
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? "";
      setError(translateFirebaseError(code));
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    clearMessages();
    setMode("login");
    setFormData({ name: "", email: DEMO_EMAIL, password: DEMO_PASSWORD });
    setLoading(true);
    try {
      await loginWithEmail(DEMO_EMAIL, DEMO_PASSWORD);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? "";
      setError(translateFirebaseError(code));
    } finally {
      setLoading(false);
    }
  };

  // ---------- Labels ----------

  const titles: Record<AuthMode, string> = {
    login: "Bem-vindo de volta",
    register: "Crie sua conta",
    forgot: "Recuperar senha",
  };

  const submitLabels: Record<AuthMode, string> = {
    login: "Entrar",
    register: "Cadastrar",
    forgot: "Enviar e-mail",
  };

  return (
    <div className="w-full rounded-xl border border-neutral-800 bg-neutral-900 p-5 shadow-lg">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">FitPatch</h1>
        <p className="text-gray-400">{titles[mode]}</p>
      </div>

      {/* Feedback */}
      {error && (
        <div className="mb-4 rounded-lg border border-red-900/60 bg-red-950/40 px-4 py-2.5 text-sm text-red-300">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="mb-4 rounded-lg border border-green-900/60 bg-green-950/40 px-4 py-2.5 text-sm text-green-300">
          {successMsg}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nome — só no cadastro */}
        {mode === "register" && (
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-300 mb-2">
              Nome Completo
            </label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Seu nome completo"
              required
              disabled={loading}
              className="w-full bg-[#2a2a2a] text-white border border-gray-600 rounded px-4 py-2 placeholder-gray-500 focus:border-red-600 focus:outline-none transition-colors disabled:opacity-50"
            />
          </div>
        )}

        {/* E-mail */}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
            E-mail
          </label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="seu.email@exemplo.com"
            required
            disabled={loading}
            className="w-full bg-[#2a2a2a] text-white border border-gray-600 rounded px-4 py-2 placeholder-gray-500 focus:border-red-600 focus:outline-none transition-colors disabled:opacity-50"
          />
        </div>

        {/* Senha — login e register */}
        {mode !== "forgot" && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="password" className="block text-sm font-medium text-gray-300">
                Senha
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => goTo("forgot")}
                  className="text-xs cursor-pointer text-red-500 hover:text-red-400 transition-colors"
                >
                  Esqueci minha senha
                </button>
              )}
            </div>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              minLength={mode === "register" ? 6 : undefined}
              disabled={loading}
              className="w-full bg-[#2a2a2a] text-white border border-gray-600 rounded px-4 py-2 placeholder-gray-500 focus:border-red-600 focus:outline-none transition-colors disabled:opacity-50"
            />
          </div>
        )}

        {/* Demo hint — só no login */}
        {mode === "login" && (
          <div className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-950/60 px-3 py-2 text-xs text-neutral-400">
            <p className="leading-relaxed">
              <span className="font-semibold text-neutral-300">Demo:</span>{" "}
              <span className="font-mono text-red-400">{DEMO_EMAIL}</span>
            </p>
            <button
              type="button"
              onClick={handleDemo}
              disabled={loading}
              className="ml-2 shrink-0 cursor-pointer font-medium text-red-500 transition hover:text-red-400 underline disabled:opacity-50"
            >
              Entrar como Demo
            </button>
          </div>
        )}

        {/* Botão principal */}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 cursor-pointer bg-red-600 hover:bg-red-700 disabled:bg-red-800 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded transition-colors mt-6"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabels[mode]}
        </button>
      </form>

      {/* Google OAuth — login e register */}
      {mode !== "forgot" && (
        <div className="mt-4">
          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-700" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-neutral-900 px-3 text-neutral-500">ou continue com</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 rounded border border-neutral-700 bg-neutral-800 py-2 px-4 text-sm font-medium text-white transition hover:bg-neutral-700 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            {/* Ícone Google SVG inline */}
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continuar com Google
          </button>
        </div>
      )}

      {/* Navegação entre modos */}
      <div className="text-center mt-6">
        {mode === "login" && (
          <p className="text-gray-400 text-sm">
            Ainda não tem uma conta?{" "}
            <button
              type="button"
              onClick={() => goTo("register")}
              className="text-red-600 hover:text-red-500 cursor-pointer font-semibold transition-colors"
            >
              Cadastre-se
            </button>
          </p>
        )}
        {mode === "register" && (
          <p className="text-gray-400 text-sm">
            Já tem uma conta?{" "}
            <button
              type="button"
              onClick={() => goTo("login")}
              className="text-red-600 hover:text-red-500 cursor-pointer font-semibold transition-colors"
            >
              Faça login
            </button>
          </p>
        )}
        {mode === "forgot" && (
          <button
            type="button"
            onClick={() => goTo("login")}
            className="inline-flex items-center gap-1.5 cursor-pointer text-sm text-neutral-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao login
          </button>
        )}
      </div>
    </div>
  );
}
