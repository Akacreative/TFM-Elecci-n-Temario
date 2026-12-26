import type {
  IdeaItem,
  MemberId,
  ObjectiveEvidence,
  DecisionProgress,
  DecisionMode,
  FavoriteLimit,
} from '../types';
import { getIdeaFamily, getObjectiveScore } from '../data/objectiveEvidence';

export type FavoriteBallots = Record<
  MemberId,
  {
    favorites: string[];
    favoriteLimit: FavoriteLimit;
    decisionMode: DecisionMode;
    vetoes: Record<string, string>;
  }
>;

export type MemberScoreBallots = Record<
  MemberId,
  Record<string, { interes: number; confianza: number }>
>;

export interface RankedDecisionIdea {
  idea: IdeaItem;
  objective: number | null;
  evidence: ObjectiveEvidence | null;
  externallyEvaluated: boolean;
  preferenceByMember: Record<MemberId, number>;
  minimumPreference: number;
  averagePreference: number;
  teamPreference: number;
  finalScore: number;
  family: string;
  favoriteCount: number;
}

export interface DecisionCut {
  ideaIds: string[];
  favoriteCounts: Record<string, number>;
  vetoes: Array<{ ideaId: string; memberId: MemberId; reason: string }>;
  initialCount: number;
  rescueCount: number;
}

export const EMPTY_PROGRESS: Record<MemberId, DecisionProgress> = {
  A: { memberId: 'A', started: false, phaseOneConfirmed: false, confirmed: false },
  B: { memberId: 'B', started: false, phaseOneConfirmed: false, confirmed: false },
  C: { memberId: 'C', started: false, phaseOneConfirmed: false, confirmed: false },
};

function objectiveFor(idea: IdeaItem): number {
  return getObjectiveScore(idea).score ?? -1;
}

export function calculateDecisionCut(
  ideas: IdeaItem[],
  ballots: FavoriteBallots,
  rescuedIdeas: Record<string, MemberId>
): DecisionCut {
  const favoriteCounts: Record<string, number> = {};
  const vetoes: DecisionCut['vetoes'] = [];
  const vetoedIds = new Set<string>();

  for (const idea of ideas) favoriteCounts[idea.id] = 0;
  for (const memberId of ['A', 'B', 'C'] as const) {
    const ballot = ballots[memberId];
    if (!ballot) continue;
    for (const ideaId of ballot.favorites) {
      favoriteCounts[ideaId] = (favoriteCounts[ideaId] ?? 0) + 1;
    }
    for (const [ideaId, reason] of Object.entries(ballot.vetoes)) {
      vetoedIds.add(ideaId);
      vetoes.push({ ideaId, memberId, reason });
    }
  }

  const favoritePriority = (ideaId: string) =>
    (['A', 'B', 'C'] as const).reduce((total, memberId) => {
      const { favorites } = ballots[memberId];
      const rank = favorites.indexOf(ideaId);
      return total + (rank < 0 ? 0 : (100 * (favorites.length - rank)) / favorites.length);
    }, 0);
  const byFavoriteAndObjective = (left: IdeaItem, right: IdeaItem) =>
    (favoriteCounts[right.id] ?? 0) - (favoriteCounts[left.id] ?? 0) ||
    favoritePriority(right.id) - favoritePriority(left.id) ||
    objectiveFor(right) - objectiveFor(left) ||
    left.code.localeCompare(right.code, 'es', { numeric: true });

  const eligible = ideas.filter((idea) => !vetoedIds.has(idea.id));
  const everyoneChoseAllToScore = (['A', 'B', 'C'] as const).every(
    (memberId) =>
      ballots[memberId].decisionMode === 'score' &&
      ballots[memberId].favorites.length === ideas.length
  );
  let initial = everyoneChoseAllToScore
    ? eligible
    : eligible.filter((idea) => (favoriteCounts[idea.id] ?? 0) >= 2);
  if (!everyoneChoseAllToScore && initial.length > 8) {
    initial = [...initial].sort(byFavoriteAndObjective).slice(0, 8);
  } else if (!everyoneChoseAllToScore && initial.length < 5) {
    const included = new Set(initial.map((idea) => idea.id));
    const fill = eligible
      .filter((idea) => !included.has(idea.id))
      .sort(
        (left, right) =>
          (favoriteCounts[right.id] ?? 0) - (favoriteCounts[left.id] ?? 0) ||
          favoritePriority(right.id) - favoritePriority(left.id) ||
          objectiveFor(right) - objectiveFor(left) ||
          left.code.localeCompare(right.code, 'es', { numeric: true })
      );
    initial = [...initial, ...fill.slice(0, 5 - initial.length)];
  }

  const initialIds = new Set(initial.map((idea) => idea.id));
  const rescued = Object.keys(rescuedIdeas)
    .filter((ideaId) => !initialIds.has(ideaId) && !vetoedIds.has(ideaId))
    .filter((ideaId) => ideas.some((idea) => idea.id === ideaId));
  return {
    ideaIds: [...initialIds, ...rescued],
    favoriteCounts,
    vetoes,
    initialCount: initial.length,
    rescueCount: rescued.length,
  };
}

