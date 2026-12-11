# ARQUITECTURA DE SOFTWARE — TRAZAPLAST AI

> Documento técnico unificado que integra `docs/SPEC.md` y el anexo obligatorio `docs/RETO_COMERCIAL.md` (Reto 2 — Cámara de Comercio).
> Estado: **Preparación previa a Fase 1 (Sección 25)** — Sin código de aplicación generado todavía.

---

## 1. HALLAZGOS DE INSPECCIÓN DEL REPOSITORIO

Al inspeccionar el repositorio (`c:/Users/Joaquín/Desktop/Trazaplast`) se comprobó lo siguiente:

- **Archivos existentes**: `docs/SPEC.md`, `docs/RETO_COMERCIAL.md` y **`ReLoop_Cartagena_3D.html`** (incorporado en la raíz del repositorio). No existe aún código fuente de la aplicación, configuración de Vite/Firebase ni `package.json`.
- **Análisis técnico de `ReLoop_Cartagena_3D.html`**:
  - Contiene un dataset auténtico de **OpenStreetMap** embebido en `<script type="application/json" id="reloop-cartagena-geodata">` en coordenadas métricas locales proyectadas alrededor de `(-75.552, 10.409)`:
    - `land`: polígonos de costa y bahía (`[outerRing, holes[]]`).
    - `buildings`: **3.303 edificaciones** (`858` con altura real conocida `known = 1`, resto estimada `known = 0`), formato `[heightMeters, knownFlag, flatXY]`.
    - `roads`: red vial en **3 jerarquías** (`0`, `1`, `2`), formato `[tier, flatXY]`.
    - `parks`: **2 tipos** (`0` = áreas verdes/parques, `1` = **franjas de playa/arena** como Bocagrande, El Laguito y Castillogrande), formato `[kind, flatXY]`.
    - `water`: cuerpos de agua internos (El Laguito, lagunas y canales pluviales), formato `[kind, flatXY]`.
    - `bounds`: `[-1642.32, -2212.0, 1642.32, 2212.0]` (metros locales).
  - Incluye un motor ligero en **Canvas 2D con proyección pseudo-3D** (sin requerir WebGL), rotación/pitch/zoom, toggle 2D/3D, vuelo cinematográfico con arco de zoom (`flyArc`), soporte `prefers-reduced-motion`, arcos punteados hacia el comprador (`paintLinks`), anillos de enfoque (`paintFocus`) y atribución OSM obligatoria: `© OpenStreetMap contributors · alturas estimadas cuando faltan datos`.
- **Entorno local detectado**: Windows con Node.js `v24.21.0`. En Windows PowerShell con política de ejecución restringida, `npm.ps1` queda bloqueado; los scripts locales deben invocarse mediante `npm.cmd`.

---

## 2. VISIÓN ARQUITECTÓNICA Y "CAMINO DORADO" COMERCIAL

TRAZAPLAST AI se estructura como un **centro inteligente de operaciones ambientales y comerciales** cuyo flujo principal está impulsado por la **demanda industrial real**, manteniendo los **Reportes Ciudadanos** como canal activo de detección de acumulación que alimenta oportunidades y misiones en el mapa 3D.

```mermaid
flowchart LR
    A["1. Demanda Industrial Recurrente\n(buyerRequests: material, $/kg,\nminBatchKg, targetKg, frecuencia)"] --> B["2. Oportunidades en Mapa 3D\n(Playas / Canales / Zonas turísticas\n+ Calculadora Ingreso Bruto Estimado)"]
    R["Reportes Ciudadanos\n(Foto + GPS + Inspección IA)"] -.-> B
    B --> C["3. Recolección + Cámara Asistida\n(TRAZAPLAST Vision modo rápido\nautocompleta + fallback manual 100%)"]
    C --> D["4. Registro y Consolidación de Lotes\n(lots + lotConsolidations\ntrazables individualmente)"]
    D --> E["5. Motor Determinista\n(CUMPLE / NO_CUMPLE / PENDIENTE\npor lote y por consolidado)"]
    E --> F["6. Reserva Atómica y Entrega\n(reservations + deliveries\nConstancia PDF + Pasaporte QR)"]
    F --> G["7. Cierre Económico 3 Pilares\n(Ingreso bruto recuperador, suministro\nindustrial, retorno comunitario simulado\n+ Mapa 3D en vivo)"]
```

### Principios de Diseño Transversales

1. **Separación estricta de capas**:
   - `src/domain/`: reglas puras de negocio (motor determinista de compatibilidad, calculadora de ingreso bruto, máquina de estados de reportes/lotes/consolidaciones, agregación de impacto sin doble conteo). Sin dependencias de React ni Firebase; 100% testeable con Vitest.
   - `src/services/`: contratos e implementaciones intercambiables (`DataRepository` con implementación `LocalDemoRepository` y `FirestoreRepository`; `AIProvider` con `GeminiVisionProvider` vía Cloud Functions y `DemoVisionProvider` explícitamente etiquetado).
   - `src/features/` y `src/components/`: UI desacoplada, sistema de diseño reutilizable, accesibilidad por teclado, soporte `prefers-reduced-motion` y responsive escritorio/tablet/móvil.
   - `functions/src/`: backend seguro (RBAC verificado en servidor, secretos de Gemini API, transacciones atómicas, validación Zod, auditoría).
