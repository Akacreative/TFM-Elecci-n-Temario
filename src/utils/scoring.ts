import type {
  CriterionBreakdown,
  CriterionKey,
  IdeaItem,
  MemberContribution,
  MemberId,
  ScoredIdea,
  VetoType,
  VoterStats,
  VotesState,
  Weights,
} from '../types';

export const CRITERIA_ORDER: CriterionKey[] = [
  'interes',
  'negocio',
  'datos',
  'defensa',
  'tiempo',
];

export const MEMBER_IDS: MemberId[] = ['A', 'B', 'C'];

export const CRITERIA_LABELS: Record<CriterionKey, string> = {
  interes: 'Interés personal',
  negocio: 'Encaje salida profesional / negocio',
  datos: 'Fiabilidad y accesibilidad de datos',
  defensa: 'Defensa oral (10 min) y rigor',
  tiempo: 'Viabilidad de carga horaria',
};

export interface ScoringOptions {
  useZScore: boolean;
  consensusPenaltyMax?: number;
  vetoDataPenalty?: number;
  vetoGroupPenalty?: number;
}

export const DEFAULT_SCORING_OPTIONS: Required<ScoringOptions> = {
  useZScore: false,
  consensusPenaltyMax: 10,
  vetoDataPenalty: 12,
  vetoGroupPenalty: 10,
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function computePopulationStd(values: number[], mean: number): number {
  if (values.length <= 1) return 0;
  const variance =
    values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

export function normalizeWeights(weights: Weights): Record<CriterionKey, number> {
  const rawTotal = CRITERIA_ORDER.reduce(
    (sum, key) => sum + Math.max(0, Number(weights[key]) || 0),
    0
  );
  if (rawTotal <= 0) {
    return {
      interes: 0.2,
      negocio: 0.2,
      datos: 0.2,
      defensa: 0.2,
      tiempo: 0.2,
    };
  }
  return {
    interes: Math.max(0, Number(weights.interes) || 0) / rawTotal,
    negocio: Math.max(0, Number(weights.negocio) || 0) / rawTotal,
    datos: Math.max(0, Number(weights.datos) || 0) / rawTotal,
    defensa: Math.max(0, Number(weights.defensa) || 0) / rawTotal,
    tiempo: Math.max(0, Number(weights.tiempo) || 0) / rawTotal,
  };
}

/**
 * Calcula media y desviación estándar poblacional por votante
 * sobre todas sus puntuaciones válidas (1..5), para poder aplicar z-score
 * cuando se activa la corrección de sesgo entre votantes.
 */
export function computeVoterStats(ideas: IdeaItem[], votes: VotesState): Record<MemberId, VoterStats> {
  const stats = {} as Record<MemberId, VoterStats>;
  for (const memberId of MEMBER_IDS) {
    const allScores: number[] = [];
    for (const idea of ideas) {
      const vote = votes[idea.id]?.[memberId];
      if (!vote) continue;
      for (const key of CRITERIA_ORDER) {
        const val = vote.scores?.[key];
        if (typeof val === 'number' && val >= 1 && val <= 5) {
          allScores.push(val);
        }
      }
    }
    const mean =
      allScores.length > 0
        ? allScores.reduce((sum, val) => sum + val, 0) / allScores.length
        : 3;
    const stdDev = computePopulationStd(allScores, mean);
    stats[memberId] = {
      memberId,
      mean: round2(mean),
      stdDev: round2(stdDev),
      count: allScores.length,
    };
  }
  return stats;
}

/**
 * Mapea una puntuación bruta (1–5) mediante z-score de vuelta a escala [1, 5]
 * centrada en 3.0 con desviación objetivo 1.0, únicamente si hay dispersión suficiente.
 */
function applyZScoreNormalization(raw: number, voter: VoterStats): number {
  if (voter.count < 10 || voter.stdDev < 0.25) {
    return raw;
  }
  const z = (raw - voter.mean) / voter.stdDev;
  return round2(clamp(3 + z * 1.0, 1, 5));
}

function scoreTo100(valueOn1To5: number): number {
  // Escala lineal exacta: 1 -> 0, 3 -> 50, 5 -> 100
  return ((valueOn1To5 - 1) / 4) * 100;
}

/**
 * Algoritmo determinista y auditable de recálculo MCDA.
 * Completamente desacoplado de React y de Gemini.
 */
export function recalculateScores(
  ideas: IdeaItem[],
  votes: VotesState,
  weights: Weights,
  options: ScoringOptions = { useZScore: false }
): ScoredIdea[] {
  const cfg = {
    useZScore: options.useZScore,
    consensusPenaltyMax:
      options.consensusPenaltyMax ?? DEFAULT_SCORING_OPTIONS.consensusPenaltyMax,
    vetoDataPenalty: options.vetoDataPenalty ?? DEFAULT_SCORING_OPTIONS.vetoDataPenalty,
    vetoGroupPenalty:
      options.vetoGroupPenalty ?? DEFAULT_SCORING_OPTIONS.vetoGroupPenalty,
  };

  const normW = normalizeWeights(weights);
  const voterStats = computeVoterStats(ideas, votes);

  const scored: ScoredIdea[] = ideas.map((idea) => {
    const ideaVotes = votes[idea.id] || {};
    const criteriaBreakdown: CriterionBreakdown[] = [];
    const dispersionValues: number[] = [];

    let voteSlotsFilled = 0;
    const totalVoteSlots = MEMBER_IDS.length * CRITERIA_ORDER.length;

    for (const key of CRITERIA_ORDER) {
      const rawScores: Record<MemberId, number | null> = { A: null, B: null, C: null };
      const effectiveScores: Record<MemberId, number | null> = { A: null, B: null, C: null };
      const activeEffectiveValues: number[] = [];

      for (const memberId of MEMBER_IDS) {
        const val = ideaVotes[memberId]?.scores?.[key];
        if (typeof val === 'number' && val >= 1 && val <= 5) {
          voteSlotsFilled += 1;
          rawScores[memberId] = val;
          const eff = cfg.useZScore
            ? applyZScoreNormalization(val, voterStats[memberId])
            : val;
          effectiveScores[memberId] = eff;
          activeEffectiveValues.push(eff);
        }
      }

      const meanScore =
        activeEffectiveValues.length > 0
          ? activeEffectiveValues.reduce((s, v) => s + v, 0) / activeEffectiveValues.length
          : 0;
      const stdDev =
        activeEffectiveValues.length > 1
          ? computePopulationStd(activeEffectiveValues, meanScore)
          : 0;

      if (activeEffectiveValues.length > 1) {
        dispersionValues.push(stdDev);
      }

      const weightedPoints =
        activeEffectiveValues.length > 0 ? scoreTo100(meanScore) * normW[key] : 0;

      criteriaBreakdown.push({
        key,
        label: CRITERIA_LABELS[key],
        normalizedWeight: round2(normW[key] * 100),
        rawScores,
        effectiveScores,
        meanScore: round2(meanScore),
        stdDev: round2(stdDev),
        weightedPoints: round2(weightedPoints),
      });
    }

    const memberContributions: MemberContribution[] = MEMBER_IDS.map((memberId) => {
      const vote = ideaVotes[memberId];
      let rawSum = 0;
      let effSum = 0;
      let weightCovered = 0;
      let complete = true;

      for (const key of CRITERIA_ORDER) {
        const val = vote?.scores?.[key];
        if (typeof val === 'number' && val >= 1 && val <= 5) {
          rawSum += scoreTo100(val) * normW[key];
          const eff = cfg.useZScore
            ? applyZScoreNormalization(val, voterStats[memberId])
            : val;
          effSum += scoreTo100(eff) * normW[key];
          weightCovered += normW[key];
        } else {
          complete = false;
        }
      }

      return {
        memberId,
        hasCompleteVote: complete,
        rawWeightedScore: weightCovered > 0 ? round2(rawSum / weightCovered) : null,
        effectiveWeightedScore: weightCovered > 0 ? round2(effSum / weightCovered) : null,
        veto: vote?.veto ?? 'ninguno',
        comment: vote?.comment ?? '',
        isEstimated: Boolean(vote?.isEstimated),
        confirmed: Boolean(vote?.confirmed),
      };
    });

    const baseScore = round2(
      criteriaBreakdown.reduce((acc, item) => acc + item.weightedPoints, 0)
    );

    // Máxima desviación estándar teórica para votos en [1, 5] con 3 votantes: ~1.89
    const MAX_EXPECTED_STD = 1.89;
    const avgDispersion =
      dispersionValues.length > 0
        ? dispersionValues.reduce((s, v) => s + v, 0) / dispersionValues.length
        : 0;

    const normalizedDispersion = clamp(avgDispersion / MAX_EXPECTED_STD, 0, 1);
    const consensusIndex = round2((1 - normalizedDispersion) * 100);
    const consensusPenalty =
      dispersionValues.length > 0
        ? round2(normalizedDispersion * cfg.consensusPenaltyMax)
        : 0;

    const activeVetos: Array<{
      memberId: MemberId;
      type: Exclude<VetoType, 'ninguno'>;
      comment: string;
    }> = [];
    let vetoPenalty = 0;

    for (const memberId of MEMBER_IDS) {
      const vote = ideaVotes[memberId];
      if (vote && vote.veto && vote.veto !== 'ninguno') {
        activeVetos.push({
          memberId,
          type: vote.veto,
          comment: vote.comment || '',
        });
        vetoPenalty +=
          vote.veto === 'riesgo_datos' ? cfg.vetoDataPenalty : cfg.vetoGroupPenalty;
      }
    }

    const voteCoverage = round2((voteSlotsFilled / totalVoteSlots) * 100);
    const finalScore =
      voteSlotsFilled === 0
        ? 0
        : round2(clamp(baseScore - consensusPenalty - vetoPenalty, 0, 100));

    const formulaSteps: string[] = [
      `1. Peso de cada criterio (suman 100%): ${CRITERIA_ORDER.map((k) => `${CRITERIA_LABELS[k]} ${round2(normW[k] * 100)}%`).join(' · ')}.`,
      cfg.useZScore
        ? `2. Ajuste entre votantes activo (z-score): se equilibran los votos de quien puntúa más alto o más bajo antes de pasarlos a escala 0–100.`
        : `2. Escala directa: cada nota de 1 a 5 se convierte a 0–100 (1 = 0 · 2 = 25 · 3 = 50 · 4 = 75 · 5 = 100).`,
      `3. Nota media ponderada (antes de restas): ${baseScore.toFixed(2)} sobre 100.`,
      `4. Acuerdo del equipo: ${consensusIndex.toFixed(0)}% (diferencia media ${avgDispersion.toFixed(2)} entre A, B y C) → se restan ${consensusPenalty.toFixed(2)} pts por desacuerdo (máximo posible: ${cfg.consensusPenaltyMax} pts).`,
      activeVetos.length > 0
        ? `5. Vetos activos (${activeVetos.length}): ${activeVetos
            .map(
              (v) =>
                `Miembro ${v.memberId} (${
                  v.type === 'riesgo_datos' ? 'fallo de datos: −12 pts' : 'no encaja: −10 pts'
                })`
            )
            .join(', ')} → se restan ${vetoPenalty.toFixed(2)} pts en total.`
        : `5. Vetos activos: ninguno (se restan 0.00 pts).`,
      `6. Nota final: ${baseScore.toFixed(2)} − ${consensusPenalty.toFixed(2)} − ${vetoPenalty.toFixed(2)} = ${finalScore.toFixed(2)} sobre 100 (siempre entre 0 y 100).`,
    ];

    return {
      idea,
      rank: 0,
      baseScore,
      consensusIndex,
      consensusPenalty,
      vetoPenalty,
      finalScore,
      avgDispersion: round2(avgDispersion),
      activeVetos,
      voteCoverage,
      hasRedFlag: activeVetos.length > 0,
      usedZScore: cfg.useZScore,
      criteriaBreakdown,
      memberContributions,
      voterStatsUsed: voterStats,
      formulaSteps,
    };
  });

  scored.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.baseScore !== a.baseScore) return b.baseScore - a.baseScore;
    return b.consensusIndex - a.consensusIndex;
  });

  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

export function getDataRiskLabel(level: 'verde' | 'ambar' | 'rojo'): string {
  if (level === 'verde') return 'Verde · Público estable';
  if (level === 'ambar') return 'Ámbar · Requiere cruce o anonimización';
  return 'Rojo · Permiso externo crítico';
}
