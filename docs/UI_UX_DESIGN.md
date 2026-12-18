# TRAZAPLAST — Diseño Integral de Interfaz UI/UX y Coreografía Espacial

> Para el resumen, la navegación, la paleta y la tipografía prevalece la [revisión de la interfaz operativa](UI_OPERATIVA.md).

> **Vigencia:** Esta especificación es la fuente de verdad visual y de experiencia de usuario de **Trazaplast**. Reemplaza la paleta oscura y los lineamientos visuales previos de la Sección 4 de `docs/SPEC.md`, manteniendo intacta la lógica de negocio, la trazabilidad y el modelo comercial definidos en `docs/SPEC.md` y `docs/RETO_COMERCIAL.md`.

---

## 1. Contexto del producto
**Trazaplast** (trazabilidad + plástico) conecta ciudadanos, turistas, recicladores, gestores ambientales y empresas transformadoras para recuperar plástico de las playas, canales y zonas turísticas de Cartagena de Indias, convertirlo en insumo industrial y generar oportunidades económicas para quienes lo recuperan.

El producto será presentado en un hackatón; debe proyectar desde el primer segundo la madurez de una startup tecnológica lista para operar comercialmente, permitiendo comprender el ciclo económico y territorial en pocos segundos.

- **Identidad de marca:** Usar exclusivamente el nombre **Trazaplast** en toda la interfaz y metadatos.
- **Regla de logotipo:** No diseñar un logo nuevo. Reservar espacios limpios y proporcionales mediante un componente reutilizable (`BrandLogo` con variantes `light`, `dark` y `compact`) preparado para cargar el logotipo existente desde `public/brand/logo.svg` o `public/brand/logo.png`, con fallback tipográfico sobrio en Roboto.

---

## 2. Dirección artística y traducción técnica de referencias
La estética combina cuatro universos visuales:
- Tecnología geoespacial avanzada.
- Economía circular y sostenibilidad.
- Identidad costera contemporánea de Cartagena.
- Plataformas empresariales de gestión y análisis de datos.

### Traducción técnica de referencias (sin copiar interfaces literalmente)
- **Precisión estructural (estilo Linear):**
  - Jerarquía basada en **planos cromáticos y bordes finos de `1px` (`#DDE3E0`)**, evitando sombras pesadas en tarjetas estáticas.
  - Indicadores de navegación, pestañas y filtros con transición deslizante (`layoutId`).
  - `font-variant-numeric: tabular-nums` obligatorio en toda cifra, peso (`kg`), precio (`$ COP/kg`) y código (`TP-00021`).
  - Micro-etiquetas técnicas (`11–12px`, `uppercase`, `tracking-[0.06em]`, color `#64736F`) sobre métricas protagonistas.
- **Composición editorial y narrativa de datos (estilo Stripe / Apple):**
  - Ritmo arquitectónico limpio con líneas divisorias sutiles de `1px` entre bloques.
  - Display en **Roboto** con tracking cerrado (`-0.025em` a `-0.035em`) y espaciado generoso (`24px`–`32px` de padding interno en escritorio).
  - **Bento Grids asimétricos** donde cada tarjeta comunica una sola idea o cifra protagonista (máximo 2–3 datos secundarios por tarjeta).
- **Inmersión espacial (estilo Mapbox / Felt / Google Earth):**
  - Lienzo cartográfico *edge-to-edge* con controles en **cápsulas HUD flotantes translúcidas** (`backdrop-blur-md`).
  - Paneles de inspección como **floating drawer lateral derecho** en escritorio (con margen flotante de `16px` sobre el mapa) y **bottom sheet expandible** en móvil, sin empujar bruscamente el canvas 3D.
  - Rutas entre zonas de recuperación, gestores y compradores trazadas con curvas Bézier limpias.

### Reglas estrictas (Anti-Slop — Prohibido completamente)
- Estética de aplicación escolar de reciclaje o ilustraciones infantiles.
- Exceso de hojas, árboles o símbolos ecológicos decorativos.
- Plantillas administrativas genéricas o cuadrículas interminables de tarjetas.
- Degradados llamativos, brillos neón o fondos con blobs difuminados genéricos.
- Sombras oscuras pesadas (`shadow-xl`/`shadow-2xl`) en tarjetas estáticas.
- Exceso de textos explicativos o muros de texto.
- Emojis como iconografía principal.
- Animaciones lentas, rebotonas o que bloqueen la navegación.

