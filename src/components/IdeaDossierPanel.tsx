import { AlertCircle, BookOpen, Compass, GraduationCap, HelpCircle, Sparkles } from 'lucide-react';
import type { IdeaItem } from '../types';

interface IdeaDossierPanelProps {
  idea: IdeaItem;
  variant?: 'drawer' | 'embedded';
}

export function IdeaDossierPanel({ idea, variant = 'embedded' }: IdeaDossierPanelProps) {
  const overview = idea.overview?.trim();
  const problemToSolve = idea.problemToSolve?.trim();
  const masterFit = idea.masterFit?.trim();
  const curiosity = idea.curiosity?.trim();
  const interestingQuestions = (idea.interestingQuestions ?? []).map((q) => q.trim()).filter(Boolean);
  const limitations = idea.limitations?.trim();

  const hasAny =
    Boolean(overview) ||
    Boolean(problemToSolve) ||
    Boolean(masterFit) ||
    Boolean(curiosity) ||
    interestingQuestions.length > 0 ||
    Boolean(limitations);

  if (!hasAny) return null;

  const isDrawer = variant === 'drawer';

  return (
    <section
      className={
        isDrawer
          ? 'space-y-4 border-b border-slate-200 pb-6'
          : 'rounded-md border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4'
      }
      aria-label={`Ficha explicativa de ${idea.title}`}
    >
      {isDrawer && (
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
          <BookOpen className="h-4 w-4 text-[#7C1D30]" aria-hidden="true" />
          <span>En qué consiste y por qué destaca</span>
        </h3>
      )}

      <div className="grid gap-3.5 text-[13px] leading-relaxed sm:grid-cols-2 sm:text-xs">
        {overview && (
          <div className="sm:col-span-2">
            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#7C1D30]" aria-hidden="true" />
              <span>En qué consiste</span>
            </h4>
            <p className="mt-1 text-slate-700">{overview}</p>
          </div>
        )}

        {problemToSolve && (
          <div>
            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
              <Compass className="h-3.5 w-3.5 shrink-0 text-[#7C1D30]" aria-hidden="true" />
              <span>Problema a resolver</span>
            </h4>
            <p className="mt-1 text-slate-700">{problemToSolve}</p>
          </div>
        )}

        {masterFit && (
          <div>
            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
              <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#7C1D30]" aria-hidden="true" />
              <span>Adecuación al Máster UNIE</span>
            </h4>
            <p className="mt-1 text-slate-700">{masterFit}</p>
          </div>
        )}

        {curiosity && (
          <div className="sm:col-span-2">
            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#7C1D30]" aria-hidden="true" />
              <span>Qué es lo curioso / Diferencial</span>
            </h4>
            <p className="mt-1 text-slate-700">{curiosity}</p>
          </div>
        )}

        {interestingQuestions.length > 0 && (
          <div className="sm:col-span-2">
            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900">
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#7C1D30]" aria-hidden="true" />
              <span>Curiosidades y cuestiones interesantes</span>
            </h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-700">
              {interestingQuestions.map((question, idx) => (
                <li key={idx}>{question}</li>
              ))}
            </ul>
          </div>
        )}

        {limitations && (
          <div className="rounded-md border border-amber-200/80 bg-amber-50/50 p-3 sm:col-span-2">
            <h4 className="flex items-center gap-1.5 font-semibold text-amber-950">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>Limitaciones honestas</span>
            </h4>
            <p className="mt-1 text-amber-950/90">{limitations}</p>
          </div>
        )}
      </div>
    </section>
  );
}
