import { useState, type FormEvent } from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';

interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (email: string, password: string) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  notice?: string | null;
}

export function LoginScreen({
  onLogin,
  onRegister,
  onGoogleLogin,
  notice,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setStatus(null);
    try {
      if (mode === 'register') {
        await onRegister(email, password);
        setMode('login');
        setStatus('Cuenta creada. Revisa tu correo y verifica la dirección antes de iniciar sesión.');
      } else {
        await onLogin(email, password);
      }
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'No se pudo iniciar sesión. Inténtalo de nuevo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsSubmitting(true);
    setError(null);
    setStatus(null);
    try {
      await onGoogleLogin();
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FAF2F4] text-[#7C1D30]">
          <LockKeyhole className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mb-2 text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">
          Matriz TFM UNIE
        </p>
        <h1 className="mb-2 text-3xl font-semibold text-slate-950">
          {mode === 'register' ? 'Crear cuenta' : 'Entrar al equipo'}
        </h1>
        <p className="mb-6 text-sm leading-6 text-slate-600">
          {mode === 'register'
            ? 'Regístrate con uno de los tres correos autorizados. Tendrás que verificarlo para entrar.'
            : 'Usa el correo y la contraseña de tu cuenta personal del equipo.'}
        </p>
        {notice && (
          <p role="status" className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {notice}
          </p>
        )}
        {status && (
          <p role="status" className="mb-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {status}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label htmlFor="login-email" className="block text-sm font-medium text-slate-800">
            Correo electrónico
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            autoFocus={mode === 'login'}
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
            className="min-h-12 w-full rounded-lg border border-slate-300 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#7C1D30] focus:ring-2 focus:ring-[#7C1D30]/20"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
          />
          <label htmlFor="login-password" className="block text-sm font-medium text-slate-800">
            Contraseña
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            minLength={6}
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
            className="min-h-12 w-full rounded-lg border border-slate-300 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#7C1D30] focus:ring-2 focus:ring-[#7C1D30]/20"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : undefined}
          />
          {error && (
            <p id="login-error" role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#7C1D30] px-4 text-sm font-semibold text-white transition hover:bg-[#5F1423] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? mode === 'register' ? 'Creando cuenta…' : 'Verificando…'
              : mode === 'register' ? 'Crear cuenta' : 'Entrar'}
            {!isSubmitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </form>
        <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          <span>o</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isSubmitting}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="font-bold text-[#4285F4]" aria-hidden="true">G</span>
          {isSubmitting ? 'Conectando…' : 'Continuar con Google'}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode((current) => current === 'login' ? 'register' : 'login');
            setError(null);
            setStatus(null);
          }}
          className="mt-4 w-full text-center text-sm font-medium text-[#7C1D30] hover:underline"
        >
          {mode === 'register' ? '¿Ya tienes cuenta? Entrar' : '¿No tienes cuenta? Crear una'}
        </button>
      </section>
    </main>
  );
}
