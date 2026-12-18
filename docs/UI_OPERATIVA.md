# Trazaplast · Interfaz operativa

Esta revisión actualiza las pautas de las fases 1 a 5 para la navegación, la tipografía, la paleta y las vistas operativas. Los valores vigentes están en [index.css](../src/index.css). La familia Inter se sirve desde el propio sitio y usa cifras tabulares para facilitar las comparaciones. La cartografía 3D conserva su propia paleta.

[Galería interactiva con 30 capturas](ui/index.html) · [Diez vistas móviles](ui/index.html#movil) · [Resumen en escritorio](ui/resumen.png) · [Resumen en móvil](ui/resumen-movil.png) · [Mercado](ui/mercado.png) · [Reporte móvil](ui/reporte-movil.png)

La galería se abre directamente desde el archivo HTML. Filtra por área, pulsa una captura para ampliarla y usa las flechas izquierda y derecha para navegar. Escape devuelve el foco a la captura.

## Acceso

La [aplicación operativa](https://trazaplast.web.app/) requiere una cuenta verificada para registrar o consultar operaciones. La [demo](https://trazaplast-demo.web.app/dashboard) usa ejemplos que se reinician al recargar. Las ilustraciones de las tarjetas son decorativas. Las muestras de playa solo aparecen en el entorno de demostración.

## Interfaz móvil

El menú inferior conserva cinco destinos en una línea. La cámara ya no sobresale de la barra. El encabezado azul oscuro, la selección en verde menta y el acceso a cámara en tono albaricoque y las superficies de los indicadores se definen en [coastal.css](../src/app/coastal.css). El resumen incluye una ilustración de Cartagena y presenta la cifra principal antes de los tres indicadores secundarios.

En [Cámara y reportes](http://127.0.0.1:4181/reportes?vista=laboratorio) cada pestaña tiene un enlace directo. Usa `?vista=escaner`, `?vista=reporte` o `?vista=laboratorio`. En la demo, el laboratorio permite elegir PET, vidrio o imagen borrosa y editar el escenario desde el botón de ajustes. Cargar una fotografía propia restablece el consentimiento. Los números en la imagen corresponden a la lista de hallazgos. Las explicaciones de cada etapa se pueden desplegar por separado.

## Cómo orientarse

- En escritorio se puede buscar un módulo con Ctrl K o ⌘ K. En móvil, el menú superior da acceso al mismo listado. Los resultados respetan la vista del menú y los permisos existentes.
- El resumen distingue lo gestionado, recibido y aceptado. El saldo de caja equivale a cobros menos costos. El gráfico cambia entre peso y dinero sin modificar la selección.
- **Filtros** cambia las operaciones incluidas en los totales. **Buscar registros** solo acota la lista. Al desplegar una fila se puede consultar el historial, descargar el informe o actuar según los permisos.
- La vista previa del Centro de Cartagena utiliza la cartografía local de OpenStreetMap. El mapa 3D ofrece la vista ampliada. Las ubicaciones de demostración son referencias.
- En el mercado, el comprador puede consultar el importe antes de enviar su pedido. El precio y las existencias se validan mediante la lógica del proyecto.

## Referencias de diseño

| Repositorio | Aplicación en Trazaplast |
| --- | --- |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | Los [bloques dashboard-01 y sidebar-07](https://ui.shadcn.com/blocks) orientaron el resumen y el menú contraíble. [login-02](https://ui.shadcn.com/blocks/login) inspiró la distribución de la pantalla de acceso. |
| [Tabler](https://github.com/tabler/tabler) | Adaptaciones de [actividad](https://preview.tabler.io/activity.html) para el historial, de [facturas](https://preview.tabler.io/invoice.html) para el desglose de importes y de [estados vacíos](https://preview.tabler.io/empty.html) para listas sin registros. |
| [Tremor](https://github.com/tremorlabs/tremor) | Los [ejemplos de visualización](https://blocks.tremor.so/) guiaron los indicadores, las barras apiladas y el gráfico de anillo. |
| [Radix Primitives](https://github.com/radix-ui/primitives) | Foco en diálogos, cierre con Escape y navegación de pestañas |
| [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) | Etiquetas, foco visible, contraste y acceso al contenido |

Se integraron cuatro paquetes de Radix en React. Los formularios laterales usan `@radix-ui/react-dialog`, el historial usa `@radix-ui/react-accordion`, el acceso y el registro usan `@radix-ui/react-tabs` y el menú contraído usa `@radix-ui/react-tooltip`. La búsqueda y el perfil conservan el elemento nativo `dialog`. Los demás repositorios sirvieron como referencias de diseño. El mapa pequeño aprovecha los archivos GeoJSON del proyecto.

## Comprobación local

Para reproducir la vista pública con datos temporales, ejecutar `npm run build:jurado` y después `npm run preview:jurado`. Abrir [el resumen local](http://127.0.0.1:4181/dashboard).

1. Comprobar 200 kg gestionados, 95 kg recibidos, 95 kg aceptados y $45.000 de saldo. Los 30 kg clasificados en la jornada ya forman parte del total.
2. Alternar Kg y COP, aplicar una fecha futura, limpiar los filtros y desplegar el primer historial.
3. Abrir la búsqueda, escribir «camara» y pulsar Intro. Comprobar que Escape cierra el menú y devuelve el foco al control anterior.
4. Abrir Mercado y acopio, solicitar 2 kg de PET, comprobar los $3.000 y aceptar el pedido en la vista completa de la demo.
5. Cambiar entre los siete perfiles y verificar que el menú se adapta. En Ciudadano, Finanzas debe quedar fuera del menú.
6. Contraer el menú, abrir el panel de registro en escritorio y móvil y cerrarlo con Escape. Desplegar un evento del historial y probar la búsqueda y el orden del mercado.
7. En la compilación operativa sin sesión, alternar entre acceso y registro y verificar que se puede mostrar y ocultar la contraseña.

El test [overview.test.tsx](../tests/overview.test.tsx) verifica los cambios de unidad, la selección vacía y el conteo único de las jornadas. Las comprobaciones automáticas de accesibilidad son parciales y no equivalen a una certificación WCAG.

## Resultados del 18 de diciembre de 2026

| Comprobación | Resultado |
| --- | --- |
| TypeScript, compilación operativa y compilación de jurado | Correctas. Vite advierte del tamaño del módulo de MapLibre. |
| Vitest con aislamiento por archivo | 50 pruebas aprobadas con los emuladores locales de Firebase Authentication y Firestore |
| Chrome con datos de ejemplo | Se probaron la selección de perfiles, el filtro por fecha, la búsqueda de módulos, la consulta del historial, la creación del pedido y su aceptación. |
| Adaptación al ancho de la ventana | Se revisaron las 14 rutas operativas y la portada a 320, 390, 768, 1024, 1280 y 1440 px. |
| axe-core en Chrome a 1440 px | Sin infracciones detectadas en las vistas iniciales de 13 módulos tras corregir nombres accesibles y contraste. Se usaron las reglas etiquetadas WCAG 2.0 y 2.1 A y AA. La portada y el mapa 3D quedaron fuera de esta prueba. |

La revisión de los flujos de datos se hizo en local. La galería se comprobó a 375 y 1440 px, incluida la carga de las 30 capturas y la navegación con teclado. Chrome se ejecutó sin aceleración gráfica, por lo que se revisó la vista alternativa del mapa. Quedaron fuera la validación completa de WebGL, la autenticación en producción, los pedidos reales y el envío de fotos a Gemini.
