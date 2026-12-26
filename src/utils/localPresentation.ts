import type { IdeaItem, ScoredIdea } from '../types';

const COLORS = {
  ink: '19212E',
  muted: '64748B',
  wine: '7C1D30',
  paper: 'F5F6F8',
  line: 'E2E8F0',
  white: 'FFFFFF',
  green: '15805D',
  amber: '9A6500',
  red: 'B42318',
};

type PhotoKey =
  | 'analytics'
  | 'ecommerce'
  | 'energy'
  | 'logistics'
  | 'retail'
  | 'team'
  | 'travel';

type PresentationSlide = ReturnType<InstanceType<typeof import('pptxgenjs').default>['addSlide']>;

const PHOTO_FILES: Record<PhotoKey, string> = {
  analytics: 'analytics.jpg',
  ecommerce: 'ecommerce.jpg',
  energy: 'energy.jpg',
  logistics: 'logistics.jpg',
  retail: 'retail.jpg',
  team: 'team.jpg',
  travel: 'travel.jpg',
};

const RISK_STYLES = {
  verde: { label: 'Bajo', color: COLORS.green },
  ambar: { label: 'Moderado', color: COLORS.amber },
  rojo: { label: 'Alto', color: COLORS.red },
} as const;

function photoForIdea(idea: IdeaItem): PhotoKey {
  const topic = `${idea.title} ${idea.sector}`
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/turismo|alquiler|movilidad/.test(topic)) return 'travel';
  if (/energia|electricidad|consumo electrico/.test(topic)) return 'energy';
  if (/logistica|supply chain|inventario|industria|export|comercio exterior/.test(topic)) {
    return 'logistics';
  }
  if (/retail|pricing|precio|aprovisionamiento/.test(topic)) return 'retail';
  if (/laboral|empleo|competencias|digital twin|pyme/.test(topic)) return 'team';
  if (/e-commerce|ecommerce|marketplace|cliente|fraude|fintech|banca|opiniones|yelp/.test(topic)) {
    return 'ecommerce';
  }
  return 'analytics';
}

function photosForIdea(idea: IdeaItem): {
  hero: PhotoKey;
  data: PhotoKey;
  execution: PhotoKey;
} {
  const hero = photoForIdea(idea);
  return {
    hero,
    data: hero === 'analytics' ? 'retail' : 'analytics',
    execution: hero === 'team' ? 'retail' : 'team',
  };
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return `image/jpeg;base64,${btoa(binary)}`;
}

async function loadPhoto(key: PhotoKey): Promise<string> {
  const baseUrl = import.meta.env?.BASE_URL ?? '/';
  const separator = baseUrl.endsWith('/') ? '' : '/';
  const url = `${baseUrl}${separator}images/presentation/${PHOTO_FILES[key]}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se pudo cargar la imagen de apoyo para la presentación (${response.status}).`);
  }
  return toBase64(new Uint8Array(await response.arrayBuffer()));
}

function displayText(value: string | undefined, fallback = 'No especificado.'): string {
  return value?.trim() || fallback;
}

function compactText(value: string | undefined, maxLength: number): string {
  const text = displayText(value);
  return text.length > maxLength
    ? `${text.slice(0, maxLength - 1).trimEnd()}…`
    : text;
}

