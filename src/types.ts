export type MemberId = 'A' | 'B' | 'C';

export type CriterionKey =
  | 'interes'
  | 'negocio'
  | 'datos'
  | 'defensa'
  | 'tiempo';

export type DecisionScoreKey = 'interes' | 'confianza';
export type FavoriteLimit =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18;
export type DecisionMode = 'direct' | 'score';

export interface ObjectiveEvidence {
  datos: number;
  metodo: number;
  impacto: number;
  viabilidad: number;
  alcance: number;
  originalidad: number;
  externa: number | null;
}

export interface MemberDecision {
  started: boolean;
  favorites: string[];
  favoriteLimit: FavoriteLimit;
  decisionMode: DecisionMode;
  vetoes: Record<string, string>;
  scores: Record<string, { interes: number; confianza: number }>;
  phaseOneConfirmed: boolean;
  confirmed: boolean;
}

export interface TeamRecommendationVote {
  interes: number;
  confianza: number;
  method: DecisionMode;
  priority: number | null;
}

export interface TeamRecommendationCandidate {
  code: string;
  title: string;
  family: string;
  objective: number | null;
  teamPreference: number;
  finalScore: number;
  favoriteCount: number;
  votes: Record<MemberId, TeamRecommendationVote>;
}

export interface TeamRecommendationContext {
  g: number;
  candidates: TeamRecommendationCandidate[];
  vetoes: Array<{
    code: string;
    title: string;
    memberId: MemberId;
    reason: string;
  }>;
}

export interface DecisionProgress {
  memberId: MemberId;
  started: boolean;
  phaseOneConfirmed: boolean;
  confirmed: boolean;
}

export type DataRiskLevel = 'verde' | 'ambar' | 'rojo';

export type VetoType = 'ninguno' | 'riesgo_datos' | 'poco_atractivo';

export type IdeaOrigin = 'comparativa_14' | 'pdf_10_ideas' | 'propuesta_equipo';

export interface MemberProfile {
  id: MemberId;
  shortLabel: string;
  roleTitle: string;
  background: string;
  focus: string;
  constraints: string;
}

export interface CriterionMeta {
  key: CriterionKey;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface Weights {
  interes: number;
  negocio: number;
  datos: number;
  defensa: number;
  tiempo: number;
}

export interface WeightPreset {
  id: string;
  label: string;
  description: string;
  weights: Weights;
}

export interface IdeaItem {
  id: string;
  code: string;
  title: string;
  academicTitle: string;
  sector: string;
  origin: IdeaOrigin;
  recommendedShortlist?: boolean;
  referenceScore?: number | null;
  referenceLabel?: string;
  dataset: string;
  datasetNotes: string;
  sharedDatasetGroup?: string;
  dataRisk: DataRiskLevel;
  dataRiskReason: string;
  hypothesis: string;
  stack: string;
  kpi: string;
  roleSplit: {
    A: string;
    B: string;
    C: string;
  };
  limitations: string;
  planB: string;
  overview?: string;
  problemToSolve?: string;
  masterFit?: string;
  curiosity?: string;
  interestingQuestions?: string[];
  isCustom?: boolean;
}

export interface MemberVote {
  scores: Partial<Record<CriterionKey, number>>;
  veto: VetoType;
  comment: string;
  isEstimated?: boolean;
  confirmed?: boolean;
  updatedAt: string;
}

export type VotesState = Record<string, Record<MemberId, MemberVote>>;

export type PreselectionStatus = 'atrae' | 'neutral' | 'descartada';

export interface MemberPreselection {
  status: PreselectionStatus;
  favorita: boolean;
}

export type PreselectionsState = Record<
  MemberId,
  Record<string, MemberPreselection>
>;

export interface IdeaChatDraft {
  title: string;
  academicTitle: string;
  sector: string;
  dataset: string;
  datasetNotes: string;
  dataRisk: DataRiskLevel;
  dataRiskReason: string;
  hypothesis: string;
  stack: string;
  kpi: string;
  roleSplit: IdeaItem['roleSplit'];
  limitations: string;
  planB: string;
  overview: string;
}

export interface VoterStats {
  memberId: MemberId;
  mean: number;
  stdDev: number;
  count: number;
}

export interface CriterionBreakdown {
  key: CriterionKey;
  label: string;
  normalizedWeight: number;
  rawScores: Record<MemberId, number | null>;
  effectiveScores: Record<MemberId, number | null>;
  meanScore: number;
  stdDev: number;
  weightedPoints: number;
}

export interface MemberContribution {
  memberId: MemberId;
  hasCompleteVote: boolean;
  rawWeightedScore: number | null;
  effectiveWeightedScore: number | null;
  veto: VetoType;
  comment: string;
  isEstimated: boolean;
  confirmed: boolean;
}

export interface ScoredIdea {
  idea: IdeaItem;
  rank: number;
  baseScore: number;
  consensusIndex: number;
  consensusPenalty: number;
  vetoPenalty: number;
  finalScore: number;
  avgDispersion: number;
  activeVetos: Array<{ memberId: MemberId; type: Exclude<VetoType, 'ninguno'>; comment: string }>;
  voteCoverage: number;
  hasRedFlag: boolean;
  usedZScore: boolean;
  criteriaBreakdown: CriterionBreakdown[];
  memberContributions: MemberContribution[];
  voterStatsUsed: Record<MemberId, VoterStats>;
  formulaSteps: string[];
}

export interface DiagnosisResponse {
  resumen_ejecutivo: string;
  diagnostico_friccion: Array<{
    eje: string;
    perfiles_en_tension: string;
    evidencia: string;
    severidad: 'baja' | 'media' | 'alta';
  }>;
  propuestas_adaptacion: Array<{
    idea_id: string;
    titulo: string;
    diagnostico_alcance: string;
    reformulacion_academica: string;
    plan_b_dataset: string;
    reparto_sugerido: {
      miembro_a: string;
      miembro_b: string;
      miembro_c: string;
    };
  }>;
  preguntas_trampa_tribunal: Array<{
    idea_relacionada: string;
    pregunta: string;
    enfoque_respuesta: string;
  }>;
  sugerencia_pesos: {
    justificacion: string;
    pesos: Weights;
  } | null;
}

export interface ExportBundle {
  version: string;
  exportedAt: string;
  program: string;
  ideas: IdeaItem[];
  votes: VotesState;
  weights: Weights;
  useZScore: boolean;
  memberConfirmed: Record<MemberId, boolean>;
}
