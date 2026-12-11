import type { BuyerRequest, LotConsolidation, MaterialLot } from '@/types/domain';

export type CriterionStatus = 'cumple' | 'no_cumple' | 'pendiente_verificacion';

export interface CompatibilityCriterionResult {
  key: string;
  label: string;
  mandatory: boolean;
  status: CriterionStatus;
  detail: string;
  conditioningAction?: string;
}

export interface CompatibilityReport {
  buyerRequestId: string;
  buyerRequestCode: string;
  compatible: boolean;
  canRequestDelivery: boolean;
  summaryLabel: 'Compatible' | 'Requiere acondicionamiento' | 'Pendiente de verificación';
  criteria: CompatibilityCriterionResult[];
  missingVerifications: string[];
  conditioningInstructions: string[];
}

export interface ConsolidationCompatibilityReport extends CompatibilityReport {
  consolidationId: string;
  totalEffectiveKg: number;
  blockingLots: Array<{
    lotId: string;
    lotCode: string;
    reasons: string[];
  }>;
}

function normalizeMaterial(text: string): string {
  return text.trim().toLowerCase();
}

function materialsMatch(lotMaterial: string, requestMaterial: string): boolean {
  const a = normalizeMaterial(lotMaterial);
  const b = normalizeMaterial(requestMaterial);
  if (a.includes('pet') && b.includes('pet')) {
    if (b.includes('transparente') && (a.includes('verde') || a.includes('ámbar') || a.includes('ambar'))) {
      return false;
    }
    return true;
  }
  if (a.includes('hdpe') && b.includes('hdpe')) return true;
  if (a.includes('pp') && b.includes('pp')) return true;
  return a === b;
}

/**
 * Motor determinista de compatibilidad (SPEC Sección 13).
 * Sin IA probabilística ni porcentajes inventados.
 * Cada criterio se evalúa estrictamente como: cumple | no_cumple | pendiente_verificacion.
 */
