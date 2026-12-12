# Trazaplastic en Cartagena

[Ver video de la demostración](Demo-Trazaplastic.mp4)

## Demostración local

Usa Node 24 o superior, npm y Java 21. Desde la raíz instala con `npm ci` y `npm ci --prefix functions`. Ejecuta en terminales independientes los siguientes comandos, en orden.

1. `npx firebase-tools emulators:start --only auth,firestore --project demo-trazaplast`. Espera los puertos 9099 y 8790. Si tu versión de Java utiliza configuraciones regionales incompatibles, establece `JAVA_TOOL_OPTIONS=-Duser.language=en -Duser.country=US`.
2. `npm run seed:demo` crea las cuentas del emulador. Luego ejecuta `npm run api:demo` en esa terminal. La primera apertura de una base vacía genera los eventos de demostración y fotos ilustrativas.
3. `npm run demo` sirve la interfaz en [localhost:5174/dashboard](http://localhost:5174/dashboard). Usa perfiles de navegador distintos para alternar actores sin mezclar sesiones.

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

Las fotos de la semilla son rótulos de evidencia simulada. Los ejemplos de organizaciones, contratos, precios y resultados son ficticios. Los registros de demostración se guardan en Firestore Emulator. Los perfiles se reponen con `npm run seed:demo` después de reiniciarlo. La aplicación normal usa el proyecto real y otro puerto.

## Vinculación y permisos

El registro con correo verificado abre un perfil ciudadano. El primer administrador se designa en Firestore por un responsable del proyecto. En Organizaciones se solicita un rol y se documentan identificación, fuente, fecha, capacidad y formalización declarada. Ser independiente no determina la formalidad. El administrador verifica los documentos, emite un dictamen y asigna un UID ya registrado a una organización aprobada. Comprueba el UID y el rol antes de pulsar Asignar. La suspensión se realiza en Firestore con `active=false` y en Authentication deshabilitando la cuenta y revocando sus sesiones.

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

La API de Node utiliza Firebase Admin con credenciales de aplicación y un proyecto configurado. En desarrollo, Vite reenvía `/api/chain` y `/api/vision` al puerto 5185. En producción, configura el proxy HTTPS para esas rutas antes de la regla de la SPA.

Firestore comparte perfiles, reportes, operaciones y evidencias. Las reglas deniegan acceso directo a las colecciones privadas de operaciones. La API comprueba el token, el perfil activo y el acceso a cada registro. Cada evento y sus archivos se insertan juntos en una transacción. La API no expone edición ni borrado de eventos.

Para verificar un archivo de la versión anterior, ejecuta `node --env-file=.env.local server/import-local.mjs`. Añade `--apply` para copiar los eventos y sus evidencias conservando sus identificadores. Los lotes históricos en las colecciones anteriores de Firestore requieren verificación de origen y soportes antes de incorporarlos a los indicadores.
