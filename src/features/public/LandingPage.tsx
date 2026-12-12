import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  Camera,
  ChevronDown,
  Factory,
  Layers,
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
import { DURATION, EASE_EDITORIAL, LAYOUT_IDS, SPRING_TACTILE, editorialFold } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';

import { StagePreviewMock } from './StagePreviewMock';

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
    title: 'Compatibilidad determinista y abastecimiento recurrente',
    summary:
      'Las empresas transformadoras publican pedidos semanales o mensuales. Un motor determinista valida cada requisito obligatorio antes de reservar o trasladar el lote.',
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
      'Al confirmar la recepción física se emite la constancia digital de entrega y trazabilidad, actualizando el mapa 3D sin doble conteo entre estados.',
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
      zoom: 15.65,
      pitch: 64,
      bearing: -44,
    },
  },
  {
    id: 'vuelo-canales',
    step: '02',
    sector: 'Canales · Cuerpos internos',
    align: 'right',
    title: 'Intercepción temprana con cámara asistida.',
    description:
      'Los reportes ciudadanos ubican acumulaciones en canales y lagunas antes de que lleguen al mar. La cámara sugiere categoría y color con fallback manual al 100%.',
    metricLabel: 'Asistencia visual',
    metricValue: 'Sugerencia IA · Validación humana obligatoria',
    pose: {
      center: [-75.5445, 10.415],
      zoom: 15.45,
      pitch: 62,
      bearing: 24,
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
      zoom: 15.85,
      pitch: 65,
      bearing: -16,
    },
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { buyerRequests, opportunities, lots, reports, authProfile } = useDemoRepository();
  const { applyStage, attribution, zones, selectZone, flyToPose } = useMapCamera();
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();

  const [activeStageId, setActiveStageId] = useState<string>(JOURNEY_STAGES[0]!.id);
  const [activeSpotId, setActiveSpotId] = useState<string>('overview');
  const [activeFlightId, setActiveFlightId] = useState<string>('hero');
  const [onLightSheet, setOnLightSheet] = useState(false);

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const chapterRefs = useRef<Record<string, HTMLElement | null>>({});

  const { scrollYProgress, scrollY } = useScroll();
  const progressX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });
  const heroCopyY = useTransform(scrollY, [0, 520], [0, -68]);
  const heroCopyOpacity = useTransform(scrollY, [0, 420], [1, 0.06]);

  const computeLandingPadding = useCallback(() => {
    const vw = window.innerWidth;
    return isMobile
      ? { top: 64, right: 12, bottom: 180, left: 12 }
      : {
          top: 48,
          right: 16,
          bottom: 48,
          left: Math.min(340, Math.round(vw * 0.26)),
        };
  }, [isMobile]);

  useEffect(() => {
    applyStage({
      mode: 'landing',
      padding: computeLandingPadding(),
      interaction: 'none',
      drift: true,
    });
  }, [applyStage, computeLandingPadding]);

  // Scrollytelling aéreo: vuela la cámara 3D por Cartagena conforme el usuario baja
  useEffect(() => {
    const elements: Array<{ id: string; el: HTMLElement }> = [];
    if (heroSectionRef.current) elements.push({ id: 'hero', el: heroSectionRef.current });
    for (const ch of FLIGHT_CHAPTERS) {
      const el = chapterRefs.current[ch.id];
      if (el) elements.push({ id: ch.id, el });
    }
    if (sheetRef.current) elements.push({ id: 'sheet', el: sheetRef.current });

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const id = visible.target.getAttribute('data-flight-id');
        if (!id) return;

        setActiveFlightId((prev) => {
          if (prev === id) return prev;
          const vw = window.innerWidth;
          if (id === 'hero') {
            setActiveSpotId('overview');
            flyToPose({ ...LANDING_CAMERA, padding: computeLandingPadding() }, { duration: 1200 });
          } else if (id === 'sheet') {
            flyToPose(
              {
                ...LANDING_CAMERA,
                zoom: 13.6,
                pitch: 50,
                padding: { top: 40, right: 0, bottom: 0, left: 0 },
              },
              { duration: 1100 },
            );
          } else {
            const chapter = FLIGHT_CHAPTERS.find((c) => c.id === id);
            if (chapter) {
              const sidePad = isMobile ? 16 : Math.min(460, Math.round(vw * 0.4));
              flyToPose(
                {
                  ...chapter.pose,
                  padding: isMobile
                    ? { top: 80, right: 16, bottom: 260, left: 16 }
                    : chapter.align === 'left'
                      ? { top: 72, right: 24, bottom: 72, left: sidePad }
                      : { top: 72, right: sidePad, bottom: 72, left: 24 },
                },
                { duration: 1350 },
              );
            }
          }
          return id;
        });
      },
      { threshold: [0.42, 0.65] },
    );

    for (const item of elements) observer.observe(item.el);
    return () => observer.disconnect();
  }, [flyToPose, computeLandingPadding, isMobile]);

  useEffect(() => {
    const onScroll = () => {
      const sheet = sheetRef.current;
      if (!sheet) return;
      setOnLightSheet(sheet.getBoundingClientRect().top <= 76);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelectHeroSpot = (spotId: string) => {
    setActiveSpotId(spotId);
    if (spotId === 'overview') {
      applyStage(
        {
          mode: 'landing',
          padding: computeLandingPadding(),
          interaction: 'none',
          drift: true,
        },
        { fly: true },
      );
      return;
    }
    const zone = zones.find((z) => z.id === spotId);
    if (zone) {
      applyStage({
        mode: 'landing',
        padding: computeLandingPadding(),
        interaction: 'none',
        drift: false,
      });
      selectZone(zone);
    }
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

  const recoveredKg = lots.reduce((sum, l) => sum + (l.verifiedWeightKg ?? l.declaredWeightKg), 0);
  const totalDemandKg = buyerRequests.reduce((sum, r) => sum + r.targetQuantityKg, 0);
  const maxPriceCop = buyerRequests.reduce((max, r) => Math.max(max, r.pricePerKgCop), 0);
  const openOpsCount = opportunities.filter((o) => o.status !== 'completada').length;

  return (
    <>
      <motion.div
        style={{ scaleX: progressX }}
        className="fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-tp-ocean"
        aria-hidden="true"
      />

      {/* Navbar alineado a la derecha: enlaces + Ingresar sin fondo + Regístrate en Azul oceánico */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6 lg:px-8">
        <div
          className={`pointer-events-auto mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 transition-all duration-300 ${
            onLightSheet ? 'tp-hud rounded-full px-6' : 'border-b border-white/10 px-1 pb-2'
          }`}
        >
          <Link to="/" aria-label="Trazaplastic inicio" className="shrink-0">
            <BrandLogo variant={onLightSheet ? 'light' : 'dark'} height={26} />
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

            {/* Ingresa sin fondo */}
            {!authProfile ? (
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className={`inline-flex min-h-9 cursor-pointer items-center px-3 text-sm font-medium transition-colors ${
                  onLightSheet
                    ? 'text-tp-petrol hover:text-tp-ocean'
                    : 'text-tp-bg hover:text-tp-sage'
                }`}
              >
                Ingresa
              </button>
            ) : (
              <Link
                to="/dashboard"
                className={`inline-flex min-h-9 items-center px-3 text-sm font-medium transition-colors ${
                  onLightSheet
                    ? 'text-tp-petrol hover:text-tp-ocean'
                    : 'text-tp-bg hover:text-tp-sage'
                }`}
              >
                Ingresa
              </Link>
            )}

            {!authProfile && (
              <button
                type="button"
                onClick={() => setAuthModalMode('register')}
                className="inline-flex min-h-9 cursor-pointer items-center rounded-full bg-tp-ocean px-4 text-sm font-medium text-white transition-colors hover:bg-[#2f6c87] active:scale-[0.98]"
              >
                Regístrate
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Rail lateral de paradas aéreas */}
      <AnimatePresence>
        {!onLightSheet && (
          <motion.nav
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
            aria-label="Paradas aéreas en Cartagena"
            className="fixed top-1/2 right-4 z-30 hidden -translate-y-1/2 flex-col items-end gap-2 xl:flex"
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

      <motion.div {...editorialFold} className="relative z-10 flex min-h-screen flex-col">
        {/* CAPÍTULO 0 — Hero limpio: titular + botón grande naranja Reportar plástico + sectores sin coordenadas */}
        <section
          ref={heroSectionRef}
          data-flight-id="hero"
          className="relative flex min-h-screen flex-col justify-between"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: isMobile
                ? 'linear-gradient(180deg, rgba(20,50,47,0.72) 0%, rgba(20,50,47,0.22) 50%, rgba(20,50,47,0.78) 100%)'
                : 'linear-gradient(90deg, rgba(20,50,47,0.76) 0%, rgba(20,50,47,0.34) 30%, rgba(20,50,47,0) 52%)',
            }}
          />

          <div className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between gap-6 px-4 pt-20 pb-6 sm:px-6 md:pt-24 md:pb-7 lg:px-8">
            <div className="my-auto grid grid-cols-1 items-end gap-8 py-2 lg:grid-cols-12">
              <motion.div
                style={isMobile ? undefined : { y: heroCopyY, opacity: heroCopyOpacity }}
                className="max-w-lg lg:col-span-6"
              >
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                  className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/16 bg-[#0c222c]/72 px-3.5 py-1.5 text-[11px] font-medium tracking-[0.06em] text-tp-ice/90 uppercase backdrop-blur-md"
                >
                  <span className="h-2 w-2 rounded-full bg-[#68F2A3] shadow-[0_0_8px_#68F2A3]" />
                  Cartagena de Indias · Cartografía 3D en vivo
                </motion.div>

                <TextReveal
                  as="h1"
                  className="font-display text-[clamp(2rem,3.8vw,3.5rem)] leading-[1.03] font-bold tracking-[-0.035em] text-white"
                  lines={[
                    'Conectamos el plástico',
                    'recuperado con quienes',
                    <span key="l2" className="text-tp-sage">
                      pueden aprovecharlo<span className="text-tp-coral">.</span>
                    </span>,
                  ]}
                />

                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.22, ease: EASE_EDITORIAL }}
                  className="mt-4 max-w-md text-[15px] leading-relaxed font-normal text-tp-ice/88 sm:text-base"
                >
                  Trazaplastic articula fuentes de residuos, organizaciones de recicladores y
                  compradores industriales mediante clasificación, trazabilidad y seguimiento de
                  materiales en Cartagena.
                </motion.p>

                {/* CTA principal en Naranja coral (#E58A56) + acceso secundario al mapa 3D */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.32, ease: EASE_EDITORIAL }}
                  className="mt-8 flex flex-wrap items-center gap-3"
                >
                  <ButtonLink
                    to="/mapa"
                    variant="accent"
                    size="lg"
                    className="group min-h-14 rounded-full px-8 text-base font-bold shadow-hud"
                    icon={<MapPin className="h-5 w-5" />}
                  >
                    Explorar la plataforma
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </ButtonLink>
                  <Link
                    to="/organizaciones"
                    className="tp-glass-dark inline-flex min-h-14 items-center gap-2 rounded-full px-6 text-sm font-medium text-tp-bg transition-colors hover:bg-[#143847]/85 hover:text-white"
                  >
                    Vincular una organización
                  </Link>
                </motion.div>
              </motion.div>

              {/* Selector interactivo de sectores abajo a la derecha (sin coordenadas crudas) */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.4, ease: EASE_EDITORIAL }}
                className="hidden flex-col items-end gap-2 lg:col-span-6 lg:flex"
              >
                <div
                  role="group"
                  aria-label="Sectores de Cartagena 3D"
                  className="tp-glass-dark flex flex-wrap justify-end gap-1 rounded-full p-1"
                >
                  {HERO_SPOTS.map((spot) => {
                    const active = spot.id === activeSpotId;
                    return (
                      <button
                        key={spot.id}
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
          </div>
        </section>

        {/* CAPÍTULOS 01–03 — Scrollytelling aéreo recorriendo Cartagena 3D en vivo */}
        <div className="relative">
          {/* Cifras del DemoRepository que aparecen al iniciar el scroll */}
          <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 36, scale: 0.96 }}
              whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: false, amount: 0.35 }}
              transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
            >
              <SpotlightCard surface="dark" className="tp-glass-dark rounded-2xl">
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
                      <AnimatedNumber value={recoveredKg} format={formatKg} />
                    </p>
                    <p className="mt-0.5 text-xs font-light text-tp-ice/70">
                      <span className="tp-num font-medium text-tp-bg">{lots.length}</span> lote(s)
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
                      <AnimatedNumber value={totalDemandKg} format={formatKg} />
                    </p>
                    <p className="mt-0.5 text-xs font-light text-tp-ice/70">
                      {maxPriceCop > 0
                        ? `Referencia ${formatCop(maxPriceCop)}/kg`
                        : `${buyerRequests.length} solicitudes activas`}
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
                      <AnimatedNumber value={openOpsCount + reports.length} />
                    </p>
                    <p className="mt-0.5 text-xs font-light text-tp-ice/70">
                      <span className="tp-num font-medium text-tp-bg">{openOpsCount}</span> misiones
                      · <span className="tp-num font-medium text-tp-bg">{reports.length}</span>{' '}
                      reportes
                    </p>
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>
          </div>

          {FLIGHT_CHAPTERS.map((chapter, idx) => {
            const fromLeft = chapter.align === 'left';
            return (
              <section
                key={chapter.id}
                id={chapter.id}
                ref={(el) => {
                  chapterRefs.current[chapter.id] = el;
                }}
                data-flight-id={chapter.id}
                className="relative flex min-h-[82vh] items-center py-16"
              >
                <div className="mx-auto flex w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                  <motion.div
                    initial={
                      reduced
                        ? { opacity: 1 }
                        : {
                            opacity: 0,
                            x: fromLeft ? -56 : 56,
                            y: 24,
                            scale: 0.96,
                          }
                    }
                    whileInView={
                      reduced
                        ? { opacity: 1 }
                        : {
                            opacity: 1,
                            x: 0,
                            y: 0,
                            scale: 1,
                          }
                    }
                    viewport={{ once: false, amount: 0.38 }}
                    transition={{ duration: 0.72, ease: EASE_EDITORIAL }}
                    className={`w-full max-w-md ${fromLeft ? 'mr-auto' : 'ml-auto'}`}
                  >
                    <SpotlightCard surface="dark" className="tp-glass-dark rounded-3xl p-6 sm:p-8">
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

        {/* Hoja editorial elevada */}
        <div
          id="recorrido"
          ref={sheetRef}
          data-flight-id="sheet"
          className="tp-sheet-over-stage relative border-t border-tp-line bg-tp-bg"
        >
          {/* Recorrido interactivo de 5 etapas */}
          <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
            <motion.div
              initial={reduced ? undefined : { opacity: 0, y: 24 }}
              whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
              className="grid grid-cols-1 items-end gap-6 border-b border-tp-line pb-8 md:grid-cols-12"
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
              className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-5"
            >
              {JOURNEY_STAGES.map((stage) => {
                const Icon = stage.icon;
                const active = stage.id === activeStage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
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

            <div className="mt-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStage.id}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.99 }}
                  transition={{ duration: DURATION.slow, ease: EASE_EDITORIAL }}
                >
                  <Card className="grid grid-cols-1 gap-6 md:grid-cols-12 md:p-8">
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

                    <div className="md:col-span-5">
                      <StagePreviewMock stageId={activeStage.id} />
                    </div>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </div>
          </section>

          {/* Bento Grid de audiencias */}
          <section id="ecosistema" className="border-t border-tp-line bg-tp-white py-16 md:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 items-end gap-6 border-b border-tp-line pb-8 md:grid-cols-12">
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
                viewport={{ once: true, amount: 0.18 }}
                transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12"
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
                        Demanda recurrente validada por reglas deterministas con constancia digital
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
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="flex items-start gap-2.5">
                        <Layers className="mt-0.5 h-4 w-4 shrink-0 text-tp-petrol" />
                        <div>
                          <p className="text-sm font-bold text-tp-ink">
                            <span className="tp-num">
                              {attribution.buildingCount.toLocaleString('es-CO')}
                            </span>{' '}
                            edificios OSM 3D
                          </p>
                          <p className="mt-0.5 text-xs text-tp-muted">
                            Cartografía real de Cartagena con modo offline y fallback Canvas.
                          </p>
                        </div>
                      </div>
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

          <section className="bg-tp-bg px-6 py-16 text-tp-petrol">
            <div className="mx-auto max-w-6xl space-y-6">
              <h2 className="text-3xl font-bold">Dos fuentes. Dos resultados. Una plataforma.</h2>
              <p>
                La oferta dispersa y los requisitos de compra dificultan conectar a generadores,
                recicladores e industria. Cada recorrido conserva sus pesos, responsables y
                soportes.
              </p>
              <div className="grid gap-6 md:grid-cols-2">
                <article className="tp-surface space-y-3 p-6">
                  <h3 className="text-xl font-bold">Abastecimiento comercial</h3>
                  <p>
                    Hoteles, restaurantes y empresas verifican sus acuerdos. Los recuperadores
                    clasifican y pesan cada lote. El comprador define requisitos y confirma los
                    kilos que acepta.
                  </p>
                </article>
                <article className="tp-surface space-y-3 p-6">
                  <h3 className="text-xl font-bold">Recuperación ambiental</h3>
                  <p>
                    Aliados y gestores organizan jornadas en playas, caños y puntos críticos.
                    Documentan por separado los materiales con potencial, los rechazos y sus
                    destinos.
                  </p>
                </article>
              </div>
              <h3 className="text-xl font-bold">Contexto del sector</h3>
              <p>
                El censo de Cartagena de 2023 registró 1.987 recicladores, de los cuales 1.131
                estaban asociados y 856 no pertenecían a una asociación. La afiliación por sí sola
                no determina la formalización.
              </p>
              <p>
                Colombia registró 1.197.414 toneladas de plásticos aprovechados en 2024, entre ellas
                395.601 de PET. Estas cifras nacionales son referencias del sector y se excluyen de
                los indicadores de Trazaplastic.
              </p>
              <div className="flex flex-wrap gap-5 text-sm font-bold text-tp-ocean">
                <a href="https://www.cartagena.gov.co/transparencia/215-politicas-lineamientos-manuales/lineamientos/decreto-1980-30-diciembre-2024-actualizacion-plan-gestion-integral-residuos-solidos-pgirs">
                  PGIRS de Cartagena
                </a>
                <a href="https://www.invemar.org.co/es/web/guest/noticias/-/asset_publisher/k4yPhAR2OUnT/content/invemar-actualiza-diagn%25C3%25B3stico-y-advierte-brechas-cr%25C3%25ADticas-en-la-gesti%25C3%25B3n-de-pl%25C3%25A1sticos-en-cartagena-y-barranquilla">
                  Diagnóstico INVEMAR
                </a>
                <a href="https://www.superservicios.gov.co/sites/default/files/2025-12/Informe-sectorial-de-la-actividad-de-aprovechamiento-2024.pdf">
                  Superservicios 2024
                </a>
              </div>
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
                  Mapa 3D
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