2. **Honestidad de datos y financiera**:
   - Separación explícita en esquema y UI entre valores **estimados**, **declarados** y **verificados**.
   - Fórmula visible de ingreso bruto: `Peso (kg) × Precio ofrecido ($/kg) = Ingreso bruto estimado`, siempre acompañada de nota visible aclarando que **no equivale a ganancia neta** (no descuenta transporte, tiempo ni acondicionamiento).
   - Datos simulados, compradores demostrativos y retorno comunitario marcados con bandera `isDemo` / `isSimulated` y nunca mezclados con datos reales. Sin pagos reales ni blockchain en v1.
3. **Límites estrictos de IA**:
   - La IA asiste (detección visual, sugerencias de categoría/color/contaminación, revisión crítica en 3 etapas).
   - La IA **nunca** certifica químicamente que un polímero es PET, ni peso real, ni limpieza total, ni cumplimiento industrial, ni entregas/aprovechamientos.
   - Un riesgo detectado prevalece siempre sobre cualquier recomendación comercial mediante reglas deterministas en backend.

---

## 3. STACK TECNOLÓGICO VERIFICADO (NPM)

Todas las versiones fueron verificadas directamente contra `registry.npmjs.org` y validadas en compatibilidad cruzada para **React 19.3 + Vite 8.4 + Node.js 24** (coincidente con el entorno local `v24.21.0` y el runtime **Node.js 24 de Cloud Functions for Firebase 2nd Gen**; nótese que Node 20 ya fue retirado de Cloud Functions).

### 3.1. Frontend (`package.json` raíz)

| Capa / Rol | Paquete npm | Versión verificada | Compatibilidad / Notas |
| :--- | :--- | :--- | :--- |
| UI Framework | `react`, `react-dom` | `^19.3.1` | Base React 19 estable |
| Tipado estricto | `typescript` | `^7.0.2` | `strict: true`, `noUncheckedIndexedAccess: true` |
| Tipos React | `@types/react`, `@types/react-dom` | `^19.3.3` / `^19.3.0` | Alineados con React 19.3 |
| Bundler / Dev | `vite`, `@vitejs/plugin-react` | `^8.4.2` / `^6.3.1` | Requiere Node `^20.19 \|\| >=22.12` |
| Estilos | `tailwindcss`, `@tailwindcss/vite` | `^4.3.5` | Tailwind v4 nativo con plugin Vite (peer `vite ^8`) |
| Enrutamiento | `react-router-dom` | `^7.18.7` | Lazy loading de vistas + ruta pública `/p/:publicToken` |
| Animaciones | `motion` | `^15.0.2` | Peer `react ^19.0.0`, soporte `useReducedMotion` |
| Mapa 3D | `maplibre-gl` | `^6.22.0` | Tipos TS integrados, extrusión 3D WebGL, `flyTo`/`easeTo` |
| Backend cliente | `firebase` | `^13.5.0` | SDK modular (Auth, Firestore, Storage, Functions) |
| Validación | `zod` | `^4.6.7` | Esquemas compartidos de formularios, dominio y respuestas IA |
| Gráficas | `recharts` | `^3.11.3` | Peer `react ^19.0.0` nativo para dashboard de impacto |
| Constancias PDF | `jspdf` | `^4.2.1` | Generación cliente de Constancia de Entrega y Trazabilidad |
| Códigos QR | `qrcode`, `@types/qrcode` | `^1.5.4` / `^1.5.6` | Genera DataURL (para jsPDF) y Canvas/SVG (para UI) |
| Iconografía | `lucide-react` | `^1.90.0` | Peer `react ^19.0.0`, tree-shakable |
| Pruebas | `vitest`, `@testing-library/react`, `jsdom` | `^5.1.2` / `^16.3.3` / `^31.2.0` | Peer `vite ^8.0.0`, Node 24 compatible |

### 3.2. Backend (`functions/package.json` — Firebase Functions 2nd Gen)

| Capa / Rol | Paquete npm | Versión verificada | Compatibilidad / Notas |
| :--- | :--- | :--- | :--- |
| Runtime | Node.js | `24` (`engines.node: "24"`) | Soportado oficialmente en Cloud Functions 2nd Gen |
| Functions SDK | `firebase-functions` | `^7.4.0` | Triggers HTTPS Callable v2 + secrets (`defineSecret`) |
| Admin SDK | `firebase-admin` | `^14.6.0` | Requiere Node `>=22`; peer compatible con `firebase-functions ^7` |
| IA Multimodal | `@google/genai` | `^3.9.0` | SDK oficial unificado de Gemini API (reemplaza `@google/generative-ai`) |
| Validación | `zod` | `^4.6.7` | Validación estricta de inputs y salidas estructuradas de Gemini |

---

## 4. ESTRATEGIA GEOESPACIAL 3D, EXTRACCIÓN OSM Y FALLBACK 2D/OFFLINE

### 4.1. Extracción desde `ReLoop_Cartagena_3D.html` hacia `public/data/`

