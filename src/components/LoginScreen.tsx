import { useState, type FormEvent } from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { getAuthorizedUser } from '../auth';

interface LoginScreenProps {
  onLogin: (name: string) => void;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const user = getAuthorizedUser(name);
    if (!user) {
      setError('Ese nombre no está autorizado. Comprueba cómo lo has escrito.');
      return;
    }

    setError(null);
    onLogin(user);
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
          Entrar al equipo
        </h1>
        <p className="mb-6 text-sm leading-6 text-slate-600">
          Escribe tu nombre o el nombre corto autorizado para continuar.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label htmlFor="login-name" className="block text-sm font-medium text-slate-800">
            Nombre
          </label>
          <input
            id="login-name"
            autoComplete="name"
            autoFocus
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            className="min-h-12 w-full rounded-lg border border-slate-300 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#7C1D30] focus:ring-2 focus:ring-[#7C1D30]/20"
            placeholder="Introduce tu nombre"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'login-error' : 'login-note'}
          />
          {error ? (
            <p id="login-error" role="alert" className="text-sm text-rose-700">
              {error}
            </p>
          ) : (
            <p id="login-note" className="text-xs leading-5 text-slate-500">
              Acceso básico por nombre: no sustituye una contraseña y no evita que otra persona
              suplante a un miembro.
            </p>
          )}
          <button
            type="submit"
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#7C1D30] px-4 text-sm font-semibold text-white transition hover:bg-[#5F1423] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C1D30]/50 focus-visible:ring-offset-2"
          >
            Entrar
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </section>
    </main>
  );
}