export function evaluateLotCompatibility(
  lot: MaterialLot,
  request: BuyerRequest,
  opts?: { overrideBatchWeightKg?: number },
): CompatibilityReport {
  const criteria: CompatibilityCriterionResult[] = [];

  // 1. Material
  const materialToCheck = lot.verifiedMaterial ?? lot.declaredMaterial;
  const matOk = materialsMatch(materialToCheck, request.materialLabel);
  if (!matOk) {
    criteria.push({
      key: 'material',
      label: 'Tipo de material',
      mandatory: true,
      status: 'no_cumple',
      detail: `El lote registra "${materialToCheck}" y la solicitud requiere "${request.materialLabel}".`,
      conditioningAction: `Separar únicamente ${request.materialLabel} antes de solicitar entrega.`,
    });
  } else if (!lot.verifiedMaterial) {
    criteria.push({
      key: 'material',
      label: 'Tipo de material',
      mandatory: true,
      status: 'pendiente_verificacion',
      detail: `Material declarado compatible ("${lot.declaredMaterial}"), pendiente verificación física del gestor.`,
      conditioningAction: 'Solicitar validación de material por parte del gestor ambiental.',
    });
  } else {
    criteria.push({
      key: 'material',
      label: 'Tipo de material',
      mandatory: true,
      status: 'cumple',
      detail: `Material verificado compatible: ${lot.verifiedMaterial}.`,
    });
  }

  // 2. Color (si la solicitud especifica color)
  const reqColor = request.color?.trim().toLowerCase();
  if (reqColor && reqColor !== 'cualquiera' && reqColor !== 'mixto') {
    const lotColor = lot.color.trim().toLowerCase();
    const colorMatches = lotColor.includes(reqColor) || reqColor.includes(lotColor);
    criteria.push({
      key: 'color',
      label: 'Color del material',
      mandatory: true,
      status: colorMatches ? 'cumple' : 'no_cumple',
      detail: colorMatches
        ? `Color declarado coincide (${lot.color}).`
        : `Color "${lot.color}" no coincide con el requerido ("${request.color}").`,
      conditioningAction: colorMatches
        ? undefined
        : `Clasificar por color y retirar envases distintos a ${request.color}.`,
    });
  }

  // 3. Limpieza / acondicionamiento
  const reqClean = request.cleanlinessRequired ?? 'limpio';
  const lotClean = lot.verifiedCleanliness ?? lot.cleanliness;
  if (!lotClean) {
    criteria.push({
      key: 'cleanliness',
      label: 'Estado de limpieza',
      mandatory: true,
      status: 'pendiente_verificacion',
      detail: 'Aún no se registra el estado de limpieza del lote.',
      conditioningAction: 'Registrar y verificar estado de limpieza (vaciar líquidos y retirar tapas).',
    });
  } else if (lotClean === 'contaminado') {
    criteria.push({
      key: 'cleanliness',
      label: 'Estado de limpieza',
      mandatory: true,
      status: 'no_cumple',
      detail: 'El lote está marcado como contaminado y no cumple condiciones industriales.',
      conditioningAction: 'Retirar residuos orgánicos/aceites, lavar y secar antes de nueva revisión.',
    });
  } else if (reqClean === 'limpio' && lotClean === 'requiere_limpieza') {
    criteria.push({
      key: 'cleanliness',
      label: 'Estado de limpieza',
      mandatory: true,
      status: 'no_cumple',
      detail: 'El comprador exige material limpio y el lote aún requiere limpieza.',
      conditioningAction: 'Enjuagar envases, retirar etiquetas sueltas y escurrir completamente.',
    });
  } else if (!lot.verifiedCleanliness) {
    criteria.push({
      key: 'cleanliness',
      label: 'Estado de limpieza',
      mandatory: true,
      status: 'pendiente_verificacion',
      detail: `Limpieza declarada como "${lotClean}", pendiente confirmación en recepción.`,
      conditioningAction: 'Confirmar limpieza visual en el punto de acopio o recepción.',
    });
  } else {
    criteria.push({
      key: 'cleanliness',
      label: 'Estado de limpieza',
      mandatory: true,
      status: 'cumple',
      detail: `Limpieza verificada: ${lot.verifiedCleanliness}.`,
    });
  }

  // 4. Peso mínimo (minBatchKg)
  const effectiveKg =
    opts?.overrideBatchWeightKg ?? lot.verifiedWeightKg ?? lot.declaredWeightKg;
  const weightOk = effectiveKg >= request.minBatchKg;
  if (!weightOk) {
    const missingKg = Math.round((request.minBatchKg - effectiveKg) * 10) / 10;
    criteria.push({
      key: 'min_weight',
      label: `Peso mínimo (${request.minBatchKg} kg)`,
      mandatory: true,
      status: 'no_cumple',
      detail: `Peso actual ${effectiveKg} kg; faltan ${missingKg} kg para el mínimo del comprador.`,
      conditioningAction: `Consolidar este lote con otros lotes compatibles para sumar al menos ${missingKg} kg adicionales.`,
    });
  } else if (opts?.overrideBatchWeightKg === undefined && typeof lot.verifiedWeightKg !== 'number') {
    criteria.push({
      key: 'min_weight',
      label: `Peso mínimo (${request.minBatchKg} kg)`,
      mandatory: true,
      status: 'pendiente_verificacion',
      detail: `Peso declarado (${lot.declaredWeightKg} kg) supera el mínimo, pero falta pesaje verificado.`,
      conditioningAction: 'Confirmar peso real en báscula calibrada del gestor.',
    });
  } else {
    criteria.push({
      key: 'min_weight',
      label: `Peso mínimo (${request.minBatchKg} kg)`,
      mandatory: true,
      status: 'cumple',
      detail: `Peso verificado/consolidado (${effectiveKg} kg) cumple el mínimo de ${request.minBatchKg} kg.`,
    });
  }

  // 5. Sin banderas de riesgo activo
  const hasRisk = Boolean(lot.hasRiskFlag);
  criteria.push({
    key: 'safety',
    label: 'Sin riesgo sanitario o cortopunzante',
    mandatory: true,
    status: hasRisk ? 'no_cumple' : 'cumple',
    detail: hasRisk
      ? 'El lote presenta una alerta de riesgo activa y queda bloqueado para entrega.'
      : 'Sin alertas de riesgo reportadas.',
    conditioningAction: hasRisk
      ? 'Aislar el material riesgoso y solicitar inspección especializada antes de liberar el lote.'
      : undefined,
  });

  // 6. Evidencia fotográfica adjunta
  const hasEvidence = (lot.evidence?.length ?? 0) > 0;
  criteria.push({
    key: 'evidence',
    label: 'Evidencia fotográfica del lote',
    mandatory: true,
    status: hasEvidence ? 'cumple' : 'pendiente_verificacion',
    detail: hasEvidence
      ? `${lot.evidence?.length ?? 0} evidencia(s) fotográfica(s) registrada(s).`
      : 'Falta adjuntar al menos una fotografía de evidencia del lote.',
    conditioningAction: hasEvidence
      ? undefined
      : 'Adjuntar foto del lote acopiado antes de solicitar entrega.',
  });

  const mandatory = criteria.filter((c) => c.mandatory);
  const hasNoCumple = mandatory.some((c) => c.status === 'no_cumple');
  const hasPendiente = mandatory.some((c) => c.status === 'pendiente_verificacion');
  const compatible = !hasNoCumple && !hasPendiente;

  return {
    buyerRequestId: request.id,
    buyerRequestCode: request.code,
    compatible,
    canRequestDelivery: compatible,
    summaryLabel: hasNoCumple
      ? 'Requiere acondicionamiento'
      : hasPendiente
        ? 'Pendiente de verificación'
        : 'Compatible',
    criteria,
    missingVerifications: criteria
      .filter((c) => c.status === 'pendiente_verificacion')
      .map((c) => c.label),
    conditioningInstructions: criteria
      .map((c) => c.conditioningAction)
      .filter((x): x is string => Boolean(x)),
  };
}

