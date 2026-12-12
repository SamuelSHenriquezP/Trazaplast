import { lazy, Suspense, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { loadMapSources } from './cartagenaSources';
import { collectionRoute } from './collectionRoute';
import { AnimatePresence, motion } from 'motion/react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { veilTransition } from '@/lib/motion';
import { CartagenaCanvasFallback } from './CartagenaCanvasFallback';
import type { MapMarkerItem } from '@/types/domain';

import { useMapCamera } from './MapCameraContext';
import { usePageZoomed } from './MapExit';

const MapLibreCartagena3D = lazy(() => {
  void loadMapSources().catch(() => { /* El motor reintenta al montarse. */ });
  return import('./MapLibreCartagena3D').then((m) => ({ default: m.MapLibreCartagena3D }));
});
const NO_MARKERS: MapMarkerItem[] = [];

/**
 * Escenario espacial 3D persistente.
 * Vive montado a nivel de aplicación (fijo detrás de las rutas) para que el contexto
 * WebGL de MapLibre 3D y el fallback Canvas 2D nunca se desmonten ni parpadeen al navegar.
 */
export function SpatialMapStage({ allowOperations }: { allowOperations: boolean }) {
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

  const isMobile = useIsMobile();
  const pageZoomed = usePageZoomed();
  const isInteractive = allowOperations && stageMode === 'map';
  const showVeil = stageMode === 'veiled';
  const showLabels = isInteractive;
  const { state } = useLocation();
  const visiblePins = useMemo(() => {
    if (!isInteractive) return NO_MARKERS;
    if (pickMode || !selectedMarkerId || selectedMarkerId !== state?.focusPickup) return markers;
    const route = collectionRoute(markers, selectedMarkerId);
    return route ? [route.pickup, route.center] : markers;
  }, [isInteractive, markers, selectedMarkerId, state, pickMode]);

  return (
    <div
      className={`fixed inset-0 z-0 overflow-hidden bg-map-sea-deep ${
        isInteractive ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      aria-hidden={!isInteractive}
      inert={!isInteractive || pageZoomed}
    >
      {engine === 'maplibre' ? (
        <Suspense fallback={null}>
          <MapLibreCartagena3D
            ref={controllerRef}
            markers={visiblePins}
            selectedMarkerId={isInteractive ? selectedMarkerId : null}
            draftCoords={isInteractive ? draftCoords : null}
            pickMode={pickMode && isInteractive}
            selectedZoneId={selectedZoneId}
            activeCategory={activeCategory}
            showLinks={isInteractive && layers.links}
            showLabels={showLabels}
            onSelectMarker={selectMarker}
            onSelectZoneId={selectZoneById}
            onPickCoords={pickCoords}
            onModeChange={setIs3D}
            onWebGLFailed={handleWebGLFailed}
            onReady={markReady}
          />
        </Suspense>
      ) : (
        <CartagenaCanvasFallback
          key={isMobile ? 'mobile' : 'desktop'}
          mobile={isMobile}
          ref={controllerRef}
          markers={visiblePins}
          selectedMarkerId={isInteractive ? selectedMarkerId : null}
          draftCoords={isInteractive ? draftCoords : null}
          pickMode={pickMode && isInteractive}
          showLinks={isInteractive && layers.links}
          showLabels={showLabels}
          onSelectMarker={selectMarker}
          onPickCoords={pickCoords}
          onModeChange={setIs3D}
          onReady={markReady}
        />
      )}

      <AnimatePresence>
        {!isMobile && stageMode === 'landing' && (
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
                'radial-gradient(ellipse 64% 58% at 74% 26%, rgba(139,226,218,0.12) 0%, transparent 62%), radial-gradient(ellipse 72% 76% at 68% 48%, transparent 38%, rgba(9,36,52,0.48) 82%, rgba(7,25,36,0.82) 100%)',
            }}
          />
        )}
      </AnimatePresence>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden opacity-[0.035] md:block"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(217,232,235,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(217,232,235,0.6) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      <AnimatePresence>
        {!ready && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-tp-petrol/40 backdrop-blur-[2px]"
          >
            <span className="tp-hud rounded-xl px-4 py-2 text-xs font-medium text-tp-ink">
              Cargando mapa de Cartagena…
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showVeil && (
          <motion.div
            key="stage-veil"
            {...veilTransition}
            className="pointer-events-none absolute inset-0 bg-tp-bg md:bg-tp-bg/94 md:backdrop-blur-md"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
