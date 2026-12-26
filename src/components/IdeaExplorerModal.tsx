import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, MessageSquareText, X } from 'lucide-react';
import type { IdeaItem } from '../types';
import { getIdeaExample } from '../data/ideaExamples';
import { getIdeaFamily, getIdeaPitch } from '../data/objectiveEvidence';
import { RiskIndicator } from './RiskIndicator';

interface IdeaExplorerModalProps {
  isOpen: boolean;
  ideas: IdeaItem[];
  initialIdeaId?: string | null;
  onClose: () => void;
  onAskAI: (ideaId: string) => void;
}

export function IdeaExplorerModal({
  isOpen,
  ideas,
  initialIdeaId,
  onClose,
  onAskAI,
}: IdeaExplorerModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const initialIndex = ideas.findIndex((idea) => idea.id === initialIdeaId);
    setActiveIndex(initialIndex >= 0 ? initialIndex : 0);
  }, [isOpen, initialIdeaId, ideas]);

  if (!isOpen || ideas.length === 0) return null;

  const idea = ideas[activeIndex];
  const moveTo = (index: number) => {
    setActiveIndex(Math.max(0, Math.min(index, ideas.length - 1)));
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="idea-explorer-title"
    >
      <section className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-3xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-[#FAF2F4] to-white px-4 py-4 sm:px-6">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#7C1D30]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Recorrido interactivo · idea {activeIndex + 1} de {ideas.length}
            </p>
            <h2 id="idea-explorer-title" className="mt-1 font-display text-lg font-bold text-slate-950 sm:text-xl">
              Entiende cada propuesta antes de elegir
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar recorrido y volver a la decisión"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="overflow-y-auto px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#FAF2F4] px-3 py-1 text-xs font-bold text-[#7C1D30]">
              #{idea.code} · {getIdeaFamily(idea)}
            </span>
            <RiskIndicator level={idea.dataRisk} compact />
          </div>
          <h3 className="mt-3 font-display text-2xl font-bold leading-tight text-slate-950">
            {idea.title}
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-700">{getIdeaPitch(idea)}</p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Qué investigaríais</h4>
              <p className="mt-2 text-sm leading-6 text-slate-800">{idea.hypothesis}</p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Con qué datos</h4>
              <p className="mt-2 text-sm font-semibold text-slate-900">{idea.dataset}</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">{idea.datasetNotes}</p>
            </article>
          </div>

          <article className="mt-3 rounded-2xl border border-[#7C1D30]/20 bg-[#FAF2F4]/70 p-4">
            <h4 className="text-sm font-bold text-[#641728]">Ejemplo práctico (ilustrativo)</h4>
            <p className="mt-2 text-sm leading-6 text-slate-800">{getIdeaExample(idea)}</p>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              El ejemplo explica cómo se podría estudiar la idea; no anticipa resultados ni sustituye la comprobación de acceso y calidad de los datos.
            </p>
          </article>

          <button
            type="button"
            onClick={() => {
              onClose();
              onAskAI(idea.id);
            }}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#7C1D30]/30 bg-white px-4 text-sm font-semibold text-[#7C1D30] hover:bg-[#FAF2F4]"
          >
            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
            Preguntar a la IA sobre esta idea
          </button>

          <div className="mt-5 grid grid-cols-6 gap-1.5 sm:grid-cols-9">
            {ideas.map((entry, index) => (
              <button
                key={entry.id}
                type="button"
                aria-label={`Ver explicación de la idea ${entry.code}: ${entry.title}`}
                aria-current={activeIndex === index ? 'step' : undefined}
                onClick={() => moveTo(index)}
                className={`min-h-9 rounded-lg text-xs font-bold ${
                  activeIndex === index
                    ? 'bg-[#7C1D30] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {entry.code}
              </button>
            ))}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => moveTo(activeIndex - 1)}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Anterior
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Omitir explicación
          </button>
          <button
            type="button"
            onClick={activeIndex === ideas.length - 1 ? onClose : () => moveTo(activeIndex + 1)}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-[#7C1D30] px-4 text-sm font-bold text-white"
          >
            {activeIndex === ideas.length - 1 ? 'Terminar recorrido' : 'Siguiente idea'}
            {activeIndex < ideas.length - 1 && <ChevronRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </footer>
      </section>
    </div>
  );
}
