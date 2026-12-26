import { GoogleGenAI } from '@google/genai';
import type {
  IdeaChatDraft,
  IdeaItem,
  MemberId,
  TeamRecommendationContext,
  TeamRecommendationVote,
} from '../types';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface IdeaChatRequest {
  message?: unknown;
  history?: unknown;
  idea?: unknown;
  catalog?: unknown;
  teamDecision?: unknown;
}

interface IdeaChatResponse {
  answer?: string;
  ideaDraft?: IdeaChatDraft | null;
  error?: string;
}

interface IdentityLookupResponse {
  users?: Array<{
    localId?: string;
    email?: string;
    emailVerified?: boolean;
  }>;
}

const TEAM_MEMBERS: Record<MemberId, string> = {
  A: 'Aimane',
  B: 'Stalin Jaramillo',
  C: 'José Antonio',
};

const IDEA_DRAFT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    academicTitle: { type: 'STRING' },
    sector: { type: 'STRING' },
    dataset: { type: 'STRING' },
    datasetNotes: { type: 'STRING' },
    dataRisk: { type: 'STRING', enum: ['verde', 'ambar', 'rojo'] },
    dataRiskReason: { type: 'STRING' },
    hypothesis: { type: 'STRING' },
    stack: { type: 'STRING' },
    kpi: { type: 'STRING' },
    roleSplit: {
      type: 'OBJECT',
      properties: {
        A: { type: 'STRING' },
        B: { type: 'STRING' },
        C: { type: 'STRING' },
      },
      required: ['A', 'B', 'C'],
    },
    limitations: { type: 'STRING' },
    planB: { type: 'STRING' },
    overview: { type: 'STRING' },
  },
  required: [
    'title',
    'academicTitle',
    'sector',
    'dataset',
    'datasetNotes',
    'dataRisk',
    'dataRiskReason',
    'hypothesis',
    'stack',
    'kpi',
    'roleSplit',
    'limitations',
    'planB',
    'overview',
  ],
} as const;

const CHAT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    ideaDraft: {
      type: 'OBJECT',
      nullable: true,
      properties: IDEA_DRAFT_SCHEMA.properties,
      required: IDEA_DRAFT_SCHEMA.required,
    },
  },
  required: ['answer', 'ideaDraft'],
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return clean && clean.length <= maxLength ? clean : null;
}

function validateDraft(value: unknown): IdeaChatDraft | null {
  if (!isRecord(value) || !isRecord(value.roleSplit)) return null;
  const title = cleanText(value.title, 140);
  const academicTitle = cleanText(value.academicTitle, 240);
  const sector = cleanText(value.sector, 100);
  const dataset = cleanText(value.dataset, 180);
  const datasetNotes = cleanText(value.datasetNotes, 700);
  const dataRisk = value.dataRisk;
  const dataRiskReason = cleanText(value.dataRiskReason, 500);
  const hypothesis = cleanText(value.hypothesis, 700);
  const stack = cleanText(value.stack, 180);
  const kpi = cleanText(value.kpi, 500);
  const roleA = cleanText(value.roleSplit.A, 300);
  const roleB = cleanText(value.roleSplit.B, 300);
  const roleC = cleanText(value.roleSplit.C, 300);
  const limitations = cleanText(value.limitations, 500);
  const planB = cleanText(value.planB, 500);
  const overview = cleanText(value.overview, 700);

  if (
    !title ||
    !academicTitle ||
    !sector ||
    !dataset ||
    !datasetNotes ||
    !['verde', 'ambar', 'rojo'].includes(String(dataRisk)) ||
    !dataRiskReason ||
    !hypothesis ||
    !stack ||
    !kpi ||
    !roleA ||
    !roleB ||
    !roleC ||
    !limitations ||
    !planB ||
    !overview
  ) {
    return null;
  }

  return {
    title,
    academicTitle,
    sector,
    dataset,
    datasetNotes,
    dataRisk: dataRisk as IdeaItem['dataRisk'],
    dataRiskReason,
    hypothesis,
    stack,
    kpi,
    roleSplit: { A: roleA, B: roleB, C: roleC },
    limitations,
    planB,
    overview,
  };
}

