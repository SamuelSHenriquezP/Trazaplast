# Trazaplastic en Cartagena

[Abrir la aplicación](https://trazaplast.web.app/) · [Mercado y acopio](https://trazaplast.web.app/mercado) · [Mapa](https://trazaplast.web.app/mapa)

[Ver video de la demostración](Demo-Trazaplastic.mp4)

## Demostración local

Usa Node 24 o superior, npm y Java 21. Desde la raíz instala con `npm ci` y `npm ci --prefix functions`. Ejecuta en terminales independientes los siguientes comandos, en orden.

1. `npx firebase-tools emulators:start --only auth,firestore,storage --project demo-trazaplast`. Espera los puertos 9099, 8790 y 9199. Si tu versión de Java utiliza configuraciones regionales incompatibles, establece `JAVA_TOOL_OPTIONS=-Duser.language=en -Duser.country=US`.
2. `npm run seed:demo` crea las cuentas del emulador. Luego ejecuta `npm run api:demo` en esa terminal. La primera apertura de una base vacía genera los eventos de demostración y fotos ilustrativas.
3. `npm run dev` sirve la demo en [localhost:5173](http://localhost:5173/). También puedes usar `npm run demo` en el puerto 5174. Usa perfiles de navegador distintos para alternar actores sin mezclar sesiones.

Todas las cuentas de esta tabla usan la contraseña local `DemoLocal2026!`. Solo se crean en el emulador. El identificador de cada usuario es `demo-` seguido del nombre del rol en minúsculas, por ejemplo `demo-gestor`. Los emuladores deben mantenerse en la interfaz de red local.

| Correo | Recorrido |
| --- | --- |
| administrador@demo.test | Resumen global, verificación de fuentes y aprobación de solicitudes |
| ciudadano@demo.test | Mis reportes de puntos críticos y solicitud de vinculación |
| generador@demo.test | Origen comercial, declaración de acuerdos y disponibilidad |
| recuperador@demo.test | Clasificación, lotes, ofertas y costos |
| comprador@demo.test | Requerimientos, respuesta a ofertas, recepción y transformación |
| gestor@demo.test | Despacho asignado, ejecución y balance de jornada |
| aliado@demo.test | Patrocinio, programación y seguimiento ambiental |

Las fotos de la semilla son rótulos de evidencia simulada. Los ejemplos de organizaciones, contratos, precios y resultados son ficticios. Los registros de demostración se guardan en Firestore Emulator. Los perfiles se reponen con `npm run seed:demo` después de reiniciarlo. Para abrir el proyecto real en desarrollo usa `npm run dev:real` en el puerto 5175.

## Vinculación y permisos

El registro con correo verificado abre un perfil ciudadano. El primer administrador se designa en Firestore por un responsable del proyecto. En Organizaciones se solicita un rol y se documentan identificación, fuente, fecha, capacidad y formalización declarada. Ser independiente no determina la formalidad. El administrador verifica los documentos, emite un dictamen y asigna un UID ya registrado a una organización aprobada. Comprueba el UID y el rol antes de pulsar Asignar. La suspensión se realiza en Firestore con `active=false` y en Authentication deshabilitando la cuenta y revocando sus sesiones.

## Acopio y pedidos directos

En la demo el gestor ya cuenta con un catálogo de PET, PEAD y PP en Chambacú. En producción abre **Mercado y acopio** como gestor para registrar el centro con sus coordenadas de entrega confirmadas. Selecciona el centro antes de publicar las existencias. El marcador de referencia del sector por sí solo no habilita pedidos.

En otra sesión entra como comprador, selecciona el centro y solicita una cantidad. En la sesión del gestor busca el número del pedido en **Pedidos recibidos**. Al aceptar o rechazar, comprueba que la respuesta aparezca en **Pedidos enviados** del comprador. La cantidad se reserva desde la solicitud y se libera al rechazarla. Usa **Actualizar pedidos** para consultar los cambios de inmediato.

Desde la cuenta del recuperador abre las alertas de plástico, elige **Ver punto** y luego **Acopio Chambacú** para consultar el destino. Verifica que Google Maps reciba las coordenadas del lugar seleccionado. La ubicación de las alertas compartidas es aproximada.

## Abastecimiento comercial

1. El generador registra ubicación, material, estimación, frecuencia y acuerdo. El administrador comprueba la autorización, vigencia, soporte y recuperador asignado. Solo se habilita el material sin acuerdo conocido o expresamente disponible fuera del acuerdo.
2. El recuperador usa Cámara y reportes o Lotes y QR. Confirma los campos visuales y aporta evidencia. Registra peso bruto, tara y procedimiento. La estimación se conserva separada del neto. La fotografía por sí sola no certifica el polímero.
3. El comprador publica el mínimo, la calidad, la periodicidad, el lugar y la logística. Puede incluir una cotización. Compatibilidad explica requisitos faltantes, incumplimientos y condiciones. El proveedor propone un valor. El comprador puede solicitar cambios, rechazar o acordar la oferta y asignar el despacho a un UID operativo.
4. El responsable de logística documenta el despacho. El comprador registra recepción, aceptación y rechazo. Toda diferencia requiere motivo y destino documentados. La transformación exige otra evidencia y está limitada al peso aceptado.
5. En la demo, de 100 kg despachados se reciben y aceptan 95 kg. La diferencia de pesaje de 5 kg queda en el acta. A 1.000 COP/kg el valor aceptado es 95.000 COP. Los costos suman 50.000 COP. El saldo tras cobrar es 45.000 COP. Una factura por cobrar no suma ingresos de caja.

## Recuperación ambiental

1. Desde un reporte o desde Jornadas, registra la zona, fecha, aliado, presupuesto y UID ejecutor. Un punto reportado no suma kilos.
2. El ejecutor cierra con participantes, remuneraciones, fotos, peso recuperado, fracciones por polímero y condición, rechazo y destino. El material principal recibe el saldo de las fracciones adicionales. Se documenta el tratamiento de residuos especiales por separado.
3. Crea lotes por fracción hasta agotar el balance. La demo recupera 100 kg en una playa. Destina 70 kg a disposición final documentada y conserva 30 kg en un lote con destino pendiente. Si se vende después, el lote mantiene su origen ambiental.
4. Registra costos, facturas y cobros sobre la jornada o el lote correspondiente. Filtra Impacto por período de registro de origen, organización, fuente u operación. El saldo ambiental incluye los cobros por el servicio y por material menos los costos registrados. Las participaciones corresponden a asistencias declaradas, sin deduplicar personas entre jornadas.

## Lectura de resultados

La demo suma 200 kg gestionados, 95 kg aceptados por el comprador y 0 kg de transformación documentada. Los informes PDF reproducen los eventos visibles, sus actores, horas y soportes. El QR de los nuevos lotes requiere acceso autorizado. Un informe no acredita reciclaje, composición química, prestación del servicio público ni cumplimiento regulatorio. Las referencias sectoriales de la portada se excluyen de las métricas operativas.

## Despliegue

### 1. Preparar el proyecto Firebase

Activa el plan Blaze en `trazaplast`. En Firebase Console, inicializa Cloud Storage y verifica que el nombre del bucket coincida con `VITE_FIREBASE_STORAGE_BUCKET` de `.env.local`. Comprueba el inicio por correo y contraseña y autoriza `trazaplast.web.app` en Authentication. Si el equipo requiere roles operativos, un responsable del proyecto debe asignarlos según la sección de vinculación.

Publica las reglas e índices que estén pendientes. Revisa las reglas vigentes antes de sustituirlas en un proyecto con datos.

```powershell
npx firebase-tools deploy --project trazaplast --only "firestore:rules,firestore:indexes"
npx firebase-tools deploy --project trazaplast --only storage
```

Las reglas de Storage consultan el perfil de Firestore antes de aceptar una foto. En el primer despliegue interactivo, permite a Firebase configurar las reglas entre servicios. Si la publicación se hizo con `--non-interactive`, comprueba en IAM que el agente de Storage `service-<NÚMERO_DEL_PROYECTO>@gcp-sa-firebasestorage.iam.gserviceaccount.com` tenga `roles/firebaserules.firestoreServiceAgent`. Ese rol incluye únicamente `datastore.entities.get`. Un permiso ausente puede causar un 403 al cargar fotos incluso con el correo verificado. Prueba la carga como propietario y confirma que la lectura sin sesión se deniegue.

### 2. Publicar la API y Vision

En IAM, prepara una cuenta de servicio de ejecución para la API y Vision con acceso de lectura a Firebase Authentication (`roles/firebaseauth.viewer`) y lectura y escritura en Firestore (`roles/datastore.user`). Usa una cuenta de compilación separada con `roles/run.builder`. La cuenta que despliega debe poder usar ambas identidades. La variable `TRAZAPLAST_VISION_SERVICE_ACCOUNT` en `functions/.env.trazaplast` identifica la cuenta de ejecución de Vision. El secreto `GEMINI_API_KEY` se introduce en la terminal cuando lo pida la CLI.

```powershell
if (-not (Test-Path -LiteralPath functions/.env.trazaplast)) {
  Copy-Item -LiteralPath functions/.env.example -Destination functions/.env.trazaplast
}
npx firebase-tools functions:secrets:set GEMINI_API_KEY --project trazaplast
npx firebase-tools deploy --project trazaplast --only functions:vision
```

Despliega el servicio de operaciones desde la raíz del repositorio con Google Cloud CLI. Sustituye las variables de ejemplo por las cuentas de ejecución y compilación del proyecto.

```powershell
$trazaplastRuntimeServiceAccount = 'CUENTA_DE_SERVICIO_DEL_PROYECTO'
$trazaplastBuilderServiceAccount = 'projects/trazaplast/serviceAccounts/CUENTA_DE_COMPILACION'
gcloud run deploy trazaplast-api --source . --project trazaplast --region us-central1 --service-account $trazaplastRuntimeServiceAccount --build-service-account $trazaplastBuilderServiceAccount --set-env-vars VITE_FIREBASE_PROJECT_ID=trazaplast --allow-unauthenticated --max-instances 3
```

Firebase Hosting puede llamar al servicio desde el mismo dominio. La API exige un token de usuario y verifica los permisos antes de consultar o entregar datos. Desde la URL del servicio, `GET /api/chain` sin sesión debe devolver `403`.

### 3. Publicar la interfaz

La función de Vision tiene su propia URL para mantener el tiempo del análisis independiente del límite de Firebase Hosting. Compila la versión de producción con la URL devuelta por el despliegue de la función. La política de seguridad del sitio permite de forma predeterminada la URL de Cloud Functions del proyecto en `us-central1`. Para limitar los orígenes autorizados por Vision, puedes definir `ALLOWED_ORIGIN=https://trazaplast.web.app` en el entorno de la función.

```powershell
$env:VITE_VISION_API_URL = 'https://us-central1-trazaplast.cloudfunctions.net/vision'
npm run build
npx firebase-tools deploy --project trazaplast --only hosting
```

Comprueba `https://trazaplast.web.app/`, el inicio de sesión, el guardado de un reporte con foto y el acceso a operaciones y evidencias según el rol. Una petición sin sesión a `/api/chain` debe devolver `403` y una petición POST sin sesión a Vision debe devolver `401`. Los datos de la demo se quedan en los emuladores.

Firestore comparte perfiles, reportes, operaciones y evidencias. Las reglas deniegan acceso directo a las colecciones privadas de operaciones. La API comprueba el token, el perfil activo y el acceso a cada registro. Cada evento y sus archivos se insertan juntos en una transacción. La API no expone edición ni borrado de eventos.

Para verificar un archivo de la versión anterior, ejecuta `node --env-file=.env.local server/import-local.mjs`. Añade `--apply` para copiar los eventos y sus evidencias conservando sus identificadores. Los lotes históricos en las colecciones anteriores de Firestore requieren verificación de origen y soportes antes de incorporarlos a los indicadores.

## Android

Trazaplastic se distribuye como aplicación web instalable. En un teléfono con Chrome actualizado, abre la URL HTTPS publicada y elige **Instalar aplicación** desde el menú del navegador. La instalación usa el mismo sitio y los mismos servicios que la versión web. El flujo operativo requiere conexión.

Antes de habilitar el uso en campo, comprueba desde el icono instalado el inicio de sesión con una cuenta verificada, el permiso de cámara y la carga de una foto, la ubicación con permiso concedido y denegado, el mapa y su alternativa cuando falla WebGL, el análisis de Vision, el registro de operaciones con evidencia y la apertura de un PDF o QR. Usa cuentas de prueba con los roles de cada flujo.
