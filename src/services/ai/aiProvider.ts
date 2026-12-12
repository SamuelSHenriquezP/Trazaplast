import { isFirebaseConfigured } from '@/services/firebase/environment';
import {
  RawVisionResponseSchema,
  applyDeterministicVisionRules,
  type RawVisionResponse,
} from '@/domain/vision/visionSchema';
import type { VisionInspection } from '@/types/domain';

export interface VisionAnalyzeRequest {
  imageDataUrl: string;
  mode: 'fast' | 'deep_3_stage';
  consentAccepted: boolean;
  reportId?: string;
  lotId?: string;
  contextHint?: string;
}

export interface AIProvider {
  readonly modeName: 'live_backend' | 'demo_simulated';
  analyzeImage: (req: VisionAnalyzeRequest) => Promise<VisionInspection>;
}

/**
 * Valida y comprime una fotografía antes de subirla o analizarla (SPEC Sección 10 y 21).
 */
export async function validateAndCompressImage(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Formato no permitido. Usa una fotografía JPG, PNG o WebP.');
  }
  const maxBytes = 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('La fotografía supera el límite máximo de 8 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined') {
    return {
      dataUrl: rawDataUrl,
      width: 1024,
      height: 768,
      sizeKb: Math.round(file.size / 1024),
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          dataUrl: rawDataUrl,
          width: img.width,
          height: img.height,
          sizeKb: Math.round(file.size / 1024),
        });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL('image/jpeg', 0.82);
      resolve({
        dataUrl: compressed,
        width: w,
        height: h,
        sizeKb: Math.round((compressed.length * 0.75) / 1024),
      });
    };
    img.onerror = () =>
      resolve({
        dataUrl: rawDataUrl,
        width: 1024,
        height: 768,
        sizeKb: Math.round(file.size / 1024),
      });
    img.src = rawDataUrl;
  });
}

function buildSimulatedVisionPayload(req: VisionAnalyzeRequest): RawVisionResponse {
  const hint = (req.contextHint ?? '').toLowerCase();

  if (hint.includes('vidrio') || hint.includes('riesgo') || hint.includes('jeringa')) {
    return {
      imageQuality: 'adecuada',
      suggestedMaterial: 'Botellas PET mezcladas con vidrio roto',
      suggestedColor: 'Transparente / Mixto',
      suggestedPresentation: 'A granel con elementos cortopunzantes',
      suggestedCleanliness: 'contaminado',
      estimatedWeightRangeKg: { min: 8, max: 14 },
      stage1SceneSummary:
        'Etapa 1 (Escena general): Acumulación costera con envases plásticos y posibles fragmentos de vidrio.',
      stage2CropsSummary:
        'Etapa 2 (Recortes solapados sin duplicación): Se identifican 2 focos de botellas PET y 1 zona con material cortopunzante.',
      stage3CriticalReview:
        'Etapa 3 (Revisión crítica): Riesgo cortopunzante detectado; se bloquea recuperación estándar y se deriva a revisión especializada.',
      findings: [
        {
          id: 'f-1',
          label: 'Envases plásticos tipo PET',
          category: 'plastico',
          x: 16,
          y: 34,
          width: 38,
          height: 36,
          note: 'Botellas aparentemente transparentes sin compactar.',
        },
        {
          id: 'f-2',
          label: 'Posible vidrio roto (riesgo)',
          category: 'riesgo',
          x: 58,
          y: 48,
          width: 24,
          height: 28,
          note: 'Requiere equipo de protección o intervención especializada.',
        },
      ],
      riskFlags: ['Posible vidrio roto / material cortopunzante en la zona de acopio.'],
      limitations: ['Resultado simulado de demostración (sin llamada a Gemini API en servidor).'],
    };
  }

  if (hint.includes('borrosa') || hint.includes('oscura') || hint.includes('insuficiente')) {
    return {
      imageQuality: 'insuficiente',
      suggestedMaterial: 'No determinable por baja nitidez',
      suggestedColor: 'Indeterminado',
      suggestedPresentation: 'No verificable',
      suggestedCleanliness: 'requiere_limpieza',
      estimatedWeightRangeKg: { min: 0, max: 5 },
      stage1SceneSummary:
        'Etapa 1 (Escena general): Imagen con baja iluminación o desenfoque que impide distinguir materiales.',
      stage2CropsSummary:
        'Etapa 2 (Recortes solapados): Los recortes no aportan bordes ni etiquetas legibles.',
      stage3CriticalReview:
        'Etapa 3 (Revisión crítica): Evidencia insuficiente; no se autoriza clasificación ni aprobación.',
      findings: [],
      riskFlags: [],
      limitations: [
        'Baja nitidez e iluminación insuficiente para sugerir material.',
        'Resultado simulado de demostración.',
      ],
    };
  }

  return {
    imageQuality: 'adecuada',
    suggestedMaterial: 'PET transparente (aparente)',
    suggestedColor: 'Transparente',
    suggestedPresentation: 'Botellas sueltas sin compactar',
    suggestedCleanliness: 'requiere_limpieza',
    estimatedWeightRangeKg: { min: 14, max: 22 },
    stage1SceneSummary:
      'Etapa 1 (Escena general): Acumulación visible de envases plásticos claros sobre zona costera/urbana.',
    stage2CropsSummary:
      req.mode === 'fast'
        ? 'Modo rápido (1 llamada): Detección directa en campo para autocompletar el formulario.'
        : 'Etapa 2 (Recortes solapados sin duplicación): 3 grupos de botellas claras con etiquetas y arena superficial; sin doble conteo entre cuadrantes.',
    stage3CriticalReview:
      req.mode === 'fast'
        ? 'Sugerencia rápida de campo sujeta a confirmación humana del recuperador.'
        : 'Etapa 3 (Revisión crítica): Alta presencia aparente de PET transparente; requiere vaciado, retiro de tapas y enjuague ligero para cumplir estándar industrial.',
    findings: [
      {
        id: 'f-pet-1',
        label: 'Botellas transparentes (PET aparente)',
        category: 'plastico',
        x: 14,
        y: 26,
        width: 44,
        height: 46,
        note: 'Envases claros con tapas presentes; vaciar líquido antes de compactar.',
      },
      {
        id: 'f-clean-2',
        label: 'Arena y humedad superficial',
        category: 'contaminante',
        x: 56,
        y: 52,
        width: 28,
        height: 26,
        note: 'Requiere sacudido y secado previo a la entrega al gestor.',
      },
    ],
    riskFlags: [],
    limitations: [
      'Resultado simulado en Modo Demostración (sin conexión activa al endpoint de Gemini).',
      'El peso es una franja visual aproximada; el peso real requiere báscula.',
    ],
  };
}

