import { useChain } from '@/chain/context';
import { directionsTo, summary, today } from '@/chain/model';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Compass,
  Crosshair,
  Eye,
  Factory,
  Layers,
  LocateFixed,
  Navigation,
  MapPin,
  Minus,
  Orbit,
  PanelRightOpen,
  Plus,
  RefreshCcw,
  RotateCcw,
  RotateCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import { Badge } from '@/components/Badge';
import { Button, ButtonLink, buttonClasses } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FloatingDrawer } from '@/components/FloatingDrawer';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Skeleton } from '@/components/Skeleton';
import { useToast } from '@/components/ToastProvider';
import { TruthBadge } from '@/components/TruthBadge';
import { computeZoneActivity } from '@/domain/geo/zoneMetrics';
import { useIsMobile } from '@/hooks/useMediaQuery';
import {
  calculateEstimatedGrossCop,
  formatCop,
  formatKg,
  GROSS_INCOME_DISCLAIMER,
} from '@/lib/formatters';
import { findNearestZone } from '@/lib/geoProjection';
import {
  DURATION,
  EASE_EDITORIAL,
  LAYOUT_IDS,
  STAGGER_HUD,
  hudItem,
  staggerContainer,
} from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { TerritorialZone, ZoneCategory } from '@/types/domain';
import { useMapCamera } from './MapCameraContext';
import { collectionRoute } from './collectionRoute';
import { AnalysisPhoto } from '@/features/reports/AnalysisPhoto';
import { isPresentation } from '@/presentation';
import {
  LEGEND_ITEMS,
  MAP_STATUS_META,
  ZONE_CATEGORY_META,
  formatCoordsLabel,
  parseCoordinatesInput,
} from './mapConstants';

