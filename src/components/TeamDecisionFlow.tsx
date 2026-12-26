import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, Copy, LockKeyhole, MessageSquareText, Presentation, RotateCcw, ShieldAlert, Star } from 'lucide-react';
import { TEAM_PROFILES } from '../data/initialData';
import { getIdeaFamily, getIdeaPitch, getObjectiveScore } from '../data/objectiveEvidence';
import type {
  DecisionProgress,
  FavoriteLimit,
  IdeaItem,
  MemberDecision,
  MemberId,
  TeamRecommendationContext,
} from '../types';
import {
  calculateDecisionCut,
  calculateDecisionRanking,
  getTopThreeByFamily,
  type FavoriteBallots,
  type MemberScoreBallots,
  type RankedDecisionIdea,
} from '../utils/teamDecision';
import { RiskIndicator } from './RiskIndicator';
import { TeamVoteDashboard } from './TeamVoteDashboard';
import { IdeaExplorerModal } from './IdeaExplorerModal';

interface TeamDecisionFlowProps {
  ideas: IdeaItem[];
  currentMember: MemberId;
  ownDecision: MemberDecision;
  progress: Record<MemberId, DecisionProgress>;
  teamFavorites: FavoriteBallots | null;
  revealedScores: MemberScoreBallots | null;
  rescuedIdeas: Record<string, MemberId>;
  g: number;
  gUpdatedBy: MemberId | null;
  onChangeG: (value: number) => void;
  onUpdateDecision: (decision: MemberDecision) => void;
  onRescue: (ideaId: string) => void;
  onExportOwnVotes: () => void;
  onCopyTutorSummary: (ranked: RankedDecisionIdea[]) => void;
  onOpenCatalog: () => void;
  onOpenChat: (ideaId: string | null) => void;
  onOpenPresentation: () => void;
  onRequestRecommendation: (context: TeamRecommendationContext) => Promise<string>;
}

const EMPTY_SCORE = { interes: 0, confianza: 0 };
const MEMBER_ORDER: MemberId[] = ['A', 'B', 'C'];

const EVIDENCE_LABELS = [
  ['datos', 'Datos', 20],
  ['metodo', 'Método', 15],
  ['impacto', 'Impacto', 15],
  ['viabilidad', 'Viabilidad', 15],
  ['alcance', 'Alcance', 10],
  ['originalidad', 'Originalidad', 10],
] as const;

function isScoreComplete(
  score: { interes: number; confianza: number } | undefined
): boolean {
  return Boolean(score && score.interes >= 1 && score.confianza >= 1);
}

function getFavoritesForLimit(
  ideas: IdeaItem[],
  favorites: string[],
  limit: FavoriteLimit
): string[] {
  const validIdeaIds = new Set(ideas.map((idea) => idea.id));
  const nextFavorites = favorites.filter((ideaId) => validIdeaIds.has(ideaId)).slice(0, limit);
  const includedIdeaIds = new Set(nextFavorites);
  for (const idea of ideas) {
    if (nextFavorites.length >= limit) break;
    if (!includedIdeaIds.has(idea.id)) {
      nextFavorites.push(idea.id);
      includedIdeaIds.add(idea.id);
    }
  }
  return nextFavorites;
}

function explainObjective(idea: IdeaItem): string[] {
  return [
    `Datos: ${idea.dataset}. ${idea.datasetNotes}`,
    `Método: ${idea.stack}. Hipótesis: ${idea.hypothesis}`,
    `Impacto: ${idea.kpi}`,
    `Viabilidad: ${idea.dataRiskReason}`,
    `Alcance: ${idea.limitations}`,
    `Originalidad: ${idea.curiosity || idea.overview || idea.academicTitle}`,
  ];
}

