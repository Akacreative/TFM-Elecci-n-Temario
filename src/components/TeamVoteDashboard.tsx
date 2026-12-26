import { useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { getIdeaFamily } from '../data/objectiveEvidence';
import type {
  IdeaItem,
  MemberId,
  TeamRecommendationContext,
  TeamRecommendationVote,
} from '../types';
import { downloadTextFile } from '../utils/export';
import type {
  FavoriteBallots,
  MemberScoreBallots,
  RankedDecisionIdea,
} from '../utils/teamDecision';

interface TeamVoteDashboardProps {
  ideas: IdeaItem[];
  favorites: FavoriteBallots;
  scores: MemberScoreBallots;
  ranking: RankedDecisionIdea[];
  g: number;
  onRequestRecommendation: (context: TeamRecommendationContext) => Promise<string>;
}

const MEMBER_ORDER: MemberId[] = ['A', 'B', 'C'];
const MEMBER_LABELS: Record<MemberId, string> = {
  A: 'Aimane',
  B: 'Stalin Jaramillo',
  C: 'José Antonio',
};

function csvCell(value: string | number | null): string {
  const rawText = value === null ? '' : String(value);
  const text = /^[\t\r ]*[=+\-@]/.test(rawText) ? `'${rawText}` : rawText;
  return `"${text.replaceAll('"', '""')}"`;
}

export function TeamVoteDashboard({
  ideas,
  favorites,
  scores,
  ranking,
  g,
  onRequestRecommendation,
}: TeamVoteDashboardProps) {
  const [isLoadingRecommendation, setIsLoadingRecommendation] = useState(false);
  const [recommendation, setRecommendation] = useState<string | null>(null);
  const [recommendationError, setRecommendationError] = useState<string | null>(null);
  const rankedById = new Map(ranking.map((item, index) => [item.idea.id, { ...item, rank: index + 1 }]));
  const vetoByIdea = new Map<string, Array<{ memberId: MemberId; reason: string }>>();

  for (const memberId of MEMBER_ORDER) {
    for (const [ideaId, reason] of Object.entries(favorites[memberId].vetoes)) {
      const entries = vetoByIdea.get(ideaId) ?? [];
      entries.push({ memberId, reason });
      vetoByIdea.set(ideaId, entries);
    }
  }

  const exportCsv = () => {
    const header = [
      'Código',
      'Propuesta',
      'Familia',
      ...MEMBER_ORDER.flatMap((memberId) => [
        `${MEMBER_LABELS[memberId]} · Método`,
        `${MEMBER_LABELS[memberId]} · Favorita`,
        `${MEMBER_LABELS[memberId]} · Prioridad`,
        `${MEMBER_LABELS[memberId]} · Interés`,
        `${MEMBER_LABELS[memberId]} · Confianza`,
        `${MEMBER_LABELS[memberId]} · Veto`,
      ]),
      'N.º de favoritas',
      'Objetivo /100',
      'Preferencia equipo /100',
      'Nota final /100',
      'Puesto',
      'Estado',
    ];
    const rows = ideas.map((idea) => {
      const result = rankedById.get(idea.id);
      const vetoes = vetoByIdea.get(idea.id) ?? [];
      return [
        idea.code,
        idea.title,
        getIdeaFamily(idea),
        ...MEMBER_ORDER.flatMap((memberId) => {
          const vote = scores[memberId][idea.id];
          const position = favorites[memberId].favorites.indexOf(idea.id);
          return [
            favorites[memberId].decisionMode === 'direct' ? 'Decisión directa' : 'Puntuación',
            favorites[memberId].favorites.includes(idea.id) ? 'Sí' : 'No',
            position < 0 ? null : position + 1,
            vote && vote.interes > 0 ? vote.interes : null,
            vote && vote.confianza > 0 ? vote.confianza : null,
            vetoes.find((veto) => veto.memberId === memberId)?.reason ?? '',
          ];
        }),
        MEMBER_ORDER.filter((memberId) => favorites[memberId].favorites.includes(idea.id)).length,
        result?.objective ?? null,
        result?.teamPreference ?? null,
        result?.finalScore ?? null,
        result?.rank ?? null,
        vetoes.length > 0 ? 'Vetada' : result ? 'Puntuada' : 'Fuera de puntuación',
      ].map(csvCell).join(';');
    });
    const content = `\uFEFF${[header.map(csvCell).join(';'), ...rows].join('\r\n')}`;
    downloadTextFile(
      `votos_equipo_tfm_${new Date().toISOString().slice(0, 10)}.csv`,
      content,
      'text/csv;charset=utf-8'
    );
  };

  const requestRecommendation = async () => {
    setIsLoadingRecommendation(true);
    setRecommendation(null);
    setRecommendationError(null);
    try {
      const candidates = ranking.flatMap((item) => {
        const votes = {} as Record<MemberId, TeamRecommendationVote>;
        for (const memberId of MEMBER_ORDER) {
          const vote = scores[memberId][item.idea.id];
          const memberFavorites = favorites[memberId];
          const priority = memberFavorites.favorites.indexOf(item.idea.id);
          if (memberFavorites.decisionMode === 'direct') {
            const derivedScore = priority < 0
              ? 1
              : Math.round(
                  1 +
                  (4 * (memberFavorites.favorites.length - priority)) /
                    memberFavorites.favorites.length
                );
            votes[memberId] = {
              interes: derivedScore,
              confianza: derivedScore,
              method: 'direct',
              priority: priority < 0 ? null : priority + 1,
            };
          } else {
            if (!vote || vote.interes < 1 || vote.confianza < 1) return [];
            votes[memberId] = {
              interes: vote.interes,
              confianza: vote.confianza,
              method: 'score',
              priority: priority < 0 ? null : priority + 1,
            };
          }
        }
        return [{
          code: item.idea.code,
          title: item.idea.title,
          family: item.family,
          objective: item.objective,
          teamPreference: item.teamPreference,
          finalScore: item.finalScore,
          favoriteCount: item.favoriteCount,
          votes,
        }];
      });
      const vetoes = [...vetoByIdea.entries()].flatMap(([ideaId, entries]) => {
        const idea = ideas.find((item) => item.id === ideaId);
        return idea
          ? entries.map(({ memberId, reason }) => ({
              code: idea.code,
              title: idea.title,
              memberId,
              reason,
            }))
          : [];
      });
      const context: TeamRecommendationContext = { g, candidates, vetoes };
      setRecommendation(await onRequestRecommendation(context));
    } catch (error) {
      setRecommendationError(
        error instanceof Error ? error.message : 'No se pudo generar la recomendación de IA.'
      );
    } finally {
      setIsLoadingRecommendation(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">
            Dashboard · votos revelados
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
            Comparativa de las tres personas
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Favoritas, interés y confianza de cada miembro. Solo visible tras confirmar los tres.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Descargar tabla CSV
        </button>
      </header>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[980px] border-collapse text-left text-xs">
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-slate-50 px-3 py-3 font-semibold">Propuesta</th>
              {MEMBER_ORDER.map((memberId) => (
                <th scope="col" key={memberId} className="px-3 py-3 font-semibold">
                  {MEMBER_LABELS[memberId]}
                </th>
              ))}
              <th scope="col" className="px-3 py-3 font-semibold">Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ideas.map((idea) => {
              const result = rankedById.get(idea.id);
              const vetoes = vetoByIdea.get(idea.id) ?? [];
              return (
                <tr key={idea.id} className="align-top even:bg-slate-50/50">
                  <th scope="row" className="sticky left-0 z-10 min-w-48 bg-white px-3 py-3 text-left even:bg-slate-50">
                    <span className="font-semibold text-slate-900">#{idea.code} · {idea.title}</span>
                    <span className="mt-1 block text-[11px] font-normal text-slate-500">{getIdeaFamily(idea)}</span>
                  </th>
                  {MEMBER_ORDER.map((memberId) => {
                    const vote = scores[memberId][idea.id];
                    const isFavorite = favorites[memberId].favorites.includes(idea.id);
                    const preferencePosition = favorites[memberId].favorites.indexOf(idea.id);
                    const veto = vetoes.find((entry) => entry.memberId === memberId);
                    return (
                      <td key={memberId} className="min-w-40 px-3 py-3 text-slate-700">
                        <span className={`inline-flex rounded-full px-2 py-1 font-semibold ${
                          isFavorite ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {isFavorite ? `★ Prioridad ${preferencePosition + 1}` : 'No seleccionada'}
                        </span>
                        {favorites[memberId].decisionMode === 'direct' ? (
                          <p className="mt-1.5">Decisión directa</p>
                        ) : (
                          <>
                            <p className="mt-1.5">Interés: {vote && vote.interes > 0 ? `${vote.interes}/5` : '—'}</p>
                            <p>Confianza: {vote && vote.confianza > 0 ? `${vote.confianza}/5` : '—'}</p>
                          </>
                        )}
                        {veto && (
                          <p className="mt-1.5 max-w-48 break-words text-rose-800">
                            Veto: {veto.reason}
                          </p>
                        )}
                      </td>
                    );
                  })}
                  <td className="min-w-36 px-3 py-3 text-slate-700">
                    {result ? (
                      <>
                        <p className="font-semibold text-[#7C1D30]">#{result.rank} · {result.finalScore.toFixed(1)}</p>
                        <p className="mt-1">Objetivo: {result.objective === null ? 'sin evaluar' : result.objective.toFixed(1)}</p>
                        <p>Equipo: {result.teamPreference.toFixed(1)}</p>
                      </>
                    ) : (
                      <p className={vetoes.length > 0 ? 'font-semibold text-rose-800' : 'text-slate-500'}>
                        {vetoes.length > 0 ? 'Excluida por veto' : 'Fuera de puntuación'}
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-violet-950">Recomendación de IA basada en los votos</h3>
            <p className="mt-1 text-xs leading-5 text-violet-900">
              Compara las puntuaciones confirmadas de Aimane, Stalin y José Antonio; no modifica el resultado ni los votos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void requestRecommendation()}
            disabled={isLoadingRecommendation || ranking.length === 0}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-800 px-4 text-sm font-bold text-white hover:bg-violet-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {isLoadingRecommendation ? 'Analizando votos…' : 'Recomendar con IA'}
          </button>
        </div>
        {recommendationError && (
          <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-white p-3 text-sm text-rose-800">
            {recommendationError}
          </p>
        )}
        {recommendation && (
          <div aria-live="polite" className="mt-3 whitespace-pre-wrap rounded-lg border border-violet-200 bg-white p-4 text-sm leading-6 text-slate-800">
            {recommendation}
          </div>
        )}
      </div>
    </section>
  );
}
