import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { CRITERIA_META, TEAM_PROFILES } from '../data/initialData';
import type {
  CriterionKey,
  IdeaItem,
  MemberId,
  MemberVote,
  VetoType,
  VotesState,
} from '../types';
import { IdeaDossierPanel } from './IdeaDossierPanel';
import { RiskIndicator } from './RiskIndicator';

interface VoterSheetProps {
  ideas: IdeaItem[];
  votes: VotesState;
  activeVoter: MemberId;
  memberConfirmed: Record<MemberId, boolean>;
  onChangeVoter: (memberId: MemberId) => void;
  onUpdateVoteScore: (ideaId: string, memberId: MemberId, key: CriterionKey, score: number) => void;
  onUpdateVoteVeto: (ideaId: string, memberId: MemberId, veto: VetoType) => void;
  onUpdateVoteComment: (ideaId: string, memberId: MemberId, comment: string) => void;
  onToggleConfirmMember: (memberId: MemberId) => void;
  onClearMemberVotes: (memberId: MemberId) => void;
  onExportJson: () => void;
  onOpenDetail: (ideaId: string) => void;
}

const VETO_OPTIONS: Array<{ value: VetoType; label: string; mobileLabel: string }> = [
  { value: 'ninguno', label: 'Sin veto', mobileLabel: 'Sin veto' },
  { value: 'riesgo_datos', label: 'Fallo de datos (−12)', mobileLabel: 'Datos (−12)' },
  { value: 'poco_atractivo', label: 'No nos encaja (−10)', mobileLabel: 'No encaja (−10)' },
];

function hasExtremeScore(vote?: MemberVote): boolean {
  if (!vote?.scores) return false;
  return CRITERIA_META.some((c) => {
    const val = vote.scores[c.key];
    return val === 1 || val === 5;
  });
}

function isIdeaCompleteForMember(vote?: MemberVote): boolean {
  if (!vote?.scores) return false;
  return CRITERIA_META.every((c) => {
    const val = vote.scores[c.key];
    return typeof val === 'number' && val >= 1 && val <= 5;
  });
}