function EvidenceCard({ idea }: { idea: IdeaItem }) {
  const [open, setOpen] = useState(false);
  const { score, evidence, externallyEvaluated } = getObjectiveScore(idea);
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">
          Objetivo:{' '}
          {!evidence || score === null ? 'sin evaluar' : `${score.toFixed(1)} / 100`}
          {evidence && !externallyEvaluated && (
            <span className="ml-1 text-xs font-medium text-slate-500">· sin referencia externa</span>
          )}
        </p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
          Por qué esta nota
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3">
          {evidence ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {EVIDENCE_LABELS.map(([key, label, max]) => (
                  <div key={key} className="rounded-lg bg-white px-3 py-2 text-xs">
                    <span className="text-slate-500">{label}</span>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {evidence[key]} / {max}
                    </p>
                  </div>
                ))}
              </div>
              <ul className="space-y-1.5 text-xs leading-5 text-slate-700">
                {explainObjective(idea).map((text) => <li key={text}>{text}</li>)}
              </ul>
              {evidence.externa !== null && (
                <p className="text-xs text-slate-600">
                  Referencia (no es voto): análisis externo {evidence.externa}/100.
                </p>
              )}
            </>
          ) : (
            <p className="text-xs leading-5 text-slate-700">
              Objetivo: sin evaluar.
              {score !== null && ` Referencia (no es voto): ${score.toFixed(1)}/100.`}
              {' '}La propuesta se conserva en el catálogo.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function StatusAvatars({
  currentMember,
  progress,
}: {
  currentMember: MemberId;
  progress: Record<MemberId, DecisionProgress>;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {MEMBER_ORDER.map((memberId) => {
        const profile = TEAM_PROFILES.find((item) => item.id === memberId)!;
        const status = progress[memberId];
        const label = status.confirmed
          ? 'confirmado'
          : status.started
            ? 'votando'
            : 'pendiente';
        return (
          <div
            key={memberId}
            className={`rounded-xl border px-2.5 py-3 text-center ${
              memberId === currentMember
                ? 'border-[#7C1D30]/30 bg-[#FAF2F4]'
                : 'border-slate-200 bg-white'
            }`}
          >
            <span className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
              status.confirmed
                ? 'bg-emerald-100 text-emerald-800'
                : status.started
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-500'
            }`}>
              {status.confirmed ? <Check className="h-4 w-4" aria-hidden="true" /> : profile.shortLabel.slice(0, 1)}
            </span>
            <span className="mt-1.5 block truncate text-xs font-semibold text-slate-900">
              {profile.shortLabel}
            </span>
            <span className="mt-0.5 block text-[11px] capitalize text-slate-500">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

interface ScoreIdeasPanelProps {
  ideas: IdeaItem[];
  scores: MemberDecision['scores'];
  confirmed: boolean;
  allowFinalists: boolean;
  backLabel: string;
  onBack: () => void;
  onChangeScore: (ideaId: string, key: 'interes' | 'confianza', value: number) => void;
  onConfirm: () => void;
  onConfirmFinalists: (ideaIds: string[]) => void;
  onReopen: () => void;
  onOpenIdeaExplorer: (ideaId: string) => void;
}

function ScoreIdeasPanel({
  ideas,
  scores,
  confirmed,
  allowFinalists,
  backLabel,
  onBack,
  onChangeScore,
  onConfirm,
  onConfirmFinalists,
  onReopen,
  onOpenIdeaExplorer,
}: ScoreIdeasPanelProps) {
  const [activeIdeaIndex, setActiveIdeaIndex] = useState(0);
  const [finalistIds, setFinalistIds] = useState<string[] | null>(null);
  const completedCount = ideas.filter((idea) => isScoreComplete(scores[idea.id])).length;
  const activeIdea = ideas[activeIdeaIndex];
  const currentScore = activeIdea ? scores[activeIdea.id] ?? EMPTY_SCORE : EMPTY_SCORE;

  const toggleFinalist = (ideaId: string) => {
    setFinalistIds((current) => {
      if (!current) return current;
      return current.includes(ideaId)
        ? current.filter((id) => id !== ideaId)
        : current.length < 2
          ? [...current, ideaId]
          : current;
    });
  };

  const moveFinalist = (ideaId: string, offset: -1 | 1) => {
    setFinalistIds((current) => {
      if (!current) return current;
      const index = current.indexOf(ideaId);
      const targetIndex = index + offset;
      if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  if (confirmed) {
    return (
      <section className="space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </button>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Voto confirmado.</p>
          <p className="mt-1">Las notas siguen ocultas hasta que confirmen los tres.</p>
          <button
            type="button"
            onClick={onReopen}
            className="mt-3 min-h-10 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold"
          >
            Reabrir mis votos
          </button>
        </div>
      </section>
    );
  }

  if (finalistIds) {
    const orderedIdeas = [
      ...finalistIds.flatMap((ideaId) => ideas.filter((idea) => idea.id === ideaId)),
      ...ideas.filter((idea) => !finalistIds.includes(idea.id)),
    ];
    return (
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-950">Elige 1–2 ideas finales</h3>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Pulsa la estrella para conservar hasta dos ideas. Puedes leer su explicación y ordenar la selección.
          </p>
          <p className="mt-2 text-xs font-semibold text-[#7C1D30]">{finalistIds.length}/2 seleccionadas</p>
        </div>
        <div className="divide-y divide-slate-100">
          {orderedIdeas.map((idea) => {
            const finalistIndex = finalistIds.indexOf(idea.id);
            return (
              <div key={idea.id} className="flex items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-500">#{idea.code} · {getIdeaFamily(idea)}</p>
                  <p className="text-sm font-semibold text-slate-900">{idea.title}</p>
                  {finalistIndex >= 0 && (
                    <p className="mt-1 text-[11px] font-bold text-[#7C1D30]">Prioridad {finalistIndex + 1}</p>
                  )}
                </div>
                {finalistIndex >= 0 && (
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={finalistIndex === 0}
                      aria-label={`Subir ${idea.title} en el orden final`}
                      onClick={() => moveFinalist(idea.id, -1)}
                      className="flex h-6 w-7 items-center justify-center rounded text-slate-500 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={finalistIndex === finalistIds.length - 1}
                      aria-label={`Bajar ${idea.title} en el orden final`}
                      onClick={() => moveFinalist(idea.id, 1)}
                      className="flex h-6 w-7 items-center justify-center rounded text-slate-500 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  disabled={finalistIndex < 0 && finalistIds.length >= 2}
                  aria-pressed={finalistIndex >= 0}
                  aria-label={finalistIndex >= 0 ? `Quitar ${idea.title} de finalistas` : `Conservar ${idea.title} como finalista`}
                  onClick={() => toggleFinalist(idea.id)}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border disabled:opacity-40 ${
                    finalistIndex >= 0
                      ? 'border-[#7C1D30] bg-[#7C1D30] text-white'
                      : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  <Star className="h-5 w-5" fill={finalistIndex >= 0 ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenIdeaExplorer(idea.id)}
                  className="min-h-9 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700"
                >
                  Ver ejemplo
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          disabled={finalistIds.length < 1}
          onClick={() => onConfirmFinalists(finalistIds)}
          className="min-h-12 w-full rounded-xl bg-[#7C1D30] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Confirmar {finalistIds.length} idea{finalistIds.length === 1 ? '' : 's'} finales
        </button>
        <button
          type="button"
          onClick={() => setFinalistIds(null)}
          className="min-h-10 w-full rounded-xl text-sm font-semibold text-slate-600"
        >
          Volver a mis puntuaciones
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </button>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Puntuar · ≈3 min</p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
            Idea {Math.min(activeIdeaIndex + 1, ideas.length)} de {ideas.length}
          </h2>
        </div>
        <span className="text-xs font-semibold text-slate-600">{completedCount}/{ideas.length} listas</span>
      </div>
      {activeIdea && (
        <article className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          {(() => {
            const family = getIdeaFamily(activeIdea);
            return (
              <>
                <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-bold">#{activeIdea.code}</span>
                  <span>Familia: {family}</span>
                  <RiskIndicator level={activeIdea.dataRisk} compact />
                </p>
                <h3 className="mt-2 font-display text-xl font-bold leading-tight text-slate-950 sm:text-2xl">{activeIdea.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{getIdeaPitch(activeIdea)}</p>
                <button
                  type="button"
                  onClick={() => onOpenIdeaExplorer(activeIdea.id)}
                  className="mt-2 min-h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Ver explicación y ejemplo
                </button>
                {family === 'Olist' && (
                  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                    Aviso de incompatibilidad: #01, #02 y #09 comparten datos Olist; solo una puede ser el tema principal.
                  </p>
                )}
                <EvidenceCard idea={activeIdea} />
                <div className="mt-5 space-y-5">
                  {([
                    ['interes', 'Interés', '¿Me motiva trabajar 150 h en esto?'],
                    ['confianza', 'Confianza', '¿Podemos ejecutarlo con lo que sabemos?'],
                  ] as const).map(([key, label, question]) => (
                    <fieldset key={key}>
                      <legend className="text-sm font-bold text-slate-900">{label}</legend>
                      <p className="mt-1 text-xs text-slate-600">{question}</p>
                      <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500">
                        <span>1 · Poco</span>
                        <span>5 · Mucho</span>
                      </div>
                      <div className="mt-2 grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            key={value}
                            type="button"
                            aria-label={`${label}: ${value} de 5`}
                            aria-pressed={currentScore[key] === value}
                            onClick={() => onChangeScore(activeIdea.id, key, value)}
                            className={`min-h-12 rounded-xl border text-base font-bold ${
                              currentScore[key] === value
                                ? 'border-[#7C1D30] bg-[#7C1D30] text-white'
                                : 'border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            {value}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!isScoreComplete(currentScore)}
                  onClick={() => setActiveIdeaIndex((index) => Math.min(index + 1, ideas.length - 1))}
                  className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {activeIdeaIndex === ideas.length - 1 ? 'Ir a confirmar mis votos' : 'Siguiente idea'}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {activeIdeaIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveIdeaIndex((index) => Math.max(index - 1, 0))}
                    className="mt-2 min-h-10 w-full rounded-xl text-sm font-semibold text-slate-600"
                  >
                    <ChevronLeft className="mr-1 inline h-4 w-4" aria-hidden="true" />
                    Idea anterior
                  </button>
                )}
              </>
            );
          })()}
        </article>
      )}
      {completedCount === ideas.length && (
        <section className="sticky bottom-[4.5rem] z-20 rounded-2xl border border-emerald-200 bg-emerald-50/95 p-4 shadow-lg backdrop-blur xl:bottom-3">
          <p className="text-sm font-semibold text-emerald-950">Todas tus ideas están puntuadas.</p>
          {allowFinalists && ideas.length > 2 && (
            <button
              type="button"
              onClick={() => setFinalistIds([])}
              className="mt-3 min-h-11 w-full rounded-xl border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-900"
            >
              Elegir manualmente 1–2 ideas finales
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className="mt-3 min-h-12 w-full rounded-xl bg-[#7C1D30] px-4 text-sm font-bold text-white"
          >
            Confirmar mi voto puntuado
          </button>
        </section>
      )}
    </section>
  );
}