---

## 3. Sistema de diseño

### Paleta cromática obligatoria
### Paleta cromática obligatoria (identidad vigente)
**Proporción de uso:** 45 % Blanco natural y neutros · 25 % Verde petróleo · 15 % Azul oceánico · 10 % secundarios · 5 % Naranja coral.

| Grupo | Token | Uso funcional | HEX |
| :--- | :--- | :--- | :--- |
| Principal | **Verde petróleo** | Identidad, encabezados, navegación (sidebar) y superficies protagonistas | `#14322F` |
| Principal | **Azul oceánico** | Botones principales, enlaces, tecnología y compradores en el mapa | `#397D9B` |
| Secundario | **Azul bruma** | Gráficos e ilustraciones | `#8FB8C5` |
| Secundario | **Verde salvia** | Tarjetas y elementos ambientales; acento de datos verificados | `#B9CEC3` |
| Secundario | **Azul hielo** | Fondos suaves y selecciones | `#D9E8EB` |
| Acento | **Naranja coral** | Acciones destacadas y llamadas de atención; reportes en el mapa | `#E58A56` |
| Neutro | **Blanco natural** | Fondo general | `#F5F6F0` |
| Neutro | **Blanco puro** | Tarjetas y superficies | `#FFFFFF` |
| Neutro | **Arena** | Fondos alternativos; datos estimados/simulados/IA | `#E8E5DB` |
| Neutro | **Gris niebla** | Bordes y divisores (`1px`) | `#DDE3E0` |
| Neutro | **Gris texto** | Textos secundarios | `#64736F` |
| Neutro | **Texto oscuro** | Textos principales | `#172B29` |
| Funcional | **Verde éxito** | Confirmaciones y operaciones exitosas | `#36845B` |
| Funcional | **Ámbar** | Advertencias y estados pendientes | `#D99A38` |
| Funcional | **Rojo** | Errores y rechazos | `#C65353` |
| Funcional | **Azul informativo** | Información y notificaciones | `#397D9B` |
| Funcional | **Gris inactivo** | Elementos deshabilitados | `#899590` |

Los colores tienen significado funcional estricto y no deben emplearse de forma decorativa indiscriminada. Las superficies oscuras translúcidas (`#14322F/85` con blur) se reservan únicamente para el visor de cámara en vivo y controles HUD de alto contraste.

### Semántica visual de verdad (Honestidad de datos)
Para distinguir de un vistazo datos simulados o inferidos de hechos confirmados:
- **Dato simulado / Sugerencia de IA / Ingreso estimado / Declarado:** superficie Arena suave (`#E8E5DB` al 55 %) y borde fino **discontinuo** (`1px dashed`) + insignia técnica sobria (`Demo`, `Estimado`, `Declarado` o `Sugerencia IA`).
- **Dato confirmado / Verificado / Pago registrado:** borde **sólido** (`1px solid #DDE3E0`) + superficie **Verde salvia (`#B9CEC3`)** + ícono Lucide de verificación en Verde éxito.

### Tipografía — Roboto (única familia)
| Peso | Uso |
| :--- | :--- |
| Roboto Bold `700` | Títulos y datos destacados (tracking negativo en display) |
| Roboto Medium `500` | Subtítulos, botones y etiquetas |
| Roboto Regular `400` | Párrafos y textos generales |
| Roboto Light `300` | Textos complementarios |

Prohibido emplear otros pesos (`600`, `800`) u otras familias. Cifras, pesos, precios y códigos usan `tabular-nums`.

**Jerarquía tipográfica (adaptable proporcionalmente en móvil):**
- Hero principal: `56–72 px` (`clamp(2.75rem, 5.2vw, 4.5rem)`), Bold.
- Títulos de página: `32–36 px`, Bold.
- Encabezados de sección: `24 px`, Bold.
- Títulos de tarjetas: `16–18 px`, Medium/Bold.
- Texto general: `14–16 px`, Regular.
- Etiquetas y micro-headers: `12 px`, Medium.
- Indicadores numéricos (KPIs): `32–48 px`, Bold (`tabular-nums`).