async function authenticateMember(
  authorization: string | undefined
): Promise<{ memberId: MemberId } | null> {
  const idToken = authorization?.match(/^Bearer (.+)$/i)?.[1];
  const apiKey = process.env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (!idToken || !apiKey || !projectId) return null;

  const identityResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!identityResponse.ok) return null;
  const identity = (await identityResponse.json()) as IdentityLookupResponse;
  const user = identity.users?.[0];
  if (!user?.localId || !user.email || !user.emailVerified) return null;

  const profileResponse = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/memberProfiles/${encodeURIComponent(user.localId)}`,
    { headers: { Authorization: `Bearer ${idToken}` } }
  );
  if (!profileResponse.ok) return null;
  const profile = (await profileResponse.json()) as {
    fields?: { memberId?: { stringValue?: string } };
  };
  const memberId = profile.fields?.memberId?.stringValue;
  if (
    memberId !== 'A' &&
    memberId !== 'B' &&
    memberId !== 'C'
  ) {
    return null;
  }
  return { memberId };
}

function decodeHistory(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(-8)
    .flatMap((turn): ChatTurn[] => {
      if (!isRecord(turn) || (turn.role !== 'user' && turn.role !== 'assistant')) {
        return [];
      }
      const content = cleanText(turn.content, 1000);
      return content ? [{ role: turn.role, content }] : [];
    });
}

function decodeIdeaContext(value: unknown): Partial<IdeaItem> | null {
  if (!isRecord(value)) return null;
  const fields = [
    'code',
    'title',
    'academicTitle',
    'sector',
    'dataset',
    'datasetNotes',
    'hypothesis',
    'dataRiskReason',
    'limitations',
    'planB',
    'kpi',
    'overview',
  ] as const;
  const idea: Partial<IdeaItem> = {};
  for (const field of fields) {
    const text = cleanText(value[field], 500);
    if (text) idea[field] = text;
  }
  return idea;
}

function decodeCatalog(value: unknown): Array<Pick<IdeaItem, 'code' | 'title'>> {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 80).flatMap((idea) => {
    if (!isRecord(idea)) return [];
    const code = cleanText(idea.code, 40);
    const title = cleanText(idea.title, 140);
    return code && title ? [{ code, title }] : [];
  });
}

function decodeTeamDecision(value: unknown): TeamRecommendationContext | null {
  if (!isRecord(value) || !Array.isArray(value.candidates) || !Array.isArray(value.vetoes)) {
    return null;
  }
  const g = value.g;
  if (typeof g !== 'number' || !Number.isFinite(g) || g < 0 || g > 100) return null;
  if (value.candidates.length === 0 || value.candidates.length > 18 || value.vetoes.length > 3) {
    return null;
  }

  const candidates = value.candidates.flatMap((candidate): TeamRecommendationContext['candidates'] => {
    if (!isRecord(candidate) || !isRecord(candidate.votes)) return [];
    const code = cleanText(candidate.code, 40);
    const title = cleanText(candidate.title, 140);
    const family = cleanText(candidate.family, 100);
    const objective = candidate.objective;
    const teamPreference = candidate.teamPreference;
    const finalScore = candidate.finalScore;
    const favoriteCount = candidate.favoriteCount;
    const votes = {} as Record<MemberId, TeamRecommendationVote>;
    for (const memberId of ['A', 'B', 'C'] as const) {
      const vote = candidate.votes[memberId];
      if (!isRecord(vote)) return [];
      const { interes, confianza, method, priority } = vote;
      if (
        typeof interes !== 'number' || !Number.isInteger(interes) || interes < 1 || interes > 5 ||
        typeof confianza !== 'number' || !Number.isInteger(confianza) || confianza < 1 || confianza > 5 ||
        (method !== 'direct' && method !== 'score') ||
        (priority !== null &&
          (typeof priority !== 'number' || !Number.isInteger(priority) || priority < 1 || priority > 18))
      ) {
        return [];
      }
      votes[memberId] = { interes, confianza, method, priority };
    }
    if (
      !code || !title || !family ||
      (objective !== null &&
        (typeof objective !== 'number' || !Number.isFinite(objective) || objective < 0 || objective > 100)) ||
      typeof teamPreference !== 'number' || !Number.isFinite(teamPreference) ||
      teamPreference < 0 || teamPreference > 100 ||
      typeof finalScore !== 'number' || !Number.isFinite(finalScore) ||
      finalScore < 0 || finalScore > 100 ||
      typeof favoriteCount !== 'number' || !Number.isInteger(favoriteCount) ||
      favoriteCount < 0 || favoriteCount > 15
    ) {
      return [];
    }
    return [{
      code,
      title,
      family,
      objective,
      teamPreference,
      finalScore,
      favoriteCount,
      votes,
    }];
  });
  if (candidates.length !== value.candidates.length) return null;

  const vetoes = value.vetoes.flatMap((veto): TeamRecommendationContext['vetoes'] => {
    if (!isRecord(veto)) return [];
    const code = cleanText(veto.code, 40);
    const title = cleanText(veto.title, 140);
    const reason = cleanText(veto.reason, 500);
    const memberId = veto.memberId;
    return code && title && reason &&
      (memberId === 'A' || memberId === 'B' || memberId === 'C')
      ? [{ code, title, reason, memberId }]
      : [];
  });
  if (vetoes.length !== value.vetoes.length) return null;
  return { g, candidates, vetoes };
}

function errorResponse(error: unknown): { status: number; body: IdeaChatResponse } {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('429') || message.toLowerCase().includes('quota')) {
    return {
      status: 429,
      body: { error: 'Se alcanzó el límite temporal del servicio de IA. Inténtalo más tarde.' },
    };
  }
  if (isServiceUnavailable(error)) {
    return {
      status: 503,
      body: {
        error: 'Gemini está temporalmente saturado. Espera unos segundos y vuelve a intentarlo.',
      },
    };
  }
  console.error('Error en el chat de ideas:', message);
  return {
    status: 502,
    body: { error: 'No se pudo obtener una respuesta del asistente. Inténtalo de nuevo.' },
  };
}

function isServiceUnavailable(error: unknown): boolean {
  if (isRecord(error) && (error.status === 503 || error.code === 503)) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /"code"\s*:\s*503|"status"\s*:\s*"UNAVAILABLE"|high demand/i.test(message);
}

export async function handleIdeaChatRequest(
  body: IdeaChatRequest,
  authorization: string | undefined
): Promise<{ status: number; body: IdeaChatResponse }> {
  if (!isRecord(body)) {
    return { status: 400, body: { error: 'La solicitud del chat no tiene un formato válido.' } };
  }
  const message = cleanText(body.message, 1500);
  if (!message) {
    return { status: 400, body: { error: 'Escribe un mensaje de hasta 1500 caracteres.' } };
  }
  const teamDecision = body.teamDecision === undefined
    ? null
    : decodeTeamDecision(body.teamDecision);
  if (body.teamDecision !== undefined && !teamDecision) {
    return { status: 400, body: { error: 'Los datos de votación para la recomendación no son válidos.' } };
  }
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return {
      status: 503,
      body: { error: 'Falta configurar GEMINI_API_KEY en el entorno del servidor.' },
    };
  }

  let member: { memberId: MemberId } | null;
  try {
    member = await authenticateMember(authorization);
  } catch (error) {
    console.error('No se pudo verificar el acceso al chat:', error);
    return {
      status: 503,
      body: { error: 'No se pudo verificar tu sesión. Inténtalo de nuevo.' },
    };
  }
  if (!member) {
    return { status: 401, body: { error: 'Inicia sesión con una cuenta autorizada del equipo.' } };
  }

  const history = decodeHistory(body.history);
  const idea = decodeIdeaContext(body.idea);
  const catalog = decodeCatalog(body.catalog);
  const prompt = [
    'Eres un asesor de TFM para un equipo de tres estudiantes del Máster en Analítica de Negocio de UNIE.',
    'Responde en español, conciso, práctico y honesto. No inventes permisos, datos disponibles ni resultados.',
    `Hablas con ${TEAM_MEMBERS[member.memberId]}.`,
    idea
      ? `La conversación trata sobre esta propuesta: ${JSON.stringify(idea)}`
      : 'La conversación es general; ayuda a comparar temas, plantear preguntas y explorar nuevas ideas.',
    teamDecision
      ? `Catálogo actual: ${JSON.stringify(catalog)}`
      : `Catálogo actual (no repitas propuestas existentes): ${JSON.stringify(catalog)}`,
    ...(teamDecision
      ? [
          'El usuario pide una recomendación del equipo. Los miembros son A=Aimane, B=Stalin Jaramillo y C=José Antonio. Usa exclusivamente estas preferencias confirmadas y las métricas calculadas; no inventes preferencias. Un voto con method=direct se deriva del orden de selección (priority null indica no seleccionada) y no es una puntuación declarada; method=score sí contiene Interés y Confianza puntuados. Explica por qué encaja, señala cualquier desacuerdo y ofrece una alternativa solo si aporta valor. No cambies votos ni presentes la recomendación como decisión obligatoria.',
          `Datos confirmados de la decisión: ${JSON.stringify(teamDecision)}`,
        ]
      : []),
    'Si el usuario pide explícitamente formular una propuesta nueva para el catálogo, responde además con un borrador completo y viable en ideaDraft. Si no lo pide, ideaDraft debe ser null. El usuario tendrá que revisarlo y aprobarlo antes de añadirlo.',
    'Para ideas nuevas, distingue datos públicos de datos que requieren permiso; explica limitaciones y un Plan B. El reparto debe proponer tareas diferenciadas para A (Aimane), B (Stalin) y C (José Antonio).',
    'Devuelve exclusivamente el JSON del esquema solicitado.',
    '',
    'Conversación reciente:',
    ...history.map((turn) => `${turn.role === 'user' ? 'Usuario' : 'Asesor'}: ${turn.content}`),
    `Usuario: ${message}`,
  ].join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
    const request = {
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: CHAT_RESPONSE_SCHEMA,
        maxOutputTokens: 1400,
      },
    };
    const response = await ai.models.generateContent(request).catch(async (error: unknown) => {
      if (!isServiceUnavailable(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 800));
      return ai.models.generateContent(request);
    });
    const responseText = response.text?.trim();
    if (!responseText) {
      return { status: 502, body: { error: 'El asistente devolvió una respuesta vacía.' } };
    }
    const parsed: unknown = JSON.parse(responseText);
    if (!isRecord(parsed) || typeof parsed.answer !== 'string') {
      return { status: 502, body: { error: 'La respuesta del asistente no tiene el formato esperado.' } };
    }
    const ideaDraft =
      parsed.ideaDraft === null ? null : validateDraft(parsed.ideaDraft);
    if (parsed.ideaDraft !== null && !ideaDraft) {
      return {
        status: 502,
        body: { error: 'El asistente propuso una idea incompleta. Pídele que la reformule.' },
      };
    }
    return { status: 200, body: { answer: parsed.answer.slice(0, 3000), ideaDraft } };
  } catch (error) {
    return errorResponse(error);
  }
}
