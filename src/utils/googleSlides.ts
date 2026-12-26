import type { ScoredIdea } from '../types';

const SLIDES_API = 'https://slides.googleapis.com/v1/presentations';
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation';

interface CreatedPresentation {
  presentationId: string;
  slides?: Array<{
    objectId: string;
    pageElements?: Array<{ objectId: string }>;
  }>;
}

async function googleRequest(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google API (${response.status}): ${detail.slice(0, 500)}`);
  }
  return response;
}

function slideTextRequests(
  slideIndex: number,
  title: string,
  body: string,
  existingSlideId?: string
): Array<Record<string, unknown>> {
  const suffix = String(slideIndex);
  const slideId = existingSlideId ?? `tfm_slide_${suffix}`;
  const titleId = `tfm_title_${suffix}`;
  const bodyId = `tfm_body_${suffix}`;
  const box = (
    objectId: string,
    x: number,
    y: number,
    width: number,
    height: number
  ) => ({
    createShape: {
      objectId,
      shapeType: 'TEXT_BOX',
      elementProperties: {
        pageObjectId: slideId,
        size: {
          width: { magnitude: width, unit: 'PT' },
          height: { magnitude: height, unit: 'PT' },
        },
        transform: {
          scaleX: 1,
          scaleY: 1,
          translateX: x,
          translateY: y,
          unit: 'PT',
        },
      },
    },
  });
  return [
    ...(existingSlideId
      ? []
      : [{ createSlide: { objectId: slideId, insertionIndex: slideIndex, slideLayoutReference: { predefinedLayout: 'BLANK' } } }]),
    box(titleId, 30, 26, 660, 68),
    { insertText: { objectId: titleId, text: title } },
    { updateTextStyle: { objectId: titleId, style: { fontSize: { magnitude: 24, unit: 'PT' }, bold: true, foregroundColor: { opaqueColor: { rgbColor: { red: 0.36, green: 0.08, blue: 0.14 } } } }, textRange: { type: 'ALL' }, fields: 'fontSize,bold,foregroundColor' } },
    box(bodyId, 40, 108, 640, 280),
    { insertText: { objectId: bodyId, text: body } },
    { updateTextStyle: { objectId: bodyId, style: { fontSize: { magnitude: 12, unit: 'PT' } }, textRange: { type: 'ALL' }, fields: 'fontSize' } },
  ];
}

function buildSlidesRequests(
  ideas: ScoredIdea[],
  coverSlideId?: string
): Array<Record<string, unknown>> {
  const today = new Date().toLocaleDateString('es-ES');
  const overview = [
    `Presentación de propuestas de TFM`,
    `Máster Universitario en Analítica de Negocio · UNIE Universidad`,
    `Generada el ${today}`,
    '',
    `Selección del equipo: ${ideas.length} propuesta${ideas.length === 1 ? '' : 's'}`,
    'Los resultados reflejan la matriz de votación actual y pueden cambiar si se actualizan votos o ponderaciones.',
  ].join('\n');
  const requests = slideTextRequests(
    0,
    'Selección de temas para el TFM',
    overview,
    coverSlideId
  );
  ideas.forEach((scored, index) => {
    const idea = scored.idea;
    const slideStart = index * 6 + 1;
    const pages = [
      {
        title: `${scored.rank}. ${idea.title} — resumen`,
        body: [
          `Posición actual: #${scored.rank} · Puntuación: ${scored.finalScore.toFixed(1)}/100`,
          `Sector: ${idea.sector}`,
          '',
          `Título académico: ${idea.academicTitle}`,
          '',
          idea.overview ?? '',
        ].join('\n'),
      },
      {
        title: `${scored.rank}. ${idea.title} — pregunta de investigación`,
        body: [
          'Hipótesis / pregunta:',
          idea.hypothesis,
          '',
          ...(idea.interestingQuestions ?? []).map((question) => `• ${question}`),
        ].join('\n'),
      },
      {
        title: `${scored.rank}. ${idea.title} — datos y riesgo`,
        body: [
          `Dataset: ${idea.dataset}`,
          '',
          `Notas de acceso: ${idea.datasetNotes}`,
          '',
          `Riesgo de datos: ${idea.dataRisk.toUpperCase()}`,
          idea.dataRiskReason,
        ].join('\n'),
      },
      {
        title: `${scored.rank}. ${idea.title} — método`,
        body: [
          `Stack técnico: ${idea.stack}`,
          '',
          `KPI principal: ${idea.kpi}`,
        ].join('\n'),
      },
      {
        title: `${scored.rank}. ${idea.title} — reparto del equipo`,
        body: [
          `Aimane: ${idea.roleSplit.A}`,
          '',
          `Stalin: ${idea.roleSplit.B}`,
          '',
          `José Antonio: ${idea.roleSplit.C}`,
        ].join('\n'),
      },
      {
        title: `${scored.rank}. ${idea.title} — límites y alternativa`,
        body: [
          `Limitaciones: ${idea.limitations}`,
          '',
          `Plan B: ${idea.planB}`,
        ].join('\n'),
      },
    ];
    pages.forEach((page, pageIndex) => {
      requests.push(
        ...slideTextRequests(slideStart + pageIndex, page.title, page.body)
      );
    });
  });
  return requests;
}

