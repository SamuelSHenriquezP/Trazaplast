import { onRequest } from 'firebase-functions/v2/https';
import { defineString } from 'firebase-functions/params';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { z } from 'zod';
import { runServerVisionAnalysis, VisionUnavailable } from './visionService.js';

const VisionRequestSchema = z.object({
  imageDataUrl: z.string().min(30).max(12_000_000),
  mode: z.enum(['fast', 'deep_3_stage']).default('deep_3_stage'),
  consentAccepted: z.literal(true),
  contextHint: z.string().max(300).optional(),
});

const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_MIN = 20;
const hits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQ_PER_MIN) return false;
  entry.count += 1;
  return true;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 12_500_000) throw new Error('Cuerpo de solicitud excede 12 MB.');
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function handleVisionHttp(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método no permitido. Usa POST.' });
    return;
  }

  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  let uid: string;
  {
    if (!token) {
      sendJson(res, 401, { error: 'Inicia sesión para analizar la imagen.' });
      return;
    }
    try {
      if (!getApps().length) initializeApp();
      const decoded = await getAuth().verifyIdToken(token, true);
      if (
        !decoded.email_verified ||
        !['password', 'github.com'].includes(decoded.firebase.sign_in_provider)
      ) {
        sendJson(res, 403, { error: 'Se requiere una cuenta verificada.' });
        return;
      }
      uid = decoded.uid;
      const profile = (await getFirestore().collection('users').doc(uid).get()).data();
      if (
        !profile?.active ||
        profile.uid !== uid ||
        ![
          'CIUDADANO',
          'GENERADOR',
          'ALIADO',
          'COMPRADOR',
          'RECUPERADOR',
          'GESTOR',
          'ADMINISTRADOR',
        ].includes(profile.role)
      ) {
        sendJson(res, 403, { error: 'Acceso denegado.' });
        return;
      }
    } catch {
      sendJson(res, 401, { error: 'La sesión no es válida.' });
      return;
    }
  }
  if (!checkRateLimit(uid)) {
    sendJson(res, 429, {
      error: 'Límite de solicitudes de análisis alcanzado. Intenta en 1 minuto.',
    });
    return;
  }

  try {
    const body = 'body' in req ? req.body : JSON.parse(await readBody(req));
    const parsed = VisionRequestSchema.parse(body);
    const result = await runServerVisionAnalysis(parsed);
    {
      const ref = getFirestore().collection('inspections').doc();
      const createdAt = new Date().toISOString();
      await ref.create({
        id: ref.id,
        ownerUid: uid,
        mode: parsed.mode,
        createdAt,
        provider: 'gemini',
        consentAccepted: true,
        originalOutput: result.raw,
        stagesExecuted: result.stagesExecuted,
      });
      sendJson(res, 200, { ...result, id: ref.id, createdAt });
    }
  } catch (err) {
    if (err instanceof VisionUnavailable) {
      sendJson(res, 503, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: 'No se pudo procesar la solicitud de análisis.' });
  }
}

export const vision = onRequest(
  {
    region: 'us-central1',
    timeoutSeconds: 120,
    serviceAccount: defineString('TRAZAPLAST_VISION_SERVICE_ACCOUNT'),
    secrets: ['GEMINI_API_KEY'],
  },
  (req, res) => handleVisionHttp(req, res),
);

const juryImage = z.object({
  imageDataUrl: z.string().max(2_800_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/),
  mode: z.enum(['fast', 'deep_3_stage']),
  consentAccepted: z.literal(true),
}).strict();
const juryOrigins = new Set(['https://trazaplast-demo.web.app', 'https://trazaplast-demo.firebaseapp.com']);
const juryHits = new Map<string, number>();
let minute = 0;
let day = 0;
let daily = 0;

function admitJuryRequest(ip: string) {
  const now = Date.now();
  if (Math.floor(now / 86400000) !== day) {
    day = Math.floor(now / 86400000);
    daily = 0;
  }
  if (Math.floor(now / 60000) !== minute) {
    minute = Math.floor(now / 60000);
    juryHits.clear();
  }
  const count = juryHits.get(ip) ?? 0;
  const total = juryHits.get('total') ?? 0;
  if (count >= 8 || total >= 20 || daily >= 200) return false;
  juryHits.set(ip, count + 1);
  juryHits.set('total', total + 1);
  daily++;
  return true;
}

export async function handleJuryVision(req: IncomingMessage & { body?: unknown; ip?: string }, res: ServerResponse) {
  const reply = (status: number, payload: unknown) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
    res.end(JSON.stringify(payload));
  };
  if (req.method !== 'POST' || !juryOrigins.has(req.headers.origin ?? '') ||
      req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return reply(403, { error: 'Abre la presentación para analizar la fotografía.' });
  }
  const input = juryImage.safeParse(req.body);
  if (!input.success) return reply(400, { error: 'Verifica la foto y el consentimiento.' });
  const bytes = Buffer.from(input.data.imageDataUrl.split(',')[1]!, 'base64');
  if (bytes.length < 128 || bytes.length > 2 * 1024 * 1024 ||
      bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9)
    return reply(400, { error: 'La fotografía no es válida. Prueba con otra imagen.' });
  if (!admitJuryRequest(req.ip || 'jury')) return reply(429, { error: 'Se alcanzó el límite de análisis de la demo. Intenta más tarde.' });
  try {
    const result = await runServerVisionAnalysis({ ...input.data, presentation: true });
    reply(200, { ...result, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  } catch {
    reply(503, { error: 'No se pudo analizar la foto. Vuelve a intentarlo.' });
  }
}

export const visionJurado = onRequest({
  region: 'us-central1',
  serviceAccount: defineString('TRAZAPLAST_JURY_SERVICE_ACCOUNT', {
    default: 'trazaplast-vision-jurado@trazaplast.iam.gserviceaccount.com',
  }),
  secrets: ['GEMINI_API_KEY'],
  maxInstances: 1,
  concurrency: 4,
  timeoutSeconds: 55,
}, (req, res) => handleJuryVision(req, res));

// Arranque directo opcional (p. ej. Cloud Run / Node local)
if (process.env.TRAZAPLASTIC_FUNCTIONS_SERVE === 'true') {
  const port = Number(process.env.PORT || 8787);
  createServer((req, res) => {
    if (req.url === '/vision/analyze') {
      void handleVisionHttp(req, res);
      return;
    }
    sendJson(res, 404, { error: 'Ruta no encontrada.' });
  }).listen(port, process.env.HOST ?? '127.0.0.1', () => {
    console.log(`Trazaplastic Functions escuchando en http://localhost:${port}`);
  });
}
