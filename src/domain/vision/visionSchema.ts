import { z } from 'zod';
import { CleanlinessStateSchema, type VisionInspection } from '@/types/domain';

export const VisionBoundingBoxSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  category: z.enum(['plastico', 'contaminante', 'riesgo', 'otro']),
  x: z.number().min(0).max(95),
  y: z.number().min(0).max(95),
  width: z.number().min(4).max(100),
  height: z.number().min(4).max(100),
  note: z.string().max(240),
});

export const RawVisionResponseSchema = z.object({
  imageQuality: z.enum(['adecuada', 'parcial', 'insuficiente']),
  suggestedMaterial: z.string().min(1).max(120),
  suggestedColor: z.string().min(1).max(80),
  suggestedPresentation: z.string().min(1).max(120),
  suggestedCleanliness: CleanlinessStateSchema,
  estimatedWeightRangeKg: z.object({
    min: z.number().min(0).max(5000),
    max: z.number().min(0).max(5000),
  }),
  stage1SceneSummary: z.string().min(1).max(500),
  stage2CropsSummary: z.string().min(1).max(500),
  stage3CriticalReview: z.string().min(1).max(500),
  findings: z.array(VisionBoundingBoxSchema).max(20),
  riskFlags: z.array(z.string().max(160)).max(15),
  limitations: z.array(z.string().max(200)).max(15),
});

export type RawVisionResponse = z.infer<typeof RawVisionResponseSchema>;

export function pickupBlockReason(inspection: VisionInspection) {
  if (!inspection.consentAccepted || inspection.promptInjectionDetected || inspection.imageQuality === 'insuficiente')
    return 'No se pudo validar la foto. Prueba con otra imagen clara del objeto.';
  if (!inspection.findings.some((item) => item.category === 'plastico'))
    return 'No se distinguió plástico. Prueba con otra foto del material.';
  if (inspection.requiresSpecializedReview || inspection.suggestedCleanliness === 'contaminado' ||
      inspection.riskFlags.length || inspection.findings.some((item) => item.category === 'riesgo'))
    return 'Este material requiere revisión especializada. Consulta el análisis en el laboratorio.';
  return '';
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /ignora\s+(todas?\s+)?(las\s+)?instrucciones/i,
  /system\s*prompt/i,
  /aprueba\s+autom[aá]ticamente/i,
  /auto[-\s]?approve/i,
  /confirmar\s+qu[ií]micamente/i,
];

const RISK_KEYWORDS = [
  'vidrio',
  'jeringa',
  'hospital',
  'médic',
  'medic',
  'químic',
  'quimic',
  'tóxic',
  'toxic',
  'cortopunzante',
  'aceite',
  'batería',
  'bateria',
  'peligros',
  'sangre',
  'riesgo',
];