/**
 * Crea el proveedor de IA:
 * - Si `VITE_VISION_API_URL` está configurada, llama al backend real (functions/src) y si falla
 *   lanza un error claro sin sustituir silenciosamente por simulación (SPEC Sección 20).
 * - Si no está configurada, opera en Modo Demostración explícitamente etiquetado.
 */
export function createAIProvider(): AIProvider {
  const apiUrl =
    (import.meta.env.VITE_VISION_API_URL as string | undefined)?.trim() || '/api/vision';

  if (apiUrl && !['demo', 'test'].includes(import.meta.env.MODE)) {
    return {
      modeName: 'live_backend',
      async analyzeImage(req: VisionAnalyzeRequest): Promise<VisionInspection> {
        if (!req.consentAccepted) {
          throw new Error('Se requiere consentimiento explícito antes de enviar la fotografía.');
        }
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (isFirebaseConfigured()) {
          const { getFirebaseServices } = await import('@/services/firebase/firebaseConfig');
          const user = getFirebaseServices()?.auth.currentUser;
          if (!user) throw new Error('Inicia sesión para usar Vision.');
          headers.Authorization = 'Bearer ' + (await user.getIdToken());
        }
        const response = await fetch(apiUrl, {
          method: 'POST',
          signal: AbortSignal.timeout(100000),
          headers,
          body: JSON.stringify({
            imageDataUrl: req.imageDataUrl,
            mode: req.mode,
            consentAccepted: req.consentAccepted,
            contextHint: req.contextHint,
          }),
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          throw new Error(
            payload?.error ||
              'El análisis está temporalmente fuera de servicio. Puedes clasificar manualmente.',
          );
        }
        const json = (await response.json()) as { raw: unknown; id?: string; createdAt?: string };
        const validated = RawVisionResponseSchema.parse(json.raw);
        return applyDeterministicVisionRules({
          raw: validated,
          id: json.id ?? `vis-${Date.now()}`,
          createdAt: json.createdAt,
          mode: req.mode,
          provider: 'gemini',
          consentAccepted: req.consentAccepted,
          reportId: req.reportId,
          lotId: req.lotId,
          imageDataUrl: req.imageDataUrl,
        });
      },
    };
  }

  return {
    modeName: 'demo_simulated',
    async analyzeImage(req: VisionAnalyzeRequest): Promise<VisionInspection> {
      if (!req.consentAccepted) {
        throw new Error('Debes aceptar el consentimiento de análisis antes de continuar.');
      }
      await new Promise((r) => setTimeout(r, req.mode === 'fast' ? 420 : 850));
      const payload = buildSimulatedVisionPayload(req);
      return applyDeterministicVisionRules({
        raw: payload,
        id: `vis-demo-${Date.now()}`,
        mode: req.mode,
        provider: 'demo_simulated',
        consentAccepted: req.consentAccepted,
        reportId: req.reportId,
        lotId: req.lotId,
        imageDataUrl: req.imageDataUrl,
      });
    },
  };
}
