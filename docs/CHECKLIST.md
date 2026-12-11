# Checklist de Funcionalidades y Aceptación — Trazaplastic

| # | Requisito / Criterio de aceptación (SPEC & Reto Comercial) | Estado | Evidencia en código |
| :-: | :--- | :-: | :--- |
| 1 | Identidad visual Trazaplastic, `BrandLogo`, tipografía Roboto + `tabular-nums`, bordes `1px` y `TruthBadge` | Cumplido | `src/index.css`, `src/components/BrandLogo.tsx`, `src/components/TruthBadge.tsx` |
| 2 | Escenario 3D persistente (`SpatialMapStage`) sin desmontar WebGL + fallback Canvas 2D + reconocimiento de coordenadas | Cumplido | `src/features/map/SpatialMapStage.tsx`, `MapLibreCartagena3D.tsx`, `CartagenaCanvasFallback.tsx`, `OperationsMapPage.tsx` |
| 3 | Demanda industrial recurrente (`buyerRequests`), Panel Empresarial, Mercado de Oportunidades y calculadora de ingreso bruto | Cumplido | `src/features/marketplace/OpportunitiesPage.tsx`, `src/domain/economics/economics.ts` |
| 4 | Panel Económico del Recuperador ("Tu esfuerzo tiene valor": estimados, acordados, confirmados, costos y neto estimado) | Cumplido | `src/features/marketplace/OpportunitiesPage.tsx`, `src/domain/economics/economics.ts` |
| 5 | Backend `functions/src` con Gemini API (1 llamada y 3 etapas) + Zod + reglas deterministas de seguridad | Cumplido | `functions/src/visionService.ts`, `functions/src/index.ts`, `src/domain/vision/visionSchema.ts` |
| 6 | Escáner con cámara asistida, fallback manual 100 %, Reporte Ciudadano 3 pasos y Laboratorio Visual 3 etapas | Cumplido | `src/features/reports/ReportsAndVisionPage.tsx`, `src/services/ai/aiProvider.ts` |
| 7 | Operaciones de recuperación, Lotes (declarado vs. verificado), historial inmutable y Consolidación (`lotConsolidations`) | Cumplido | `src/features/lots/LotsAndCompatibilityPage.tsx`, `src/services/repository/DemoRepository.tsx` |
| 8 | Motor determinista de compatibilidad (`cumple` / `no_cumple` / `pendiente_verificacion`) + lotes bloqueantes + reservas atómicas | Cumplido | `src/domain/compatibility/compatibilityEngine.ts`, `src/services/repository/DemoRepository.tsx` |
| 9 | Pasaporte Digital QR público (`/pasaporte/:publicId`) con 6 hitos y filtrado estricto de privacidad | Cumplido | `src/features/passports/PassportPage.tsx`, `src/domain/passport/publicPassport.ts`, `src/lib/qrCode.ts` |
| 10 | Panel del Gestor Ambiental, Entregas, bloqueo de aprovechamiento sin evidencia, 3 pilares y Constancia PDF + QR (`jsPDF`) | Cumplido | `src/features/lots/LotsAndCompatibilityPage.tsx`, `src/lib/pdfReceipt.ts` |
| 11 | Dashboard de Impacto (Recharts) sin doble conteo, filtros completos y simulación económica honesta sin CO₂ inventado | Cumplido | `src/features/impact/ImpactPage.tsx`, `src/domain/impact/impactMetrics.ts` |
| 12 | Contratos tipados de las 9 herramientas del Asistente Operativo (Function Calling) con aprobación humana | Cumplido | `src/domain/assistant/assistantTools.ts` |
| 13 | Modo Demo Guiada para el Jurado (Real / Simulado / Visión futura) | Cumplido | `src/components/JuryDemoGuide.tsx`, `src/app/AppShell.tsx` |
| 14 | Reglas de seguridad Firestore y Storage basadas en roles + `.env.example` + cero `PhasePlaceholderPage` | Cumplido | `firestore.rules`, `storage.rules`, `.env.example`, `src/app/App.tsx` |
