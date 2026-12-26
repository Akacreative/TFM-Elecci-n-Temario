import type { jsPDF } from 'jspdf';
import type { IdeaItem, ScoredIdea } from '../types';

const PAGE_WIDTH = 960;
const PAGE_HEIGHT = 540;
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
  paleWine: 'F9EDF0',
};

type PhotoKey =
  | 'analytics'
  | 'ecommerce'
  | 'energy'
  | 'logistics'
  | 'retail'
  | 'team'
  | 'travel';

type PhotoSet = {
  opportunity: PhotoKey;
  research: PhotoKey;
  data: PhotoKey;
};

type TextOptions = {
  x: number;
  y: number;
  w: number;
  h: number;
  maxFontSize: number;
  minFontSize: number;
  color?: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
};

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

function rgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

function setTextColor(doc: jsPDF, hex: string): void {
  doc.setTextColor(...rgb(hex));
}

function setFillColor(doc: jsPDF, hex: string): void {
  doc.setFillColor(...rgb(hex));
}

function setDrawColor(doc: jsPDF, hex: string): void {
  doc.setDrawColor(...rgb(hex));
}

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

function photosForIdea(idea: IdeaItem): PhotoSet {
  const opportunity = photoForIdea(idea);
  const research = opportunity === 'analytics' ? 'retail' : 'analytics';
  const data = opportunity === 'team' ? 'logistics' : 'team';
  return { opportunity, research, data };
}

function toDataUrl(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return `data:image/jpeg;base64,${btoa(binary)}`;
}

async function loadPhoto(key: PhotoKey): Promise<string> {
  const baseUrl = import.meta.env?.BASE_URL ?? '/';
  const separator = baseUrl.endsWith('/') ? '' : '/';
  const url = `${baseUrl}${separator}images/presentation/${PHOTO_FILES[key]}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se pudo cargar la imagen de apoyo para la presentación (${response.status}).`);
  }
  return toDataUrl(new Uint8Array(await response.arrayBuffer()));
}

function displayText(value: string | undefined, fallback = 'No especificado.'): string {
  return value?.trim() || fallback;
}

function addFittedText(
  doc: jsPDF,
  value: string,
  options: TextOptions
): void {
  const text = value.trim() || 'No especificado.';
  const lineHeightFactor = 1.2;
  const fontStyle = options.bold ? 'bold' : 'normal';

  for (
    let fontSize = options.maxFontSize;
    fontSize >= options.minFontSize;
    fontSize -= 0.5
  ) {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, options.w);
    if (lines.length * fontSize * lineHeightFactor > options.h) continue;
    setTextColor(doc, options.color ?? COLORS.ink);
    doc.text(lines, options.x, options.y + fontSize, {
      align: options.align,
      lineHeightFactor,
      maxWidth: options.w,
    });
    return;
  }

  throw new Error(
    'Uno de los textos es demasiado largo para maquetar el PDF con un tamaño legible. Reduce el texto de la propuesta e inténtalo de nuevo.'
  );
}

