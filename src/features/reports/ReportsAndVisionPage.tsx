import { useNavigate } from 'react-router-dom';
import { allowed, supply, env } from '@/chain/model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  FileCheck2,
  Image as ImageIcon,
  Layers,
  LocateFixed,
  MapPin,
  RefreshCcw,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Badge } from '@/components/Badge';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useToast } from '@/components/ToastProvider';
import { TruthBadge } from '@/components/TruthBadge';
import { useMapCamera } from '@/features/map/MapCameraContext';
import { ZERO_PADDING, formatCoordsLabel } from '@/features/map/mapConstants';
import { findNearestZone } from '@/lib/geoProjection';
import { DURATION, EASE_EDITORIAL, LAYOUT_IDS, pageTransition } from '@/lib/motion';
import { createAIProvider, validateAndCompressImage } from '@/services/ai/aiProvider';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import {
  MATERIAL_CATALOG,
  type CleanlinessState,
  type Coordinates,
  type VisionInspection,
} from '@/types/domain';

type VisionTab = 'escaner' | 'reporte' | 'laboratorio';

function buildDemoSamplePhoto(label: string, accent: string): string {
  if (typeof document === 'undefined') return 'data:image/png;base64,iVBORw0KGgo=';
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 420;
  const ctx = c.getContext('2d');
  if (!ctx) return 'data:image/png;base64,iVBORw0KGgo=';
  const g = ctx.createLinearGradient(0, 0, 640, 420);
  g.addColorStop(0, '#14322F');
  g.addColorStop(1, '#263F43');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 420);

  // Siluetas estilizadas de botellas para demostración sin webcam
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(90, 110, 270, 190);
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.roundRect(115 + i * 38, 140 + (i % 2) * 28, 26, 92, 8);
    ctx.fillStyle = i % 2 === 0 ? '#D9E8EB' : '#8FB8C5';
    ctx.fill();
  }
  ctx.fillStyle = '#F5F6F0';
  ctx.font = 'bold 18px Roboto, sans-serif';
  ctx.fillText(`Muestra demostrativa · ${label}`, 28, 44);
  ctx.font = '13px Roboto, sans-serif';
  ctx.fillStyle = '#B9CEC3';
  ctx.fillText('Cartagena de Indias · Fotografía de prueba local (sin cámara)', 28, 68);
  return c.toDataURL('image/jpeg', 0.85);
}

