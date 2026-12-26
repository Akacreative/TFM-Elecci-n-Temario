import type { IdeaItem, ObjectiveEvidence } from '../types';

const EVIDENCE: Array<{
  titles: string[];
  evidence: ObjectiveEvidence;
}> = [
  {
    titles: ['Profit Leaks en e-commerce (Olist)'],
    evidence: { datos: 18, metodo: 11, impacto: 10, viabilidad: 14, alcance: 8, originalidad: 6, externa: 91 },
  },
  {
    titles: ['Analítica predictiva logística (Olist)', 'Analítica predictiva logística en e-commerce (Olist)'],
    evidence: { datos: 18, metodo: 13, impacto: 9, viabilidad: 14, alcance: 9, originalidad: 6, externa: 89 },
  },
  {
    titles: ['Forecasting e inventario (M5)', 'Forecasting y optimización de inventario (M5)'],
    evidence: { datos: 17, metodo: 13, impacto: 11, viabilidad: 12, alcance: 8, originalidad: 5, externa: 84 },
  },
  {
    titles: ['Pricing dinámico y protección de margen (M5 + REData)', 'Pricing dinámico y protección de margen ante shocks de costes'],
    evidence: { datos: 12, metodo: 10, impacto: 10, viabilidad: 10, alcance: 6, originalidad: 8, externa: 85 },
  },
  {
    titles: ['Pricing y ocupación alquiler turístico (Inside Airbnb)', 'Pricing dinámico y elasticidad en alquiler turístico de Madrid'],
    evidence: { datos: 15, metodo: 8, impacto: 11, viabilidad: 11, alcance: 7, originalidad: 8, externa: null },
  },
  {
    titles: ['Radar de mercados de exportación', 'Radar de mercados de exportación para pymes españolas'],
    evidence: { datos: 17, metodo: 13, impacto: 12, viabilidad: 11, alcance: 7, originalidad: 6, externa: null },
  },
  {
    titles: ['Precio eléctrico y consumo de una pyme', 'Predicción del precio eléctrico y planificación de consumo pyme'],
    evidence: { datos: 16, metodo: 11, impacto: 9, viabilidad: 12, alcance: 8, originalidad: 6, externa: 75 },
  },
  {
    titles: ['Inteligencia de clientes (Olist)', 'Inteligencia de clientes: valor, segmentos y satisfacción (Olist)'],
    evidence: { datos: 14, metodo: 10, impacto: 8, viabilidad: 14, alcance: 9, originalidad: 4, externa: 72 },
  },
  {
    titles: ['Scoring de riesgo de impago', 'Scoring de riesgo de impago explicable (scorecard)'],
    evidence: { datos: 16, metodo: 13, impacto: 12, viabilidad: 13, alcance: 9, originalidad: 6, externa: 64 },
  },
  {
    titles: ['Auditoría de sesgo y coste (AI Act)', 'Auditoría cuantitativa de sesgo, riesgo y coste (AI Act)'],
    evidence: { datos: 12, metodo: 12, impacto: 11, viabilidad: 11, alcance: 8, originalidad: 8, externa: 67 },
  },
  {
    titles: ['Fraude con tarjeta (ULB)', 'Detección de fraude en pagos con tarjeta (ULB)'],
    evidence: { datos: 15, metodo: 9, impacto: 10, viabilidad: 14, alcance: 9, originalidad: 3, externa: 69 },
  },
  {
    titles: ['Valoración de jugadores de fútbol', 'Valoración de jugadores y detección de infravalorados (scouting)'],
    evidence: { datos: 15, metodo: 10, impacto: 7, viabilidad: 12, alcance: 8, originalidad: 5, externa: null },
  },
  {
    titles: ['Movilidad compartida', 'Predicción de demanda y capacidad en movilidad compartida'],
    evidence: { datos: 14, metodo: 11, impacto: 7, viabilidad: 13, alcance: 8, originalidad: 4, externa: 73 },
  },
  {
    titles: ['Mantenimiento predictivo / Industria 4.0', 'Industria 4.0: mantenimiento predictivo y calidad con caso económico'],
    evidence: { datos: 11, metodo: 9, impacto: 8, viabilidad: 14, alcance: 8, originalidad: 5, externa: 77 },
  },
  {
    titles: ['Precios del café y aprovisionamiento', 'Previsión de precios y aprovisionamiento del café'],
    evidence: { datos: 12, metodo: 9, impacto: 6, viabilidad: 11, alcance: 7, originalidad: 6, externa: 70 },
  },
  {
    titles: ['Gemelo digital financiero-operativo para pymes', 'Digital Twin financiero-operativo para pymes (Monte Carlo)'],
    evidence: { datos: 5, metodo: 10, impacto: 10, viabilidad: 9, alcance: 5, originalidad: 8, externa: 78 },
  },
  {
    titles: ['Radar de competencias laborales', 'Radar de competencias del mercado laboral de datos en España'],
    evidence: { datos: 7, metodo: 10, impacto: 8, viabilidad: 9, alcance: 6, originalidad: 7, externa: null },
  },
  {
    titles: ['NLP con reseñas (Yelp)', 'NLP y análisis de opiniones de clientes (Yelp)'],
    evidence: { datos: 13, metodo: 9, impacto: 6, viabilidad: 9, alcance: 7, originalidad: 5, externa: 61 },
  },
];

function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BY_TITLE = new Map(
  EVIDENCE.flatMap(({ titles, evidence }) =>
    titles.map((title) => [normalizeTitle(title), evidence] as const)
  )
);

export function getObjectiveEvidence(idea: IdeaItem): ObjectiveEvidence | null {
  return BY_TITLE.get(normalizeTitle(idea.title)) ?? null;
}

export function getObjectiveScore(
  idea: IdeaItem
): { score: number | null; evidence: ObjectiveEvidence | null; externallyEvaluated: boolean } {
  const evidence = getObjectiveEvidence(idea);
  if (!evidence) {
    return {
      score: idea.referenceScore ?? null,
      evidence: null,
      externallyEvaluated: false,
    };
  }

  const ownScore =
    ((evidence.datos +
      evidence.metodo +
      evidence.impacto +
      evidence.viabilidad +
      evidence.alcance +
      evidence.originalidad) /
      85) *
    100;
  const score =
    evidence.externa === null
      ? ownScore
      : 0.6 * ownScore + 0.4 * evidence.externa;
  return { score, evidence, externallyEvaluated: evidence.externa !== null };
}

export function getIdeaFamily(idea: IdeaItem): string {
  const title = normalizeTitle(idea.title);
  if (/olist/.test(title) || /olist/.test(normalizeTitle(idea.dataset))) return 'Olist';
  if (
    /forecasting|inventario/.test(title) &&
    /m5/.test(`${title} ${normalizeTitle(idea.dataset)}`)
  ) {
    return 'M5';
  }
  if (
    /pricing dinamico y proteccion de margen/.test(title) &&
    /m5|redata/.test(`${title} ${normalizeTitle(idea.dataset)}`)
  ) {
    return 'M5';
  }
  return `Propuesta ${idea.code}`;
}

export function getIdeaPitch(idea: IdeaItem): string {
  return idea.overview?.trim() || idea.problemToSolve?.trim() || idea.dataset;
}
