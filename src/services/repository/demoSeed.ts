import type {
  BuyerRequest,
  CitizenReport,
  DemoUser,
  MaterialLot,
  RecoveryOperation,
  UserRole,
} from '@/types/domain';

/**
 * Perfiles neutrales de sesión por rol para el entorno de demostración local.
 */
export const DEMO_USERS: Record<UserRole, DemoUser> = {
  GENERADOR: {
    id: 'session-GENERADOR',
    displayName: 'GENERADOR',
    role: 'GENERADOR',
    organizationName: 'Sin asignar',
    badgeText: 'Demo',
    isDemo: true,
  },
  ALIADO: {
    id: 'session-ALIADO',
    displayName: 'ALIADO',
    role: 'ALIADO',
    organizationName: 'Sin asignar',
    badgeText: 'Demo',
    isDemo: true,
  },
  CIUDADANO: {
    id: 'session-ciudadano',
    displayName: 'Ciudadano',
    role: 'CIUDADANO',
    organizationName: 'Sin organización asignada',
    badgeText: 'Reporta puntos y consulta pasaportes QR',
    isDemo: true,
  },
  RECUPERADOR: {
    id: 'session-recuperador',
    displayName: 'Recuperador',
    role: 'RECUPERADOR',
    organizationName: 'Asociación de recuperadores (Demo)',
    badgeText: 'Consulta oportunidades y registra lotes',
    isDemo: true,
  },
  GESTOR: {
    id: 'session-gestor',
    displayName: 'Gestor',
    role: 'GESTOR',
    organizationName: 'ECA Cartagena (Demo)',
    badgeText: 'Verifica lotes y confirma recepciones',
    isDemo: true,
  },
  COMPRADOR: {
    id: 'session-comprador',
    displayName: 'Comprador',
    role: 'COMPRADOR',
    organizationName: 'Empresa transformadora (Demo)',
    badgeText: 'Publica demanda industrial y reserva lotes',
    isDemo: true,
  },
  ADMINISTRADOR: {
    id: 'session-admin',
    displayName: 'Administrador',
    role: 'ADMINISTRADOR',
    organizationName: 'Trazaplastic',
    badgeText: 'Supervisa operaciones, IA y auditoría',
    isDemo: true,
  },
};

/** Estado base limpio (sin registros reales previos). */
export const INITIAL_BUYER_REQUESTS: BuyerRequest[] = [];
export const INITIAL_REPORTS: CitizenReport[] = [];
export const INITIAL_OPPORTUNITIES: RecoveryOperation[] = [];
export const INITIAL_LOTS: MaterialLot[] = [];

/**
 * Puntos demostrativos originales de ReLoop_Cartagena_3D.html
 * (marcados explícitamente con `isDemo: true` y `isPriceDemoReference: true`).
 */
export const RELOOP_DEMO_BUYER_REQUESTS: BuyerRequest[] = [
  {
    id: 'req-demo-market',
    code: 'DEM-CTG-001',
    buyerOrganizationId: 'org-demo-transformadora',
    buyerName: 'Empresa transformadora (Demo)',
    materialCatalogId: 'pet_clear_bottle',
    materialLabel: 'PET transparente · Botellas de bebidas',
    requirements: [
      'Botellas PET transparentes separadas por color',
      'Sin líquidos ni contaminantes orgánicos',
      'Entrega mínima consolidada de 20 kg',
    ],
    targetQuantityKg: 100,
    minBatchKg: 20,
    frequency: 'semanal',
    pricePerKgCop: 1500,
    isPriceDemoReference: true,
    deliveryPoint: {
      name: 'Centro de recepción industrial (Demo)',
      sectorId: 'canales-cartagena',
      zoneCategory: 'canal',
      coords: { lon: -75.538636, lat: 10.410321 },
      schedule: 'Lun–Sáb · 07:00 – 17:00',
      conditions: 'Pesaje verificado en báscula y emisión de constancia digital',
    },
    committedKg: 0,
    fulfilledKg: 0,
    status: 'abierta',
    isDemo: true,
    createdAt: '2026-12-01T08:00:00.000Z',
  },
];

export const RELOOP_DEMO_OPPORTUNITIES: RecoveryOperation[] = [
  {
    id: 'op-demo-boca',
    code: 'Bocagrande',
    title: 'Playa de Bocagrande',
    buyerRequestId: 'req-demo-market',
    sectorId: 'bocagrande',
    zoneCategory: 'playa',
    coords: { lon: -75.553918, lat: 10.406583 },
    priority: 'alta',
    expectedMaterial: 'Botellas PET transparentes',
    estimatedKg: 38,
    pricePerKgCop: 1500,
    status: 'disponible',
    observations:
      'Botellas PET reportadas cerca de la playa. Cantidad estimada de la misión demostrativa.',
    isDemo: true,
    createdAt: '2026-12-08T09:15:00.000Z',
  },
  {
    id: 'op-demo-laguito',
    code: 'El Laguito',
    title: 'El Laguito',
    buyerRequestId: 'req-demo-market',
    sectorId: 'el-laguito',
    zoneCategory: 'playa',
    coords: { lon: -75.561815, lat: 10.398543 },
    priority: 'media',
    expectedMaterial: 'Envases plásticos PET',
    estimatedKg: 22,
    pricePerKgCop: 1500,
    status: 'disponible',
    observations:
      'Misión de recolección de envases plásticos en el sector turístico (demostración).',
    isDemo: true,
    createdAt: '2026-12-09T11:30:00.000Z',
  },
  {
    id: 'op-demo-centro',
    code: 'Centro',
    title: 'Centro Histórico',
    buyerRequestId: 'req-demo-market',
    sectorId: 'centro-historico',
    zoneCategory: 'zona_turistica',
    coords: { lon: -75.550057, lat: 10.422245 },
    priority: 'alta',
    expectedMaterial: 'Botellas PET transparentes',
    estimatedKg: 40,
    pricePerKgCop: 1500,
    status: 'disponible',
    observations: 'Recuperación de botellas PET en un punto de demostración del Centro Histórico.',
    isDemo: true,
    createdAt: '2026-12-10T14:20:00.000Z',
  },
];
