import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { handleIdeaChatRequest } from './src/server/ideaChat';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const DIAGNOSIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'resumen_ejecutivo',
    'diagnostico_friccion',
    'propuestas_adaptacion',
    'preguntas_trampa_tribunal',
    'sugerencia_pesos',
  ],
  properties: {
    resumen_ejecutivo: {
      type: 'string',
      description: 'Síntesis directa y honesta (2-4 frases) del grado de alineación del equipo y los riesgos críticos.',
    },
    diagnostico_friccion: {
      type: 'array',
      description: 'Principales tensiones detectadas entre los tres perfiles (Ingeniería, Banca/Cafetería, E-commerce/Amazon).',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['eje', 'perfiles_en_tension', 'evidencia', 'severidad'],
        properties: {
          eje: { type: 'string' },
          perfiles_en_tension: { type: 'string' },
          evidencia: { type: 'string' },
          severidad: { type: 'string', enum: ['baja', 'media', 'alta'] },
        },
      },
    },
    propuestas_adaptacion: {
      type: 'array',
      description: 'Reformulación académica y Plan B de dataset para el Top-3 y las ideas con veto activo.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'idea_id',
          'titulo',
          'diagnostico_alcance',
          'reformulacion_academica',
          'plan_b_dataset',
          'reparto_sugerido',
        ],
        properties: {
          idea_id: { type: 'string' },
          titulo: { type: 'string' },
          diagnostico_alcance: { type: 'string' },
          reformulacion_academica: { type: 'string' },
          plan_b_dataset: { type: 'string' },
          reparto_sugerido: {
            type: 'object',
            additionalProperties: false,
            required: ['miembro_a', 'miembro_b', 'miembro_c'],
            properties: {
              miembro_a: { type: 'string' },
              miembro_b: { type: 'string' },
              miembro_c: { type: 'string' },
            },
          },
        },
      },
    },
    preguntas_trampa_tribunal: {
      type: 'array',
      description: 'Preguntas exigentes que haría un tribunal de 3 profesores de UNIE en los 10 min de preguntas individuales.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['idea_relacionada', 'pregunta', 'enfoque_respuesta'],
        properties: {
          idea_relacionada: { type: 'string' },
          pregunta: { type: 'string' },
          enfoque_respuesta: { type: 'string' },
        },
      },
    },
    sugerencia_pesos: {
      type: 'object',
      additionalProperties: false,
      required: ['justificacion', 'pesos'],
      properties: {
        justificacion: { type: 'string' },
        pesos: {
          type: 'object',
          additionalProperties: false,
          required: ['interes', 'negocio', 'datos', 'defensa', 'tiempo'],
          properties: {
            interes: { type: 'number' },
            negocio: { type: 'number' },
            datos: { type: 'number' },
            defensa: { type: 'number' },
            tiempo: { type: 'number' },
          },
        },
      },
    },
  },
};

const SYSTEM_INSTRUCTION = [
  'Eres un asesor metodológico y miembro de tribunal del Máster Universitario en Analítica de Negocio de UNIE Universidad (Madrid).',
  'Tutor coordinador del programa: José Luis Matarranz.',
  'Normativa clave: grupo de hasta 3 personas con una sola memoria, inscripción individual obligatoria (Anexo 1) el 3 de febrero de 2027, depósito ordinario el 19 de mayo de 2027 y defensa presencial e INDIVIDUAL (10 minutos de exposición + hasta 10 minutos de preguntas ante un tribunal de 3 profesores; el tutor no evalúa).',
  'Perfiles del equipo: Miembro A (Ingeniería de Organización Industrial, operaciones, calidad, Excel/Power Query/Python/BI, muy sensible a carga horaria y rigor sin humo); Miembro B (Economista ex-banca/fraude con proyecto de cafetería; costes, riesgo, caja, pricing); Miembro C (Economista perfil e-commerce/Amazon; logística, márgenes, elasticidad, conversión).',
  'Reglas de honestidad: nunca inventes permisos de empresas ni columnas inexistentes en datasets públicos (por ejemplo, Olist no tiene coste de producto ni coste real de flete; M5 no tiene costes unitarios ni stock observado; German Credit solo tiene 1.000 filas; los datos privados de una pyme requieren permiso escrito).',
  'Si algún dato falta o algún miembro no ha confirmado su voto, señálalo explícitamente como "Pendiente de validar".',
  'Tus sugerencias de pesos son orientativas y suman aproximadamente 100 (valores positivos). Nunca pidas ni asumas sobrescribir votos numéricos.',
  'Responde siempre en español claro, técnico y sobrio, cumpliendo estrictamente el esquema JSON solicitado.',
].join(' ');

