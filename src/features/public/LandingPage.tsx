import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isPresentation } from '@/presentation';
import {
  AnimatePresence,
  motion,
  useScroll,
  useMotionValue,
} from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  Camera,
  ChevronDown,
  Factory,
  MapPin,
  QrCode,
  Recycle,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { BrandLogo } from '@/components/BrandLogo';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';

import { SpotlightCard } from '@/components/SpotlightCard';
import { TextReveal } from '@/components/TextReveal';
import { AuthModal } from '@/features/auth/AuthModal';
import { useMapCamera } from '@/features/map/MapCameraContext';
import { LANDING_CAMERA } from '@/features/map/mapConstants';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatCop, formatKg } from '@/lib/formatters';
import { useReducedMotion, EASE_EDITORIAL, LAYOUT_IDS, SPRING_TACTILE, editorialFold } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';

import { StagePreviewMock } from './StagePreviewMock';
import { FlightCamera, sampleFlight, smoothStep, type FlightFrame, type FlightStop } from './flight';
import type { makeCityRenderer } from './cityRenderer';
import './landing.css';

interface JourneyStage {
  id: string;
  step: string;
  label: string;
  title: string;
  summary: string;
  evidence: string;
  outcome: string;
  icon: typeof Recycle;
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    id: 'recuperacion',
    step: '01',
    label: 'Recuperación',
    title: 'Fuentes comerciales y jornadas ambientales',
    summary:
      'Los generadores declaran sus acuerdos y disponibilidad. Las jornadas de limpieza documentan el material recuperado y los rechazos.',
    evidence: 'Ubicación georreferenciada + fotografía de campo + peso declarado.',
    outcome: 'Menor incertidumbre comercial y cálculo transparente de ingreso bruto estimado.',
    icon: Recycle,
  },
  {
    id: 'clasificacion',
    step: '02',
    label: 'Clasificación',
    title: 'Asistencia visual rápida con control humano obligatorio',
    summary:
      'La cámara asistida sugiere tipo de envase, color visible y estado aparente para autocompletar el registro. El formulario manual siempre permanece disponible.',
    evidence: 'Campos etiquetados como sugerencia de IA diferenciados de datos confirmados.',
    outcome: 'Menor riesgo de rechazo al llegar al centro de recepción.',
    icon: Camera,
  },
  {
    id: 'trazabilidad',
    step: '03',
    label: 'Trazabilidad',
    title: 'Peso neto, historial y código QR por lote',
    summary:
      'El lote conserva su origen, la clasificación confirmada y cada pesaje documentado. El QR abre el historial para las personas autorizadas.',
    evidence: 'Línea de tiempo con acceso restringido sin exponer datos personales ni privados.',
    outcome: 'Transparencia auditable desde el origen hasta el transformador.',
    icon: QrCode,
  },
  {
    id: 'industria',
    step: '04',
    label: 'Industria',
    title: 'Compatibilidad de lotes y abastecimiento recurrente',
    summary:
      'Las empresas transformadoras publican pedidos semanales o mensuales. La aplicación comprueba los requisitos antes de reservar o trasladar un lote.',
    evidence:
      'La evaluación indica si hay compatibilidad, condiciones por acordar, incompatibilidad o información insuficiente.',
    outcome: 'El comprador puede solicitar ajustes o rechazar una propuesta con un motivo.',
    icon: Factory,
  },
  {
    id: 'impacto',
    step: '05',
    label: 'Impacto',
    title: 'Entrega documentada, constancia PDF e indicadores honestos',
    summary:
      'Al confirmar la recepción física se emite la constancia digital de entrega y trazabilidad, actualizando el mapa sin contar dos veces la misma entrega entre estados.',
    evidence: 'Separación estricta entre valores estimados, declarados y verificados.',
    outcome: 'El saldo distingue cobros confirmados, facturas pendientes y costos.',
    icon: BarChart3,
  },
];

const HERO_SPOTS = [
  { id: 'overview', label: 'Panorámica' },
  { id: 'bocagrande', label: 'Bocagrande' },
  { id: 'el-laguito', label: 'El Laguito' },
  { id: 'centro-historico', label: 'Centro Histórico' },
  { id: 'getsemani', label: 'Getsemaní' },
] as const;

interface FlightChapter {
  id: string;
  step: string;
  sector: string;
  align: 'left' | 'right';
  title: string;
  description: string;
  metricLabel: string;
  metricValue: string;
  pose: {
    center: [number, number];
    zoom: number;
    pitch: number;
    bearing: number;
  };
}

