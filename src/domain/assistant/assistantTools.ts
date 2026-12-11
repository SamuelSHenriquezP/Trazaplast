import { z } from 'zod';
import type { UserRole } from '@/types/domain';

/**
 * Contratos tipados para las 9 herramientas de Function Calling del Asistente Operativo
 * (SPEC Sección 16 — Visión Futura con validación estricta en backend y aprobación humana).
 * Prohibidas las consultas arbitrarias a Firestore y la ejecución libre de código.
 */
export const ASSISTANT_TOOL_NAMES = [
  'consultarReportes',
  'consultarLote',
  'analizarFotografia',
  'buscarCompradores',
  'recomendarRecuperacion',
  'consultarIndicadores',
  'enfocarMapa',
  'resaltarPuntos',
  'prepararInforme',
] as const;

export type AssistantToolName = (typeof ASSISTANT_TOOL_NAMES)[number];

export const AssistantToolSchemas = {
  consultarReportes: z.object({
    sectorId: z.string().max(64).optional(),
    zoneCategory: z.enum(['playa', 'canal', 'zona_turistica']).optional(),
    onlyPending: z.boolean().default(true),
  }),
  consultarLote: z.object({
    lotCodeOrToken: z.string().min(3).max(64),
  }),
  analizarFotografia: z.object({
    reportId: z.string().min(2).max(80),
    mode: z.enum(['fast', 'deep_3_stage']).default('deep_3_stage'),
    consentAccepted: z.literal(true),
  }),
  buscarCompradores: z.object({
    materialCatalogId: z.string().min(2).max(64),
    minWeightKg: z.number().min(0).max(50000).optional(),
  }),
  recomendarRecuperacion: z.object({
    sectorId: z.string().min(2).max(64),
    maxResults: z.number().int().min(1).max(10).default(3),
  }),
  consultarIndicadores: z.object({
    dateRange: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
    zoneCategory: z.enum(['playa', 'canal', 'zona_turistica', 'all']).default('all'),
  }),
  enfocarMapa: z.object({
    sectorId: z.string().min(2).max(64).optional(),
    lat: z.number().min(9.5).max(11.5).optional(),
    lon: z.number().min(-76.5).max(-74.5).optional(),
  }),
  resaltarPuntos: z.object({
    markerIds: z.array(z.string().min(1).max(80)).min(1).max(20),
  }),
  prepararInforme: z.object({
    dateRange: z.enum(['7d', '30d', '90d', 'all']).default('30d'),
    includeEconomicSimulation: z.boolean().default(true),
  }),
} as const;

export interface AssistantToolPolicy {
  name: AssistantToolName;
  description: string;
  mutatesState: boolean;
  requiresHumanApproval: boolean;
  allowedRoles: UserRole[];
}

export const ASSISTANT_TOOL_POLICIES: Record<AssistantToolName, AssistantToolPolicy> = {
  consultarReportes: {
    name: 'consultarReportes',
    description: 'Consulta reportes ciudadanos autorizados filtrados por sector o categoría.',
    mutatesState: false,
    requiresHumanApproval: false,
    allowedRoles: ['RECUPERADOR', 'GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
  consultarLote: {
    name: 'consultarLote',
    description: 'Consulta el estado público o autorizado de un lote por código o token.',
    mutatesState: false,
    requiresHumanApproval: false,
    allowedRoles: ['CIUDADANO', 'RECUPERADOR', 'GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
  analizarFotografia: {
    name: 'analizarFotografia',
    description: 'Solicita inspección TRAZAPLAST Vision sobre una fotografía con consentimiento.',
    mutatesState: true,
    requiresHumanApproval: true,
    allowedRoles: ['RECUPERADOR', 'GESTOR', 'ADMINISTRADOR'],
  },
  buscarCompradores: {
    name: 'buscarCompradores',
    description: 'Busca solicitudes industriales compatibles por material y peso mínimo.',
    mutatesState: false,
    requiresHumanApproval: false,
    allowedRoles: ['RECUPERADOR', 'GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
  recomendarRecuperacion: {
    name: 'recomendarRecuperacion',
    description: 'Propone operaciones prioritarias de recuperación para aprobación humana.',
    mutatesState: true,
    requiresHumanApproval: true,
    allowedRoles: ['RECUPERADOR', 'GESTOR', 'ADMINISTRADOR'],
  },
  consultarIndicadores: {
    name: 'consultarIndicadores',
    description: 'Consulta métricas agregadas de impacto ambiental y operativo.',
    mutatesState: false,
    requiresHumanApproval: false,
    allowedRoles: ['CIUDADANO', 'RECUPERADOR', 'GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
  enfocarMapa: {
    name: 'enfocarMapa',
    description: 'Enfoca la cámara 3D en un sector o coordenada autorizada de Cartagena.',
    mutatesState: false,
    requiresHumanApproval: false,
    allowedRoles: ['CIUDADANO', 'RECUPERADOR', 'GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
  resaltarPuntos: {
    name: 'resaltarPuntos',
    description: 'Resalta marcadores autorizados en el mapa operativo.',
    mutatesState: false,
    requiresHumanApproval: false,
    allowedRoles: ['CIUDADANO', 'RECUPERADOR', 'GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
  prepararInforme: {
    name: 'prepararInforme',
    description: 'Prepara un borrador de informe territorial sujeto a revisión humana.',
    mutatesState: true,
    requiresHumanApproval: true,
    allowedRoles: ['GESTOR', 'COMPRADOR', 'ADMINISTRADOR'],
  },
};

export interface AssistantToolValidationResult {
  allowed: boolean;
  requiresHumanApproval: boolean;
  error?: string;
}

export function validateAssistantToolCall(params: {
  tool: AssistantToolName;
  role: UserRole;
  args: unknown;
  humanApproved?: boolean;
}): AssistantToolValidationResult {
  const policy = ASSISTANT_TOOL_POLICIES[params.tool];
  if (!policy) {
    return { allowed: false, requiresHumanApproval: true, error: 'Herramienta no autorizada.' };
  }
  if (!policy.allowedRoles.includes(params.role)) {
    return {
      allowed: false,
      requiresHumanApproval: policy.requiresHumanApproval,
      error: `El rol ${params.role} no tiene permiso para invocar ${params.tool}.`,
    };
  }
  const parsed = AssistantToolSchemas[params.tool].safeParse(params.args);
  if (!parsed.success) {
    return {
      allowed: false,
      requiresHumanApproval: policy.requiresHumanApproval,
      error: `Parámetros inválidos para ${params.tool}: ${parsed.error.issues[0]?.message ?? 'esquema inválido'}.`,
    };
  }
  if (policy.requiresHumanApproval && !params.humanApproved) {
    return {
      allowed: false,
      requiresHumanApproval: true,
      error: `La herramienta ${params.tool} requiere aprobación humana explícita antes de ejecutarse.`,
    };
  }
  return { allowed: true, requiresHumanApproval: policy.requiresHumanApproval };
}
