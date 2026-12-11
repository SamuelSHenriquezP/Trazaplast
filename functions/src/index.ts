import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { z } from 'zod';
import { runServerVisionAnalysis } from './visionService.js';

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

export async function handleVisionHttp(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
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

  const ip = req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    sendJson(res, 429, { error: 'Límite de solicitudes de análisis alcanzado. Intenta en 1 minuto.' });
    return;
  }

  try {
    const rawBody = await readBody(req);
    const parsed = VisionRequestSchema.parse(JSON.parse(rawBody));
    const result = await runServerVisionAnalysis(parsed);
    sendJson(res, 200, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno de análisis visual.';
    sendJson(res, 400, { error: message });
  }
}

// Arranque directo opcional (p. ej. Cloud Run / Node local)
if (process.env.TRAZAPLASTIC_FUNCTIONS_SERVE === 'true') {
  const port = Number(process.env.PORT || 8787);
  createServer((req, res) => {
    if (req.url === '/vision/analyze') {
      void handleVisionHttp(req, res);
      return;
    }
    sendJson(res, 404, { error: 'Ruta no encontrada.' });
  }).listen(port, () => {
    console.log(`Trazaplastic Functions escuchando en http://localhost:${port}`);
  });
}
