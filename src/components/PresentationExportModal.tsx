import { useMemo, useState } from 'react';
import { Download, LoaderCircle, Mail, Presentation, X } from 'lucide-react';
import type { ScoredIdea } from '../types';
import {
  createAndExportPresentation,
  downloadPresentation,
  emailPresentation,
} from '../utils/googleSlides';

interface PresentationExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  ranked: ScoredIdea[];
  onConnectGoogle: () => Promise<string>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function PresentationExportModal({
  isOpen,
  onClose,
  ranked,
  onConnectGoogle,
  onNotify,
}: PresentationExportModalProps) {
  const available = useMemo(() => ranked.slice(0, 10), [ranked]);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const [email, setEmail] = useState('');
  const [slidesUrl, setSlidesUrl] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  if (!isOpen) return null;

  const selected = available.filter((item) =>
    selectedIds === null
      ? item.rank <= 3
      : selectedIds.includes(item.idea.id)
  );

  const toggleIdea = (id: string) => {
    setSelectedIds((current) => {
      const active = current ??
        available.filter((item) => item.rank <= 3).map((item) => item.idea.id);
      return active.includes(id)
        ? active.filter((ideaId) => ideaId !== id)
        : active.length < 10
          ? [...active, id]
          : active;
    });
  };

  const generate = async (sendToEmail: boolean) => {
    if (!selected.length) {
      onNotify('error', 'Selecciona al menos una propuesta para la presentación.');
      return;
    }
    if (sendToEmail && !email.trim()) {
      onNotify('error', 'Escribe el correo al que quieres enviar la presentación.');
      return;
    }
    setIsWorking(true);
    try {
      const accessToken = await onConnectGoogle();
      const presentation = await createAndExportPresentation(accessToken, selected);
      setSlidesUrl(presentation.slidesUrl);
      if (sendToEmail) {
        await emailPresentation(
          accessToken,
          email,
          presentation.filename,
          presentation.blob
        );
        onNotify('success', `Presentación enviada a ${email.trim()}.`);
      } else {
        downloadPresentation(presentation.blob, presentation.filename);
        onNotify('success', 'Presentación descargada como PowerPoint (.pptx).');
      }
    } catch (error) {
      onNotify(
        'error',
        error instanceof Error
          ? error.message
          : 'No se pudo crear o enviar la presentación.'
      );
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="presentation-modal-title"
      onClick={onClose}
    >
      <section
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:max-h-[88vh] sm:rounded-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-6">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">
              <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
              Presentación Google Slides
            </p>
            <h2 id="presentation-modal-title" className="mt-1 font-display text-lg font-semibold text-slate-950">
              Descargar o enviar propuestas
            </h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              Se crea una presentación en tu Google Drive y se exporta como PowerPoint (.pptx).
              El envío por correo es opcional y adjunta el archivo.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-md p-2 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {available.length === 0 ? (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">No hay propuestas para presentar.</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">Propuestas incluidas</h3>
                <span className="text-xs text-slate-500">Elige hasta 10; el Top 3 está marcado inicialmente.</span>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {available.map((item) => {
                  const checked = selectedIds === null
                    ? item.rank <= 3
                    : selectedIds.includes(item.idea.id);
                  return (
                    <label key={item.idea.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-200 p-3 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleIdea(item.idea.id)}
                        className="mt-1 accent-[#7C1D30]"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900">#{item.rank} · {item.idea.title}</span>
                        <span className="block text-xs text-slate-500">{item.finalScore.toFixed(1)}/100 · {item.idea.sector}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <label className="block">
                <span className="text-sm font-medium text-slate-800">Correo destinatario (solo para enviar)</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nombre@ejemplo.com"
                  autoComplete="email"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#7C1D30] focus:outline-none"
                />
              </label>
              <p className="text-xs leading-5 text-slate-500">
                Google pedirá autorización para crear Slides y, si envías, usar Gmail. Requiere que el proveedor Google esté habilitado en Firebase Authentication.
              </p>
              {slidesUrl && (
                <a
                  href={slidesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex text-sm font-medium text-[#7C1D30] underline"
                >
                  Abrir la presentación original en Google Slides
                </a>
              )}
            </>
          )}
        </div>

        <footer className="flex flex-col gap-2 border-t border-slate-200 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            disabled={isWorking || selected.length === 0}
            onClick={() => void generate(false)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {isWorking ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            Crear y descargar
          </button>
          <button
            type="button"
            disabled={isWorking || selected.length === 0 || !email.trim()}
            onClick={() => void generate(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#7C1D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#5F1423] disabled:opacity-50"
          >
            {isWorking ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
            Crear y enviar
          </button>
        </footer>
      </section>
    </div>
  );
}