Se reutilizará íntegramente el dataset auténtico OSM y los patrones de navegación de `ReLoop_Cartagena_3D.html`, extrayéndolos mediante un script determinista (`scripts/extract-reloop-data.mjs`) en Fase 1 hacia `public/data/` para desacoplarlos del HTML monolítico y alimentar tanto a **MapLibre GL JS (3D WebGL)** como al **Fallback Canvas 2D sin WebGL / Offline**:

**Proyección exacta detectada en `ReLoop_Cartagena_3D.html`:**
- Origen local: `lon0 = -75.552`, `lat0 = 10.409`.
- Directa (WGS84 → metros locales): `x = (lon + 75.552) * 111320 * cos(10.409°)`, `y = (lat - 10.409) * 110600`.
- Inversa exacta (metros locales → WGS84 GeoJSON para MapLibre GL JS):
  - `lon = x / (111320 * cos(10.409°)) - 75.552`
  - `lat = y / 110600 + 10.409`

```text
public/data/
├── attribution.json              # "© OpenStreetMap contributors · alturas estimadas cuando faltan datos" (ODbL)
├── cartagena-local.json          # Dataset métrico original extraído (3.303 edificios, costa, vías, playas, agua) para Fallback 2D/Offline
├── cartagena-land.geojson        # Costa y bahía OSM convertidas a WGS84 para MapLibre GL JS offline
├── cartagena-buildings.geojson   # 3.303 edificaciones OSM en WGS84 con propiedades height y heightKnown (858 conocidas) para fill-extrusion 3D
├── cartagena-roads.geojson       # Red vial OSM en WGS84 con propiedad tier (0, 1, 2)
├── cartagena-parks.geojson       # Áreas verdes (kind=0) y franjas de playa/arena (kind=1) en WGS84
├── cartagena-water.geojson       # Cuerpos de agua internos y canales (El Laguito, lagunas, canales) en WGS84
└── cartagena-zones.geojson       # Sectores operativos clasificados en: playa | canal | zona_turistica + presets de cámara
```

**Patrones de `ReLoop_Cartagena_3D.html` que se preservan y extienden:**
1. **Navegación cinematográfica**: presets por sector (`Vista general`, `Bocagrande`, `El Laguito`, `Castillogrande`, `Centro Histórico`, `Getsemaní`, `Canales`), vuelo con arco de zoom (`flyArc`) y respeto estricto a `prefers-reduced-motion`.
2. **Controles de cámara en UI**: rotación izquierda/derecha, zoom +/-, cambio instantáneo 2D/3D (`pitch`), y retorno a vista panorámica.
3. **Capas visuales operativas**: anillos de enfoque (`paintFocus`) sobre el punto seleccionado, arcos punteados de conexión (`paintLinks`) desde puntos/lotes hacia el comprador industrial, y etiquetas de sectores (Mar Caribe, Bahía de Cartagena, Bocagrande, Getsemaní, Castillogrande).
4. **Atribución OSM intacta**: `<MapAttribution />` lee `public/data/attribution.json` y muestra de forma permanente `© OpenStreetMap contributors · alturas estimadas cuando faltan datos` (con enlace a `openstreetmap.org/copyright`) en **ambos** motores (MapLibre 3D y Fallback Canvas 2D/Offline).

### 4.2. Territorio Activo (Reto 2)

El mapa integra explícitamente las 3 categorías territoriales del reto:
- **Playas** (`playa`): franjas costeras (`parks.kind === 1`) de Bocagrande, El Laguito y Castillogrande.
- **Canales** (`canal`): cuerpos de agua internos (`water`) y bordes de canales pluviales de Cartagena.
- **Zonas turísticas** (`zona_turistica`): Centro Histórico, Getsemaní y corredor turístico.

**Capas y filtros interactivos:**
- Marcadores de reportes ciudadanos, oportunidades/misiones activas (con precio/kg visible), centros de entrega/compradores y arcos de conexión hacia puntos de recepción.
- Código de color accesible (con icono/etiqueta textual para no depender solo del color): Rojo (`urgente/riesgo`), Naranja (`pendiente`), Amarillo (`en recuperación`), Azul (`entregado`), Verde (`aprovechamiento confirmado`), Gris (`pendiente validación`).
- **Panel de zona dinámico**: al seleccionar cualquier sector del mapa, consulta el estado reactivo del repositorio y muestra en tiempo real: demanda industrial activa, oportunidades abiertas con $/kg, lotes asociados y **kg recuperados acumulados** (separando declarados vs verificados).

### 4.3. Fallback 2D sin WebGL y Modo Offline

- Al inicializar `MapViewport`, se ejecuta `detectWebGLSupport()` (verifica contexto `webgl2`/`webgl` y escucha `webglcontextcreationerror`).
- **Modo 3D (MapLibre GL JS)**: utiliza un estilo JSON **100% local/offline** montado sobre los GeoJSON de `public/data/` (`cartagena-land`, `cartagena-water`, `cartagena-parks`, `cartagena-roads`, `cartagena-buildings` con `fill-extrusion`), por lo que renderiza Cartagena 3D completa sin exigir API key ni tiles remotos.
- **Fallback sin WebGL (`CartagenaCanvasFallback`)**: en lugar de degradar a un mapa plano pobre, reutiliza el **motor Canvas 2D con proyección isométrica/2D probado de `ReLoop_Cartagena_3D.html`** alimentado por `public/data/cartagena-local.json`. Funciona en cualquier navegador/dispositivo sin WebGL y sin internet, manteniendo exactamente las mismas interacciones (pan, zoom, rotación, toggle 2D/3D, filtros Playas/Canales/Zonas turísticas, clic en marcadores, arcos hacia compradores, panel de zona vivo y atribución OSM).