### Componentes y UX para exteriores (*Field-First*)
- Espaciado basado en múltiplos de `4 px` y `8 px`.
- Tarjetas con radios de `12–16 px` y borde `1px solid #DDE3E0`.
- Botones con radios de `10–12 px`, respuesta táctil sutil (`active:scale-[0.98]`) y altura mínima de `48 px` en móviles.
- Sombras discretas reservadas solo para capas elevadas (HUD flotante, drawers, modales): `0 10px 30px -12px rgba(20, 50, 47, 0.16)`.
- Iconografía uniforme **Lucide** (`strokeWidth={1.75}`), nunca emojis.
- Formularios con controles *zero-typing* en campo (chips, botones segmentados y selectores visuales).
- Skeletons para estados de carga, estados vacíos con acciones concretas, tooltips discretos, notificaciones flotantes (toasts) y contraste accesible con estados `focus-visible` nítidos.

---

## 4. Arquitectura visual general (Dos Shells sobre un mismo sistema)
La plataforma ofrece dos experiencias complementarias que comparten exactamente el mismo sistema visual y tokens:

1. **Shell Público (Landing `/` y consulta pública de pasaporte QR):**
   - Sin barra lateral. Encabezado superior ligero con `BrandLogo`, accesos directos (Mapa, Reportar, Consultar QR, Iniciar sesión / Entrar al Dashboard) y composición editorial panorámica.
2. **Shell Operativo (`AppShell` para Dashboard, Mapa, Mercado, Escáner, Lotes y Paneles por rol):**
   - **Escritorio:** Barra lateral izquierda fija de `240 px` en Verde petróleo (`#14322F`) con `BrandLogo`, navegación adaptada al rol activo con indicador deslizante `layoutId`, encabezado superior compacto (`56 px`) con contexto territorial y selector de rol/sesión, y área de contenido flexible.
   - **Móvil (`< 768 px`):** Barra de navegación inferior fija con `backdrop-blur-md`, respeto a *safe-area* y exactamente **5 accesos**:
     1. **Inicio**
     2. **Mapa**
     3. **Escanear** *(botón central elevado de `56 px` en Naranja coral `#E58A56` con ícono Verde petróleo y anillo `#F5F6F0`, protagonista y operable con una sola mano)*
     4. **Mis registros**
     5. **Perfil**

---

## 5. Cámara y rendimiento entre pantallas

- **Portada**. En escritorio con aceleración gráfica, `cityMesh` triangula los edificios, las calles y la costa una vez por montaje. `cityRenderer` actualiza la cámara con el desplazamiento. Al terminar el recorrido, el bucle se detiene. La portada no necesita cargar MapLibre.
- **Mapa operativo**. En `/mapa` se carga MapLibre cuando el navegador lo admite. La cámara respeta el espacio del panel y se puede enfocar en una zona, marcador o ruta de recolección. Los filtros y la selección viven en `MapCameraContext`.
- **Teléfono**. La versión 2D usa los datos de `cartagena-mobile.json`. El fondo se conserva con margen para arrastrar y ampliar. Los puntos y las etiquetas cambian de posición en el mismo fotograma. Al terminar el zoom se actualiza el detalle de la cartografía.
- **Otros módulos**. Al cambiar al resumen, cámara, mercado u otro módulo sin mapa se libera el lienzo. Las operaciones se agrupan por registro para consultar los historiales sin volver a recorrer toda la lista por cada fila.
- **Accesibilidad**. Con `prefers-reduced-motion: reduce`, la cámara salta directamente al encuadre elegido y se omiten las animaciones de entrada.

---

## 6. Landing page
Página de presentación editorial y tecnológica sin apariencia gubernamental ni institucional rígida.

### Hero principal
- Conectado al escenario 3D vivo de Cartagena (con soporte para fotografía panorámica real de Cartagena en `public/brand/hero-cartagena.jpg` que muestre ciudad, mar, playas y actividad humana) más elementos gráficos sutiles de rutas, puntos de recuperación y conexiones de materiales.
- **Título:** *El plástico tiene un nuevo destino.*
- **Subtítulo:** *Conectamos la recuperación de plástico en Cartagena con la industria local, generando oportunidades económicas, trazabilidad e impacto ambiental.*
- **Botones:**
  - Primario: **Explorar el mapa** *(dispara el vuelo 3D hacia `/mapa`)*.
  - Secundario: **Reportar plástico**.
- **Tarjetas HUD flotantes discretas:** 3 tarjetas con cifras conectadas al sistema (material recuperado, oportunidades industriales y actividad territorial) con `AnimatedNumber`, siempre etiquetadas como demostrativas cuando correspondan a datos de prueba.

