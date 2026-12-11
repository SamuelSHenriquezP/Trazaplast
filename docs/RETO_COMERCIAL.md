# ANEXO COMERCIAL Y OPERATIVO — RETO 2 (CÁMARA DE COMERCIO)
Complemento obligatorio a `docs/SPEC.md` y `docs/ARCHITECTURE.md`.
Objetivo: orientar TRAZAPLAST AI al ciclo económico real —convertir plástico recuperado de playas, canales y zonas turísticas de Cartagena en insumo comercializable para la industria local, demostrando beneficio económico para el recuperador y abastecimiento útil para la empresa— sin alterar el stack actual (React, TypeScript, MapLibre GL JS, Firebase, Gemini API).

---

## 1. REORDENAMIENTO DEL CICLO PRINCIPAL (EL "CAMINO DORADO")
El flujo principal de la plataforma y de la demostración para el jurado pasa a ser impulsado por la demanda industrial:

1. **Industria publica demanda** (material, requisitos, precio/kg, cantidad objetivo, frecuencia y punto de entrega).
2. **TRAZAPLAST genera oportunidades de recuperación** vinculadas a zonas activas en el mapa 3D.
3. **Recuperador consulta la oportunidad y recolecta** (asistido por cámara para autocompletar el registro).
4. **Se registran, validan y agrupan lotes compatibles** hasta cubrir el volumen requerido por el comprador.
5. **Confirmación de compra, entrega y recepción** con constancia PDF y pasaporte digital QR.
6. **Beneficio económico e impacto actualizado en vivo** (ingreso del recuperador, suministro industrial, retorno comunitario simulado y actualización de indicadores en el mapa 3D).

*El módulo de Reportes Ciudadanos se mantiene activo como fuente adicional de puntos de acumulación que alimentan misiones de recuperación.*

---

## 2. CUATRO FUNCIONALIDADES NUEVAS OBLIGATORIAS

### 2.1. Demanda Industrial Recurrente (extensión de Sección 13)
Ampliar `buyerRequests` para modelar abastecimiento organizado y continuo, no solo compras puntuales:
- `targetQuantityKg`: cantidad objetivo solicitada.
- `minBatchKg`: cantidad mínima de entrega aceptada.
- `frequency`: `'unica' | 'semanal' | 'quincenal' | 'mensual'`.
- `pricePerKgCop`: precio ofrecido por kilogramo (en COP; marcado explícitamente como *referencia demostrativa* si el comprador es simulado).
- `deliveryPoint`: nombre, sector y coordenadas del punto de recepción/entrega, junto con horario y condiciones de entrega.
- `fulfilledKg` / `committedKg`: progreso acumulado frente a la meta de la solicitud.

### 2.2. Oportunidades de Recuperación y Transparencia Económica (extensión de Secciones 10 y 15)
Crear una vista clara de **Oportunidades de Recuperación** para el rol `RECUPERADOR`:
- Muestra qué material tiene demanda activa hoy, requisitos obligatorios, cuánto paga el comprador por kg, cuánto volumen falta para llenar el pedido y dónde entregarlo.
- **Calculadora de ingreso bruto estimado en tiempo real:**
  - Fórmula visible: `Peso registrado (kg) × Precio ofrecido ($/kg) = Ingreso bruto estimado`.
  - **Regla de honestidad financiera:** mostrar siempre una nota visible aclarando que es **ingreso bruto estimado** y que no equivale a ganancia neta, ya que no descuenta costos operativos del recuperador (transporte, tiempo de recolección y acondicionamiento).
- Mostrar el estado de riesgo de rechazo (qué requisitos del comprador faltan por cumplir o verificar antes de trasladar el material).

### 2.3. Agrupación / Consolidación de Lotes (extensión de Secciones 11 y 13)
Permitir atender pedidos industriales cuando un solo recuperador no alcanza el volumen mínimo o la meta semanal:
- Agregar colección/entidad `lotConsolidations` (o agrupación sobre `lots` conservando cada lote individual intacto y trazable).
- Varios recuperadores o un gestor pueden **vincular lotes individuales compatibles** a una misma solicitud de compra (`buyerRequestId`) hasta completar `minBatchKg` o `targetQuantityKg`.
- El motor determinista valida compatibilidad **por cada lote integrante** y sobre el consolidado total (si un lote incluido no cumple un requisito obligatorio o tiene verificación pendiente, el sistema señala exactamente cuál lote bloquea el consolidado).
- Al confirmarse la entrega del consolidado, el registro económico refleja la participación proporcional en kg e ingreso bruto estimado de cada lote/recuperador participante.