export function VoterSheet({
  ideas,
  votes,
  activeVoter,
  memberConfirmed,
  onChangeVoter,
  onUpdateVoteScore,
  onUpdateVoteVeto,
  onUpdateVoteComment,
  onToggleConfirmMember,
  onClearMemberVotes,
  onExportJson,
  onOpenDetail,
}: VoterSheetProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pendientes' | 'veto' | 'extremos_sin_comentario'>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const profile = TEAM_PROFILES.find((p) => p.id === activeVoter) ?? TEAM_PROFILES[0];

  const stats = useMemo(() => {
    let completed = 0;
    let missingComment = 0;
    let vetos = 0;
    for (const idea of ideas) {
      const vote = votes[idea.id]?.[activeVoter];
      if (isIdeaCompleteForMember(vote)) completed += 1;
      if (vote?.veto && vote.veto !== 'ninguno') vetos += 1;
      if ((hasExtremeScore(vote) || (vote?.veto && vote.veto !== 'ninguno')) && !vote?.comment?.trim()) {
        missingComment += 1;
      }
    }
    return { completed, missingComment, vetos };
  }, [ideas, votes, activeVoter]);

  const filteredIdeas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ideas.filter((idea) => {
      const vote = votes[idea.id]?.[activeVoter];
      if (filter === 'pendientes' && isIdeaCompleteForMember(vote)) return false;
      if (filter === 'veto' && (!vote?.veto || vote.veto === 'ninguno')) return false;
      if (filter === 'extremos_sin_comentario') {
        const needsComment = hasExtremeScore(vote) || (vote?.veto && vote.veto !== 'ninguno');
        if (!needsComment || vote?.comment?.trim()) return false;
      }
      if (!q) return true;
      return (
        idea.title.toLowerCase().includes(q) ||
        idea.sector.toLowerCase().includes(q) ||
        idea.dataset.toLowerCase().includes(q) ||
        idea.code.toLowerCase().includes(q) ||
        (idea.overview?.toLowerCase().includes(q) ?? false) ||
        (idea.problemToSolve?.toLowerCase().includes(q) ?? false) ||
        (idea.curiosity?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [ideas, votes, activeVoter, filter, search]);

  const isConfirmed = memberConfirmed[activeVoter];

  return (
    <div className="space-y-6">
      {/* Header & voter switcher */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#7C1D30] uppercase">
              Votación individual · De 1 (muy bajo) a 5 (muy alto)
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold leading-tight text-slate-950 sm:text-3xl">
              Votación individual del equipo
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Seleccionar miembro votante"
            className="grid w-full grid-cols-3 rounded-md border border-slate-300 bg-white p-1 sm:inline-flex sm:w-auto"
          >
            {TEAM_PROFILES.map((member) => {
              const active = member.id === activeVoter;
              const confirmed = memberConfirmed[member.id];
              return (
                <button
                  key={member.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onChangeVoter(member.id);
                    setConfirmClear(false);
                  }}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:min-h-0 sm:gap-2 sm:px-3.5 sm:text-sm ${
                    active
                      ? 'bg-[#7C1D30] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <span className="sm:hidden">Miembro {member.id}</span>
                  <span className="hidden sm:inline">{member.shortLabel}</span>
                  {confirmed && (
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-emerald-700'}`}
                      aria-label="Confirmado"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active member profile strip */}
        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-slate-950">{profile.shortLabel}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-700">{profile.roleTitle}</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {stats.completed}/{ideas.length} puntuadas
              </span>
              {stats.vetos > 0 && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono text-xs font-medium text-rose-700 tabular-nums">
                    {stats.vetos} veto{stats.vetos === 1 ? '' : 's'}
                  </span>
                </>
              )}
              {stats.missingComment > 0 && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{stats.missingComment}</span> sin comentario obligatorio
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-600">
              {profile.background} <span className="text-slate-500">{profile.constraints}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleConfirmMember(activeVoter)}
              title="Marca tu votación como revisada y definitiva para quitar el aviso de estimación inicial"
              className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:flex-none ${
                isConfirmed
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'border-[#7C1D30] bg-[#FAF2F4] text-[#7C1D30] hover:bg-[#7C1D30] hover:text-white'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isConfirmed ? 'Voto confirmado' : 'Confirmar mi voto'}</span>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              title="Descarga un archivo con tus votos para enviárselo a tus compañeros"
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:min-h-0 sm:flex-none"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Exportar votos</span>
            </button>

            {confirmClear ? (
              <div className="inline-flex w-full items-center gap-1.5 sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    onClearMemberVotes(activeVoter);
                    setConfirmClear(false);
                  }}
                  className="min-h-[42px] flex-1 rounded-md bg-rose-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-800 sm:min-h-0 sm:flex-none"
                >
                  Sí, vaciar {activeVoter}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[42px] rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 sm:min-h-0 sm:px-2"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                title="Borra solo las notas de este miembro para volver a votar"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-800 sm:min-h-0 sm:w-auto"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Vaciar mis votos</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Criteria legend + filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar propuestas..."
            className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#7C1D30] focus:ring-1 focus:ring-[#7C1D30] focus:outline-none sm:py-2 sm:text-sm"
          />
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
          {[
            { id: 'all', label: `Todas (${ideas.length})` },
            { id: 'pendientes', label: `Pendientes (${ideas.length - stats.completed})` },
            { id: 'veto', label: `Con veto (${stats.vetos})` },
            { id: 'extremos_sin_comentario', label: `Falta motivo (${stats.missingComment})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id as typeof filter)}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
                filter === btn.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Visible 1-5 scale legend */}
      <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-2.5 text-[11px] text-slate-700 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-slate-900">Escala:</span>
          <span><strong className="font-mono">1</strong> Muy bajo</span>
          <span><strong className="font-mono">2</strong> Bajo</span>
          <span><strong className="font-mono">3</strong> Aceptable</span>
          <span><strong className="font-mono">4</strong> Bueno</span>
          <span><strong className="font-mono">5</strong> Muy alto</span>
        </div>
        <span className="text-slate-600">
          Si pones 1, 5 o un bloqueo, explica brevemente el motivo para el debate.
        </span>
      </div>

      {/* Voting rows */}
      <div className="space-y-4">
        {filteredIdeas.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
            No hay propuestas en este filtro.
          </div>
        ) : (
          filteredIdeas.map((idea) => {
            const vote: MemberVote = votes[idea.id]?.[activeVoter] ?? {
              scores: {},
              veto: 'ninguno',
              comment: '',
              isEstimated: false,
              confirmed: false,
              updatedAt: '',
            };
            const extreme = hasExtremeScore(vote);
            const hasVeto = vote.veto !== 'ninguno';
            const commentRequired = extreme || hasVeto;
            const commentMissing = commentRequired && !vote.comment.trim();
            const scoredCount = CRITERIA_META.filter((c) => {
              const v = vote.scores[c.key];
              return typeof v === 'number' && v >= 1 && v <= 5;
            }).length;
            const missingCount = CRITERIA_META.length - scoredCount;
            const isExpanded = Boolean(expandedIds[idea.id]);

            return (
              <article
                key={idea.id}
                className={`rounded-lg border bg-white p-4 transition-colors sm:p-5 ${
                  hasVeto
                    ? 'border-rose-300'
                    : commentMissing
                    ? 'border-amber-300'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        #{idea.code}
                      </span>
                      <span>·</span>
                      <span>{idea.sector}</span>
                      <span>·</span>
                      <RiskIndicator level={idea.dataRisk} compact />
                      <span>·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          missingCount === 0 ? 'font-medium text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {missingCount === 0
                          ? `${scoredCount}/${CRITERIA_META.length} puntuado`
                          : `Falta${missingCount === 1 ? '' : 'n'} ${missingCount} criterio${missingCount === 1 ? '' : 's'}`}
                      </span>
                      {vote.isEstimated && !isConfirmed && (
                        <>
                          <span>·</span>
                          <span className="text-amber-800">Estimación inicial</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(idea.id)}
                      className="mt-1 text-left font-display text-lg font-semibold text-slate-950 transition-colors hover:text-[#7C1D30]"
                    >
                      {idea.title}
                    </button>
                    <p className="mt-0.5 text-xs text-slate-600">{idea.dataset}</p>
                    {idea.overview && (
                      <p className="mt-1.5 line-clamp-2 max-w-2xl text-xs leading-relaxed text-slate-600">
                        {idea.overview}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-[11px]">
                      <button
                        type="button"
                        onClick={() => toggleExpanded(idea.id)}
                        aria-expanded={isExpanded}
                        className="inline-flex min-h-[38px] items-center gap-1 font-medium text-[#7C1D30] underline-offset-2 hover:underline sm:min-h-0"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ocultar ficha</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="sm:hidden">Ver ficha</span>
                            <span className="hidden sm:inline">Ver ficha (problema, máster, curiosidades y límites)</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(idea.id)}
                        className="inline-flex min-h-[38px] items-center font-medium text-slate-600 underline-offset-2 hover:text-slate-950 hover:underline sm:min-h-0"
                      >
                        Ver votos del grupo
                      </button>
                    </div>
                  </div>

                  {/* Veto control */}
                  <div className="w-full shrink-0 lg:w-auto">
                    <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>¿Bloquear esta idea?</span>
                      </span>
                      <span className="font-normal text-slate-400">Resta puntos y avisa al grupo</span>
                    </span>
                    <div className="grid w-full grid-cols-3 rounded-md border border-slate-200 bg-slate-50 p-0.5 sm:inline-flex sm:w-auto">
                      {VETO_OPTIONS.map((opt) => {
                        const selected = vote.veto === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onUpdateVoteVeto(idea.id, activeVoter, opt.value)}
                            className={`min-h-[42px] rounded px-1.5 py-1.5 text-center text-[11px] font-medium leading-tight transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 sm:whitespace-nowrap ${
                              selected
                                ? opt.value === 'ninguno'
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-rose-700 text-white'
                                : 'text-slate-600 hover:text-slate-950'
                            }`}
                          >
                            <span className="sm:hidden">{opt.mobileLabel}</span>
                            <span className="hidden sm:inline">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4">
                    <IdeaDossierPanel idea={idea} variant="embedded" />
                  </div>
                )}

                {/* 5 criteria 1-5 buttons */}
                <div className="mt-4 grid gap-4 md:grid-cols-5">
                  {CRITERIA_META.map((crit) => {
                    const current = vote.scores[crit.key];
                    return (
                      <div key={crit.key} className="flex flex-col justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            {crit.shortLabel}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                            {crit.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-1" role="group" aria-label={`${crit.label} para ${idea.title}`}>
                          {[1, 2, 3, 4, 5].map((val) => {
                            const selected = current === val;
                            const isEdge = val === 1 || val === 5;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => onUpdateVoteScore(idea.id, activeVoter, crit.key, val)}
                                className={`h-11 flex-1 rounded border font-mono text-sm font-medium tabular-nums transition-colors sm:h-9 sm:text-xs ${
                                  selected
                                    ? isEdge
                                      ? 'border-[#7C1D30] bg-[#7C1D30] text-white'
                                      : 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Mandatory comment field for 1, 5 or veto */}
                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`comment-${idea.id}-${activeVoter}`}
                      className="text-xs font-medium text-slate-700"
                    >
                      Comentario breve{commentRequired ? ' (obligatorio por puntuar 1/5 o veto)' : ' (opcional)'}
                    </label>
                    {commentMissing && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Justifica tu extremo o veto para el debate del grupo
                      </span>
                    )}
                  </div>
                  <textarea
                    id={`comment-${idea.id}-${activeVoter}`}
                    rows={2}
                    value={vote.comment}
                    onChange={(e) => onUpdateVoteComment(idea.id, activeVoter, e.target.value)}
                    placeholder={
                      commentRequired
                        ? 'Explica brevemente el motivo de tu puntuación extrema o bloqueo...'
                        : 'Notas para defender tu valoración en la reunión...'
                    }
                    className={`mt-1.5 w-full rounded-md border px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:py-2 sm:text-xs ${
                      commentMissing
                        ? 'border-amber-400 bg-amber-50/40 focus:border-amber-600'
                        : 'border-slate-200 bg-slate-50/60 focus:border-[#7C1D30] focus:bg-white'
                    }`}
                  />
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
