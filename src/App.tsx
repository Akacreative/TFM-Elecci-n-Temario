import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { CatalogManager } from './components/CatalogManager';
import { IdeaChatPanel } from './components/IdeaChatPanel';
import { LoginScreen } from './components/LoginScreen';
import { PreselectionSheet } from './components/PreselectionSheet';
import { PresentationExportModal } from './components/PresentationExportModal';
import { ProposalExportModal } from './components/ProposalExportModal';
import { ReferenceGuide } from './components/ReferenceGuide';
import { ScoreBreakdownDrawer } from './components/ScoreBreakdownDrawer';
import { SummaryView } from './components/SummaryView';
import { TopBar, type NavTab } from './components/TopBar';
import { UsageGuideTour } from './components/UsageGuideTour';
import { VoterSheet } from './components/VoterSheet';
import {
  DEFAULT_WEIGHTS,
  INITIAL_IDEAS,
  INITIAL_MEMBER_CONFIRMED,
  INITIAL_VOTES,
  TEAM_PROFILES,
} from './data/initialData';
import { enrichIdeaWithDossier } from './data/ideaDossiers';
import {
  connectGoogleWorkspace,
  createEmptyPreselections,
  getMemberIdToken,
  isPermissionDenied,
  loadSharedWorkspace,
  loadSharedPreselections,
  loadSharedVotes,
  registerMember,
  restoreMemberSession,
  saveSharedWorkspace,
  saveMemberPreselections,
  saveMemberVotes,
  signInMember,
  signInWithGoogleMember,
  signOutMember,
  subscribeToSharedWorkspace,
  subscribeToSharedPreselections,
  subscribeToSharedVotes,
  type MemberSession,
  type SharedWorkspace,
} from './auth';
import type {
  CriterionKey,
  DiagnosisResponse,
  IdeaChatDraft,
  IdeaItem,
  MemberId,
  MemberVote,
  PreselectionStatus,
  PreselectionsState,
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

function mergeRemoteVotes(ideas: IdeaItem[], remoteVotes: VotesState): VotesState {
  const merged = ensureVotesForIdeas(ideas, INITIAL_VOTES);
  for (const idea of ideas) {
    for (const memberId of MEMBER_IDS) {
      const remoteVote = remoteVotes[idea.id]?.[memberId];
      if (remoteVote) {
        merged[idea.id] = { ...merged[idea.id], [memberId]: remoteVote };
      }
    }
  }
  return merged;
}

function getConfirmedMembers(
  ideas: IdeaItem[],
  votes: VotesState
): Record<MemberId, boolean> {
  const sharedIdeas = ideas.filter((idea) => !idea.isCustom);
  return {
    A: sharedIdeas.length > 0 && sharedIdeas.every((idea) => Boolean(votes[idea.id]?.A?.confirmed)),
    B: sharedIdeas.length > 0 && sharedIdeas.every((idea) => Boolean(votes[idea.id]?.B?.confirmed)),
    C: sharedIdeas.length > 0 && sharedIdeas.every((idea) => Boolean(votes[idea.id]?.C?.confirmed)),
  };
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

  const [authenticatedUser, setAuthenticatedUser] = useState<MemberSession | null>(null);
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
  const [preselections, setPreselections] = useState<PreselectionsState>(
    createEmptyPreselections
  );

  const [activeTab, setActiveTab] = useState<NavTab>('preseleccion');
  const [activeVoter, setActiveVoter] = useState<MemberId>('A');
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [chatIdeaId, setChatIdeaId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);
  const [isPresentationModalOpen, setIsPresentationModalOpen] = useState(false);
  const [isUsageGuideOpen, setIsUsageGuideOpen] = useState(false);
  const [hasInitializedUsageGuide, setHasInitializedUsageGuide] = useState(false);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  const [isFirebaseAuthLoading, setIsFirebaseAuthLoading] = useState(true);
  const [remoteReady, setRemoteReady] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [preselectionError, setPreselectionError] = useState<string | null>(null);
  const [remoteRetry, setRemoteRetry] = useState(0);

  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosisError, setDiagnosisError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const lastSavedMemberVotes = useRef<string | null>(null);
  const lastSavedPreselections = useRef<string | null>(null);
  const lastSavedWorkspace = useRef<string | null>(null);
  const currentVotesRef = useRef(votes);
  const currentPreselectionsRef = useRef(preselections);
  const currentIdeasRef = useRef(ideas);
  const currentWeightsRef = useRef(weights);
  const currentUseZScoreRef = useRef(useZScore);
  const pollErrorShown = useRef(false);
  const workspaceErrorShown = useRef(false);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  const showToast = (type: ToastMessage['type'], text: string) => {
    setToast({ type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let active = true;
    restoreMemberSession()
      .then((session) => {
        if (!active) return;
        setAuthenticatedUser(session);
        setActiveVoter(session?.memberId ?? 'A');
      })
      .catch((error: unknown) => {
        if (active) {
          setLoginNotice(
            error instanceof Error ? error.message : 'No se pudo restaurar la sesión de Firebase.'
          );
        }
      })
      .finally(() => {
        if (active) setIsFirebaseAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    currentVotesRef.current = votes;
  }, [votes]);

  useEffect(() => {
    currentPreselectionsRef.current = preselections;
  }, [preselections]);

  useEffect(() => {
    currentIdeasRef.current = ideas;
  }, [ideas]);

  useEffect(() => {
    currentWeightsRef.current = weights;
  }, [weights]);

  useEffect(() => {
    currentUseZScoreRef.current = useZScore;
  }, [useZScore]);

  useEffect(() => {
    if (!authenticatedUser) {
      setIsRemoteLoading(false);
      setRemoteReady(false);
      setRemoteError(null);
      setPreselectionError(null);
      lastSavedMemberVotes.current = null;
      lastSavedPreselections.current = null;
      lastSavedWorkspace.current = null;
      return;
    }

    let active = true;
    setIsRemoteLoading(true);
    setRemoteReady(false);
    setRemoteError(null);
    setPreselectionError(null);
    void (async () => {
      try {
        const workspace = await loadSharedWorkspace({
          ideas: currentIdeasRef.current,
          weights: currentWeightsRef.current,
          useZScore: currentUseZScoreRef.current,
        });
        if (!active) return;
        const sharedIdeas = workspace.ideas.map(enrichIdeaWithDossier);
        const sharedState: SharedWorkspace = { ...workspace, ideas: sharedIdeas };
        currentIdeasRef.current = sharedIdeas;
        currentWeightsRef.current = workspace.weights;
        currentUseZScoreRef.current = workspace.useZScore;
        lastSavedWorkspace.current = JSON.stringify(sharedState);
        setIdeas(sharedIdeas);
        setWeights(workspace.weights);
        setUseZScore(workspace.useZScore);

        const remoteVotes = await loadSharedVotes();
        let remotePreselections = createEmptyPreselections();
        let selectionError: string | null = null;
        try {
          remotePreselections = await loadSharedPreselections();
        } catch (error: unknown) {
          if (!isPermissionDenied(error)) throw error;
          selectionError =
            'Firestore está rechazando la lectura de memberPreselections. Publica las reglas actualizadas de firestore.rules y pulsa Reintentar para habilitar la preselección.';
        }
        if (!active) return;
        setPreselectionError(selectionError);
        const merged = mergeRemoteVotes(sharedIdeas, remoteVotes);
        const memberId = authenticatedUser.memberId;
        lastSavedMemberVotes.current = JSON.stringify(
          sharedIdeas.map((idea) => merged[idea.id]?.[memberId] ?? null)
        );
        currentVotesRef.current = merged;
        setVotes(merged);
        setPreselections(remotePreselections);
        currentPreselectionsRef.current = remotePreselections;
        lastSavedPreselections.current = JSON.stringify(
          sharedIdeas.map(
            (idea) =>
              remotePreselections[memberId]?.[idea.id] ?? {
                status: 'neutral',
                favorita: false,
              }
          )
        );
        setMemberConfirmed(getConfirmedMembers(sharedIdeas, merged));
        setActiveVoter(memberId);
        setRemoteReady(true);
      } catch (error: unknown) {
        if (!active) return;
        setRemoteError(
          error instanceof Error
            ? error.message
            : 'No se pudieron cargar los datos compartidos del equipo.'
        );
      } finally {
        if (active) setIsRemoteLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authenticatedUser, remoteRetry]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady) {
      setIsUsageGuideOpen(false);
      setHasInitializedUsageGuide(false);
      return;
    }
    const key = `tfm_unie_usage_guide_v1_${authenticatedUser.memberId}`;
    setIsUsageGuideOpen(window.localStorage.getItem(key) !== 'completed');
    setHasInitializedUsageGuide(true);
  }, [authenticatedUser?.memberId, remoteReady]);

  const memberVoteSignature = useMemo(() => {
    if (!authenticatedUser) return '';
    return JSON.stringify(
      ideas.map((idea) => votes[idea.id]?.[authenticatedUser.memberId] ?? null)
    );
  }, [authenticatedUser, ideas, votes]);

  useEffect(() => {
    if (
      !authenticatedUser ||
      !remoteReady ||
      memberVoteSignature === lastSavedMemberVotes.current
    ) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      saveMemberVotes(authenticatedUser, ideas, votes)
        .then(() => {
          if (active) lastSavedMemberVotes.current = memberVoteSignature;
        })
        .catch((error: unknown) => {
          if (active) {
            showToast(
              'error',
              error instanceof Error ? `No se guardaron tus votos: ${error.message}` : 'No se pudieron guardar tus votos.'
            );
          }
        });
    }, 500);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authenticatedUser, ideas, votes, remoteReady, memberVoteSignature]);

  const memberPreselectionSignature = useMemo(() => {
    if (!authenticatedUser) return '';
    return JSON.stringify(
      ideas.map(
        (idea) =>
          preselections[authenticatedUser.memberId]?.[idea.id] ?? {
            status: 'neutral',
            favorita: false,
          }
      )
    );
  }, [authenticatedUser, ideas, preselections]);

  useEffect(() => {
    if (
      !authenticatedUser ||
      !remoteReady ||
      Boolean(preselectionError) ||
      memberPreselectionSignature === lastSavedPreselections.current
    ) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      saveMemberPreselections(authenticatedUser, ideas, preselections)
        .then(() => {
          if (active) lastSavedPreselections.current = memberPreselectionSignature;
        })
        .catch((error: unknown) => {
          if (active) {
            showToast(
              'error',
              error instanceof Error
                ? `No se guardó la preselección: ${error.message}`
                : 'No se pudo guardar la preselección.'
            );
          }
        });
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    authenticatedUser,
    ideas,
    preselections,
    remoteReady,
    preselectionError,
    memberPreselectionSignature,
  ]);

  const sharedWorkspaceSignature = useMemo(
    () => JSON.stringify({ ideas, weights, useZScore }),
    [ideas, weights, useZScore]
  );

  useEffect(() => {
    if (
      !authenticatedUser ||
      !remoteReady ||
      sharedWorkspaceSignature === lastSavedWorkspace.current
    ) {
      return;
    }

    let active = true;
    const workspace: SharedWorkspace = { ideas, weights, useZScore };
    const timer = window.setTimeout(() => {
      saveSharedWorkspace(workspace)
        .then(() => {
          if (active) {
            lastSavedWorkspace.current = sharedWorkspaceSignature;
            workspaceErrorShown.current = false;
          }
        })
        .catch((error: unknown) => {
          if (active && !workspaceErrorShown.current) {
            workspaceErrorShown.current = true;
            showToast(
              'error',
              error instanceof Error
                ? `No se guardaron los cambios compartidos: ${error.message}`
                : 'No se pudieron guardar los cambios compartidos.'
            );
          }
        });
    }, 500);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authenticatedUser, ideas, weights, useZScore, remoteReady, sharedWorkspaceSignature]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady || preselectionError) return;
    let active = true;

    const unsubscribe = subscribeToSharedWorkspace(
      (workspace) => {
        if (!active) return;
        const sharedIdeas = workspace.ideas.map(enrichIdeaWithDossier);
        const sharedState: SharedWorkspace = { ...workspace, ideas: sharedIdeas };
        const signature = JSON.stringify(sharedState);
        const currentSignature = JSON.stringify({
          ideas: currentIdeasRef.current,
          weights: currentWeightsRef.current,
          useZScore: currentUseZScoreRef.current,
        });
        if (signature === currentSignature) {
          lastSavedWorkspace.current = signature;
          workspaceErrorShown.current = false;
          return;
        }
        if (signature === lastSavedWorkspace.current) return;

        lastSavedWorkspace.current = signature;
        currentIdeasRef.current = sharedIdeas;
        currentWeightsRef.current = workspace.weights;
        currentUseZScoreRef.current = workspace.useZScore;
        setIdeas(sharedIdeas);
        setWeights(workspace.weights);
        setUseZScore(workspace.useZScore);
        workspaceErrorShown.current = false;
      },
      (error) => {
        if (active && !workspaceErrorShown.current) {
          workspaceErrorShown.current = true;
          showToast('error', `No se pudieron actualizar las propuestas y ponderaciones: ${error.message}`);
        }
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authenticatedUser, remoteReady]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady) return;
    let active = true;
    const unsubscribe = subscribeToSharedPreselections(
      (remotePreselections) => {
        if (!active) return;
        const memberId = authenticatedUser.memberId;
        const localSelections = currentPreselectionsRef.current[memberId] ?? {};
        const localSignature = JSON.stringify(
          currentIdeasRef.current.map(
            (idea) =>
              localSelections[idea.id] ?? {
                status: 'neutral',
                favorita: false,
              }
          )
        );
        const remoteSignature = JSON.stringify(
          currentIdeasRef.current.map(
            (idea) =>
              remotePreselections[memberId]?.[idea.id] ?? {
                status: 'neutral',
                favorita: false,
              }
          )
        );
        const hasPendingLocalChanges =
          lastSavedPreselections.current !== null &&
          localSignature !== lastSavedPreselections.current;
        const merged = hasPendingLocalChanges
          ? {
              ...remotePreselections,
              [memberId]: localSelections,
            }
          : remotePreselections;
        currentPreselectionsRef.current = merged;
        setPreselections(merged);
        if (!hasPendingLocalChanges) {
          lastSavedPreselections.current = remoteSignature;
        }
      },
      (error) => {
        if (active) {
          if (isPermissionDenied(error)) {
            setPreselectionError(
              'Firestore está rechazando la lectura de memberPreselections. Publica las reglas actualizadas de firestore.rules y pulsa Reintentar para habilitar la preselección.'
            );
          } else {
            showToast(
              'error',
              `No se pudieron actualizar las preselecciones: ${error.message}`
            );
          }
        }
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authenticatedUser, preselectionError, remoteReady]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady) return;
    let active = true;

    const unsubscribe = subscribeToSharedVotes(
      (remoteVotes) => {
        if (!active) return;
        const currentIdeas = currentIdeasRef.current;
        const merged: VotesState = { ...currentVotesRef.current };
        for (const idea of currentIdeas) {
          const currentIdea = { ...(merged[idea.id] ?? {
            A: createEmptyVote(),
            B: createEmptyVote(),
            C: createEmptyVote(),
          }) };
          for (const memberId of MEMBER_IDS) {
            const remoteVote = remoteVotes[idea.id]?.[memberId];
            if (memberId !== authenticatedUser.memberId && remoteVote) {
              currentIdea[memberId] = remoteVote;
            }
          }
          merged[idea.id] = currentIdea;
        }
        currentVotesRef.current = merged;
        setVotes(merged);
        setMemberConfirmed(getConfirmedMembers(currentIdeas, merged));
        pollErrorShown.current = false;
      },
      (error) => {
        if (active && !pollErrorShown.current) {
          pollErrorShown.current = true;
          showToast(
            'error',
            `No se pudieron actualizar los votos: ${error.message}`
          );
        }
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authenticatedUser, remoteReady]);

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
    if (!authenticatedUser || authenticatedUser.memberId !== memberId) {
      showToast('error', 'Solo puedes modificar los votos de tu propio perfil.');
      return;
    }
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
    if (!authenticatedUser || authenticatedUser.memberId !== memberId) {
      showToast('error', 'Solo puedes modificar los votos de tu propio perfil.');
      return;
    }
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
    if (!authenticatedUser || authenticatedUser.memberId !== memberId) {
      showToast('error', 'Solo puedes modificar los votos de tu propio perfil.');
      return;
    }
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
    if (!authenticatedUser || authenticatedUser.memberId !== memberId) {
      showToast('error', 'Solo puedes confirmar los votos de tu propio perfil.');
      return;
    }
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
    if (!authenticatedUser || authenticatedUser.memberId !== memberId) {
      showToast('error', 'Solo puedes borrar los votos de tu propio perfil.');
      return;
    }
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
    const memberId = authenticatedUser?.memberId;
    if (!memberId) return;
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
          [memberId]: { ...createEmptyVote(), updatedAt: now },
        };
      }
      return next;
    });
    setMemberConfirmed((prev) => ({ ...prev, [memberId]: false }));
    setDiagnosis(null);
    setDiagnosisError(null);
    showToast(
      'success',
      'Se han borrado tus votos. Las puntuaciones de tus compañeros siguen intactas.'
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

  const handleUpdatePreselection = (
    ideaId: string,
    status: PreselectionStatus,
    favorita: boolean
  ) => {
    if (!authenticatedUser || !ideas.some((idea) => idea.id === ideaId)) return;
    const memberId = authenticatedUser.memberId;
    const current = preselections[memberId]?.[ideaId] ?? {
      status: 'neutral' as const,
      favorita: false,
    };
    const selections = ideas.flatMap((idea) => {
      const selection = preselections[memberId]?.[idea.id];
      return selection ? [selection] : [];
    });
    if (
      status === 'atrae' &&
      current.status !== 'atrae' &&
      selections.filter((selection) => selection.status === 'atrae').length >= 6
    ) {
      showToast('error', 'Puedes marcar como máximo 6 propuestas que te atraen.');
      return;
    }
    if (
      favorita &&
      !current.favorita &&
      selections.filter((selection) => selection.favorita).length >= 2
    ) {
      showToast('error', 'Puedes marcar como máximo 2 propuestas favoritas.');
      return;
    }
    setPreselections((previous) => ({
      ...previous,
      [memberId]: {
        ...previous[memberId],
        [ideaId]: { status, favorita },
      },
    }));
    currentPreselectionsRef.current = {
      ...currentPreselectionsRef.current,
      [memberId]: {
        ...currentPreselectionsRef.current[memberId],
        [ideaId]: { status, favorita },
      },
    };
  };

  const handleAddChatDraft = (draft: IdeaChatDraft) => {
    if (ideas.length >= 100) {
      showToast('error', 'El catálogo ha alcanzado el máximo de 100 propuestas.');
      return;
    }
    if (
      ideas.some(
        (idea) => idea.title.trim().toLocaleLowerCase() === draft.title.trim().toLocaleLowerCase()
      )
    ) {
      showToast('error', 'Ya existe una propuesta con ese título en el catálogo.');
      return;
    }
    const newIdea: IdeaItem = {
      id: `chat-${crypto.randomUUID()}`,
      code: `IA-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      ...draft,
      origin: 'propuesta_equipo',
      isCustom: true,
      referenceScore: null,
      referenceLabel: 'Borrador aprobado desde el chat',
      recommendedShortlist: false,
    };
    handleSaveIdea(enrichIdeaWithDossier(newIdea), true);
    setActiveTab('catalogo');
  };

  const handleChatMessage = async (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ) => {
    const token = await getMemberIdToken();
    const idea = chatIdeaId ? ideas.find((item) => item.id === chatIdeaId) : undefined;
    const response = await fetch('/api/idea-chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message,
        history,
        idea,
        catalog: ideas.map(({ code, title }) => ({ code, title })),
      }),
    });
    let data: {
      answer?: string;
      ideaDraft?: IdeaChatDraft | null;
      error?: string;
    };
    try {
      data = JSON.parse(await response.text()) as typeof data;
    } catch {
      throw new Error(
        response.ok
          ? 'El servidor del chat devolvió una respuesta no válida.'
          : `El servidor del chat no está disponible (HTTP ${response.status}). Inténtalo de nuevo más tarde.`
      );
    }
    if (!response.ok) {
      throw new Error(data.error || 'No se pudo obtener una respuesta del chat.');
    }
    if (!data.answer) {
      throw new Error('El chat devolvió una respuesta vacía.');
    }
    return { answer: data.answer, ideaDraft: data.ideaDraft ?? null };
  };

  const handleOpenChat = (ideaId: string | null) => {
    setChatIdeaId(ideaId);
    setIsChatOpen(true);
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
      const currentMember = authenticatedUser?.memberId;
      for (const idea of mergedIdeas) {
        const localIdea = votes[idea.id];
        const incomingIdea = bundle.votes[idea.id];
        const ideaEntry = {} as Record<MemberId, MemberVote>;
        for (const m of MEMBER_IDS) {
          const localV = localIdea?.[m] ?? createEmptyVote();
          const incV = incomingIdea?.[m];
          if (m !== currentMember || !incV) {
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
      if (currentMember) {
        setMemberConfirmed((prev) => ({
          ...prev,
          [currentMember]: Boolean(
            prev[currentMember] || bundle.memberConfirmed[currentMember]
          ),
        }));
      }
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

  const handleGoToVoter = (_memberId: MemberId) => {
    if (!authenticatedUser) return;
    setActiveVoter(authenticatedUser.memberId);
    setSelectedIdeaId(null);
    setActiveTab('votacion');
  };

  const handleLogin = async (email: string, password: string) => {
    const session = await signInMember(email, password);
    setLoginNotice(null);
    setActiveVoter(session.memberId);
    setAuthenticatedUser(session);
  };

  const handleRegister = async (email: string, password: string) => {
    await registerMember(email, password);
  };

  const handleGoogleLogin = async () => {
    const session = await signInWithGoogleMember();
    setLoginNotice(null);
    setActiveVoter(session.memberId);
    setAuthenticatedUser(session);
  };

  const handleLogout = async () => {
    if (!authenticatedUser) return;
    try {
      await signOutMember();
      setLoginNotice(null);
    } catch (error) {
      setLoginNotice(
        error instanceof Error
          ? `La sesión local se cerró, pero el cierre en el servidor falló: ${error.message}`
          : 'La sesión local se cerró, pero no se pudo confirmar el cierre en el servidor.'
      );
    } finally {
      setAuthenticatedUser(null);
      setActiveVoter('A');
      setActiveTab('resumen');
    }
  };

  const handleRetryRemote = () => {
    setRemoteRetry((previous) => previous + 1);
  };

  if (isFirebaseAuthLoading || (authenticatedUser && isRemoteLoading)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4">
        <p className="text-sm font-medium text-slate-700" role="status">
          {isFirebaseAuthLoading ? 'Verificando la sesión…' : 'Conectando con el espacio compartido…'}
        </p>
      </main>
    );
  }

  if (!authenticatedUser) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        onRegister={handleRegister}
        onGoogleLogin={handleGoogleLogin}
        notice={loginNotice}
      />
    );
  }

  if (remoteError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-10">
        <section className="w-full max-w-lg rounded-xl border border-rose-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-slate-950">No se cargaron los datos del equipo</h1>
          <p role="alert" className="mt-2 text-sm leading-6 text-rose-800">
            {remoteError}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRetryRemote}
              className="rounded-md bg-[#7C1D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#5F1423]"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cerrar sesión
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!hasInitializedUsageGuide) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F7FB] px-4">
        <p className="text-sm font-medium text-slate-700" role="status">
          Preparando el manual de uso…
        </p>
      </main>
    );
  }

  return (
    <div className="app-canvas min-h-screen text-slate-900">
      <TopBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenProposalModal={() => setIsProposalModalOpen(true)}
        onOpenPresentationModal={() => setIsPresentationModalOpen(true)}
        onOpenUsageGuide={() => setIsUsageGuideOpen(true)}
        pendingCount={pendingCount}
        userName={
          TEAM_PROFILES.find((profile) => profile.id === authenticatedUser.memberId)?.shortLabel ??
          'Miembro'
        }
        onLogout={() => void handleLogout()}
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

      <main className="relative z-10 mx-auto max-w-[1600px] px-3.5 py-5 sm:px-6 sm:py-8 lg:px-8">
        {activeTab === 'preseleccion' && (
          preselectionError ? (
            <section className="mx-auto max-w-2xl rounded-xl border border-amber-300 bg-white p-6 shadow-sm">
              <h1 className="flex items-center gap-2 text-lg font-semibold text-slate-950">
                <AlertCircle className="h-5 w-5 text-amber-700" aria-hidden="true" />
                Preselección no disponible
              </h1>
              <p role="alert" className="mt-3 text-sm leading-6 text-amber-900">
                {preselectionError}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                El dashboard y la votación siguen disponibles mientras se publican las reglas.
              </p>
              <button
                type="button"
                onClick={handleRetryRemote}
                className="mt-4 rounded-md bg-[#7C1D30] px-4 py-2 text-sm font-medium text-white hover:bg-[#5F1423]"
              >
                Reintentar
              </button>
            </section>
          ) : (
            <PreselectionSheet
              ideas={ideas}
              preselections={preselections}
              activeVoter={authenticatedUser.memberId}
              onUpdate={handleUpdatePreselection}
              onOpenDetail={(id) => setSelectedIdeaId(id)}
              onOpenChat={handleOpenChat}
            />
          )
        )}

        {activeTab === 'resumen' && (
          <SummaryView
            ranked={ranked}
            weights={weights}
            useZScore={useZScore}
            currentMember={authenticatedUser.memberId}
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
            onOpenChat={handleOpenChat}
          />
        )}

        {activeTab === 'guia' && <ReferenceGuide />}
      </main>

      <footer className="mt-8 border-t border-slate-200/80 bg-white/75 pb-24 backdrop-blur md:mt-12 xl:pb-0">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-1 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            Máster Universitario en Analítica de Negocio · UNIE Universidad
          </span>
          <span>
            Votos sincronizados · Pesos y catálogo personalizados guardados en este navegador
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

      <PresentationExportModal
        isOpen={isPresentationModalOpen}
        onClose={() => setIsPresentationModalOpen(false)}
        ranked={ranked}
        onConnectGoogle={connectGoogleWorkspace}
        onNotify={(type, text) => showToast(type, text)}
      />

      <IdeaChatPanel
        isOpen={isChatOpen}
        idea={chatIdeaId ? ideas.find((idea) => idea.id === chatIdeaId) ?? null : null}
        onClose={() => setIsChatOpen(false)}
        onSendMessage={handleChatMessage}
        onAddDraft={handleAddChatDraft}
      />

      {isUsageGuideOpen && (
        <UsageGuideTour
          memberName={
            TEAM_PROFILES.find((profile) => profile.id === authenticatedUser.memberId)?.shortLabel ??
            'Miembro'
          }
          onComplete={() => {
            const key = `tfm_unie_usage_guide_v1_${authenticatedUser.memberId}`;
            window.localStorage.setItem(key, 'completed');
            setIsUsageGuideOpen(false);
          }}
        />
      )}
    </div>
  );
}