### 4.4. Arquitectura UI/UX: Dos Shells y Escenario 3D Persistente (`SpatialMapStage`)

Para mantener consistencia total en las Fases 1–5 (identidad **Trazaplastic**, tipografía **Roboto** y paleta definida en `docs/UI_UX_DESIGN.md` / `docs/UI_CONTRACT.md`), la capa de presentación se organiza sobre dos shells que comparten un único escenario 3D persistente:

- **Escenario persistente (`SpatialMapStage` + `MapCameraContext`)**: montado de forma fija (`z-0`) a nivel de aplicación (`src/app/App.tsx`). Ni MapLibre GL JS 3D ni su fallback Canvas 2D se desmontan al cambiar de ruta, eliminando parpadeos y recreaciones de contexto WebGL:
  - **Landing (`/`)**: vista aérea panorámica de Cartagena con deriva orbital lentísima (`drift: true`, desactivada con `prefers-reduced-motion`).
  - **Landing → Mapa (`/mapa`)**: el bloque editorial se repliega mientras la cámara vuela (`flyTo`) hacia la ciudad y las cápsulas HUD entran en cascada (`stagger: 0.05s`).
  - **Mapa ↔ Dashboard (`/dashboard`)**: la cámara reencuadra con `padding` animado dejando Cartagena visible en el 65 % izquierdo mientras el panel operativo derecho (35 %) y los 4 `KpiCard` ocupan su posición.
  - **Selección de marcador/zona**: vuelo curvo con `padding` lateral (evitando que el `FloatingDrawer` de `380 px` tape el punto), anillo de enfoque y trazado progresivo de curva Bézier hacia comprador (trazo discontinuo si es ruta ilustrativa, sólido si es real).
  - **Vistas operativas sin mapa protagonista**: alejamiento suave de profundidad (`veilIn`) bajo un velo translúcido `#F5F6F0/94` con `AnimatePresence`.
- **Shell Público (`/`)**: sin sidebar, encabezado superior limpio con `BrandLogo`, hero conectado al mapa 3D, recorrido interactivo de 5 etapas y Bento Grid por audiencia.
- **Shell Operativo (`src/app/AppShell.tsx`)**:
  - Escritorio (`>= 768 px`): sidebar izquierda fija de `240 px` en Verde petróleo (`#14322F`) con indicador deslizante `layoutId` y barra superior compacta (`56 px`) con `RoleSwitcher`.
  - Móvil (`< 768 px`): barra inferior fija con *safe-area* y 5 accesos (`Inicio`, `Mapa`, botón central protagonista **Escanear** en Naranja coral `#E58A56`, `Mis registros`, `Perfil`).

---

## 5. MODELO DE DATOS UNIFICADO (18 COLECCIONES)

Unifica las **17 colecciones** de la Sección 17 de `docs/SPEC.md` más la colección **`lotConsolidations`** y la extensión recurrente de **`buyerRequests`** de `docs/RETO_COMERCIAL.md`. Todos los documentos incluyen `id`, `createdAt`, `updatedAt` (timestamps del servidor en Firestore) y `isDemo?: boolean`.

### 5.1. Catálogo de Colecciones

