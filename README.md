# Trazaplastic · Economía Circular Trazable en Cartagena de Indias

Plataforma web y móvil-first que conecta la recuperación de plástico en Cartagena de Indias con la demanda recurrente de la industria local, integrando cartografía 3D interactiva (MapLibre GL + fallback Canvas 2D), inspección visual asistida (**TRAZAPLAST Vision**), motor determinista de compatibilidad, consolidación de lotes, pasaporte digital QR, constancias PDF y analítica de impacto ambiental y económico.

## Requisitos previos

- **Node.js 20+** y **npm 10+**

## Instalación y ejecución rápida (Modo Demostración)

El Modo Demostración funciona **100 % local sin Firebase ni credenciales externas**:

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. Para la presentación ante el jurado, haz clic en el botón **Demo Jurado** en la barra superior operativa para recorrer paso a paso el Camino Dorado.

## Scripts disponibles

- `npm run dev` — servidor de desarrollo Vite
- `npm run typecheck` — comprobación estricta de tipos TypeScript (`tsc --noEmit`)
- `npm run test` — ejecución de pruebas automatizadas con Vitest
- `npm run build` — compilación de producción (`dist/`)

## Configuración segura de Gemini API (TRAZAPLAST Vision en servidor)

La clave de Gemini **jamás** se expone en el frontend (`VITE_*`). El análisis visual real corre en `functions/src/visionService.ts`:

1. Copia `.env.example` a `.env` (para frontend) y define las variables de servidor en tu entorno de `functions/`:
   - `GEMINI_API_KEY`: clave secreta de Google AI Studio / Vertex
   - `GEMINI_VISION_MODEL`: por defecto `gemini-2.5-flash`
   - `TRAZAPLASTIC_FUNCTIONS_SERVE=true` y `PORT=8787` (si lo levantas como servicio HTTP local)
2. En el frontend, apunta `VITE_VISION_API_URL=http://localhost:8787/vision/analyze`.
3. **Regla de honestidad:** si `VITE_VISION_API_URL` está configurada y el servicio real falla, la aplicación muestra un error claro y **nunca** sustituye silenciosamente el análisis real por una simulación.

## Reglas de seguridad de Firebase

- `firestore.rules`: control de acceso por roles (`CIUDADANO`, `RECUPERADOR`, `GESTOR`, `COMPRADOR`, `ADMINISTRADOR`), pasaportes públicos solo por token sin listado, preservación de la salida original de IA y bloqueo de confirmación de aprovechamiento sin evidencia adjunta.
- `storage.rules`: validación de tipo MIME (`image/jpeg|png|webp`, `application/pdf`) y límites de tamaño (`8 MB` / `10 MB`).

## Documentación técnica

- [docs/SPEC.md](docs/SPEC.md) — Especificación funcional y de seguridad
- [docs/RETO_COMERCIAL.md](docs/RETO_COMERCIAL.md) — Lógica comercial y de ingresos
- [docs/UI_UX_DESIGN.md](docs/UI_UX_DESIGN.md) y [docs/UI_CONTRACT.md](docs/UI_CONTRACT.md) — Sistema visual y tokens
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arquitectura y shells espaciales
- [docs/CHECKLIST.md](docs/CHECKLIST.md) — Checklist de aceptación para el jurado