### 2.4. TRAZAPLAST Vision como Asistente de Registro Rápido (extensión de Sección 9)
Mantener el laboratorio de inspección de 3 etapas para auditoría/reportes, y añadir un **flujo ágil de cámara asistida** al registrar una recuperación o borrador de lote:
1. El recuperador abre la cámara (o sube foto desde el móvil).
2. La IA (modo rápido) detecta visualmente si aparece una botella/residuo plástico, sugiere categoría (`PET botella`), color visible y estado aparente.
3. El formulario **autocompleta los campos sugeridos** claramente etiquetados como *Sugerencia de IA*.
4. El usuario confirma o corrige libremente y registra el peso declarado.
5. **Fallback manual garantizado:** si la cámara o la API no están disponibles, el formulario manual funciona al 100% sin bloqueos.

**Límites estrictos (sin excepciones):**
- La IA **asiste** detectando botellas, sugiriendo categoría/color y guiando clasificación.
- La IA **nunca afirma ni certifica** químicamente que el polímero es PET, pureza/limpieza total ni peso real.

---

## 3. MAPA 3D COMO TERRITORIO ACTIVO (extensión de Sección 7)
El mapa 3D de Cartagena no debe ser solo edificios y marcadores estáticos. Debe reflejar el comportamiento económico y territorial:
- **Clasificación territorial explícita** de sectores y puntos en tres categorías del reto:
  - **Playas** (ej. franja costera de Bocagrande, El Laguito, Castillogrande).
  - **Canales** (ej. canales pluviales y cuerpos de agua internos de Cartagena).
  - **Zonas turísticas** (ej. Centro Histórico, Getsemaní, corredor turístico).
- **Capas/filtros interactivos en el mapa:** puntos reportados, misiones/oportunidades activas con precio/kg, centros de entrega/compradores y rutas o arcos de conexión hacia compradores.
- **Panel de zona dinámico:** al seleccionar una zona o sector, mostrar demanda activa, misiones abiertas, lotes asociados y **kilogramos recuperados acumulados**, actualizándose en tiempo real en cuanto se registra una nueva recuperación o entrega.

---

## 4. CIERRE ECONÓMICO DEMOSTRABLE (extensión de Secciones 14 y 15)
Al confirmar una entrega (`deliveries`), además de generar la **Constancia de Entrega y Trazabilidad PDF + QR**, mostrar una tarjeta de **Resumen Económico de la Operación** con tres pilares transparentes:
1. **Ingreso bruto del recuperador** (peso aceptado × precio/kg acordado; aclarando costos operativos no descontados).
2. **Beneficio para la industria compradora** (suministro trazable, verificado contra requisitos y volumen cumplido frente a su meta periódica).
3. **Retorno ambiental comunitario (simulación transparente):** desglose configurable e identificado explícitamente como *simulación demostrativa* de cómo podría destinarse un aporte acordado a educación ambiental y protección de playas (sin afirmar que existe un fondo recaudado ni integrar pagos reales).

---

## 5. REAJUSTE DE PRIORIDAD DE FASES (PARA COMPLETAR EL FLUJO COMERCIAL PRIMERO)
Sin abandonar la modularidad de `docs/SPEC.md`, ejecutar las fases restantes garantizando que el recorrido comercial funcione de principio a fin cuanto antes:

- **Cierre de Fase 1 / Ajuste territorial:** asegurar en el mapa 3D las categorías *Playas / Canales / Zonas turísticas* y el panel de actividad por zona reactivo a los datos del repositorio.
- **Fase 2 (núcleo comercial + cámara asistida):** Demanda industrial recurrente + Tarjeta de Oportunidades con ingreso bruto estimado + Cámara como asistente de autocompletado (Gemini API / Modo Demo) + Reportes ciudadanos conectados al mapa.
- **Fase 3 (lotes, consolidación y compatibilidad):** Registro de lotes, **Agrupación/Consolidación de lotes**, Motor Determinista de compatibilidad, Reservas atómicas y Pasaporte Digital QR.
- **Fase 4 (entrega, constancia y beneficio):** Confirmación de recepción, Constancia PDF + QR, Resumen Económico de 3 pilares y actualización en vivo del mapa 3D.
- **Fase 5 (impacto, auditoría y demo guiada):** Dashboard de impacto con filtros, contratos del asistente (Sección 16), Modo Demo Guiada de extremo a extremo siguiendo el nuevo ciclo económico, auditoría de seguridad y pruebas integrales.