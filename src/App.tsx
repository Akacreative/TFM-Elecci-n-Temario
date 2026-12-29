import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { CatalogManager } from './components/CatalogManager';
import { IdeaChatPanel } from './components/IdeaChatPanel';
import { LoginScreen } from './components/LoginScreen';
import { PresentationExportModal } from './components/PresentationExportModal';
import { ProposalExportModal } from './components/ProposalExportModal';
import { ReferenceGuide } from './components/ReferenceGuide';
import { TeamDecisionFlow } from './components/TeamDecisionFlow';
import { TopBar, type NavTab } from './components/TopBar';
import { UsageGuideTour } from './components/UsageGuideTour';
import {
  DEFAULT_WEIGHTS,
  INITIAL_IDEAS,
  TEAM_PROFILES,
} from './data/initialData';
import { enrichIdeaWithDossier } from './data/ideaDossiers';
import { getObjectiveScore } from './data/objectiveEvidence';
import {
  createEmptyMemberDecision,
  getMemberIdToken,
  isPermissionDenied,
  loadDecisionProgress,
  loadOwnTeamDecision,
  loadRevealedTeamScores,
  loadSharedWorkspace,
  loadTeamFavoriteBallots,
  registerMember,
  restoreMemberSession,
  saveMemberDecision,
  saveSharedWorkspace,
  signInMember,
  signInWithGoogleMember,
  signOutMember,
  subscribeToDecisionProgress,
  subscribeToSharedWorkspace,
  type MemberSession,
  type SharedWorkspace,
} from './auth';
import type {
  DecisionProgress,
  IdeaChatDraft,
  IdeaItem,
  MemberDecision,
  MemberId,
  TeamRecommendationContext,
} from './types';
import { downloadTextFile } from './utils/export';
import {
  calculateDecisionCut,
  calculateDecisionRanking,
  EMPTY_PROGRESS,
  formatDecisionSummary,
  type FavoriteBallots,
  type MemberScoreBallots,
  type RankedDecisionIdea,
} from './utils/teamDecision';

interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

const INITIAL_WORKSPACE: SharedWorkspace = {
  ideas: INITIAL_IDEAS.map(enrichIdeaWithDossier),
  weights: DEFAULT_WEIGHTS,
  useZScore: false,
  g: 50,
  gUpdatedBy: null,
  gUpdatedAt: null,
  rescuedIdeas: {},
};

function isEveryMember(
  progress: Record<MemberId, DecisionProgress>,
  field: 'phaseOneConfirmed' | 'confirmed'
): boolean {
  return (['A', 'B', 'C'] as const).every((memberId) => progress[memberId][field]);
}

