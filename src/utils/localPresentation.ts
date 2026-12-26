import type { ScoredIdea } from '../types';

const COLORS = {
  ink: '19212E',
  muted: '64748B',
  wine: '7C1D30',
  paper: 'F5F6F8',
  line: 'E2E8F0',
  white: 'FFFFFF',
};

type PresentationSlide = ReturnType<InstanceType<typeof import('pptxgenjs').default>['addSlide']>;

function displayText(value: string | undefined): string {
  return value?.trim() || 'No especificado.';
}

export async function createLocalPresentation(
  ideas: ScoredIdea[]
): Promise<{ blob: Blob; filename: string }> {
  if (ideas.length === 0) {
    throw new Error('Selecciona al menos una propuesta.');
  }

  const PptxGenJS = (await import('pptxgenjs')).default;
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Equipo TFM · UNIE Universidad';
  pptx.subject = 'Selección y análisis de propuestas de TFM';
  pptx.title = 'Propuestas de TFM · Analítica de Negocio';
  pptx.theme = {
    headFontFace: 'Aptos Display',
    bodyFontFace: 'Aptos',
  };

  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const totalSlides = ideas.length * 3 + 2;
  let page = 0;

  const addFooter = (slide: PresentationSlide) => {
    page += 1;
    slide.addText('UNIE · Máster Universitario en Analítica de Negocio', {
      x: 0.72,
      y: 7.12,
      w: 8.8,
      h: 0.18,
      fontFace: 'Aptos',
      fontSize: 8,
      color: COLORS.muted,
      margin: 0,
    });
    slide.addText(`${page} / ${totalSlides}`, {
      x: 11.6,
      y: 7.12,
      w: 1,
      h: 0.18,
      fontFace: 'Aptos',
      fontSize: 8,
      color: COLORS.muted,
      align: 'right',
      margin: 0,
    });
  };

  const addHeader = (
    slide: PresentationSlide,
    eyebrow: string,
    title: string,
    subtitle?: string
  ) => {
    slide.background = { color: COLORS.paper };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.1,
      line: { color: COLORS.wine, transparency: 100 },
      fill: { color: COLORS.wine },
    });
    slide.addText(eyebrow.toUpperCase(), {
      x: 0.72,
      y: 0.42,
      w: 11.9,
      h: 0.22,
      fontFace: 'Aptos',
      fontSize: 9,
      bold: true,
      charSpacing: 1,
      color: COLORS.wine,
      margin: 0,
    });
    slide.addText(title, {
      x: 0.72,
      y: 0.78,
      w: 11.9,
      h: 0.62,
      fontFace: 'Aptos Display',
      fontSize: 25,
      bold: true,
      color: COLORS.ink,
      margin: 0,
      fit: 'shrink',
      valign: 'middle',
    });
    if (subtitle) {
      slide.addText(subtitle, {
        x: 0.72,
        y: 1.42,
        w: 11.9,
        h: 0.3,
        fontFace: 'Aptos',
        fontSize: 11,
        color: COLORS.muted,
        margin: 0,
        fit: 'shrink',
      });
    }
    addFooter(slide);
  };

  const addCard = (
    slide: PresentationSlide,
    label: string,
    content: string,
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y,
      w,
      h,
      rectRadius: 0.08,
      line: { color: COLORS.line, width: 1 },
      fill: { color: COLORS.white },
    });
    slide.addText(label.toUpperCase(), {
      x: x + 0.2,
      y: y + 0.18,
      w: w - 0.4,
      h: 0.2,
      fontFace: 'Aptos',
      fontSize: 9,
      bold: true,
      charSpacing: 0.6,
      color: COLORS.wine,
      margin: 0,
      fit: 'shrink',
    });
    slide.addText(content, {
      x: x + 0.2,
      y: y + 0.5,
      w: w - 0.4,
      h: h - 0.68,
      fontFace: 'Aptos',
      fontSize: 12,
      color: COLORS.ink,
      margin: 0,
      breakLine: false,
      fit: 'shrink',
      valign: 'top',
      paraSpaceAfter: 5,
    });
  };

  const cover = pptx.addSlide();
  cover.background = { color: COLORS.wine };
  cover.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.18,
    h: 7.5,
    line: { color: 'D8A3AE', transparency: 100 },
    fill: { color: 'D8A3AE' },
  });
  cover.addText('UNIE UNIVERSIDAD  /  ANALÍTICA DE NEGOCIO', {
    x: 0.9,
    y: 1.2,
    w: 10.9,
    h: 0.3,
    fontFace: 'Aptos',
    fontSize: 11,
    bold: true,
    charSpacing: 1.4,
    color: 'F3DDE2',
    margin: 0,
  });
  cover.addText('Propuestas para\\nel Trabajo Fin de Máster', {
    x: 0.9,
    y: 2,
    w: 10.9,
    h: 1.8,
    fontFace: 'Aptos Display',
    fontSize: 34,
    bold: true,
    color: COLORS.white,
    margin: 0,
    fit: 'shrink',
    breakLine: false,
    valign: 'middle',
  });
  cover.addShape(pptx.ShapeType.line, {
    x: 0.9,
    y: 4.2,
    w: 1.2,
    h: 0,
    line: { color: 'D8A3AE', width: 2 },
  });
  cover.addText(
    `${ideas.length} propuesta${ideas.length === 1 ? '' : 's'} seleccionada${ideas.length === 1 ? '' : 's'} · Ranking y fichas de viabilidad`,
    {
      x: 0.9,
      y: 4.55,
      w: 10.9,
      h: 0.4,
      fontFace: 'Aptos',
      fontSize: 15,
      color: 'F3DDE2',
      margin: 0,
      fit: 'shrink',
    }
  );
  cover.addText(`Generada el ${today}`, {
    x: 0.9,
    y: 6.55,
    w: 10.9,
    h: 0.25,
    fontFace: 'Aptos',
    fontSize: 10,
    color: 'F3DDE2',
    margin: 0,
  });
  page += 1;

  const overview = pptx.addSlide();
  addHeader(
    overview,
    'Decisión del equipo',
    'Ranking de propuestas seleccionadas',
    'Puntuación final y consenso según la matriz de votación actual.'
  );
  ideas.forEach((scored, index) => {
    const y = 1.92 + index * 0.47;
    overview.addShape(pptx.ShapeType.rect, {
      x: 0.72,
      y,
      w: 11.9,
      h: 0.39,
      line: { color: COLORS.line, width: 0.5 },
      fill: { color: index === 0 ? 'F9EDF0' : COLORS.white },
    });
    overview.addText(`#${scored.rank}`, {
      x: 0.88,
      y: y + 0.08,
      w: 0.42,
      h: 0.2,
      fontFace: 'Aptos',
      fontSize: 10,
      bold: true,
      color: COLORS.wine,
      margin: 0,
    });
    overview.addText(scored.idea.title, {
      x: 1.42,
      y: y + 0.06,
      w: 7.25,
      h: 0.23,
      fontFace: 'Aptos',
      fontSize: 10,
      bold: index === 0,
      color: COLORS.ink,
      margin: 0,
      fit: 'shrink',
    });
    overview.addText(
      `${scored.finalScore.toFixed(1)}/100  ·  ${scored.consensusIndex.toFixed(0)}% consenso`,
      {
        x: 8.85,
        y: y + 0.07,
        w: 3.5,
        h: 0.22,
        fontFace: 'Aptos',
        fontSize: 9,
        bold: true,
        color: COLORS.wine,
        align: 'right',
        margin: 0,
        fit: 'shrink',
      }
    );
  });
  overview.addText(
    'El ranking refleja los votos y ponderaciones guardados al generar el archivo; puede cambiar cuando se actualicen.',
    {
      x: 0.75,
      y: Math.min(6.72, 2.03 + ideas.length * 0.47),
      w: 11.7,
      h: 0.22,
      fontFace: 'Aptos',
      fontSize: 8,
      italic: true,
      color: COLORS.muted,
      margin: 0,
      fit: 'shrink',
    }
  );

  ideas.forEach((scored) => {
    const idea = scored.idea;
    const proposal = pptx.addSlide();
    addHeader(
      proposal,
      `Propuesta #${scored.rank} · ${idea.sector}`,
      idea.title,
      idea.academicTitle
    );
    addCard(
      proposal,
      'Resumen de la oportunidad',
      displayText(idea.overview ?? idea.problemToSolve ?? idea.masterFit),
      0.72,
      1.9,
      11.9,
      1.42
    );
    addCard(
      proposal,
      'Hipótesis o pregunta de investigación',
      displayText(idea.hypothesis),
      0.72,
      3.58,
      5.82,
      2.75
    );
    addCard(
      proposal,
      'Preguntas para explorar',
      idea.interestingQuestions?.length
        ? idea.interestingQuestions.map((question) => `• ${question}`).join('\n')
        : 'No se han añadido preguntas complementarias.',
      6.8,
      3.58,
      5.82,
      2.75
    );

    const data = pptx.addSlide();
    addHeader(
      data,
      `Propuesta #${scored.rank} · datos y método`,
      'Datos, riesgo y enfoque analítico',
      `${scored.finalScore.toFixed(1)}/100 · ${scored.consensusIndex.toFixed(0)}% de consenso`
    );
    addCard(
      data,
      'Dataset y acceso',
      `${displayText(idea.dataset)}\n\n${displayText(idea.datasetNotes)}`,
      0.72,
      1.9,
      5.82,
      2.18
    );
    addCard(
      data,
      'Enfoque técnico',
      `${displayText(idea.stack)}\n\nKPI principal: ${displayText(idea.kpi)}`,
      6.8,
      1.9,
      5.82,
      2.18
    );
    addCard(
      data,
      `Riesgo de datos · ${idea.dataRisk}`,
      displayText(idea.dataRiskReason),
      0.72,
      4.35,
      11.9,
      1.98
    );

    const execution = pptx.addSlide();
    addHeader(
      execution,
      `Propuesta #${scored.rank} · ejecución`,
      'Equipo y plan de viabilidad'
    );
    const roleWidth = 3.78;
    addCard(execution, 'Aimane', displayText(idea.roleSplit.A), 0.72, 1.78, roleWidth, 1.58);
    addCard(execution, 'Stalin', displayText(idea.roleSplit.B), 4.78, 1.78, roleWidth, 1.58);
    addCard(
      execution,
      'José Antonio',
      displayText(idea.roleSplit.C),
      8.84,
      1.78,
      roleWidth,
      1.58
    );
    addCard(
      execution,
      'Limitaciones que deben considerarse',
      displayText(idea.limitations),
      0.72,
      3.72,
      5.82,
      2.5
    );
    addCard(
      execution,
      'Alternativa si el plan inicial no es viable',
      displayText(idea.planB),
      6.8,
      3.72,
      5.82,
      2.5
    );
  });

  const output = await pptx.write({ outputType: 'blob' });
  if (!(output instanceof Blob)) {
    throw new Error('No se pudo generar el archivo PowerPoint en este navegador.');
  }

  return { blob: output, filename: 'propuestas_tfm_unie.pptx' };
}
