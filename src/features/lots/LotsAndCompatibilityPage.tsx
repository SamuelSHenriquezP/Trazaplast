import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Layers,
  Lock,
  PackageCheck,
  Plus,
  QrCode,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/Badge';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useToast } from '@/components/ToastProvider';
import { TruthBadge } from '@/components/TruthBadge';
import {
  evaluateConsolidationCompatibility,
  evaluateLotCompatibility,
  type CriterionStatus,
} from '@/domain/compatibility/compatibilityEngine';
import { calculateThreePillarsSummary } from '@/domain/economics/economics';
import { sectorPublicName } from '@/domain/passport/publicPassport';
import { useMapCamera } from '@/features/map/MapCameraContext';
import { ZERO_PADDING } from '@/features/map/mapConstants';
import { formatCop, formatKg } from '@/lib/format';
import { DURATION, EASE_EDITORIAL, LAYOUT_IDS, pageTransition } from '@/lib/motion';
import { generateDeliveryReceiptPdf } from '@/lib/pdfReceipt';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import { MATERIAL_CATALOG, type CleanlinessState } from '@/types/domain';

type LotsTab = 'lotes' | 'consolidacion' | 'compatibilidad' | 'gestor';

function statusBadgeTone(status: CriterionStatus): 'success' | 'risk' | 'warning' {
  if (status === 'cumple') return 'success';
  if (status === 'no_cumple') return 'risk';
  return 'warning';
}

function statusLabel(status: CriterionStatus): string {
  if (status === 'cumple') return 'Cumple';
  if (status === 'no_cumple') return 'No cumple';
  return 'Pendiente verificación';
}