export async function createAndExportPresentation(
  accessToken: string,
  ideas: ScoredIdea[]
): Promise<{ blob: Blob; filename: string; slidesUrl: string }> {
  if (ideas.length === 0) throw new Error('Selecciona al menos una propuesta.');
  const title = `Propuestas TFM UNIE - ${new Date().toLocaleDateString('es-ES')}`;
  const createdResponse = await googleRequest(SLIDES_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
  const presentation = (await createdResponse.json()) as CreatedPresentation;
  if (!presentation.presentationId) {
    throw new Error('Google no devolvió el identificador de la presentación.');
  }

  const coverSlide = presentation.slides?.[0];
  const requests: Array<Record<string, unknown>> = (coverSlide?.pageElements ?? []).map(
    (element) => ({ deleteObject: { objectId: element.objectId } })
  );
  requests.push(...buildSlidesRequests(ideas, coverSlide?.objectId));
  await googleRequest(
    `${SLIDES_API}/${encodeURIComponent(presentation.presentationId)}:batchUpdate`,
    accessToken,
    { method: 'POST', body: JSON.stringify({ requests }) }
  );

  const exportResponse = await googleRequest(
    `${DRIVE_API}/${encodeURIComponent(presentation.presentationId)}/export?mimeType=${encodeURIComponent(PPTX_MIME)}`,
    accessToken
  );
  return {
    blob: await exportResponse.blob(),
    filename: 'propuestas_tfm_unie.pptx',
    slidesUrl: `https://docs.google.com/presentation/d/${encodeURIComponent(presentation.presentationId)}/edit`,
  };
}

export function downloadPresentation(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toBase64Lines(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  const encoded = btoa(binary);
  return encoded.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

export async function emailPresentation(
  accessToken: string,
  recipient: string,
  filename: string,
  blob: Blob
): Promise<void> {
  const cleanRecipient = recipient.trim();
  if (
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleanRecipient) ||
    /[\r\n]/.test(cleanRecipient)
  ) {
    throw new Error('Introduce una dirección de correo válida.');
  }
  const boundary = `tfm-${crypto.randomUUID()}`;
  const subject = 'Presentación de propuestas de TFM';
  const content = new Uint8Array(await blob.arrayBuffer());
  const mime = [
    `To: ${cleanRecipient}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    'Adjunto la presentación de propuestas de TFM generada desde la matriz compartida.',
    '',
    `--${boundary}`,
    `Content-Type: ${PPTX_MIME}; name="${filename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${filename}"`,
    '',
    toBase64Lines(content),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const raw = toBase64Url(new TextEncoder().encode(mime));
  await googleRequest(GMAIL_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({ raw }),
  });
}