function FormulaHelp() {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 w-full items-center justify-between px-4 text-left text-sm font-semibold text-slate-900"
      >
        Cómo se calcula
        <span className="text-xs font-medium text-[#7C1D30]">{open ? 'Ocultar' : 'Ver fórmula'}</span>
      </button>
      {open && (
        <ol className="space-y-2 border-t border-slate-100 px-4 py-3 text-xs leading-5 text-slate-700">
          <li>Objetivo(i) = 0,6 × Objetivo% propio + 0,4 × Externa; si falta una, se usa la otra.</li>
          <li>Preferencia(p,i) = ((Interés + Confianza) / 2 − 1) / 4 × 100.</li>
          <li>Preferencia del equipo(i) = 0,5 × mínimo de los 3 + 0,5 × media de los 3.</li>
          <li>Nota final(i) = (1 − g) × Objetivo(i) + g × Preferencia del equipo(i). Desempates: mayor mínimo, luego media y luego Objetivo.</li>
        </ol>
      )}
    </section>
  );
}

export function TeamDecisionFlow({
  ideas,
  currentMember,
  ownDecision,
  progress,
  teamFavorites,
  revealedScores,
  rescuedIdeas,
  g,
  gUpdatedBy,
  onChangeG,
  onUpdateDecision,
  onRescue,
  onExportOwnVotes,
  onCopyTutorSummary,
  onOpenCatalog,
  onOpenChat,
  onOpenPresentation,
  onRequestRecommendation,
}: TeamDecisionFlowProps) {
  const [search, setSearch] = useState('');
  const [showOnlyFavoritesList, setShowOnlyFavoritesList] = useState(false);
  const [isIdeaExplorerOpen, setIsIdeaExplorerOpen] = useState(false);
  const [ideaExplorerIdeaId, setIdeaExplorerIdeaId] = useState<string | null>(null);
  const [showSelectedFavorites, setShowSelectedFavorites] = useState(false);
  const phaseOneWasConfirmed = useRef(ownDecision.phaseOneConfirmed);
  const initializedDefaultFavorites = useRef(
    ownDecision.favorites.length > 0 || ownDecision.phaseOneConfirmed
  );
  const allPhaseOneConfirmed = MEMBER_ORDER.every(
    (memberId) => progress[memberId].phaseOneConfirmed
  );
  const allConfirmed = MEMBER_ORDER.every((memberId) => progress[memberId].confirmed);
  const scoreAllIdeas =
    ownDecision.decisionMode === 'score' &&
    ownDecision.phaseOneConfirmed &&
    ownDecision.favoriteLimit === ideas.length &&
    ownDecision.favorites.length === ideas.length;
  const activePhase = allConfirmed ? 2 : allPhaseOneConfirmed || scoreAllIdeas ? 1 : 0;
  const phases = [
    { label: scoreAllIdeas ? 'Preparación' : 'Favoritas', time: scoreAllIdeas ? 'Catálogo completo' : '≈2 min + guía opcional' },
    { label: 'Puntuar', time: '≈3 min' },
    { label: 'Resultado', time: 'Resumen' },
  ];
  const cut = useMemo(
    () => teamFavorites
      ? calculateDecisionCut(ideas, teamFavorites, rescuedIdeas)
      : null,
    [ideas, teamFavorites, rescuedIdeas]
  );
  const vetoedIds = useMemo(
    () => new Set(cut?.vetoes.map((item) => item.ideaId) ?? []),
    [cut]
  );
  const roundIdeas = useMemo(
    () => cut
      ? cut.ideaIds.flatMap((ideaId) => {
          const idea = ideas.find((item) => item.id === ideaId);
          return idea ? [idea] : [];
        })
      : [],
    [cut, ideas]
  );
  const scoringIdeas = scoreAllIdeas ? ideas : roundIdeas;
  const statusesStarted = MEMBER_ORDER.filter((memberId) => progress[memberId].started).length;
  const statusLabel = allConfirmed
    ? 'Resultado'
    : scoreAllIdeas
      ? 'Fase 2 · Puntuar'
    : !ownDecision.phaseOneConfirmed
      ? 'Fase 1 · Favoritas'
      : !allPhaseOneConfirmed
        ? 'Esperando al equipo'
        : ownDecision.decisionMode === 'direct' && ownDecision.confirmed
          ? 'Esperando al equipo'
        : 'Fase 2 · Puntuar';
  const visibleTeamFavorites = allPhaseOneConfirmed ? teamFavorites : null;
  const vetoDetails = allConfirmed ? cut?.vetoes ?? [] : [];
  const ranking = useMemo(
    () => allConfirmed && cut && revealedScores && teamFavorites
      ? calculateDecisionRanking(
          roundIdeas,
          revealedScores,
          teamFavorites,
          cut.favoriteCounts,
          g,
          cut.vetoes
        )
      : [],
    [allConfirmed, cut, revealedScores, teamFavorites, roundIdeas, g]
  );
  const topThree = useMemo(() => getTopThreeByFamily(ranking), [ranking]);
  const query = search.trim().toLocaleLowerCase('es');
  const roundIds = new Set(cut?.ideaIds ?? []);
  const outsideIdeas = ideas.filter((idea) => !roundIds.has(idea.id));
  const selectedIdeas = ownDecision.favorites.flatMap(
    (ideaId) => ideas.filter((idea) => idea.id === ideaId)
  );
  const filteredIdeas = (showOnlyFavoritesList ? selectedIdeas : ideas).filter(
    (idea) =>
      !query ||
      idea.title.toLocaleLowerCase('es').includes(query) ||
      idea.code.includes(query) ||
      idea.sector.toLocaleLowerCase('es').includes(query)
  );
  useEffect(() => {
    if (
      ownDecision.phaseOneConfirmed &&
      !phaseOneWasConfirmed.current &&
      ownDecision.decisionMode === 'direct' &&
      selectedIdeas.length > 2
    ) {
      setIdeaExplorerIdeaId(null);
      setShowSelectedFavorites(true);
      setIsIdeaExplorerOpen(true);
    }
    phaseOneWasConfirmed.current = ownDecision.phaseOneConfirmed;
  }, [ownDecision.decisionMode, ownDecision.phaseOneConfirmed, selectedIdeas.length]);
  const openIdeaExplorer = (ideaId: string | null = null) => {
    setIdeaExplorerIdeaId(ideaId);
    setShowSelectedFavorites(false);
    setIsIdeaExplorerOpen(true);
  };
  const closeIdeaExplorer = () => {
    setIsIdeaExplorerOpen(false);
  };
  const updateDecision = (patch: Partial<MemberDecision>) => {
    onUpdateDecision({
      ...ownDecision,
      ...patch,
      started: ownDecision.started || Boolean(patch.started),
    });
  };
  const chooseDecisionMode = (mode: MemberDecision['decisionMode']) => {
    if (mode === 'direct') {
      updateDecision({ decisionMode: mode });
      return;
    }
    updateDecision({
      decisionMode: mode,
      favoriteLimit: 18,
      favorites: ideas.map((idea) => idea.id),
      vetoes: {},
      phaseOneConfirmed: true,
      confirmed: false,
      started: true,
    });
  };
  const switchToDirectDecision = () => {
    updateDecision({
      decisionMode: 'direct',
      favoriteLimit: 3,
      favorites: getFavoritesForLimit(ideas, ownDecision.favorites, 3),
      phaseOneConfirmed: false,
      confirmed: false,
      started: true,
    });
  };
  useEffect(() => {
    if (
      initializedDefaultFavorites.current ||
      ownDecision.decisionMode !== 'direct' ||
      ownDecision.phaseOneConfirmed ||
      !ideas.length
    ) return;
    const favorites = getFavoritesForLimit(ideas, [], ownDecision.favoriteLimit);
    if (favorites.length === 0) return;
    initializedDefaultFavorites.current = true;
    onUpdateDecision({
      ...ownDecision,
      favorites,
      started: true,
    });
    setShowOnlyFavoritesList(true);
  }, [
    ideas,
    onUpdateDecision,
    ownDecision,
    ownDecision.decisionMode,
    ownDecision.phaseOneConfirmed,
  ]);
  const toggleFavorite = (ideaId: string) => {
    if (ownDecision.phaseOneConfirmed) return;
    const active = ownDecision.favorites.includes(ideaId);
    if (!active && ownDecision.favorites.length >= ownDecision.favoriteLimit) return;
    const favorites = active
      ? ownDecision.favorites.filter((id) => id !== ideaId)
      : [...ownDecision.favorites, ideaId];
    updateDecision({
      favorites,
      started: true,
    });
    if (!active && favorites.length === ownDecision.favoriteLimit) {
      setShowOnlyFavoritesList(true);
    } else if (active && favorites.length === 0) {
      setShowOnlyFavoritesList(false);
    }
  };
  const moveFavorite = (ideaId: string, offset: -1 | 1) => {
    if (ownDecision.phaseOneConfirmed) return;
    const index = ownDecision.favorites.indexOf(ideaId);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= ownDecision.favorites.length) return;
    const favorites = [...ownDecision.favorites];
    [favorites[index], favorites[targetIndex]] = [favorites[targetIndex], favorites[index]];
    updateDecision({ favorites });
  };
  const toggleVeto = (ideaId: string) => {
    if (ownDecision.phaseOneConfirmed) return;
    const vetoes = { ...ownDecision.vetoes };
    const hasVeto = Object.prototype.hasOwnProperty.call(vetoes, ideaId);
    if (hasVeto) {
      delete vetoes[ideaId];
    } else {
      if (Object.keys(vetoes).length > 0) return;
      vetoes[ideaId] = '';
    }
    updateDecision({
      vetoes,
      favorites: !hasVeto
        ? ownDecision.favorites.filter((id) => id !== ideaId)
        : ownDecision.favorites,
      started: true,
    });
  };
  const updateScore = (ideaId: string, key: 'interes' | 'confianza', value: number) => {
    if (!scoringIdeas.some((idea) => idea.id === ideaId) || ownDecision.confirmed) return;
    updateDecision({
      scores: {
        ...ownDecision.scores,
        [ideaId]: {
          ...(ownDecision.scores[ideaId] ?? EMPTY_SCORE),
          [key]: value,
        },
      },
      started: true,
    });
  };
  const confirmFinalists = (ideaIds: string[]) => {
    if (ideaIds.length < 1 || ideaIds.length > 2) return;
    updateDecision({
      favorites: ideaIds,
      favoriteLimit: ideaIds.length === 1 ? 1 : 2,
      confirmed: true,
    });
  };
  const setVetoReason = (ideaId: string, reason: string) => {
    updateDecision({
      vetoes: { ...ownDecision.vetoes, [ideaId]: reason },
      started: true,
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24 xl:pb-8">
      <header className="rounded-3xl bg-gradient-to-br from-[#7C1D30] to-[#4D1221] p-5 text-white shadow-lg sm:p-7">
        <p className="text-xs font-semibold tracking-wider text-rose-100 uppercase">
          Matriz TFM UNIE · {statusLabel} · menos de 10 minutos
        </p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              {allConfirmed ? 'Decisión del equipo' : `Tu turno, ${TEAM_PROFILES.find((item) => item.id === currentMember)?.shortLabel}`}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-rose-50">
              {allConfirmed
                ? 'Los votos ya están revelados porque las tres personas confirmaron.'
                : scoreAllIdeas
                  ? 'Estás puntuando las 18 ideas directamente. Puedes abrir el portal de explicación en cualquier momento.'
                : !ownDecision.phaseOneConfirmed
                  ? `Elige ${ownDecision.favoriteLimit} favoritas en privado. Nadie verá tus elecciones antes de cerrar esta fase.`
                  : !allPhaseOneConfirmed
                    ? 'Tu selección está guardada. Las demás personas aún están eligiendo; sus votos siguen ocultos.'
                    : ownDecision.decisionMode === 'direct' && ownDecision.confirmed
                      ? 'Tu decisión directa está guardada. Puedes cambiar a puntuación mientras el equipo termina.'
                    : 'Puntúa cada propuesta del corte. Tus notas se mantienen privadas hasta que confirmen los tres.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => openIdeaExplorer()}
              aria-label="Explorar y entender las ideas del catálogo"
              title="Explorar las ideas con ejemplos"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 sm:px-3"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Explorar ideas</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenChat(null)}
              aria-label="Abrir chat general de ideas"
              title="Chat general de ideas"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 sm:px-3"
            >
              <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              <span className="sm:hidden">IA</span>
              <span className="hidden sm:inline">Chat general</span>
            </button>
            <button
              type="button"
              onClick={onOpenPresentation}
              aria-label="Crear y descargar presentación PDF"
              title="Crear y descargar presentación PDF"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 sm:px-3"
            >
              <Presentation className="h-4 w-4" aria-hidden="true" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={onExportOwnVotes}
              aria-label="Descargar mis votos en Excel"
              title="Descargar tus votos en una tabla CSV compatible con Excel"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 sm:px-3"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Excel</span>
            </button>
          </div>
        </div>
        <div className="mt-5">
          <StatusAvatars currentMember={currentMember} progress={progress} />
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-rose-100">
          <span>Progreso del equipo</span>
          <span>{statusesStarted}/3 en marcha · {MEMBER_ORDER.filter((id) => progress[id].confirmed).length}/3 confirmados</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full rounded-full bg-white transition-[width]"
            style={{ width: `${(MEMBER_ORDER.filter((id) => progress[id].confirmed).length / 3) * 100}%` }}
          />
        </div>
      </header>

      <section
        aria-label="Progreso de la decisión"
        className="grid grid-cols-3 gap-2"
      >
        {phases.map((phase, index) => {
          const isComplete = index < activePhase;
          const isCurrent = index === activePhase;
          return (
            <div
              key={phase.label}
              aria-current={isCurrent ? 'step' : undefined}
              className={`rounded-2xl border px-2 py-2.5 transition-colors sm:px-4 sm:py-3 ${
                isCurrent
                  ? 'border-[#7C1D30]/25 bg-gradient-to-br from-white to-[#FAF2F4] shadow-sm'
                  : isComplete
                    ? 'border-emerald-200 bg-emerald-50/80'
                    : 'border-slate-200 bg-white/80'
              }`}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold sm:h-7 sm:w-7 sm:text-xs ${
                    isCurrent
                      ? 'bg-[#7C1D30] text-white'
                      : isComplete
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isComplete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                </span>
                <span className="min-w-0">
                  <span className={`block truncate text-[10px] font-bold sm:text-sm ${
                    isCurrent ? 'text-[#7C1D30]' : isComplete ? 'text-emerald-900' : 'text-slate-700'
                  }`}>
                    {phase.label}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] text-slate-500 sm:text-xs">
                    {isComplete ? 'Completado' : isCurrent ? phase.time : 'A continuación'}
                  </span>
                </span>
              </div>
            </div>
          );
        })}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">Peso de preferencia del equipo</p>
          <p className="text-xs text-slate-500">
            g = {g}% · {gUpdatedBy ? `Último cambio por ${TEAM_PROFILES.find((item) => item.id === gUpdatedBy)?.shortLabel}` : 'valor inicial compartido'}
          </p>
        </div>
        <div className="flex flex-col gap-1 sm:w-72">
          <label className="flex min-w-0 items-center gap-3">
            <span className="text-xs text-slate-500">Preferencia</span>
            <input
              aria-label="Peso de preferencia del equipo g"
              type="range"
              min="0"
              max="100"
              step="1"
              value={g}
              onChange={(event) => onChangeG(Number(event.target.value))}
              className="min-w-0 flex-1 accent-[#7C1D30]"
            />
            <span className="w-10 text-right font-mono text-sm font-semibold text-[#7C1D30]">{g}%</span>
          </label>
          <div className="flex justify-between text-[11px] font-medium text-slate-500">
            <span>Objetivo {100 - g}%</span>
            <span>Preferencia {g}%</span>
          </div>
        </div>
      </section>

      {!allPhaseOneConfirmed && !allConfirmed && !scoreAllIdeas && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Fase 1 · Favoritas · ≈2 min</p>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
                Elige {ownDecision.favoriteLimit} ideas favoritas
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {ownDecision.favorites.length}/{ownDecision.favoriteLimit} seleccionadas. Opcional: un veto con motivo.
              </p>
            </div>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar idea"
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-base sm:max-w-xs sm:text-sm"
            />
          </div>

          <section className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-violet-950">¿Quieres explorar las propuestas?</p>
              <p className="mt-1 text-xs leading-5 text-violet-900">
                Puedes explorar todo el catálogo ahora; al confirmar tu selección, verás las ideas conservadas con explicación y ejemplo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openIdeaExplorer()}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-violet-300 bg-white px-3 text-xs font-bold text-violet-900 hover:bg-violet-100"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Explorar ahora
            </button>
          </section>

          <fieldset
            disabled={ownDecision.phaseOneConfirmed}
            className="rounded-2xl border border-slate-200 bg-white p-4 disabled:opacity-70"
          >
            <legend className="px-1 text-sm font-semibold text-slate-900">¿Cómo quieres decidir?</legend>
            <div role="radiogroup" aria-label="Método de decisión" className="mt-2 grid gap-2 sm:grid-cols-2">
              {([
                ['direct', 'Decidir directamente', 'Tu orden de favoritas será tu voto; no tienes que puntuar.'],
                ['score', 'Puntuar desde el inicio', 'Abre la puntuación de las 18 ideas; no tienes que marcar favoritas.'],
              ] as const).map(([mode, label, description]) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={ownDecision.decisionMode === mode}
                  onClick={() => chooseDecisionMode(mode)}
                  className={`min-h-20 rounded-xl border p-3 text-left ${
                    ownDecision.decisionMode === mode
                      ? 'border-[#7C1D30] bg-[#FAF2F4]'
                      : 'border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-sm font-bold text-slate-900">{label}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-600">{description}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset
            disabled={ownDecision.phaseOneConfirmed}
            className="rounded-2xl border border-slate-200 bg-white p-4 disabled:opacity-70"
          >
            <legend className="px-1 text-sm font-semibold text-slate-900">
              ¿Cuántas ideas quieres conservar?
            </legend>
            <div className="mt-2 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-600">Cantidad que vas a elegir</span>
              <span className="rounded-full bg-[#FAF2F4] px-2.5 py-1 font-bold text-[#7C1D30]">
                {ownDecision.favoriteLimit} de {ideas.length}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="18"
              step="1"
              value={ownDecision.favoriteLimit}
              aria-label="Cantidad de ideas que quieres conservar"
              onChange={(event) => {
                const favoriteLimit = Number(event.target.value) as FavoriteLimit;
                const favorites = getFavoritesForLimit(ideas, ownDecision.favorites, favoriteLimit);
                updateDecision({
                  favoriteLimit,
                  favorites,
                });
                setShowOnlyFavoritesList(true);
              }}
              className="mt-2 w-full accent-[#7C1D30]"
            />
            <div className="mt-1 flex justify-between font-mono text-xs text-slate-500">
              <span>1</span>
              <span>18 · conservar todas</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Al cambiar la cantidad se conservan las primeras ideas según el orden de la lista. Usa las estrellas para cambiar cuáles y las flechas para reordenarlas; puedes volver al catálogo completo cuando quieras.
            </p>
          </fieldset>

          {ownDecision.phaseOneConfirmed && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              Tus favoritas están confirmadas. Puedes reabrirlas mientras esperas para corregirlas.
              <button
                type="button"
                onClick={() => updateDecision({ phaseOneConfirmed: false, confirmed: false })}
                className="ml-2 inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reabrir
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">
              {showOnlyFavoritesList
                ? `Mostrando ${selectedIdeas.length} ideas conservadas`
                : `Catálogo completo · ${ideas.length} ideas`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={!showOnlyFavoritesList}
                onClick={() => setShowOnlyFavoritesList(false)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${
                  !showOnlyFavoritesList
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700'
                }`}
              >
                Ver catálogo
              </button>
              <button
                type="button"
                aria-pressed={showOnlyFavoritesList}
                disabled={selectedIdeas.length === 0}
                onClick={() => setShowOnlyFavoritesList(true)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold disabled:opacity-40 ${
                  showOnlyFavoritesList
                    ? 'bg-[#7C1D30] text-white'
                    : 'border border-slate-200 bg-white text-slate-700'
                }`}
              >
                Solo conservadas ({selectedIdeas.length}/{ownDecision.favoriteLimit})
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {filteredIdeas.map((idea) => {
              const isFavorite = ownDecision.favorites.includes(idea.id);
              const vetoReason = ownDecision.vetoes[idea.id];
              const hasVeto = typeof vetoReason === 'string';
              const family = getIdeaFamily(idea);
              return (
                <article key={idea.id} className={`rounded-2xl border bg-white p-4 ${isFavorite ? 'border-[#7C1D30]/40 ring-1 ring-[#7C1D30]/10' : 'border-slate-200'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-mono font-bold">#{idea.code}</span>
                        {isFavorite && (
                          <span className="rounded-full bg-[#FAF2F4] px-2 py-0.5 font-bold text-[#7C1D30]">
                            Prioridad {ownDecision.favorites.indexOf(idea.id) + 1}
                          </span>
                        )}
                        <span>Familia: {family}</span>
                        <RiskIndicator level={idea.dataRisk} compact />
                      </p>
                      <h3 className="mt-2 font-semibold leading-snug text-slate-950">{idea.title}</h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {isFavorite && (
                        <div className="flex flex-col">
                          <button
                            type="button"
                            disabled={ownDecision.phaseOneConfirmed || ownDecision.favorites.indexOf(idea.id) === 0}
                            aria-label={`Subir ${idea.title} en el orden de preferencia`}
                            onClick={() => moveFavorite(idea.id, -1)}
                            className="flex h-5 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={ownDecision.phaseOneConfirmed || ownDecision.favorites.indexOf(idea.id) === ownDecision.favorites.length - 1}
                            aria-label={`Bajar ${idea.title} en el orden de preferencia`}
                            onClick={() => moveFavorite(idea.id, 1)}
                            className="flex h-5 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={ownDecision.phaseOneConfirmed || (!isFavorite && ownDecision.favorites.length >= ownDecision.favoriteLimit) || hasVeto}
                        aria-pressed={isFavorite}
                        aria-label={isFavorite ? `Quitar ${idea.title} de favoritas` : `Marcar ${idea.title} favorita`}
                        onClick={() => toggleFavorite(idea.id)}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border disabled:opacity-40 ${isFavorite ? 'border-[#7C1D30] bg-[#7C1D30] text-white' : 'border-slate-300 bg-white text-slate-600'}`}
                      >
                        <Star className="h-5 w-5" fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">{getIdeaPitch(idea)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openIdeaExplorer(idea.id)}
                      className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Ver explicación y ejemplo
                    </button>
                    <button
                      type="button"
                      disabled={ownDecision.phaseOneConfirmed || (!hasVeto && Object.keys(ownDecision.vetoes).length > 0)}
                      aria-pressed={hasVeto}
                      onClick={() => toggleVeto(idea.id)}
                      className={`min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-40 ${hasVeto ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-slate-200 bg-white text-slate-600'}`}
                    >
                      <ShieldAlert className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                      {hasVeto ? 'Quitar veto' : 'Veto opcional'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChat(idea.id)}
                      className="min-h-9 rounded-lg px-2 text-xs font-semibold text-[#7C1D30]"
                    >
                      Preguntar sobre esta idea
                    </button>
                  </div>
                  {hasVeto && !ownDecision.phaseOneConfirmed && (
                    <label className="mt-3 block">
                      <span className="text-xs font-semibold text-rose-900">Motivo obligatorio del veto</span>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={vetoReason}
                        onChange={(event) => setVetoReason(idea.id, event.target.value)}
                        placeholder="Explica brevemente por qué debe excluirse."
                        className="mt-1.5 w-full resize-y rounded-xl border border-rose-200 px-3 py-2 text-sm"
                      />
                    </label>
                  )}
                  {hasVeto && ownDecision.phaseOneConfirmed && (
                    <p className="mt-2 text-xs text-rose-800">Veto confirmado; solo tú puedes retirarlo reabriendo esta fase.</p>
                  )}
                </article>
              );
            })}
            {filteredIdeas.length === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500 sm:col-span-2">
                {showOnlyFavoritesList
                  ? 'No hay ideas conservadas que coincidan con la búsqueda.'
                  : 'No hay ideas que coincidan con la búsqueda.'}
              </p>
            )}
          </div>

          <div className="sticky bottom-[4.5rem] z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur xl:bottom-3">
            <button
              type="button"
              disabled={
                ownDecision.phaseOneConfirmed ||
                ownDecision.favorites.length !== ownDecision.favoriteLimit ||
                Object.values(ownDecision.vetoes).some((reason) => !reason.trim())
              }
              onClick={() => updateDecision({
                phaseOneConfirmed: true,
                confirmed: ownDecision.decisionMode === 'direct',
              })}
              className="min-h-12 w-full rounded-xl bg-[#7C1D30] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {ownDecision.phaseOneConfirmed
                ? 'Favoritas confirmadas'
                : ownDecision.decisionMode === 'direct'
                  ? 'Confirmar mi decisión directa'
                  : `Confirmar mis ${ownDecision.favoriteLimit} favoritas`}
            </button>
          </div>
        </section>
      )}

      {scoreAllIdeas && !allPhaseOneConfirmed && !allConfirmed && (
        <section className="space-y-4 rounded-2xl border border-[#7C1D30]/20 bg-[#FAF2F4] p-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Puntuación individual · 18 ideas</p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-950">Puntúa el catálogo completo</h2>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              No hace falta marcar favoritas. Las explicaciones y ejemplos están disponibles idea por idea; tus notas permanecen privadas mientras el equipo decide.
            </p>
          </div>
          <ScoreIdeasPanel
            ideas={ideas}
            scores={ownDecision.scores}
            confirmed={ownDecision.confirmed}
            allowFinalists
            backLabel="Volver a Preparación"
            onBack={switchToDirectDecision}
            onChangeScore={updateScore}
            onConfirm={() => updateDecision({ confirmed: true })}
            onConfirmFinalists={confirmFinalists}
            onReopen={() => updateDecision({ confirmed: false })}
            onOpenIdeaExplorer={(ideaId) => openIdeaExplorer(ideaId)}
          />
        </section>
      )}

      {ownDecision.phaseOneConfirmed && !allPhaseOneConfirmed && !allConfirmed && !scoreAllIdeas && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Fase 1 · completada</p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-950">Esperando las elecciones del equipo</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Tu selección y cualquier veto quedan ocultos. Cuando los tres hayan cerrado esta fase, se calculará el corte.
          </p>
          {ownDecision.decisionMode === 'direct' && ownDecision.confirmed && (
            <button
              type="button"
              onClick={() => updateDecision({ decisionMode: 'score', confirmed: false })}
              className="mt-4 min-h-11 rounded-xl border border-[#7C1D30] bg-white px-4 text-sm font-semibold text-[#7C1D30]"
            >
              Puntuar después para comparar
            </button>
          )}
          {ownDecision.decisionMode === 'score' && !scoreAllIdeas && (
            <button
              type="button"
              onClick={() => updateDecision({ decisionMode: 'direct', confirmed: true })}
              className="mt-4 min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
            >
              Volver a mi decisión directa
            </button>
          )}
          <div className="mt-4">
            <StatusAvatars currentMember={currentMember} progress={progress} />
          </div>
          <button
            type="button"
            onClick={() => updateDecision({ phaseOneConfirmed: false, confirmed: false })}
            className="mt-4 min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700"
          >
            Reabrir mis favoritas
          </button>
        </section>
      )}

      {allPhaseOneConfirmed && !allConfirmed && (
        <>
          {!visibleTeamFavorites || !cut ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600" role="status">
              Calculando el corte de propuestas…
            </section>
          ) : (
            <>
              <section className="rounded-2xl border border-[#7C1D30]/20 bg-[#FAF2F4] p-4">
                <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Corte automático</p>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
                  Pasan {cut.initialCount} de {ideas.length}
                  {cut.rescueCount > 0 && ` · ${cut.rescueCount} rescatada${cut.rescueCount === 1 ? '' : 's'}`}
                </h2>
                <p className="mt-1 text-sm leading-5 text-slate-600">
                  Se priorizan las ideas compartidas por el equipo; el objetivo completa hasta 5 y desempata el máximo de 8. Si los tres eligen puntuar todas, pasan las 18.
                </p>
              </section>

              {roundIdeas.length > 0 && ownDecision.decisionMode === 'direct' ? (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-semibold text-emerald-950">Tu decisión directa está guardada.</p>
                  <p className="mt-1 text-sm leading-5 text-emerald-900">
                    Tu orden de favoritas cuenta como tu preferencia. Puedes puntuar estas ideas si quieres compararlas.
                  </p>
                  <button
                    type="button"
                    onClick={() => updateDecision({ decisionMode: 'score', confirmed: false })}
                    className="mt-3 min-h-11 rounded-xl border border-emerald-300 bg-white px-4 text-sm font-semibold text-emerald-900"
                  >
                    Puntuar ahora
                  </button>
                </section>
              ) : roundIdeas.length > 0 ? (
                <ScoreIdeasPanel
                  ideas={scoringIdeas}
                  scores={ownDecision.scores}
                  confirmed={ownDecision.confirmed}
                  allowFinalists={scoreAllIdeas}
                  backLabel={scoreAllIdeas ? 'Volver a Preparación' : 'Volver a Favoritas'}
                  onBack={
                    scoreAllIdeas
                      ? switchToDirectDecision
                      : () => updateDecision({
                          decisionMode: 'direct',
                          phaseOneConfirmed: false,
                          confirmed: false,
                        })
                  }
                  onChangeScore={updateScore}
                  onConfirm={() => updateDecision({ confirmed: true })}
                  onConfirmFinalists={confirmFinalists}
                  onReopen={() => updateDecision({ confirmed: false })}
                  onOpenIdeaExplorer={(ideaId) => openIdeaExplorer(ideaId)}
                />
              ) : ownDecision.confirmed ? (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <p className="font-semibold">Voto confirmado.</p>
                  <p className="mt-1">Las notas siguen ocultas hasta que confirmen los tres.</p>
                  <button
                    type="button"
                    onClick={() => updateDecision({ confirmed: false })}
                    className="mt-3 min-h-10 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-semibold"
                  >
                    Reabrir mis votos
                  </button>
                </section>
              ) : (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
                  No hay ideas puntuables por el corte actual. Revisa si todas han quedado vetadas o rescata una propuesta fuera de ronda.
                </section>
              )}

              {outsideIdeas.length > 0 && (
                <details className="rounded-2xl border border-slate-200 bg-white">
                  <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-900">
                    Fuera de ronda · {outsideIdeas.length} ideas (siguen en el catálogo)
                  </summary>
                  <div className="divide-y divide-slate-100 px-4">
                    {outsideIdeas.map((idea) => (
                      <div key={idea.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500">#{idea.code} · {getIdeaFamily(idea)}</p>
                          <p className="text-sm font-medium text-slate-900">{idea.title}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openIdeaExplorer(idea.id)}
                          className="min-h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700"
                        >
                          Ver ejemplo
                        </button>
                        {vetoedIds.has(idea.id) ? (
                          <span className="text-xs font-semibold text-rose-800">Vetada · solo quien vetó puede retirarlo</span>
                        ) : rescuedIdeas[idea.id] ? (
                          <span className="text-xs text-slate-500">Rescatada</span>
                        ) : (
                          <button
                            type="button"
                            disabled={ownDecision.confirmed}
                            onClick={() => onRescue(idea.id)}
                            className="min-h-10 rounded-xl border border-[#7C1D30]/30 px-3 text-xs font-semibold text-[#7C1D30] disabled:opacity-40"
                          >
                            Rescatar y puntuar
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </>
          )}
        </>
      )}

      {allConfirmed && (
        <>
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-2">
              <LockKeyhole className="mt-0.5 h-4 w-4 text-emerald-800" aria-hidden="true" />
              <p className="text-sm leading-5 text-emerald-950">
                Las tres personas han confirmado. Las aportaciones individuales se revelan ahora y no antes.
              </p>
            </div>
            {ownDecision.decisionMode === 'direct' && (
              <button
                type="button"
                onClick={() => updateDecision({ decisionMode: 'score', confirmed: false })}
                className="mt-3 min-h-10 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900"
              >
                Reabrir para puntuar y comparar
              </button>
            )}
          </section>
          {teamFavorites && revealedScores && cut && (
            <TeamVoteDashboard
              ideas={ideas}
              favorites={teamFavorites}
              scores={revealedScores}
              ranking={ranking}
              g={g}
              onRequestRecommendation={onRequestRecommendation}
            />
          )}
          <section className="space-y-3">
            <header>
              <p className="text-xs font-semibold tracking-wide text-[#7C1D30] uppercase">Resultado · Top 3</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-950">Una propuesta por familia de datos</h2>
            </header>
            {topThree.map((item, index) => {
              const variants = ranking.filter((candidate) =>
                candidate.family === item.family && candidate.idea.id !== item.idea.id
              );
              return (
                <article key={item.idea.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#7C1D30]">#{index + 1} · Familia {item.family}</p>
                      <h3 className="mt-1 font-display text-lg font-bold leading-snug text-slate-950">{item.idea.title}</h3>
                    </div>
                    <p className="shrink-0 font-mono text-2xl font-bold text-[#7C1D30]">{item.finalScore.toFixed(1)}</p>
                  </div>
                  <p className="mt-2 text-sm leading-5 text-slate-600">{getIdeaPitch(item.idea)}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-slate-100 px-3 py-1.5">
                      Objetivo: {!item.evidence || item.objective === null ? 'sin evaluar' : `${item.objective.toFixed(1)}/100`}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1.5">Preferencia equipo: {item.teamPreference.toFixed(1)}/100</span>
                    <RiskIndicator level={item.idea.dataRisk} compact />
                  </div>
                  {variants.length > 0 && (
                    <div className="mt-3 rounded-xl bg-slate-50 p-3">
                      <p className="text-xs font-semibold text-slate-700">Variantes de #{item.idea.code} (misma familia)</p>
                      {variants.map((variant) => (
                        <p key={variant.idea.id} className="mt-1 text-xs text-slate-600">
                          # {variant.idea.code} · {variant.idea.title} · {variant.finalScore.toFixed(1)}
                        </p>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
            {vetoDetails.length > 0 && (
              <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
                <h3 className="text-sm font-bold text-rose-950">Ideas excluidas por veto</h3>
                <div className="mt-2 space-y-2">
                  {vetoDetails.map((veto) => (
                    <p key={`${veto.memberId}-${veto.ideaId}`} className="text-xs leading-5 text-rose-900">
                      Vetada por {TEAM_PROFILES.find((item) => item.id === veto.memberId)?.shortLabel}: “{veto.reason}” · {ideas.find((idea) => idea.id === veto.ideaId)?.title}
                    </p>
                  ))}
                </div>
              </section>
            )}
          </section>
          <FormulaHelp />
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onCopyTutorSummary(ranking)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#7C1D30] px-4 text-sm font-bold text-white"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copiar resumen para el tutor
            </button>
            <button
              type="button"
              onClick={onOpenCatalog}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
            >
              Volver al catálogo
            </button>
          </div>
        </>
      )}
      <IdeaExplorerModal
        isOpen={isIdeaExplorerOpen}
        ideas={showSelectedFavorites ? selectedIdeas : ideas}
        initialIdeaId={ideaExplorerIdeaId}
        onClose={closeIdeaExplorer}
        onAskAI={(ideaId) => onOpenChat(ideaId)}
      />
    </div>
  );
}
