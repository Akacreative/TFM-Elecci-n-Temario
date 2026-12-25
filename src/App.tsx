import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { CatalogManager } from './components/CatalogManager';
import { LoginScreen } from './components/LoginScreen';
import { ProposalExportModal } from './components/ProposalExportModal';
import { ReferenceGuide } from './components/ReferenceGuide';
import { ScoreBreakdownDrawer } from './components/ScoreBreakdownDrawer';
import { SummaryView } from './components/SummaryView';
import { TopBar, type NavTab } from './components/TopBar';
import { VoterSheet } from './components/VoterSheet';
import {
  DEFAULT_WEIGHTS,
  INITIAL_IDEAS,
  INITIAL_MEMBER_CONFIRMED,
  INITIAL_VOTES,
} from './data/initialData';
import { enrichIdeaWithDossier } from './data/ideaDossiers';
import type {
  CriterionKey,
  DiagnosisResponse,
  IdeaItem,
  MemberId,
  MemberVote,
  ScoredIdea,
  VetoType,
  VotesState,
  Weights,
} from './types';
import {
  buildExportBundle,
  downloadTextFile,
  validateImportBundle,
} from './utils/export';
import { MEMBER_IDS, recalculateScores } from './utils/scoring';

const STORAGE_KEY = 'tfm_unie_mcda_state_v1';

interface PersistedState {
  ideas: IdeaItem[];
  votes: VotesState;
  weights: Weights;
  useZScore: boolean;
  memberConfirmed: Record<MemberId, boolean>;
  diagnosis: DiagnosisResponse | null;
}

interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

function createEmptyVote(): MemberVote {
  return {
    scores: {},
    veto: 'ninguno',
    comment: '',
    isEstimated: false,
    confirmed: false,
    updatedAt: new Date().toISOString(),
  };
}

function ensureVotesForIdeas(ideas: IdeaItem[], votes: VotesState): VotesState {
  const next: VotesState = { ...votes };
  for (const idea of ideas) {
    const existing = next[idea.id];
    if (!existing) {
      next[idea.id] = {
        A: createEmptyVote(),
        B: createEmptyVote(),
        C: createEmptyVote(),
      };
    } else {
      next[idea.id] = {
        A: existing.A ?? createEmptyVote(),
        B: existing.B ?? createEmptyVote(),
        C: existing.C ?? createEmptyVote(),
      };
    }
  }
  return next;
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const enrichedInitial = INITIAL_IDEAS.map(enrichIdeaWithDossier);
      return {
        ideas: enrichedInitial,
        votes: ensureVotesForIdeas(enrichedInitial, INITIAL_VOTES),
        weights: DEFAULT_WEIGHTS,
        useZScore: false,
        memberConfirmed: { ...INITIAL_MEMBER_CONFIRMED },
        diagnosis: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const removedIds = new Set(['rentabilidad-microempresas-akalay']);
    const rawIdeas =
      Array.isArray(parsed.ideas) && parsed.ideas.length > 0
        ? parsed.ideas.filter((idea) => !removedIds.has(idea.id))
        : INITIAL_IDEAS;
    const ideas = rawIdeas.map(enrichIdeaWithDossier);
    const rawVotes: VotesState =
      parsed.votes && typeof parsed.votes === 'object' ? { ...parsed.votes } : { ...INITIAL_VOTES };
    for (const id of removedIds) {
      delete rawVotes[id];
    }
    const weights =
      parsed.weights && typeof parsed.weights === 'object'
        ? {
            interes: Number(parsed.weights.interes ?? DEFAULT_WEIGHTS.interes),
            negocio: Number(parsed.weights.negocio ?? DEFAULT_WEIGHTS.negocio),
            datos: Number(parsed.weights.datos ?? DEFAULT_WEIGHTS.datos),
            defensa: Number(parsed.weights.defensa ?? DEFAULT_WEIGHTS.defensa),
            tiempo: Number(parsed.weights.tiempo ?? DEFAULT_WEIGHTS.tiempo),
          }
        : DEFAULT_WEIGHTS;
    const memberConfirmed: Record<MemberId, boolean> =
      parsed.memberConfirmed && typeof parsed.memberConfirmed === 'object'
        ? {
            A: Boolean(parsed.memberConfirmed.A),
            B: Boolean(parsed.memberConfirmed.B),
            C: Boolean(parsed.memberConfirmed.C),
          }
        : { ...INITIAL_MEMBER_CONFIRMED };

    return {
      ideas,
      votes: ensureVotesForIdeas(ideas, rawVotes),
      weights,
      useZScore: Boolean(parsed.useZScore),
      memberConfirmed,
      diagnosis:
        parsed.diagnosis && typeof parsed.diagnosis === 'object'
          ? parsed.diagnosis
          : null,
    };
  } catch {
    const enrichedInitial = INITIAL_IDEAS.map(enrichIdeaWithDossier);
    return {
      ideas: enrichedInitial,
      votes: ensureVotesForIdeas(enrichedInitial, INITIAL_VOTES),
      weights: DEFAULT_WEIGHTS,
      useZScore: false,
      memberConfirmed: { ...INITIAL_MEMBER_CONFIRMED },
      diagnosis: null,
    };
  }
}