| # | Colección | Propósito y Campos Clave | Relaciones / Reglas |
| :-: | :--- | :--- | :--- |
| 1 | `users` | Perfil y rol (`CIUDADANO`, `RECUPERADOR`, `GESTOR`, `COMPRADOR`, `ADMINISTRADOR`), `organizationId`, `displayName`, `active`. | Custom Claims en Firebase Auth sincronizados; el cliente nunca auto-escala su rol. |
| 2 | `organizations` | Empresas compradoras, gestores, asociaciones de recuperadores (`type`, `name`, `nitMasked`, `sectorId`, `verifiedByAdmin`, `isDemo`). | Referenciada por `users`, `buyerRequests`, `deliveries`. |
| 3 | `reports` | Reportes ciudadanos (`code`, `reporterId`, `coords`, `sectorId`, `zoneCategory`, `declaredMaterial`, `description`, `photoUrls`, `aiConsentAt`, `status`, `latestInspectionId`). | Estados: `borrador` → `reportado` → `en_analisis` → `pendiente_revision` → `disponible_recuperacion` → `en_recuperacion` → `recuperacion_registrada` → `cerrado`/`cancelado`. **Nunca** suma kg recuperados. |
| 4 | `inspections` | Resultados de TRAZAPLAST Vision (`targetType: 'report' \| 'lot_draft'`, `targetId`, `mode: 'fast' \| 'deep'`, `provider`, `model`, `protocolVersion`, `stages`, `structuredResult`, `deterministicDecision`, `humanReview`, `isSimulated`). | Conserva respuesta original de IA + corrección humana separada. |
| 5 | `recoveryOperations` | Misiones/oportunidades de recuperación (`code`, `reportId?`, `buyerRequestId?`, `coords`, `sectorId`, `zoneCategory`, `priority`, `assignedRecovererId?`, `expectedMaterial`, `estimatedPricePerKgCop?`, `status`, `beforePhotoUrls`, `afterPhotoUrls`, `outcomeNotes`). | Estados: `disponible`, `asignada`, `en_proceso`, `completada`, `cancelada`, `requiere_revision`. |
| 6 | `lots` | Lotes individuales recuperados (`code`, `publicToken` UUID/nanoid no predecible, `sourceReportIds`, `sourceOperationIds`, `materialCatalogId` inicial `pet_clear_bottle`, `declaredMaterial`, `verifiedMaterial?`, `presentation`, `color`, `declaredWeightKg`, `verifiedWeightKg?`, `contaminationLevel`, `conditioning[]`, `pendingChecks[]`, `responsibleUserId`, `organizationId?`, `sectorId`, `zoneCategory`, `consolidationId?`, `status`, `aiAssistedDraft?`). | Nunca sobrescribe datos declarados con verificados; ambos coexisten. Cada lote permanece individualmente trazable incluso dentro de una consolidación. |
| 7 | `lotEvidence` | Evidencias fotográficas/documentales del lote (`lotId`, `stage`, `storagePath`, `publicAuthorized`, `uploadedBy`, `caption`). | Solo `publicAuthorized: true` se expone en el Pasaporte QR. |
| 8 | `lotChecks` | Verificaciones técnicas hechas por `GESTOR`/`ADMINISTRADOR` (`lotId`, `checkType`, `result: 'aprobado' \| 'observado' \| 'rechazado'`, `verifiedWeightKg?`, `notes`, `checkedBy`). | Append-only (no borra verificaciones previas). |
| 9 | `lotEvents` | Línea de tiempo inmutable del lote (`lotId`, `eventType`, `actorId`, `actorRole`, `organizationId?`, `publicSummary`, `metadata`). | Alimenta el timeline del Pasaporte Digital QR sin exponer PII. |
| 10 | `buyerRequests` *(extendida Reto 2)* | Demanda industrial recurrente (`code`, `buyerOrganizationId`, `createdBy`, `materialCatalogId`, `requirements[]`, `targetQuantityKg`, `minBatchKg`, `frequency: 'unica' \| 'semanal' \| 'quincenal' \| 'mensual'`, `pricePerKgCop`, `isPriceDemoReference`, `deliveryPoint: { name, sectorId, zoneCategory, coords, schedule, conditions }`, `committedKg`, `fulfilledKg`, `status`, `isDemo`). | Impulsa la vista de Oportunidades de Recuperación y el progreso hacia la meta periódica. |
| 11 | `lotConsolidations` *(nueva Reto 2)* | Agrupación de lotes individuales compatibles para cubrir `minBatchKg` o `targetQuantityKg` (`code`, `buyerRequestId`, `managerUserId`, `lotIds[]`, `participants: [{ lotId, recovererId, weightKg, shareRatio, estimatedGrossCop }]`, `totalDeclaredKg`, `totalVerifiedKg`, `compatibilitySummary`, `blockingLotIds[]`, `status: 'abierta' \| 'lista' \| 'reservada' \| 'entregada' \| 'cancelada'`). | El motor determinista valida **cada lote integrante** y el total consolidado; si un lote falla o está pendiente, se registra en `blockingLotIds`. |
| 12 | `matches` | Evaluaciones del motor determinista (`targetType: 'lot' \| 'consolidation'`, `targetId`, `buyerRequestId`, `overallStatus: 'compatible' \| 'incompatible' \| 'pendiente_verificacion'`, `ruleResults[]`, `blockingReasons[]`, `computedAt`). | Determinista y reproducible; jamás basado únicamente en IA. |
| 13 | `reservations` | Reservas atómicas de lote o consolidado (`targetType: 'lot' \| 'consolidation'`, `targetId`, `buyerRequestId`, `buyerOrganizationId`, `reservedKg`, `agreedPricePerKgCop`, `status: 'activa' \| 'confirmada' \| 'liberada' \| 'expirada'`, `expiresAt`). | Protegida por transacción Firestore (`runTransaction`) para impedir dobles reservas. |
| 14 | `deliveries` | Recepción física confirmada (`code`, `reservationId`, `buyerRequestId`, `targetType`, `targetId`, `lotIds[]`, `deliveredByUserId`, `receivedByUserId`, `receiverOrganizationId`, `dispatchedWeightKg`, `receivedWeightKg`, `materialCondition`, `evidenceUrls[]`, `observations`, `confirmedAt`, `utilizationConfirmedAt?`, `utilizationEvidenceUrls[]`, `economicSummary`). | No se puede confirmar aprovechamiento sin `utilizationEvidenceUrls` no vacío. Genera `documents` (Constancia PDF + QR) y actualiza `buyerRequests.fulfilledKg`. |
| 15 | `documents` | Metadatos de constancias PDF y pasaportes (`type: 'constancia_entrega' \| 'evidencia_aprovechamiento'`, `deliveryId?`, `lotId?`, `code`, `qrUrl`, `storagePath?`, `issuedAt`, `disclaimerText`). | Nunca etiquetado como "certificado legal de aprovechamiento/disposición final". |
| 16 | `transactions` | Registro económico trazable de operación cerrada (`deliveryId`, `buyerRequestId`, `currency: 'COP'`, `totalGrossCop`, `pricePerKgCop`, `acceptedWeightKg`, `participantBreakdowns[]`, `grossOnlyDisclaimer`, `isSimulated`, `paymentIntegrated: false`). | Refleja participación proporcional de cada recuperador cuando proviene de `lotConsolidations`. |
| 17 | `impactAllocations` | Simulación transparente de retorno comunitario (`deliveryId`, `transactionId`, `isSimulated: true`, `allocations: { environmentalEducationCop, beachProtectionCop, communityFundCop }`, `basisDescription`, `disclaimer`). | Estrictamente separada de dinero real; nunca presentada como fondo recaudado. |
| 18 | `auditLogs` | Registro inmutable de acciones sensibles (`actorId`, `actorRole`, `action`, `resourceType`, `resourceId`, `beforeState?`, `afterState?`, `reason?`, `ipHash?`, `timestamp`). | Solo escritura desde servidor/backend; lectura exclusiva `ADMINISTRADOR`. |

