import { useMemo, useState } from 'react';
import { Download, LoaderCircle, Presentation, X } from 'lucide-react';
import type { IdeaItem } from '../types';
import { getIdeaFamily } from '../data/objectiveEvidence';
import { createLocalPdfPresentation } from '../utils/localPresentation';
import { downloadPresentation } from '../utils/presentationDelivery';
import { RiskIndicator } from './RiskIndicator';

interface PresentationExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  ideas: IdeaItem[];
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function PresentationExportModal({
  isOpen,
  onClose,
  ideas,
  onNotify,
}: PresentationExportModalProps) {
  const available = useMemo(() => ideas, [ideas]);
  const suggestedIds = useMemo(() => {
    const families = new Set<string>();
    const selected: string[] = [];
    for (const idea of available) {
      const family = getIdeaFamily(idea);
      if (families.has(family)) continue;
      families.add(family);
      selected.push(idea.id);
      if (selected.length === 3) break;
    }
    return selected;
  }, [available]);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  if (!isOpen) return null;

  const selected = available.filter((item) =>
    selectedIds === null
      ? suggestedIds.includes(item.id)
      : selectedIds.includes(item.id)
  );

  const toggleIdea = (id: string) => {
    setSelectedIds((current) => {
      const active = current ?? suggestedIds;
      return active.includes(id)
        ? active.filter((ideaId) => ideaId !== id)
        : active.length < 18
          ? [...active, id]
          : active;
    });
  };

  const generate = async () => {
    if (!selected.length) {
      onNotify('error', 'Selecciona al menos una propuesta para la presentación.');
      return;
    }
    setIsGenerating(true);
    try {
      const presentation = await createLocalPdfPresentation(selected);
      downloadPresentation(presentation.blob, presentation.filename);
      onNotify('success', 'Presentación descargada en PDF.');
    } catch (error) {
      onNotify(
        'error',
        error instanceof Error
          ? error.message
          : 'No se pudo crear la presentación PDF.'
      );
    } finally {
      setIsGenerating(false);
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
              Presentación PDF
            </p>
            <h2 id="presentation-modal-title" className="mt-1 font-display text-lg font-semibold text-slate-950">
              Crear una presentación visual
            </h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              Selecciona las propuestas y descarga el PDF directamente en este dispositivo.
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
                <span className="text-xs text-slate-500">Hasta 18; se sugieren 3 familias distintas.</span>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedIds(available.map((idea) => idea.id))}
                  className="text-xs font-semibold text-[#7C1D30] underline-offset-2 hover:underline"
                >
                  Seleccionar las {available.length}
                </button>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {available.map((idea) => {
                  const checked = selected.includes(idea);
                  return (
                    <label key={idea.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                      checked ? 'border-[#7C1D30]/30 bg-[#FAF2F4]/70' : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleIdea(idea.id)}
                        className="mt-1 h-4 w-4 accent-[#7C1D30]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">#{idea.code} · {idea.title}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{getIdeaFamily(idea)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{idea.sector}</span>
                          <RiskIndicator level={idea.dataRisk} compact />
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600">
                El PDF se crea y descarga localmente. No requiere correo ni permisos de Google.
              </p>
            </>
          )}
        </div>

        <footer className="flex flex-col gap-2 border-t border-slate-200 px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            disabled={isGenerating || selected.length === 0}
            onClick={() => void generate()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            {isGenerating ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            {isGenerating ? 'Preparando PDF…' : `Descargar PDF · ${selected.length}`}
          </button>
        </footer>
      </section>
    </div>
  );
}
