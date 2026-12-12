# Trazaplastic · Economía Circular Trazable en Cartagena de Indias

Trazaplastic separa el abastecimiento comercial de la recuperación ambiental en Cartagena. Usa React, Vite, Tailwind, Firebase Authentication, Firestore para perfiles, reportes, trazabilidad y evidencias.

[Guía de flujos, cuentas simuladas y despliegue](docs/OPERACION.md) · [Video de la demo](docs/Demo-Trazaplastic.mp4)

## Requisitos previos

- **Node.js 24+** y **npm 10+**

## Instalación y acceso

Copia `.env.example` a `.env.local` y configura los valores web del proyecto Firebase. Ejecuta `npm ci` y `npm ci --prefix functions`. Inicia `npm run api` y `npm run dev` en dos terminales. Abre http://localhost:5173/dashboard. Con la configuración web de Firebase se exige una sesión real y los eventos se comparten a través de Firestore. Configura credenciales de aplicación de Google en el servidor. La demo tiene cuentas y datos aislados.

- En Authentication habilita correo y contraseña, protección contra enumeración de correos y una política de contraseñas de al menos 12 caracteres. Mantén desactivado el acceso anónimo.
- Las cuentas verificadas crean su propio perfil de ciudadano. Para autorizar un rol operativo, verifica la identidad y actualiza el campo `role` de `users/{uid}` desde la consola administrativa. Los roles admitidos son CIUDADANO, GENERADOR, ALIADO, RECUPERADOR, GESTOR, COMPRADOR y ADMINISTRADOR. Para suspender el acceso cambia `active` a `false`, deshabilita la cuenta y revoca las sesiones. Conserva el perfil suspendido.
- GitHub es opcional. Registra una OAuth App con la URL de retorno que muestra Authentication, por ejemplo `https://trazaplast.firebaseapp.com/__/auth/handler`. Guarda Client ID y Client Secret en el proveedor GitHub de Firebase. No uses el secreto en variables VITE. Habilita el botón con `VITE_GITHUB_AUTH_ENABLED=true` y reinicia Vite. Autoriza el dominio de la aplicación en Authentication.
- Solo la portada y los enlaces anteriores con un token público son públicos. La consulta por código corto requiere sesión y permisos operativos.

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
2. La aplicación llama a `/api/vision` en el mismo origen. Mantén `GEMINI_API_KEY` en el entorno privado del servidor.
3. **Regla de honestidad:** si `VITE_VISION_API_URL` está configurada y el servicio real falla, la aplicación muestra un error claro y **nunca** sustituye silenciosamente el análisis real por una simulación.

## Reglas de seguridad de Firebase

- `firestore.rules`: control de acceso por roles (`CIUDADANO`, `GENERADOR`, `ALIADO`, `RECUPERADOR`, `GESTOR`, `COMPRADOR`, `ADMINISTRADOR`), pasaportes públicos solo por token sin listado, preservación de la salida original de IA y bloqueo de confirmación de aprovechamiento sin evidencia adjunta.
- `storage.rules`: validación de tipo MIME (`image/jpeg|png|webp`, `application/pdf`) y límites de tamaño (`8 MB` / `10 MB`).

## Pruebas de transacciones y Vision

Para ejecutar el backend usa Node.js 22 y ejecuta `npm ci --prefix functions`. La función HTTP `vision` exige un token de Firebase Auth y el secreto de servidor `GEMINI_API_KEY`. Configura `VITE_VISION_API_URL` únicamente con la URL del servicio de confianza del proyecto. El servidor local exige la misma autenticación. La función guarda la respuesta validada en Firestore sin incluir la foto. Las revisiones humanas se guardan aparte de la salida original.

Para probar las reglas sin tocar datos reales inicia el emulador de Firestore desde la raíz con Firebase CLI y el proyecto de prueba.

```powershell
firebase emulators:start --only auth,firestore --project demo-trazaplast
```

En otra terminal usa el puerto que indique el emulador y ejecuta ambas suites.

```powershell
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8790'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
npm test
npm --prefix functions test
```

Las pruebas de integración se omiten sin emulador. El test de Vision sustituye las respuestas de Gemini y la validación del token por datos de prueba.

## Documentación técnica

- [docs/SPEC.md](docs/SPEC.md) — Especificación funcional y de seguridad
- [docs/RETO_COMERCIAL.md](docs/RETO_COMERCIAL.md) — Lógica comercial y de ingresos
- [docs/UI_UX_DESIGN.md](docs/UI_UX_DESIGN.md) y [docs/UI_CONTRACT.md](docs/UI_CONTRACT.md) — Sistema visual y tokens
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arquitectura y shells espaciales
- [docs/CHECKLIST.md](docs/CHECKLIST.md) — Checklist de aceptación para el jurado
