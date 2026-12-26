import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Upload,
  UsersRound,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CRITERIA_META, TEAM_PROFILES, WEIGHT_PRESETS } from '../data/initialData';
import type {
  CriterionKey,
  DiagnosisResponse,
  IdeaItem,
  MemberId,
  MemberContribution,
  MemberProfile,
  ScoredIdea,
  Weights,
} from '../types';
import { normalizeWeights } from '../utils/scoring';
import { RiskIndicator } from './RiskIndicator';

interface SummaryViewProps {
  ranked: ScoredIdea[];
  weights: Weights;
  useZScore: boolean;
  currentMember: MemberId;
  memberConfirmed: Record<MemberId, boolean>;
  diagnosis: DiagnosisResponse | null;
  isDiagnosing: boolean;
  diagnosisError: string | null;
  onChangeWeight: (key: CriterionKey, value: number) => void;
  onApplyPreset: (weights: Weights) => void;
  onToggleZScore: () => void;
  onSelectIdea: (ideaId: string) => void;
  onGoToVoter: (memberId: MemberId) => void;
  onRunDiagnosis: () => void;
  onApplySuggestedWeights: (weights: Weights) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onClearAllVotes: () => void;
}

const RADAR_COLORS = ['#7C1D30', '#1E293B', '#64748B'];

interface ConsensusCandidate {
  item: ScoredIdea;
  lowestScore: number;
  averageScore: number;
}

interface DisagreementCandidate {
  item: ScoredIdea;
  gap: number;
  scores: Array<{ profile: MemberProfile; score: number }>;
}

function isConfirmedRealContribution(
  contribution: MemberContribution | undefined
): contribution is MemberContribution {
  return Boolean(
    contribution?.hasCompleteVote &&
      contribution.confirmed &&
      !contribution.isEstimated &&
      contribution.rawWeightedScore !== null
  );
}