export function OperationsMapPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const {
    currentRole,
    currentUser,
    buyerRequests,
    reports,
    inspections,
    opportunities,
    lots,
    removeReportPoint,

    isDemoMode,
    resetDemoData,
  } = useDemoRepository();

  const {
    engine,
    ready,
    controllerRef,
    selectMarkerById,
    webglAvailable,
    setEngine,
    is3D,
    zones,
    attribution,
    geoLoading,
    activeCategory,
    setActiveCategory,
    layers,
    toggleLayer,
    markers,
    selectedZoneId,
    selectedZone,
    selectZone,
    selectedMarker,
    selectMarker,
    pickMode,
    setPickMode,
    draftCoords,
    setDraftCoords,
    pickCoords,
    applyStage,
    flyToOverview,
    orbitCoords,
    rotateLeft,
    rotateRight,
    zoomIn,
    zoomOut,
    toggle3D,
  } = useMapCamera();

  const { notify } = useToast();
  const isMobile = useIsMobile();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mapOptionsOpen, setMapOptionsOpen] = useState(false);
  const lastFocus = useRef<string | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const prevZoneIdRef = useRef(selectedZoneId);
  const pickupId = typeof state?.focusPickup === 'string' ? state.focusPickup : null;
  const route = collectionRoute(markers, selectedMarker?.id ?? null);
  const pickupReport = reports.find((report) => report.id === route?.pickup.sourceId);
  const pickupInspection = isPresentation && pickupReport?.aiInspectionId
    ? inspections.find((item) => item.id === pickupReport.aiInspectionId) : undefined;
  const photoDialog = useRef<HTMLDialogElement>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftMaterial, setDraftMaterial] = useState('Botellas PET transparentes');
  const [draftDescription, setDraftDescription] = useState('');

  // Abrir drawer automáticamente al seleccionar marcador, marcar punto o tocar una zona en el mapa
  useEffect(() => {
    if (selectedMarker?.id === pickupId && !draftCoords) return;
    if (selectedMarker || draftCoords) setDrawerOpen(true);
  }, [selectedMarker, draftCoords, pickupId]);

  useEffect(() => {
    const requested = state?.focusCollection as string | undefined;
    if (typeof requested !== 'string' || lastFocus.current === requested) return;
    if (requested.startsWith('alerta-') && !layers.reports) {
      toggleLayer('reports');
      return;
    }
    const pin = markers.find((item) => item.id === requested || 'alerta-' + item.id === requested);
    if (pin) {
      lastFocus.current = requested;
      selectMarker(pin);
    }
  }, [state, markers, selectMarker, layers.reports, toggleLayer]);

  useEffect(() => {
    if (prevZoneIdRef.current !== selectedZoneId) {
      prevZoneIdRef.current = selectedZoneId;
      setDrawerOpen(true);
    }
  }, [selectedZoneId]);

  useEffect(() => {
    applyStage({
      mode: 'map',
      padding: isMobile
        ? { top: 64, right: 12, bottom: drawerOpen ? 260 : 88, left: 12 }
        : { top: 72, right: drawerOpen ? 412 : 20, bottom: 84, left: 256 },
      interaction: 'full',
      drift: false,
    });
  }, [applyStage, drawerOpen, isMobile]);

  useEffect(() => {
    if (!pickupId || lastFocus.current === pickupId || !ready) return;
    if (activeCategory !== 'all') { setActiveCategory('all'); return; }
    if (!layers.reports) { toggleLayer('reports'); return; }
    const target = collectionRoute(markers, pickupId);
    if (!target || !controllerRef.current) return;
    setDraftCoords(null);
    setPickMode(false);
    setDrawerOpen(false);
    selectMarkerById(pickupId);
    if (drawerOpen) return;
    lastFocus.current = pickupId;
    controllerRef.current.fitCollection(target.pickup.coords, target.center.coords);
  }, [pickupId, ready, markers, controllerRef, drawerOpen, activeCategory, setActiveCategory,
    layers.reports, toggleLayer, selectMarkerById, setDraftCoords, setPickMode]);

  const draftZone = useMemo<TerritorialZone | null>(() => {
    if (!draftCoords) return null;
    return findNearestZone(draftCoords.lon, draftCoords.lat, zones);
  }, [draftCoords, zones]);

  const resetDraftFields = () => {
    setDraftTitle('');
    setDraftDescription('');
  };

  useEffect(() => {
    if (!draftCoords) {
      resetDraftFields();
      return;
    }
    const nearest = findNearestZone(draftCoords.lon, draftCoords.lat, zones);
    if (nearest) {
      setDraftTitle(`Acumulación en ${nearest.name}`);
    }
  }, [draftCoords, zones]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLayersOpen(false);
        setLegendOpen(false);
        setSearchQuery('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const zoneActivity = useMemo(
    () =>
      computeZoneActivity({
        zoneId: selectedZone?.id ?? 'bocagrande',
        buyerRequests,
        opportunities,
        reports,
        lots,
      }),
    [selectedZone, buyerRequests, opportunities, reports, lots],
  );

  const { rows, alerts = [] } = useChain();
  const chambacu = markers.find((pin) => pin.entityKind === 'collection' && /chambac/i.test(pin.title + ' ' + pin.shortLabel));
  const totals = summary(
    rows,
    rows.filter((e) => ['lote', 'jornada'].includes(e.kind)),
  );
  const near = rows.filter(
    (e) =>
      e.data.lat &&
      findNearestZone(Number(e.data.lng), Number(e.data.lat), zones)?.id === selectedZone?.id,
  );
  const balance = summary(
    rows,
    near.filter((e) => ['lote', 'jornada'].includes(e.kind)),
  );
  const demand = near.filter((e) => e.kind === 'requisito' && e.data.until! >= today());
  const parsedSearchCoords = useMemo(() => parseCoordinatesInput(searchQuery), [searchQuery]);
  const parsedSearchZone = useMemo(
    () =>
      parsedSearchCoords
        ? findNearestZone(parsedSearchCoords.lon, parsedSearchCoords.lat, zones)
        : null,
    [parsedSearchCoords, zones],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { zones: [], markers: [] };
    return {
      zones: zones.filter(
        (z) => z.name.toLowerCase().includes(q) || z.categoryLabel.toLowerCase().includes(q),
      ),
      markers: markers.filter(
        (m) => m.title.toLowerCase().includes(q) || m.shortLabel.toLowerCase().includes(q),
      ),
    };
  }, [searchQuery, zones, markers]);

  const handleGoToParsedCoords = () => {
    if (!parsedSearchCoords) return;
    pickCoords(parsedSearchCoords);
    setDrawerOpen(true);
    setSearchQuery('');
    notify({
      tone: 'success',
      title: `Coordenada ubicada en ${parsedSearchZone?.name ?? 'Cartagena'}`,
      description: formatCoordsLabel(parsedSearchCoords),
    });
  };

  const canRegisterRecovery =
    currentRole === 'RECUPERADOR' || currentRole === 'GESTOR' || currentRole === 'ADMINISTRADOR';

  const selectedOpportunity =
    selectedMarker?.entityKind === 'opportunity'
      ? (opportunities.find((o) => o.id === selectedMarker.sourceId) ?? null)
      : null;

  const handleContinueReport = () => {
    if (!draftCoords) return;
    const reportDraft = {
      title: draftTitle,
      coords: draftCoords,
      material: draftMaterial,
      description: draftDescription,
    };
    setDraftCoords(null);
    setPickMode(false);
    navigate('/reportes', { state: { reportDraft } });
  };

  /** Localización automática por GPS para ubicar la calle exacta en Cartagena. */
  const handleAutoLocate = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      notify({
        tone: 'warning',
        title: 'Geolocalización no disponible',
        description: 'Activa "Marcar punto" y selecciona manualmente la calle en el mapa.',
      });
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lon = Math.round(pos.coords.longitude * 1e6) / 1e6;
        const lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
        const inCartagena = lon >= -75.62 && lon <= -75.48 && lat >= 10.35 && lat <= 10.46;

        if (!inCartagena) {
          // Si el dispositivo está fuera de Cartagena, centramos en el sector activo y habilitamos selección manual
          setPickMode(true);
          notify({
            tone: 'info',
            title: 'Ubicación detectada fuera de Cartagena',
            description: 'Toca directamente la calle en el mapa para marcar el punto exacto.',
          });
          return;
        }

        const nearest = findNearestZone(lon, lat, zones);
        pickCoords({ lon, lat });
        setDrawerOpen(true);
        notify({
          tone: 'success',
          title: `Ubicado en ${nearest?.name ?? 'Cartagena'}`,
          description: 'Confirma la calle o referencia y guarda el punto.',
        });
      },
      () => {
        setLocating(false);
        notify({
          tone: 'warning',
          title: 'Permiso de ubicación denegado',
          description: 'Puedes usar "Marcar punto" para señalar manualmente la calle.',
        });
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const drawerTitle = draftCoords
    ? 'Registrar punto exacto'
    : selectedMarker
      ? selectedMarker.title
      : (selectedZone?.name ?? 'Cartagena de Indias');

  const drawerEyebrow = draftCoords
    ? 'Ubicación seleccionada'
    : selectedMarker?.entityKind === 'collection'
      ? selectedMarker.subtitle
    : selectedMarker?.sectorId === 'chain'
      ? selectedMarker.subtitle
      : selectedMarker
        ? MAP_STATUS_META[selectedMarker.status].label
        : (selectedZone?.categoryLabel ?? 'Panel de zona en vivo');

  return (
    <div className="pointer-events-none relative h-[calc(100dvh-var(--size-topbar)-var(--size-bottomnav))] md:h-[calc(100dvh-var(--size-topbar))] w-full overflow-hidden">
      <motion.div
        variants={staggerContainer(STAGGER_HUD)}
        initial="hidden"
        animate="show"
        className={`absolute top-3 left-3 z-20 flex flex-col gap-2 transition-[right] duration-200 md:top-4 md:left-4 ${
          drawerOpen ? 'right-3 md:right-[412px]' : 'right-3 md:right-4'
        }`}
      >
        <div className="map-tools pointer-events-auto flex flex-wrap items-center gap-2">
          {chambacu && (
            <Button size="sm" variant="primary" icon={<MapPin className="h-4 w-4" />} onClick={() => selectMarker(chambacu)}>
              Acopio Chambacú
            </Button>
          )}
          <Button
            size="sm"
            variant={pickMode ? 'accent' : 'secondary'}
            icon={<Crosshair className="h-4 w-4" />}
            onClick={() => { setLayersOpen(false); setPickMode(!pickMode); }}
          >
            {pickMode ? 'Cancelar marcado' : 'Marcar punto'}
          </Button>
          {alerts.length > 0 && (
            <ButtonLink to="/mercado#alertas" size="sm">Alertas ({alerts.length})</ButtonLink>
          )}
          <Button
            size="sm"
            aria-expanded={mapOptionsOpen}
            icon={<ChevronDown className="h-4 w-4" />}
            onClick={() => setMapOptionsOpen((open) => !open)}
          >
            Opciones
          </Button>
        </div>
        <div className={`${mapOptionsOpen ? 'flex' : 'hidden'} flex-wrap items-center gap-2`}>
          <motion.div variants={hudItem} className="pointer-events-auto relative w-full sm:w-52">
            <div className="tp-hud flex h-11 items-center gap-2 rounded-xl px-3 md:h-10">
              <Search className="h-4 w-4 shrink-0 text-tp-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  if (parsedSearchCoords) {
                    handleGoToParsedCoords();
                    return;
                  }
                  if (searchResults.zones[0]) {
                    selectZone(searchResults.zones[0]);
                    setDrawerOpen(true);
                    setSearchQuery('');
                  } else if (searchResults.markers[0]) {
                    selectMarker(searchResults.markers[0]);
                    setDrawerOpen(true);
                    setSearchQuery('');
                  }
                }}
                placeholder="Buscar sector o coordenadas…"
                aria-label="Buscar sector, punto o coordenadas en Cartagena"
                className="w-full bg-transparent text-sm text-tp-ink placeholder:text-tp-muted focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="cursor-pointer rounded p-0.5 text-tp-muted hover:text-tp-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {searchQuery.trim().length > 0 && (
              <div className="tp-hud absolute top-full right-0 left-0 mt-1.5 max-h-60 overflow-y-auto rounded-xl bg-tp-white p-1.5">
                {parsedSearchCoords && (
                  <button
                    type="button"
                    onClick={handleGoToParsedCoords}
                    className="mb-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-tp-ocean/30 bg-tp-ice/60 px-3 py-2 text-left text-xs hover:bg-tp-ice"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium text-tp-petrol">
                        Ir a coordenada · {parsedSearchZone?.name ?? 'Cartagena'}
                      </span>
                      <span className="tp-num block text-[11px] text-tp-ocean">
                        {formatCoordsLabel(parsedSearchCoords)}
                      </span>
                    </span>
                    <LocateFixed className="h-3.5 w-3.5 shrink-0 text-tp-ocean" />
                  </button>
                )}
                {!parsedSearchCoords &&
                searchResults.zones.length === 0 &&
                searchResults.markers.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-tp-muted">
                    Sin resultados. Puedes pegar coordenadas (ej. 10.4065, -75.5539).
                  </p>
                ) : (
                  <>
                    {searchResults.zones.map((z) => (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => {
                          selectZone(z);
                          setDrawerOpen(true);
                          setSearchQuery('');
                        }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-tp-ice"
                      >
                        <span className="font-medium text-tp-ink">{z.name}</span>
                        <span className="text-[11px] text-tp-muted">{z.categoryLabel}</span>
                      </button>
                    ))}
                    {searchResults.markers.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          selectMarker(m);
                          setDrawerOpen(true);
                          setSearchQuery('');
                        }}
                        className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-tp-ice"
                      >
                        <span className="truncate font-medium text-tp-ink">{m.title}</span>
                        <span className="ml-2 shrink-0 text-[11px] text-tp-ocean">Punto</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </motion.div>

          <motion.div
            variants={hudItem}
            className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar"
          >
            <SegmentedControl
              ariaLabel="Filtros territoriales"
              layoutId={LAYOUT_IDS.filterCategory}
              value={activeCategory}
              onChange={(v) => setActiveCategory(v as ZoneCategory | 'all')}
              className="tp-hud"
              options={[
                { value: 'all', label: 'Todo' },
                { value: 'playa', label: 'Playas' },
                { value: 'canal', label: 'Canales' },
                { value: 'zona_turistica', label: 'Zonas turísticas' },
              ]}
            />
          </motion.div>

          <motion.div
            variants={hudItem}
            className="pointer-events-auto relative flex flex-wrap items-center gap-2"
          >
            <Button
              size="sm"
              variant="secondary"
              className="tp-hud"
              disabled={locating}
              icon={
                <LocateFixed
                  className={`h-4 w-4 text-tp-ocean ${locating ? 'animate-pulse' : ''}`}
                />
              }
              onClick={handleAutoLocate}
            >
              {locating ? 'Ubicando...' : 'Localizar'}
            </Button>

            <div className="relative">
              <Button
                size="sm"
                variant="secondary"
                className="tp-hud"
                aria-expanded={layersOpen}
                icon={<Layers className="h-4 w-4" />}
                onClick={() => setLayersOpen((v) => !v)}
              >
                Capas
              </Button>

              <AnimatePresence>
                {layersOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: DURATION.fast, ease: EASE_EDITORIAL }}
                    className="tp-hud absolute top-full right-0 max-h-[48vh] overflow-y-auto mt-1.5 w-60 rounded-xl bg-tp-white p-3 text-xs"
                  >
                    <p className="tp-eyebrow mb-2">Capas cartográficas</p>
                    <div className="space-y-1.5">
                      {[
                        { key: 'fuente' as const, label: 'Fuentes generadoras' },
                        { key: 'organizacion' as const, label: 'Organizaciones' },
                        { key: 'eca' as const, label: 'Estaciones ECA' },
                        { key: 'lote' as const, label: 'Lotes disponibles' },
                        { key: 'jornada' as const, label: 'Jornadas ambientales' },
                        { key: 'requisito' as const, label: 'Compradores activos' },
                        {
                          key: 'reports' as const,
                          label: `Puntos de residuos (${reports.length})`,
                        },
                        {
                          key: 'opportunities' as const,
                          label: `Oportunidades (${opportunities.length})`,
                        },
                        { key: 'buyers' as const, label: `Compradores (${buyerRequests.length})` },
                        { key: 'links' as const, label: 'Rutas' },
                      ].map((layer) => (
                        <label
                          key={layer.key}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 hover:bg-tp-bg"
                        >
                          <span className="font-medium text-tp-ink">{layer.label}</span>
                          <input
                            type="checkbox"
                            checked={layers[layer.key]}
                            onChange={() => toggleLayer(layer.key)}
                            className="h-4 w-4 accent-tp-ocean"
                          />
                        </label>
                      ))}
                    </div>

                    <div className="mt-3 hidden border-t border-tp-line pt-3 md:block">
                      <p className="tp-eyebrow mb-1.5">Vista del mapa</p>
                      <div className="grid grid-cols-2 gap-1 rounded-lg border border-tp-line bg-tp-bg p-0.5">
                        <button
                          type="button"
                          disabled={!webglAvailable}
                          onClick={() => setEngine('maplibre')}
                          className={`cursor-pointer rounded-md py-1.5 text-xs font-medium disabled:opacity-40 ${
                            engine === 'maplibre'
                              ? 'bg-tp-petrol text-tp-bg'
                              : 'text-tp-muted hover:text-tp-ink'
                          }`}
                        >
                          Con relieve
                        </button>
                        <button
                          type="button"
                          onClick={() => setEngine('canvas')}
                          className={`cursor-pointer rounded-md py-1.5 text-xs font-medium ${
                            engine === 'canvas'
                              ? 'bg-tp-petrol text-tp-bg'
                              : 'text-tp-muted hover:text-tp-ink'
                          }`}
                        >
                          Ligera
                        </button>
                      </div>
                    </div>

                    {isDemoMode && (reports.length > 0 || lots.length > 0) && (
                      <div className="mt-3 border-t border-tp-line pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            resetDemoData();
                            selectMarker(null);
                            setDraftCoords(null);
                            setLayersOpen(false);
                            notify({
                              tone: 'info',
                              title: 'Datos demostrativos reiniciados',
                              description: 'Se restauraron los puntos iniciales de Cartagena.',
                            });
                          }}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-tp-line py-1.5 font-medium text-tp-muted hover:bg-tp-bg hover:text-tp-ink"
                        >
                          <RefreshCcw className="h-3.5 w-3.5" />
                          Reiniciar demostración
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {!drawerOpen && (
              <Button
                size="sm"
                variant="secondary"
                className="tp-hud"
                icon={<PanelRightOpen className="h-4 w-4" />}
                onClick={() => setDrawerOpen(true)}
              >
                <span className="hidden sm:inline">Panel</span>
              </Button>
            )}
          </motion.div>
        </div>

        <AnimatePresence>
          {pickMode && (
            <motion.div
              key="pick-mode-banner"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: DURATION.fast, ease: EASE_EDITORIAL }}
              className="pointer-events-auto inline-flex w-fit items-center gap-2 rounded-xl border border-tp-coral bg-tp-white/95 px-3 py-2 text-xs font-medium text-tp-petrol shadow-hud"
            >
              <Crosshair className="h-4 w-4 text-tp-coral" />
              <span>Toca el lugar exacto donde está el residuo</span>
              <button
                type="button"
                onClick={() => setPickMode(false)}
                aria-label="Salir de modo marcado"
                className="ml-1 cursor-pointer rounded p-0.5 text-tp-muted hover:bg-tp-ice hover:text-tp-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <div
        aria-label="Controles de cámara"
        className={`pointer-events-auto absolute bottom-20 z-20 flex flex-col gap-1 transition-[right] duration-200 md:bottom-4 ${
          drawerOpen ? 'right-3 md:right-[412px]' : 'right-3 md:right-4'
        }`}
      >
        <div className="tp-hud flex flex-col divide-y divide-tp-line overflow-hidden rounded-xl">
          <CameraBtn onClick={zoomIn} label="Acercar">
            <Plus className="h-4 w-4" />
          </CameraBtn>
          <CameraBtn onClick={zoomOut} label="Alejar">
            <Minus className="h-4 w-4" />
          </CameraBtn>
          {!isMobile && mapOptionsOpen && (
            <>
              <CameraBtn onClick={rotateLeft} label="Girar a la izquierda">
                <RotateCcw className="h-4 w-4" />
              </CameraBtn>
              <CameraBtn onClick={rotateRight} label="Girar a la derecha">
                <RotateCw className="h-4 w-4" />
              </CameraBtn>
              <CameraBtn
                onClick={toggle3D}
                label={is3D ? 'Cambiar a vista 2D' : 'Cambiar a vista 3D'}
                active
              >
                <span className="tp-num text-xs font-bold">{is3D ? '3D' : '2D'}</span>
              </CameraBtn>
            </>
          )}
          <CameraBtn
            onClick={handleAutoLocate}
            disabled={locating}
            label="Localizar mi ubicación automática"
          >
            <LocateFixed className={`h-4 w-4 ${locating ? 'animate-pulse text-tp-ocean' : ''}`} />
          </CameraBtn>
          <CameraBtn onClick={flyToOverview} label="Regresar a vista general">
            <Compass className="h-4 w-4" />
          </CameraBtn>
        </div>
      </div>

      <div
        className={`pointer-events-auto absolute bottom-3 left-3 z-20 flex flex-col items-start gap-1.5 transition-[right] duration-200 md:bottom-4 md:left-4 ${
          drawerOpen ? 'right-16 md:right-[464px]' : 'right-16 md:right-16'
        }`}
      >
        <div className={`tp-hud hidden max-w-full items-center gap-1 overflow-x-auto rounded-xl p-1 no-scrollbar ${mapOptionsOpen ? 'sm:flex' : ''}`}>
          <button
            type="button"
            onClick={flyToOverview}
            className="min-h-8 shrink-0 cursor-pointer rounded-lg px-2.5 text-xs font-medium text-tp-ink hover:bg-tp-ice"
          >
            Vista general
          </button>
          {geoLoading ? (
            <Skeleton className="h-7 w-36" />
          ) : (
            zones.map((zone) => {
              const active = selectedZone?.id === zone.id;
              const catMeta = ZONE_CATEGORY_META[zone.zoneCategory];
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    selectZone(zone);
                    setDrawerOpen(true);
                  }}
                  className={`inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    active ? 'bg-tp-petrol text-tp-bg' : 'text-tp-ink hover:bg-tp-ice'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? '#B9CEC3' : catMeta.color }}
                  />
                  {zone.name}
                </button>
              );
            })
          )}
        </div>

        <AnimatePresence>
          {legendOpen && (
            <motion.div
              key="map-legend-popover"
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: DURATION.fast, ease: EASE_EDITORIAL }}
              className="tp-hud rounded-xl bg-tp-white/95 p-3 text-xs"
            >
              <p className="tp-eyebrow mb-2">Leyenda cartográfica</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                {LEGEND_ITEMS.map((item) => (
                  <span key={item.key} className="inline-flex items-center gap-2 text-tp-ink">
                    {item.kind === 'dot' && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white"
                        style={{ backgroundColor: item.color }}
                      />
                    )}
                    {item.kind === 'pulse' && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border-2"
                        style={{ borderColor: item.color }}
                      />
                    )}
                    {item.kind === 'route-dashed' && (
                      <span
                        className="w-4 shrink-0 border-t-2 border-dashed"
                        style={{ borderColor: item.color }}
                      />
                    )}
                    {item.kind === 'route-solid' && (
                      <span
                        className="w-4 shrink-0 border-t-2"
                        style={{ borderColor: item.color }}
                      />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="tp-hud flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl px-3 py-1.5 text-[11px] text-tp-muted">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            aria-expanded={legendOpen}
            className="inline-flex cursor-pointer items-center gap-1 font-medium text-tp-ink hover:text-tp-ocean"
          >
            Leyenda
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${legendOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <span aria-hidden="true" className="text-tp-line">
            |
          </span>
          <span>
            ©{' '}
            <a
              href={attribution.url}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-tp-ink underline"
            >
              OpenStreetMap contributors
            </a>{' '}
            {' '}({attribution.license})
          </span>
          <span aria-hidden="true" className="hidden text-tp-line lg:inline">
            |
          </span>
          <span className={`tp-num hidden ${mapOptionsOpen ? 'lg:inline' : ''}`}>
            Visibles · <strong className="text-tp-ink">{formatKg(totals.managed)}</strong>{' '}
            gestionados · <strong className="text-tp-success">{formatKg(totals.accepted)}</strong>{' '}
            aceptados
          </span>
        </div>
      </div>

      {route && !drawerOpen && !pickMode && (
        <section aria-label="Ruta de recolección" className="pointer-events-auto absolute bottom-16 left-3 z-30 max-w-sm rounded-2xl border border-tp-line bg-tp-white p-3 shadow-hud max-md:right-16 md:left-5 md:p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-tp-muted">Recolección · Trayecto ilustrativo</p>
              <h2 className="font-bold text-tp-petrol md:mt-1">
                {zones.find((zone) => zone.id === route.pickup.sectorId)?.name ?? 'Cartagena'} → Chambacú
              </h2>
            </div>
            <button aria-label="Cerrar ruta" onClick={() => selectMarker(null)} className="p-1"><X size={18} /></button>
          </div>
          {pickupInspection && pickupReport?.photoDataUrl ? (
            <>
              <button type="button" className="mt-1 flex w-full items-center gap-3 text-left" onClick={() => photoDialog.current?.showModal()}>
                <img className="size-11 rounded-lg object-cover" src={pickupReport.photoDataUrl} alt="" />
                <span>
                  <span className="line-clamp-1 text-sm">{pickupInspection.suggestedMaterial}</span>
                  <span className="text-xs font-bold text-tp-ocean underline">Ver análisis de la foto</span>
                </span>
              </button>
              <dialog aria-label="Análisis de la foto" ref={photoDialog} className="m-auto max-h-[90dvh] w-[min(92vw,560px)] overflow-auto rounded-2xl bg-tp-white p-3 backdrop:bg-black/60">
                <div className="sticky top-0 z-10 mb-2 flex items-center justify-between bg-tp-white">
                  <strong>{pickupReport.title}</strong>
                  <button type="button" className="p-3" aria-label="Cerrar análisis" onClick={() => photoDialog.current?.close()}><X size={20} /></button>
                </div>
                <AnalysisPhoto url={pickupReport.photoDataUrl} inspection={pickupInspection} />
              </dialog>
            </>
          ) : <p className="mt-1 line-clamp-2 text-sm">{pickupReport?.aiMaterial ?? route.pickup.title}</p>}
          {route.pickup.status === 'urgente_riesgo' && <p className="text-xs font-bold text-tp-danger">Requiere revisión especializada.</p>}
          <a href={route.directions} className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-tp-ocean" target="_blank" rel="noreferrer">
            <Navigation size={16} /> Ver ruta de referencia en Google Maps
          </a>
        </section>
      )}
      <FloatingDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          if (draftCoords) setDraftCoords(null);
        }}
        title={drawerTitle}
        eyebrow={drawerEyebrow}
        footer={
          isDemoMode && reports.length > 0 ? (
            <div className="flex items-center justify-between text-xs text-tp-muted">
              <span className="tp-num">{markers.length} punto(s) visibles</span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  selectMarker(null);
                  setDraftCoords(null);
                  notify({
                    tone: 'info',
                    title: 'Datos demostrativos reiniciados',
                    description: 'Se restauraron los puntos y lotes iniciales de Cartagena.',
                  });
                }}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-tp-muted hover:text-tp-danger"
              >
                <RefreshCcw className="h-3.5 w-3.5" />
                Reiniciar demo
              </button>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-5">
          {draftCoords && (
            <div className="tp-surface-estimated space-y-3 p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-tp-muted">
                <span>
                  Sector: <strong className="text-tp-ink">{draftZone?.name ?? 'Cartagena'}</strong>
                  {draftZone ? ` · ${draftZone.categoryLabel}` : ''}
                </span>
                <button
                  type="button"
                  onClick={handleAutoLocate}
                  disabled={locating}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-tp-ocean hover:underline"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  Ubicar calle
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-tp-line bg-tp-white/90 px-2.5 py-1.5 text-[11px]">
                <span className="font-medium text-tp-muted">Coordenada reconocida</span>
                <span className="tp-num font-medium text-tp-petrol">
                  {formatCoordsLabel(draftCoords)}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">
                    Lugar o referencia exacta
                  </label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Ej. Espolón Carrera 1 · Playa Bocagrande"
                    className="w-full rounded-xl border border-tp-line bg-tp-white px-3 py-2 text-sm text-tp-ink placeholder:text-tp-inactive"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium text-tp-muted">
                    Residuo observado
                  </label>
                  <input
                    type="text"
                    value={draftMaterial}
                    onChange={(e) => setDraftMaterial(e.target.value)}
                    className="w-full rounded-xl border border-tp-line bg-tp-white px-3 py-2 text-sm text-tp-ink"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Nota breve</label>
                  <textarea
                    rows={2}
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    placeholder="Describe el tipo de acumulación o acceso..."
                    className="w-full rounded-xl border border-tp-line bg-tp-white px-3 py-2 text-sm text-tp-ink placeholder:text-tp-inactive"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={handleContinueReport}
                  >
                    Continuar con la foto
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDraftCoords(null)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            </div>
          )}

          {!draftCoords && selectedMarker?.entityKind === 'collection' && (
            <div className="space-y-3">
              <p className="text-sm text-tp-muted">{selectedMarker.description}</p>
              <div className="flex flex-wrap gap-2">
                <ButtonLink
                  to="/mercado"
                  state={{ center: selectedMarker.sourceId }}
                  variant="primary"
                  size="sm"
                >
                  Ver plásticos y precios
                </ButtonLink>
                <a href={directionsTo(selectedMarker.coords)} target="_blank" rel="noreferrer" className={buttonClasses('secondary', 'sm')}>
                  <Navigation className="h-4 w-4" />
                  {selectedMarker.status === 'pendiente_validacion' ? 'Ver referencia en Google Maps' : 'Cómo llegar con Google Maps'}
                </a>
              </div>
            </div>
          )}

          {!draftCoords && selectedMarker && selectedMarker.entityKind !== 'collection' && (
            <div className="space-y-3 border-b border-tp-line pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {selectedMarker.sectorId === 'chain' ? (
                  <b>{selectedMarker.subtitle}</b>
                ) : selectedMarker.entityKind === 'buyer' ? (
                  <Badge tone="info">
                    <Factory className="h-3.5 w-3.5" />
                    Demanda Industrial
                  </Badge>
                ) : selectedMarker.entityKind === 'opportunity' ? (
                  <Badge tone="action">
                    <Sparkles className="h-3.5 w-3.5" />
                    Oportunidad Comercial
                  </Badge>
                ) : (
                  <Badge tone={selectedMarker.status === 'urgente_riesgo' ? 'risk' : 'warning'}>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Punto de Residuos
                  </Badge>
                )}

                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Orbit className="h-3.5 w-3.5" />}
                    onClick={() => orbitCoords(selectedMarker.coords)}
                  >
                    {isMobile ? 'Centrar en el punto' : 'Sobrevolar 3D'}
                  </Button>
                  {(isDemoMode || currentUser.role === 'ADMINISTRADOR') &&
                    selectedMarker.entityKind === 'report' && (
                      <button
                        type="button"
                        aria-label="Eliminar punto marcado"
                        title="Eliminar punto"
                        onClick={async () => {
                          if (!(await removeReportPoint(selectedMarker.sourceId))) {
                            notify({
                              tone: 'error',
                              title:
                                'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.',
                            });
                            return;
                          }
                          selectMarker(null);
                          notify({ tone: 'info', title: 'Punto eliminado del mapa' });
                        }}
                        className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-tp-muted hover:bg-tp-danger/10 hover:text-tp-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-tp-muted">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-tp-ocean" />
                  {zones.find((z) => z.id === selectedMarker.sectorId)?.name ?? 'Cartagena'} ·{' '}
                  {ZONE_CATEGORY_META[selectedMarker.zoneCategory].label}
                </span>
                <span className="tp-num rounded-md border border-tp-line bg-tp-bg px-2 py-0.5 text-[11px] font-medium text-tp-petrol">
                  {formatCoordsLabel(selectedMarker.coords)}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-tp-ink">{selectedMarker.description}</p>

              {selectedMarker.entityKind === 'opportunity' &&
                selectedMarker.weightKg &&
                selectedMarker.pricePerKgCop && (
                  <div className="tp-surface-estimated p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <TruthBadge kind="estimated" label="Ingreso bruto estimado" />
                      <span className="tp-num text-lg font-bold text-tp-ink">
                        {formatCop(
                          calculateEstimatedGrossCop(
                            selectedMarker.weightKg,
                            selectedMarker.pricePerKgCop,
                          ),
                        )}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-tp-muted">
                      {GROSS_INCOME_DISCLAIMER}
                    </p>
                  </div>
                )}

              {selectedMarker.aiSummary && (
                <div className="tp-surface-estimated p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-tp-ink">
                      <Eye className="h-3.5 w-3.5 text-tp-ocean" />
                      Inspección visual
                    </span>
                    <TruthBadge kind="ai" />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-tp-muted">
                    {selectedMarker.aiSummary}
                  </p>
                </div>
              )}

              {selectedOpportunity && (
                <div>
                  {canRegisterRecovery ? (
                    <Link
                      className="font-bold text-tp-ocean"
                      to="/jornadas"
                      state={{
                        jornada: {
                          report: selectedOpportunity.reportId,
                          name: selectedOpportunity.title,
                          zone: selectedOpportunity.sectorId,
                          lat: String(selectedOpportunity.coords.lat),
                          lng: String(selectedOpportunity.coords.lon),
                        },
                      }}
                    >
                      Planificar jornada y registrar pesaje
                    </Link>
                  ) : (
                    <p className="rounded-xl border border-tp-line bg-tp-bg px-3 py-2 text-xs text-tp-muted">
                      Rol activo: <strong className="text-tp-ink">{currentUser.role}</strong>.
                      Cambia a Recuperador o Gestor para registrar recuperaciones.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {!draftCoords && !selectedMarker && markers.length === 0 && (
            <EmptyState
              icon={<Crosshair className="h-5 w-5" />}
              title="Marca un punto exacto en Cartagena"
              description="Activa 'Marcar punto exacto' y haz clic sobre cualquier playa, canal o calle para ubicar residuos y acercar la cámara."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Crosshair className="h-4 w-4" />}
                  onClick={() => setPickMode(true)}
                >
                  Marcar punto exacto ahora
                </Button>
              }
            />
          )}

          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="tp-eyebrow">Panel de Zona en Vivo</p>
                <h3 className="mt-0.5 text-base font-bold text-tp-ink">
                  {selectedZone?.name ?? 'Bocagrande'}
                </h3>
              </div>
              {selectedZone && (
                <Badge tone="action">
                  <Waves className="h-3.5 w-3.5" />
                  {selectedZone.categoryLabel}
                </Badge>
              )}
            </div>

            {selectedZone && (
              <p className="text-xs leading-relaxed text-tp-muted">{selectedZone.description}</p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-tp-line bg-tp-bg p-3">
                <p className="text-[11px] font-medium text-tp-muted">Mínimos de compra</p>
                <p className="tp-num mt-1 text-lg font-bold text-tp-ocean">
                  {formatKg(demand.reduce((n, e) => n + Number(e.data.min), 0))}
                </p>
                <p className="tp-num text-[11px] text-tp-muted">{demand.length} solicitud(es)</p>
              </div>
              <div className="rounded-xl border border-tp-line bg-tp-bg p-3">
                <p className="text-[11px] font-medium text-tp-muted">Puntos de residuos</p>
                <p className="tp-num mt-1 text-lg font-bold text-tp-ink">
                  {zoneActivity.reportsCount}
                </p>
                <p className="tp-num text-[11px] text-tp-muted">
                  {zoneActivity.openOpportunitiesCount} oportunidad(es)
                </p>
              </div>
              <div className="tp-surface-estimated p-3">
                <p className="text-[11px] font-medium text-tp-muted">Gestionado</p>
                <p className="tp-num mt-1 text-lg font-bold text-tp-ink">
                  {formatKg(balance.managed)}
                </p>
                <p className="tp-num text-[11px] text-tp-muted">
                  {near.filter((e) => e.kind === 'lote').length} lote(s)
                </p>
              </div>
              <div className="tp-surface-verified p-3">
                <p className="text-[11px] font-medium text-tp-petrol">Aceptado</p>
                <p className="tp-num mt-1 text-lg font-bold text-tp-success">
                  {formatKg(balance.accepted)}
                </p>
                <p className="text-[11px] text-tp-muted">Sin doble conteo</p>
              </div>
            </div>
          </div>

          {markers.length > 0 && (
            <div className="space-y-2 border-t border-tp-line pt-4">
              <div className="flex items-center justify-between">
                <p className="tp-eyebrow">Puntos marcados ({markers.length})</p>
                <span className="text-[11px] text-tp-ocean">Clic para acercar</span>
              </div>
              <div className="space-y-1.5">
                {markers.map((item) => {
                  const active = item.id === selectedMarker?.id;
                  const meta = MAP_STATUS_META[item.status];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectMarker(item)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-tp-ocean bg-tp-ice'
                          : 'border-tp-line bg-tp-white hover:bg-tp-bg'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-tp-ink">{item.title}</p>
                        <p className="truncate text-[11px] text-tp-muted">{item.subtitle}</p>
                      </div>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                        title={meta.label}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-tp-line pt-4 sm:hidden">
            <p className="tp-eyebrow">Sectores de Cartagena</p>
            {geoLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {zones.map((zone) => {
                  const active = selectedZone?.id === zone.id;
                  const catMeta = ZONE_CATEGORY_META[zone.zoneCategory];
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => selectZone(zone)}
                      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-tp-petrol bg-tp-petrol text-tp-bg'
                          : 'border-tp-line bg-tp-white text-tp-ink hover:bg-tp-ice'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: active ? '#B9CEC3' : catMeta.color }}
                      />
                      {zone.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </FloatingDrawer>
    </div>
  );
}

function CameraBtn({
  onClick,
  label,
  active = false,
  disabled = false,
  children,
}: {
  onClick: () => void;
  label: string;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-11 w-11 cursor-pointer place-items-center transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 md:h-9 md:w-9 ${
        active ? 'bg-tp-petrol text-tp-bg hover:bg-[#1c4440]' : 'text-tp-ink hover:bg-tp-ice'
      }`}
    >
      {children}
    </button>
  );
}