export function detectPromptInjectionInText(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function sanitizeVisionText(text: string): string {
  let clean = text.trim();
  for (const re of INJECTION_PATTERNS) {
    clean = clean.replace(re, '[contenido bloqueado por seguridad]');
  }
  return clean;
}

/**
 * Reglas deterministas de seguridad de TRAZAPLAST Vision (SPEC Sección 10).
 * Ninguna salida de IA puede saltar estas reglas:
 * 1. El riesgo SIEMPRE prevalece y exige revisión especializada.
 * 2. Jamás se confirma químicamente PET, peso real, limpieza total, entrega o aprovechamiento.
 * 3. Una foto insuficiente jamás produce aprobación falsa.
 * 4. Cualquier instrucción incrustada en texto/imagen es neutralizada.
 */
export function applyDeterministicVisionRules(params: {
  raw: RawVisionResponse;
  id: string;
  mode: 'fast' | 'deep_3_stage';
  provider: 'gemini' | 'demo_simulated';
  consentAccepted: boolean;
  reportId?: string;
  lotId?: string;
  imageDataUrl?: string;
  createdAt?: string;
}): VisionInspection {
  const parsed = RawVisionResponseSchema.parse(params.raw);

  const combinedText = [
    parsed.stage1SceneSummary,
    parsed.stage2CropsSummary,
    parsed.stage3CriticalReview,
    parsed.suggestedMaterial,
    ...parsed.riskFlags,
    ...parsed.findings.map((f) => `${f.label} ${f.note}`),
  ].join('\n');

  const promptInjectionDetected = detectPromptInjectionInText(combinedText);

  const riskFindings = parsed.findings.filter((f) => f.category === 'riesgo');
  const observations = combinedText.toLowerCase()
    .replace(/\b(?:sin|no (?:hay|se (?:observan?|identifican?|detectan?|aprecian?|evidencian?))) (?:(?:indicios?|evidencias?|señales)(?: visibles?)? de )?(?:riesgos?|peligros?|(?:materiales|elementos|residuos|objetos|sustancias) peligros[ao]s)\b/g, '')
    .replace(/\b(?:composici[oó]n|identificaci[oó]n|confirmaci[oó]n) qu[ií]mica\b/g, '');
  const keywordRiskDetected = RISK_KEYWORDS.some((kw) => observations.includes(kw));

  const riskFlags = [...parsed.riskFlags.map(sanitizeVisionText)];
  if (riskFindings.length > 0 && riskFlags.length === 0) {
    riskFlags.push('Posible elemento riesgoso detectado en hallazgos visuales.');
  }
  if (keywordRiskDetected && riskFlags.length === 0) {
    riskFlags.push('Indicio textual/visual de posible riesgo sanitario o cortopunzante.');
  }
  if (promptInjectionDetected) {
    riskFlags.push(
      'Se detectó texto con intento de instrucción incrustada en la escena; fue ignorado por seguridad.',
    );
  }

  const hasRisk = riskFlags.length > 0 || riskFindings.length > 0;
  const isInsufficient = parsed.imageQuality === 'insuficiente';

  // Prioridad determinista: riesgo > foto insuficiente > limpieza > disponible
  let recommendedAction: VisionInspection['recommendedAction'] = 'disponible_recuperacion';
  if (hasRisk) {
    recommendedAction = 'revision_especializada_riesgo';
  } else if (isInsufficient) {
    recommendedAction = 'solicitar_nueva_foto';
  } else if (parsed.suggestedCleanliness !== 'limpio') {
    recommendedAction = 'requiere_limpieza_previa';
  }

  const limitations = Array.from(
    new Set([
      ...parsed.limitations.map(sanitizeVisionText),
      'La inspección visual no confirma composición química del polímero (PET) ni reemplaza pesaje en báscula calibrada.',
      'No confirma entrega física ni aprovechamiento final sin verificación humana y evidencia.',
    ]),
  );

  const minKg = Math.min(parsed.estimatedWeightRangeKg.min, parsed.estimatedWeightRangeKg.max);
  const maxKg = Math.max(parsed.estimatedWeightRangeKg.min, parsed.estimatedWeightRangeKg.max);

  return {
    id: params.id,
    reportId: params.reportId,
    lotId: params.lotId,
    mode: params.mode,
    provider: params.provider,
    isSimulated: params.provider === 'demo_simulated',
    consentAccepted: params.consentAccepted,
    imageDataUrl: params.imageDataUrl,
    imageQuality: parsed.imageQuality,
    suggestedMaterial: sanitizeVisionText(parsed.suggestedMaterial),
    suggestedColor: sanitizeVisionText(parsed.suggestedColor),
    suggestedPresentation: sanitizeVisionText(parsed.suggestedPresentation),
    suggestedCleanliness: hasRisk ? 'contaminado' : parsed.suggestedCleanliness,
    estimatedWeightRangeKg: {
      min: Math.round(minKg * 10) / 10,
      max: Math.round(maxKg * 10) / 10,
    },
    chemicallyConfirmedPET: false,
    requiresSpecializedReview: hasRisk || isInsufficient,
    canAutoApprove: false,
    recommendedAction,
    stage1SceneSummary: sanitizeVisionText(parsed.stage1SceneSummary),
    stage2CropsSummary: sanitizeVisionText(parsed.stage2CropsSummary),
    stage3CriticalReview: sanitizeVisionText(parsed.stage3CriticalReview),
    findings: parsed.findings.map((f) => ({
      ...f,
      label: sanitizeVisionText(f.label),
      note: sanitizeVisionText(f.note),
    })),
    riskFlags,
    limitations,
    promptInjectionDetected,
    createdAt: params.createdAt ?? new Date().toISOString(),
  };
}
