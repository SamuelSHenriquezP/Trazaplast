# Trazaplastic · Mercado y recuperación de plásticos en Cartagena

**[Entrar a la demo sin cuenta](https://trazaplast-demo.web.app/dashboard)** · **[Analizar una foto con IA](https://trazaplast-demo.web.app/reportes)** · [Probar el mercado](https://trazaplast-demo.web.app/mercado) · [Ver el mapa](https://trazaplast-demo.web.app/mapa)

[Portada de la presentación](https://trazaplast-demo.web.app/) · [Video de demostración](docs/Demo-Trazaplastic.mp4) · [Aplicación operativa con inicio de sesión](https://trazaplast.web.app/)

Trazaplastic conecta a quienes encuentran, recuperan y compran plástico en Cartagena de Indias. Un ciudadano puede reportar una acumulación con foto y ubicación. Un recolector puede consultar alertas y encontrar el centro de acopio. El centro publica materiales por kilogramo y las empresas envían pedidos. La plataforma también registra el recorrido de los lotes, las evidencias de entrega, los costos y las jornadas ambientales.

## Presentación para jurados

La demo abre directamente con el perfil de **administrador**. El botón **Guía** ofrece un recorrido de siete pasos. En **Perfil** puedes elegir cualquiera de los siete roles. Cada pestaña tiene sus propios datos de ejemplo y al recargar vuelve al estado inicial.

### Prueba 1 · De una foto al mapa

1. Abre [Reportar plástico](https://trazaplast-demo.web.app/reportes). Elige **Centro Histórico** o **Bocagrande**. Son ubicaciones de ejemplo de Cartagena.
2. Pulsa **Autorizar y subir foto** y elige una imagen nítida de una botella o un envase. Evita rostros y datos personales. El escaneo comienza al seleccionar el archivo. Gemini examina la escena, busca objetos por zonas y contrasta los hallazgos. Los recuadros numerados corresponden a los objetos detectados.
3. Si la imagen permite distinguir plástico y supera la revisión de riesgos, la demo crea una alerta de recolección y abre el mapa automáticamente. Pulsa **Ver análisis** para detener la transición y revisar los detalles. Una foto insuficiente, sin plástico identificado, con contaminación peligrosa o con indicios de riesgo queda fuera de la recolección automática. El resultado visual es orientativo y no certifica la composición ni el peso.
4. En el mapa verás el punto de recolección y la referencia de acopio en **Chambacú**. La línea discontinua es ilustrativa. Puedes volver a abrir la foto con **Ver análisis de la foto** o calcular el trayecto por calles con **Ver ruta de referencia en Google Maps**.
5. Cierra la tarjeta de la ruta para volver al mapa completo. En **Mercado y acopio → Alertas de plástico** puedes consultar el punto durante la misma sesión de demostración. Cambia al perfil de **Recuperador** en la misma pestaña y pulsa **Ver punto** en la alerta para volver a abrir el recorrido.

Para tomar una foto en el lugar, indicar otra dirección o añadir una descripción, usa **Cámara y reporte con GPS**. Este formulario permite confirmar la ubicación antes de registrar el reporte. El escáner y el laboratorio siguen disponibles en sus respectivas pestañas.

**Privacidad y alcance.** Cuando eliges una foto propia y autorizas su análisis, el navegador la comprime y la envía a la función de la demo para procesarla con Gemini. La función no recibe las coordenadas ni escribe la imagen o el resultado en Firestore o Storage. Al abrir Google Maps se comparten con ese servicio el origen y el destino. **Usar foto de ejemplo** reproduce una simulación local identificada en pantalla. Si el análisis de una foto propia falla, se muestra el error.

### Prueba 2 · De la oferta del centro al pedido de la empresa

1. En [Mercado y acopio](https://trazaplast-demo.web.app/mercado), selecciona **Vista de empresa**. Solicita 2 kg de PET a 1.500 COP/kg y comprueba que el total sea 3.000 COP.
2. En la misma pestaña, cambia a **Vista de centro de acopio**. Busca el número del pedido en **Pedidos recibidos** y acepta o rechaza. El rechazo libera los 2 kg reservados.
3. Regresa a **Vista de empresa** y comprueba el estado en **Pedidos enviados**. Los pedidos, precios e inventarios de la presentación son ficticios.

### Prueba 3 · Trazabilidad e impacto

Abre [Lotes y QR](https://trazaplast-demo.web.app/lotes) y revisa el historial del lote comercial. De 100 kg despachados se aceptaron 95 kg y quedó documentada la diferencia de pesaje. En [Jornadas](https://trazaplast-demo.web.app/jornadas) hay otro caso con 100 kg recuperados en playa, 30 kg separados y 70 kg de rechazo. En [Impacto e informes](https://trazaplast-demo.web.app/impacto) puedes comprobar por qué se contabilizan 200 kg gestionados. El lote de 30 kg ya forma parte de la jornada.

La presentación identifica el [punto histórico de Chambacú](https://www.esenttia.co/noticias/contaminar-o-reciclar/) como referencia. La [dirección publicada por Cartagena Amigable](https://centrodeacopiocartagena.co/) se muestra aparte para distinguirla del marcador de ejemplo.

### Diferencias entre entornos

| Entorno | Acceso | Datos y análisis |
| --- | --- | --- |
| [Demo pública](https://trazaplast-demo.web.app/dashboard) | Sin cuenta, administrador de ejemplo | Datos temporales en la pestaña. Gemini para fotos propias y simulación para la muestra |
| [Aplicación operativa](https://trazaplast.web.app/) | Correo verificado y perfil activo | Firebase, permisos por rol, análisis autenticado e historial persistente |
| Demo local con emuladores | Cuentas de prueba | Firestore y Storage locales, análisis simulado |
| Vista previa de jurado | Sin cuenta | Datos en memoria. Para el análisis de fotos propias usa la demo publicada |

## Primeros pasos en la aplicación operativa

1. Abre [Trazaplastic](https://trazaplast.web.app/), pulsa **Regístrate**, crea una contraseña de al menos ocho caracteres y verifica tu correo.
2. Inicia sesión. La cuenta comienza como ciudadano. En **Organizaciones** puedes solicitar una vinculación operativa y presentar los soportes.
3. En **Cámara y reportes**, pulsa **Abrir cámara** y **Tomar foto**. Autoriza la ubicación si estás junto al material. También puedes elegir una imagen o indicar la ubicación manualmente.
4. Autoriza el análisis y pulsa **Analizar foto**. Revisa los objetos señalados sobre la foto, el material sugerido y las advertencias. Confirma la ubicación antes de enviar.
5. Abre **Mercado y acopio** para consultar el catálogo o **Mapa** para localizar el punto de Chambacú. Los permisos de tu cuenta determinan las acciones disponibles.

### Chambacú y la primera publicación

El marcador inicial identifica el **sector de Chambacú**. Su posición, 10.4266, −75.5401, se aproxima a una referencia del [Concejo Distrital de Cartagena, página 23](https://concejodistritaldecartagena.gov.co/wp-content/uploads/2024/05/2DO-DEBATE-P.A.-015-DE-2024V-VIGENCIAS-FUTURAS-ORDINARIAS.pdf#page=23). La dirección de recepción debe confirmarla el centro. Mientras falte el registro, la aplicación indica que es una referencia y muestra un catálogo ilustrativo sin admitir compras sobre esos ejemplos.

Para habilitar pedidos reales, el gestor responsable abre **Mercado y acopio → Registrar un centro de acopio**, indica el nombre y el sector, e introduce la latitud y longitud verificadas de la entrada. Para que el mapa destaque el centro, incluye Chambacú en el nombre o el sector. Luego selecciona el centro y publica el material, la presentación, los kilos disponibles y el precio por kg en pesos colombianos. Google Maps usará las coordenadas registradas como destino.

### Cómo funciona un pedido

| Participante | Acción | Resultado |
| --- | --- | --- |
| Gestor del centro | Publica PET, PEAD, PP u otro material | El catálogo muestra kg disponibles y precio en COP/kg |
| Empresa compradora | Elige el centro, indica la cantidad y pulsa **Hacer pedido** | El servidor aplica el precio publicado y reserva la cantidad |
| Gestor o administrador | Abre **Pedidos recibidos** y acepta o rechaza | La aceptación mantiene la reserva. El rechazo devuelve los kg al catálogo |
| Empresa compradora | Consulta **Pedidos enviados** | Ve el número de pedido, el total y la decisión |
| Recolector | Selecciona el centro en el mapa y abre Google Maps | Puede planear la ruta de entrega |

La bandeja se actualiza al regresar a la ventana, con **Actualizar pedidos** y cada 30 segundos mientras la vista de pedidos está activa. El pedido registra una solicitud comercial. El pago, el pesaje, la recepción y la transformación requieren sus propios registros. Una reserva no acredita una entrega.

## Acceso y responsabilidades

| Rol | Funciones principales |
| --- | --- |
| `CIUDADANO` | Reportar, revisar sus puntos y consultar el mercado |
| `GENERADOR` | Registrar fuentes, acuerdos de origen y disponibilidad |
| `RECUPERADOR` | Consultar alertas, localizar acopios, clasificar, crear lotes y ofertar |
| `GESTOR` | Gestionar su centro y catálogo, responder pedidos, ejecutar jornadas y despachos |
| `COMPRADOR` | Consultar alertas, pedir material, publicar requisitos, recibir y documentar transformación |
| `ALIADO` | Participar en la programación y seguimiento de jornadas ambientales |
| `ADMINISTRADOR` | Revisar vinculaciones, acceder a los módulos y consultar las distintas vistas del mercado |

El administrador puede cambiar la vista del menú y comparar las perspectivas de empresa, centro o recolector. Las operaciones conservan la identidad de quien las ejecuta. El selector no concede roles a otras cuentas.

El primer administrador lo designa un responsable del proyecto en Firestore. Debe comprobar el UID de una cuenta verificada y establecer `role` en `ADMINISTRADOR` en el documento `users/{uid}` correspondiente. Las demás vinculaciones se tramitan en **Organizaciones**. Para suspender un acceso, establece `active=false`, deshabilita la cuenta en Authentication y revoca las sesiones.

La portada y los pasaportes históricos con un token público válido pueden consultarse sin sesión. Los módulos operativos requieren una cuenta verificada y activa. La API vuelve a validar la identidad, el rol y la relación con cada registro.

## Cámara, ubicación y privacidad en la aplicación operativa

- El navegador solicita acceso a la cámara al abrirla. Al capturar la foto se detiene la cámara y se solicita la ubicación. Si el GPS no está disponible, se puede elegir un sector, usar el punto marcado en el mapa o escribir coordenadas.
- Se admiten fotos JPEG, PNG y WebP de hasta 8 MB. El navegador las adapta a un máximo de 1280 píxeles en el lado mayor antes del análisis.
- Vision requiere consentimiento. El servidor valida la respuesta de Gemini y guarda la inspección por separado de la foto. El reporte incorpora la ruta de la evidencia en Cloud Storage y queda pendiente de revisión.
- Una foto insuficiente o sin hallazgos de plástico impide continuar desde el formulario. Las señales de riesgo requieren revisión. La identificación visual es orientativa. El peso y la composición requieren verificación en campo.
- Las alertas compartidas muestran el material, el riesgo y coordenadas redondeadas a tres decimales. La API comprueba la inspección, el consentimiento y la autoría antes de compartir una alerta de producción. Las fotos y los datos del informante quedan fuera de la alerta.
- En Android, abre la [versión web](https://trazaplast.web.app/) en Chrome y elige **Instalar aplicación** o **Añadir a pantalla de inicio**. La aplicación necesita conexión. La cámara y el GPS requieren HTTPS o un entorno local de confianza.

## Desarrollo local

Instala Node.js 24, npm 10 o superior y Java 21 para los emuladores. La función de producción usa Node.js 22. Ejecuta desde la raíz del repositorio.

```sh
git clone https://github.com/SamuelSHenriquezP/Trazaplast.git
cd Trazaplast
npm ci
npm ci --prefix functions
```

### Demostración aislada

La demo usa el proyecto local `demo-trazaplast`, emuladores de Firebase y análisis simulado. Funciona sin credenciales de producción. Abre tres terminales y ejecuta los bloques en orden.

**Terminal 1 · Autenticación, base de datos y archivos**

```sh
npx firebase-tools emulators:start --only auth,firestore,storage --project demo-trazaplast
```

**Terminal 2 · Cuentas, catálogo y API**

```sh
npm run seed:demo
npm run api:demo
```

**Terminal 3 · Aplicación**

```sh
npm run dev
```

Abre [localhost:5173](http://localhost:5173/). Usa dos perfiles de navegador para probar la entrega del pedido. Entra como `comprador@demo.test` en uno y `gestor@demo.test` en el otro. Ambas cuentas usan `DemoLocal2026!` exclusivamente en los emuladores. Prueba un pedido de 2 kg de PET a 1.500 COP/kg. Comprueba que el total sea 3.000 COP, que la disponibilidad disminuya en 2 kg y que un rechazo restaure la cantidad. Después prueba con `recuperador@demo.test` para consultar las alertas y la ruta.

La [guía de operación](docs/OPERACION.md) incluye las siete cuentas, los casos de entrega, las diferencias de pesaje y el balance financiero. Al reiniciar emuladores sin persistencia, vuelve a ejecutar la semilla y reinicia la API.

### Desarrollo conectado a Firebase

1. Copia [`.env.example`](.env.example) en `.env.local` y completa los valores web del proyecto de desarrollo. Usa un proyecto aislado para pruebas que escriban datos.
2. Habilita correo y contraseña en Authentication, autoriza el dominio e inicializa Firestore y Storage. Configura credenciales de aplicación para el servidor fuera del repositorio.
3. Ejecuta `npm run api` y `npm run dev:real` en terminales distintas. Abre [localhost:5175](http://localhost:5175/). Las operaciones de este modo escriben en el proyecto configurado.
4. Para el proveedor opcional GitHub, configura OAuth en Firebase Authentication y registra la URL de retorno indicada por Firebase. Activa el botón con `VITE_GITHUB_AUTH_ENABLED=true` solo después de configurar el proveedor.

| Configuración | Uso |
| --- | --- |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` | Identificación pública del proyecto web |
| `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` | Bucket, remitente e identidad de la app web |
| `VITE_VISION_API_URL` | URL HTTPS de la función en producción. En desarrollo local, si se deja vacía, Vite redirige `/api/vision` al servidor local |
| `GEMINI_API_KEY` | Secreto exclusivo del servidor. En producción lo administra Secret Manager |
| `GEMINI_VISION_MODEL` y `GEMINI_VISION_FALLBACK_MODELS` | Modelo principal y alternativas para Vision |
| `TRAZAPLAST_VISION_SERVICE_ACCOUNT` y `ALLOWED_ORIGIN` | Cuenta de ejecución y origen permitido de la función |
| `GOOGLE_APPLICATION_CREDENTIALS` | Ruta opcional a credenciales locales del servidor |

Todo valor `VITE_*` se incorpora al cliente. Mantén contraseñas, claves privadas y tokens fuera de esas variables y del repositorio.

## Arquitectura y tecnologías

| Capa | Herramientas y código |
| --- | --- |
| Interfaz | React, TypeScript, Vite, React Router, Tailwind CSS, Motion y Lucide en [src/app](src/app) y [src/features](src/features) |
| Mapa | MapLibre GL y WebGL en escritorio, Canvas 2D y datos reducidos en móvil. [Código del mapa](src/features/map) y [atribución de OpenStreetMap](https://www.openstreetmap.org/copyright) |
| Identidad y datos | Firebase Authentication, Firestore y Cloud Storage. [Servicios](src/services/firebase), [reglas de Firestore](firestore.rules), [reglas de Storage](storage.rules) e [índices](firestore.indexes.json) |
| Operaciones | Node.js y Firebase Admin en Cloud Run. [API](server/api.mjs), [transacciones](server/firestore.mjs) y [reglas de negocio](src/chain/model.ts) |
| Análisis visual | Cloud Functions, Gemini y Zod. [Función HTTP](functions/src/index.ts), [análisis](functions/src/visionService.ts) y [validación del cliente](src/domain/vision/visionSchema.ts) |
| Informes y trazabilidad | Recharts, jsPDF y QRCode para gráficos, informes y códigos de lotes |
| Publicación y pruebas | Firebase Hosting, Docker, Cloud Build, Vitest, Testing Library y pruebas de Node.js |

Firebase Hosting sirve `dist/` y dirige `/api/chain` a Cloud Run. El cliente lee las operaciones con `GET /api/chain`, crea eventos con `POST /api/chain` y solicita una evidencia autorizada con `GET /api/chain/{id}`. Firestore conserva los eventos en `chainEvents` y sus evidencias privadas en `chainPhotos`. Las reservas y decisiones se validan en transacciones. La función Vision tiene su propia URL y comprueba el token de Firebase antes de analizar imágenes.

## Pruebas y compilación

Con los emuladores activos, usa una terminal de PowerShell separada para incluir las pruebas de integración.

```powershell
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8790'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
npm run typecheck
npm test
npm --prefix functions test
npm run build
```

Sin los emuladores se omiten las pruebas que los requieren. Las pruebas automatizadas de Vision usan respuestas controladas. Para comprobar el servicio publicado, prueba también con una cuenta verificada e imagen de ensayo. `npm run test:watch` activa el modo continuo, `npm run extract:map` regenera la cartografía a partir de `ReLoop_Cartagena_3D.html` y `npm run preview` sirve la compilación local.

## Despliegue

### Sitio de presentación

Para reproducir la interfaz local con Node.js 24, ejecuta `npm ci`, `npm run build:jurado` y `npm run preview:jurado`. Abre [localhost:4181/dashboard](http://localhost:4181/dashboard). La compilación se guarda en `dist-jurado/`. El comando de vista previa sirve la interfaz y la muestra local. El análisis real de la demo necesita la ruta de Firebase Hosting.

En el proyecto configurado, [firebase.jurado.json](firebase.jurado.json) dirige únicamente `POST /api/vision-jurado` a la función `visionJurado`. Se ejecuta con una identidad separada, configurada mediante `TRAZAPLAST_JURY_SERVICE_ACCOUNT` en `functions/.env.trazaplast`, y acceso al secreto `GEMINI_API_KEY`. No necesita permisos sobre los datos operativos. La función valida el origen, el consentimiento, el formato y el tamaño del JPEG. Aplica límites de solicitudes en memoria por instancia. El uso de Gemini puede generar costos y estos límites se reinician al reciclar la instancia.

Para publicar cambios en la función y en la interfaz de la demo, ejecuta desde la raíz con Firebase CLI autenticada y los permisos correspondientes.

```sh
npm ci --prefix functions
npx firebase-tools deploy --project trazaplast --only functions:visionJurado
npm run deploy:jurado
```

Si solo cambia la interfaz del jurado, basta con `npm run deploy:jurado`. Este comando publica exclusivamente el sitio `trazaplast-demo`.

### Sitio operativo

Sigue la [guía de despliegue paso a paso](docs/OPERACION.md#despliegue) para configurar IAM, reglas, índices, Secret Manager, Cloud Run, Vision y Hosting. El proyecto publicado es `trazaplast` y la región de los servicios es `us-central1`. Con los servicios ya configurados, para publicar solo la interfaz usa una terminal limpia con la configuración web de producción.

```powershell
$env:VITE_VISION_API_URL = 'https://us-central1-trazaplast.cloudfunctions.net/vision'
npm run build
npx firebase-tools deploy --project trazaplast --only hosting
```

Comprueba la portada y las rutas directas `/mercado`, `/mapa` y `/reportes`. Sin sesión, la API de operaciones debe responder `403` y un POST a Vision debe responder `401`. Tras iniciar sesión, comprueba que aparecen el catálogo autorizado y el formulario de reporte. En la demo local con emuladores valida el ciclo de pedido con dos cuentas distintas.

### Resolución de problemas

| Síntoma | Qué comprobar |
| --- | --- |
| Operaciones sin conexión | En demo revisa los puertos 9099, 8790, 9199 y 5186. En desarrollo real revisa el 5185. En producción revisa la ruta de Hosting, Cloud Run y el perfil activo |
| No aparece **Hacer pedido** | Verifica que sea una cuenta de empresa o administrador y que haya un producto registrado con existencias |
| La cámara o el GPS no responden | Revisa los permisos del sitio, el contexto HTTPS y la disponibilidad del dispositivo. Puedes subir una imagen y seleccionar el sector |
| Vision no completa el análisis | Comprueba el consentimiento, la sesión, el origen permitido, el secreto y la disponibilidad de los modelos. La versión real muestra el error sin sustituir el análisis por una simulación |
| No aparece el rol solicitado | Revisa la verificación de correo, la aprobación de la organización y la asignación del UID |

## Documentación adicional

[Operación y despliegue](docs/OPERACION.md) · [Especificación](docs/SPEC.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Modelo comercial](docs/RETO_COMERCIAL.md) · [Diseño](docs/UI_UX_DESIGN.md) · [Contrato de interfaz](docs/UI_CONTRACT.md) · [Lista de comprobación](docs/CHECKLIST.md)
