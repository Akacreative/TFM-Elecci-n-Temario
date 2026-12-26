import { useState, type FormEvent } from 'react';
import { ArrowRight, BarChart3, LockKeyhole, Sparkles, UsersRound } from 'lucide-react';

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
    <main className="app-canvas flex min-h-screen items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white shadow-[0_32px_90px_-48px_rgba(15,23,42,0.38)] md:min-h-[620px] md:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#60172D] via-[#7C1D30] to-[#9A4051] p-10 text-white md:flex md:flex-col md:justify-between lg:p-14">
          <div className="absolute -top-28 -right-24 h-80 w-80 rounded-full border border-white/10 bg-white/[0.04]" aria-hidden="true" />
          <div className="absolute right-20 -bottom-44 h-96 w-96 rounded-full border border-white/10" aria-hidden="true" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-white/90">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              ESPACIO DE EQUIPO UNIE
            </div>
            <h2 className="mt-10 max-w-lg text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">
              Una decisión clara empieza por escuchar a todos.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-white/75 lg:text-base">
              Comparad propuestas, expresad vuestras preferencias y encontrad una recomendación común con datos compartidos.
            </p>
          </div>
          <div className="relative grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <BarChart3 className="h-5 w-5 text-rose-100" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold">Votación transparente</p>
              <p className="mt-1 text-xs leading-5 text-white/70">Puntuaciones y consenso en un mismo sitio.</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <UsersRound className="h-5 w-5 text-rose-100" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold">Trabajo en equipo</p>
              <p className="mt-1 text-xs leading-5 text-white/70">Los cambios se comparten en tiempo real.</p>
            </div>
          </div>
        </aside>

        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-md">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FAF2F4] to-[#F2E2E7] text-[#7C1D30]">
          <LockKeyhole className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mb-2 text-xs font-bold tracking-[0.14em] text-[#7C1D30] uppercase">
          Matriz TFM · UNIE
        </p>
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-slate-950">
          {mode === 'register' ? 'Crear cuenta' : 'Bienvenido al equipo'}
        </h1>
        <p className="mb-6 text-sm leading-6 text-slate-600">
          {mode === 'register'
            ? 'Regístrate con uno de los tres correos autorizados. Tendrás que verificarlo para entrar.'
            : 'Inicia sesión para consultar y actualizar la decisión del equipo.'}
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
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
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#7C1D30] focus:bg-white focus:ring-4 focus:ring-[#7C1D30]/10"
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
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#7C1D30] focus:bg-white focus:ring-4 focus:ring-[#7C1D30]/10"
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
            className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C1D30] to-[#5F1423] px-4 text-sm font-semibold text-white shadow-[0_10px_22px_-14px_rgba(95,20,35,0.9)] transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
          className="mt-5 w-full text-center text-sm font-semibold text-[#7C1D30] hover:underline"
        >
          {mode === 'register' ? '¿Ya tienes cuenta? Entrar' : '¿No tienes cuenta? Crear una'}
        </button>
          </div>
        </section>
      </div>
    </main>
  );
}