### Secciones inferiores
- **Recorrido visual interactivo del material:** `Recuperación → Clasificación → Trazabilidad → Industria → Impacto`, permitiendo seleccionar cada etapa para visualizar cómo evoluciona el valor y la evidencia del plástico.
- **Bento Grid de audiencias:** Bloques diferenciados para **Ciudadanos**, **Recuperadores** (qué recoger, cuánto ganar, dónde entregar) y **Empresas transformadoras** (suministro compatible y trazable), apoyados en fotografía documental limpia cuando esté disponible (nunca fotos falsas de incidentes reales).
- Accesos directos al mapa, formulario ciudadano, consulta por código QR e inicio de sesión.

---

## 7. Dashboard principal (`/dashboard`)
Equilibrio jerárquico entre métricas de negocio y actividad territorial en vivo.

- **Encabezado:** *Transformando Cartagena, un residuo a la vez.*
- **Subtítulo:** *Consulta la actividad de recuperación y aprovechamiento de plástico en la ciudad.*
- **Controles superiores:** Selector de fechas y acción principal para registrar material.

### Indicadores superiores (4 `KpiCard` limpias)
Cifras grandes en Roboto (`32–48 px`, `tabular-nums`), iconos Lucide pequeños y micro-tendencias discretas:
1. **Kilogramos recuperados**
2. **Material entregado**
3. **Ingresos generados** *(diferenciando estimados vs. confirmados)*
4. **Demanda industrial activa**

### Área central (Proporción 65 % / 35 %)
- **65 % izquierdo:** Escenario persistente del Mapa 3D de Cartagena sincronizado con el filtro activo.
- **35 % derecho:** Panel operativo curado con:
  - Oportunidades de recuperación activas.
  - Solicitudes industriales recientes.
  - Actividad reciente de lotes.
  - Alertas de clasificación.

### Área inferior
Gráficos sobrios de recuperación por periodo, distribución por tipo de plástico y progreso horizontal de solicitudes industriales.

---

## 8. Mapa 3D interactivo de Cartagena (`/mapa`)
La experiencia visual protagonista de la plataforma, con estética **cartográfica diurna costera natural** (tanto en MapLibre 3D offline como en el fallback Canvas 2D):

- **Estilo cartográfico natural:**
  - Mar, bahía y canales en tonos **azul verdoso caribeño natural** (`#2D6B73` / `#1E525A`).
  - Tierra en tono neutro claro (`#EAE8DF`), playas en **Arena cálida (`#DDD5C3`)**, parques en salvia suave (`#C6D6BE`) y vías limpias (`#FFFFFF` / `#D6D9D2`).
  - Edificios 3D extruidos en **tonos arquitectónicos neutros (`#F4F3EE` a `#DCDCD4`)** para que nunca compitan con los marcadores ni rutas.
- **Enfoque territorial del reto:** Filtros explícitos por **Playas**, **Canales** y **Zonas turísticas** (Bocagrande, El Laguito, Castillogrande, canales internos, Centro Histórico y Getsemaní).

### Elementos cartográficos y leyenda visible
- **Naranja coral (`#E58A56`):** Acumulaciones de plástico reportadas.
- **Verde éxito (`#36845B`, borde blanco):** Recuperaciones registradas.
- **Verde petróleo (`#14322F`):** Puntos de entrega y gestores ambientales.
- **Azul oceánico (`#397D9B`):** Compradores industriales.
- **Anillos concéntricos con pulso suave:** Oportunidades activas con demanda.
- **Rutas Bézier animadas:** Diferenciando claramente rutas ilustrativas (trazo discontinuo) de recorridos reales registrados (trazo sólido). Nunca mezclar reportes ciudadanos con recuperaciones confirmadas ni simular contaminación medida.

### Controles HUD flotantes
- Buscar ubicación / sector.
- Filtros territoriales, selector de material, selector de fecha y activar/desactivar capas.
- Cápsula vertical de cámara: Zoom `+/-`, rotación, alternar vista `2D / 3D`, centrar ubicación / vista general y cambio a motor Canvas fallback.
- Leyenda colapsable + atribución OSM permanente.

