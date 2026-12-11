import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { veilTransition } from '@/lib/motion';
import { CartagenaCanvasFallback } from './CartagenaCanvasFallback';
import { MapLibreCartagena3D } from './MapLibreCartagena3D';
import { useMapCamera } from './MapCameraContext';

/**
 * Escenario espacial 3D persistente.
 * Vive montado a nivel de aplicación (fijo detrás de las rutas) para que el contexto
 * WebGL de MapLibre 3D y el fallback Canvas 2D nunca se desmonten ni parpadeen al navegar.
 */
export function SpatialMapStage() {
  const {
    controllerRef,
    engine,
    markers,
    selectedMarkerId,
    draftCoords,
    pickMode,
    selectedZoneId,
    activeCategory,
    layers,
    selectMarker,
    selectZoneById,
    pickCoords,
    setIs3D,
    handleWebGLFailed,
    markReady,
    stageMode,
    ready,
  } = useMapCamera();

  const isInteractive = stageMode === 'map';
  const showVeil = stageMode === 'veiled';
  const showLabels = stageMode === 'map';

  // Parallax orgánico de cámara al cursor en la portada (desactivado en otras vistas)
  useEffect(() => {
    if (stageMode !== 'landing') {
      controllerRef.current?.setPointerOffset(0, 0);
      return;
    }
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      controllerRef.current?.setPointerOffset(nx, ny);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      controllerRef.current?.setPointerOffset(0, 0);
    };
  }, [stageMode, controllerRef]);

  return (
    <div
      className={`fixed inset-0 z-0 overflow-hidden bg-map-sea-deep ${
        isInteractive ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      aria-hidden={!isInteractive}
    >
      {engine === 'maplibre' ? (
        <MapLibreCartagena3D
          ref={controllerRef}
          markers={markers}
          selectedMarkerId={selectedMarkerId}
          draftCoords={draftCoords}
          pickMode={pickMode && stageMode === 'map'}
          selectedZoneId={selectedZoneId}
          activeCategory={activeCategory}
          showLinks={layers.links}
          showLabels={showLabels}
          onSelectMarker={selectMarker}
          onSelectZoneId={selectZoneById}
          onPickCoords={pickCoords}
          onModeChange={setIs3D}
          onWebGLFailed={handleWebGLFailed}
          onReady={markReady}
        />
      ) : (
        <CartagenaCanvasFallback
          ref={controllerRef}
          markers={markers}
          selectedMarkerId={selectedMarkerId}
          draftCoords={draftCoords}
          pickMode={pickMode && stageMode === 'map'}
          showLinks={layers.links}
          showLabels={showLabels}
          onSelectMarker={selectMarker}
          onPickCoords={pickCoords}
          onModeChange={setIs3D}
          onReady={markReady}
        />
      )}

      {/* Viñeta suave en portada para legibilidad del titular sin adornos innecesarios */}
      <AnimatePresence>
        {stageMode === 'landing' && (
          <motion.div
            key="landing-atmosphere"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 70% 74% at 68% 48%, transparent 42%, rgba(12,44,61,0.44) 84%, rgba(12,44,61,0.78) 100%)',
            }}
          />
        )}
      </AnimatePresence>

      {/* Indicador discreto de carga inicial */}
      <AnimatePresence>
        {!ready && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-tp-petrol/40 backdrop-blur-[2px]"
          >
            <span className="tp-hud rounded-xl px-4 py-2 text-xs font-medium text-tp-ink">
              Cargando cartografía 3D de Cartagena...
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Velo translúcido para vistas operativas sin mapa protagonista */}
      <AnimatePresence>
        {showVeil && (
          <motion.div
            key="stage-veil"
            {...veilTransition}
            className="pointer-events-none absolute inset-0 bg-tp-bg/94 backdrop-blur-md"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