function addCard(
  doc: jsPDF,
  label: string,
  content: string,
  x: number,
  y: number,
  w: number,
  h: number,
  maxFontSize = 17,
  minFontSize = 13
): void {
  setFillColor(doc, COLORS.white);
  setDrawColor(doc, COLORS.line);
  doc.roundedRect(x, y, w, h, 10, 10, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  setTextColor(doc, COLORS.wine);
  doc.text(label.toLocaleUpperCase('es'), x + 18, y + 26);
  addFittedText(doc, content, {
    x: x + 18,
    y: y + 38,
    w: w - 36,
    h: h - 52,
    maxFontSize,
    minFontSize,
  });
}

function addPhoto(
  doc: jsPDF,
  image: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  doc.addImage(image, 'JPEG', x, y, w, h, undefined, 'FAST');
  setDrawColor(doc, COLORS.line);
  doc.roundedRect(x, y, w, h, 8, 8, 'S');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  setTextColor(doc, COLORS.muted);
  doc.text('Fotografía ilustrativa · Unsplash', x, y + h + 15);
}

function addMetric(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  w: number,
  color: string
): void {
  setFillColor(doc, COLORS.white);
  setDrawColor(doc, COLORS.line);
  doc.roundedRect(x, y, w, 76, 9, 9, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setTextColor(doc, COLORS.muted);
  doc.text(label.toLocaleUpperCase('es'), x + w / 2, y + 22, { align: 'center' });
  doc.setFontSize(20);
  setTextColor(doc, color);
  doc.text(value, x + w / 2, y + 53, { align: 'center' });
}

export async function createLocalPdfPresentation(
  ideas: ScoredIdea[]
): Promise<{ blob: Blob; filename: string }> {
  if (ideas.length === 0) {
    throw new Error('Selecciona al menos una propuesta.');
  }

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [PAGE_WIDTH, PAGE_HEIGHT],
    compress: true,
  });
  doc.setProperties({
    author: 'Equipo TFM · UNIE Universidad',
    subject: 'Selección y análisis de propuestas de TFM',
    title: 'Propuestas de TFM · Analítica de Negocio',
  });

  const ideaPhotos = ideas.map(({ idea }) => photosForIdea(idea));
  const photoKeys = [
    ...new Set<PhotoKey>([
      'analytics',
      ...ideaPhotos.flatMap(({ opportunity, research, data }) => [
        opportunity,
        research,
        data,
      ]),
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

  const totalPages = 2 + ideas.length * 4;
  let currentPage = 0;
  const beginPage = () => {
    if (currentPage > 0) doc.addPage([PAGE_WIDTH, PAGE_HEIGHT], 'landscape');
    currentPage += 1;
    setFillColor(doc, COLORS.paper);
    doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, 'F');
    setFillColor(doc, COLORS.wine);
    doc.rect(0, 0, PAGE_WIDTH, 7, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    setTextColor(doc, COLORS.muted);
    doc.text('UNIE · Máster Universitario en Analítica de Negocio', 40, 521);
    doc.text(`${currentPage} / ${totalPages}`, 920, 521, { align: 'right' });
  };
  const addHeader = (eyebrow: string, title: string, subtitle?: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    setTextColor(doc, COLORS.wine);
    doc.text(eyebrow.toLocaleUpperCase('es'), 40, 34);
    addFittedText(doc, title, {
      x: 40,
      y: 47,
      w: 880,
      h: 44,
      maxFontSize: 28,
      minFontSize: 21,
      bold: true,
    });
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      setTextColor(doc, COLORS.muted);
      doc.text(subtitle, 40, 108);
    }
  };

  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  beginPage();
  setFillColor(doc, COLORS.wine);
  doc.rect(0, 7, 480, PAGE_HEIGHT - 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setTextColor(doc, 'F3DDE2');
  doc.text('UNIE UNIVERSIDAD  /  ANALÍTICA DE NEGOCIO', 44, 85);
  addFittedText(doc, 'Propuestas para el Trabajo Fin de Máster', {
    x: 44,
    y: 124,
    w: 390,
    h: 160,
    maxFontSize: 42,
    minFontSize: 32,
    color: COLORS.white,
    bold: true,
  });
  setFillColor(doc, 'D8A3AE');
  doc.roundedRect(46, 310, 74, 4, 2, 2, 'F');
  addFittedText(doc, 'Una decisión de equipo basada en datos.', {
    x: 44,
    y: 334,
    w: 385,
    h: 55,
    maxFontSize: 20,
    minFontSize: 17,
    color: 'F3DDE2',
  });
  const coverImage = getPhoto('analytics');
  addPhoto(doc, coverImage, 520, 90, 400, 225);
  addMetric(doc, 'Propuestas', String(ideas.length), 520, 356, 120, COLORS.wine);
  addMetric(doc, 'Equipo', '3', 660, 356, 120, COLORS.ink);
  addMetric(doc, 'Mejor puntuación', ideas[0].finalScore.toFixed(1), 800, 356, 120, COLORS.wine);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  setTextColor(doc, 'F3DDE2');
  doc.text(`Generada el ${today}`, 46, 478);

  beginPage();
  addHeader(
    'Decisión del equipo',
    'Ranking de propuestas',
    'Puntuación final sobre 100 y consenso actual.'
  );
  const rowTop = 137;
  const rowHeight = Math.min(104, 350 / ideas.length);
  const rowFontSize = rowHeight > 60 ? 17 : 14;
  ideas.forEach((scored, index) => {
    const y = rowTop + index * rowHeight;
    if (index === 0) {
      setFillColor(doc, COLORS.paleWine);
      doc.roundedRect(40, y, 880, rowHeight - 3, 6, 6, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rowFontSize);
    setTextColor(doc, COLORS.wine);
    doc.text(
      String(scored.rank).padStart(2, '0'),
      54,
      y + rowHeight / 2 + rowFontSize * 0.35
    );
    addFittedText(doc, scored.idea.title, {
      x: 88,
      y: y + 2,
      w: 420,
      h: rowHeight - 6,
      maxFontSize: rowFontSize,
      minFontSize: rowHeight > 60 ? 14 : 11.5,
      bold: index === 0,
    });
    setFillColor(doc, COLORS.line);
    const barHeight = rowHeight > 60 ? 14 : 10;
    doc.roundedRect(525, y + rowHeight / 2 - barHeight / 2, 255, barHeight, 5, 5, 'F');
    setFillColor(doc, index === 0 ? COLORS.wine : '8492A6');
    const scoreWidth = Math.max(
      4,
      255 * Math.max(0, Math.min(100, scored.finalScore)) / 100
    );
    doc.roundedRect(
      525,
      y + rowHeight / 2 - barHeight / 2,
      scoreWidth,
      barHeight,
      5,
      5,
      'F'
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rowFontSize);
    setTextColor(doc, COLORS.ink);
    doc.text(
      scored.finalScore.toFixed(1),
      830,
      y + rowHeight / 2 + rowFontSize * 0.35,
      { align: 'right' }
    );
    setTextColor(doc, COLORS.wine);
    doc.text(
      `${scored.consensusIndex.toFixed(0)}%`,
      900,
      y + rowHeight / 2 + rowFontSize * 0.35,
      { align: 'right' }
    );
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  setTextColor(doc, COLORS.muted);
  doc.text(
    'Los resultados reflejan los votos y ponderaciones guardados al generar este PDF.',
    40,
    500
  );

  ideas.forEach((scored, index) => {
    const idea = scored.idea;
    const pagePhotos = ideaPhotos[index];
    const risk = RISK_STYLES[idea.dataRisk];
    const summary = displayText(idea.overview || idea.problemToSolve || idea.masterFit);

    beginPage();
    addHeader(
      `Propuesta #${scored.rank} · ${idea.sector}`,
      idea.title,
      `Puntuación ${scored.finalScore.toFixed(1)}/100  ·  Consenso ${scored.consensusIndex.toFixed(0)}%`
    );
    addPhoto(doc, getPhoto(pagePhotos.opportunity), 40, 139, 380, 214);
    addMetric(doc, 'Puntuación', `${scored.finalScore.toFixed(1)}/100`, 40, 389, 116, COLORS.wine);
    addMetric(doc, 'Consenso', `${scored.consensusIndex.toFixed(0)}%`, 172, 389, 116, COLORS.ink);
    addMetric(doc, 'Riesgo de datos', risk.label, 304, 389, 116, risk.color);
    addCard(doc, 'Título académico', displayText(idea.academicTitle), 455, 139, 465, 117, 16, 13);
    addCard(doc, 'Oportunidad de negocio', summary, 455, 271, 465, 224, 17, 13);

    beginPage();
    addHeader(
      `Propuesta #${scored.rank} · pregunta de investigación`,
      'Qué queremos averiguar',
      'Hipótesis, preguntas de investigación y motivación.'
    );
    addCard(doc, 'Hipótesis', displayText(idea.hypothesis), 40, 128, 555, 150, 18, 13);
    addPhoto(doc, getPhoto(pagePhotos.research), 635, 128, 285, 160);
    addCard(
      doc,
      'Preguntas que guían el análisis',
      idea.interestingQuestions?.length
        ? idea.interestingQuestions.map((question, questionIndex) => `${questionIndex + 1}. ${question}`).join('\n\n')
        : 'Las preguntas de investigación se concretarán al definir el alcance del proyecto.',
      40,
      296,
      555,
      199,
      16,
      12.5
    );
    addCard(
      doc,
      'Por qué merece estudiarse',
      displayText(idea.curiosity, summary),
      635,
      310,
      285,
      185,
      16,
      12.5
    );

    beginPage();
    addHeader(
      `Propuesta #${scored.rank} · datos y método`,
      'De los datos a una decisión medible',
      'Fuente, acceso, herramientas e indicador principal.'
    );
    addCard(
      doc,
      'Fuente de datos y acceso',
      `Conjunto de datos\n${displayText(idea.dataset)}\n\nAcceso y cobertura\n${displayText(idea.datasetNotes)}`,
      40,
      128,
      500,
      230,
      16,
      13
    );
    addPhoto(doc, getPhoto(pagePhotos.data), 580, 128, 340, 191);
    addCard(
      doc,
      `Riesgo de datos · ${risk.label}`,
      displayText(idea.dataRiskReason),
      40,
      375,
      500,
      120,
      15,
      12.5
    );
    addCard(
      doc,
      'Stack técnico y KPI',
      `Stack técnico: ${displayText(idea.stack)}\n\nKPI principal: ${displayText(idea.kpi)}`,
      560,
      337,
      360,
      158,
      14.5,
      12.5
    );

    beginPage();
    addHeader(
      `Propuesta #${scored.rank} · ejecución`,
      'Equipo y plan de viabilidad',
      'Responsabilidades, limitaciones y alternativa de alcance.'
    );
    const roles = [
      { name: 'Aimane', content: idea.roleSplit.A },
      { name: 'Stalin', content: idea.roleSplit.B },
      { name: 'José Antonio', content: idea.roleSplit.C },
    ];
    roles.forEach((role, roleIndex) => {
      addCard(
        doc,
        `0${roleIndex + 1} · ${role.name}`,
        displayText(role.content),
        40 + roleIndex * 298,
        135,
        280,
        150,
        16,
        12.5
      );
    });
    addCard(
      doc,
      'Límites que deben explicarse',
      displayText(idea.limitations),
      40,
      305,
      420,
      190,
      16,
      12.5
    );
    addCard(
      doc,
      'Plan B si el alcance inicial no es viable',
      displayText(idea.planB),
      480,
      305,
      440,
      190,
      16,
      12.5
    );
  });

  const blob = doc.output('blob');
  if (!(blob instanceof Blob)) {
    throw new Error('No se pudo generar el archivo PDF en este navegador.');
  }
  return { blob, filename: 'propuestas_tfm_unie.pdf' };
}