### 5.2. Índices Compuestos Planificados (`firestore.indexes.json`)

- `reports`: `(sectorId, status, createdAt DESC)` y `(zoneCategory, status)`.
- `buyerRequests`: `(status, materialCatalogId, createdAt DESC)` y `(deliveryPoint.zoneCategory, status)`.
- `lots`: `(status, materialCatalogId, sectorId)` y `(responsibleUserId, createdAt DESC)` y `(publicToken)` (único/lookup).
- `lotConsolidations`: `(buyerRequestId, status)` y `(status, createdAt DESC)`.
- `deliveries`: `(receiverOrganizationId, confirmedAt DESC)` y `(buyerRequestId, confirmedAt DESC)`.
- `lotEvents`: `(lotId, createdAt ASC)`.
- `auditLogs`: `(resourceType, resourceId, timestamp DESC)`.

---

## 6. ARQUITECTURA DE CARPETAS (SECCIÓN 18 + RETO 2)

```text
trazaplast/
├── docs/
│   ├── SPEC.md
│   ├── RETO_COMERCIAL.md
│   └── ARCHITECTURE.md
├── public/
│   └── data/                        # Dataset OSM local + atribución + zonas Playas/Canales/Turísticas
├── src/
│   ├── app/                         # Router, layouts, providers (Auth, DemoMode, Toast), error boundaries
│   ├── components/                  # Sistema de diseño: Button, Card, Modal, Badge, Table, Skeleton, Toast, EmptyState
│   ├── domain/                      # Lógica pura 100% testeable (sin React/Firebase)
│   │   ├── compatibility/           # Motor determinista por lote individual y por consolidado
│   │   ├── economics/               # Calculadora ingreso bruto + distribución proporcional + simulación 3 pilares
│   │   ├── impact/                  # Agregación sin doble conteo + separación estimado/declarado/verificado
│   │   ├── stateMachines/           # Transiciones válidas de reports, operations, lots, consolidations, deliveries
│   │   ├── vision/                  # Esquemas Zod de IA + reglas deterministas de seguridad/riesgo
│   │   └── assistant/               # Contratos Function Calling (Sección 16, fase futura segura)
│   ├── features/
│   │   ├── auth/                    # Login, selector de rol en Modo Demo, guards RBAC
│   │   ├── map/                     # MapLibre 3D, Fallback 2D SVG, controles cámara, capas Reto 2, panel de zona vivo
│   │   ├── reports/                 # Formulario móvil ciudadano, geolocalización, consentimiento IA
│   │   ├── vision/                  # Cámara asistida rápida (autocompletado) + Laboratorio de 3 etapas
│   │   ├── operations/              # Vista "Oportunidades de Recuperación" + misiones + calculadora $/kg
│   │   ├── lots/                    # Registro de lotes, verificaciones gestor, Consolidación de lotes (lotConsolidations)
│   │   ├── passports/               # Vista pública Pasaporte Digital + QR + timeline sin PII
│   │   ├── marketplace/             # Demanda industrial recurrente, compatibilidad determinista, reservas atómicas
│   │   ├── deliveries/              # Recepción, Constancia PDF+QR, Resumen Económico 3 pilares, aprovechamiento
│   │   ├── impact/                  # Dashboard Recharts con filtros y KPIs honestos
│   │   └── admin/                   # Supervisión IA, auditorías, organizaciones, Modo Demo Guiada para jurado
│   ├── services/
│   │   ├── repository/              # Interfaces + LocalDemoRepository (localStorage/memory) + FirestoreRepository
│   │   ├── vision/                  # AIProvider + GeminiFunctionsProvider + DemoVisionProvider
│   │   ├── pdf/                     # Generador jsPDF + QR embebido
│   │   └── firebase/                # Inicialización modular Firebase + soporte Emulators
│   ├── hooks/                       # Hooks compartidos (useZoneActivity, useWebGLSupport, useReducedMotion, etc.)
│   ├── types/                       # Tipos TypeScript estrictos derivados de esquemas Zod
│   └── lib/                         # Utilidades (formato COP, compresión imagen cliente, geoproyección 2D)
├── functions/
│   ├── package.json                 # Node 24, firebase-functions ^7.4, firebase-admin ^14.6, @google/genai ^3.9, zod ^4.6
│   └── src/
│       ├── auth/                    # Verificación RBAC en servidor
│       ├── vision/                  # Endpoints Gemini (modo rápido + modo profundo 3 etapas + rate limit)
│       ├── marketplace/             # Transacciones atómicas de reserva y consolidación
│       ├── deliveries/              # Confirmación de entrega, actualización fulfilledKg y auditoría
│       └── assistant/               # Stubs seguros de contratos Function Calling (Sección 16)
├── tests/                           # Pruebas unitarias y de integración Vitest (dominio + flujos críticos)
├── firestore.rules                  # RBAC estricto sin lecturas/escrituras globales abiertas
├── firestore.indexes.json
├── storage.rules                    # Validación MIME, tamaño máximo y control de acceso por rol
├── firebase.json
└── .env.example                     # Plantilla sin secretos reales
```