function compactTitle(title: string): string {
  return title.length > 46 ? `${title.slice(0, 43).trimEnd()}…` : title;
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

  const ideaPhotos = ideas.map(({ idea }) => photosForIdea(idea));
  const photoKeys = [
    ...new Set<PhotoKey>([
      'analytics',
      ...ideaPhotos.flatMap(({ hero, data, execution }) => [hero, data, execution]),
    ]),
  ];
  const photos: Partial<Record<PhotoKey, string>> = {};
  await Promise.all(
    photoKeys.map(async (key) => {
      photos[key] = await loadPhoto(key);
    })
  );
  const getPhoto = (key: PhotoKey): string => {
    const photo = photos[key];
    if (!photo) {
      throw new Error(`No se pudo preparar la imagen de apoyo "${key}".`);
    }
    return photo;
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
      y: 7.13,
      w: 8.8,
      h: 0.16,
      fontFace: 'Aptos',
      fontSize: 8,
      color: COLORS.muted,
      margin: 0,
    });
    slide.addText(`${page} / ${totalSlides}`, {
      x: 11.6,
      y: 7.13,
      w: 1,
      h: 0.16,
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
    subtitle: string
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
      y: 0.38,
      w: 11.9,
      h: 0.2,
      fontFace: 'Aptos',
      fontSize: 9,
      bold: true,
      charSpacing: 1,
      color: COLORS.wine,
      margin: 0,
    });
    slide.addText(title, {
      x: 0.72,
      y: 0.72,
      w: 11.9,
      h: 0.7,
      fontFace: 'Aptos Display',
      fontSize: 21,
      bold: true,
      color: COLORS.ink,
      margin: 0,
      valign: 'middle',
      breakLine: false,
    });
    slide.addText(subtitle, {
      x: 0.72,
      y: 1.48,
      w: 11.9,
      h: 0.22,
      fontFace: 'Aptos',
      fontSize: 10,
      color: COLORS.muted,
      margin: 0,
    });
    addFooter(slide);
  };

  const addCard = (
    slide: PresentationSlide,
    label: string,
    content: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fontSize = 11
  ) => {
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y,
      w,
      h,
      line: { color: COLORS.line, width: 1 },
      fill: { color: COLORS.white },
    });
    slide.addText(label.toUpperCase(), {
      x: x + 0.18,
      y: y + 0.15,
      w: w - 0.36,
      h: 0.17,
      fontFace: 'Aptos',
      fontSize: 8.5,
      bold: true,
      charSpacing: 0.5,
      color: COLORS.wine,
      margin: 0,
    });
    slide.addText(content, {
      x: x + 0.18,
      y: y + 0.42,
      w: w - 0.36,
      h: h - 0.56,
      fontFace: 'Aptos',
      fontSize,
      color: COLORS.ink,
      margin: 0,
      valign: 'top',
      paraSpaceAfter: 4,
      breakLine: false,
    });
  };

  const addPhoto = (
    slide: PresentationSlide,
    data: string,
    altText: string,
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    slide.addImage({
      data,
      x,
      y,
      w,
      h,
      sizing: { type: 'cover', w, h },
      altText,
    });
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y: y + h - 0.3,
      w,
      h: 0.3,
      line: { color: '101828', transparency: 100 },
      fill: { color: '101828', transparency: 22 },
    });
    slide.addText('FOTOGRAFÍA ILUSTRATIVA · UNSPLASH', {
      x: x + 0.12,
      y: y + h - 0.21,
      w: w - 0.24,
      h: 0.12,
      fontFace: 'Aptos',
      fontSize: 7,
      bold: true,
      charSpacing: 0.5,
      color: COLORS.white,
      margin: 0,
    });
  };

  const addMetric = (
    slide: PresentationSlide,
    label: string,
    value: string,
    x: number,
    y: number,
    w: number,
    color: string
  ) => {
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y,
      w,
      h: 0.88,
      line: { color: COLORS.line, width: 1 },
      fill: { color: COLORS.white },
    });
    slide.addText(label.toUpperCase(), {
      x: x + 0.12,
      y: y + 0.13,
      w: w - 0.24,
      h: 0.14,
      fontFace: 'Aptos',
      fontSize: 7,
      bold: true,
      charSpacing: 0.35,
      color: COLORS.muted,
      margin: 0,
      align: 'center',
    });
    slide.addText(value, {
      x: x + 0.12,
      y: y + 0.36,
      w: w - 0.24,
      h: 0.28,
      fontFace: 'Aptos Display',
      fontSize: 16,
      bold: true,
      color,
      margin: 0,
      align: 'center',
    });
  };

  const cover = pptx.addSlide();
  cover.background = { color: COLORS.wine };
  addPhoto(cover, getPhoto('analytics'), 'Panel de analítica en una pantalla', 7.15, 0, 6.183, 7.5);
  cover.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 7.15,
    h: 7.5,
    line: { color: COLORS.wine, transparency: 100 },
    fill: { color: COLORS.wine },
  });
  cover.addText('UNIE UNIVERSIDAD  /  ANALÍTICA DE NEGOCIO', {
    x: 0.78,
    y: 1.1,
    w: 5.9,
    h: 0.28,
    fontFace: 'Aptos',
    fontSize: 10,
    bold: true,
    charSpacing: 1.25,
    color: 'F3DDE2',
    margin: 0,
  });
  cover.addText('Propuestas para\nel Trabajo Fin de Máster', {
    x: 0.78,
    y: 1.8,
    w: 5.85,
    h: 1.8,
    fontFace: 'Aptos Display',
    fontSize: 30,
    bold: true,
    color: COLORS.white,
    margin: 0,
    valign: 'middle',
    breakLine: false,
  });
  cover.addShape(pptx.ShapeType.line, {
    x: 0.8,
    y: 4,
    w: 1.15,
    h: 0,
    line: { color: 'D8A3AE', width: 2 },
  });
  cover.addText('Una decisión de equipo basada en datos', {
    x: 0.8,
    y: 4.27,
    w: 5.8,
    h: 0.34,
    fontFace: 'Aptos',
    fontSize: 14,
    color: 'F3DDE2',
    margin: 0,
  });
  addMetric(cover, 'Propuestas', String(ideas.length), 0.8, 5.15, 1.72, COLORS.wine);
  addMetric(cover, 'Equipo', '3 miembros', 2.68, 5.15, 1.72, COLORS.wine);
  addMetric(
    cover,
    'Mejor puntuación',
    `${ideas[0].finalScore.toFixed(1)}`,
    4.56,
    5.15,
    1.72,
    COLORS.wine
  );
  cover.addText(`Generada el ${today}`, {
    x: 0.8,
    y: 6.55,
    w: 5.9,
    h: 0.22,
    fontFace: 'Aptos',
    fontSize: 9,
    color: 'F3DDE2',
    margin: 0,
  });
  cover.addNotes('Fotografía ilustrativa de Unsplash; no representa datos ni resultados del equipo.');
  page += 1;

  const overview = pptx.addSlide();
  addHeader(
    overview,
    'Decisión del equipo',
    'Ranking de propuestas seleccionadas',
    'Puntuación final sobre 100 y nivel de consenso actual.'
  );
  overview.addText('PROPUESTA', {
    x: 0.82,
    y: 1.82,
    w: 3.8,
    h: 0.16,
    fontFace: 'Aptos',
    fontSize: 7.5,
    bold: true,
    charSpacing: 0.5,
    color: COLORS.muted,
    margin: 0,
  });
  overview.addText('PUNTUACIÓN FINAL', {
    x: 4.9,
    y: 1.82,
    w: 5.25,
    h: 0.16,
    fontFace: 'Aptos',
    fontSize: 7.5,
    bold: true,
    charSpacing: 0.5,
    color: COLORS.muted,
    margin: 0,
    align: 'center',
  });
  overview.addText('CONSENSO', {
    x: 11.2,
    y: 1.82,
    w: 1.3,
    h: 0.16,
    fontFace: 'Aptos',
    fontSize: 7.5,
    bold: true,
    charSpacing: 0.5,
    color: COLORS.muted,
    margin: 0,
    align: 'right',
  });
  ideas.forEach((scored, index) => {
    const y = 2.13 + index * 0.42;
    overview.addShape(pptx.ShapeType.rect, {
      x: 0.72,
      y,
      w: 11.9,
      h: 0.34,
      line: { color: COLORS.line, width: 0.5 },
      fill: { color: index === 0 ? 'F9EDF0' : COLORS.white },
    });
    overview.addText(String(scored.rank).padStart(2, '0'), {
      x: 0.85,
      y: y + 0.08,
      w: 0.35,
      h: 0.16,
      fontFace: 'Aptos',
      fontSize: 8.5,
      bold: true,
      color: COLORS.wine,
      margin: 0,
    });
    overview.addText(compactTitle(scored.idea.title), {
      x: 1.3,
      y: y + 0.07,
      w: 3.4,
      h: 0.2,
      fontFace: 'Aptos',
      fontSize: 8.5,
      bold: index === 0,
      color: COLORS.ink,
      margin: 0,
      breakLine: false,
    });
    overview.addShape(pptx.ShapeType.rect, {
      x: 4.9,
      y: y + 0.115,
      w: 4.95,
      h: 0.11,
      line: { color: 'E9EDF2', transparency: 100 },
      fill: { color: 'E9EDF2' },
    });
    overview.addShape(pptx.ShapeType.rect, {
      x: 4.9,
      y: y + 0.115,
      w: Math.max(0.05, 4.95 * Math.min(100, Math.max(0, scored.finalScore)) / 100),
      h: 0.11,
      line: { color: index === 0 ? COLORS.wine : '64748B', transparency: 100 },
      fill: { color: index === 0 ? COLORS.wine : '64748B' },
    });
    overview.addText(scored.finalScore.toFixed(1), {
      x: 10,
      y: y + 0.07,
      w: 0.72,
      h: 0.2,
      fontFace: 'Aptos',
      fontSize: 8.5,
      bold: true,
      color: COLORS.ink,
      align: 'right',
      margin: 0,
    });
    overview.addText(`${scored.consensusIndex.toFixed(0)}%`, {
      x: 11.25,
      y: y + 0.07,
      w: 1.1,
      h: 0.2,
      fontFace: 'Aptos',
      fontSize: 8.5,
      bold: true,
      color: COLORS.wine,
      align: 'right',
      margin: 0,
    });
  });
  overview.addText(
    'Los resultados corresponden a los votos y ponderaciones guardados al generar el archivo; pueden cambiar al actualizarse.',
    {
      x: 0.75,
      y: 6.62,
      w: 11.8,
      h: 0.22,
      fontFace: 'Aptos',
      fontSize: 8,
      italic: true,
      color: COLORS.muted,
      margin: 0,
    }
  );

  ideas.forEach((scored, index) => {
    const idea = scored.idea;
    const slidePhotos = ideaPhotos[index];
    const heroPhoto = getPhoto(slidePhotos.hero);
    const dataPhoto = getPhoto(slidePhotos.data);
    const executionPhoto = getPhoto(slidePhotos.execution);
    const risk = RISK_STYLES[idea.dataRisk];
    const keyQuestion = idea.interestingQuestions?.[0];
    const hypothesisContent = [
      compactText(idea.hypothesis, 220),
      ...(keyQuestion ? [`Pregunta guía: ${compactText(keyQuestion, 130)}`] : []),
    ].join('\n\n');

    const proposal = pptx.addSlide();
    addHeader(
      proposal,
      `Propuesta #${scored.rank} · ${idea.sector}`,
      idea.title,
      `Puntuación ${scored.finalScore.toFixed(1)}/100 · Consenso ${scored.consensusIndex.toFixed(0)}%`
    );
    addPhoto(
      proposal,
      heroPhoto,
      `Imagen ilustrativa relacionada con ${idea.sector}`,
      0.72,
      1.92,
      5.55,
      3.15
    );
    addMetric(
      proposal,
      'Puntuación final',
      `${scored.finalScore.toFixed(1)}/100`,
      0.72,
      5.32,
      1.72,
      COLORS.wine
    );
    addMetric(
      proposal,
      'Consenso',
      `${scored.consensusIndex.toFixed(0)}%`,
      2.64,
      5.32,
      1.72,
      COLORS.ink
    );
    addMetric(
      proposal,
      'Riesgo de datos',
      risk.label,
      4.56,
      5.32,
      1.72,
      risk.color
    );
    addCard(
      proposal,
      'Título académico',
      displayText(idea.academicTitle),
      6.55,
      1.92,
      6.05,
      1.34,
      10
    );
    addCard(
      proposal,
      'Oportunidad de negocio',
      compactText(idea.overview || idea.problemToSolve || idea.masterFit, 260),
      6.55,
      3.49,
      6.05,
      1.34,
      10.5
    );
    addCard(
      proposal,
      'Hipótesis · pregunta guía',
      hypothesisContent,
      6.55,
      5.06,
      6.05,
      1.45,
      9.5
    );
    proposal.addNotes(
      [
        'Fotografía ilustrativa de Unsplash; no representa datos ni resultados de la propuesta.',
        `Título académico: ${displayText(idea.academicTitle)}`,
        `Oportunidad: ${displayText(idea.overview || idea.problemToSolve || idea.masterFit)}`,
        `Hipótesis: ${displayText(idea.hypothesis)}`,
        'Preguntas para explorar:',
        ...(idea.interestingQuestions ?? []).map((question, index) => `${index + 1}. ${question}`),
      ].join('\n')
    );

    const data = pptx.addSlide();
    addHeader(
      data,
      `Propuesta #${scored.rank} · datos y método`,
      'De los datos a una decisión medible',
      'Disponibilidad, enfoque analítico e indicador principal.'
    );
    addCard(
      data,
      'Fuente de datos y acceso',
      `${displayText(idea.dataset)}\n\n${displayText(idea.datasetNotes)}`,
      0.72,
      1.92,
      5.82,
      2.52,
      10.5
    );
    addPhoto(
      data,
      dataPhoto,
      `Imagen ilustrativa sobre ${idea.sector}`,
      6.8,
      1.92,
      5.82,
      2.52
    );
    const metricY = 4.74;
    addCard(
      data,
      `Riesgo de datos · ${risk.label}`,
      displayText(idea.dataRiskReason),
      0.72,
      metricY,
      3.78,
      1.72,
      9.5
    );
    addCard(data, 'Stack técnico', displayText(idea.stack), 4.78, metricY, 3.78, 1.72, 9.5);
    addCard(data, 'KPI principal', displayText(idea.kpi), 8.84, metricY, 3.78, 1.72, 9.5);
    data.addShape(pptx.ShapeType.rect, {
      x: 0.72,
      y: metricY,
      w: 0.07,
      h: 1.72,
      line: { color: risk.color, transparency: 100 },
      fill: { color: risk.color },
    });
    data.addNotes(
      [
        'Fotografía ilustrativa de Unsplash; no representa datos ni resultados de la propuesta.',
        `Dataset: ${displayText(idea.dataset)}`,
        `Acceso a datos: ${displayText(idea.datasetNotes)}`,
        `Riesgo: ${displayText(idea.dataRiskReason)}`,
        `Stack: ${displayText(idea.stack)}`,
        `KPI: ${displayText(idea.kpi)}`,
      ].join('\n')
    );
    const execution = pptx.addSlide();
    addHeader(
      execution,
      `Propuesta #${scored.rank} · ejecución`,
      'Equipo y plan de viabilidad',
      'Responsabilidades, límites del análisis y alternativa de alcance.'
    );
    const roleWidth = 3.78;
    const roles = [
      { number: '01', name: 'Aimane', value: idea.roleSplit.A },
      { number: '02', name: 'Stalin', value: idea.roleSplit.B },
      { number: '03', name: 'José Antonio', value: idea.roleSplit.C },
    ];
    roles.forEach((role, index) => {
      const x = 0.72 + index * 4.06;
      execution.addShape(pptx.ShapeType.rect, {
        x,
        y: 1.92,
        w: roleWidth,
        h: 1.58,
        line: { color: COLORS.line, width: 1 },
        fill: { color: COLORS.white },
      });
      execution.addText(role.number, {
        x: x + 0.18,
        y: 2.1,
        w: 0.42,
        h: 0.22,
        fontFace: 'Aptos Display',
        fontSize: 12,
        bold: true,
        color: COLORS.wine,
        margin: 0,
      });
      execution.addText(role.name.toUpperCase(), {
        x: x + 0.72,
        y: 2.12,
        w: roleWidth - 0.9,
        h: 0.18,
        fontFace: 'Aptos',
        fontSize: 8.5,
        bold: true,
        charSpacing: 0.4,
        color: COLORS.muted,
        margin: 0,
      });
      execution.addText(displayText(role.value), {
        x: x + 0.18,
        y: 2.54,
        w: roleWidth - 0.36,
        h: 0.78,
        fontFace: 'Aptos',
        fontSize: 9.5,
        color: COLORS.ink,
        margin: 0,
        valign: 'top',
      });
    });
    addCard(
      execution,
      'Límites que deben explicarse',
      displayText(idea.limitations),
      0.72,
      3.83,
      4.1,
      2.65,
      9.5
    );
    addCard(
      execution,
      'Plan B si el alcance inicial no es viable',
      displayText(idea.planB),
      5.05,
      3.83,
      4.1,
      2.65,
      9.5
    );
    addPhoto(
      execution,
      executionPhoto,
      `Imagen ilustrativa de apoyo para ${idea.title}`,
      9.38,
      3.83,
      3.22,
      2.65
    );
    execution.addNotes(
      [
        'Fotografía ilustrativa de Unsplash; no representa datos ni resultados de la propuesta.',
        `Aimane: ${displayText(idea.roleSplit.A)}`,
        `Stalin: ${displayText(idea.roleSplit.B)}`,
        `José Antonio: ${displayText(idea.roleSplit.C)}`,
        `Limitaciones: ${displayText(idea.limitations)}`,
        `Plan B: ${displayText(idea.planB)}`,
      ].join('\n')
    );
  });

  const output = await pptx.write({ outputType: 'blob' });
  if (!(output instanceof Blob)) {
    throw new Error('No se pudo generar el archivo PowerPoint en este navegador.');
  }

  return { blob: output, filename: 'propuestas_tfm_unie.pptx' };
}