const FLIGHT_CHAPTERS: FlightChapter[] = [
  {
    id: 'vuelo-bocagrande',
    step: '01',
    sector: 'Playas · Bocagrande',
    align: 'left',
    title: 'El destino de cada material se documenta por etapas.',
    description:
      'El recuperador puede consultar requisitos, zonas de recepción y cotizaciones vigentes antes de preparar una oferta.',
    metricLabel: 'Cobertura costera',
    metricValue: 'Bocagrande · El Laguito · Castillogrande',
    pose: {
      center: [-75.5542, 10.4055],
      zoom: 15.36,
      pitch: 58,
      bearing: -32,
    },
  },
  {
    id: 'vuelo-canales',
    step: '02',
    sector: 'Canales · Cuerpos internos',
    align: 'right',
    title: 'Intercepción temprana con cámara asistida.',
    description:
      'Los reportes ciudadanos ubican acumulaciones en canales y lagunas antes de que lleguen al mar. La cámara sugiere categoría y color con opción de clasificar manualmente.',
    metricLabel: 'Asistencia visual',
    metricValue: 'Sugerencia IA · Validación humana obligatoria',
    pose: {
      center: [-75.5445, 10.415],
      zoom: 15.13,
      pitch: 52,
      bearing: 9,
    },
  },
  {
    id: 'vuelo-centro',
    step: '03',
    sector: 'Zonas turísticas · Centro y Getsemaní',
    align: 'left',
    title: 'Lotes con historial y código QR.',
    description:
      'El motor de compatibilidad explica los requisitos de compra. El informe PDF registra solo las etapas documentadas.',
    metricLabel: 'Trazabilidad',
    metricValue: 'Código único · Línea de tiempo sin datos privados',
    pose: {
      center: [-75.5488, 10.4222],
      zoom: 15.58,
      pitch: 58,
      bearing: -12,
    },
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { authProfile } = useDemoRepository();
  const { applyStage, attribution, zones, selectZone, flyToPose, ready: mapReady, engine, handleWebGLFailed } = useMapCamera();
  const cityCanvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof makeCityRenderer> | null>(null);
  const [cityReady, setCityReady] = useState(false);
  const direct = engine === 'maplibre';
  const ready = direct ? cityReady : mapReady;
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();

  const [activeStageId, setActiveStageId] = useState<string>(JOURNEY_STAGES[0]!.id);
  const [activeSpotId, setActiveSpotId] = useState<string>('overview');
  const [activeFlightId, setActiveFlightId] = useState<string>('hero');
  const [onLightSheet, setOnLightSheet] = useState(false);
  const [barHidden, setBarHidden] = useState(false);

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const chapterRefs = useRef<Record<string, HTMLElement | null>>({});

  const { scrollYProgress } = useScroll();
  const entered = useRef(false);
  const heroOpacity = useMotionValue(1);
  const shadeOpacity = useMotionValue(1);
  const selectedCamera = useRef<FlightChapter['pose'] | null>(null);
  const refreshFlight = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = cityCanvas.current;
    if (direct && canvas) {
      const abort = new AbortController();
      const fail = () => {
        if (!abort.signal.aborted) handleWebGLFailed();
      };
      canvas.addEventListener('webglcontextlost', fail);
      Promise.all([
        import('./cityRenderer'),
        fetch('/data/cartagena-local.json', { signal: abort.signal }).then(res => res.json()),
      ]).then(([{ makeCityRenderer }, data]) => {
        if (abort.signal.aborted) return;
        renderer.current = makeCityRenderer(canvas, data);
        setCityReady(true);
      }).catch(fail);
      return () => {
        abort.abort();
        canvas.removeEventListener('webglcontextlost', fail);
        renderer.current?.dispose();
        renderer.current = null;
        setCityReady(false);
      };
    }
    applyStage({
      mode: 'landing',
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
      interaction: 'none',
      drift: false,
    }, { immediate: true });
  }, [applyStage, direct, handleWebGLFailed, isMobile]);

  useEffect(() => {
    const hero = heroSectionRef.current;
    const sheet = sheetRef.current;
    if (!hero || !sheet) return;
    const chapters = FLIGHT_CHAPTERS.map(chapter => ({
      ...chapter, element: chapterRefs.current[chapter.id]!,
    }));
    let stops: FlightStop[] = [];
    let overview: FlightFrame;
    let height = 0;
    let heroHeight = 0;
    let sheetY = 0;
    let animation = 0;
    let lastTime = 0;
    let changedAt = 0;
    let intro = false;
    let changingSpot = false;
    let camera: FlightCamera | undefined;
    let target: FlightFrame;
    let lastId = '';
    let light: boolean | undefined;
    let directionY = 0;
    let hidden = false;
    setBarHidden(false);
    let scrollDirty = true;

    function measure() {
      renderer.current?.resize();
      const width = document.documentElement.clientWidth;
      height = window.innerHeight;
      heroHeight = hero!.offsetHeight;
      const y = window.scrollY;
      sheetY = sheet!.getBoundingClientRect().top + y;
      const wide = width >= 1024;
      const side = Math.min(580, width * .39);
      const padding = wide
        ? { top: 65, right: 24, bottom: 88, left: Math.round(width * .39) }
        : { top: 54, right: 12, bottom: Math.min(220, height * .26), left: 12 };
      const panorama = {
        ...LANDING_CAMERA,
        zoom: LANDING_CAMERA.zoom + (wide ? Math.max(-.28, Math.min(.22, Math.log2(width / 1450))) : -.55),
      };
      overview = { ...panorama, padding };
      stops = [{
        id: 'hero', y: Math.max(0, heroHeight - height),
        frame: { ...(selectedCamera.current ?? panorama), padding },
      }, ...chapters.map(({ id, element, pose, align }) => ({
        id,
        y: element.getBoundingClientRect().top + y + (element.offsetHeight - height) / 2,
        frame: {
          ...pose,
          padding: isMobile
            ? { top: 72, right: 12, bottom: Math.min(height * .36, 270), left: 12 }
            : { top: 72, right: align === 'right' ? side : 24, bottom: 72, left: align === 'left' ? side : 24 },
        },
      }))];
      requestUpdate();
    }

    function draw(now: number) {
      animation = 0;
      if (scrollDirty) {
        scrollDirty = false;
        const y = Math.max(0, window.scrollY);
        if (y > 0) changingSpot = false;
        const progress = Math.max(0, y - stops[0]!.y) / height;
        if (hero!.inert !== (progress >= .42)) hero!.inert = progress >= .42;
        heroOpacity.set(1 - smoothStep((progress - .02) / .40));
        shadeOpacity.set(1 - smoothStep(progress / .68));
        const stop = sampleFlight(stops, y, reduced);
        const id = y + height / 2 >= sheetY ? 'sheet' : stop.id;
        if (id !== lastId) {
          lastId = id;
          setActiveFlightId(id);
        }
        if (light !== (y >= sheetY - 76)) {
          light = y >= sheetY - 76;
          setOnLightSheet(light);
        }
        if (!light || Math.abs(y - directionY) > 28) {
          const hide = light && y > directionY && y > sheetY + 40;
          if (hide !== hidden) {
            hidden = hide;
            setBarHidden(hide);
          }
          directionY = y;
        }
        if (y >= stops[1]!.y && selectedCamera.current) {
          selectedCamera.current = null;
          setActiveSpotId('overview');
          stops[0]!.frame = overview;
        }
        if (!ready || y >= sheetY) {
          lastTime = 0;
          return;
        }
        if (target === stop.frame && !lastTime) return;
        if (!entered.current && !reduced && y === 0 && !selectedCamera.current) {
          intro = true;
          camera = new FlightCamera({
            ...stop.frame, zoom: stop.frame.zoom - .16,
            bearing: stop.frame.bearing + 6, pitch: stop.frame.pitch - 3,
          });
        } else if (y > 0 || selectedCamera.current) {
          intro = false;
        }
        entered.current = true;
        target = stop.frame;
        changedAt = now;
      }
      // Una sola actualización por fotograma. No se inicia otro vuelo al cambiar de capítulo.
      const response = intro ? 100 : changingSpot ? 58 : 23;
      const settle = !camera || reduced || now - changedAt > response * 9;
      const frame = settle ? target : camera!.advance(target, lastTime ? now - lastTime : 16, response);
      if (renderer.current) renderer.current.draw(frame);
      else flyToPose(frame, { duration: 0 });
      if (settle) {
        camera = new FlightCamera(target);
        changingSpot = false;
        lastTime = 0;
        intro = false;
      } else {
        lastTime = now;
        animation = requestAnimationFrame(draw);
      }
    }

    function requestUpdate() {
      scrollDirty = true;
      if (!animation) animation = requestAnimationFrame(draw);
    }

    refreshFlight.current = () => {
      changingSpot = true;
      intro = false;
      measure();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    for (const chapter of chapters) observer.observe(chapter.element);
    if (hero.nextElementSibling) observer.observe(hero.nextElementSibling);
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', requestUpdate);
    };
  }, [ready, reduced, isMobile, flyToPose, heroOpacity, shadeOpacity]);

  const handleSelectHeroSpot = (spotId: string) => {
    const zone = zones.find((item) => item.id === spotId);
    if (!zone && spotId !== 'overview') return;
    setActiveSpotId(spotId);
    selectedCamera.current = zone?.camera ?? null;
    if (zone) selectZone(zone, { focus: false });
    refreshFlight.current();
  };

  const scrollToChapter = (id: string) => {
    const target =
      id === 'hero'
        ? heroSectionRef.current
        : id === 'sheet'
          ? sheetRef.current
          : chapterRefs.current[id];
    target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const activeStage = JOURNEY_STAGES.find((s) => s.id === activeStageId) ?? JOURNEY_STAGES[0]!;

  const preview = { recoveredKg: 200, lots: 2, demandKg: 80, pricePerKg: 1000, missions: 1, reports: 1 };

  return (
    <>
      <motion.div
        style={{ scaleX: scrollYProgress }}
        className="fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-tp-ocean"
        aria-hidden="true"
      />

      <header data-retracted={barHidden} className="public-bar pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6 lg:px-8">
        <div
          className={`pointer-events-auto mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 transition-colors duration-300 sm:gap-4 ${
            onLightSheet ? 'tp-hud rounded-full px-3 sm:px-6' : 'border-b border-white/10 px-1 pb-2'
          }`}
        >
          <Link to="/" aria-label="Trazaplast inicio" className="shrink-0">
            <BrandLogo variant={onLightSheet ? 'light' : 'dark'} height={34} />
          </Link>

          <div className="flex items-center gap-2 sm:gap-4">
            <nav aria-label="Navegación pública" className="hidden items-center gap-1 md:flex">
              <a
                href="#vuelo-bocagrande"
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  onLightSheet
                    ? 'text-tp-ink/75 hover:bg-tp-ice hover:text-tp-petrol'
                    : 'text-tp-bg/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                Recorrido
              </a>
              <a
                href="#ecosistema"
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  onLightSheet
                    ? 'text-tp-ink/75 hover:bg-tp-ice hover:text-tp-petrol'
                    : 'text-tp-bg/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                Ecosistema
              </a>
              <Link
                to="/pasaporte"
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  onLightSheet
                    ? 'text-tp-ink/75 hover:bg-tp-ice hover:text-tp-petrol'
                    : 'text-tp-bg/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                Pasaporte QR
              </Link>
            </nav>

            <span
              aria-hidden="true"
              className={`hidden h-4 w-px md:block ${onLightSheet ? 'bg-tp-line' : 'bg-white/15'}`}
            />

            {isPresentation ? (
              <Link to="/dashboard" className="inline-flex min-h-10 items-center rounded-full bg-tp-ocean px-4 text-sm font-bold text-white">
                Entrar a la demo
              </Link>
            ) : <>
            <button
              type="button"
              onClick={() => setAuthModalMode('login')}
              className={`inline-flex min-h-10 cursor-pointer items-center whitespace-nowrap px-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                onLightSheet ? 'text-tp-petrol hover:text-tp-ocean' : 'text-tp-bg hover:text-tp-sage'
              }`}
            >
              {authProfile ? 'Mi cuenta' : 'Iniciar sesión'}
            </button>
            {authProfile ? <Link to="/dashboard" className="public-account">Mi panel</Link> : <button
              type="button"
              onClick={() => setAuthModalMode('register')}
              className="inline-flex min-h-10 cursor-pointer items-center whitespace-nowrap rounded-full bg-tp-ocean px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#2f6c87] active:scale-[0.98] sm:px-4 sm:text-sm"
            >
              Regístrate
            </button>}
            </>}
          </div>
        </div>
      </header>

      <AnimatePresence>
        {!onLightSheet && (
          <motion.nav
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
            aria-label="Paradas aéreas en Cartagena"
            className="flight-nav fixed top-1/2 right-4 z-30 hidden -translate-y-1/2 flex-col items-end gap-2 xl:flex"
          >
            {[
              { id: 'hero', label: '00 · Panorámica' },
              ...FLIGHT_CHAPTERS.map((c) => ({
                id: c.id,
                label: `${c.step} · ${c.sector.split('·')[1]?.trim() ?? c.sector}`,
              })),
            ].map((stop) => {
              const active = activeFlightId === stop.id;
              return (
                <button
                  key={stop.id}
                  type="button"
                  aria-current={active ? 'location' : undefined}
                  aria-controls={stop.id}
                  onClick={() => scrollToChapter(stop.id)}
                  className="group flex cursor-pointer items-center gap-2.5 py-1"
                >
                  <span
                    className={`tp-num text-[10px] font-medium tracking-[0.08em] uppercase transition-all ${
                      active
                        ? 'text-white opacity-100'
                        : 'text-tp-ice/60 opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {stop.label}
                  </span>
                  <span
                    className={`block rounded-full transition-all ${
                      active
                        ? 'h-6 w-1.5 bg-tp-coral'
                        : 'h-2 w-1.5 bg-white/30 group-hover:bg-white/65'
                    }`}
                  />
                </button>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>

      {direct && <div className="flight-city" aria-hidden="true">
        <canvas className="block size-full" ref={cityCanvas} />
      </div>}
      <motion.div aria-hidden="true" style={{ opacity: shadeOpacity }}
        className="hero-shade pointer-events-none fixed inset-0 z-0" />
      <motion.div {...editorialFold} className="landing relative z-10 flex min-h-screen flex-col overflow-x-clip">
        <section
          id="hero"
          ref={heroSectionRef}
          className="relative flex min-h-screen flex-col justify-between"
        >
          <motion.div style={{ opacity: heroOpacity }}
            className="hero-inner relative mx-auto flex w-full flex-1 flex-col justify-between gap-6 px-4 pt-20 pb-6 sm:px-6 md:pt-24 md:pb-7 lg:px-8">
            <div className="my-auto grid grid-cols-1 items-end gap-8 py-2 lg:grid-cols-12">
              <div className="hero-copy lg:col-span-6">
                <div className="hero-location"><MapPin size={15}/> Cartagena de Indias · Colombia</div>
                <TextReveal
                  as="h1"
                  className="hero-heading text-white"
                  lines={[
                    'El recorrido',
                    'del plástico en',
                    <span key="l2" className="text-tp-sage">
                      Cartagena<span className="text-tp-coral">.</span>
                    </span>,
                  ]}
                />

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.22, ease: EASE_EDITORIAL }}
                  className="mt-4 max-w-md text-[15px] leading-relaxed font-normal text-tp-ice/88 sm:text-base"
                >
                  Reporta plástico en Cartagena, encuentra un centro de acopio y sigue cada lote desde la recolección hasta la entrega.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.32, ease: EASE_EDITORIAL }}
                  className="hero-actions mt-8 flex flex-wrap items-center gap-3"
                >
                  <ButtonLink
                    to={isPresentation ? '/dashboard' : '/reportes?vista=reporte'}
                    variant="accent"
                    size="lg"
                    className="group min-h-14 rounded-full px-4 text-sm font-bold shadow-hud max-sm:w-full sm:px-8 sm:text-base"
                    icon={isPresentation ? <MapPin size={20} /> : <Camera size={22} />}
                  >
                    {isPresentation ? 'Explorar la demo' : 'Reportar con la cámara'}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </ButtonLink>
                  <Link
                    to={isPresentation ? '/mercado' : '/dashboard'}
                    className="tp-glass-dark inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-6 max-sm:w-full text-sm font-medium text-tp-bg transition-colors hover:bg-[#143847]/85 hover:text-white"
                  >
                    {isPresentation ? 'Ver mercado y acopio' : authProfile ? 'Ir a mi panel' : 'Entrar a Trazaplast'}
                  </Link>
                </motion.div>
                <a className="mode-switch" href={isPresentation ? 'https://trazaplast.web.app/' : 'https://trazaplast-demo.web.app/dashboard'}>
                  {isPresentation ? 'Ir a la aplicación real' : 'Ver cómo funciona con datos de ejemplo'} <ArrowRight size={15} />
                </a>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.4, ease: EASE_EDITORIAL }}
                className="hidden flex-col items-end gap-2 lg:col-span-6 lg:flex"
              >
                <div
                  role="group"
                  aria-label="Sectores de Cartagena"
                  className="tp-glass-dark flex flex-wrap justify-end gap-1 rounded-full p-1"
                >
                  {HERO_SPOTS.map((spot) => {
                    const active = spot.id === activeSpotId;
                    return (
                      <button
                        key={spot.id}
                        aria-pressed={active}
                        type="button"
                        onClick={() => handleSelectHeroSpot(spot.id)}
                        className={`relative cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          active ? 'text-tp-petrol' : 'text-tp-ice/80 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-spot-pill"
                            transition={SPRING_TACTILE}
                            className="absolute inset-0 rounded-full bg-tp-bg"
                          />
                        )}
                        <span className="relative z-10">{spot.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="flex items-center justify-end text-[11px] text-tp-ice/75"
            >
              <button
                type="button"
                onClick={() => scrollToChapter(FLIGHT_CHAPTERS[0]!.id)}
                className="mx-auto inline-flex cursor-pointer items-center gap-1.5 font-medium text-tp-ice/85 transition-colors hover:text-white sm:mx-0"
              >
                Desliza para recorrer la ciudad
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          </motion.div>
        </section>

        <div className="relative">
          {isPresentation && <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
              whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
            >
              <SpotlightCard surface="dark" className="demo-metrics tp-glass-dark rounded-2xl">
                <div className="grid grid-cols-1 divide-y divide-white/12 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <div className="px-5 py-4 sm:px-6 sm:py-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium tracking-[0.08em] text-tp-ice/75 uppercase">
                        Material recuperado
                      </span>
                      <span className="rounded-full border border-dashed border-white/22 px-2 py-0.5 text-[10px] text-tp-ice/75">
                        Demo
                      </span>
                    </div>
                    <p className="tp-num mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      <AnimatedNumber value={preview.recoveredKg} format={formatKg} />
                    </p>
                    <p className="mt-0.5 text-xs font-light text-tp-ice/70">
                      <span className="tp-num font-medium text-tp-bg">{preview.lots}</span> lotes
                      registrados
                    </p>
                  </div>

                  <div className="px-5 py-4 sm:px-6 sm:py-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium tracking-[0.08em] text-tp-ice/75 uppercase">
                        Demanda industrial
                      </span>
                      <span className="rounded-full border border-dashed border-white/22 px-2 py-0.5 text-[10px] text-tp-ice/75">
                        Demo
                      </span>
                    </div>
                    <p className="tp-num mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      <AnimatedNumber value={preview.demandKg} format={formatKg} />
                    </p>
                    <p className="mt-0.5 text-xs font-light text-tp-ice/70">
                      Referencia {formatCop(preview.pricePerKg)}/kg
                    </p>
                  </div>

                  <div className="px-5 py-4 sm:px-6 sm:py-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium tracking-[0.08em] text-tp-ice/75 uppercase">
                        Puntos activos en Cartagena
                      </span>
                      <span className="rounded-full border border-dashed border-white/22 px-2 py-0.5 text-[10px] text-tp-ice/75">
                        Demo
                      </span>
                    </div>
                    <p className="tp-num mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      <AnimatedNumber value={preview.missions + preview.reports} />
                    </p>
                    <p className="mt-0.5 text-xs font-light text-tp-ice/70">
                      <span className="tp-num font-medium text-tp-bg">{preview.missions}</span> misión
                      · <span className="tp-num font-medium text-tp-bg">{preview.reports}</span>{' '}
                      reportes
                    </p>
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>
          </div>}

          {FLIGHT_CHAPTERS.map((chapter, idx) => {
            const fromLeft = chapter.align === 'left';
            return (
              <section
                key={chapter.id}
                id={chapter.id}
                ref={(el) => {
                  chapterRefs.current[chapter.id] = el;
                }}
                className="relative flex min-h-[82vh] items-center py-16"
              >
                <div className="mx-auto flex w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                  <motion.div
                    initial={false}
                    animate={{
                      y: reduced || activeFlightId === chapter.id ? 0 : 12,
                      opacity: reduced || activeFlightId === chapter.id ? 1 : 0.86,
                    }}
                    transition={{ duration: reduced ? 0 : 0.42, ease: EASE_EDITORIAL }}
                    className={`w-full max-w-md ${fromLeft ? 'mr-auto' : 'ml-auto'}`}
                  >
                    <SpotlightCard surface="dark" className="flight-story tp-glass-dark rounded-3xl p-6 sm:p-8">
                      <span className="inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.12em] text-tp-ice/85 uppercase">
                        <span className="tp-num rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-medium text-tp-bg">
                          {chapter.step}
                        </span>
                        {chapter.sector}
                      </span>

                      <h2 className="mt-4 font-display text-2xl leading-[1.12] font-bold tracking-[-0.03em] text-white sm:text-3xl">
                        {chapter.title}
                      </h2>

                      <p className="mt-3 text-sm leading-relaxed font-light text-tp-ice/88 sm:text-[15px]">
                        {chapter.description}
                      </p>

                      <div className="mt-6 border-t border-white/12 pt-4">
                        <p className="text-[10px] font-medium tracking-[0.08em] text-tp-ice/60 uppercase">
                          {chapter.metricLabel}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-tp-bg">
                          {chapter.metricValue}
                        </p>
                      </div>

                      {idx === FLIGHT_CHAPTERS.length - 1 && (
                        <div className="mt-5">
                          <ButtonLink
                            to="/mapa"
                            variant="accent"
                            size="md"
                            className="group w-full rounded-full font-bold"
                            icon={<MapPin className="h-4 w-4" />}
                          >
                            Reportar plástico en el mapa
                            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                          </ButtonLink>
                        </div>
                      )}
                    </SpotlightCard>
                  </motion.div>
                </div>
              </section>
            );
          })}
        </div>

        <div
          id="recorrido"
          ref={sheetRef}
          className="tp-sheet-over-stage relative border-t border-tp-line bg-tp-bg"
        >
          <span aria-hidden="true" className="pointer-events-none absolute top-0 h-px w-px" />
          <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
            <motion.div
              initial={reduced ? undefined : { opacity: 0, y: 24 }}
              whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
              className="landing-intro grid grid-cols-1 items-end gap-6 border-b border-tp-line pb-8 md:grid-cols-12"
            >
              <div className="md:col-span-8">
                <div className="flex items-baseline gap-3">
                  <span className="tp-num text-sm font-light text-tp-ocean">01</span>
                  <p className="tp-eyebrow">Recorrido trazable del material</p>
                </div>
                <TextReveal
                  as="h2"
                  inView
                  className="tp-title mt-3 text-3xl md:text-5xl"
                  lines={['Del origen del plástico', 'al destino documentado.']}
                />
              </div>
              <p className="text-sm leading-relaxed text-tp-muted md:col-span-4 md:text-right">
                Cada etapa separa hechos verificados de estimaciones o sugerencias de IA.
              </p>
            </motion.div>

            <div
              role="tablist"
              aria-label="Etapas del recorrido del plástico"
              className="journey-tabs mt-8 grid grid-cols-2 gap-2 sm:grid-cols-5"
            >
              {JOURNEY_STAGES.map((stage, index) => {
                const Icon = stage.icon;
                const active = stage.id === activeStage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    id={`tab-${stage.id}`}
                    aria-controls="stage-panel"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onKeyDown={(event) => {
                      const count = JOURNEY_STAGES.length;
                      const targets: Record<string, number> = {
                        ArrowLeft: (index + count - 1) % count,
                        ArrowRight: (index + 1) % count,
                        Home: 0,
                        End: count - 1,
                      };
                      const target = targets[event.key];
                      if (target === undefined) return;
                      const next = JOURNEY_STAGES[target]!;
                      event.preventDefault();
                      setActiveStageId(next.id);
                      document.getElementById(`tab-${next.id}`)?.focus();
                    }}
                    onClick={() => setActiveStageId(stage.id)}
                    className={`relative flex min-h-14 cursor-pointer flex-col items-start justify-center rounded-2xl border px-4 py-3 text-left transition-colors ${
                      active
                        ? 'border-tp-petrol text-tp-petrol'
                        : 'border-tp-line bg-tp-white text-tp-muted hover:border-tp-mist hover:text-tp-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={LAYOUT_IDS.journeyStage}
                        transition={SPRING_TACTILE}
                        className="absolute inset-0 rounded-2xl bg-tp-ice"
                      />
                    )}
                    <span className="relative z-10 flex w-full items-center justify-between">
                      <span className="tp-num text-[11px] font-medium text-tp-muted">
                        {stage.step}
                      </span>
                      <Icon className="h-4 w-4 text-tp-ocean" />
                    </span>
                    <span className="relative z-10 mt-1 text-sm font-bold">{stage.label}</span>
                  </button>
                );
              })}
            </div>

            <div id="stage-panel" role="tabpanel" aria-labelledby={`tab-${activeStage.id}`} tabIndex={0} className="mt-5">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div
                  key={activeStage.id}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.09 } }}
                  transition={{ duration: reduced ? 0 : 0.2, ease: EASE_EDITORIAL }}
                >
                  <Card className="stage-details grid grid-cols-1 gap-6 md:grid-cols-12 md:p-8">
                    <div className="flex flex-col justify-between gap-6 md:col-span-7">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="tp-num rounded-full bg-tp-petrol px-2.5 py-0.5 text-[11px] font-medium text-tp-bg">
                            Etapa {activeStage.step}
                          </span>
                          <span className="tp-eyebrow">{activeStage.label}</span>
                        </div>
                        <h3 className="tp-title mt-4 text-2xl md:text-[1.75rem]">
                          {activeStage.title}
                        </h3>
                        <p className="mt-3 text-sm leading-relaxed text-tp-muted md:text-base">
                          {activeStage.summary}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 border-t border-tp-line pt-5 sm:grid-cols-2">
                        <div className="tp-surface-verified p-4">
                          <p className="tp-eyebrow">Evidencia registrada</p>
                          <p className="mt-1.5 text-xs leading-relaxed font-medium text-tp-ink">
                            {activeStage.evidence}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-tp-line bg-tp-bg p-4">
                          <p className="tp-eyebrow">Resultado operativo</p>
                          <p className="mt-1.5 text-xs leading-relaxed text-tp-ink">
                            {activeStage.outcome}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="stage-preview md:col-span-5" data-stage={activeStage.id}>
                      <StagePreviewMock stageId={activeStage.id} />
                    </div>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </div>
          </section>

          <section id="ecosistema" className="border-t border-tp-line bg-tp-white py-16 md:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="landing-intro grid grid-cols-1 items-end gap-6 border-b border-tp-line pb-8 md:grid-cols-12">
                <div className="md:col-span-8">
                  <div className="flex items-baseline gap-3">
                    <span className="tp-num text-sm font-light text-tp-ocean">02</span>
                    <p className="tp-eyebrow">Una plataforma para toda la cadena</p>
                  </div>
                  <TextReveal
                    as="h2"
                    inView
                    className="tp-title mt-3 text-3xl md:text-5xl"
                    lines={['Diseñada para el campo,', 'el acopio y la industria.']}
                  />
                </div>
                <p className="text-sm leading-relaxed text-tp-muted md:col-span-4 md:text-right">
                  Cada rol accede exactamente a las herramientas que necesita.
                </p>
              </div>

              <motion.div
                initial={reduced ? undefined : { opacity: 0, y: 28, scale: 0.98 }}
                whileInView={reduced ? undefined : { opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                className="role-grid mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12"
              >
                <SpotlightCard
                  surface="dark"
                  className="flex flex-col justify-between gap-6 rounded-2xl border border-tp-petrol bg-tp-petrol p-7 text-tp-bg lg:col-span-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium tracking-[0.08em] text-tp-sage uppercase">
                        Recuperadores
                      </span>
                      <Users className="h-5 w-5 text-tp-sage" />
                    </div>
                    <h3 className="mt-5 text-2xl leading-tight font-bold tracking-tight text-white md:text-3xl">
                      Qué recoger, cuánto pagan y dónde entregar.
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed font-light text-tp-ice/80">
                      Cámara asistida para autocompletar en segundos y consolidación de lotes para
                      alcanzar mínimos industriales.
                    </p>

                    <div className="mt-6 rounded-xl border border-dashed border-white/20 bg-white/6 p-3.5">
                      <p className="text-[10px] font-medium tracking-[0.08em] text-tp-sage uppercase">
                        Transparencia económica
                      </p>
                      <p className="tp-num mt-1.5 text-xs font-medium text-tp-bg">
                        Peso aceptado × precio acordado = valor de venta
                      </p>
                      <p className="mt-1 text-[11px] font-light text-tp-ice/70">
                        Siempre aclarando costos operativos no descontados.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/12 pt-5">
                    <ButtonLink
                      to="/oportunidades"
                      variant="accent"
                      size="sm"
                      className="rounded-full px-5"
                    >
                      Ver oportunidades
                      <ArrowRight className="h-4 w-4" />
                    </ButtonLink>
                  </div>
                </SpotlightCard>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                  <SpotlightCard
                    surface="light"
                    className="tp-surface flex flex-col justify-between gap-5 p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="tp-eyebrow">Ciudadanos y turistas</span>
                        <MapPin className="h-4 w-4 text-tp-coral" />
                      </div>
                      <h3 className="mt-4 text-xl font-bold text-tp-ink">
                        Reporta acumulaciones en tres pasos.
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-tp-muted">
                        Ubica automáticamente tu calle o selecciona el punto en Cartagena y sigue su
                        recorrido por pasaporte QR.
                      </p>
                    </div>
                    <div className="pt-2">
                      <ButtonLink to="/mapa" variant="secondary" size="sm" className="rounded-full">
                        Reportar plástico
                      </ButtonLink>
                    </div>
                  </SpotlightCard>

                  <SpotlightCard
                    surface="light"
                    className="tp-surface flex flex-col justify-between gap-5 p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="tp-eyebrow">Empresas transformadoras</span>
                        <Factory className="h-4 w-4 text-tp-ocean" />
                      </div>
                      <h3 className="mt-4 text-xl font-bold text-tp-ink">
                        Abastecimiento trazable y compatible.
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-tp-muted">
                        Demanda recurrente con constancia digital
                        PDF + QR en cada entrega.
                      </p>
                    </div>
                    <div className="pt-2">
                      <ButtonLink
                        to="/dashboard"
                        variant="secondary"
                        size="sm"
                        className="rounded-full"
                      >
                        Abrir Dashboard
                      </ButtonLink>
                    </div>
                  </SpotlightCard>

                  <Card tone="ice" className="sm:col-span-2">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="flex items-start gap-2.5">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-tp-ocean" />
                        <div>
                          <p className="text-sm font-bold text-tp-ink">IA con límites explícitos</p>
                          <p className="mt-0.5 text-xs text-tp-muted">
                            Asiste la clasificación visual sin certificar química, peso ni entregas.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-tp-success" />
                        <div>
                          <p className="text-sm font-bold text-tp-ink">Cero doble conteo</p>
                          <p className="mt-0.5 text-xs text-tp-muted">
                            Datos simulados, declarados y verificados siempre diferenciados.
                          </p>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              </motion.div>
            </div>
          </section>

          <section
            aria-labelledby="cierre-portada"
            className="sector-facts border-t border-tp-line bg-tp-bg px-4 pb-20 pt-12 text-tp-petrol sm:px-6 md:pb-28"
          >
            <div className="mx-auto max-w-7xl lg:px-2">
              <motion.header
                initial={reduced ? undefined : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                className="max-w-3xl space-y-4"
              >
                <h2 id="cierre-portada" className="scroll-mt-28 text-3xl font-bold tracking-tight sm:text-5xl">
                  Abastecimiento y recuperación de plástico en Cartagena
                </h2>
                <p className="max-w-2xl text-base leading-relaxed text-tp-muted sm:text-lg">
                  Trazaplast conecta a quienes generan, recuperan y compran material. Cada
                  recorrido conserva el registro de los pesos, los responsables y las evidencias.
                </p>
              </motion.header>
              <motion.div
                initial={reduced ? undefined : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                className="mt-9 grid gap-4 md:grid-cols-2"
              >
                <article className="tp-surface space-y-3 p-6 sm:p-8">
                  <Factory className="h-6 w-6 text-tp-ocean" aria-hidden="true" />
                  <h3 className="text-xl font-bold">Abastecimiento comercial</h3>
                  <p className="leading-relaxed text-tp-muted">
                    Hoteles, restaurantes y empresas verifican sus acuerdos. Los recuperadores
                    clasifican y pesan cada lote. El comprador define requisitos y confirma los
                    kilos que acepta.
                  </p>
                </article>
                <article className="tp-surface space-y-3 p-6 sm:p-8">
                  <Recycle className="h-6 w-6 text-tp-success" aria-hidden="true" />
                  <h3 className="text-xl font-bold">Recuperación ambiental</h3>
                  <p className="leading-relaxed text-tp-muted">
                    Aliados y gestores organizan jornadas en playas, caños y puntos críticos.
                    Documentan por separado los materiales con potencial, los rechazos y sus
                    destinos.
                  </p>
                </article>
              </motion.div>
              <motion.aside
                initial={reduced ? undefined : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                className="mt-6 rounded-3xl bg-tp-petrol p-6 text-tp-white sm:p-10"
              >
                <h3 className="text-xl font-bold text-tp-white sm:text-2xl">Contexto del sector</h3>
                <div className="mt-6 grid gap-6 sm:grid-cols-2 sm:gap-10">
                  <div>
                    <p className="tp-num text-3xl font-bold tracking-tight text-tp-ice sm:text-4xl">1.987</p>
                    <p className="mt-2 font-medium">Recicladores censados en Cartagena en 2023</p>
                    <p className="mt-2 text-sm leading-relaxed text-tp-ice/80">
                      1.131 estaban asociados y 856 no pertenecían a una asociación. La afiliación
                      por sí sola no determina la formalización.
                    </p>
                  </div>
                  <div className="border-t border-white/15 pt-6 sm:border-l sm:border-t-0 sm:pl-8 sm:pt-0">
                    <p className="tp-num text-3xl font-bold tracking-tight text-tp-ice sm:text-4xl">1.197.414 t</p>
                    <p className="mt-2 font-medium">Plásticos aprovechados en Colombia en 2024</p>
                    <p className="mt-2 text-sm leading-relaxed text-tp-ice/80">
                      Del total, 395.601 toneladas fueron de PET. Estas cifras nacionales son
                      referencias del sector y se excluyen de los indicadores de Trazaplast.
                    </p>
                  </div>
                </div>
                <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 border-t border-white/15 pt-5 text-sm font-medium text-tp-ice">
                  <a className="underline decoration-white/30 underline-offset-4 hover:decoration-white" href="https://www.cartagena.gov.co/transparencia/215-politicas-lineamientos-manuales/lineamientos/decreto-1980-30-diciembre-2024-actualizacion-plan-gestion-integral-residuos-solidos-pgirs">
                    PGIRS de Cartagena
                  </a>
                  <a className="underline decoration-white/30 underline-offset-4 hover:decoration-white" href="https://www.invemar.org.co/es/web/guest/noticias/-/asset_publisher/k4yPhAR2OUnT/content/invemar-actualiza-diagn%25C3%25B3stico-y-advierte-brechas-cr%25C3%25ADticas-en-la-gesti%25C3%25B3n-de-pl%25C3%25A1sticos-en-cartagena-y-barranquilla">
                    Diagnóstico INVEMAR
                  </a>
                  <a className="underline decoration-white/30 underline-offset-4 hover:decoration-white" href="https://www.superservicios.gov.co/sites/default/files/2025-12/Informe-sectorial-de-la-actividad-de-aprovechamiento-2024.pdf">
                    Superservicios 2024
                  </a>
                </div>
              </motion.aside>
            </div>
          </section>
          <footer className="border-t border-tp-line bg-tp-bg py-8">
            <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <BrandLogo variant="light" height={22} />
                <span className="text-xs text-tp-muted">
                  Cartagena de Indias · Trazabilidad de plástico
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs text-tp-muted">
                <Link to="/dashboard" className="hover:text-tp-ink">
                  Dashboard
                </Link>
                <Link to="/mapa" className="hover:text-tp-ink">
                  Mapa
                </Link>
                <Link to="/pasaporte" className="hover:text-tp-ink">
                  Pasaporte QR
                </Link>
                <a
                  href={attribution.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-tp-ink"
                >
                  © OpenStreetMap contributors ({attribution.license})
                </a>
              </div>
            </div>
          </footer>
        </div>
      </motion.div>

      <AuthModal
        open={authModalMode !== null}
        initialMode={authModalMode ?? 'login'}
        onClose={() => setAuthModalMode(null)}
        onSuccess={() => navigate('/dashboard')}
      />
    </>
  );
}
