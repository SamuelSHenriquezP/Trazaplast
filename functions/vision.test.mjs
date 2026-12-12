import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { handleVisionHttp, handleJuryVision } from './dist/index.js';
import { readFile } from 'node:fs/promises';

test('la demo valida origen, foto y consentimiento y solo llama a Gemini', async (t) => {
  const origin = 'https://trazaplast-demo.web.app';
  const body = {
    consentAccepted: true, mode: 'fast',
    imageDataUrl: 'data:image/jpeg;base64,' + (await readFile(new URL('../server/demo.jpg', import.meta.url))).toString('base64'),
  };
  const call = async (payload, site = origin) => {
    const res = {
      writeHead(status) { this.status = status; },
      end(value) { this.payload = JSON.parse(value); },
    };
    await handleJuryVision({ method: 'POST', headers: { origin: site, 'content-type': 'application/json' }, body: payload }, res);
    return res;
  };
  process.env.GEMINI_API_KEY = 'test';
  const responses = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'generativelanguage.googleapis.com');
    const data = JSON.parse(options.body);
    assert.ok(data.generationConfig.responseJsonSchema.properties.findings);
    responses.push(data);
    const raw = {
      imageQuality: 'adecuada', suggestedMaterial: 'PET aparente', suggestedColor: 'Claro',
      suggestedPresentation: 'Botella', suggestedCleanliness: 'limpio',
      estimatedWeightRangeKg: { min: 0, max: 1 }, stage1SceneSummary: 'Envases',
      stage2CropsSummary: 'Visibilidad media', stage3CriticalReview: 'Validación manual',
      findings: [{ id: '1', category: 'plastico', label: 'Envase', note: 'Visible', x: 20, y: 15, width: 30, height: 50 }],
      riskFlags: [], limitations: [],
    };
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(raw) }] } }] });
  });
  assert.equal((await call(body, 'https://example.org')).status, 403);
  assert.equal((await call({ ...body, consentAccepted: false })).status, 400);
  assert.equal((await call({ ...body, coords: { lat: 10, lon: -75 } })).status, 400);
  assert.equal((await call({ ...body, imageDataUrl: 'data:image/jpeg;base64,Zm9v' })).status, 400);
  assert.equal(responses.length, 0);
  const ok = await call(body);
  assert.equal(ok.status, 200);
  assert.equal(ok.payload.raw.findings[0].category, 'plastico');
  assert.equal(ok.payload.imageDataUrl, undefined);
  assert.equal(responses.length, 1);
});

function request(auth, body) {
  return new Promise((resolve, reject) => {
    const req = { method: 'POST', headers: auth ? { authorization: 'Bearer test' } : {}, body };
    const res = {
      writeHead(status) {
        this.status = status;
      },
      end(value) {
        resolve({ status: this.status, json: JSON.parse(value) });
      },
    };
    handleVisionHttp(req, res).catch(reject);
  });
}

test('Vision requiere sesión en la función publicada', async () => {
  assert.equal((await request(false, {})).status, 401);
});

test(
  'Vision valida el consentimiento, guarda la salida y excluye la foto',
  {
    skip: !/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? ''),
  },
  async (t) => {
    const app = initializeApp({ projectId: 'demo-trazaplast' });
    t.after(() => deleteApp(app));
    const profile = getFirestore(app).collection('users').doc('tester');
    await profile.set({ uid: 'tester', active: true, role: 'CIUDADANO' });
    t.mock.method(getAuth(app), 'verifyIdToken', async () => ({
      uid: 'tester',
      email_verified: true,
      firebase: { sign_in_provider: 'password' },
    }));
    process.env.GEMINI_API_KEY = 'test';
    const raw = {
      imageQuality: 'adecuada',
      suggestedMaterial: 'PET',
      suggestedColor: 'Claro',
      suggestedPresentation: 'Botellas',
      suggestedCleanliness: 'limpio',
      estimatedWeightRangeKg: { min: 1, max: 2 },
      stage1SceneSummary: 'Botellas',
      stage2CropsSummary: 'Envases',
      stage3CriticalReview: 'Revisar',
      findings: [],
      riskFlags: [],
      limitations: [],
    };
    const originalFetch = globalThis.fetch;
    t.mock.method(globalThis, 'fetch', async (url, opts) => {
      if (!String(url).startsWith('https://generativelanguage.googleapis.com/'))
        return originalFetch(url, opts);
      const prompt = JSON.parse(opts.body).contents[0].parts[0].text;
      if (prompt.startsWith('Describe la escena'))
        return Response.json({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({ scene: 'Playa', quality: 'adecuada', initialRisks: [] }),
                  },
                ],
              },
            },
          ],
        });
      if (prompt.startsWith('Inspecciona la foto por cuadrantes'))
        return Response.json({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      cropsSummary: 'Envases',
                      candidateFindings: [],
                      risks: [],
                    }),
                  },
                ],
              },
            },
          ],
        });
      return Response.json({
        candidates: [{ content: { parts: [{ text: JSON.stringify(raw) }] } }],
      });
    });
    const body = {
      mode: 'fast',
      consentAccepted: false,
      imageDataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(40),
    };
    assert.equal((await request(true, body)).status, 400);
    for (const mode of ['fast', 'deep_3_stage']) {
      const result = await request(true, { ...body, mode, consentAccepted: true });
      assert.equal(result.status, 200, JSON.stringify(result.json));
      assert.equal(result.json.stagesExecuted, mode === 'fast' ? 1 : 3);
      const ref = getFirestore(app).collection('inspections').doc(result.json.id);
      const stored = (await ref.get()).data();
      assert.deepEqual(stored.originalOutput, raw);
      assert.equal(stored.imageDataUrl, undefined);
      await ref.delete();
    }
  },
);

test('Vision cambia de modelo ante un fallo temporal o JSON inválido', async (t) => {
  const { runServerVisionAnalysis } = await import('./dist/visionService.js');
  process.env.GEMINI_API_KEY = 'test';
  const urls = [];
  const raw = {
    imageQuality: 'parcial', suggestedMaterial: 'PET aparente', suggestedColor: 'Claro',
    suggestedPresentation: 'Botella', suggestedCleanliness: 'limpio',
    estimatedWeightRangeKg: { min: 0, max: 2 }, stage1SceneSummary: 'Envases',
    stage2CropsSummary: 'Visibilidad media', stage3CriticalReview: 'Validación manual',
    findings: [], riskFlags: [], limitations: [],
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    urls.push(url);
    assert.ok(options.signal);
    if (urls.length === 1) return new Response(null, {status:503});
    const text = urls.length === 2 ? 'respuesta inválida' : JSON.stringify(raw);
    return Response.json({candidates:[{content:{parts:[{text}]}}]});
  });
  const result = await runServerVisionAnalysis({
    mode:'fast', consentAccepted:true, imageDataUrl:'data:image/jpeg;base64,'+'A'.repeat(40),
  });
  assert.equal(new Set(urls).size, 3);
  assert.deepEqual(result.raw, raw);
});