---

## 7. COMPONENTES CRÍTICOS DE LÓGICA DE NEGOCIO

### 7.1. Motor Determinista de Compatibilidad (Individual y Consolidado)
- Compara cada requisito de `buyerRequests` (tipo de material, color, presentación, nivel de contaminación, acondicionamiento, cantidad mínima) contra los atributos **verificados** del lote.
- Produce tres estados por requisito: `CUMPLE`, `NO_CUMPLE`, `PENDIENTE_VERIFICACION`.
- **Regla de consolidación (`lotConsolidations`)**:
  1. Evalúa cada lote integrante individualmente.
  2. Suma pesos válidos contra `minBatchKg` y `targetQuantityKg`.
  3. Si cualquier lote integrante tiene un requisito obligatorio en `NO_CUMPLE` o `PENDIENTE_VERIFICACION`, el consolidado queda bloqueado y reporta exactamente `blockingLotIds` y las verificaciones faltantes antes del traslado.

### 7.2. TRAZAPLAST Vision (`AIProvider`)
- **Modo Rápido (1 llamada — Cámara Asistida en registro)**: recibe foto comprimida del recuperador, valida con Zod la detección visual (presencia de botellas/plástico, categoría sugerida, color visible, estado aparente) y autocompleta el formulario marcando cada campo como *Sugerencia de IA*. Fallback manual 100% disponible si falla cámara o API.
- **Modo Profundo (3 etapas — Laboratorio de Inspección)**: (1) Análisis general de escena, (2) Análisis de detalle por recortes/cuadrantes solapados evitando duplicación de objetos, (3) Revisión crítica contrastada contra evidencia original.
- **Seguridad y control**: API Key exclusivamente en Firebase Functions (`defineSecret('GEMINI_API_KEY')`), sanitización contra prompt-injection en imágenes, límites de cuota por usuario, nunca sustituir silenciosamente un fallo de API real por un resultado simulado.

### 7.3. Contratos del Asistente Operativo (Sección 16)
Se definirán en `src/domain/assistant/tools.ts` los esquemas tipados (Zod) para las 9 herramientas (`consultarReportes`, `consultarLote`, `analizarFotografia`, `buscarCompradores`, `recomendarRecuperacion`, `consultarIndicadores`, `enfocarMapa`, `resaltarPuntos`, `prepararInforme`) con política de solo lectura por defecto y aprobación humana + validación backend obligatoria para cualquier mutación. Sin consultas libres a Firestore ni ejecución de código generado.

---

## 8. PLAN DE IMPLEMENTACIÓN POR FASES (REAJUSTADO AL RETO 2)

Siguiendo la Sección 5 de `docs/RETO_COMERCIAL.md` y la Sección 22 de `docs/SPEC.md`, cada fase se compila, valida en tipos y prueba antes de avanzar a la siguiente:

| Fase | Alcance Prioritario | Criterio de Verificación |
| :--- | :--- | :--- |
| **Fase 1** | Base del proyecto (Vite 8 + React 19 + TS estricto + Tailwind 4 + Vitest), sistema de diseño **Trazaplastic** (`docs/UI_UX_DESIGN.md` y `docs/UI_CONTRACT.md`, tipografía Roboto, paleta diurna `#14322F` / `#397D9B` / `#E58A56` / `#F5F6F0`), dos shells (Público y Operativo), escenario 3D persistente (`SpatialMapStage` + `MapCameraContext`), Landing, Dashboard base, Modo Demo local, **Mapa 3D de Cartagena** con dataset OSM en `public/data/`, categorías *Playas / Canales / Zonas turísticas*, panel de zona reactivo y Fallback Canvas sin WebGL. | Build limpio, mapa 3D diurno y fallback Canvas operativos sin desmontarse entre `/`, `/dashboard` y `/mapa`, atribución OSM permanente y panel de zona conectado al repositorio. |
| **Fase 2** | **Núcleo comercial + Cámara asistida**: Demanda industrial recurrente (`buyerRequests`), vista **Oportunidades de Recuperación** con calculadora de ingreso bruto estimado (con nota de honestidad financiera), **TRAZAPLAST Vision** (cámara asistida modo rápido + laboratorio 3 etapas + fallback manual + Cloud Function Gemini), y **Reportes Ciudadanos** conectados al mapa 3D. | Flujo Demanda → Oportunidad → Foto/Cámara → Reporte/Borrador operativo en Modo Demo y con contrato Gemini validado por Zod. |
| **Fase 3** | **Lotes, Consolidación y Compatibilidad**: Registro y verificación de lotes (`lots`, `lotChecks`, `lotEvents`), **Agrupación/Consolidación (`lotConsolidations`)**, **Motor Determinista** individual y consolidado, **Reservas atómicas** y **Pasaporte Digital QR** público (`/p/:publicToken`). | Pruebas unitarias Vitest cubriendo motor determinista, bloqueos por lote, anti-doble reserva y render/lectura de QR sin PII. |
| **Fase 4** | **Entrega, Constancia y Beneficio**: Confirmación de recepción (`deliveries`), generación de **Constancia PDF + QR** (`jsPDF` + `qrcode`), **Resumen Económico de 3 pilares** (con distribución proporcional en consolidados), registro de aprovechamiento con evidencia obligatoria y actualización en vivo del mapa 3D. | PDF descargable con QR funcional, progreso `fulfilledKg` actualizado y mapa 3D reflejando kg recuperados sin doble conteo. |
| **Fase 5** | **Impacto, Auditoría y Demo Guiada**: Dashboard de impacto (Recharts + filtros por fecha/sector/material/org), contratos del Asistente (Sección 16), **Modo Demo Guiada** paso a paso para el jurado siguiendo el Camino Dorado, reglas `firestore.rules` y `storage.rules`, pruebas integrales (18 criterios Sección 23) y `README.md` completo. | `tsc --noEmit`, `vitest run` y `vite build` en verde; recorrido completo de jurado verificable sin credenciales externas. |

---

## 9. RIESGOS, MITIGACIONES Y DEPENDENCIAS

### 9.1. Riesgos Técnicos y Operativos

| Riesgo | Impacto | Mitigación Arquitectónica |
| :--- | :---: | :--- |
| **Ausencia o desincronización de datos geográficos OSM** | Bajo *(mitigado)* | `ReLoop_Cartagena_3D.html` ya está integrado en el repositorio con 3.303 edificios, costa, vías, playas y agua OSM reales; `scripts/extract-reloop-data.mjs` genera `public/data/` de forma reproducible. |
| **Dispositivos del jurado o móviles sin WebGL / sin internet**. | Alto | Estilo MapLibre 100% respaldado por GeoJSON locales + detección automática WebGL con Fallback Canvas 2D/isométrico reutilizado de `ReLoop_Cartagena_3D.html` y atribución OSM intacta. |
| **Fallo, cuota agotada o latencia de Gemini API** durante la demo. | Alto | Modo Demo desacoplado explícitamente etiquetado; en modo real, error claro sin sustitución silenciosa; formulario manual 100% funcional sin cámara/IA; UI no bloqueante. |
| **Dobles reservas o inconsistencia en `committedKg` / `fulfilledKg`**. | Alto | Transacciones atómicas (`runTransaction` en Firestore y lock transaccional en `LocalDemoRepository`) + pruebas de concurrencia. |
| **Doble conteo de kilogramos** al cambiar de estado reportes/lotes/consolidaciones. | Alto | Función pura única en `src/domain/impact/` que deduplica por `lotId` y separa estrictamente *reportado*, *declarado*, *verificado*, *entregado* y *aprovechado*. |
| **Confusión entre ingreso bruto y ganancia neta o dinero simulado vs real**. | Medio | Componentes de UI dedicados con avisos obligatorios en calculadora, constancias, transacciones y retorno comunitario simulado. |
| **Política de ejecución de PowerShell en Windows** (`npm.ps1` bloqueado). | Bajo | Uso consistente de `npm.cmd` en comandos locales y documentación explícita en `README.md`. |
| **Compatibilidad de versiones recientes** (Vite 8, React 19.3, Zod 4, TS 7). | Medio | Todas las peer dependencies verificadas en npm antes de instalar; validación temprana en Fase 1 con `tsc --noEmit`, `vitest` y `vite build`. |

### 9.2. Dependencias Externas

- **Modo Demo (Fase 1–5 evaluable por jurado)**: **Cero dependencias externas obligatorias** (funciona 100% local con `public/data/` y `LocalDemoRepository`).
- **Modo Producción / Nube**:
  - Proyecto Firebase (Authentication, Firestore, Storage, Cloud Functions 2nd Gen con plan Blaze habilitado para llamadas externas a Gemini).
  - Secreto `GEMINI_API_KEY` configurado únicamente en Firebase Secrets / `.env` del servidor (`functions/`).
  - Conectividad opcional para tiles base enriquecidos (el mapa 3D y 2D funcionan igualmente con los GeoJSON locales de OSM).