/**
 * Evalúa un lote consolidado (`lotConsolidations`) y señala exactamente qué lote(s) lo bloquean.
 */
export function evaluateConsolidationCompatibility(
  consolidation: LotConsolidation,
  lots: MaterialLot[],
  request: BuyerRequest,
): ConsolidationCompatibilityReport {
  const memberLots = consolidation.lotIds
    .map((id) => lots.find((l) => l.id === id))
    .filter((l): l is MaterialLot => Boolean(l));

  const totalEffectiveKg = memberLots.reduce(
    (sum, l) => sum + (l.verifiedWeightKg ?? l.declaredWeightKg),
    0,
  );
  const allVerifiedWeight =
    memberLots.length > 0 && memberLots.every((l) => typeof l.verifiedWeightKg === 'number');

  const blockingLots: ConsolidationCompatibilityReport['blockingLots'] = [];
  for (const lot of memberLots) {
    const evalItem = evaluateLotCompatibility(lot, request, {
      overrideBatchWeightKg: totalEffectiveKg,
    });
    const failed = evalItem.criteria.filter(
      (c) => c.key !== 'min_weight' && c.status !== 'cumple',
    );
    if (failed.length > 0) {
      blockingLots.push({
        lotId: lot.id,
        lotCode: lot.code,
        reasons: failed.map((f) => `${f.label}: ${f.detail}`),
      });
    }
  }

  const criteria: CompatibilityCriterionResult[] = [
    {
      key: 'consolidated_members',
      label: `Lotes integrantes (${memberLots.length})`,
      mandatory: true,
      status:
        memberLots.length === 0
          ? 'no_cumple'
          : blockingLots.length === 0
            ? 'cumple'
            : blockingLots.some((b) =>
                  b.reasons.some((r) => r.includes('contaminado') || r.includes('no coincide') || r.includes('riesgo')),
                )
              ? 'no_cumple'
              : 'pendiente_verificacion',
      detail:
        blockingLots.length === 0
          ? 'Todos los lotes del consolidado cumplen requisitos individuales.'
          : `${blockingLots.length} lote(s) bloquean el consolidado: ${blockingLots.map((b) => b.lotCode).join(', ')}.`,
      conditioningAction:
        blockingLots.length > 0
          ? `Corregir o retirar los lotes bloqueantes (${blockingLots.map((b) => b.lotCode).join(', ')}) antes de entregar.`
          : undefined,
    },
    {
      key: 'consolidated_weight',
      label: `Peso mínimo consolidado (${request.minBatchKg} kg)`,
      mandatory: true,
      status:
        totalEffectiveKg < request.minBatchKg
          ? 'no_cumple'
          : allVerifiedWeight
            ? 'cumple'
            : 'pendiente_verificacion',
      detail:
        totalEffectiveKg < request.minBatchKg
          ? `Peso consolidado ${Math.round(totalEffectiveKg * 10) / 10} kg; faltan ${Math.round((request.minBatchKg - totalEffectiveKg) * 10) / 10} kg.`
          : allVerifiedWeight
            ? `Peso consolidado verificado: ${Math.round(totalEffectiveKg * 10) / 10} kg.`
            : `Peso consolidado declarado (${Math.round(totalEffectiveKg * 10) / 10} kg) alcanza el mínimo; falta verificación de báscula en algún lote.`,
      conditioningAction:
        totalEffectiveKg < request.minBatchKg
          ? 'Agregar otro lote compatible al consolidado.'
          : allVerifiedWeight
            ? undefined
            : 'Verificar peso de todos los lotes integrantes con el gestor.',
    },
  ];

  const hasNoCumple = criteria.some((c) => c.status === 'no_cumple');
  const hasPendiente = criteria.some((c) => c.status === 'pendiente_verificacion');
  const compatible = !hasNoCumple && !hasPendiente && memberLots.length > 0;

  return {
    consolidationId: consolidation.id,
    buyerRequestId: request.id,
    buyerRequestCode: request.code,
    totalEffectiveKg: Math.round(totalEffectiveKg * 10) / 10,
    blockingLots,
    compatible,
    canRequestDelivery: compatible,
    summaryLabel: hasNoCumple
      ? 'Requiere acondicionamiento'
      : hasPendiente
        ? 'Pendiente de verificación'
        : 'Compatible',
    criteria,
    missingVerifications: criteria
      .filter((c) => c.status === 'pendiente_verificacion')
      .map((c) => c.label),
    conditioningInstructions: criteria
      .map((c) => c.conditioningAction)
      .filter((x): x is string => Boolean(x)),
  };
}