### Panel lateral de detalle (Floating Drawer / Bottom Sheet)
Al seleccionar un punto o zona y completar el vuelo de cámara, mostrar:
- Nombre de la ubicación y categoría territorial.
- Fotografía del reporte o evidencia disponible.
- Material identificado, estado, fecha y cantidad registrada (cuando exista).
- Oportunidades industriales relacionadas (precio/kg e ingreso bruto estimado + nota de costos operativos).
- Acción principal contextual según rol (ej. registrar recuperación).
- Actualización visual en tiempo real al registrar nuevos lotes o entregas (expansión suave del marcador y actualización de kg de la zona).

---

## 9. Inicio de la aplicación móvil
Pantalla cercana, directa y orientada a la acción inmediata en campo (sin sobrecarga de datos empresariales).

- **Encabezado:** *Hoy puedes transformar Cartagena.*
- Resumen compacto y personalizado del aporte del usuario.
- **Acciones principales:**
  1. **Escanear plástico** *(protagonista principal)*.
  2. **Reportar residuos**.
  3. **Explorar oportunidades**.
- **Tarjeta horizontal destacada:** Fotografía de una playa de Cartagena con una oportunidad de recuperación cercana (material, precio/kg y punto de entrega).
- Secciones ligeras de **Actividad reciente** e **Impacto personal**.

---

## 10. Escáner inteligente con cámara
Experiencia inmersiva a pantalla completa con interfaz oscura translúcida (`#14322F/85`) sobre la imagen en vivo.

- **Elementos visuales:** Marco de detección con esquinas redondeadas, líneas de escaneo sutiles, contorno dinámico alrededor del objeto detectado, indicador de procesamiento, botón de captura (`>= 56 px`), control de linterna, acceso a galería y botón cerrar.
- **Mensaje inicial:** *Apunta tu cámara hacia el plástico.*
- **Detección inmediata:** Al identificar una botella, aparece una etiqueta flotante junto al objeto: **Botella detectada**.
- **Panel inferior expandible (Bottom Sheet) post-captura:**
  - Objeto detectado: `botella`.
  - Material sugerido: `PET`.
  - Color visible: `transparente`.
  - Estado: `pendiente de validación`.
  - Botón principal: **Confirmar y continuar**.
  - Botón secundario: **Editar identificación**.
- **Regla de transparencia:** La cámara asiste el registro; nunca afirma ni certifica químicamente el polímero, el peso real ni la pureza del material. El flujo manual debe permanecer siempre disponible como alternativa.

---

## 11. Formulario inteligente de recuperación
Optimizado para usarse con una sola mano en exteriores, minimizando la escritura en teclado.

- **Encabezado visual:** Fotografía capturada + etiqueta **Información sugerida por IA** (con estilo Arena/discontinuo en los campos autocompletados para distinguirlos de los confirmados y pendientes).
- **Campos con selectores visuales, chips y botones segmentados:**
  - Tipo de objeto, Material declarado, Color, Presentación, Peso registrado, Ubicación (con mini-mapa de vista previa), Presencia de tapas y etiquetas, Observaciones.
  - **Condiciones de limpieza (control segmentado):** `Limpio` | `Requiere limpieza` | `Contaminado`.
- **Bloque comercial inmediato:** Indica si existen compradores activos interesados en ese material y su precio de referencia.
- **CTA fijo inferior (`min-h-[48px]`):** **Registrar recuperación**.
- **Confirmación:** Animación breve de éxito mostrando el código único del lote generado.

---

## 12. Reporte ciudadano
Flujo ágil completable en tres pasos:
1. Tomar fotografía.
2. Confirmar ubicación (geolocalización o selección manual en mapa).
3. Enviar reporte *(con observación opcional)*.

- **Pantalla de confirmación:** Código del reporte, fotografía, ubicación, estado y acceso al seguimiento.
- **Mensaje:** *Tu reporte ya forma parte del mapa de Cartagena.*
- **Regla de integridad:** Un reporte ciudadano jamás incrementa automáticamente los kilogramos recuperados.

---

## 13. Mercado de oportunidades industriales
Diseñado como un **mercado de oportunidades de recuperación**, no como una tienda de comercio electrónico genérica.

- **Filtros rápidos:** Material, ubicación/sector, requisitos y disponibilidad.
- **Tarjeta de oportunidad:**
  - Fotografía del material solicitado, tipo de plástico, color requerido y nombre del comprador.
  - Precio ofrecido por kilogramo, cantidad objetivo, cantidad reunida y barra de progreso horizontal fluida.
  - Requisitos principales, punto de entrega y frecuencia de abastecimiento.
  - **Ejemplo demostrativo:** *PET transparente · Botellas de bebidas · Objetivo: 100 kg · Cantidad reunida: 68 kg · Precio: $1.000 COP/kg · Requisito: material limpio y separado según las especificaciones del comprador.*
  - Botón principal: **Participar en esta recuperación**.