export default function App() {
  const [authenticatedUser, setAuthenticatedUser] = useState<MemberSession | null>(null);
  const [workspace, setWorkspace] = useState<SharedWorkspace>(INITIAL_WORKSPACE);
  const ideas = workspace.ideas;
  const [ownDecision, setOwnDecision] = useState<MemberDecision>(createEmptyMemberDecision);
  const [progress, setProgress] = useState<Record<MemberId, DecisionProgress>>(EMPTY_PROGRESS);
  const [remoteProgressRevision, setRemoteProgressRevision] = useState(0);
  const [teamFavorites, setTeamFavorites] = useState<FavoriteBallots | null>(null);
  const [revealedScores, setRevealedScores] = useState<MemberScoreBallots | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('turno');
  const [isPresentationModalOpen, setIsPresentationModalOpen] = useState(false);
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);
  const [isUsageGuideOpen, setIsUsageGuideOpen] = useState(false);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  const [isFirebaseAuthLoading, setIsFirebaseAuthLoading] = useState(true);
  const [remoteReady, setRemoteReady] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [remoteRetry, setRemoteRetry] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [chatIdeaId, setChatIdeaId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isDecisionLoading, setIsDecisionLoading] = useState(false);
  const [decisionLoadError, setDecisionLoadError] = useState<string | null>(null);
  const lastSavedWorkspace = useRef<string | null>(null);
  const lastSavedDecision = useRef<string | null>(null);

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
      })
      .catch((error: unknown) => {
        if (active) {
          setLoginNotice(
            error instanceof Error
              ? error.message
              : 'No se pudo restaurar la sesión de Firebase.'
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
    if (!authenticatedUser) {
      setIsRemoteLoading(false);
      setRemoteReady(false);
      setRemoteError(null);
      lastSavedWorkspace.current = null;
      lastSavedDecision.current = null;
      return;
    }

    let active = true;
    setIsRemoteLoading(true);
    setRemoteReady(false);
    setRemoteError(null);
    setDecisionLoadError(null);
    void (async () => {
      try {
        const fallback: SharedWorkspace = {
          ...INITIAL_WORKSPACE,
          ideas: workspace.ideas,
        };
        const loadedWorkspace = await loadSharedWorkspace(fallback);
        const normalizedWorkspace: SharedWorkspace = {
          ...loadedWorkspace,
          ideas: loadedWorkspace.ideas.map(enrichIdeaWithDossier),
        };
        const [decision, loadedProgress] = await Promise.all([
          loadOwnTeamDecision(authenticatedUser.memberId),
          loadDecisionProgress(),
        ]);
        if (!active) return;
        setWorkspace(normalizedWorkspace);
        setOwnDecision(decision);
        setProgress(loadedProgress);
        setRemoteProgressRevision((revision) => revision + 1);
        setTeamFavorites(null);
        setRevealedScores(null);
        lastSavedWorkspace.current = JSON.stringify(normalizedWorkspace);
        lastSavedDecision.current = JSON.stringify(decision);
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

  const sharedWorkspaceSignature = useMemo(
    () => JSON.stringify(workspace),
    [workspace]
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
    const timer = window.setTimeout(() => {
      saveSharedWorkspace(workspace)
        .then(() => {
          if (active) lastSavedWorkspace.current = sharedWorkspaceSignature;
        })
        .catch((error: unknown) => {
          if (active) {
            showToast(
              'error',
              error instanceof Error
                ? `No se guardaron los cambios compartidos: ${error.message}`
                : 'No se pudieron guardar los cambios compartidos.'
            );
          }
        });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authenticatedUser, remoteReady, sharedWorkspaceSignature, workspace]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady) return;
    let active = true;
    const unsubscribe = subscribeToSharedWorkspace(
      (remoteWorkspace) => {
        if (!active) return;
        const normalized: SharedWorkspace = {
          ...remoteWorkspace,
          ideas: remoteWorkspace.ideas.map(enrichIdeaWithDossier),
        };
        const signature = JSON.stringify(normalized);
        if (signature === sharedWorkspaceSignature) {
          lastSavedWorkspace.current = signature;
          return;
        }
        if (signature === lastSavedWorkspace.current) return;
        setWorkspace(normalized);
        lastSavedWorkspace.current = signature;
      },
      (error) => {
        if (active) showToast('error', `No se actualizó el catálogo compartido: ${error.message}`);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authenticatedUser, remoteReady, sharedWorkspaceSignature]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady) return;
    let active = true;
    const unsubscribe = subscribeToDecisionProgress(
      (remoteProgress) => {
        if (active) {
          setProgress(remoteProgress);
          setRemoteProgressRevision((revision) => revision + 1);
        }
      },
      (error) => {
        if (active) {
          setDecisionLoadError(`No se pudo sincronizar el estado del equipo: ${error.message}`);
        }
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authenticatedUser, remoteReady]);

  const allPhaseOneConfirmed = useMemo(
    () => isEveryMember(progress, 'phaseOneConfirmed'),
    [progress]
  );
  const allVotesConfirmed = useMemo(
    () => isEveryMember(progress, 'confirmed'),
    [progress]
  );
  const rankedDecision = useMemo(() => {
    if (!allVotesConfirmed || !teamFavorites || !revealedScores) return [];
    const cut = calculateDecisionCut(ideas, teamFavorites, workspace.rescuedIdeas);
    const roundIdeas = cut.ideaIds.flatMap((ideaId) => {
      const idea = ideas.find((item) => item.id === ideaId);
      return idea ? [idea] : [];
    });
    return calculateDecisionRanking(
      roundIdeas,
      revealedScores,
      teamFavorites,
      cut.favoriteCounts,
      workspace.g,
      cut.vetoes
    );
  }, [
    allVotesConfirmed,
    teamFavorites,
    revealedScores,
    ideas,
    workspace.rescuedIdeas,
    workspace.g,
  ]);
  const presentationIdeas = useMemo(() => {
    const rankedIds = new Set(rankedDecision.map((item) => item.idea.id));
    const remaining = ideas
      .filter((idea) => !rankedIds.has(idea.id))
      .sort(
        (left, right) =>
          (getObjectiveScore(right).score ?? -1) -
            (getObjectiveScore(left).score ?? -1) ||
          left.code.localeCompare(right.code, 'es', { numeric: true })
      );
    return [...rankedDecision.map((item) => item.idea), ...remaining];
  }, [rankedDecision, ideas]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady || !allPhaseOneConfirmed) {
      setTeamFavorites(null);
      return;
    }
    let active = true;
    setIsDecisionLoading(true);
    loadTeamFavoriteBallots()
      .then((ballots) => {
        if (active) {
          setTeamFavorites(ballots);
          setDecisionLoadError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setDecisionLoadError(
            error instanceof Error
              ? `No se pudo calcular el corte de favoritas: ${error.message}`
              : 'No se pudo calcular el corte de favoritas.'
          );
        }
      })
      .finally(() => {
        if (active) setIsDecisionLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authenticatedUser, remoteReady, allPhaseOneConfirmed, remoteProgressRevision]);

  useEffect(() => {
    if (!authenticatedUser || !remoteReady || !allVotesConfirmed) {
      setRevealedScores(null);
      return;
    }
    let active = true;
    setIsDecisionLoading(true);
    loadRevealedTeamScores()
      .then((scores) => {
        if (active) {
          setRevealedScores(scores);
          setDecisionLoadError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setDecisionLoadError(
            error instanceof Error
              ? `Los votos siguen protegidos por Firestore: ${error.message}`
              : 'No se pudieron revelar los votos confirmados.'
          );
        }
      })
      .finally(() => {
        if (active) setIsDecisionLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authenticatedUser, remoteReady, allVotesConfirmed, remoteProgressRevision]);

  const decisionSignature = useMemo(
    () => JSON.stringify(ownDecision),
    [ownDecision]
  );

  useEffect(() => {
    if (
      !authenticatedUser ||
      !remoteReady ||
      decisionSignature === lastSavedDecision.current
    ) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      saveMemberDecision(authenticatedUser, ownDecision, ideas.map((idea) => idea.id))
        .then(() => {
          if (active) {
            lastSavedDecision.current = decisionSignature;
            setDecisionLoadError(null);
          }
        })
        .catch((error: unknown) => {
          if (active) {
            setDecisionLoadError(
              isPermissionDenied(error)
                ? 'Para guardar la selección y el modo de decisión nuevos, el administrador debe publicar las reglas actualizadas de firestore.rules.'
                : error instanceof Error
                  ? `No se guardó tu votación: ${error.message}`
                  : 'No se pudo guardar tu votación.'
            );
          }
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [authenticatedUser, remoteReady, decisionSignature, ownDecision, ideas]);

  const updateDecision = (decision: MemberDecision) => {
    setOwnDecision(decision);
    setProgress((previous) => ({
      ...previous,
      [authenticatedUser!.memberId]: {
        memberId: authenticatedUser!.memberId,
        started: decision.started,
        phaseOneConfirmed: decision.phaseOneConfirmed,
        confirmed: decision.confirmed,
      },
    }));
  };

  const updateWeight = (value: number) => {
    if (!authenticatedUser) return;
    setWorkspace((previous) => ({
      ...previous,
      g: Math.max(0, Math.min(100, value)),
      gUpdatedBy: authenticatedUser.memberId,
      gUpdatedAt: new Date().toISOString(),
    }));
  };

  const saveIdea = (idea: IdeaItem, isNew: boolean) => {
    const original = INITIAL_IDEAS.find((item) => item.id === idea.id);
    const saved = enrichIdeaWithDossier({
      ...idea,
      ...(original
        ? { id: original.id, code: original.code, title: original.title, origin: original.origin }
        : {}),
    });
    setWorkspace((previous) => ({
      ...previous,
      ideas: isNew
        ? [...previous.ideas, saved]
        : previous.ideas.map((item) => item.id === saved.id ? saved : item),
    }));
    showToast('success', isNew ? `Propuesta «${saved.title}» añadida.` : `Ficha «${saved.title}» guardada.`);
  };

  const deleteIdea = (ideaId: string) => {
    setWorkspace((previous) => ({
      ...previous,
      ideas: previous.ideas.filter((idea) => idea.id !== ideaId),
    }));
    showToast('success', 'Propuesta del equipo eliminada del catálogo.');
  };

  const reorderIdea = (ideaId: string, direction: 'up' | 'down') => {
    setWorkspace((previous) => {
      const currentIndex = previous.ideas.findIndex((idea) => idea.id === ideaId);
      const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= previous.ideas.length) return previous;
      const nextIdeas = [...previous.ideas];
      [nextIdeas[currentIndex], nextIdeas[nextIndex]] = [nextIdeas[nextIndex], nextIdeas[currentIndex]];
      return { ...previous, ideas: nextIdeas };
    });
  };

  const rescueIdea = (ideaId: string) => {
    if (!authenticatedUser || ownDecision.confirmed) return;
    if (!ideas.some((idea) => idea.id === ideaId)) return;
    setWorkspace((previous) => ({
      ...previous,
      rescuedIdeas: {
        ...previous.rescuedIdeas,
        [ideaId]: authenticatedUser.memberId,
      },
    }));
    showToast('success', 'Propuesta rescatada; tendrás que puntuarla en la ronda.');
  };

  const exportOwnVotes = () => {
    if (!authenticatedUser) return;
    const profile = TEAM_PROFILES.find((item) => item.id === authenticatedUser.memberId);
    const memberName = profile?.shortLabel ?? authenticatedUser.memberId;
    const escapeCsvCell = (value: string | number | boolean) => {
      const text = String(value);
      const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replaceAll('"', '""')}"`;
    };
    const rows = [
      [
        'Miembro',
        'Fase de favoritas confirmada',
        'Voto final confirmado',
        'Código',
        'Propuesta',
        'Sector',
        'Semáforo de datos',
        'Método de decisión',
        'Prioridad en mi selección',
        'Interés (1–5)',
        'Confianza (1–5)',
        'Veto · motivo',
      ],
      ...ideas.map((idea) => {
        const score = ownDecision.scores[idea.id];
        return [
          memberName,
          ownDecision.phaseOneConfirmed ? 'Sí' : 'No',
          ownDecision.confirmed ? 'Sí' : 'No',
          `#${idea.code}`,
          idea.title,
          idea.sector,
          idea.dataRisk,
          ownDecision.decisionMode === 'direct' ? 'Decisión directa' : 'Puntuación',
          ownDecision.favorites.includes(idea.id)
            ? ownDecision.favorites.indexOf(idea.id) + 1
            : '',
          score?.interes ?? '',
          score?.confianza ?? '',
          ownDecision.vetoes[idea.id] ?? '',
        ];
      }),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(';')).join('\r\n')}`;
    downloadTextFile(
      `mis_votos_tfm_${authenticatedUser.memberId}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    showToast('success', 'Se descargó tu tabla de votos en CSV, compatible con Excel.');
  };

  const formatTutorText = (ranked: RankedDecisionIdea[] = rankedDecision) =>
    ranked.length
      ? formatDecisionSummary(ranked, workspace.g)
      : 'La decisión está en curso. El resultado se mostrará cuando Aimane, Stalin Jaramillo y José Antonio hayan confirmado sus votos.';
  const [tutorSummary, setTutorSummary] = useState(
    'La decisión está en curso. El resultado se mostrará cuando Aimane, Stalin Jaramillo y José Antonio hayan confirmado sus votos.'
  );

  const copyTutorSummary = async (ranked: RankedDecisionIdea[] = rankedDecision) => {
    const summary = formatTutorText(ranked);
    try {
      await navigator.clipboard.writeText(summary);
      showToast('success', 'Resumen en texto plano copiado para el tutor.');
    } catch (error) {
      showToast(
        'error',
        error instanceof Error
          ? `No se pudo copiar el resumen: ${error.message}`
          : 'El navegador no permitió copiar. Abre «Resumen 13 ene» para descargarlo.'
      );
    }
  };

  const openProposalSummary = () => {
    setTutorSummary(formatTutorText());
    setIsProposalModalOpen(true);
  };

  const handleLogin = async (email: string, password: string) => {
    const session = await signInMember(email, password);
    setLoginNotice(null);
    setAuthenticatedUser(session);
  };

  const handleRegister = async (email: string, password: string) => {
    await registerMember(email, password);
  };

  const handleGoogleLogin = async () => {
    const session = await signInWithGoogleMember();
    setLoginNotice(null);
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
      setActiveTab('turno');
      setOwnDecision(createEmptyMemberDecision());
      setProgress(EMPTY_PROGRESS);
      setRemoteProgressRevision(0);
      setTeamFavorites(null);
      setRevealedScores(null);
    }
  };

  const handleRetryRemote = () => setRemoteRetry((previous) => previous + 1);

  const openChat = (ideaId: string | null) => {
    setChatIdeaId(ideaId);
    setIsChatOpen(true);
  };

  const handleAddChatDraft = (draft: IdeaChatDraft) => {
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
    saveIdea(newIdea, true);
    setActiveTab('catalogo');
  };

  const sendChatMessage = async (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    ideaId: string | null,
    teamDecision?: TeamRecommendationContext
  ) => {
    const token = await getMemberIdToken();
    const idea = ideaId ? ideas.find((item) => item.id === ideaId) : undefined;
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
        ...(teamDecision ? { teamDecision } : {}),
      }),
    });
    let data: { answer?: string; ideaDraft?: IdeaChatDraft | null; error?: string };
    try {
      data = JSON.parse(await response.text()) as typeof data;
    } catch {
      throw new Error(
        response.ok
          ? 'El servidor del chat devolvió una respuesta no válida.'
          : `El servidor del chat no está disponible (HTTP ${response.status}). Inténtalo de nuevo más tarde.`
      );
    }
    if (!response.ok) throw new Error(data.error || 'No se pudo obtener una respuesta del chat.');
    if (!data.answer) throw new Error('El chat devolvió una respuesta vacía.');
    return { answer: data.answer, ideaDraft: data.ideaDraft ?? null };
  };

  const importIdeaWithAI = async (text: string) => {
    const result = await sendChatMessage(
      `Convierte este texto en una propuesta nueva completa para el catálogo. Interpreta lo que venga, rellena campos faltantes de forma prudente, distingue datos públicos de permisos, y devuelve ideaDraft. Texto original:\n\n${text}`,
      [],
      null
    );
    return result.ideaDraft;
  };
  const handleChatMessage = (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ) => sendChatMessage(message, history, chatIdeaId);
  const requestTeamRecommendation = async (teamDecision: TeamRecommendationContext) => {
    if (!allVotesConfirmed) {
      throw new Error('La recomendación solo está disponible después de confirmar los tres votos.');
    }
    const { answer } = await sendChatMessage(
      'Recomienda el tema de TFM que mejor encaja con las puntuaciones confirmadas. Cita la evidencia individual y del equipo, señala desacuerdos relevantes y ofrece una alternativa solo si procede.',
      [],
      null,
      teamDecision
    );
    return answer;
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
    return <LoginScreen onLogin={handleLogin} onRegister={handleRegister} onGoogleLogin={handleGoogleLogin} notice={loginNotice} />;
  }

  if (remoteError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-10">
        <section className="w-full max-w-lg rounded-xl border border-rose-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-slate-950">No se cargaron los datos del equipo</h1>
          <p role="alert" className="mt-2 text-sm leading-6 text-rose-800">{remoteError}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={handleRetryRemote} className="rounded-md bg-[#7C1D30] px-4 py-2 text-sm font-medium text-white">Reintentar</button>
            <button type="button" onClick={() => void handleLogout()} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cerrar sesión</button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="app-canvas min-h-screen text-slate-900">
      <TopBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenProposalModal={openProposalSummary}
        onCopyTutorSummary={() => void copyTutorSummary()}
        onExportOwnVotes={exportOwnVotes}
        onOpenUsageGuide={() => setIsUsageGuideOpen(true)}
        userName={TEAM_PROFILES.find((profile) => profile.id === authenticatedUser.memberId)?.shortLabel ?? 'Miembro'}
        onLogout={() => void handleLogout()}
      />

      {toast && (
        <div className="mx-auto max-w-[1440px] px-3.5 pt-3 sm:px-6 sm:pt-4 lg:px-8">
          <div role="status" aria-live="polite" className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-xs sm:px-4 sm:text-sm ${toast.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" /> : <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />}
              <span>{toast.text}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} aria-label="Cerrar notificación" className="flex min-h-9 min-w-9 items-center justify-center rounded text-current/70 hover:bg-black/5">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="relative z-10 mx-auto max-w-[1600px] px-3.5 py-5 sm:px-6 sm:py-8 lg:px-8">
        {decisionLoadError && (
          <p role="alert" className="mx-auto mb-4 max-w-4xl rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            {decisionLoadError}
          </p>
        )}
        {isDecisionLoading && (
          <p className="mx-auto mb-3 max-w-4xl text-xs text-slate-500" role="status">Sincronizando el estado seguro de las votaciones…</p>
        )}
        {activeTab === 'turno' && (
          <TeamDecisionFlow
            ideas={ideas}
            currentMember={authenticatedUser.memberId}
            ownDecision={ownDecision}
            progress={progress}
            teamFavorites={teamFavorites}
            revealedScores={revealedScores}
            rescuedIdeas={workspace.rescuedIdeas}
            g={workspace.g}
            gUpdatedBy={workspace.gUpdatedBy}
            onChangeG={updateWeight}
            onUpdateDecision={updateDecision}
            onRescue={rescueIdea}
            onExportOwnVotes={exportOwnVotes}
            onCopyTutorSummary={(ranked) => {
              const summary = formatTutorText(ranked);
              setTutorSummary(summary);
              void copyTutorSummary(ranked);
            }}
            onOpenCatalog={() => setActiveTab('catalogo')}
            onOpenChat={(id) => openChat(id)}
            onOpenPresentation={() => setIsPresentationModalOpen(true)}
            onRequestRecommendation={requestTeamRecommendation}
          />
        )}
        {activeTab === 'catalogo' && (
          <CatalogManager
            ideas={ideas}
            onSaveIdea={saveIdea}
            onDeleteIdea={deleteIdea}
            onReorderIdea={reorderIdea}
            onImportWithAI={importIdeaWithAI}
            onOpenDetail={() => setActiveTab('catalogo')}
            onOpenChat={openChat}
            onOpenPresentation={() => setIsPresentationModalOpen(true)}
          />
        )}
        {activeTab === 'guia' && <ReferenceGuide />}
      </main>

      <footer className="mt-8 border-t border-slate-200/80 bg-white/75 pb-24 backdrop-blur md:mt-12 xl:pb-0">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-1 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>Máster Universitario en Analítica de Negocio · UNIE Universidad</span>
          <span>Decisiones y catálogo guardados en la base compartida del equipo</span>
        </div>
      </footer>

      <ProposalExportModal
        isOpen={isProposalModalOpen}
        onClose={() => setIsProposalModalOpen(false)}
        summary={tutorSummary}
      />
      <PresentationExportModal
        isOpen={isPresentationModalOpen}
        onClose={() => setIsPresentationModalOpen(false)}
        ideas={presentationIdeas}
        onNotify={showToast}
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
          memberName={TEAM_PROFILES.find((profile) => profile.id === authenticatedUser.memberId)?.shortLabel ?? 'Miembro'}
          onComplete={() => setIsUsageGuideOpen(false)}
        />
      )}
    </div>
  );
}