function mapIdeaForDiagnose(s: ScoredIdea) {
  return {
    id: s.idea.id,
    code: s.idea.code,
    title: s.idea.title,
    academicTitle: s.idea.academicTitle,
    sector: s.idea.sector,
    dataset: s.idea.dataset,
    dataRisk: s.idea.dataRisk,
    dataRiskReason: s.idea.dataRiskReason,
    limitations: s.idea.limitations,
    planB: s.idea.planB,
    finalScore: s.finalScore,
    baseScore: s.baseScore,
    consensusIndex: s.consensusIndex,
    avgDispersion: s.avgDispersion,
    vetos: s.activeVetos,
    memberScores: s.memberContributions.map((m) => ({
      memberId: m.memberId,
      weightedScore: m.effectiveWeightedScore,
      veto: m.veto,
      comment: m.comment,
      isEstimated: m.isEstimated,
      confirmed: m.confirmed,
    })),
    criteriaAverages: s.criteriaBreakdown.map((c) => ({
      label: c.label,
      mean: c.meanScore,
      stdDev: c.stdDev,
    })),
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [authenticatedUser, setAuthenticatedUser] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<IdeaItem[]>(initial.ideas);
  const [votes, setVotes] = useState<VotesState>(initial.votes);
  const [weights, setWeights] = useState<Weights>(initial.weights);
  const [useZScore, setUseZScore] = useState<boolean>(initial.useZScore);
  const [memberConfirmed, setMemberConfirmed] = useState<Record<MemberId, boolean>>(
    initial.memberConfirmed
  );
  const [diagnosis, setDiagnosis] = useState<DiagnosisResponse | null>(
    initial.diagnosis
  );

  const [activeTab, setActiveTab] = useState<NavTab>('resumen');
  const [activeVoter, setActiveVoter] = useState<MemberId>('A');
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);

  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (type: ToastMessage['type'], text: string) => {
    setToast({ type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        ideas,
        votes,
        weights,
        useZScore,
        memberConfirmed,
        diagnosis,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Silenciar errores de cuota en navegadores restringidos.
    }
  }, [ideas, votes, weights, useZScore, memberConfirmed, diagnosis]);

  const ranked = useMemo(
    () => recalculateScores(ideas, votes, weights, { useZScore }),
    [ideas, votes, weights, useZScore]
  );

  const selectedScoredIdea = useMemo(
    () => ranked.find((item) => item.idea.id === selectedIdeaId) ?? null,
    [ranked, selectedIdeaId]
  );

  const pendingCount = useMemo(
    () => MEMBER_IDS.filter((id) => !memberConfirmed[id]).length,
    [memberConfirmed]
  );

  const handleUpdateVoteScore = (
    ideaId: string,
    memberId: MemberId,
    key: CriterionKey,
    score: number
  ) => {
    const now = new Date().toISOString();
    setVotes((prev) => {
      const currentIdea = prev[ideaId] ?? {
        A: createEmptyVote(),
        B: createEmptyVote(),
        C: createEmptyVote(),
      };
      const currentVote = currentIdea[memberId] ?? createEmptyVote();
      return {
        ...prev,
        [ideaId]: {
          ...currentIdea,
          [memberId]: {
            ...currentVote,
            scores: {
              ...currentVote.scores,
              [key]: score,
            },
            isEstimated: false,
            updatedAt: now,
          },
        },
      };
    });
  };

  const handleUpdateVoteVeto = (
    ideaId: string,
    memberId: MemberId,
    veto: VetoType
  ) => {
    const now = new Date().toISOString();
    setVotes((prev) => {
      const currentIdea = prev[ideaId] ?? {
        A: createEmptyVote(),
        B: createEmptyVote(),
        C: createEmptyVote(),
      };
      const currentVote = currentIdea[memberId] ?? createEmptyVote();
      return {
        ...prev,
        [ideaId]: {
          ...currentIdea,
          [memberId]: {
            ...currentVote,
            veto,
            isEstimated: false,
            updatedAt: now,
          },
        },
      };
    });
  };

  const handleUpdateVoteComment = (
    ideaId: string,
    memberId: MemberId,
    comment: string
  ) => {
    const now = new Date().toISOString();
    setVotes((prev) => {
      const currentIdea = prev[ideaId] ?? {
        A: createEmptyVote(),
        B: createEmptyVote(),
        C: createEmptyVote(),
      };
      const currentVote = currentIdea[memberId] ?? createEmptyVote();
      return {
        ...prev,
        [ideaId]: {
          ...currentIdea,
          [memberId]: {
            ...currentVote,
            comment,
            isEstimated: false,
            updatedAt: now,
          },
        },
      };
    });
  };

  const handleToggleConfirmMember = (memberId: MemberId) => {
    const nextValue = !memberConfirmed[memberId];
    const now = new Date().toISOString();
    setMemberConfirmed((prev) => ({
      ...prev,
      [memberId]: nextValue,
    }));
    setVotes((prev) => {
      const next: VotesState = { ...prev };
      for (const idea of ideas) {
        const currentIdea = next[idea.id] ?? {
          A: createEmptyVote(),
          B: createEmptyVote(),
          C: createEmptyVote(),
        };
        const currentVote = currentIdea[memberId] ?? createEmptyVote();
        next[idea.id] = {
          ...currentIdea,
          [memberId]: {
            ...currentVote,
            confirmed: nextValue,
            isEstimated: nextValue ? false : currentVote.isEstimated,
            updatedAt: now,
          },
        };
      }
      return next;
    });
    showToast(
      'success',
      nextValue
        ? `Votos del Miembro ${memberId} marcados como confirmados.`
        : `Confirmación del Miembro ${memberId} retirada para revisión.`
    );
  };

  const handleClearMemberVotes = (memberId: MemberId) => {
    const now = new Date().toISOString();
    setVotes((prev) => {
      const next: VotesState = { ...prev };
      for (const idea of ideas) {
        const currentIdea = next[idea.id] ?? {
          A: createEmptyVote(),
          B: createEmptyVote(),
          C: createEmptyVote(),
        };
        next[idea.id] = {
          ...currentIdea,
          [memberId]: {
            scores: {},
            veto: 'ninguno',
            comment: '',
            isEstimated: false,
            confirmed: false,
            updatedAt: now,
          },
        };
      }
      return next;
    });
    setMemberConfirmed((prev) => ({
      ...prev,
      [memberId]: false,
    }));
    setDiagnosis(null);
    showToast('success', `Se han vaciado las puntuaciones del Miembro ${memberId}.`);
  };

  const handleClearAllVotes = () => {
    const now = new Date().toISOString();
    const empty: VotesState = {};
    for (const idea of ideas) {
      empty[idea.id] = {
        A: { ...createEmptyVote(), updatedAt: now },
        B: { ...createEmptyVote(), updatedAt: now },
        C: { ...createEmptyVote(), updatedAt: now },
      };
    }
    setVotes(empty);
    setMemberConfirmed({ A: false, B: false, C: false });
    setDiagnosis(null);
    setDiagnosisError(null);
    showToast(
      'success',
      'Se han borrado todas las votaciones para empezar desde cero.'
    );
  };

  const handleSaveIdea = (idea: IdeaItem, isNew: boolean) => {
    if (isNew) {
      setIdeas((prev) => [...prev, idea]);
      setVotes((prev) => ({
        ...prev,
        [idea.id]: {
          A: createEmptyVote(),
          B: createEmptyVote(),
          C: createEmptyVote(),
        },
      }));
      showToast('success', `Propuesta «${idea.title}» añadida al catálogo.`);
    } else {
      setIdeas((prev) => prev.map((item) => (item.id === idea.id ? idea : item)));
      showToast('success', `Cambios guardados en «${idea.title}».`);
    }
  };

  const handleDeleteIdea = (id: string) => {
    const target = ideas.find((i) => i.id === id);
    setIdeas((prev) => prev.filter((item) => item.id !== id));
    setVotes((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (selectedIdeaId === id) {
      setSelectedIdeaId(null);
    }
    if (target) {
      showToast('success', `Propuesta «${target.title}» eliminada.`);
    }
  };

  const handleChangeWeight = (key: CriterionKey, value: number) => {
    setWeights((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(100, value)),
    }));
  };

  const handleApplyPreset = (presetWeights: Weights) => {
    setWeights({ ...presetWeights });
  };

  const handleApplySuggestedWeights = (suggestedWeights: Weights) => {
    setWeights({ ...suggestedWeights });
    showToast(
      'success',
      'Pesos sugeridos aplicados. Los votos numéricos de los 3 miembros no se han modificado.'
    );
  };

  const handleExportJson = () => {
    const bundle = buildExportBundle({
      ideas,
      votes,
      weights,
      useZScore,
      memberConfirmed,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `votos_tfm_unie_${stamp}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
    showToast('success', 'Archivo JSON de votos exportado correctamente.');
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as unknown;
      const result = validateImportBundle(raw);
      if (!result.ok) {
        showToast('error', result.error);
        return;
      }
      const { bundle } = result;
      let mergedIdeas = ideas;
      if (bundle.ideas.length > 0) {
        const byId = new Map<string, IdeaItem>();
        for (const idea of ideas) byId.set(idea.id, idea);
        for (const incoming of bundle.ideas) {
          if (incoming && typeof incoming.id === 'string' && incoming.title) {
            byId.set(incoming.id, enrichIdeaWithDossier(incoming));
          }
        }
        mergedIdeas = Array.from(byId.values());
      }

      const hasVoteContent = (v?: MemberVote) =>
        Boolean(
          v &&
            (Object.keys(v.scores ?? {}).length > 0 ||
              (v.veto && v.veto !== 'ninguno') ||
              v.comment.trim().length > 0)
        );

      const mergedVotes: VotesState = {};
      for (const idea of mergedIdeas) {
        const localIdea = votes[idea.id];
        const incomingIdea = bundle.votes[idea.id];
        const ideaEntry = {} as Record<MemberId, MemberVote>;
        for (const m of MEMBER_IDS) {
          const localV = localIdea?.[m] ?? createEmptyVote();
          const incV = incomingIdea?.[m];
          if (!incV) {
            ideaEntry[m] = localV;
          } else if (bundle.memberConfirmed[m]) {
            ideaEntry[m] = incV;
          } else if (memberConfirmed[m]) {
            ideaEntry[m] = localV;
          } else if (hasVoteContent(incV) && (!incV.isEstimated || !hasVoteContent(localV))) {
            ideaEntry[m] = incV;
          } else {
            ideaEntry[m] = localV;
          }
        }
        mergedVotes[idea.id] = ideaEntry;
      }

      setIdeas(mergedIdeas);
      setVotes(mergedVotes);
      setWeights({ ...bundle.weights });
      setUseZScore(bundle.useZScore);
      setMemberConfirmed({
        A: Boolean(memberConfirmed.A || bundle.memberConfirmed.A),
        B: Boolean(memberConfirmed.B || bundle.memberConfirmed.B),
        C: Boolean(memberConfirmed.C || bundle.memberConfirmed.C),
      });
      setDiagnosis(null);
      setDiagnosisError(null);
      showToast(
        'success',
        `Archivo «${file.name}» importado y ranking recalculado.`
      );
    } catch {
      showToast(
        'error',
        'No se pudo leer el archivo JSON. Comprueba que el formato sea válido.'
      );
    }
  };

  const handleRunDiagnosis = async () => {
    if (ranked.length === 0) return;
    setIsDiagnosing(true);
    setDiagnosisError(null);

    try {
      const top3 = ranked.slice(0, 3);
      const topIds = new Set(top3.map((s) => s.idea.id));
      const vetoedOutsideTop3 = ranked.filter(
        (s) => s.activeVetos.length > 0 && !topIds.has(s.idea.id)
      );

      const response = await fetch('/api/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topIdeas: top3.map(mapIdeaForDiagnose),
          vetoedIdeas: vetoedOutsideTop3.map(mapIdeaForDiagnose),
          weights,
          useZScore,
          memberConfirmed,
        }),
      });

      const data = (await response.json()) as DiagnosisResponse & { error?: string };
      if (!response.ok) {
        setDiagnosisError(
          data?.error || 'No se pudo completar el diagnóstico en el servidor.'
        );
        return;
      }

      setDiagnosis(data);
      showToast(
        'success',
        'Diagnóstico completado. Ningún voto numérico ha sido modificado.'
      );
    } catch {
      setDiagnosisError(
        'Error de conexión con el servidor al ejecutar el diagnóstico. Inténtalo de nuevo.'
      );
    } finally {
      setIsDiagnosing(false);
    }
  };

  const handleGoToVoter = (memberId: MemberId) => {
    setActiveVoter(memberId);
    setSelectedIdeaId(null);
    setActiveTab('votacion');
  };

  if (!authenticatedUser) {
    return <LoginScreen onLogin={setAuthenticatedUser} />;
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900">
      <TopBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenProposalModal={() => setIsProposalModalOpen(true)}
        pendingCount={pendingCount}
        userName={authenticatedUser}
        onLogout={() => setAuthenticatedUser(null)}
      />

      {toast && (
        <div className="mx-auto max-w-[1440px] px-3.5 pt-3 sm:px-6 sm:pt-4 lg:px-8">
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-xs sm:px-4 sm:text-sm ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar notificación"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded text-current/70 hover:bg-black/5 hover:text-current sm:min-h-0 sm:min-w-0 sm:p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-3.5 py-5 sm:px-6 sm:py-8 lg:px-8">
        {activeTab === 'resumen' && (
          <SummaryView
            ranked={ranked}
            weights={weights}
            useZScore={useZScore}
            memberConfirmed={memberConfirmed}
            diagnosis={diagnosis}
            isDiagnosing={isDiagnosing}
            diagnosisError={diagnosisError}
            onChangeWeight={handleChangeWeight}
            onApplyPreset={handleApplyPreset}
            onToggleZScore={() => setUseZScore((prev) => !prev)}
            onSelectIdea={(id) => setSelectedIdeaId(id)}
            onGoToVoter={handleGoToVoter}
            onRunDiagnosis={handleRunDiagnosis}
            onApplySuggestedWeights={handleApplySuggestedWeights}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onClearAllVotes={handleClearAllVotes}
          />
        )}

        {activeTab === 'votacion' && (
          <VoterSheet
            ideas={ideas}
            votes={votes}
            activeVoter={activeVoter}
            memberConfirmed={memberConfirmed}
            onChangeVoter={setActiveVoter}
            onUpdateVoteScore={handleUpdateVoteScore}
            onUpdateVoteVeto={handleUpdateVoteVeto}
            onUpdateVoteComment={handleUpdateVoteComment}
            onToggleConfirmMember={handleToggleConfirmMember}
            onClearMemberVotes={handleClearMemberVotes}
            onExportJson={handleExportJson}
            onOpenDetail={(id) => setSelectedIdeaId(id)}
          />
        )}

        {activeTab === 'catalogo' && (
          <CatalogManager
            ideas={ideas}
            onSaveIdea={handleSaveIdea}
            onDeleteIdea={handleDeleteIdea}
            onOpenDetail={(id) => setSelectedIdeaId(id)}
          />
        )}

        {activeTab === 'guia' && <ReferenceGuide />}
      </main>

      <footer className="mt-8 border-t border-slate-200 bg-white pb-20 md:mt-12 md:pb-0">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            Máster Universitario en Analítica de Negocio · UNIE Universidad
          </span>
          <span>
            Guardado automático local · Algoritmo MCDA determinista auditable
          </span>
        </div>
      </footer>

      <ScoreBreakdownDrawer
        scoredIdea={selectedScoredIdea}
        onClose={() => setSelectedIdeaId(null)}
        onJumpToVote={handleGoToVoter}
      />

      <ProposalExportModal
        isOpen={isProposalModalOpen}
        onClose={() => setIsProposalModalOpen(false)}
        ranked={ranked}
        weights={weights}
        useZScore={useZScore}
        memberConfirmed={memberConfirmed}
        diagnosis={diagnosis}
      />
    </div>
  );
}