interface DiagnoseIdeaInput {
  id: string;
  code: string;
  title: string;
  academicTitle: string;
  sector: string;
  dataset: string;
  dataRisk: string;
  dataRiskReason: string;
  limitations: string;
  planB: string;
  finalScore: number;
  baseScore: number;
  consensusIndex: number;
  avgDispersion: number;
  vetos: Array<{ memberId: string; type: string; comment: string }>;
  memberScores: Array<{
    memberId: string;
    weightedScore: number | null;
    veto: string;
    comment: string;
    isEstimated: boolean;
    confirmed: boolean;
  }>;
  criteriaAverages: Array<{
    label: string;
    mean: number;
    stdDev: number;
  }>;
}

interface DiagnoseRequestBody {
  topIdeas?: DiagnoseIdeaInput[];
  vetoedIdeas?: DiagnoseIdeaInput[];
  weights?: Record<string, number>;
  useZScore?: boolean;
  memberConfirmed?: Record<string, boolean>;
}

function getFriendlyError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes('api_key') || lower.includes('api key') || lower.includes('unauthorized') || lower.includes('401')) {
    return {
      status: 403,
      message:
        'La clave GEMINI_API_KEY no es válida o no está configurada. Revísala en Settings > Secrets y reinicia la aplicación.',
    };
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      message:
        'Se alcanzó el límite temporal de solicitudes de Gemini. Espera unos segundos e inténtalo de nuevo.',
    };
  }
  return {
    status: 500,
    message: `No se pudo completar el diagnóstico con Gemini: ${msg}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/idea-chat', async (req, res) => {
    const result = await handleIdeaChatRequest(req.body, req.get('authorization'));
    res.status(result.status).json(result.body);
  });

  app.post('/api/diagnose', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(400).json({
        error:
          'No se detectó GEMINI_API_KEY en el servidor. Configúrala en Settings > Secrets para habilitar el diagnóstico.',
      });
      return;
    }

    const body = (req.body || {}) as DiagnoseRequestBody;
    const topIdeas = Array.isArray(body.topIdeas) ? body.topIdeas.slice(0, 3) : [];
    const vetoedIdeas = Array.isArray(body.vetoedIdeas) ? body.vetoedIdeas.slice(0, 5) : [];

    if (topIdeas.length === 0) {
      res.status(400).json({
        error: 'Se necesitan al menos las propuestas principales (Top-3) para ejecutar el diagnóstico.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const payloadSummary = {
      estado_confirmacion_votos: body.memberConfirmed ?? { A: false, B: false, C: false },
      pesos_actuales: body.weights ?? {},
      normalizacion_z_score: Boolean(body.useZScore),
      top_3_propuestas: topIdeas,
      ideas_con_veto_activo: vetoedIdeas,
    };

    const userPrompt = [
      'Analiza el estado actual de votación del equipo de 3 personas para elegir el TFM de UNIE.',
      'Devuelve:',
      '1) Un resumen ejecutivo breve y directo.',
      '2) Diagnóstico de fricción entre los tres perfiles (Ingeniería vs. Banca/Cafetería vs. E-commerce/Amazon), citando evidencia real de los votos, dispersiones o comentarios.',
      '3) Propuestas de adaptación de alcance, reformulación académica realista y Plan B de dataset para cada idea del Top-3 y las ideas con veto activo que puedan salvarse.',
      '4) Entre 4 y 6 preguntas trampa exigentes que haría el tribunal de 3 profesores en la defensa individual (10+10 min), junto con el enfoque honesto para responderlas.',
      '5) Una sugerencia opcional de pesos (suman 100) justificada según los riesgos detectados (sin modificar los votos).',
      '',
      'Datos estructurados de la evaluación actual:',
      JSON.stringify(payloadSummary, null, 2),
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: userPrompt,
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DIAGNOSIS_SCHEMA,
        },
      });

      const rawText = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini devolvió una respuesta vacía. Vuelve a intentarlo en unos momentos.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const friendly = getFriendlyError(err);
      res.status(friendly.status).json({ error: friendly.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint no encontrado.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor TFM UNIE escuchando en http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error iniciando el servidor:', err);
  process.exit(1);
});