- Todos los compradores y valores comerciales ficticios se marcan explícitamente con insignia de demostración.

---

## 14. Ficha de lote y pasaporte digital
Diseño enfocado en transparencia, trazabilidad verificable y confianza industrial.

- **Encabezado con código único (`tabular-nums`):** Ej. `TP-00021`.
- Fotografía protagonista del plástico recuperado + tarjeta técnica (Material, Color, Peso, Presentación, Procedencia, Fecha, Responsable, Estado de validación), diferenciando datos declarados vs. verificados.
- **Línea de tiempo visual del recorrido:**
  `Recuperado → Clasificado → Validado → Asignado a comprador → Entregado → Aprovechamiento confirmado`
  *(Completados en verde; pendientes en tonos neutros; cada hito muestra fecha, responsable y evidencia disponible).*
- **Pasaporte QR:** Código QR limpio y escaneable acompañado del texto **Consulta el recorrido de este material**, con opciones para compartir y abrir la vista pública filtrada (sin exponer datos personales ni ubicaciones privadas).
- Mini-mapa con el recorrido geográfico registrado del lote.

---

## 15. Compatibilidad inteligente
Pantalla explicativa que traduce el motor determinista de compatibilidad en decisiones accionables.

- **Filas de comparación (Lote vs. Requisitos del comprador):** Tipo de plástico, Color, Presentación, Limpieza, Peso mínimo y Separación de materiales.
- **Estados visuales explícitos (sin inventar porcentajes de compatibilidad):**
  - **Cumple** (Verde éxito `#36845B` sobre superficie Verde salvia + check).
  - **No cumple** (Rojo `#C65353` + alerta).
  - **Pendiente de verificar** (Arena `#E8E5DB` + borde discontinuo).
- **Guía de acondicionamiento:** Instrucciones concretas para corregir incumplimientos antes de trasladar el lote.
- **CTA habilitado solo al cumplir el 100 % de los requisitos obligatorios:** **Solicitar entrega**.

---

## 16. Panel económico del recuperador
Claridad financiera directa y honesta sobre el valor del trabajo realizado.

- **Encabezado:** *Tu esfuerzo tiene valor.*
- **Tarjeta protagonista de ingresos** (diferenciando visualmente estimaciones de pagos reales):
  - Ingresos estimados *(estilo Arena/discontinuo)*.
  - Ingresos acordados.
  - Pagos confirmados *(estilo sólido/Verde salvia)*.
- **Indicadores operativos:** Kilogramos registrados, kilogramos aceptados, material pendiente de entrega, historial de operaciones, oportunidades disponibles y costos registrados (cuando existan).
- **Fórmulas visibles:**
  - `Ingreso bruto = peso aceptado × precio por kilogramo`
  - `Neto estimado = ingreso bruto − costos registrados`

---

## 17. Panel empresarial (Comprador B2B)
Interfaz sobria y eficiente para gestionar abastecimiento continuo de material recuperado.

- **Encabezado:** *Abastecimiento de material recuperado*.
- **Indicadores clave:** Demanda publicada, material compatible, cantidad reunida, entregas confirmadas y solicitudes pendientes.
- **Progreso de abastecimiento:** Barras horizontales con agrupación/consolidación de lotes compatibles vinculados a cada solicitud.
- **Tabla de lotes:** Miniatura fotográfica, código (`tabular-nums`), material, peso, procedencia, estado, acceso al pasaporte digital y acciones.
- **Formulario de creación de solicitudes industriales:** Material requerido, color, presentación, condiciones de limpieza, cantidad mínima, cantidad objetivo, precio o modalidad de cotización, frecuencia y ubicación de recepción.

---

## 18. Panel del gestor ambiental
Enfocado en control operativo de recepción, pesaje y validación documental.

- **Vistas organizadas:** Lotes pendientes de recepción, entregas programadas, material recibido, historial y documentación del gestor.
- **Diferenciación de confianza:** Distinguir visualmente entre gestores registrados y gestores cuya documentación ha sido revisada.
- **Ficha de recepción de lote:** Código, fotografía, peso declarado vs. peso recibido, material, condiciones verificadas, evidencias y observaciones.
- **Acciones:** **Confirmar recepción**, **Solicitar corrección** y **Rechazar material** (con justificación obligatoria).