export function ReportsAndVisionPage() {
  const navigate = useNavigate();
  const {
    currentRole,
    currentUser,
    reports,
    inspections,
    addReportPoint,
    saveVisionInspection,
    reviewVisionInspection,
  } = useDemoRepository();
  const { applyStage, zones, flyToCoords } = useMapCamera();
  const { notify } = useToast();
  const aiProvider = useMemo(() => createAIProvider(), []);

  const [tab, setTab] = useState<VisionTab>(currentRole === 'CIUDADANO' ? 'reporte' : 'escaner');

  // --- TAB 1: ESCÁNER Y CÁMARA ASISTIDA ---
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanPhotoUrl, setScanPhotoUrl] = useState<string | null>(null);
  const [, setScanFileName] = useState<string>('captura-campo.jpg');
  const [scanConsent, setScanConsent] = useState(true);
  const [scanHint, setScanHint] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<VisionInspection | null>(null);
  const [scanConfirmed, setScanConfirmed] = useState(false);

  // Formulario inteligente de recuperación (con fallback manual 100%)
  const [lotMaterial, setLotMaterial] = useState('PET transparente');
  const [lotColor, setLotColor] = useState('Transparente');
  const [lotPresentation, setLotPresentation] = useState('En sacos compactados');
  const [lotCleanliness, setLotCleanliness] = useState<CleanlinessState>('limpio');
  const [lotWeightKg, setLotWeightKg] = useState<number>(0);
  const [aiSuggestedFields, setAiSuggestedFields] = useState(false);

  // --- TAB 2: REPORTE CIUDADANO (3 PASOS) ---
  const [reportStep, setReportStep] = useState<1 | 2 | 3>(1);
  const [repPhotoUrl, setRepPhotoUrl] = useState<string | null>(null);
  const [repPhotoMeta, setRepPhotoMeta] = useState<string>('');
  const [repConsent, setRepConsent] = useState(true);
  const [repTitle, setRepTitle] = useState('');
  const [repMaterial, setRepMaterial] = useState('Botellas PET transparentes');
  const [repDesc, setRepDesc] = useState('');
  const [repSectorId, setRepSectorId] = useState('bocagrande');
  const [repCoords, setRepCoords] = useState<Coordinates>({ lon: -75.553918, lat: 10.406583 });
  const [repLocating, setRepLocating] = useState(false);
  const [repCreatedCode, setRepCreatedCode] = useState<string | null>(null);
  const [repAnalyzing, setRepAnalyzing] = useState(false);
  const [repInspection, setRepInspection] = useState<VisionInspection | null>(null);

  // --- TAB 3: LABORATORIO VISUAL (3 ETAPAS) ---
  const [selectedInspectionId, setSelectedInspectionId] = useState<string>(
    inspections[0]?.id ?? '',
  );
  const [labZoom, setLabZoom] = useState<number>(1);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [labPhotoUrl, setLabPhotoUrl] = useState<string | null>(null);
  const [labHint, setLabHint] = useState('');
  const [labConsent, setLabConsent] = useState(true);
  const [labRunning, setLabRunning] = useState(false);
  const [labError, setLabError] = useState<string | null>(null);

  // Revisión humana ADMIN
  const [reviewDecision, setReviewDecision] = useState<
    'aprobado' | 'corregido' | 'requiere_inspeccion_campo'
  >('aprobado');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewMaterial, setReviewMaterial] = useState('');
  const [reviewCleanliness, setReviewCleanliness] = useState<CleanlinessState>('limpio');

  useEffect(() => {
    applyStage({
      mode: 'veiled',
      padding: ZERO_PADDING,
      interaction: 'none',
      drift: false,
    });
  }, [applyStage]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  useEffect(() => {
    if (tab !== 'escaner' && cameraActive) {
      stopCamera();
    }
  }, [tab, cameraActive]);

  // Conectar MediaStream al <video> una vez montado en DOM
  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    void video.play().catch(() => {
      setCameraError('No se pudo reproducir la vista previa de cámara.');
    });
  }, [cameraActive]);

  useEffect(() => {
    setSelectedFindingId(null);
    setLabZoom(1);
    setReviewMaterial('');
    setReviewNotes('');
  }, [selectedInspectionId]);

  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Cámara no disponible en este navegador. Usa subir foto o muestra local.');
      return;
    }
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError(
        'Permiso de cámara denegado. Puedes cargar una foto o usar el formulario manual.',
      );
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setScanPhotoUrl(canvas.toDataURL('image/jpeg', 0.82));
    setScanFileName(`camara-${Date.now()}.jpg`);
    stopCamera();
  };

  const handleUploadScanPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    try {
      const compressed = await validateAndCompressImage(file);
      setScanPhotoUrl(compressed.dataUrl);
      setScanFileName(file.name);
      setScanResult(null);
      setScanConfirmed(false);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Fotografía rechazada',
        description: err instanceof Error ? err.message : 'Archivo inválido.',
      });
    }
  };

  const handleRunFastScan = async () => {
    if (!scanPhotoUrl) return;
    setScanLoading(true);
    try {
      const result = await aiProvider.analyzeImage({
        imageDataUrl: scanPhotoUrl,
        mode: 'fast',
        consentAccepted: scanConsent,
        contextHint: scanHint,
      });
      saveVisionInspection(result);
      setScanResult(result);
      setSelectedInspectionId(result.id);
      setScanConfirmed(false);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Error en análisis TRAZAPLAST Vision',
        description: err instanceof Error ? err.message : 'No se pudo completar el análisis.',
      });
    } finally {
      setScanLoading(false);
    }
  };

  const applyAiToRecoveryForm = (ins: VisionInspection) => {
    setLotMaterial(ins.suggestedMaterial);
    setLotColor(ins.suggestedColor);
    setLotPresentation(ins.suggestedPresentation);
    setLotCleanliness(ins.suggestedCleanliness);
    const midKg = Math.max(
      1,
      Math.round((ins.estimatedWeightRangeKg.min + ins.estimatedWeightRangeKg.max) / 2),
    );
    setLotWeightKg(midKg);
    setAiSuggestedFields(true);
    setScanConfirmed(true);
    notify({
      tone: 'info',
      title: 'Formulario prellenado con sugerencia de IA',
      description: 'Revisa y confirma cada campo antes de guardar el lote.',
    });
  };

  const handleSaveRecoveryLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowed(supply, currentRole)) {
      notify({ tone: 'error', title: 'Solicita un rol operativo en Organizaciones' });
      return;
    }
    navigate('/lotes', {
      state: {
        draft: {
          material: lotMaterial,
          color: lotColor,
          form: lotPresentation,
          condition: lotCleanliness,
          estimate: lotWeightKg ? String(lotWeightKg) : '',
          photo: scanPhotoUrl || '',
        },
      },
    });
  };
  // --- REPORTE CIUDADANO ---
  const handleUploadReportPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const c = await validateAndCompressImage(file);
      setRepPhotoUrl(c.dataUrl);
      setRepPhotoMeta(`${file.name} · ${c.width}×${c.height} px · ${c.sizeKb} KB (comprimida)`);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Imagen no válida',
        description: err instanceof Error ? err.message : 'Verifica formato y tamaño.',
      });
    }
  };

  const handleReportGeolocate = () => {
    if (!('geolocation' in navigator)) {
      notify({
        tone: 'warning',
        title: 'GPS no disponible',
        description: 'Selecciona el sector de Cartagena manualmente.',
      });
      return;
    }
    setRepLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRepLocating(false);
        const lon = Math.round(pos.coords.longitude * 1e6) / 1e6;
        const lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
        const inCartagena = lon >= -75.62 && lon <= -75.48 && lat >= 10.35 && lat <= 10.46;
        if (!inCartagena) {
          notify({
            tone: 'info',
            title: 'Ubicación fuera de Cartagena',
            description: 'Se mantuvo la selección manual del sector en Cartagena.',
          });
          return;
        }
        const nearest = findNearestZone(lon, lat, zones);
        setRepCoords({ lon, lat });
        if (nearest) setRepSectorId(nearest.id);
        notify({
          tone: 'success',
          title: `Ubicación capturada (${nearest?.name ?? 'Cartagena'})`,
        });
      },
      () => {
        setRepLocating(false);
        notify({
          tone: 'warning',
          title: 'Permiso GPS denegado',
          description: 'Usa el selector de sector manual.',
        });
      },
      { enableHighAccuracy: true, timeout: 7000 },
    );
  };

  const handleSubmitCitizenReport = async () => {
    const zone = zones.find((z) => z.id === repSectorId) ?? zones[0];
    let inspection: VisionInspection | null = null;

    if (repPhotoUrl && repConsent) {
      setRepAnalyzing(true);
      try {
        inspection = await aiProvider.analyzeImage({
          imageDataUrl: repPhotoUrl,
          mode: 'deep_3_stage',
          consentAccepted: true,
          contextHint: `${repTitle} ${repDesc}`,
        });
        setRepInspection(inspection);
      } catch (err) {
        notify({
          tone: 'error',
          title: 'Error al analizar fotografía',
          description: err instanceof Error ? err.message : 'Se guardará el reporte sin IA.',
        });
      } finally {
        setRepAnalyzing(false);
      }
    }

    const created = await addReportPoint({
      title: repTitle || `Reporte en ${zone?.name ?? 'Cartagena'}`,
      coords: repCoords,
      sectorId: zone?.id ?? 'bocagrande',
      zoneCategory: zone?.zoneCategory ?? 'playa',
      declaredMaterial: inspection?.suggestedMaterial ?? repMaterial,
      description: repDesc || 'Acumulación de residuos plásticos reportada por ciudadanía.',
      mapStatus: inspection?.requiresSpecializedReview ? 'urgente_riesgo' : 'pendiente',
      photoDataUrl: repPhotoUrl ?? undefined,
      photoConsent: repConsent,
      aiInspectionId: inspection?.id,
      aiSummary: inspection?.stage1SceneSummary,
      aiRecommendation: inspection?.stage3CriticalReview,
      aiSimulated: inspection?.isSimulated,
    });
    if (!created) {
      notify({
        tone: 'error',
        title: 'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.',
      });
      return;
    }

    if (inspection) {
      saveVisionInspection({ ...inspection, reportId: created.id });
      setSelectedInspectionId(inspection.id);
    }

    setRepCreatedCode(created.code);
    setReportStep(3);
    notify({
      tone: 'success',
      title: `Reporte ${created.code} publicado`,
      description:
        'Ya aparece en el Mapa 3D. No suma kg recuperados hasta que se registre un lote.',
    });
  };

  // --- LABORATORIO VISUAL 3 ETAPAS ---
  const activeInspection =
    inspections.find((i) => i.id === selectedInspectionId) ?? inspections[0] ?? null;

  const handleRunDeepLab = async () => {
    const photo = labPhotoUrl ?? buildDemoSamplePhoto(labHint || 'PET costero', '#E58A56');
    setLabPhotoUrl(photo);
    setLabError(null);
    setLabRunning(true);
    try {
      const res = await aiProvider.analyzeImage({
        imageDataUrl: photo,
        mode: 'deep_3_stage',
        consentAccepted: labConsent,
        contextHint: labHint,
      });
      saveVisionInspection(res);
      setSelectedInspectionId(res.id);
      setSelectedFindingId(res.findings[0]?.id ?? null);
      notify({
        tone: res.requiresSpecializedReview ? 'warning' : 'success',
        title: 'Inspección de 3 etapas completada',
        description: res.isSimulated
          ? 'Resultado simulado (Modo Demostración).'
          : 'Análisis ejecutado por Gemini API en servidor.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fallo de análisis visual.';
      setLabError(msg);
      notify({ tone: 'error', title: 'Error de TRAZAPLAST Vision', description: msg });
    } finally {
      setLabRunning(false);
    }
  };

  const handleSaveHumanReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInspection) return;
    if (
      !(await reviewVisionInspection(activeInspection.id, {
        reviewedBy: `${currentUser.displayName} (${currentRole})`,
        reviewedAt: new Date().toISOString(),
        decision: reviewDecision,
        notes: reviewNotes || 'Revisión humana registrada conservando la salida original de IA.',
        editedMaterial: reviewMaterial || undefined,
        editedCleanliness: reviewCleanliness,
      }))
    ) {
      notify({
        tone: 'error',
        title:
          'No se pudo guardar la revisión. Comprueba que la inspección esté registrada en el servidor.',
      });
      return;
    }
    setReviewNotes('');
    setReviewMaterial('');
    notify({
      tone: 'success',
      title: 'Revisión humana guardada',
      description: 'Se preservó intacta la salida original de TRAZAPLAST Vision.',
    });
  };

  return (
    <motion.div {...pageTransition} className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
      <PageHeader
        eyebrow="TRAZAPLAST Vision · Campo y Ciudadanía"
        title="Escáner Inteligente, Reportes y Laboratorio Visual"
        description="Cámara asistida de 1 llamada para recuperación rápida, reporte ciudadano en 3 pasos y análisis profundo de 3 etapas con reglas deterministas de seguridad."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <TruthBadge
              kind={aiProvider.modeName === 'live_backend' ? 'verified' : 'ai'}
              label={
                aiProvider.modeName === 'live_backend'
                  ? 'Gemini API servidor activa'
                  : 'Vision en Modo Demostración'
              }
            />
            <ButtonLink
              to="/mapa"
              variant="secondary"
              size="sm"
              icon={<MapPin className="h-4 w-4" />}
            >
              Ver en Mapa 3D
            </ButtonLink>
          </div>
        }
      />

      <SegmentedControl
        ariaLabel="Secciones de escáner y reportes"
        layoutId={LAYOUT_IDS.panelTabs}
        value={tab}
        onChange={(v) => setTab(v as VisionTab)}
        options={[
          { value: 'escaner', label: 'Escáner y Cámara Asistida' },
          { value: 'reporte', label: 'Reporte Ciudadano (3 pasos)' },
          { value: 'laboratorio', label: 'Laboratorio Visual (3 etapas)' },
        ]}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: DURATION.base, ease: EASE_EDITORIAL }}
        >
          {/* TAB 1: ESCÁNER Y CÁMARA ASISTIDA */}
          {tab === 'escaner' && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
              <div className="space-y-4">
                {/* Visor inmersivo de cámara */}
                <div className="relative overflow-hidden rounded-2xl border border-tp-line bg-[#0d2224] text-tp-bg">
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    {cameraActive ? (
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="h-full w-full object-cover"
                      />
                    ) : scanPhotoUrl ? (
                      <img
                        src={scanPhotoUrl}
                        alt="Captura de residuo para inspección"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                        <Camera className="h-10 w-10 text-tp-mist" />
                        <p className="text-sm font-medium text-tp-bg">
                          Activa la cámara en campo, sube una foto o carga una muestra local
                        </p>
                        <p className="max-w-sm text-xs text-tp-ice/75">
                          Modo rápido (1 llamada) optimizado para exteriores. Siempre tienes
                          fallback manual al 100 %.
                        </p>
                      </div>
                    )}

                    {/* Marco de detección */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-6 rounded-xl border-2 border-dashed border-tp-sage/65"
                    >
                      <span className="absolute top-2 left-2 rounded-md bg-tp-petrol/85 px-2 py-0.5 text-[10px] font-medium tracking-wider text-tp-sage uppercase">
                        Marco de detección · Modo rápido
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-tp-petrol/90 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {cameraActive ? (
                        <>
                          <Button
                            size="sm"
                            variant="accent"
                            icon={<Camera className="h-4 w-4" />}
                            onClick={captureFromCamera}
                          >
                            Capturar foto
                          </Button>
                          <Button size="sm" variant="secondary" onClick={stopCamera}>
                            Detener cámara
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="accent"
                          icon={<Camera className="h-4 w-4" />}
                          onClick={startCamera}
                        >
                          Abrir cámara
                        </Button>
                      )}

                      <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-medium text-tp-bg hover:bg-white/15">
                        <Upload className="h-4 w-4" />
                        Subir foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handleUploadScanPhoto}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          stopCamera();
                          setScanPhotoUrl(buildDemoSamplePhoto('PET Bocagrande', '#E58A56'));
                          setScanFileName('muestra-pet-bocagrande.jpg');
                          setScanResult(null);
                          setScanConfirmed(false);
                        }}
                        className="min-h-11 cursor-pointer rounded-xl border border-white/15 px-3 text-xs font-medium text-tp-ice transition-all hover:bg-white/10 active:scale-[0.98]"
                      >
                        Usar foto demo
                      </button>
                    </div>

                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!scanPhotoUrl || !scanConsent || scanLoading}
                      icon={<ScanLine className="h-4 w-4" />}
                      onClick={handleRunFastScan}
                    >
                      {scanLoading ? 'Analizando...' : 'Analizar con Vision'}
                    </Button>
                  </div>
                </div>

                {cameraError && (
                  <p className="rounded-xl border border-tp-amber/40 bg-tp-sand/60 px-3 py-2 text-xs text-tp-ink">
                    {cameraError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-tp-line bg-tp-white px-4 py-3 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-tp-ink">
                    <input
                      type="checkbox"
                      checked={scanConsent}
                      onChange={(e) => setScanConsent(e.target.checked)}
                      className="h-4 w-4 accent-tp-ocean"
                    />
                    <span>
                      Autorizo el análisis visual de esta fotografía (sin datos personales).
                    </span>
                  </label>
                  <input
                    type="text"
                    value={scanHint}
                    onChange={(e) => setScanHint(e.target.value)}
                    placeholder="Prueba: escribe 'vidrio' o 'borrosa'"
                    className="min-h-9 rounded-lg border border-tp-line bg-tp-bg px-2.5 text-xs text-tp-ink"
                  />
                </div>

                {/* Panel expandible post-captura */}
                {scanResult && (
                  <Card tone="estimated" className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-tp-ocean" />
                        <h3 className="text-sm font-bold text-tp-ink">
                          Resultado sugerido por IA (post-captura)
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <TruthBadge kind="ai" label="Información sugerida por IA" />
                        {scanResult.isSimulated && <TruthBadge kind="simulated" />}
                      </div>
                    </div>

                    {scanResult.requiresSpecializedReview && (
                      <div className="flex items-start gap-2 rounded-xl border border-tp-danger/40 bg-tp-danger/10 p-3 text-xs text-tp-danger">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-bold">Revisión especializada obligatoria</p>
                          <p>
                            {scanResult.riskFlags.join(' · ') || 'Calidad de foto insuficiente.'}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="grid gap-2 text-xs sm:grid-cols-3">
                      <div className="rounded-xl border border-tp-line bg-tp-white p-2.5">
                        <p className="text-tp-muted">Material sugerido</p>
                        <p className="font-bold text-tp-ink">{scanResult.suggestedMaterial}</p>
                      </div>
                      <div className="rounded-xl border border-tp-line bg-tp-white p-2.5">
                        <p className="text-tp-muted">Limpieza sugerida</p>
                        <p className="font-bold text-tp-ink capitalize">
                          {scanResult.suggestedCleanliness.replace('_', ' ')}
                        </p>
                      </div>
                      <div className="rounded-xl border border-tp-line bg-tp-white p-2.5">
                        <p className="text-tp-muted">Rango visual aprox.</p>
                        <p className="tp-num font-bold text-tp-ink">
                          {scanResult.estimatedWeightRangeKg.min}–
                          {scanResult.estimatedWeightRangeKg.max} kg
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-tp-muted">{scanResult.limitations[0]}</p>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<CheckCircle2 className="h-4 w-4" />}
                        onClick={() => applyAiToRecoveryForm(scanResult)}
                      >
                        Confirmar y continuar
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setTab('laboratorio');
                          setSelectedInspectionId(scanResult.id);
                        }}
                      >
                        Abrir en Laboratorio Visual
                      </Button>
                    </div>
                  </Card>
                )}
              </div>

              {/* Formulario inteligente de recuperación (optimizado para exteriores + fallback manual) */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-tp-ink">Formulario de recuperación</h2>
                  {aiSuggestedFields ? (
                    <TruthBadge kind="ai" label="Información sugerida por IA" />
                  ) : (
                    <TruthBadge kind="declared" label="Entrada manual" />
                  )}
                </div>

                <form onSubmit={handleSaveRecoveryLot} className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">
                      Material {aiSuggestedFields && '(sugerido por IA — editable)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={lotMaterial}
                      onChange={(e) => setLotMaterial(e.target.value)}
                      className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block font-medium text-tp-muted">Color</label>
                      <input
                        type="text"
                        value={lotColor}
                        onChange={(e) => setLotColor(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-medium text-tp-muted">
                        Peso estimado (kg)
                      </label>
                      <input
                        type="number"
                        min={0.001}
                        step="any"
                        value={lotWeightKg || ''}
                        onChange={(e) => setLotWeightKg(Number(e.target.value))}
                        className="tp-num min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-medium text-tp-muted">
                      Estado de limpieza (toca una opción)
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: 'limpio', label: 'Limpio' },
                          { value: 'requiere_limpieza', label: 'Req. limpieza' },
                          { value: 'contaminado', label: 'Contaminado' },
                        ] as const
                      ).map((chip) => (
                        <button
                          key={chip.value}
                          type="button"
                          onClick={() => setLotCleanliness(chip.value)}
                          className={`min-h-12 cursor-pointer rounded-xl border px-2 text-xs font-medium transition-colors ${
                            lotCleanliness === chip.value
                              ? 'border-tp-petrol bg-tp-petrol text-tp-bg'
                              : 'border-tp-line bg-tp-white text-tp-ink hover:bg-tp-bg'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block font-medium text-tp-muted">Presentación</label>
                      <input
                        type="text"
                        value={lotPresentation}
                        onChange={(e) => setLotPresentation(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="accent"
                    className="w-full"
                    icon={<Layers className="h-4 w-4" />}
                  >
                    {scanConfirmed
                      ? 'Continuar con el pesaje'
                      : 'Continuar a clasificación y pesaje'}
                  </Button>
                </form>
              </Card>
            </div>
          )}

          {/* TAB 2: REPORTE CIUDADANO (3 PASOS) */}
          {tab === 'reporte' && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <Card className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3].map((s) => (
                      <span
                        key={s}
                        className={`tp-num inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                          reportStep >= s
                            ? 'bg-tp-petrol text-tp-bg'
                            : 'border border-tp-line bg-tp-bg text-tp-muted'
                        }`}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs text-tp-muted">
                    Paso {reportStep} de 3 · Jamás suma kg recuperados automáticamente
                  </span>
                </div>

                {reportStep === 1 && (
                  <div className="space-y-4">
                    <h2 className="text-base font-bold text-tp-ink">
                      Paso 1 · Fotografía y descripción del punto
                    </h2>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-tp-line bg-tp-bg px-4 text-sm font-medium text-tp-ink hover:bg-tp-ice">
                        <Upload className="h-4 w-4 text-tp-ocean" />
                        Subir fotografía (JPG/PNG/WebP, máx. 8 MB)
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handleUploadReportPhoto}
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setRepPhotoUrl(buildDemoSamplePhoto('Reporte Playa', '#397D9B'));
                          setRepPhotoMeta('muestra-ciudadana.jpg · 640×420 px · comprimida');
                        }}
                      >
                        Usar foto de ejemplo
                      </Button>
                    </div>

                    {repPhotoUrl && (
                      <div className="overflow-hidden rounded-xl border border-tp-line">
                        <img
                          src={repPhotoUrl}
                          alt="Vista previa de reporte ciudadano"
                          className="max-h-56 w-full object-cover"
                        />
                        <p className="bg-tp-bg px-3 py-1.5 text-[11px] text-tp-muted">
                          {repPhotoMeta}
                        </p>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <label className="mb-1 block font-medium text-tp-muted">Título breve</label>
                        <input
                          type="text"
                          value={repTitle}
                          onChange={(e) => setRepTitle(e.target.value)}
                          placeholder="Ej. Acumulación de botellas junto al espolón"
                          className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-tp-muted">
                          Material aparente
                        </label>
                        <select
                          value={repMaterial}
                          onChange={(e) => setRepMaterial(e.target.value)}
                          className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                        >
                          {MATERIAL_CATALOG.map((m) => (
                            <option key={m.id} value={m.label}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="mb-1 block font-medium text-tp-muted">
                        Descripción / referencia
                      </label>
                      <textarea
                        rows={2}
                        value={repDesc}
                        onChange={(e) => setRepDesc(e.target.value)}
                        placeholder="Indica referencias de calle o acceso para recuperadores..."
                        className="w-full rounded-xl border border-tp-line bg-tp-white p-3 text-sm text-tp-ink"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-tp-ink">
                      <input
                        type="checkbox"
                        checked={repConsent}
                        onChange={(e) => setRepConsent(e.target.checked)}
                        className="h-4 w-4 accent-tp-ocean"
                      />
                      <span>
                        Autorizo el análisis visual asistido por IA sobre esta foto (sin rostros ni
                        datos personales).
                      </span>
                    </label>

                    <div className="flex justify-end">
                      <Button variant="primary" onClick={() => setReportStep(2)}>
                        Continuar a ubicación
                      </Button>
                    </div>
                  </div>
                )}

                {reportStep === 2 && (
                  <div className="space-y-4">
                    <h2 className="text-base font-bold text-tp-ink">
                      Paso 2 · Ubicación en Cartagena
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        icon={<LocateFixed className="h-4 w-4 text-tp-ocean" />}
                        disabled={repLocating}
                        onClick={handleReportGeolocate}
                      >
                        {repLocating ? 'Localizando GPS...' : 'Usar mi ubicación GPS'}
                      </Button>
                      <span className="tp-num rounded-lg border border-tp-line bg-tp-bg px-3 py-2 text-xs text-tp-petrol">
                        {formatCoordsLabel(repCoords)}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <label className="mb-1 block font-medium text-tp-muted">
                          Sector (fallback manual)
                        </label>
                        <select
                          value={repSectorId}
                          onChange={(e) => {
                            setRepSectorId(e.target.value);
                            const z = zones.find((x) => x.id === e.target.value);
                            if (z) setRepCoords({ lon: z.center[0], lat: z.center[1] });
                          }}
                          className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                        >
                          {zones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name} ({z.categoryLabel})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="rounded-xl border border-tp-line bg-tp-bg/70 p-3">
                        <p className="font-medium text-tp-ink">Mapa 3D sincronizado</p>
                        <p className="mt-0.5 text-tp-muted">
                          Al publicar, este punto aparece al instante en el mapa operativo de
                          Cartagena.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Button variant="ghost" onClick={() => setReportStep(1)}>
                        Volver
                      </Button>
                      <Button
                        variant="accent"
                        disabled={repAnalyzing}
                        onClick={handleSubmitCitizenReport}
                      >
                        {repAnalyzing
                          ? 'Analizando y publicando...'
                          : 'Publicar reporte en el mapa'}
                      </Button>
                    </div>
                  </div>
                )}

                {reportStep === 3 && (
                  <div className="space-y-4 py-4 text-center">
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-tp-sage/40 text-tp-success">
                      <CheckCircle2 className="h-7 w-7" />
                    </div>
                    <h2 className="text-xl font-bold text-tp-ink">
                      Tu reporte ya forma parte del mapa de Cartagena
                    </h2>
                    <p className="mx-auto max-w-md text-sm text-tp-muted">
                      Código asignado:{' '}
                      <strong className="tp-num text-tp-petrol">{repCreatedCode}</strong>. El punto
                      ya está visible para recuperadores y gestores. No suma kilogramos recuperados
                      hasta que se verifique un lote real.
                    </p>

                    {repInspection && (
                      <div className="mx-auto max-w-md rounded-xl border border-dashed border-tp-muted/50 bg-tp-sand/50 p-3 text-left text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-tp-ink">Resumen TRAZAPLAST Vision</span>
                          <TruthBadge kind={repInspection.isSimulated ? 'simulated' : 'ai'} />
                        </div>
                        <p className="mt-1 text-tp-muted">{repInspection.stage3CriticalReview}</p>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                      <ButtonLink
                        to="/mapa"
                        variant="primary"
                        icon={<MapPin className="h-4 w-4" />}
                        onClick={() => flyToCoords(repCoords, 16.8)}
                      >
                        Ver punto en el Mapa 3D
                      </ButtonLink>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setReportStep(1);
                          setRepTitle('');
                          setRepDesc('');
                          setRepPhotoUrl(null);
                          setRepInspection(null);
                        }}
                      >
                        Crear otro reporte
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

              {/* Lista en vivo de reportes ciudadanos */}
              <Card className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-tp-ink">
                    Reportes registrados ({reports.length})
                  </h3>
                  <span className="text-[11px] text-tp-muted">En vivo</span>
                </div>

                {reports.length === 0 ? (
                  <EmptyState
                    icon={MapPin}
                    title="Sin reportes ciudadanos"
                    description="Registra el primer reporte en 3 pasos para activarlo en el mapa 3D."
                  />
                ) : (
                  <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="rounded-xl border border-tp-line bg-tp-bg/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="tp-num font-bold text-tp-petrol">{rep.code}</span>
                          <Badge tone={rep.mapStatus === 'urgente_riesgo' ? 'risk' : 'warning'}>
                            {rep.reportStatus.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <p className="mt-1 font-medium text-tp-ink">{rep.title}</p>
                        <p className="text-[11px] text-tp-muted">{rep.declaredMaterial}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {allowed(env, currentRole) && (
                            <Link
                              className="font-bold text-tp-ocean"
                              to="/jornadas"
                              state={{
                                jornada: {
                                  name: rep.title,
                                  report: rep.id,
                                  zone: rep.sectorId,
                                  lat: String(rep.coords.lat),
                                  lng: String(rep.coords.lon),
                                  type:
                                    rep.zoneCategory === 'playa'
                                      ? 'Playa'
                                      : rep.zoneCategory === 'canal'
                                        ? 'Caño'
                                        : 'Punto crítico',
                                },
                              }}
                            >
                              Planificar jornada
                            </Link>
                          )}
                          <Link
                            to="/mapa"
                            onClick={() => flyToCoords(rep.coords, 16.8)}
                            className="inline-flex items-center px-2 text-xs font-medium text-tp-ocean hover:underline"
                          >
                            Ubicar →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* TAB 3: LABORATORIO VISUAL DE INSPECCIÓN (3 ETAPAS) */}
          {tab === 'laboratorio' && (
            <div className="space-y-5">
              <Card className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-tp-line bg-tp-bg px-3 text-xs font-medium text-tp-ink hover:bg-tp-ice">
                    <ImageIcon className="h-4 w-4 text-tp-ocean" />
                    Cargar foto para 3 etapas
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        try {
                          const c = await validateAndCompressImage(f);
                          setLabPhotoUrl(c.dataUrl);
                          setLabError(null);
                        } catch (err) {
                          notify({
                            tone: 'error',
                            title: 'Fotografía rechazada',
                            description: err instanceof Error ? err.message : 'Archivo inválido.',
                          });
                        }
                      }}
                    />
                  </label>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-tp-muted">
                      Escenario de prueba (demo)
                    </label>
                    <input
                      type="text"
                      value={labHint}
                      onChange={(e) => setLabHint(e.target.value)}
                      placeholder="Normal, 'vidrio' (riesgo) o 'borrosa'"
                      className="min-h-11 rounded-xl border border-tp-line bg-tp-white px-3 text-xs text-tp-ink"
                    />
                  </div>

                  <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-xs text-tp-ink">
                    <input
                      type="checkbox"
                      checked={labConsent}
                      onChange={(e) => setLabConsent(e.target.checked)}
                      className="h-4 w-4 accent-tp-ocean"
                    />
                    Consentimiento IA
                  </label>
                </div>

                <Button
                  variant="primary"
                  disabled={!labConsent || labRunning}
                  icon={<Eye className="h-4 w-4" />}
                  onClick={handleRunDeepLab}
                >
                  {labRunning ? 'Ejecutando 3 etapas...' : 'Ejecutar análisis profundo (3 etapas)'}
                </Button>
              </Card>

              {labError && (
                <div className="rounded-xl border border-tp-danger/40 bg-tp-danger/10 p-3 text-xs text-tp-danger">
                  <strong>Error del servicio real de IA:</strong> {labError}
                </div>
              )}

              {!activeInspection ? (
                <EmptyState
                  icon={Eye}
                  title="Sin inspecciones en el laboratorio"
                  description="Ejecuta un análisis profundo de 3 etapas o captura una foto en el Escáner para inspeccionar recuadros, riesgos y limitaciones."
                  action={
                    <Button variant="primary" size="sm" onClick={handleRunDeepLab}>
                      Ejecutar primera inspección 3 etapas
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
                  {/* Visor interactivo con zoom y recuadros aproximados */}
                  <div className="space-y-4">
                    <Card padded={false} className="overflow-hidden">
                      <div className="flex items-center justify-between border-b border-tp-line bg-tp-bg/70 px-4 py-2.5 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-tp-ink">
                            Visor de hallazgos aproximados
                          </span>
                          <TruthBadge kind={activeInspection.isSimulated ? 'simulated' : 'ai'} />
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setLabZoom((z) => Math.max(1, Math.round((z - 0.25) * 100) / 100))
                            }
                            aria-label="Alejar imagen"
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-tp-line bg-tp-white text-tp-ink hover:bg-tp-ice"
                          >
                            <ZoomOut className="h-3.5 w-3.5" />
                          </button>
                          <span className="tp-num w-11 text-center font-medium text-tp-ink">
                            {Math.round(labZoom * 100)}%
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setLabZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))
                            }
                            aria-label="Acercar imagen"
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-tp-line bg-tp-white text-tp-ink hover:bg-tp-ice"
                          >
                            <ZoomIn className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setLabZoom(1)}
                            aria-label="Restablecer zoom"
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-tp-line bg-tp-white text-tp-ink hover:bg-tp-ice"
                          >
                            <RefreshCcw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="relative overflow-auto bg-[#0f2326] p-4">
                        <div
                          className="relative mx-auto w-full max-w-2xl origin-top-left transition-transform"
                          style={{ transform: `scale(${labZoom})` }}
                        >
                          <img
                            src={
                              activeInspection.imageDataUrl ||
                              buildDemoSamplePhoto('Inspección 3 etapas', '#E58A56')
                            }
                            alt="Fotografía inspeccionada"
                            className="block w-full rounded-lg object-cover"
                          />
                          {activeInspection.findings.map((box) => {
                            const isRisk = box.category === 'riesgo';
                            const selected = selectedFindingId === box.id;
                            return (
                              <button
                                key={box.id}
                                type="button"
                                onClick={() => setSelectedFindingId(box.id)}
                                style={{
                                  left: `${box.x}%`,
                                  top: `${box.y}%`,
                                  width: `${box.width}%`,
                                  height: `${box.height}%`,
                                }}
                                className={`absolute cursor-pointer rounded-md border-2 text-left transition-colors ${
                                  isRisk
                                    ? 'border-[#ff735f] bg-[#ff735f]/20'
                                    : selected
                                      ? 'border-[#63DBF6] bg-[#63DBF6]/20'
                                      : 'border-[#68F2A3] bg-[#68F2A3]/10'
                                }`}
                              >
                                <span className="inline-block rounded-br-md bg-tp-petrol/90 px-1.5 py-0.5 text-[10px] font-medium text-white">
                                  {box.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </Card>

                    {/* Las 3 etapas */}
                    <Card className="space-y-3 text-xs">
                      <h3 className="text-sm font-bold text-tp-ink">Bitácora de 3 etapas</h3>
                      <div className="space-y-2">
                        <div className="rounded-xl border border-tp-line bg-tp-bg/70 p-3">
                          <p className="font-bold text-tp-petrol">1. Escena general</p>
                          <p className="mt-0.5 text-tp-muted">
                            {activeInspection.stage1SceneSummary}
                          </p>
                        </div>
                        <div className="rounded-xl border border-tp-line bg-tp-bg/70 p-3">
                          <p className="font-bold text-tp-petrol">
                            2. Recortes solapados (sin duplicación)
                          </p>
                          <p className="mt-0.5 text-tp-muted">
                            {activeInspection.stage2CropsSummary}
                          </p>
                        </div>
                        <div className="rounded-xl border border-tp-line bg-tp-bg/70 p-3">
                          <p className="font-bold text-tp-petrol">
                            3. Revisión crítica determinista
                          </p>
                          <p className="mt-0.5 text-tp-muted">
                            {activeInspection.stage3CriticalReview}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  {/* Hallazgos, riesgos, limitaciones e historial + revisión humana ADMIN */}
                  <div className="space-y-4">
                    <Card tone="estimated" className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-tp-ink">Hallazgos y riesgos</h3>
                        <Badge tone={activeInspection.requiresSpecializedReview ? 'risk' : 'info'}>
                          {activeInspection.recommendedAction.replace(/_/g, ' ')}
                        </Badge>
                      </div>

                      {activeInspection.riskFlags.length > 0 && (
                        <div className="rounded-xl border border-tp-danger/40 bg-tp-danger/10 p-3 text-tp-danger">
                          <p className="flex items-center gap-1.5 font-bold">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Alertas de riesgo (prevalecen siempre)
                          </p>
                          <ul className="mt-1 list-disc pl-4">
                            {activeInspection.riskFlags.map((rf) => (
                              <li key={rf}>{rf}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {activeInspection.findings.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setSelectedFindingId(f.id)}
                            className={`w-full cursor-pointer rounded-xl border p-2.5 text-left ${
                              selectedFindingId === f.id
                                ? 'border-tp-ocean bg-tp-ice/50'
                                : 'border-tp-line bg-tp-white'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-tp-ink">{f.label}</span>
                              <Badge tone={f.category === 'riesgo' ? 'risk' : 'neutral'}>
                                {f.category}
                              </Badge>
                            </div>
                            <p className="mt-0.5 text-tp-muted">{f.note}</p>
                          </button>
                        ))}
                      </div>

                      <div className="border-t border-tp-line pt-2">
                        <p className="font-bold text-tp-ink">Limitaciones obligatorias</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-tp-muted">
                          {activeInspection.limitations.map((lim) => (
                            <li key={lim}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                    </Card>

                    {/* Revisión humana por ADMINISTRADOR preservando salida original */}
                    <Card className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-tp-ink">
                          <FileCheck2 className="h-4 w-4 text-tp-petrol" />
                          Revisión humana (ADMINISTRADOR)
                        </h3>
                        <Badge tone={currentRole === 'ADMINISTRADOR' ? 'success' : 'neutral'}>
                          Rol: {currentRole}
                        </Badge>
                      </div>

                      {activeInspection.humanReview && (
                        <div className="tp-surface-verified p-3">
                          <p className="font-bold text-tp-petrol">
                            Decisión: {activeInspection.humanReview.decision.replace(/_/g, ' ')}
                          </p>
                          <p className="mt-0.5 text-tp-ink">{activeInspection.humanReview.notes}</p>
                          <p className="mt-1 text-[11px] text-tp-muted">
                            Por {activeInspection.humanReview.reviewedBy} · Salida original de IA
                            preservada.
                          </p>
                        </div>
                      )}

                      {currentRole === 'ADMINISTRADOR' ? (
                        <form onSubmit={handleSaveHumanReview} className="space-y-2.5">
                          <select
                            value={reviewDecision}
                            onChange={(e) =>
                              setReviewDecision(
                                e.target.value as
                                  'aprobado' | 'corregido' | 'requiere_inspeccion_campo',
                              )
                            }
                            className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-xs text-tp-ink"
                          >
                            <option value="aprobado">Aprobar clasificación sugerida</option>
                            <option value="corregido">
                              Corregir clasificación (preserva original)
                            </option>
                            <option value="requiere_inspeccion_campo">
                              Enviar a inspección especializada en campo
                            </option>
                          </select>
                          <input
                            type="text"
                            value={reviewMaterial}
                            onChange={(e) => setReviewMaterial(e.target.value)}
                            placeholder="Material corregido (opcional)"
                            className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-xs text-tp-ink"
                          />
                          <select
                            value={reviewCleanliness}
                            onChange={(e) =>
                              setReviewCleanliness(e.target.value as CleanlinessState)
                            }
                            className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-xs text-tp-ink"
                          >
                            <option value="limpio">Limpio</option>
                            <option value="requiere_limpieza">Requiere limpieza</option>
                            <option value="contaminado">Contaminado</option>
                          </select>
                          <textarea
                            rows={2}
                            value={reviewNotes}
                            onChange={(e) => setReviewNotes(e.target.value)}
                            placeholder="Observaciones de auditoría humana..."
                            className="w-full rounded-xl border border-tp-line bg-tp-white p-2.5 text-xs text-tp-ink"
                          />
                          <Button type="submit" size="sm" variant="primary" className="w-full">
                            Guardar revisión humana
                          </Button>
                        </form>
                      ) : (
                        <p className="text-tp-muted">
                          Cambia el rol en la barra superior a <strong>ADMINISTRADOR</strong> para
                          editar o auditar hallazgos humanos preservando la salida original.
                        </p>
                      )}
                    </Card>

                    {/* Historial de inspecciones */}
                    {inspections.length > 1 && (
                      <Card className="space-y-2 text-xs">
                        <p className="font-bold text-tp-ink">Historial ({inspections.length})</p>
                        <div className="space-y-1.5">
                          {inspections.map((ins) => (
                            <button
                              key={ins.id}
                              type="button"
                              onClick={() => setSelectedInspectionId(ins.id)}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left ${
                                ins.id === activeInspection.id
                                  ? 'border-tp-petrol bg-tp-ice/50'
                                  : 'border-tp-line bg-tp-white'
                              }`}
                            >
                              <span className="truncate font-medium text-tp-ink">
                                {ins.suggestedMaterial}
                              </span>
                              <span className="text-[10px] text-tp-muted">
                                {ins.mode === 'fast' ? '1 etapa' : '3 etapas'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </Card>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
