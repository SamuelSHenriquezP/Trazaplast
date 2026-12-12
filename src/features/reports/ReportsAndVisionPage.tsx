import { Link, useLocation, useNavigate } from 'react-router-dom';
import { allowed, directionsTo, supply, env } from '@/chain/model';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { ZERO_PADDING, formatCoordsLabel, parseCoordinatesInput } from '@/features/map/mapConstants';
import { isPresentation } from '@/presentation';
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
const CENTRO_DEMO = { lat: 10.422245, lon: -75.550057 };

function isInCartagena({ lon, lat }: Coordinates) {
  return lon >= -75.62 && lon <= -75.48 && lat >= 10.35 && lat <= 10.46;
}

function isUsableReportPhoto(inspection: VisionInspection | null) {
  return Boolean(inspection && inspection.imageQuality !== 'insuficiente' &&
    !inspection.promptInjectionDetected && inspection.findings.some((item) => item.category === 'plastico'));
}

function AnalysisPhoto({ url, inspection }: { url: string; inspection: VisionInspection }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-tp-line bg-tp-white">
      <div className="relative mx-auto w-fit max-w-full overflow-hidden bg-tp-petrol">
        <img src={url} alt="Foto analizada con las zonas señaladas" className="block max-h-[460px] max-w-full" />
        {inspection.findings.filter((finding) => finding.category !== 'otro').map((finding, index) => (
          <div
            key={finding.id}
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-md border-2 ${finding.category === 'riesgo' ? 'border-tp-coral bg-tp-coral/10' : 'border-[#90e2b3] bg-[#90e2b3]/10'}`}
            style={{
              left: `${finding.x}%`, top: `${finding.y}%`,
              width: `${Math.min(finding.width, 100 - finding.x)}%`,
              height: `${Math.min(finding.height, 100 - finding.y)}%`,
            }}
          >
            <span className="absolute top-0 left-0 rounded-br bg-tp-petrol px-1.5 py-0.5 text-xs font-bold text-white">{index + 1}</span>
          </div>
        ))}
      </div>
      <figcaption className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold">{inspection.suggestedMaterial}</p>
          <TruthBadge kind={inspection.isSimulated ? 'simulated' : 'ai'} />
        </div>
        <p className="text-sm text-tp-muted">{inspection.stage1SceneSummary}</p>
        {inspection.findings.length > 0 && (
          <ol className="grid gap-2 text-sm sm:grid-cols-2">
            {inspection.findings.filter((finding) => finding.category !== 'otro').map((finding, index) => (
              <li key={finding.id} className="rounded-lg bg-tp-bg px-3 py-2">
                <span className="mr-2 font-bold text-tp-ocean">{index + 1}</span>{finding.label}
              </li>
            ))}
          </ol>
        )}
      </figcaption>
    </figure>
  );
}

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
  const { state } = useLocation();
  const draft = state?.reportDraft as
    | { coords: Coordinates; title: string; material: string; description: string }
    | undefined;
  const isDemo = isPresentation || import.meta.env.MODE === 'demo';
  const {
    currentRole,
    currentUser,
    reports,
    inspections,
    addReportPoint,
    saveVisionInspection,
    reviewVisionInspection,
  } = useDemoRepository();
  const { applyStage, zones } = useMapCamera();
  const { notify } = useToast();
  const aiProvider = useMemo(() => createAIProvider(), []);

  const [tab, setTab] = useState<VisionTab>(
    isPresentation || draft || currentRole === 'CIUDADANO' ? 'reporte' : 'escaner',
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanPhotoUrl, setScanPhotoUrl] = useState<string | null>(null);
  const [scanExample, setScanExample] = useState(false);
  const [reportExample, setReportExample] = useState(false);
  const [labExample, setLabExample] = useState(true);
  const [scanCoords, setScanCoords] = useState<Coordinates | null>(null);
  const [scanLocating, setScanLocating] = useState(false);
  const locationRequests = useRef({ scan: 0, report: 0 });
  const [, setScanFileName] = useState<string>('captura-campo.jpg');
  const [scanConsent, setScanConsent] = useState(false);
  const [scanHint, setScanHint] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanUploading, setScanUploading] = useState(false);
  const [scanResult, setScanResult] = useState<VisionInspection | null>(null);
  const [scanConfirmed, setScanConfirmed] = useState(false);

  const [lotMaterial, setLotMaterial] = useState('PET transparente');
  const [lotColor, setLotColor] = useState('Transparente');
  const [lotPresentation, setLotPresentation] = useState('En sacos compactados');
  const [lotCleanliness, setLotCleanliness] = useState<CleanlinessState>('limpio');
  const [lotWeightKg, setLotWeightKg] = useState<number>(0);
  const [aiSuggestedFields, setAiSuggestedFields] = useState(false);

  const [reportStep, setReportStep] = useState<1 | 2 | 3>(1);
  const [repPhotoUrl, setRepPhotoUrl] = useState<string | null>(null);
  const [repPhotoMeta, setRepPhotoMeta] = useState<string>('');
  const [repConsent, setRepConsent] = useState(false);
  const [repTitle, setRepTitle] = useState(draft?.title ?? '');
  const [repMaterial, setRepMaterial] = useState(draft?.material ?? 'Botellas PET transparentes');
  const [repDesc, setRepDesc] = useState(draft?.description ?? '');
  const [repCoords, setRepCoords] = useState<Coordinates | null>(
    draft?.coords && isInCartagena(draft.coords) ? draft.coords : null,
  );
  const [repApproximate, setRepApproximate] = useState(false);
  const [repManualCoords, setRepManualCoords] = useState('');
  const [repPhotoLoading, setRepPhotoLoading] = useState(false);
  const [repError, setRepError] = useState('');
  const [repLocating, setRepLocating] = useState(false);
  const [repCreatedCode, setRepCreatedCode] = useState<string | null>(null);
  const [repCreatedId, setRepCreatedId] = useState('');
  const [repAnalyzing, setRepAnalyzing] = useState(false);
  const [repInspection, setRepInspection] = useState<VisionInspection | null>(null);
  const repZone = repCoords ? findNearestZone(repCoords.lon, repCoords.lat, zones) : null;

  const [selectedInspectionId, setSelectedInspectionId] = useState<string>(
    inspections[0]?.id ?? '',
  );
  const [labZoom, setLabZoom] = useState<number>(1);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [labPhotoUrl, setLabPhotoUrl] = useState<string | null>(null);
  const [labHint, setLabHint] = useState('');
  const [labConsent, setLabConsent] = useState(false);
  const [labRunning, setLabRunning] = useState(false);
  const [labError, setLabError] = useState<string | null>(null);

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

  const releaseCamera = useCallback(() => {
    cameraRequestRef.current += 1;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stopCamera = useCallback(() => {
    releaseCamera();
    setCameraStarting(false);
    setCameraReady(false);
    setCameraActive(false);
  }, [releaseCamera]);

  useEffect(() => {
    stopCamera();
    setCameraError(null);
    return releaseCamera;
  }, [tab, reportStep, stopCamera, releaseCamera]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopCamera();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stopCamera]);

  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    const request = cameraRequestRef.current;
    video.srcObject = streamRef.current;
    void video.play().catch(() => {
      if (request !== cameraRequestRef.current) return;
      stopCamera();
      setCameraError('No se pudo mostrar la cámara. Puedes volver a intentarlo o subir una foto.');
    });
  }, [cameraActive, stopCamera]);

  useEffect(() => {
    setSelectedFindingId(null);
    setLabZoom(1);
    setReviewMaterial('');
    setReviewNotes('');
  }, [selectedInspectionId]);

  const startCamera = async () => {
    if (cameraStarting || cameraActive) return;
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('La cámara no está disponible en este navegador. Puedes subir una foto.');
      return;
    }
    const request = ++cameraRequestRef.current;
    setCameraStarting(true);
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      if (request !== cameraRequestRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          if (request !== cameraRequestRef.current) return;
          stopCamera();
          setCameraError('La cámara se desconectó. Puedes volver a abrirla o subir una foto.');
        }, { once: true });
      });
      setCameraActive(true);
    } catch (error) {
      if (request !== cameraRequestRef.current) return;
      setCameraError(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'No se concedió permiso para la cámara. Puedes cambiarlo en el navegador o subir una foto.'
          : 'No se pudo abrir la cámara. Comprueba si otra aplicación la está usando o sube una foto.',
      );
    } finally {
      if (request === cameraRequestRef.current) setCameraStarting(false);
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight || video.readyState < 2) return;
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', 0.82);
    if (tab === 'reporte') {
      setRepPhotoUrl(photo);
      setReportExample(false);
      setRepPhotoMeta('Foto tomada con la cámara');
      setRepInspection(null);
      setRepConsent(false);
      setRepError('');
    } else {
      setScanPhotoUrl(photo);
      setScanExample(false);
      setScanFileName(`camara-${Date.now()}.jpg`);
      setScanResult(null);
      setScanConfirmed(false);
      setScanConsent(false);
    }
    stopCamera();
    locatePhoto(tab === 'reporte' ? 'report' : 'scan');
  };

  const handleUploadScanPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    setScanUploading(true);
    try {
      const compressed = await validateAndCompressImage(file);
      resetPhotoLocation('scan');
      setScanPhotoUrl(compressed.dataUrl);
      setScanExample(false);
      setScanFileName(file.name);
      setScanResult(null);
      setScanConfirmed(false);
      setScanConsent(false);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Fotografía rechazada',
        description: err instanceof Error ? err.message : 'Archivo inválido.',
      });
    } finally {
      setScanUploading(false);
    }
  };

  const handleRunFastScan = async () => {
    if (!scanPhotoUrl) return;
    setScanLoading(true);
    try {
      const result = await createAIProvider(scanExample).analyzeImage({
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
  const handleUploadReportPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const fromCamera = e.currentTarget.hasAttribute('capture');
    e.target.value = '';
    if (!file) return;
    stopCamera();
    setRepPhotoLoading(true);
    resetPhotoLocation('report');
    setRepPhotoUrl(null);
    setRepInspection(null);
    setRepConsent(false);
    setRepError('');
    try {
      const c = await validateAndCompressImage(file);
      setRepPhotoUrl(c.dataUrl);
      setReportExample(false);
      setRepPhotoMeta(file.name);
      if (fromCamera) locatePhoto('report');
      else if (isPresentation && !draft?.coords) setReportLocation(CENTRO_DEMO, true);
    } catch (err) {
      setRepError(err instanceof Error ? err.message : 'No se pudo abrir la foto.');
    } finally {
      setRepPhotoLoading(false);
    }
  };

  const setReportLocation = (coords: Coordinates, approximate = false) => {
    setRepCoords(coords);
    setRepApproximate(approximate);
    setRepError('');
  };

  const resetPhotoLocation = (target: 'report' | 'scan') => {
    locationRequests.current[target]++;
    if (target === 'scan') {
      setScanCoords(null);
      setScanLocating(false);
    } else {
      setRepLocating(false);
      setRepCoords(draft?.coords && isInCartagena(draft.coords) ? draft.coords : null);
      setRepApproximate(false);
    }
  };

  const locatePhoto = (target: 'report' | 'scan', retry = false) => {
    if (!retry) resetPhotoLocation(target);
    const request = ++locationRequests.current[target];
    const setLocating = target === 'scan' ? setScanLocating : setRepLocating;
    if (target === 'report') setRepError('');
    if (!('geolocation' in navigator)) {
      if (target === 'report') setRepError('La ubicación automática no está disponible. Escribe las coordenadas o elige un sector.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (locationRequests.current[target] !== request) return;
        setLocating(false);
        const lon = Math.round(pos.coords.longitude * 1e6) / 1e6;
        const lat = Math.round(pos.coords.latitude * 1e6) / 1e6;
        if (target === 'scan') {
          setScanCoords({ lon, lat });
          return;
        }
        if (!isInCartagena({ lon, lat })) {
          setRepError('Tu ubicación actual está fuera del área del mapa. Indica dónde están los residuos en Cartagena.');
          return;
        }
        setReportLocation({ lon, lat });
      },
      (error) => {
        if (locationRequests.current[target] !== request) return;
        setLocating(false);
        if (target === 'scan') return;
        setRepError(
          error.code === 1
            ? 'Se bloqueó el permiso de ubicación. Actívalo o indica la ubicación manualmente.'
            : 'No pudimos obtener tu ubicación. Inténtalo otra vez o indícala manualmente.',
        );
      },
      { enableHighAccuracy: true, timeout: 7000 },
    );
  };

  const analyzeReportPhoto = async () => {
    if (repAnalyzing || !repPhotoUrl || !repConsent) return;
    setRepInspection(null);
    setRepError('');
    setRepAnalyzing(true);
    try {
      const result = await createAIProvider(reportExample).analyzeImage({
        imageDataUrl: repPhotoUrl,
        mode: 'deep_3_stage',
        consentAccepted: true,
      });
      setRepInspection(result);
      if (isUsableReportPhoto(result)) setRepMaterial(result.suggestedMaterial);
      if (!isUsableReportPhoto(result))
        setRepError('La foto no permite identificar plástico con claridad. Toma otra foto con buena luz.');
    } catch (err) {
      setRepError(err instanceof Error && !(err instanceof TypeError) && err.message.length < 180
        ? err.message : 'No pudimos analizar la foto. Intenta de nuevo. El reporte aún no se ha enviado.');
    } finally {
      setRepAnalyzing(false);
    }
  };

  const handleSubmitCitizenReport = async (openMap = false) => {
    if (repAnalyzing || repLocating || !repCoords || !repZone || !repPhotoUrl || !repConsent ||
      !repInspection || !isUsableReportPhoto(repInspection)) return;
    setRepError('');
    setRepAnalyzing(true);
    const inspection = repInspection;
    try {
      const created = await addReportPoint({
        title: repTitle || (isPresentation ? `Recolección · ${repZone.name}` : `Reporte en ${repZone.name}`),
        coords: repCoords,
        sectorId: repZone.id,
        zoneCategory: repZone.zoneCategory,
        declaredMaterial: repMaterial,
        description: repDesc || 'Acumulación de residuos plásticos reportada por ciudadanía.',
        mapStatus: inspection.requiresSpecializedReview ? 'urgente_riesgo' : 'pendiente',
        photoDataUrl: repPhotoUrl,
        photoConsent: true,
        aiInspectionId: inspection.id,
        aiMaterial: inspection.suggestedMaterial,
        aiSummary: inspection.stage1SceneSummary,
        aiRecommendation: inspection.stage3CriticalReview,
        aiSimulated: inspection.isSimulated,
      });
      if (!created) {
        setRepError('La foto se analizó, pero no se guardó el reporte. Revisa la conexión e inténtalo de nuevo.');
        return;
      }
      saveVisionInspection({ ...inspection, reportId: created.id });
      setSelectedInspectionId(inspection.id);
      setRepCreatedCode(created.code);
      setRepCreatedId(created.id);
      setReportStep(3);
      if (openMap) navigate('/mapa', { state: { focusPickup: created.id } });
      else notify({ tone: 'success', title: `Reporte ${created.code} enviado para revisión` });
    } catch {
      setRepError('No se pudo guardar el reporte. Intenta de nuevo.');
    } finally {
      setRepAnalyzing(false);
    }
  };

  const activeInspection =
    inspections.find((i) => i.id === selectedInspectionId) ?? inspections[0] ?? null;

  const handleRunDeepLab = async () => {
    const photo = labPhotoUrl ?? buildDemoSamplePhoto(labHint || 'PET costero', '#E58A56');
    setLabPhotoUrl(photo);
    setLabError(null);
    setLabRunning(true);
    try {
      const res = await createAIProvider(labExample).analyzeImage({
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
          : 'Consulta los hallazgos y revisa las sugerencias.',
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
          'No se pudo guardar la revisión. Vuelve a abrir la inspección e inténtalo de nuevo.',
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
        title={isPresentation ? 'Reconoce el plástico y ubica la recolección' : 'Escáner Inteligente, Reportes y Laboratorio Visual'}
        description="Identifica materiales en una foto, reporta un punto de acumulación o revisa una inspección."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <TruthBadge
              kind={aiProvider.modeName === 'live_backend' ? 'verified' : 'ai'}
              label={
                aiProvider.modeName === 'live_backend'
                  ? 'Análisis visual disponible'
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
          {tab === 'escaner' && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-2xl border border-tp-line bg-[#0d2224] text-tp-bg">
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    {cameraActive ? (
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        onPlaying={() => setCameraReady(true)}
                        aria-label="Vista previa de la cámara"
                        className="h-full w-full object-contain"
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
                          opción de clasificar manualmente.
                        </p>
                      </div>
                    )}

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
                            disabled={!cameraReady || scanLoading || scanUploading}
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
                          disabled={cameraStarting || scanLoading || scanUploading}
                          onClick={startCamera}
                        >
                          {cameraStarting ? 'Abriendo cámara…' : 'Abrir cámara'}
                        </Button>
                      )}

                      <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-medium text-tp-bg hover:bg-white/15">
                        <Upload className="h-4 w-4" />
                        Subir foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={scanLoading || scanUploading}
                          className="hidden"
                          onChange={handleUploadScanPhoto}
                        />
                      </label>

                      <button
                        type="button"
                        disabled={scanLoading || scanUploading}
                        onClick={() => {
                          stopCamera();
                          resetPhotoLocation('scan');
                          setScanPhotoUrl(buildDemoSamplePhoto('PET Bocagrande', '#E58A56'));
                          setScanExample(true);
                          setScanFileName('muestra-pet-bocagrande.jpg');
                          setScanResult(null);
                          setScanConfirmed(false);
                          setScanConsent(false);
                        }}
                        className="min-h-11 cursor-pointer rounded-xl border border-white/15 px-3 text-xs font-medium text-tp-ice transition-all hover:bg-white/10 active:scale-[0.98]"
                      >
                        Usar foto demo
                      </button>
                    </div>

                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!scanPhotoUrl || !scanConsent || scanLoading || scanUploading || cameraActive || cameraStarting}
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
                {scanPhotoUrl && (
                  <p className="rounded-xl bg-tp-bg p-3 text-sm text-tp-muted">
                    {scanLocating ? 'Buscando ubicación de la captura…' : scanCoords
                      ? <a href={directionsTo(scanCoords)} target="_blank" rel="noreferrer" className="text-tp-ocean underline">Ver ubicación de la captura · {formatCoordsLabel(scanCoords)}</a>
                      : 'La ubicación de la captura no está disponible.'}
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
                      {isPresentation && !scanExample ? 'Autorizo el envío de la foto a Gemini para su análisis, sin datos personales.' : 'Autorizo el análisis visual de esta fotografía (sin datos personales).'}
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

                {scanResult && (
                  <Card tone="estimated" className="space-y-3">
                    {scanPhotoUrl && <AnalysisPhoto url={scanPhotoUrl} inspection={scanResult} />}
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
                      {isUsableReportPhoto(scanResult) && scanPhotoUrl && (
                        <Button size="sm" variant="primary" disabled={scanLocating || scanLoading || !scanConsent} onClick={() => {
                          const gps = scanCoords && isInCartagena(scanCoords) ? scanCoords : null;
                          resetPhotoLocation('report');
                          if (gps) setReportLocation(gps);
                          else if (isPresentation && !draft?.coords) setReportLocation(CENTRO_DEMO, true);
                          setReportExample(scanExample);
                          setRepPhotoUrl(scanPhotoUrl);
                          setRepPhotoMeta('Fotografía del escáner');
                          setRepConsent(true);
                          setRepInspection(scanResult);
                          setRepMaterial(scanResult.suggestedMaterial);
                          setRepError('');
                          setReportStep(2);
                          setTab('reporte');
                        }}>Marcar punto de recolección</Button>
                      )}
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
                    Paso {reportStep} de 3
                  </span>
                </div>
                {repError && (
                  <p role="alert" className="rounded-xl bg-tp-sand p-3 text-sm text-tp-ink">
                    {repError}
                  </p>
                )}

                {reportStep === 1 && (
                  <div className="space-y-4">
                    <h2 className="text-base font-bold text-tp-ink">
                      Paso 1 · Fotografía y descripción del punto
                    </h2>
                    <p className="text-sm text-tp-muted">
                      {isPresentation
                        ? 'Sube una foto para analizarla con Gemini. El punto de recolección de ejemplo está en el Centro Histórico y el acopio en Chambacú. Puedes cambiar la ubicación o tomar una foto con GPS.'
                        : 'Toma una foto clara de los residuos. Al capturar se solicitará tu ubicación. Luego podrás ver el análisis y confirmar dónde está el material.'}
                    </p>
                    {cameraActive && (
                      <div className="overflow-hidden rounded-xl border border-tp-line bg-tp-petrol">
                        <video
                          ref={videoRef}
                          playsInline
                          muted
                          onPlaying={() => setCameraReady(true)}
                          aria-label="Vista previa de la cámara"
                          className="max-h-72 min-h-36 w-full object-contain"
                        />
                        <p className="px-3 py-2 text-xs text-tp-ice">
                          Centra los residuos dentro de la imagen antes de tomar la foto.
                        </p>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      {cameraActive ? (
                        <Button
                          variant="primary"
                          disabled={!cameraReady}
                          icon={<Camera className="h-4 w-4" />}
                          onClick={captureFromCamera}
                        >
                          Tomar foto
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          disabled={cameraStarting || repPhotoLoading || repAnalyzing}
                          icon={<Camera className="h-4 w-4" />}
                          onClick={() => void startCamera()}
                        >
                          {cameraStarting ? 'Abriendo cámara…' : repPhotoUrl ? 'Volver a abrir cámara' : 'Abrir cámara'}
                        </Button>
                      )}
                      {(cameraActive || cameraStarting) && (
                        <Button variant="secondary" onClick={stopCamera}>Cerrar cámara</Button>
                      )}
                      <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-tp-line bg-tp-bg px-4 text-sm font-medium text-tp-ink hover:bg-tp-ice focus-within:outline-2 focus-within:outline-tp-ocean">
                        <Upload className="h-4 w-4 text-tp-ocean" />
                        Subir foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={repPhotoLoading || repAnalyzing}
                          className="sr-only"
                          onChange={handleUploadReportPhoto}
                        />
                      </label>
                      {isDemo && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={repPhotoLoading || repAnalyzing}
                          onClick={() => {
                            stopCamera();
                            setRepPhotoUrl(buildDemoSamplePhoto('Reporte Playa', '#397D9B'));
                            resetPhotoLocation('report');
                            if (isPresentation && !draft?.coords) setReportLocation(CENTRO_DEMO, true);
                            setReportExample(true);
                            setRepPhotoMeta('Foto de ejemplo');
                            setRepInspection(null);
                            setRepConsent(false);
                            setRepError('');
                          }}
                        >
                          Usar foto de ejemplo
                        </Button>
                      )}
                    </div>
                    {cameraError && (
                      <p role="alert" className="rounded-xl bg-tp-sand p-3 text-sm text-tp-ink">
                        {cameraError}
                      </p>
                    )}
                    {!cameraActive && !cameraStarting && (
                      <label className="inline-flex cursor-pointer text-sm text-tp-ocean underline underline-offset-4 focus-within:outline-2 focus-within:outline-tp-ocean md:hidden">
                        Usar la cámara del teléfono
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          capture="environment"
                          disabled={repPhotoLoading || repAnalyzing}
                          className="sr-only"
                          onChange={handleUploadReportPhoto}
                        />
                      </label>
                    )}
                    {repPhotoLoading && <p role="status" className="text-sm text-tp-muted">Preparando foto…</p>}

                    {repPhotoUrl && !cameraActive && !repInspection && (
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
                    {repPhotoUrl && repInspection && !cameraActive && (
                      <AnalysisPhoto url={repPhotoUrl} inspection={repInspection} />
                    )}
                    {(repCoords || repLocating) && (
                      <p className="rounded-lg bg-tp-bg p-2 text-xs text-tp-petrol" aria-live="polite">
                        {repLocating ? 'Buscando ubicación de la foto…' : repCoords && (
                          <a href={directionsTo(repCoords)} target="_blank" rel="noreferrer" className="underline">
                            {repApproximate ? 'Punto de referencia' : repCoords === draft?.coords ? 'Punto marcado' : 'Ubicación capturada'} · {repZone?.name ?? 'Cartagena'} · {formatCoordsLabel(repCoords)}
                          </a>
                        )}
                      </p>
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
                          {!MATERIAL_CATALOG.some((item) => item.label === repMaterial) && (
                            <option value={repMaterial}>{repMaterial}</option>
                          )}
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
                        disabled={repAnalyzing}
                        onChange={(e) => setRepConsent(e.target.checked)}
                        className="h-4 w-4 accent-tp-ocean"
                      />
                      <span>
                        Autorizo el análisis visual asistido por IA sobre esta foto (sin rostros ni
                        datos personales).
                        {isPresentation && (reportExample ? ' La muestra usa un resultado simulado.' : ' La foto se enviará a Gemini. La ubicación se queda en esta pestaña.')}
                      </span>
                    </label>

                    <div className="flex flex-wrap justify-end gap-2">
                      {isPresentation && isUsableReportPhoto(repInspection) && repCoords && (
                        <Button variant="primary" icon={<MapPin className="h-4 w-4" />}
                          disabled={!repZone || !repConsent || repLocating || repAnalyzing || cameraActive || cameraStarting}
                          onClick={() => void handleSubmitCitizenReport(true)}>
                          Marcar recolección y acopio
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        icon={<ScanLine className="h-4 w-4" />}
                        disabled={cameraActive || cameraStarting || repPhotoLoading || repAnalyzing || !repPhotoUrl || !repConsent}
                        onClick={() => void analyzeReportPhoto()}
                      >
                        {repAnalyzing ? 'Analizando foto…' : 'Analizar foto'}
                      </Button>
                      <Button
                        variant="primary"
                        disabled={cameraActive || cameraStarting || repPhotoLoading || repAnalyzing || !repPhotoUrl || !repConsent || !isUsableReportPhoto(repInspection)}
                        onClick={() => { setRepError(''); setReportStep(2); }}
                      >
                        {isPresentation && repCoords ? 'Cambiar ubicación' : 'Continuar a ubicación'}
                      </Button>
                    </div>
                  </div>
                )}

                {reportStep === 2 && (
                  <div className="space-y-4">
                    <h2 className="text-base font-bold text-tp-ink">
                      Paso 2 · Ubicación en Cartagena
                    </h2>
                    <p className="text-sm text-tp-muted">
                      Si estás junto a los residuos, usa tu ubicación. Si estás en otro lugar, indica dónde están.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        icon={<LocateFixed className="h-4 w-4 text-tp-ocean" />}
                        disabled={repLocating || repAnalyzing}
                        onClick={() => locatePhoto('report', true)}
                      >
                        {repLocating ? 'Localizando GPS...' : 'Usar mi ubicación GPS'}
                      </Button>
                      {draft?.coords && isInCartagena(draft.coords) && (
                        <Button variant="secondary" disabled={repLocating || repAnalyzing} onClick={() => setReportLocation(draft.coords!)}>
                          Usar el punto marcado en el mapa
                        </Button>
                      )}
                      <span aria-live="polite" className="rounded-lg bg-tp-bg px-3 py-2 text-xs text-tp-petrol">
                        {repCoords
                          ? `${repApproximate ? 'Ubicación aproximada' : 'Ubicación seleccionada'} · ${formatCoordsLabel(repCoords)}`
                          : 'Todavía no has indicado una ubicación.'}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <label htmlFor="report-sector" className="mb-1 block font-medium text-tp-muted">
                          Ubicación aproximada por sector
                        </label>
                        <select
                          id="report-sector"
                          disabled={repLocating || repAnalyzing}
                          value={repZone?.id ?? ''}
                          onChange={(e) => {
                            const z = zones.find((x) => x.id === e.target.value);
                            if (z) setReportLocation({ lon: z.center[0], lat: z.center[1] }, true);
                          }}
                          className="min-h-12 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                        >
                          <option value="" disabled>Selecciona un sector</option>
                          {zones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name} ({z.categoryLabel})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="report-coordinates" className="mb-1 block font-medium text-tp-muted">
                          Coordenadas del punto
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            id="report-coordinates"
                            value={repManualCoords}
                            onChange={(e) => setRepManualCoords(e.target.value)}
                            disabled={repLocating || repAnalyzing}
                            placeholder="10.406583, -75.553918"
                            className="min-h-12 min-w-40 flex-1 rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                          />
                          <Button
                            variant="secondary"
                            disabled={!repManualCoords.trim() || repLocating || repAnalyzing}
                            onClick={() => {
                              const coords = parseCoordinatesInput(repManualCoords);
                              if (coords && isInCartagena(coords)) setReportLocation(coords);
                              else setRepError('Escribe una latitud y longitud válidas dentro del área del mapa de Cartagena.');
                            }}
                          >
                            Usar coordenadas
                          </Button>
                        </div>
                      </div>
                    </div>

                    {repCoords && !repZone && (
                      <p role="status" className="text-sm text-tp-muted">
                        Esperando los sectores del mapa. Si no cargan, recarga la página.
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-2">
                      <Button variant="ghost" disabled={repAnalyzing || repLocating} onClick={() => setReportStep(1)}>
                        Volver
                      </Button>
                      <Button
                        variant="accent"
                        disabled={repAnalyzing || repLocating || !repCoords || !repZone}
                        onClick={() => void handleSubmitCitizenReport(isPresentation)}
                      >
                        {repAnalyzing
                          ? 'Guardando reporte…'
                          : isPresentation ? 'Marcar recolección y acopio' : 'Enviar reporte'}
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
                      Tu reporte está pendiente de revisión
                    </h2>
                    <p className="mx-auto max-w-md text-sm text-tp-muted">
                      Código asignado:{' '}
                      <strong className="tp-num text-tp-petrol">{repCreatedCode}</strong>. La revisión
                      de la foto ayuda a detectar reportes dudosos. Los kilos se registran cuando
                      se verifica un lote real.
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
                        state={{ focusPickup: repCreatedId }}
                      >
                        Ver ubicación en el mapa
                      </ButtonLink>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setReportStep(1);
                          setRepTitle('');
                          setRepDesc('');
                          setRepPhotoUrl(null);
                          setRepInspection(null);
                          setRepConsent(false);
                          setRepCoords(null);
                          setRepManualCoords('');
                          setRepApproximate(false);
                        }}
                      >
                        Crear otro reporte
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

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
                            state={{ focusPickup: rep.id }}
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
                          setLabExample(false);
                          setLabConsent(false);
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
                    {isPresentation && !labExample ? 'Autorizo el envío de esta foto a Gemini para su análisis' : 'Consentimiento IA'}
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