---

## 19. Constancia digital de entrega y trazabilidad
Documento con composición editorial limpia: fondo blanco `#FFFFFF`, encabezado en Verde petróleo `#14322F` y detalles en Arena `#E8E5DB`.

- **Título obligatorio:** *Constancia digital de entrega y trazabilidad del material*.
- **Contenido:** Código único, fecha, identificación del lote, material, peso recibido, lugar de origen, gestor receptor, estado del proceso, evidencias asociadas y código QR de verificación.
- **Acciones:** Descargar PDF, compartir y verificar.
- **Límite legal estricto:** Nunca presentarla como certificado oficial de aprovechamiento si no cuenta con respaldo documental del gestor o transformador autorizado.

---

## 20. Impacto ambiental y comunitario
Visualización de resultados sin afirmaciones ambientales infundadas.

- **Título:** *Una ciudad que transforma sus residuos en oportunidades.*
- **Indicadores principales:** Kilogramos recuperados, kilogramos entregados, kilogramos con aprovechamiento confirmado, recuperadores participantes, operaciones comerciales, ingresos confirmados y recursos destinados a protección ambiental (solo cuando estén documentados o etiquetados como simulación transparente).
- **Visualizaciones:** Evolución temporal, distribución de materiales, mapa de recuperación por zonas, progreso de objetivos e historial de aportes comunitarios.
- **Sección complementaria:** Educación ambiental y posibles incentivos con comercios aliados (aclarando que no sustituyen el ingreso económico principal de los recuperadores).
- **Rigor de datos:** Prohibido inventar equivalencias de CO2 evitado o toneladas retiradas del océano sin metodología verificable.

---

## 21. Sistema de animaciones y microinteracciones (`src/lib/motion.ts`)
Toda animación debe aportar orientación espacial o retroalimentación funcional, usando física seca y precisa (sin rebotes exagerados):

- **Presets estándar:**
  - `EASE_EDITORIAL`: `[0.22, 1, 0.36, 1]` (`220–280 ms`) para transiciones de vistas, drawers y reveals editoriales.
  - `SPRING_TACTILE`: `{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }` para indicadores `layoutId`, chips y controles móviles.
  - `SPRING_DRAWER`: `{ type: "spring", stiffness: 320, damping: 32 }` para paneles laterales y bottom sheets.
- **Comportamientos obligatorios:**
  - Transiciones fluidas de cámara en el mapa 3D persistente.
  - Aparición escalonada de marcadores y pulsos suaves exclusivos en oportunidades activas.
  - Contorno dinámico de detección en cámara y autocompletado progresivo del formulario.
  - Interpolación numérica con `AnimatedNumber` (`tabular-nums`) y barras de progreso fluidas.
  - Transiciones limpias de estado de lote y trazado progresivo de rutas en el mapa.
  - Todas las animaciones deben ser interrumpibles y degradarse de forma elegante con `prefers-reduced-motion: reduce`.

### Comprobaciones de movimiento en la interfaz operativa

Los tiempos del mapa y los paneles se definen en `src/lib/motion.ts`. Las entradas, respuestas al tacto y transiciones de estado se definen en `src/app/motion.css`. Las tarjetas de indicadores aparecen con 32 ms de separación y un retraso máximo de 96 ms. Las barras se interpolan durante 380 ms al cambiar de métrica. Los importes y pesos del resumen muestran el valor final desde el primer instante.

- Al alternar entre Kg y COP, cada barra conserva su posición y sus dos segmentos. Cuando se vacían los resultados ambos segmentos vuelven a cero.
- Al cambiar de módulo o de pestaña de cámara, la vista anterior deja de recibir eventos inmediatamente.
- Al cerrar un formulario y volver a abrirlo, se debe poder escribir y desplazar la página sin que quede un fondo bloqueando los controles.
- En el mapa móvil, el tirador permite arrastrar la ficha. El contenido conserva el desplazamiento vertical.
- Con la página abierta, activar la reducción de movimiento del sistema y volver a cambiar de pestaña. La cámara debe saltar al destino y la interfaz debe mostrar el estado final de inmediato.

Las pruebas de `tests/motion.test.ts` y `tests/overview.test.tsx` verifican la preferencia en caliente y la continuidad de las barras. El comportamiento de los gestos y las transiciones se comprueba en navegador.