export function SummaryView({
  ranked,
  weights,
  useZScore,
  currentMember,
  memberConfirmed,
  diagnosis,
  isDiagnosing,
  diagnosisError,
  onChangeWeight,
  onApplyPreset,
  onToggleZScore,
  onSelectIdea,
  onGoToVoter,
  onRunDiagnosis,
  onApplySuggestedWeights,
  onExportJson,
  onImportJsonFile,
  onClearAllVotes,
}: SummaryViewProps) {
  const [tableFilter, setTableFilter] = useState<'all' | 'shortlist' | 'comparativa_14' | 'pdf_10_ideas' | 'veto'>('all');
  const [search, setSearch] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [appliedSuggestedWeights, setAppliedSuggestedWeights] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const normW = useMemo(() => normalizeWeights(weights), [weights]);
  const top3 = ranked.slice(0, 3);
  const sharedRanked = ranked;
  const anyUnconfirmed = !memberConfirmed.A || !memberConfirmed.B || !memberConfirmed.C;
  const totalVetos = ranked.reduce((sum, s) => sum + s.activeVetos.length, 0);
  const possibleVoteCount = ranked.length * TEAM_PROFILES.length;
  const confirmedVoteCount = ranked.reduce(
    (count, item) =>
      count + item.memberContributions.filter(isConfirmedRealContribution).length,
    0
  );
  const confirmedVotePercentage = possibleVoteCount
    ? Math.round((confirmedVoteCount / possibleVoteCount) * 100)
    : 0;
  const confirmedMemberCount = TEAM_PROFILES.filter(
    (profile) => memberConfirmed[profile.id]
  ).length;

  const individualRecommendations = useMemo(
    () =>
      TEAM_PROFILES.map((profile) => {
        const recommendation = sharedRanked
          .filter((item) => {
            const contribution = item.memberContributions.find(
              (entry) => entry.memberId === profile.id
            );
            return isConfirmedRealContribution(contribution);
          })
          .sort((a, b) => {
            const scoreA =
              a.memberContributions.find((entry) => entry.memberId === profile.id)
                ?.rawWeightedScore ?? -1;
            const scoreB =
              b.memberContributions.find((entry) => entry.memberId === profile.id)
                ?.rawWeightedScore ?? -1;
            return scoreB - scoreA || a.rank - b.rank;
          })[0];
        return { profile, recommendation };
      }),
    [sharedRanked]
  );

  const topChoiceStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { recommendation } of individualRecommendations) {
      if (recommendation) {
        counts.set(
          recommendation.idea.id,
          (counts.get(recommendation.idea.id) ?? 0) + 1
        );
      }
    }
    return ranked
      .map((item) => ({ item, count: counts.get(item.idea.id) ?? 0 }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count || a.item.rank - b.item.rank);
  }, [individualRecommendations, ranked]);

  const disagreementStats = useMemo(
    () =>
      ranked
        .map((item): DisagreementCandidate | null => {
          const memberScores = TEAM_PROFILES.map((profile) => {
            const contribution = item.memberContributions.find(
              (entry) => entry.memberId === profile.id
            );
            return {
              profile,
              score: isConfirmedRealContribution(contribution)
                ? contribution.rawWeightedScore
                : null,
            };
          });
          const scores: DisagreementCandidate['scores'] = [];
          for (const memberScore of memberScores) {
            if (memberScore.score === null) return null;
            scores.push({ profile: memberScore.profile, score: memberScore.score });
          }
          const values = scores.map((entry) => entry.score);
          return {
            item,
            scores,
            gap: Math.max(...values) - Math.min(...values),
          };
        })
        .filter((entry): entry is DisagreementCandidate => entry !== null)
        .sort((a, b) => b.gap - a.gap || a.item.rank - b.item.rank),
    [ranked]
  );

  const consensusRecommendation = useMemo(
    () =>
      sharedRanked
        .map((item) => {
          const contributions = TEAM_PROFILES.map((profile) =>
            item.memberContributions.find((entry) => entry.memberId === profile.id)
          );
          if (contributions.some((entry) => !isConfirmedRealContribution(entry))) {
            return null;
          }
          const scores = contributions.map(
            (entry) => entry?.rawWeightedScore ?? 0
          );
          return {
            item,
            lowestScore: Math.min(...scores),
            averageScore: scores.reduce((sum, score) => sum + score, 0) / scores.length,
          };
        })
        .filter((entry): entry is ConsensusCandidate => entry !== null)
        .sort(
          (a, b) =>
            b.lowestScore - a.lowestScore ||
            b.averageScore - a.averageScore ||
            a.item.rank - b.item.rank
        )[0] ?? null,
    [sharedRanked]
  );

  const memberProgress = useMemo(
    () =>
      TEAM_PROFILES.map((profile) => {
        const completeVotes = ranked.filter((item) =>
          isConfirmedRealContribution(
            item.memberContributions.find((entry) => entry.memberId === profile.id)
          )
        ).length;
        return {
          profile,
          completeVotes,
          percentage: ranked.length
            ? Math.round((completeVotes / ranked.length) * 100)
            : 0,
        };
      }),
    [ranked]
  );

  const memberComparisonData = useMemo(
    () =>
      ranked
        .filter((item) =>
          item.memberContributions.some(isConfirmedRealContribution)
        )
        .slice(0, 8)
        .map((item) => {
          const scoreFor = (memberId: MemberId) => {
            const contribution = item.memberContributions.find(
              (entry) => entry.memberId === memberId
            );
            return isConfirmedRealContribution(contribution)
              ? contribution.rawWeightedScore
              : null;
          };
          return {
            proposal: `#${item.idea.code}`,
            title: item.idea.title,
            A: scoreFor('A'),
            B: scoreFor('B'),
            C: scoreFor('C'),
          };
        }),
    [ranked]
  );

  const barChartData = useMemo(() => {
    return ranked.slice(0, 8).map((s) => ({
      name: `#${s.idea.code} ${s.idea.title.length > 26 ? `${s.idea.title.slice(0, 26)}…` : s.idea.title}`,
      fullTitle: s.idea.title,
      finalScore: Number(s.finalScore.toFixed(1)),
      baseScore: Number(s.baseScore.toFixed(1)),
    }));
  }, [ranked]);

  const radarChartData = useMemo(() => {
    return CRITERIA_META.map((crit) => {
      const row: Record<string, string | number> = {
        criterion: crit.shortLabel,
      };
      top3.forEach((s, idx) => {
        const entry = s.criteriaBreakdown.find((b) => b.key === crit.key);
        row[`top${idx}`] = entry ? Number(entry.meanScore.toFixed(2)) : 0;
      });
      return row;
    });
  }, [top3]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ranked.filter((s) => {
      const idea: IdeaItem = s.idea;
      if (tableFilter === 'shortlist' && !idea.recommendedShortlist) return false;
      if (tableFilter === 'comparativa_14' && idea.origin !== 'comparativa_14') return false;
      if (tableFilter === 'pdf_10_ideas' && idea.origin !== 'pdf_10_ideas') return false;
      if (tableFilter === 'veto' && s.activeVetos.length === 0) return false;
      if (!q) return true;
      return (
        idea.title.toLowerCase().includes(q) ||
        idea.sector.toLowerCase().includes(q) ||
        idea.dataset.toLowerCase().includes(q) ||
        idea.code.toLowerCase().includes(q)
      );
    });
  }, [ranked, tableFilter, search]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page header & collaboration toolbar */}
      <section className="page-hero flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#7C1D30] uppercase">
            Máster Analítica de Negocio · UNIE Universidad
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold leading-tight text-slate-950 sm:text-3xl lg:text-4xl">
            Dashboard de votaciones del equipo
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Estado en vivo de las votaciones, preferencias individuales y recomendación común para elegir tema antes del{' '}
            <span className="font-mono font-medium text-slate-900 tabular-nums">13 ene 2027</span>.
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
            Datos compartidos en tiempo real
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={onExportJson}
            title="Descarga una copia de seguridad de los votos compartidos"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 sm:min-h-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exportar votos</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importa una copia de seguridad; solo se aplicarán los votos de tu propio perfil"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 sm:min-h-0"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Importar votos</span>
          </button>
          {confirmClearAll ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearAllVotes();
                  setConfirmClearAll(false);
                }}
                className="min-h-[42px] rounded-md bg-rose-700 px-3 py-2 text-xs font-medium text-white hover:bg-rose-800 sm:min-h-0"
              >
                Confirmar borrado
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="min-h-[42px] rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50 sm:min-h-0"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              title="Borra tus puntuaciones; las de tus compañeros no se modifican"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-800 sm:min-h-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Limpiar mis votos</span>
            </button>
          )}
        </div>
      </section>

      <section aria-label="Indicadores del dashboard" className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: 'Propuestas en análisis',
              value: String(ranked.length),
              detail: 'Catálogo compartido del equipo',
              Icon: ClipboardList,
              accent: 'text-[#7C1D30] bg-[#FAF2F4]',
            },
            {
              label: 'Votos válidos',
              value: `${confirmedVoteCount} / ${possibleVoteCount}`,
              detail: `${confirmedVotePercentage}% completos, reales y confirmados`,
              Icon: CheckCircle2,
              accent: 'text-emerald-700 bg-emerald-50',
            },
            {
              label: 'Miembros confirmados',
              value: `${confirmedMemberCount} / ${TEAM_PROFILES.length}`,
              detail: 'Personas que han confirmado su votación',
              Icon: UsersRound,
              accent: 'text-sky-700 bg-sky-50',
            },
            {
              label: 'Vetos activos',
              value: String(totalVetos),
              detail: 'Bloqueos que afectan a las propuestas',
              Icon: ShieldAlert,
              accent: 'text-amber-700 bg-amber-50',
            },
          ].map(({ label, value, detail, Icon, accent }) => (
            <article
              key={label}
              className="surface-panel rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-950 tabular-nums">
                    {value}
                  </p>
                  <p className="mt-1 text-[11px] leading-4 text-slate-500">{detail}</p>
                </div>
                <span className={`rounded-md p-2 ${accent}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </article>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {memberProgress.map(({ profile, completeVotes, percentage }) => (
            <article
              key={profile.id}
              className="surface-panel rounded-lg border border-slate-200 bg-white px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-slate-800">{profile.shortLabel}</p>
                <p className="font-mono text-[11px] text-slate-600 tabular-nums">
                  {completeVotes}/{ranked.length} propuestas
                </p>
              </div>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={`Votos válidos de ${profile.shortLabel}`}
                aria-valuemin={0}
                aria-valuemax={ranked.length}
                aria-valuenow={completeVotes}
              >
                <div
                  className="h-full rounded-full bg-[#7C1D30] transition-[width]"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Compact 3-step onboarding strip */}
      <div className="surface-panel flex flex-col gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <span className="shrink-0 font-semibold text-slate-950">Cómo usar esto en 3 pasos:</span>
        <ol className="flex flex-wrap items-center gap-x-5 gap-y-1 text-slate-600">
          <li>
            <span className="mr-1 font-mono font-semibold text-[#7C1D30]">1.</span>
            Vota y confirma tu perfil en <span className="font-medium text-slate-900">Votación</span>
          </li>
          <li>
            <span className="mr-1 font-mono font-semibold text-[#7C1D30]">2.</span>
            Tus votos se sincronizan automáticamente con el equipo
          </li>
          <li>
            <span className="mr-1 font-mono font-semibold text-[#7C1D30]">3.</span>
            Revisa el Top 3 y pulsa <span className="font-medium text-slate-900">Resumen 13 ene</span>
          </li>
        </ol>
      </div>

      {/* Honest validation banner */}
      {anyUnconfirmed && (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <span className="font-semibold">Falta confirmar votos reales:</span>{' '}
              los votos estimados no cuentan como preferencias reales. Cada persona debe entrar con su cuenta, ajustar sus notas y confirmar.
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {TEAM_PROFILES.map((profile) => (
                <span
                  key={profile.id}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium ${
                    memberConfirmed[profile.id]
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-amber-300 bg-white text-amber-950'
                  }`}
                >
                  {memberConfirmed[profile.id] && (
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  )}
                  {profile.shortLabel}: {memberConfirmed[profile.id] ? 'Confirmado' : 'Pendiente'}
                </span>
              ))}
              <button
                type="button"
                onClick={() => onGoToVoter(currentMember)}
                className="min-h-[36px] rounded bg-[#7C1D30] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#5F1423]"
              >
                Ir a mis votos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top 3 KPI editorial strip */}
      <section aria-label="Resumen Top 3" className="grid gap-4 md:grid-cols-3">
        {top3.map((item, idx) => (
          <button
            key={item.idea.id}
            type="button"
            onClick={() => onSelectIdea(item.idea.id)}
            className={`group flex flex-col justify-between rounded-2xl border bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${
              idx === 0
                ? 'border-[#7C1D30]/40 hover:border-[#7C1D30]'
                : 'border-slate-200 hover:border-slate-400'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    idx === 0 ? 'text-[#7C1D30]' : 'text-slate-500'
                  }`}
                >
                  #{item.rank} · Ref. {item.idea.code}
                </span>
                <RiskIndicator level={item.idea.dataRisk} compact />
              </div>
              <h2 className="mt-2 font-display text-lg font-semibold leading-snug text-slate-950 group-hover:text-[#7C1D30]">
                {item.idea.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500">{item.idea.sector}</p>
              {item.idea.overview && (
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {item.idea.overview}
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3">
              <div>
                <span className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                  {item.finalScore.toFixed(1)}
                </span>
                <span className="ml-1 font-mono text-xs text-slate-500">/100</span>
              </div>
              <div className="text-right font-mono text-[11px] text-slate-500 tabular-nums">
                <div>
                  <span>Media {item.baseScore.toFixed(1)}</span>
                  <span className="mx-1.5">·</span>
                  <span>Acuerdo {item.consensusIndex.toFixed(0)}%</span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5 font-sans text-[11px]">
                  <span className={item.vetoPenalty > 0 ? 'font-medium text-rose-700' : 'text-slate-400'}>
                    {item.vetoPenalty > 0 ? `Con veto (−${item.vetoPenalty} pts)` : 'Sin vetos'}
                  </span>
                  <span className="font-medium text-[#7C1D30] group-hover:underline">Ver por qué →</span>
                </div>
              </div>
            </div>
          </button>
        ))}
      </section>

      <section
        aria-label="Recomendaciones individuales y de consenso"
        className="surface-panel rounded-lg border border-slate-200 bg-white p-4 sm:p-6"
      >
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 sm:text-xl">
            Primera propuesta de cada persona y consenso
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Solo cuentan votos completos, confirmados y no estimados. El consenso prioriza
            el tema con la mejor puntuación mínima entre los tres; los empates se resuelven
            por la media y después por el ranking general. Votos, propuestas y ponderaciones
            se comparten y se actualizan en tiempo real.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {individualRecommendations.map(({ profile, recommendation }) => {
            const score = recommendation?.memberContributions.find(
              (entry) => entry.memberId === profile.id
            )?.rawWeightedScore;
            return (
              <article
                key={profile.id}
                className="rounded-md border border-slate-200 bg-slate-50 p-3.5"
              >
                <p className="text-xs font-semibold text-slate-600">{profile.shortLabel}</p>
                {recommendation ? (
                  <>
                    <h3 className="mt-1.5 text-sm font-semibold leading-snug text-slate-950">
                      {recommendation.idea.title}
                    </h3>
                    <p className="mt-2 font-mono text-xs text-[#7C1D30] tabular-nums">
                      Preferencia: {score?.toFixed(1)} / 100
                    </p>
                  </>
                ) : (
                  <p className="mt-1.5 text-xs leading-5 text-slate-600">
                    {memberConfirmed[profile.id]
                      ? 'Faltan votos completos reales para calcular su recomendación.'
                      : 'Pendiente de completar y confirmar sus votos reales.'}
                  </p>
                )}
              </article>
            );
          })}
          <article className="rounded-md border border-[#7C1D30]/30 bg-[#FAF2F4] p-3.5 sm:col-span-2 lg:col-span-1">
            <p className="text-xs font-semibold text-[#7C1D30]">Propuesta de consenso</p>
            {consensusRecommendation ? (
              <>
                <h3 className="mt-1.5 text-sm font-semibold leading-snug text-slate-950">
                  {consensusRecommendation.item.idea.title}
                </h3>
                <p className="mt-2 font-mono text-xs text-slate-700 tabular-nums">
                  Mínimo individual: {consensusRecommendation.lowestScore.toFixed(1)} / 100
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-xs leading-5 text-slate-700">
                Se calculará cuando haya al menos un tema con votos completos, reales y
                confirmados de los tres.
              </p>
            )}
          </article>
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 lg:grid-cols-2">
          <article className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-950">
              Propuestas más elegidas en primer lugar
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-600">
              Cada miembro aporta como máximo una primera opción. El porcentaje siempre se
              calcula sobre los 3, aunque alguien aún no haya confirmado.
            </p>
            {topChoiceStats.length > 0 ? (
              <ol className="mt-4 space-y-3">
                {topChoiceStats.slice(0, 5).map(({ item, count }) => {
                  const percentage = Math.round(
                    (count / TEAM_PROFILES.length) * 100
                  );
                  return (
                    <li key={item.idea.id}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 text-xs font-medium leading-5 text-slate-900">
                          <span className="mr-1.5 font-mono text-slate-500">
                            #{item.idea.code}
                          </span>
                          {item.idea.title}
                        </p>
                        <span className="shrink-0 font-mono text-xs font-semibold text-[#7C1D30] tabular-nums">
                          {count}/3 · {percentage}%
                        </span>
                      </div>
                      <div
                        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white"
                        role="progressbar"
                        aria-label={`Primera opción para ${count} de 3 miembros`}
                        aria-valuemin={0}
                        aria-valuemax={3}
                        aria-valuenow={count}
                      >
                        <div
                          className="h-full rounded-full bg-[#7C1D30]"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-4 rounded bg-white px-3 py-4 text-xs leading-5 text-slate-600">
                Aún no hay primeras opciones confirmadas. Se calcularán cuando cada miembro
                complete y confirme sus votos.
              </p>
            )}
          </article>

          <article className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-semibold text-slate-950">
              Diferencias de opinión entre los tres
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-600">
              Brecha entre la mayor y la menor puntuación ponderada, sobre 100. Solo se
              comparan propuestas con voto real, completo y confirmado de todos.
            </p>
            {disagreementStats.length > 0 ? (
              <ol className="mt-4 space-y-3">
                {disagreementStats.slice(0, 4).map(({ item, gap, scores }) => (
                  <li key={item.idea.id} className="rounded bg-white px-3 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-xs font-medium leading-5 text-slate-900">
                        <span className="mr-1.5 font-mono text-slate-500">
                          #{item.idea.code}
                        </span>
                        {item.idea.title}
                      </p>
                      <span className="shrink-0 font-mono text-xs font-semibold text-amber-800 tabular-nums">
                        Δ {gap.toFixed(1)} pts
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600">
                      {scores.map(({ profile, score }) => (
                        <span key={profile.id}>
                          {profile.shortLabel.split(' ')[0]}{' '}
                          <span className="font-mono font-semibold tabular-nums">
                            {score.toFixed(1)}
                          </span>
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-amber-600"
                        style={{ width: `${gap}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 rounded bg-white px-3 py-4 text-xs leading-5 text-slate-600">
                La brecha se mostrará cuando exista al menos una propuesta con votos válidos
                de Aimane, Stalin y José.
              </p>
            )}
          </article>
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="font-display text-base font-semibold text-slate-950">
            Votos de los tres por propuesta
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Puntuación ponderada sobre 100. Pulsa una propuesta para ver sus notas por
            criterio, comentarios y vetos.
          </p>
          <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
            <table className="min-w-[820px] w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Propuesta</th>
                  {TEAM_PROFILES.map((profile) => (
                    <th key={profile.id} scope="col" className="px-3 py-2.5 font-semibold">
                      {profile.shortLabel}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Brecha entre los 3
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ranked.map((item) => {
                  const disagreement = disagreementStats.find(
                    (entry) => entry.item.idea.id === item.idea.id
                  );
                  return (
                    <tr key={item.idea.id} className="align-top">
                      <th scope="row" className="max-w-[360px] px-3 py-2.5 font-medium">
                        <button
                          type="button"
                          onClick={() => onSelectIdea(item.idea.id)}
                          className="text-left text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-[#7C1D30]"
                        >
                          <span className="mr-1.5 font-mono text-slate-500">#{item.idea.code}</span>
                          {item.idea.title}
                        </button>
                      </th>
                      {TEAM_PROFILES.map((profile) => {
                        const contribution = item.memberContributions.find(
                          (entry) => entry.memberId === profile.id
                        );
                        const score = contribution?.hasCompleteVote
                          ? contribution.rawWeightedScore
                          : null;
                        const status = !contribution?.hasCompleteVote
                          ? 'Incompleto'
                          : contribution.isEstimated
                            ? 'Estimado'
                            : contribution.confirmed
                              ? 'Confirmado'
                              : 'Sin confirmar';
                        return (
                          <td key={profile.id} className="whitespace-nowrap px-3 py-2.5">
                            <span className="font-mono font-semibold tabular-nums text-slate-900">
                              {score === null ? '—' : `${score.toFixed(1)} / 100`}
                            </span>
                            <span className="mt-0.5 block text-[10px] text-slate-500">
                              {status}
                            </span>
                          </td>
                        );
                      })}
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-semibold text-amber-800 tabular-nums">
                        {disagreement ? `${disagreement.gap.toFixed(1)} pts` : 'Pendiente'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section
        aria-label="Comparación de preferencias individuales"
        className="surface-panel rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="mb-3">
          <h2 className="font-display text-lg font-semibold text-slate-950 sm:text-xl">
            Comparativa de preferencias por miembro
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Puntuación ponderada de 0 a 100 en las propuestas mejor clasificadas. Se omiten
            votos incompletos, estimados o sin confirmar.
          </p>
        </div>
        {memberComparisonData.length > 0 ? (
          <div className="h-[330px] w-full sm:h-[390px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={memberComparisonData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                barGap={2}
                barCategoryGap="24%"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <YAxis
                  type="category"
                  dataKey="proposal"
                  width={72}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    typeof value === 'number' ? `${value.toFixed(1)} / 100` : 'Sin voto válido',
                    name,
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="A" name="Aimane" fill="#7C1D30" radius={[0, 3, 3, 0]} barSize={9} />
                <Bar dataKey="B" name="Stalin" fill="#0F766E" radius={[0, 3, 3, 0]} barSize={9} />
                <Bar dataKey="C" name="José Antonio" fill="#64748B" radius={[0, 3, 3, 0]} barSize={9} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex min-h-[180px] items-center justify-center rounded-md bg-slate-50 px-5 text-center">
            <p className="max-w-md text-sm leading-6 text-slate-600">
              La comparativa aparecerá cuando haya votos completos, reales y confirmados.
              Mientras tanto, podéis empezar desde la pestaña Votación.
            </p>
          </div>
        )}
      </section>

      {/* Weights & presets panel */}
      <section className="surface-panel rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-950 sm:text-xl">
              <SlidersHorizontal className="h-5 w-5 shrink-0 text-[#7C1D30]" aria-hidden="true" />
              <span>Qué importa más al grupo (pesos)</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Ajuste compartido del equipo: cualquier cambio actualiza el ranking y el consenso
              en los navegadores conectados.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {WEIGHT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyPreset(preset.weights);
                  setAppliedSuggestedWeights(false);
                }}
                title={preset.description}
                className="min-h-[42px] rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#7C1D30] hover:text-[#7C1D30] sm:min-h-0"
              >
                {preset.label}
              </button>
            ))}

            <label
              title="Ajusta las notas de cada miembro según lo alto o bajo que suele votar, para que quien siempre pone 5 no pese más que quien suele poner 3"
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 sm:ml-1 sm:min-h-0"
            >
              <input
                type="checkbox"
                checked={useZScore}
                onChange={onToggleZScore}
                className="h-4 w-4 shrink-0 rounded accent-[#7C1D30] sm:h-3.5 sm:w-3.5"
              />
              <span>Equilibrar votantes estrictos y generosos (ajuste z-score)</span>
            </label>
          </div>
        </div>
        {useZScore && (
          <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            Ajuste activado: las notas se reequilibran para que quien suele puntuar muy alto (casi todo 5) no pese más que quien puntúa más estricto (casi todo 3).
          </p>
        )}

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {CRITERIA_META.map((crit) => {
            const pct = normW[crit.key] * 100;
            return (
              <div key={crit.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <label htmlFor={`weight-${crit.key}`} className="font-medium text-slate-900">
                    {crit.shortLabel}
                  </label>
                  <span className="font-mono font-semibold text-[#7C1D30] tabular-nums">
                    {pct.toFixed(1)}%
                  </span>
                </div>
                <input
                  id={`weight-${crit.key}`}
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={weights[crit.key]}
                  onChange={(e) => {
                    onChangeWeight(crit.key, Number(e.target.value));
                    setAppliedSuggestedWeights(false);
                  }}
                  className="w-full cursor-pointer py-1"
                />
                <p className="text-[11px] leading-snug text-slate-500">{crit.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Charts grid */}
      <section className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        <div className="surface-panel rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-950">
                <BarChart3 className="h-4 w-4 shrink-0 text-[#7C1D30]" aria-hidden="true" />
                <span>Las 8 mejores: nota media vs. nota final</span>
              </h2>
              <p className="text-xs text-slate-500">
                Si la barra granate es más corta que la gris, se restaron puntos por desacuerdo o por algún veto.
              </p>
            </div>
          </div>

          {/* Mobile Top 8 comparison bars */}
          <div className="space-y-3 sm:hidden">
            {ranked.slice(0, 8).map((s) => (
              <button
                key={s.idea.id}
                type="button"
                onClick={() => onSelectIdea(s.idea.id)}
                className="block w-full rounded-md p-1.5 text-left transition-colors active:bg-slate-50"
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-900">
                    <span className="mr-1.5 font-mono text-slate-500 tabular-nums">#{s.idea.code}</span>
                    {s.idea.title}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums">
                    <span className="text-slate-400">{s.baseScore.toFixed(1)}</span>
                    <span className="mx-1 text-slate-300">→</span>
                    <span className="font-semibold text-[#7C1D30]">{s.finalScore.toFixed(1)}</span>
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-slate-300"
                    style={{ width: `${Math.max(0, Math.min(100, s.baseScore))}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[#7C1D30]"
                    style={{ width: `${Math.max(0, Math.min(100, s.finalScore))}%` }}
                  />
                </div>
              </button>
            ))}
            <div className="flex items-center gap-4 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" />
                Nota media
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#7C1D30]" aria-hidden="true" />
                Nota final
              </span>
            </div>
          </div>

          <div className="hidden h-[310px] w-full sm:block">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barChartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={180}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="baseScore" name="Nota media (sin restas)" fill="#CBD5E1" radius={[0, 3, 3, 0]} barSize={10} />
                <Bar dataKey="finalScore" name="Nota final" fill="#7C1D30" radius={[0, 3, 3, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-panel rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3">
            <h2 className="font-display text-lg font-semibold text-slate-950">
              Comparativa del Top 3 (de 1 a 5)
            </h2>
            <p className="text-xs text-slate-500">
              1 = muy bajo · 5 = muy alto. Cuanto más grande el área, mejor puntuación media.
            </p>
          </div>
          <div className="h-[270px] w-full sm:h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarChartData} outerRadius="64%">
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis dataKey="criterion" tick={{ fontSize: 9.5, fill: '#334155' }} />
                <PolarRadiusAxis angle={30} domain={[0, 5]} tick={{ fontSize: 9, fill: '#64748B' }} />
                {top3.map((s, idx) => (
                  <Radar
                    key={s.idea.id}
                    name={`#${s.idea.code} ${s.idea.title.slice(0, 18)}${s.idea.title.length > 18 ? '…' : ''}`}
                    dataKey={`top${idx}`}
                    stroke={RADAR_COLORS[idx]}
                    fill={RADAR_COLORS[idx]}
                    fillOpacity={idx === 0 ? 0.2 : 0.08}
                    strokeWidth={idx === 0 ? 2 : 1.5}
                  />
                ))}
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Main comparison table */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
            {[
              { id: 'all', label: `Todas (${ranked.length})` },
              { id: 'shortlist', label: 'Recomendadas' },
              { id: 'comparativa_14', label: 'Comparativa 14' },
              { id: 'pdf_10_ideas', label: 'PDF 10 ideas' },
              { id: 'veto', label: `Con veto (${totalVetos})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTableFilter(item.id as typeof tableFilter)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
                  tableFilter === item.id
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en tabla..."
              className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#7C1D30] focus:outline-none sm:py-1.5 sm:text-xs"
            />
          </div>
        </div>

        <div className="surface-panel overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800">Leyenda:</span> A = Ing. Industrial · B = Banca / Cafetería · C = E-commerce / Amazon · Pulsa una idea para ver el porqué de su nota.
          </div>

          {/* Mobile ranking cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredRows.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                No hay propuestas en este filtro.
              </div>
            ) : (
              filteredRows.map((s) => {
                const getMemberScore = (m: MemberId) =>
                  s.memberContributions.find((c) => c.memberId === m)?.effectiveWeightedScore ?? null;
                const sA = getMemberScore('A');
                const sB = getMemberScore('B');
                const sC = getMemberScore('C');

                return (
                  <button
                    key={s.idea.id}
                    type="button"
                    onClick={() => onSelectIdea(s.idea.id)}
                    className="block w-full px-4 py-3.5 text-left transition-colors active:bg-[#FAF2F4]/70"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="font-mono font-semibold text-slate-800 tabular-nums">
                            #{String(s.rank).padStart(2, '0')}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">Ref. {s.idea.code}</span>
                          <span>·</span>
                          <RiskIndicator level={s.idea.dataRisk} compact />
                        </div>
                        <p className="mt-1 font-medium leading-snug text-slate-950">{s.idea.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {s.idea.sector} · {s.idea.dataset}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-lg font-semibold leading-none text-[#7C1D30] tabular-nums">
                          {s.finalScore.toFixed(1)}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">/100</p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-600 tabular-nums">
                      <div className="flex items-center gap-2.5">
                        <span>A {sA !== null ? sA.toFixed(0) : '—'}</span>
                        <span>B {sB !== null ? sB.toFixed(0) : '—'}</span>
                        <span>C {sC !== null ? sC.toFixed(0) : '—'}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-slate-500">Media {s.baseScore.toFixed(1)}</span>
                        <span>Ac. {s.consensusIndex.toFixed(0)}%</span>
                        {s.vetoPenalty > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-rose-700">
                            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                            −{s.vetoPenalty}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="hidden clean-scroll overflow-x-auto md:block">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 pr-2 pl-4 w-14" title="Puesto en el ranking actual">Pos.</th>
                  <th className="px-3 py-3">Propuesta</th>
                  <th className="px-3 py-3 w-44" title="Facilidad para conseguir los datos y fuente principal">Datos</th>
                  <th className="px-2 py-3 text-right w-20" title="Nota ponderada del Miembro A (Ing. Industrial)">A</th>
                  <th className="px-2 py-3 text-right w-20" title="Nota ponderada del Miembro B (Banca / Cafetería)">B</th>
                  <th className="px-2 py-3 text-right w-20" title="Nota ponderada del Miembro C (E-commerce / Amazon)">C</th>
                  <th className="px-2 py-3 text-right w-20" title="Media ponderada del grupo antes de restar desacuerdos o vetos">Media</th>
                  <th className="px-2 py-3 text-right w-24" title="Nivel de coincidencia entre las notas de A, B y C">Acuerdo</th>
                  <th className="px-2 py-3 text-right w-20" title="Puntos restados por bloqueos o vetos activos">Resta</th>
                  <th className="py-3 pr-4 pl-2 text-right w-24" title="Nota final sobre 100 usada para ordenar el ranking">Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.map((s) => {
                  const getMemberScore = (m: MemberId) =>
                    s.memberContributions.find((c) => c.memberId === m)?.effectiveWeightedScore ?? null;
                  const sA = getMemberScore('A');
                  const sB = getMemberScore('B');
                  const sC = getMemberScore('C');

                  return (
                    <tr
                      key={s.idea.id}
                      onClick={() => onSelectIdea(s.idea.id)}
                      className="cursor-pointer transition-colors hover:bg-[#FAF2F4]/60"
                    >
                      <td className="py-3 pr-2 pl-4 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {String(s.rank).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-950">{s.idea.title}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          Ref. #{s.idea.code} · {s.idea.sector}
                          {s.idea.sharedDatasetGroup ? ' · Dataset compartido' : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <RiskIndicator level={s.idea.dataRisk} compact />
                        <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-slate-500" title={s.idea.dataset}>
                          {s.idea.dataset}
                        </p>
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sA !== null ? sA.toFixed(0) : '—'}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sB !== null ? sB.toFixed(0) : '—'}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {sC !== null ? sC.toFixed(0) : '—'}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {s.baseScore.toFixed(1)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {s.consensusIndex.toFixed(0)}%
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-xs tabular-nums">
                        {s.vetoPenalty > 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            −{s.vetoPenalty}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 pl-2 text-right font-mono text-sm font-semibold text-[#7C1D30] tabular-nums">
                        {s.finalScore.toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
            Pulsa cualquier fila para ver la ficha completa (en qué consiste, problema, máster, curiosidades y límites), el cálculo paso a paso, los comentarios del equipo y el Plan B de datos.
          </div>
        </div>
      </section>

      {/* Gemini Disagreement & Scope Adaptation layer */}
      <section className="surface-panel rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#7C1D30] uppercase">
              Asistente de decisión · Apoyo para el debate
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-slate-950 sm:text-2xl">
              Diagnóstico de desacuerdos y tribunal UNIE
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
              Revisa vuestro Top 3 y las ideas bloqueadas para detectar diferencias entre perfiles, proponer alternativas de datos y preparar preguntas difíciles de la defensa. Nunca cambia vuestras notas sin vuestro permiso.
            </p>
          </div>
          <button
            type="button"
            disabled={isDiagnosing}
            onClick={() => {
              setAppliedSuggestedWeights(false);
              onRunDiagnosis();
            }}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-md bg-[#7C1D30] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#5F1423] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {isDiagnosing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Analizando equipo...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Diagnosticar desacuerdos y adaptar alcance</span>
              </>
            )}
          </button>
        </div>

        {diagnosisError && (
          <div className="mt-4 rounded-md bg-rose-50 px-4 py-3 text-xs text-rose-900">
            {diagnosisError}
          </div>
        )}

        {!diagnosis && !isDiagnosing && !diagnosisError && (
          <p className="mt-5 text-sm text-slate-500">
            Pulsa el botón para recibir un análisis claro basado en vuestras notas, desacuerdos y comentarios actuales. Nunca cambia vuestras notas sin vuestro permiso.
          </p>
        )}

        {diagnosis && (
          <div className="mt-6 space-y-6">
            {/* Executive summary */}
            <div className="rounded-md bg-slate-50 p-4">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Resumen ejecutivo
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-900">
                {diagnosis.resumen_ejecutivo}
              </p>
            </div>

            {/* Friction between profiles */}
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-950">
                Fricciones detectadas entre perfiles
              </h3>
              <div className="mt-3 divide-y divide-slate-200 border-t border-b border-slate-200">
                {diagnosis.diagnostico_friccion.map((item, idx) => (
                  <div key={idx} className="grid gap-2 py-3.5 sm:grid-cols-12 sm:items-start">
                    <div className="sm:col-span-4">
                      <p className="text-sm font-semibold text-slate-950">{item.eje}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.perfiles_en_tension} · Severidad{' '}
                        <span
                          className={`font-medium ${
                            item.severidad === 'alta'
                              ? 'text-rose-700'
                              : item.severidad === 'media'
                              ? 'text-amber-800'
                              : 'text-emerald-800'
                          }`}
                        >
                          {item.severidad}
                        </span>
                      </p>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 sm:col-span-8">
                      {item.evidencia}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Adaptations / Plan B */}
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-950">
                Reformulación de alcance y Plan B de dataset
              </h3>
              <div className="mt-3 divide-y divide-slate-200 border-t border-b border-slate-200">
                {diagnosis.propuestas_adaptacion.map((prop, idx) => (
                  <div key={`${prop.idea_id}-${idx}`} className="space-y-2 py-4">
                    <p className="text-sm font-semibold text-slate-950">
                      {prop.titulo}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">Alcance:</span> {prop.diagnostico_alcance}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">Reformulación académica:</span>{' '}
                      {prop.reformulacion_academica}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">Plan B de dataset:</span>{' '}
                      {prop.plan_b_dataset}
                    </p>
                    <p className="text-[11px] leading-relaxed text-slate-500">
                      <span className="font-medium text-slate-700">Reparto:</span>{' '}
                      A: {prop.reparto_sugerido.miembro_a} · B: {prop.reparto_sugerido.miembro_b} · C:{' '}
                      {prop.reparto_sugerido.miembro_c}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Trap questions */}
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-950">
                Preguntas trampa del tribunal (defensa 10 + 10 min)
              </h3>
              <ol className="mt-3 space-y-3">
                {diagnosis.preguntas_trampa_tribunal.map((q, idx) => (
                  <li key={idx} className="rounded-md bg-slate-50 p-3.5 text-xs leading-relaxed">
                    <p className="font-semibold text-slate-950">
                      <span className="mr-1.5 font-mono text-[#7C1D30] tabular-nums">P{idx + 1}.</span>
                      [{q.idea_relacionada}] {q.pregunta}
                    </p>
                    <p className="mt-1 text-slate-700">
                      <span className="font-medium text-slate-900">Enfoque honesto:</span>{' '}
                      {q.enfoque_respuesta}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Optional suggested weights (explicit confirmation required) */}
            {diagnosis.sugerencia_pesos && (
              <div className="flex flex-col gap-4 rounded-md border border-slate-200 bg-[#FAF2F4]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#7C1D30]">
                    Sugerencia opcional de pesos (no aplicada automáticamente)
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {diagnosis.sugerencia_pesos.justificacion}
                  </p>
                  <p className="mt-1.5 font-mono text-[11px] text-slate-600 tabular-nums">
                    Interés {diagnosis.sugerencia_pesos.pesos.interes} · Negocio {diagnosis.sugerencia_pesos.pesos.negocio} · Datos {diagnosis.sugerencia_pesos.pesos.datos} · Defensa {diagnosis.sugerencia_pesos.pesos.defensa} · Tiempo {diagnosis.sugerencia_pesos.pesos.tiempo}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={appliedSuggestedWeights}
                  onClick={() => {
                    if (!diagnosis.sugerencia_pesos) return;
                    onApplySuggestedWeights(diagnosis.sugerencia_pesos.pesos);
                    setAppliedSuggestedWeights(true);
                  }}
                  className="min-h-[44px] w-full shrink-0 rounded-md border border-[#7C1D30] bg-white px-3.5 py-2 text-xs font-medium text-[#7C1D30] transition-colors hover:bg-[#7C1D30] hover:text-white disabled:cursor-default disabled:border-emerald-300 disabled:bg-emerald-50 disabled:text-emerald-800 sm:min-h-0 sm:w-auto"
                >
                  {appliedSuggestedWeights ? 'Pesos aplicados' : 'Aplicar pesos sugeridos'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
