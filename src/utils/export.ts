import type {
  DiagnosisResponse,
  ExportBundle,
  IdeaItem,
  MemberId,
  ScoredIdea,
  VotesState,
  Weights,
} from '../types';
import { getDataRiskLabel, normalizeWeights } from './scoring';

export function buildExportBundle(params: {
  ideas: IdeaItem[];
  votes: VotesState;
  weights: Weights;
  useZScore: boolean;
  memberConfirmed: Record<MemberId, boolean>;
}): ExportBundle {
  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    program: 'Máster Universitario en Analítica de Negocio · UNIE Universidad',
    ideas: params.ideas,
    votes: params.votes,
    weights: params.weights,
    useZScore: params.useZScore,
    memberConfirmed: params.memberConfirmed,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateProposalMarkdown(params: {
  ranked: ScoredIdea[];
  weights: Weights;
  useZScore: boolean;
  memberConfirmed: Record<MemberId, boolean>;
  diagnosis: DiagnosisResponse | null;
}): string {
  const { ranked, weights, useZScore, memberConfirmed, diagnosis } = params;
  const top3 = ranked.slice(0, 3);
  const winner = top3[0];
  const normW = normalizeWeights(weights);
  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const confirmedStatus = (id: MemberId) =>
    memberConfirmed[id] ? 'Confirmado' : 'Pendiente de validar';

  const lines: string[] = [
    `# Propuesta de grupo y tema de TFM — 13 de enero de 2027`,
    ``,
    `**Programa:** Máster Universitario en Analítica de Negocio (UNIE Universidad, Madrid)`,
    `**Tutor coordinador:** José Luis Matarranz (\`joseluis.matarranz@universidadunie.com\`)`,
    `**Fecha de generación del acta:** ${today}`,
    `**Estado de votos del equipo:** Miembro A (${confirmedStatus('A')}) · Miembro B (${confirmedStatus('B')}) · Miembro C (${confirmedStatus('C')})`,
    ``,
    `> Nota de honestidad: Si algún miembro figura como "Pendiente de validar", sus puntuaciones provienen de la estimación inicial comparativa y deben confirmarse antes del envío definitivo.`,
    ``,
    `## 1. Configuración metodológica de la votación (MCDA)`,
    `- **Normalización z-score por votante:** ${useZScore ? 'Activada' : 'Desactivada (escala bruta 1–5)'}`,
    `- **Pesos aplicados (normalizados al 100%):**`,
    `  - Interés personal (w1): ${(normW.interes * 100).toFixed(1)}%`,
    `  - Encaje con salida profesional / negocio (w2): ${(normW.negocio * 100).toFixed(1)}%`,
    `  - Fiabilidad y accesibilidad de datos (w3): ${(normW.datos * 100).toFixed(1)}%`,
    `  - Defensa oral 10 min y rigor ante tribunal (w4): ${(normW.defensa * 100).toFixed(1)}%`,
    `  - Viabilidad de carga horaria (w5): ${(normW.tiempo * 100).toFixed(1)}%`,
    ``,
    `## 2. Ranking Top-3 para tutoría inicial`,
    ``,
    `| Pos. | Propuesta | Score Final | Base | Consenso | Vetos | Semáforo de datos |`,
    `| :--- | :--- | :---: | :---: | :---: | :---: | :--- |`,
    ...top3.map(
      (s) =>
        `| ${s.rank} | ${s.idea.title} | **${s.finalScore.toFixed(1)}** | ${s.baseScore.toFixed(1)} | ${s.consensusIndex.toFixed(0)}% | ${s.activeVetos.length} | ${getDataRiskLabel(s.idea.dataRisk)} |`
    ),
    ``,
  ];

  if (winner) {
    lines.push(
      `## 3. Ficha propuesta principal (#1: ${winner.idea.title})`,
      `**Título académico sugerido:**`,
      `> ${winner.idea.academicTitle}`,
      ``,
      `- **Sector / Dominio:** ${winner.idea.sector}`,
      `- **Hipótesis / pregunta de investigación:** ${winner.idea.hypothesis}`,
      `- **Dataset principal:** ${winner.idea.dataset}`,
      `- **Semáforo de riesgo de datos:** ${getDataRiskLabel(winner.idea.dataRisk)} — ${winner.idea.dataRiskReason}`,
      `- **Stack técnico previsto:** ${winner.idea.stack}`,
      `- **KPI económico principal:** ${winner.idea.kpi}`,
      ``
    );

    if (winner.idea.overview) {
      lines.push(`### En qué consiste`, winner.idea.overview, ``);
    }
    if (winner.idea.problemToSolve) {
      lines.push(`### Problema a resolver`, winner.idea.problemToSolve, ``);
    }
    if (winner.idea.masterFit) {
      lines.push(`### Adecuación al Máster UNIE`, winner.idea.masterFit, ``);
    }
    if (winner.idea.curiosity) {
      lines.push(`### Qué es lo curioso / Diferencial`, winner.idea.curiosity, ``);
    }
    if (winner.idea.interestingQuestions && winner.idea.interestingQuestions.length > 0) {
      lines.push(
        `### Curiosidades y cuestiones interesantes`,
        ...winner.idea.interestingQuestions.map((q) => `- ${q}`),
        ``
      );
    }

    lines.push(
      `### Reparto equilibrado de roles (defensa individual 10 + 10 min)`,
      `- **Miembro A (Ingeniería de Organización Industrial):** ${winner.idea.roleSplit.A}`,
      `- **Miembro B (Economista · ex-banca/fraude, proyecto cafetería):** ${winner.idea.roleSplit.B}`,
      `- **Miembro C (Economista · perfil e-commerce / Amazon):** ${winner.idea.roleSplit.C}`,
      ``,
      `### Limitaciones declaradas con honestidad y Plan B`,
      `- **Limitaciones:** ${winner.idea.limitations}`,
      `- **Plan B:** ${winner.idea.planB}`,
      ``
    );
  }

  lines.push(
    `## 4. Alternativas de respaldo (#2 y #3)`,
    ...top3.slice(1).flatMap((s) => [
      `### ${s.rank}.º ${s.idea.title} (${s.finalScore.toFixed(1)}/100)`,
      `- **Dataset:** ${s.idea.dataset} (${getDataRiskLabel(s.idea.dataRisk)})`,
      `- **Limitación principal:** ${s.idea.limitations}`,
      `- **Plan B:** ${s.idea.planB}`,
      ``,
    ])
  );

  if (diagnosis) {
    lines.push(
      `## 5. Diagnóstico de alineación y riesgos de tribunal (IA)`,
      diagnosis.resumen_ejecutivo,
      ``,
      `### Preguntas trampa previstas para la defensa individual`,
      ...diagnosis.preguntas_trampa_tribunal.map(
        (q) => `- **(${q.idea_relacionada})** ${q.pregunta}\n  - *Enfoque de respuesta:* ${q.enfoque_respuesta}`
      ),
      ``
    );
  }

  lines.push(
    `## 6. Preguntas clave para confirmar con el tutor coordinador (antes del 13 de enero)`,
    `- Confirmar formalmente que el grupo de 3 integrantes con una sola memoria y defensas individuales cumple la normativa vigente.`,
    `- Solicitar la rúbrica oficial de evaluación de las entregas parciales y del tribunal.`,
    `- Validar el dataset seleccionado (${winner?.idea.dataset || 'Pendiente de validar'}) y, si existiera uso de datos privados/empresariales, el procedimiento de anonimización y autorización escrita.`,
    ``,
    `## 7. Próximos hitos obligatorios (Plenaria 0 UNIE)`,
    `- **13 de enero de 2027:** Envío de grupos y propuesta de tema.`,
    `- **3 de febrero de 2027:** Entrega 0 — Inscripción individual obligatoria (Anexo 1) por cada uno de los 3 miembros.`,
    `- **19 de marzo / 16 de abril / 28 de abril de 2027:** Entregas parciales 1, 2 y 3 (obligatorias).`,
    `- **19 de mayo de 2027:** Depósito ordinario (todos los créditos y prácticas curriculares deben estar aprobados).`,
    `- **14–18 de junio de 2027:** Defensa presencial individual (10 min exposición + hasta 10 min preguntas ante tribunal de 3 profesores; el tutor no evalúa).`,
    ``
  );

  return lines.join('\n');
}

export function validateImportBundle(raw: unknown): {
  ok: true;
  bundle: ExportBundle;
} | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'El archivo JSON no tiene un objeto válido.' };
  }
  const obj = raw as Partial<ExportBundle>;
  if (!obj.votes || typeof obj.votes !== 'object') {
    return { ok: false, error: 'Falta el campo obligatorio "votes" en el JSON.' };
  }
  if (obj.ideas && !Array.isArray(obj.ideas)) {
    return { ok: false, error: 'El campo "ideas" debe ser una lista válida.' };
  }
  return {
    ok: true,
    bundle: {
      version: typeof obj.version === 'string' ? obj.version : '1.0',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      program:
        typeof obj.program === 'string'
          ? obj.program
          : 'Máster Universitario en Analítica de Negocio · UNIE Universidad',
      ideas: Array.isArray(obj.ideas) ? obj.ideas : [],
      votes: obj.votes as VotesState,
      weights: obj.weights ?? { interes: 20, negocio: 20, datos: 20, defensa: 20, tiempo: 20 },
      useZScore: Boolean(obj.useZScore),
      memberConfirmed: obj.memberConfirmed ?? { A: false, B: false, C: false },
    },
  };
}