export function calculateDecisionRanking(
  ideas: IdeaItem[],
  ballots: MemberScoreBallots,
  favoriteBallots: FavoriteBallots,
  favoriteCounts: Record<string, number>,
  gPercent: number,
  vetoes: DecisionCut['vetoes']
): RankedDecisionIdea[] {
  const vetoedIds = new Set(vetoes.map((veto) => veto.ideaId));
  const groupWeight = Math.max(0, Math.min(100, gPercent)) / 100;
  return ideas
    .filter((idea) => !vetoedIds.has(idea.id))
    .flatMap((idea): RankedDecisionIdea[] => {
      const preferenceByMember = {} as Record<MemberId, number>;
      let allPreferencesAvailable = true;
      (['A', 'B', 'C'] as const).forEach((memberId) => {
        const memberBallot = favoriteBallots[memberId];
        if (memberBallot.decisionMode === 'direct') {
          const rank = memberBallot.favorites.indexOf(idea.id);
          preferenceByMember[memberId] =
            rank < 0
              ? 0
              : (100 * (memberBallot.favorites.length - rank)) /
                memberBallot.favorites.length;
          return;
        }
        const score = ballots[memberId]?.[idea.id];
        if (!score || score.interes < 1 || score.confianza < 1) {
          allPreferencesAvailable = false;
          return;
        }
        preferenceByMember[memberId] =
          ((((score.interes + score.confianza) / 2) - 1) / 4) * 100;
      });
      if (!allPreferencesAvailable) return [];
      const preferences = Object.values(preferenceByMember);
      const minimumPreference = Math.min(...preferences);
      const averagePreference =
        preferences.reduce((sum, score) => sum + score, 0) / preferences.length;
      const teamPreference = 0.5 * minimumPreference + 0.5 * averagePreference;
      const { score: objective, evidence, externallyEvaluated } =
        getObjectiveScore(idea);
      const finalScore =
        objective === null
          ? teamPreference
          : (1 - groupWeight) * objective + groupWeight * teamPreference;
      return [
        {
          idea,
          objective,
          evidence,
          externallyEvaluated,
          preferenceByMember,
          minimumPreference,
          averagePreference,
          teamPreference,
          finalScore,
          family: getIdeaFamily(idea),
          favoriteCount: favoriteCounts[idea.id] ?? 0,
        },
      ];
    })
    .sort(
      (left, right) =>
        right.finalScore - left.finalScore ||
        right.minimumPreference - left.minimumPreference ||
        right.averagePreference - left.averagePreference ||
        (right.objective ?? -1) - (left.objective ?? -1) ||
        left.idea.code.localeCompare(right.idea.code, 'es', { numeric: true })
    );
}

export function getTopThreeByFamily(
  ranked: RankedDecisionIdea[]
): RankedDecisionIdea[] {
  const selected: RankedDecisionIdea[] = [];
  const families = new Set<string>();
  for (const item of ranked) {
    if (families.has(item.family)) continue;
    families.add(item.family);
    selected.push(item);
    if (selected.length === 3) break;
  }
  return selected;
}

export function formatDecisionSummary(
  ranked: RankedDecisionIdea[],
  gPercent: number
): string {
  const top = getTopThreeByFamily(ranked);
  const lines = [
    'Propuesta de tema de TFM — Máster Universitario en Analítica de Negocio · UNIE',
    `Fecha: ${new Date().toLocaleDateString('es-ES')}`,
    `Peso compartido de preferencia (g): ${gPercent}%`,
    '',
    'Top 3 (máximo una propuesta por familia de datos):',
    ...top.map(
      (item, index) =>
        `${index + 1}. #${item.idea.code} ${item.idea.title} — ${item.finalScore.toFixed(1)}/100 · Familia: ${item.family}`
    ),
  ];
  return lines.join('\n');
}