export function LotsAndCompatibilityPage() {
  const {
    currentRole,
    currentUser,
    buyerRequests,
    opportunities,
    lots,
    consolidations,
    reservations,
    deliveries,
    updateOperationStatus,
    simulateOpportunityRecovery,
    createLot,
    addLotEvidence,
    verifyLotByManager,
    createConsolidation,
    reserveAtomic,
    isDemoMode,
    confirmDeliveryReception,
    requestDeliveryCorrection,
    rejectDelivery,
    confirmUtilization,
  } = useDemoRepository();
  const { applyStage, zones } = useMapCamera();
  const { notify } = useToast();

  const [tab, setTab] = useState<LotsTab>(currentRole === 'GESTOR' ? 'gestor' : 'lotes');

  // Nuevo lote
  const [newMatId, setNewMatId] = useState('pet_clear_bottle');
  const [newColor, setNewColor] = useState('Transparente');
  const [newWeightKg, setNewWeightKg] = useState(25);
  const [newClean, setNewClean] = useState<CleanlinessState>('limpio');
  const [newSectorId, setNewSectorId] = useState('bocagrande');

  // Consolidación
  const [consReqId, setConsReqId] = useState<string>(buyerRequests[0]?.id ?? '');
  const [consSelectedLotIds, setConsSelectedLotIds] = useState<string[]>([]);

  // Compatibilidad
  const [compatTargetType, setCompatTargetType] = useState<'lot' | 'consolidation'>('lot');
  const [compatLotId, setCompatLotId] = useState<string>(lots[0]?.id ?? '');
  const [compatConsId, setCompatConsId] = useState<string>(consolidations[0]?.id ?? '');
  const [compatReqId, setCompatReqId] = useState<string>(buyerRequests[0]?.id ?? '');

  // Gestor: verificación de lote
  const [verifyLotId, setVerifyLotId] = useState<string>(lots[0]?.id ?? '');
  const [verifyWeightKg, setVerifyWeightKg] = useState<number>(lots[0]?.declaredWeightKg ?? 40);
  const [verifyClean, setVerifyClean] = useState<CleanlinessState>(
    lots[0]?.verifiedCleanliness ?? lots[0]?.cleanliness ?? 'limpio',
  );
  const [verifyNote, setVerifyNote] = useState<string>('');
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  // Gestor: recepción, corrección/rechazo y aprovechamiento
  const [receiverDocsVerified, setReceiverDocsVerified] = useState<boolean>(isDemoMode);
  const [receivedKgMap, setReceivedKgMap] = useState<Record<string, number>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [utilEvidenceMap, setUtilEvidenceMap] = useState<
    Record<string, { fileName: string; dataUrl?: string }>
  >({});

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.readAsDataURL(file);
    });

  useEffect(() => {
    applyStage({
      mode: 'veiled',
      padding: ZERO_PADDING,
      interaction: 'none',
      drift: false,
    });
  }, [applyStage]);

  // Reconciliar selecciones cuando las colecciones se actualizan (p. ej. modo Firebase o nuevas creaciones)
  useEffect(() => {
    if (buyerRequests.length > 0) {
      if (!buyerRequests.some((r) => r.id === consReqId)) setConsReqId(buyerRequests[0]!.id);
      if (!buyerRequests.some((r) => r.id === compatReqId)) setCompatReqId(buyerRequests[0]!.id);
    }
  }, [buyerRequests, consReqId, compatReqId]);

  useEffect(() => {
    if (lots.length > 0) {
      if (!lots.some((l) => l.id === compatLotId)) setCompatLotId(lots[0]!.id);
      if (!lots.some((l) => l.id === verifyLotId)) {
        const first = lots[0]!;
        setVerifyLotId(first.id);
        setVerifyWeightKg(first.verifiedWeightKg ?? first.declaredWeightKg);
        setVerifyClean(first.verifiedCleanliness ?? first.cleanliness ?? 'limpio');
      }
    }
  }, [lots, compatLotId, verifyLotId]);

  useEffect(() => {
    if (consolidations.length > 0 && !consolidations.some((c) => c.id === compatConsId)) {
      setCompatConsId(consolidations[0]!.id);
    }
  }, [consolidations, compatConsId]);

  const availableLotsForCons = useMemo(
    () => lots.filter((l) => l.status === 'disponible'),
    [lots],
  );

  // Limpiar lotes seleccionados que ya no estén disponibles
  useEffect(() => {
    const availIds = new Set(availableLotsForCons.map((l) => l.id));
    setConsSelectedLotIds((prev) => {
      const next = prev.filter((id) => availIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [availableLotsForCons]);

  const activeCompatReq =
    buyerRequests.find((r) => r.id === compatReqId) ?? buyerRequests[0] ?? null;
  const activeCompatLot = lots.find((l) => l.id === compatLotId) ?? lots[0] ?? null;
  const activeCompatCons =
    consolidations.find((c) => c.id === compatConsId) ?? consolidations[0] ?? null;

  const lotCompatReport = useMemo(() => {
    if (!activeCompatLot || !activeCompatReq) return null;
    return evaluateLotCompatibility(activeCompatLot, activeCompatReq);
  }, [activeCompatLot, activeCompatReq]);

  const consCompatReport = useMemo(() => {
    if (!activeCompatCons || !activeCompatReq) return null;
    return evaluateConsolidationCompatibility(activeCompatCons, lots, activeCompatReq);
  }, [activeCompatCons, lots, activeCompatReq]);

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    const mat = MATERIAL_CATALOG.find((m) => m.id === newMatId) ?? MATERIAL_CATALOG[0]!;
    const zone = zones.find((z) => z.id === newSectorId) ?? zones[0];
    const created = await createLot({
      sectorId: zone?.id ?? 'bocagrande',
      zoneCategory: zone?.zoneCategory ?? 'playa',
      coords: {
        lon: zone?.center[0] ?? -75.5539,
        lat: zone?.center[1] ?? 10.4066,
      },
      materialCatalogId: mat.id,
      declaredMaterial: mat.label,
      color: newColor,
      cleanliness: newClean,
      declaredWeightKg: newWeightKg,
      evidenceFileName: isDemoMode ? `evidencia-lote-${Date.now()}.jpg` : undefined,
    });
    if (!created) return failed();
    setCompatLotId(created.id);
    setVerifyLotId(created.id);
    setVerifyWeightKg(created.declaredWeightKg);
    setVerifyClean(created.cleanliness ?? 'limpio');
    notify({
      tone: 'success',
      title: `Lote ${created.code} registrado`,
      description: `${formatKg(created.declaredWeightKg)} declarados. Pasaporte QR generado.`,
    });
  };

  const handleCreateConsolidation = async () => {
    const effectiveReqId = consReqId || buyerRequests[0]?.id || '';
    if (!effectiveReqId || consSelectedLotIds.length < 2) {
      notify({
        tone: 'warning',
        title: 'Selecciona al menos 2 lotes disponibles',
        description: 'La consolidación agrupa lotes individuales para alcanzar el mínimo industrial.',
      });
      return;
    }
    const created = await createConsolidation({
      buyerRequestId: effectiveReqId,
      lotIds: consSelectedLotIds,
    });
    if (created) {
      setConsSelectedLotIds([]);
      setCompatTargetType('consolidation');
      setCompatConsId(created.id);
      setCompatReqId(effectiveReqId);
      notify({
        tone: 'success',
        title: `Consolidado ${created.code} creado`,
        description: `${created.lotIds.length} lotes agrupados (${formatKg(created.totalDeclaredKg)} totales).`,
      });
    } else {
      notify({
        tone: 'warning',
        title: 'No se pudo crear el consolidado',
        description: 'Verifica que al menos 2 lotes seleccionados sigan en estado disponible.',
      });
    }
  };

  const failed = () => {
    notify({tone:'error', title:'No se guardó la operación', description:'Revisa tus permisos, los pesos y el estado actual de los lotes e inténtalo de nuevo.'});
  };

  const handleReserveAndSchedule = async () => {
    if (!activeCompatReq) return;
    const lot = compatTargetType === 'lot' ? activeCompatLot : null;
    const cons = compatTargetType === 'consolidation' ? activeCompatCons : null;
    if (!lot && !cons) return;
    const members = lot ? [lot] : lots.filter(l => cons?.lotIds.includes(l.id));
    const states = members.map(l=>l.verifiedCleanliness ?? l.cleanliness);
    const materialState: CleanlinessState = states.includes('contaminado') ? 'contaminado' :
      states.includes('requiere_limpieza') ? 'requiere_limpieza' : 'limpio';
    const res = await reserveAtomic({
      buyerRequestId:activeCompatReq.id, lotId:lot?.id, consolidationId:cons?.id,
    }, {
      receiverName: isDemoMode ? 'Carlos Mendoza' : activeCompatReq.deliveryPoint.name,
      receiverOrganization: isDemoMode ? 'EcoGestor Cartagena S.A.S.' : activeCompatReq.buyerName,
      receiverDocsVerified, materialState,
      dispatchedKg:members.reduce((sum,l)=>sum+(l.verifiedWeightKg ?? l.declaredWeightKg),0),
      observations:'Despacho de ' + (lot?.code ?? cons?.code),
      evidence: isDemoMode ? {
        kind:'entrega', label:'Despacho de demostración', fileName:'despacho-' + (lot?.code ?? cons?.code) + '.jpg',
        uploadedBy:currentUser.displayName,
      } : undefined,
    });
    if (!res.ok || !res.delivery) {
      notify({tone:'error',title:'Reserva bloqueada',description:res.error});
      return;
    }
    notify({tone:'success',title:'Reserva ' + res.reservation?.code + ' y entrega ' + res.delivery.code + ' creadas',
      description:'El gestor ambiental ya puede confirmar la recepción.'});
    setTab('gestor');
  };

  const handleVerifyLot = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = lots.find((l) => l.id === verifyLotId) ?? lots[0];
    if (!target) {
      notify({
        tone: 'warning',
        title: 'No hay lotes registrados',
        description: 'Registra primero un lote para poder verificarlo en báscula.',
      });
      return;
    }
    const safeWeight = Number.isFinite(verifyWeightKg) && verifyWeightKg > 0 ? verifyWeightKg : target.declaredWeightKg;
    if (!await verifyLotByManager({
      lotId: target.id,
      verifiedMaterial: target.declaredMaterial,
      verifiedWeightKg: safeWeight,
      verifiedCleanliness: verifyClean,
      clearRiskFlag: true,
      note: verifyNote,
    })) return failed();
    setVerifyNote('');
    notify({
      tone: 'success',
      title: `Lote ${target.code} verificado por gestor`,
      description: `Peso verificado en báscula: ${formatKg(safeWeight)}. Ya puedes evaluarlo en Compatibilidad.`,
    });
  };

  return (
    <motion.div
      {...pageTransition}
      className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8"
    >
      <PageHeader
        eyebrow="Trazabilidad verificable · Fases 3 y 4"
        title="Operaciones, Lotes, Compatibilidad y Panel del Gestor"
        description="Registra y consolida lotes, evalúa compatibilidad determinista sin IA probabilística, reserva atómicamente y genera constancias PDF + QR."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink to="/pasaporte" variant="secondary" size="sm" icon={<QrCode className="h-4 w-4" />}>
              Pasaportes QR
            </ButtonLink>
            <ButtonLink to="/impacto" variant="primary" size="sm" icon={<FileText className="h-4 w-4" />}>
              Ver Impacto
            </ButtonLink>
          </div>
        }
      />

      <SegmentedControl
        ariaLabel="Módulos de lotes y gestor"
        layoutId={LAYOUT_IDS.panelTabs}
        value={tab}
        onChange={(v) => setTab(v as LotsTab)}
        options={[
          { value: 'lotes', label: `Lotes y Operaciones (${lots.length})` },
          { value: 'consolidacion', label: `Consolidación (${consolidations.length})` },
          { value: 'compatibilidad', label: 'Compatibilidad Inteligente' },
          { value: 'gestor', label: `Panel Gestor y Entregas (${deliveries.length})` },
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
      {/* TAB 1: OPERACIONES Y LOTES */}
      {tab === 'lotes' && (
        <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <div className="space-y-4">
            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-tp-ink">
                <Plus className="h-4 w-4 text-tp-ocean" />
                Registrar nuevo lote trazable
              </h2>
              <form onSubmit={handleCreateLot} className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Material (catálogo)</label>
                  <select
                    value={newMatId}
                    onChange={(e) => {
                      setNewMatId(e.target.value);
                      const m = MATERIAL_CATALOG.find((x) => x.id === e.target.value);
                      if (m) setNewColor(m.defaultColor);
                    }}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  >
                    {MATERIAL_CATALOG.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">Color</label>
                    <input
                      type="text"
                      value={newColor}
                      onChange={(e) => setNewColor(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">Peso declarado (kg)</label>
                    <input
                      type="number"
                      min={1}
                      step={0.5}
                      value={newWeightKg}
                      onChange={(e) => setNewWeightKg(Number(e.target.value))}
                      className="tp-num min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">Limpieza</label>
                    <select
                      value={newClean}
                      onChange={(e) => setNewClean(e.target.value as CleanlinessState)}
                      className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                    >
                      <option value="limpio">Limpio</option>
                      <option value="requiere_limpieza">Requiere limpieza</option>
                      <option value="contaminado">Contaminado</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">Sector</label>
                    <select
                      value={newSectorId}
                      onChange={(e) => setNewSectorId(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<Layers className="h-4 w-4" />}>
                  Crear lote con código y QR
                </Button>
              </form>
            </Card>

            {/* Operaciones activas */}
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-tp-ink">
                Operaciones de recuperación ({opportunities.length})
              </h3>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
                {opportunities.map((op) => (
                  <div key={op.id} className="rounded-xl border border-tp-line bg-tp-bg/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tp-num font-bold text-tp-petrol">{op.code}</span>
                      <Badge tone={op.status === 'completada' ? 'success' : 'info'}>
                        {op.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="mt-0.5 font-medium text-tp-ink">{op.title}</p>
                    <p className="tp-num text-[11px] text-tp-muted">
                      {formatKg(op.estimatedKg)} · {sectorPublicName(op.sectorId)}
                    </p>
                    {op.status !== 'completada' && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {op.status === 'disponible' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {if (!await updateOperationStatus(op.id, 'en_proceso')) failed();}}
                          >
                            Iniciar recolección
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={async () => {
                            const { createdLot } = await simulateOpportunityRecovery(op.id);
                            if (!createdLot) return failed();
                            if (createdLot) {
                              notify({
                                tone: 'success',
                                title: `Operación cerrada · Lote ${createdLot.code}`,
                              });
                            }
                          }}
                        >
                          Cerrar y generar lote
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Lista de Lotes con separación declarados vs verificados */}
          <div className="space-y-3">
            {lots.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="Sin lotes registrados"
                description="Crea un lote individual o cierra una operación de recuperación."
              />
            ) : (
              lots.map((lot) => {
                const isVerified = typeof lot.verifiedWeightKg === 'number';
                return (
                  <Card key={lot.id} tone={isVerified ? 'verified' : 'default'}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tp-num rounded-md bg-tp-petrol px-2 py-0.5 text-xs font-bold text-tp-bg">
                            {lot.code}
                          </span>
                          <Badge tone={lot.status === 'aprovechamiento_confirmado' ? 'success' : 'info'}>
                            {lot.status.replace(/_/g, ' ')}
                          </Badge>
                          <TruthBadge
                            kind={isVerified ? 'verified' : 'declared'}
                            label={isVerified ? 'Verificado por gestor' : 'Declarado'}
                          />
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-tp-ink">
                          {lot.verifiedMaterial ?? lot.declaredMaterial} · {lot.color}
                        </h3>
                        <p className="text-xs text-tp-muted">
                          {sectorPublicName(lot.sectorId)} · Responsable: {lot.responsibleName}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <ButtonLink
                          to={`/pasaporte/${lot.publicToken}`}
                          size="sm"
                          variant="secondary"
                          icon={<QrCode className="h-3.5 w-3.5" />}
                        >
                          Pasaporte QR
                        </ButtonLink>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setCompatTargetType('lot');
                            setCompatLotId(lot.id);
                            setTab('compatibilidad');
                          }}
                        >
                          Compatibilidad
                        </Button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2 rounded-xl border border-tp-line bg-tp-white/90 p-3 text-xs sm:grid-cols-4">
                      <div>
                        <p className="text-tp-muted">Peso declarado</p>
                        <p className="tp-num font-bold text-tp-ink">{formatKg(lot.declaredWeightKg)}</p>
                      </div>
                      <div>
                        <p className="text-tp-muted">Peso verificado</p>
                        <p className="tp-num font-bold text-tp-success">
                          {typeof lot.verifiedWeightKg === 'number'
                            ? formatKg(lot.verifiedWeightKg)
                            : 'Pendiente báscula'}
                        </p>
                      </div>
                      <div>
                        <p className="text-tp-muted">Limpieza</p>
                        <p className="font-medium text-tp-ink capitalize">
                          {(lot.verifiedCleanliness ?? lot.cleanliness ?? 'sin registrar').replace('_', ' ')}
                        </p>
                      </div>
                      <div>
                        <p className="text-tp-muted">Evidencias</p>
                        <p className="tp-num font-medium text-tp-ink">
                          {lot.evidence?.length ?? 0} foto(s)
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-tp-muted">
                        Último evento: {lot.events?.[lot.events.length - 1]?.title ?? 'Lote creado'}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer font-medium text-tp-ocean hover:underline">
                          + Subir evidencia
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              try {
                                const dataUrl = await readFileAsDataUrl(file);
                                if(!await addLotEvidence(lot.id, {
                                  kind: 'lote',
                                  label: 'Evidencia de acopio',
                                  fileName: file.name,
                                  dataUrl,
                                  uploadedBy: currentUser.displayName,
                                })) {notify({tone:'error',title:'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.'});return;}
                                notify({
                                  tone: 'info',
                                  title: `Evidencia "${file.name}" adjuntada a ${lot.code}`,
                                });
                              } catch (err) {
                                notify({
                                  tone: 'error',
                                  title: 'Error al leer archivo',
                                  description: err instanceof Error ? err.message : 'Intenta con otra imagen o PDF.',
                                });
                              }
                            }}
                          />
                        </label>
                        {!isVerified && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifyLotId(lot.id);
                              setVerifyWeightKg(lot.verifiedWeightKg ?? lot.declaredWeightKg);
                              setVerifyClean(lot.verifiedCleanliness ?? lot.cleanliness ?? 'limpio');
                              setTab('gestor');
                            }}
                            className="cursor-pointer font-medium text-tp-petrol hover:underline"
                          >
                            Verificar en Panel Gestor →
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CONSOLIDACIÓN DE LOTES */}
      {tab === 'consolidacion' && (
        <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          <Card className="space-y-4 text-xs">
            <h2 className="text-sm font-bold text-tp-ink">Agrupar lotes compatibles</h2>
            <p className="text-tp-muted">
              Permite que varios recuperadores sumen sus lotes bajo una misma solicitud industrial para cumplir el peso mínimo (`minBatchKg`), conservando la participación proporcional de cada uno.
            </p>

            <div>
              <label className="mb-1 block font-medium text-tp-muted">Solicitud industrial destino</label>
              <select
                value={consReqId}
                onChange={(e) => setConsReqId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
              >
                {buyerRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.materialLabel} (mín. {formatKg(r.minBatchKg)})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <p className="font-medium text-tp-muted">
                Selecciona 2 o más lotes disponibles ({consSelectedLotIds.length} seleccionados):
              </p>
              {availableLotsForCons.length < 2 ? (
                <p className="rounded-xl border border-dashed border-tp-line p-3 text-tp-muted">
                  Necesitas al menos 2 lotes en estado <strong>disponible</strong> para crear un consolidado. Crea otro lote en la pestaña "Lotes y Operaciones".
                </p>
              ) : (
                availableLotsForCons.map((lot) => {
                  const checked = consSelectedLotIds.includes(lot.id);
                  return (
                    <label
                      key={lot.id}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 ${
                        checked ? 'border-tp-ocean bg-tp-ice/50' : 'border-tp-line bg-tp-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setConsSelectedLotIds((prev) =>
                              e.target.checked
                                ? [...prev, lot.id]
                                : prev.filter((id) => id !== lot.id),
                            )
                          }
                          className="h-4 w-4 accent-tp-ocean"
                        />
                        <span>
                          <strong className="tp-num text-tp-petrol">{lot.code}</strong> · {lot.responsibleName}
                        </span>
                      </span>
                      <span className="tp-num font-bold text-tp-ink">
                        {formatKg(lot.verifiedWeightKg ?? lot.declaredWeightKg)}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            <Button
              variant="primary"
              className="w-full"
              disabled={consSelectedLotIds.length < 2}
              onClick={handleCreateConsolidation}
            >
              Crear consolidado proporcional
            </Button>
          </Card>

          <div className="space-y-3">
            {consolidations.length === 0 ? (
              <EmptyState
                icon={PackageCheck}
                title="Sin consolidados creados"
                description="Agrupa 2 o más lotes individuales para alcanzar el mínimo de entrega de un comprador."
              />
            ) : (
              consolidations.map((cons) => (
                <Card key={cons.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="tp-num rounded-md bg-tp-petrol px-2 py-0.5 text-xs font-bold text-tp-bg">
                        {cons.code}
                      </span>
                      <Badge tone="info">{cons.status.replace(/_/g, ' ')}</Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setCompatTargetType('consolidation');
                        setCompatConsId(cons.id);
                        setCompatReqId(cons.buyerRequestId);
                        setTab('compatibilidad');
                      }}
                    >
                      Evaluar compatibilidad
                    </Button>
                  </div>

                  <p className="tp-num text-xs text-tp-muted">
                    Total declarado: <strong className="text-tp-ink">{formatKg(cons.totalDeclaredKg)}</strong> ·
                    Total verificado: <strong className="text-tp-success">{formatKg(cons.totalVerifiedKg)}</strong>
                  </p>

                  <div className="space-y-1.5 text-xs">
                    {cons.shares.map((s) => (
                      <div
                        key={s.lotId}
                        className="flex items-center justify-between rounded-lg border border-tp-line bg-tp-bg/70 px-3 py-2"
                      >
                        <span>
                          <strong className="tp-num text-tp-petrol">{s.lotCode}</strong> · {s.responsibleName}
                        </span>
                        <span className="tp-num font-bold text-tp-ink">
                          {formatKg(s.kg)} ({Math.round(s.shareRatio * 100)} %)
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: COMPATIBILIDAD INTELIGENTE (MOTOR DETERMINISTA) */}
      {tab === 'compatibilidad' && (
        <div className="space-y-5">
          <Card className="grid gap-3 md:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block font-medium text-tp-muted">Evaluar</label>
              <select
                value={compatTargetType}
                onChange={(e) => setCompatTargetType(e.target.value as 'lot' | 'consolidation')}
                className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
              >
                <option value="lot">Lote individual</option>
                <option value="consolidation" disabled={consolidations.length === 0}>
                  Lote consolidado ({consolidations.length})
                </option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium text-tp-muted">
                {compatTargetType === 'lot' ? 'Lote' : 'Consolidado'}
              </label>
              {compatTargetType === 'lot' ? (
                <select
                  value={compatLotId}
                  onChange={(e) => setCompatLotId(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                >
                  {lots.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.code} · {formatKg(l.verifiedWeightKg ?? l.declaredWeightKg)} ({l.status})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={compatConsId}
                  onChange={(e) => setCompatConsId(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                >
                  {consolidations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.lotIds.length} lotes ({formatKg(c.totalDeclaredKg)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="mb-1 block font-medium text-tp-muted">Solicitud industrial</label>
              <select
                value={compatReqId}
                onChange={(e) => setCompatReqId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
              >
                {buyerRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.buyerName} (mín. {formatKg(r.minBatchKg)})
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {(() => {
            const available = activeCompatReq && ['abierta','en_cumplimiento'].includes(activeCompatReq.status)
              && (compatTargetType==='lot' ? activeCompatLot?.status==='disponible' &&
                (!activeCompatLot.committedKg || activeCompatLot.buyerRequestId===activeCompatReq.id)
                : activeCompatCons?.buyerRequestId===activeCompatReq.id && ['abierta','lista'].includes(activeCompatCons.status));
            const report = compatTargetType === 'lot' ? lotCompatReport : consCompatReport;
            if (!report) {
              return (
                <EmptyState
                  icon={ClipboardCheck}
                  title="Selecciona un lote y una solicitud"
                  description="El motor determinista compara cada requisito obligatorio sin porcentajes inventados."
                />
              );
            }

            return (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-tp-ink">
                        Evaluación determinista · {report.buyerRequestCode}
                      </h2>
                      <p className="text-xs text-tp-muted">
                        Sin IA probabilística: exige 100 % de criterios obligatorios en estado Cumple.
                      </p>
                    </div>
                    <Badge tone={report.compatible ? 'success' : 'warning'}>
                      {report.summaryLabel}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    {report.criteria.map((c) => (
                      <div
                        key={c.key}
                        className="rounded-xl border border-tp-line bg-tp-bg/60 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-tp-ink">{c.label}</span>
                          <Badge tone={statusBadgeTone(c.status)}>{statusLabel(c.status)}</Badge>
                        </div>
                        <p className="mt-1 text-tp-muted">{c.detail}</p>
                        {c.conditioningAction && (
                          <p className="mt-1.5 rounded-lg bg-tp-white px-2.5 py-1.5 font-medium text-tp-petrol">
                            Acción requerida: {c.conditioningAction}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Lotes bloqueantes si es consolidado */}
                  {compatTargetType === 'consolidation' &&
                    consCompatReport &&
                    consCompatReport.blockingLots.length > 0 && (
                      <div className="rounded-xl border border-tp-danger/40 bg-tp-danger/10 p-3 text-xs text-tp-danger">
                        <p className="font-bold">Lotes que bloquean este consolidado:</p>
                        <ul className="mt-1 space-y-1">
                          {consCompatReport.blockingLots.map((b) => (
                            <li key={b.lotId}>
                              <strong className="tp-num">{b.lotCode}</strong>: {b.reasons.join(' · ')}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                </Card>

                <Card tone={report.canRequestDelivery ? 'verified' : 'estimated'} className="space-y-4 text-xs">
                  <h3 className="text-sm font-bold text-tp-ink">Reserva atómica y entrega</h3>
                  <p className="text-tp-muted">
                    {!available ? 'Selecciona un lote disponible o un consolidado abierto para la misma solicitud.' : report.canRequestDelivery
                      ? 'Todos los requisitos obligatorios se cumplen. Puedes ejecutar una reserva atómica (protegida contra doble reserva) y programar la entrega.'
                      : 'El botón "Solicitar entrega" permanece bloqueado hasta cumplir el 100 % de los criterios obligatorios.'}
                  </p>

                  {report.missingVerifications.length > 0 && (
                    <div className="rounded-xl border border-tp-line bg-tp-white p-3">
                      <p className="font-bold text-tp-ink">Verificaciones faltantes:</p>
                      <ul className="mt-1 list-disc pl-4 text-tp-muted">
                        {report.missingVerifications.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!isDemoMode && <label className="flex items-center gap-2"><input type="checkbox" checked={receiverDocsVerified} onChange={e=>setReceiverDocsVerified(e.target.checked)} /> Documentación del receptor revisada</label>}
                  <Button
                    variant="accent"
                    className="w-full"
                    disabled={!available || !report.canRequestDelivery}
                    icon={
                      report.canRequestDelivery ? (
                        <Truck className="h-4 w-4" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )
                    }
                    onClick={handleReserveAndSchedule}
                  >
                    {available ? 'Solicitar entrega (Reserva atómica)' : 'No disponible para esta solicitud'}
                  </Button>

                  <p className="text-[11px] text-tp-muted">
                    Reservas activas en sistema: <strong className="tp-num">{reservations.filter(r=>r.status==='activa').length}</strong>.
                  </p>
                </Card>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 4: PANEL DEL GESTOR AMBIENTAL, ENTREGAS Y PDF + QR */}
      {tab === 'gestor' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
            {/* Verificación física de lotes por gestor */}
            <Card className="space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-tp-ink">
                  <ShieldCheck className="h-4 w-4 text-tp-success" />
                  Verificar lote en báscula
                </h2>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-tp-muted">
                  <input
                    type="checkbox"
                    checked={receiverDocsVerified}
                    onChange={(e) => setReceiverDocsVerified(e.target.checked)}
                    className="h-3.5 w-3.5 accent-tp-success"
                  />
                  Docs revisados
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <TruthBadge
                  kind={receiverDocsVerified ? 'verified' : 'declared'}
                  label={
                    receiverDocsVerified
                      ? 'Gestor con documentación revisada'
                      : 'Gestor registrado (sin revisión documental)'
                  }
                />
              </div>

              <form onSubmit={handleVerifyLot} className="space-y-3">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Lote a verificar</label>
                  <select
                    value={verifyLotId}
                    onChange={(e) => {
                      setVerifyLotId(e.target.value);
                      const l = lots.find((x) => x.id === e.target.value);
                      if (l) {
                        setVerifyWeightKg(l.verifiedWeightKg ?? l.declaredWeightKg);
                        setVerifyClean(l.verifiedCleanliness ?? l.cleanliness ?? 'limpio');
                      }
                    }}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  >
                    {lots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.code} · {l.declaredMaterial} ({formatKg(l.declaredWeightKg)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">Peso báscula (kg)</label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.1}
                      value={verifyWeightKg}
                      onChange={(e) => setVerifyWeightKg(Number(e.target.value))}
                      className="tp-num min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-tp-muted">Limpieza real</label>
                    <select
                      value={verifyClean}
                      onChange={(e) => setVerifyClean(e.target.value as CleanlinessState)}
                      className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                    >
                      <option value="limpio">Limpio</option>
                      <option value="requiere_limpieza">Requiere limpieza</option>
                      <option value="contaminado">Contaminado</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Observación de recepción</label>
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="Ej. Sin tapas ni líquidos, pesaje validado"
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  />
                </div>
                <Button type="submit" variant="primary" className="w-full" icon={<BadgeCheck className="h-4 w-4" />}>
                  Confirmar verificación de lote
                </Button>
              </form>
            </Card>

            {/* Entregas programadas, recepción, aprovechamiento y Constancia PDF + QR */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-tp-ink">
                Entregas y constancias ({deliveries.length})
              </h2>

              {deliveries.length === 0 ? (
                <EmptyState
                  icon={Truck}
                  title="Sin entregas programadas aún"
                  description="Evalúa un lote verificado en Compatibilidad Inteligente y haz clic en Solicitar entrega."
                  action={
                    <Button size="sm" variant="primary" onClick={() => setTab('compatibilidad')}>
                      Ir a Compatibilidad Inteligente
                    </Button>
                  }
                />
              ) : (
                deliveries.map((del) => {
                  const lot = del.lotId ? lots.find((l) => l.id === del.lotId) : null;
                  const cons = del.consolidationId
                    ? consolidations.find((c) => c.id === del.consolidationId)
                    : null;
                  const req = buyerRequests.find((r) => r.id === del.buyerRequestId) ?? null;
                  const pillars = calculateThreePillarsSummary({
                    delivery: del,
                    buyerRequest: req,
                    consolidation: cons,
                  });

                  const recKg = receivedKgMap[del.id] ?? del.dispatchedKg;
                  const reason = reasonMap[del.id] ?? '';
                  const utilEv = utilEvidenceMap[del.id] ?? { fileName: '' };

                  return (
                    <Card
                      key={del.id}
                      tone={del.status === 'aprovechamiento_confirmado' ? 'verified' : 'default'}
                      className="space-y-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="tp-num rounded-md bg-tp-petrol px-2 py-0.5 font-bold text-tp-bg">
                              {del.code}
                            </span>
                            <Badge
                              tone={
                                del.status === 'aprovechamiento_confirmado' || del.status === 'recibida'
                                  ? 'success'
                                  : del.status === 'rechazada'
                                    ? 'risk'
                                    : 'warning'
                              }
                            >
                              {del.status.replace(/_/g, ' ')}
                            </Badge>
                            <TruthBadge
                              kind={del.receiverDocsVerified ? 'verified' : 'declared'}
                              label={
                                del.receiverDocsVerified
                                  ? 'Documentación revisada'
                                  : 'Gestor registrado'
                              }
                            />
                          </div>
                          <p className="mt-1 font-bold text-tp-ink">
                            {cons ? `Consolidado ${cons.code}` : lot?.code ?? del.lotId} → {del.receiverOrganization}
                          </p>
                          <p className="tp-num text-tp-muted">
                            Despachado: {formatKg(del.dispatchedKg)} · Recibido:{' '}
                            <strong className="text-tp-ink">
                              {del.receivedKg > 0 ? formatKg(del.receivedKg) : 'Pendiente'}
                            </strong>
                          </p>
                        </div>

                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pdfBusyId === del.id || !['recibida','aprovechamiento_confirmado'].includes(del.status)}
                          icon={<Download className="h-3.5 w-3.5" />}
                          onClick={async () => {
                            setPdfBusyId(del.id);
                            try {
                              const firstMemberLot = cons?.lotIds[0]
                                ? lots.find((l) => l.id === cons.lotIds[0])
                                : undefined;
                              await generateDeliveryReceiptPdf({
                                delivery: del,
                                lot,
                                consolidation: cons,
                                buyerRequest: req,
                                fallbackPublicToken: firstMemberLot?.publicToken,
                              });
                              notify({
                                tone: 'success',
                                title: `Constancia ${del.code} descargada`,
                                description: 'PDF con código QR listo para auditoría y jurado.',
                              });
                            } catch (err) {
                              notify({
                                tone: 'error',
                                title: 'No se pudo generar el PDF',
                                description: err instanceof Error ? err.message : 'Intenta nuevamente.',
                              });
                            } finally {
                              setPdfBusyId(null);
                            }
                          }}
                        >
                          {pdfBusyId === del.id ? 'Generando PDF...' : 'Constancia PDF + QR'}
                        </Button>
                      </div>

                      {/* Acciones del Gestor cuando está programada */}
                      {(del.status === 'programada' || del.status === 'correccion_solicitada') && (
                        <div className="space-y-2.5 rounded-xl border border-tp-line bg-tp-bg/70 p-3">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block font-medium text-tp-muted">
                                Peso recibido en báscula (kg)
                              </label>
                              <input
                                type="number"
                                min={0.5}
                                step={0.1}
                                value={recKg}
                                onChange={(e) =>
                                  setReceivedKgMap((m) => ({ ...m, [del.id]: Number(e.target.value) }))
                                }
                                className="tp-num min-h-10 w-full rounded-lg border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-medium text-tp-muted">
                                Motivo (si corrección o rechazo)
                              </label>
                              <input
                                type="text"
                                value={reason}
                                onChange={(e) =>
                                  setReasonMap((m) => ({ ...m, [del.id]: e.target.value }))
                                }
                                placeholder="Ej. Humedad alta o etiquetas sin retirar"
                                className="min-h-10 w-full rounded-lg border border-tp-line bg-tp-white px-2.5 text-xs text-tp-ink"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                              onClick={async () => {
                                if (!Number.isFinite(recKg) || recKg <= 0) {
                                  notify({
                                    tone: 'warning',
                                    title: 'Peso inválido',
                                    description: 'Ingresa un peso recibido mayor a 0 kg.',
                                  });
                                  return;
                                }
                                if (!await confirmDeliveryReception({
                                  deliveryId: del.id,
                                  receivedKg: recKg,
                                  materialState: del.materialState,
                                  observations: reason || 'Recepción conforme en báscula.',
                                  evidenceFileName: isDemoMode ? `recepcion-${del.code}.jpg` : undefined,
                                })) return failed();
                                notify({
                                  tone: 'success',
                                  title: `Recepción ${del.code} confirmada`,
                                  description: `Se actualizaron ${formatKg(recKg)} en la solicitud industrial y en el Mapa 3D.`,
                                });
                              }}
                            >
                              Confirmar recepción
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<AlertCircle className="h-3.5 w-3.5" />}
                              onClick={async () => {
                                if (!await requestDeliveryCorrection(
                                  del.id,
                                  reason || 'Se requiere secar y reempacar el material.',
                                )) return failed();
                                notify({ tone: 'warning', title: 'Corrección solicitada' });
                              }}
                            >
                              Solicitar corrección
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              icon={<XCircle className="h-3.5 w-3.5" />}
                              onClick={async () => {
                                if (!reason.trim()) {
                                  notify({
                                    tone: 'warning',
                                    title: 'Justificación obligatoria',
                                    description: 'Escribe el motivo antes de rechazar una entrega.',
                                  });
                                  return;
                                }
                                if (!await rejectDelivery(del.id, reason)) return failed();
                                notify({ tone: 'error', title: 'Entrega rechazada con justificación' });
                              }}
                            >
                              Rechazar
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Confirmación de aprovechamiento (BLOQUEO ESTRICTO sin evidencia) */}
                      {del.status === 'recibida' && (
                        <div className="space-y-2 rounded-xl border border-dashed border-tp-ocean/50 bg-tp-ice/35 p-3">
                          <p className="font-bold text-tp-petrol">
                            Confirmar aprovechamiento (soporte obligatorio: foto o PDF)
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-tp-line bg-tp-white px-3 text-xs font-medium text-tp-ink hover:bg-tp-bg">
                              <span>
                                {utilEv.fileName ? utilEv.fileName : 'Seleccionar foto o PDF soporte'}
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const dataUrl = await readFileAsDataUrl(file);
                                  setUtilEvidenceMap((m) => ({
                                    ...m,
                                    [del.id]: { fileName: file.name, dataUrl },
                                  }));
                                }}
                              />
                            </label>
                            <Button
                              size="sm"
                              variant="accent"
                              onClick={async () => {
                                const res = await confirmUtilization({
                                  deliveryId: del.id,
                                  evidenceFileName: utilEv.fileName,
                                  evidenceDataUrl: utilEv.dataUrl,
                                });
                                if (!res.ok) {
                                  notify({
                                    tone: 'error',
                                    title: 'No se pudo confirmar el aprovechamiento',
                                    description: res.error,
                                  });
                                  return;
                                }
                                notify({
                                  tone: 'success',
                                  title: 'Aprovechamiento confirmado con evidencia',
                                  description: 'Pasaporte QR e indicadores de impacto actualizados.',
                                });
                              }}
                            >
                              Confirmar aprovechamiento
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Resumen económico de 3 pilares */}
                      {(del.status === 'recibida' || del.status === 'aprovechamiento_confirmado') && (
                        <div className="grid gap-2.5 rounded-xl border border-tp-line bg-tp-white p-3 md:grid-cols-3">
                          <div>
                            <p className="font-bold text-tp-petrol">1. Recuperador (bruto est.)</p>
                            <p className="tp-num mt-0.5 text-sm font-bold text-tp-ink">
                              {formatCop(pillars.recovererGrossCop)}
                            </p>
                            {pillars.proportionalShares.map((sh) => (
                              <p key={sh.lotCode} className="tp-num text-[11px] text-tp-muted">
                                {sh.lotCode} ({sh.sharePercent}%): {formatCop(sh.grossCop)}
                              </p>
                            ))}
                          </div>
                          <div>
                            <p className="font-bold text-tp-ocean">2. Suministro industrial</p>
                            <p className="tp-num mt-0.5 text-sm font-bold text-tp-ink">
                              {formatKg(pillars.industrialFulfilledKg)} / {formatKg(pillars.industrialTargetKg)}
                            </p>
                            <p className="tp-num text-[11px] text-tp-muted">
                              Avance demanda: {pillars.industrialCompletionPercent} %
                            </p>
                          </div>
                          <div className="tp-surface-estimated p-2">
                            <p className="font-bold text-tp-ink">3. Retorno comunitario (sim.)</p>
                            <p className="tp-num mt-0.5 text-sm font-bold text-tp-petrol">
                              {formatCop(pillars.communitySimulation.totalSimulatedReturnCop)}
                            </p>
                            <p className="text-[10px] text-tp-muted">
                              Simulación 5% amb. · 3% educ. · 2% playas (no es dinero recaudado).
                            </p>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
