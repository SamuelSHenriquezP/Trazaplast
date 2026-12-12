import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Coins,
  Factory,
  MapPin,
  Pause,
  Play,
  Plus,
  Receipt,
  Scale,
  Store,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/Badge';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { KpiCard } from '@/components/KpiCard';
import { PageHeader } from '@/components/PageHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useToast } from '@/components/ToastProvider';
import { TruthBadge } from '@/components/TruthBadge';
import {
  calculateGrossIncomeCop,
  calculateRecovererEconomics,
} from '@/domain/economics/economics';
import { useMapCamera } from '@/features/map/MapCameraContext';
import { ZERO_PADDING } from '@/features/map/mapConstants';
import { formatCop, formatKg } from '@/lib/format';
import { DURATION, EASE_EDITORIAL, LAYOUT_IDS, pageTransition } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import {
  MATERIAL_CATALOG,
  type BuyerRequest,
  type RecovererCostEntry,
  type RequestFrequency,
} from '@/types/domain';

type MarketTab = 'mercado' | 'empresarial' | 'economia';

const FREQUENCY_LABEL: Record<RequestFrequency, string> = {
  unica: 'Única',
  semanal: 'Semanal',
  quincenal: 'Quincenal',
  mensual: 'Mensual',
};

const COST_CATEGORY_LABEL: Record<RecovererCostEntry['category'], string> = {
  transporte: 'Transporte',
  limpieza: 'Limpieza y agua',
  empaque: 'Sacos / empaque',
  otro: 'Otro costo',
};

export function OpportunitiesPage() {
  const {
    currentRole,
    buyerRequests,
    opportunities,
    lots,
    reservations,
    deliveries,
    costs,
    addBuyerRequest,
    updateBuyerRequestStatus,
    participateInBuyerRequest,
    addRecovererCost,
    removeRecovererCost,
  } = useDemoRepository();
  const { applyStage, zones } = useMapCamera();
  const { notify } = useToast();

  const [tab, setTab] = useState<MarketTab>(
    currentRole === 'COMPRADOR' ? 'empresarial' : 'mercado',
  );

  // Filtros del mercado
  const [materialFilter, setMaterialFilter] = useState<string>('all');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [cleanFilter, setCleanFilter] = useState<string>('all');

  // Calculadora y participación
  const [selectedReqId, setSelectedReqId] = useState<string>(buyerRequests[0]?.id ?? '');
  const [calcWeightKg, setCalcWeightKg] = useState<number>(35);
  const [participationSectorId, setParticipationSectorId] = useState<string>('bocagrande');
  const [participationNote, setParticipationNote] = useState<string>('');

  // Formulario nueva solicitud empresarial
  const [reqBuyerName, setReqBuyerName] = useState('Plásticos del Caribe S.A.S. (Demo)');
  const [reqMaterialId, setReqMaterialId] = useState('pet_clear_bottle');
  const [reqColor, setReqColor] = useState('Transparente');
  const [reqPresentation, setReqPresentation] = useState('Compactado o en sacos');
  const [reqCleanliness, setReqCleanliness] = useState<'limpio' | 'requiere_limpieza' | 'cualquiera'>('limpio');
  const [reqMinBatchKg, setReqMinBatchKg] = useState(40);
  const [reqTargetKg, setReqTargetKg] = useState(250);
  const [reqFrequency, setReqFrequency] = useState<RequestFrequency>('semanal');
  const [reqPriceCop, setReqPriceCop] = useState(1600);
  const [reqSectorId, setReqSectorId] = useState('bocagrande');
  const [reqPointName, setReqPointName] = useState('Centro de acopio industrial · Zona Norte');
  const [reqSchedule, setReqSchedule] = useState('Lun–Sáb 07:30–17:00');

  // Formulario de costos del recuperador
  const [costCategory, setCostCategory] = useState<RecovererCostEntry['category']>('transporte');
  const [costAmount, setCostAmount] = useState<number>(12000);
  const [costNote, setCostNote] = useState<string>('');

  useEffect(() => {
    applyStage({
      mode: 'veiled',
      padding: ZERO_PADDING,
      interaction: 'none',
      drift: false,
    });
  }, [applyStage]);

  const filteredRequests = useMemo(() => {
    return buyerRequests.filter((r) => {
      if (materialFilter !== 'all' && r.materialCatalogId !== materialFilter) return false;
      if (sectorFilter !== 'all' && r.deliveryPoint.sectorId !== sectorFilter) return false;
      const reqClean = r.cleanlinessRequired ?? 'limpio';
      if (cleanFilter !== 'all' && reqClean !== 'cualquiera' && reqClean !== cleanFilter) {
        return false;
      }
      return true;
    });
  }, [buyerRequests, materialFilter, sectorFilter, cleanFilter]);

  const activeCalcReq: BuyerRequest | null =
    buyerRequests.find((r) => r.id === selectedReqId) ?? buyerRequests[0] ?? null;

  const grossEstimate = useMemo(
    () => calculateGrossIncomeCop(calcWeightKg, activeCalcReq?.pricePerKgCop ?? 1500),
    [calcWeightKg, activeCalcReq],
  );

  const economics = useMemo(
    () =>
      calculateRecovererEconomics({
        lots,
        opportunities,
        reservations,
        deliveries,
        costs,
        buyerRequests,
      }),
    [lots, opportunities, reservations, deliveries, costs, buyerRequests],
  );

  const handleParticipate = async (req: BuyerRequest) => {
    if (req.status === 'pausada' || req.status === 'completada') {
      notify({
        tone: 'warning',
        title: `Solicitud ${req.code} no disponible`,
        description:
          req.status === 'pausada'
            ? 'Esta solicitud está pausada por el comprador.'
            : 'Esta solicitud ya alcanzó su meta y fue completada.',
      });
      return;
    }
    const zone = zones.find((z) => z.id === participationSectorId) ?? zones[0];
    const effectiveKg = Math.max(5, Number.isFinite(calcWeightKg) ? calcWeightKg : req.minBatchKg);
    const op = await participateInBuyerRequest({
      buyerRequestId: req.id,
      estimatedKg: effectiveKg,
      sectorId: zone?.id ?? 'bocagrande',
      zoneCategory: zone?.zoneCategory ?? 'playa',
      coords: {
        lon: zone?.center[0] ?? -75.5539,
        lat: zone?.center[1] ?? 10.4066,
      },
      observations: participationNote,
    });
    if (!op) {notify({tone:'error',title:'No se pudo registrar la participación'});return;}
    if (op) {
      setParticipationNote('');
      notify({
        tone: 'success',
        title: `Participación registrada (${op.code})`,
        description: `Comprometiste ${formatKg(op.estimatedKg)} para ${req.buyerName}. Ya aparece en el Mapa 3D y en Mis registros.`,
      });
    }
  };

  const handleCreateBuyerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeTargetKg = Math.max(10, reqTargetKg);
    const safeMinBatchKg = Math.min(safeTargetKg, Math.max(5, reqMinBatchKg));
    const mat = MATERIAL_CATALOG.find((m) => m.id === reqMaterialId) ?? MATERIAL_CATALOG[0]!;
    const zone = zones.find((z) => z.id === reqSectorId) ?? zones[0];
    const created = await addBuyerRequest({
      buyerName: reqBuyerName,
      materialCatalogId: mat.id,
      materialLabel: mat.label,
      color: reqColor,
      presentation: reqPresentation,
      cleanlinessRequired: reqCleanliness,
      requirements: [
        `Color: ${reqColor}`,
        `Presentación: ${reqPresentation}`,
        reqCleanliness === 'limpio'
          ? 'Limpio, seco y sin líquidos'
          : 'Clasificado sin residuos peligrosos',
      ],
      targetQuantityKg: safeTargetKg,
      minBatchKg: safeMinBatchKg,
      frequency: reqFrequency,
      pricePerKgCop: reqPriceCop,
      isPriceDemoReference: true,
      deliveryPointName: reqPointName,
      sectorId: zone?.id ?? 'bocagrande',
      zoneCategory: zone?.zoneCategory ?? 'playa',
      coords: {
        lon: zone?.center[0] ?? -75.545,
        lat: zone?.center[1] ?? 10.415,
      },
      schedule: reqSchedule,
      conditions: 'Recepción con pesaje en báscula y evidencia fotográfica.',
    });
    if(!created) {notify({tone:'error',title:'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.'});return;}
    setSelectedReqId(created.id);
    setCalcWeightKg(created.minBatchKg);
    notify({
      tone: 'success',
      title: `Solicitud industrial ${created.code} publicada`,
      description: `${created.materialLabel} · meta ${formatKg(created.targetQuantityKg)} (${FREQUENCY_LABEL[created.frequency]}).`,
    });
  };

  const handleAddCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(costAmount) || costAmount <= 0) {
      notify({
        tone: 'warning',
        title: 'Monto inválido',
        description: 'Ingresa un valor en COP mayor a 0 para registrar el costo.',
      });
      return;
    }
    if(!await addRecovererCost({
      category: costCategory,
      amountCop: costAmount,
      note: costNote || COST_CATEGORY_LABEL[costCategory],
    })) {notify({tone:'error',title:'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.'});return;}
    setCostNote('');
    notify({
      tone: 'info',
      title: 'Costo operativo registrado',
      description: `Se descontaron ${formatCop(costAmount)} del neto estimado.`,
    });
  };

  return (
    <motion.div
      {...pageTransition}
      className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8"
    >
      <PageHeader
        eyebrow="Núcleo comercial · Cartagena"
        title="Oportunidades, Demanda Industrial y Economía"
        description="Conecta solicitudes recurrentes de la industria con la recuperación en territorio y calcula ingresos transparentes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink to="/mapa" variant="secondary" size="sm" icon={<MapPin className="h-4 w-4" />}>
              Ver en Mapa 3D
            </ButtonLink>
            <ButtonLink to="/lotes" variant="primary" size="sm" icon={<ArrowRight className="h-4 w-4" />}>
              Ir a Lotes y Entregas
            </ButtonLink>
          </div>
        }
      />

      <SegmentedControl
        ariaLabel="Vistas del núcleo comercial"
        layoutId={LAYOUT_IDS.panelTabs}
        value={tab}
        onChange={(v) => setTab(v as MarketTab)}
        options={[
          { value: 'mercado', label: 'Mercado de Oportunidades' },
          { value: 'empresarial', label: 'Panel Empresarial' },
          { value: 'economia', label: 'Tu esfuerzo tiene valor' },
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
      {/* TAB 1: MERCADO DE OPORTUNIDADES */}
      {tab === 'mercado' && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            {/* Filtros */}
            <Card className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-tp-muted">Material</label>
                <select
                  value={materialFilter}
                  onChange={(e) => setMaterialFilter(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                >
                  <option value="all">Todos los materiales</option>
                  {MATERIAL_CATALOG.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-tp-muted">Sector entrega</label>
                <select
                  value={sectorFilter}
                  onChange={(e) => setSectorFilter(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                >
                  <option value="all">Toda Cartagena</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-tp-muted">Requisito limpieza</label>
                <select
                  value={cleanFilter}
                  onChange={(e) => setCleanFilter(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                >
                  <option value="all">Cualquiera</option>
                  <option value="limpio">Limpio y seco</option>
                  <option value="requiere_limpieza">Acepta enjuague en planta</option>
                </select>
              </div>
            </Card>

            {filteredRequests.length === 0 ? (
              <EmptyState
                icon={Store}
                title="Sin solicitudes con esos filtros"
                description="Ajusta el material o el sector, o publica una nueva demanda desde el Panel Empresarial."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setMaterialFilter('all');
                      setSectorFilter('all');
                      setCleanFilter('all');
                    }}
                  >
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredRequests.map((req) => {
                  const committedPct = Math.min(
                    100,
                    Math.round((req.committedKg / Math.max(1, req.targetQuantityKg)) * 100),
                  );
                  const fulfilledPct = Math.min(
                    100,
                    Math.round((req.fulfilledKg / Math.max(1, req.targetQuantityKg)) * 100),
                  );
                  const selected = activeCalcReq?.id === req.id;

                  return (
                    <Card
                      key={req.id}
                      tone={req.isPriceDemoReference ? 'estimated' : 'default'}
                      className={`transition-colors ${selected ? 'ring-2 ring-tp-ocean/40' : ''}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="tp-num rounded-md bg-tp-petrol px-2 py-0.5 text-[11px] font-medium text-tp-bg">
                              {req.code}
                            </span>
                            <Badge tone="info">{FREQUENCY_LABEL[req.frequency]}</Badge>
                            {req.isPriceDemoReference && (
                              <TruthBadge kind="demo" label="Referencia demostrativa" />
                            )}
                          </div>
                          <h3 className="text-base font-bold text-tp-ink">{req.materialLabel}</h3>
                          <p className="text-xs text-tp-muted">
                            {req.buyerName} · Entrega en {req.deliveryPoint.name} ({req.deliveryPoint.schedule})
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="tp-num text-xl font-bold text-tp-petrol">
                            {formatCop(req.pricePerKgCop)}
                            <span className="text-xs font-normal text-tp-muted"> / kg</span>
                          </p>
                          <p className="tp-num text-xs text-tp-muted">
                            Mínimo: {formatKg(req.minBatchKg)} · Meta: {formatKg(req.targetQuantityKg)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {req.requirements.map((item) => (
                          <span
                            key={item}
                            className="rounded-lg border border-tp-line bg-tp-white/80 px-2 py-0.5 text-[11px] text-tp-ink"
                          >
                            {item}
                          </span>
                        ))}
                      </div>

                      {/* Barras horizontales de progreso (committedKg / fulfilledKg) */}
                      <div className="mt-4 space-y-2">
                        <div>
                          <div className="flex justify-between text-[11px] text-tp-muted">
                            <span>Comprometido ({formatKg(req.committedKg)})</span>
                            <span className="tp-num font-medium text-tp-ink">{committedPct} %</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-tp-line/70">
                            <div
                              className="h-full rounded-full bg-tp-ocean transition-all"
                              style={{ width: `${committedPct}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-tp-muted">
                            <span>Cumplido verificado ({formatKg(req.fulfilledKg)})</span>
                            <span className="tp-num font-medium text-tp-success">{fulfilledPct} %</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-tp-line/70">
                            <div
                              className="h-full rounded-full bg-tp-success transition-all"
                              style={{ width: `${fulfilledPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-tp-line/80 pt-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Calculator className="h-4 w-4" />}
                          onClick={() => {
                            setSelectedReqId(req.id);
                            setCalcWeightKg(Math.max(req.minBatchKg, 30));
                          }}
                        >
                          Calcular ingreso
                        </Button>
                        <Button
                          size="sm"
                          variant="accent"
                          disabled={req.status === 'pausada' || req.status === 'completada'}
                          onClick={() => handleParticipate(req)}
                        >
                          Participar en esta recuperación
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Calculadora en vivo de ingreso bruto estimado */}
          <div className="space-y-4">
            <Card tone="estimated" className="sticky top-20 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-tp-petrol" />
                  <h2 className="text-sm font-bold text-tp-ink">Calculadora de ingreso bruto</h2>
                </div>
                <TruthBadge kind="estimated" label="Estimado" />
              </div>

              {activeCalcReq ? (
                <>
                  <div className="rounded-xl border border-tp-line bg-tp-white p-3 text-xs">
                    <p className="font-medium text-tp-ink">{activeCalcReq.materialLabel}</p>
                    <p className="mt-0.5 text-tp-muted">
                      {activeCalcReq.buyerName} ·{' '}
                      <strong className="tp-num text-tp-petrol">
                        {formatCop(activeCalcReq.pricePerKgCop)}/kg
                      </strong>
                    </p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="font-medium text-tp-muted">Peso a recuperar (kg)</label>
                        <span className="tp-num font-bold text-tp-ink">{formatKg(calcWeightKg)}</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={Math.max(200, activeCalcReq.targetQuantityKg)}
                        step={5}
                        value={calcWeightKg}
                        onChange={(e) => setCalcWeightKg(Number(e.target.value))}
                        className="w-full accent-tp-ocean"
                      />
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={calcWeightKg}
                        onChange={(e) => setCalcWeightKg(Math.max(1, Number(e.target.value)))}
                        className="tp-num mt-1.5 min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-medium text-tp-muted">
                        Sector de recolección
                      </label>
                      <select
                        value={participationSectorId}
                        onChange={(e) => setParticipationSectorId(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                      >
                        {zones.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name} ({z.categoryLabel})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block font-medium text-tp-muted">
                        Nota de recuperación (opcional)
                      </label>
                      <input
                        type="text"
                        value={participationNote}
                        onChange={(e) => setParticipationNote(e.target.value)}
                        placeholder="Ej. Recolección matutina en playa"
                        className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-tp-line bg-tp-petrol p-4 text-tp-bg">
                    <p className="text-[11px] font-medium tracking-[0.06em] text-tp-sage uppercase">
                      Ingreso bruto estimado
                    </p>
                    <p className="tp-num mt-1 text-2xl font-bold text-white">
                      {formatCop(grossEstimate.grossCop)}
                    </p>
                    <p className="tp-num mt-1 text-xs text-tp-ice/80">
                      {formatKg(grossEstimate.weightKg)} × {formatCop(grossEstimate.pricePerKgCop)}
                    </p>
                  </div>

                  <p className="text-[11px] leading-relaxed text-tp-muted">
                    {grossEstimate.disclaimer}
                  </p>

                  <Button
                    variant="accent"
                    className="w-full"
                    disabled={
                      activeCalcReq.status === 'pausada' ||
                      activeCalcReq.status === 'completada'
                    }
                    onClick={() => handleParticipate(activeCalcReq)}
                  >
                    {activeCalcReq.status === 'pausada'
                      ? 'Solicitud pausada'
                      : activeCalcReq.status === 'completada'
                        ? 'Meta completada'
                        : 'Participar en esta recuperación'}
                  </Button>
                </>
              ) : (
                <p className="text-xs text-tp-muted">
                  Publica una solicitud en el Panel Empresarial para activar la calculadora.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: PANEL EMPRESARIAL (COMPRADOR) */}
      {tab === 'empresarial' && (
        <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          <Card>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Factory className="h-4 w-4 text-tp-ocean" />
                <h2 className="text-sm font-bold text-tp-ink">Nueva solicitud recurrente</h2>
              </div>
              <TruthBadge kind="demo" label="Referencia demo" />
            </div>

            <form onSubmit={handleCreateBuyerRequest} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-tp-muted">Empresa compradora</label>
                <input
                  type="text"
                  required
                  value={reqBuyerName}
                  onChange={(e) => setReqBuyerName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Material</label>
                  <select
                    value={reqMaterialId}
                    onChange={(e) => {
                      setReqMaterialId(e.target.value);
                      const m = MATERIAL_CATALOG.find((x) => x.id === e.target.value);
                      if (m) {
                        setReqColor(m.defaultColor);
                        setReqPresentation(m.defaultPresentation);
                      }
                    }}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  >
                    {MATERIAL_CATALOG.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Frecuencia</label>
                  <select
                    value={reqFrequency}
                    onChange={(e) => setReqFrequency(e.target.value as RequestFrequency)}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  >
                    <option value="unica">Única</option>
                    <option value="semanal">Semanal</option>
                    <option value="quincenal">Quincenal</option>
                    <option value="mensual">Mensual</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Color requerido</label>
                  <input
                    type="text"
                    value={reqColor}
                    onChange={(e) => setReqColor(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Limpieza</label>
                  <select
                    value={reqCleanliness}
                    onChange={(e) =>
                      setReqCleanliness(
                        e.target.value as 'limpio' | 'requiere_limpieza' | 'cualquiera',
                      )
                    }
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  >
                    <option value="limpio">Limpio y seco</option>
                    <option value="requiere_limpieza">Acepta enjuague</option>
                    <option value="cualquiera">Cualquiera</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-tp-muted">Presentación</label>
                <input
                  type="text"
                  value={reqPresentation}
                  onChange={(e) => setReqPresentation(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Mín. lote (kg)</label>
                  <input
                    type="number"
                    min={5}
                    value={reqMinBatchKg}
                    onChange={(e) => setReqMinBatchKg(Number(e.target.value))}
                    className="tp-num min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Meta (kg)</label>
                  <input
                    type="number"
                    min={10}
                    value={reqTargetKg}
                    onChange={(e) => setReqTargetKg(Number(e.target.value))}
                    className="tp-num min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">COP / kg</label>
                  <input
                    type="number"
                    min={200}
                    step={50}
                    value={reqPriceCop}
                    onChange={(e) => setReqPriceCop(Number(e.target.value))}
                    className="tp-num min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Punto de entrega</label>
                  <input
                    type="text"
                    value={reqPointName}
                    onChange={(e) => setReqPointName(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Sector</label>
                  <select
                    value={reqSectorId}
                    onChange={(e) => setReqSectorId(e.target.value)}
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

              <div>
                <label className="mb-1 block font-medium text-tp-muted">Horario de recepción</label>
                <input
                  type="text"
                  value={reqSchedule}
                  onChange={(e) => setReqSchedule(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full" icon={<Plus className="h-4 w-4" />}>
                Publicar solicitud industrial
              </Button>
            </form>
          </Card>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-tp-ink">
                Solicitudes activas ({buyerRequests.length})
              </h2>
              <span className="text-xs text-tp-muted">
                Progreso en vivo: comprometido vs. cumplido
              </span>
            </div>

            {buyerRequests.map((req) => {
              const fulfilledPct = Math.min(
                100,
                Math.round((req.fulfilledKg / Math.max(1, req.targetQuantityKg)) * 100),
              );
              const committedPct = Math.min(
                100,
                Math.round((req.committedKg / Math.max(1, req.targetQuantityKg)) * 100),
              );
              return (
                <Card key={req.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tp-num text-xs font-bold text-tp-petrol">{req.code}</span>
                        <Badge tone={req.status === 'pausada' ? 'warning' : 'success'}>
                          {req.status.replace('_', ' ')}
                        </Badge>
                        <Badge tone="neutral">{FREQUENCY_LABEL[req.frequency]}</Badge>
                        {req.isPriceDemoReference && <TruthBadge kind="demo" />}
                      </div>
                      <h3 className="mt-1 text-base font-bold text-tp-ink">{req.materialLabel}</h3>
                      <p className="text-xs text-tp-muted">
                        <Building2 className="mr-1 inline h-3.5 w-3.5" />
                        {req.buyerName} · {req.deliveryPoint.name}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status !== 'completada' && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={
                              req.status === 'pausada' ? (
                                <Play className="h-3.5 w-3.5" />
                              ) : (
                                <Pause className="h-3.5 w-3.5" />
                              )
                            }
                            onClick={async () => {
                              const next =
                                req.status === 'pausada'
                                  ? req.committedKg > 0 || req.fulfilledKg > 0
                                    ? 'en_cumplimiento'
                                    : 'abierta'
                                  : 'pausada';
                              if (!await updateBuyerRequestStatus(req.id, next)) {notify({tone:'error',title:'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.'});return;}
                              notify({
                                tone: 'info',
                                title: `Solicitud ${req.code} ${next === 'pausada' ? 'pausada' : 'reactivada'}`,
                              });
                            }}
                          >
                            {req.status === 'pausada' ? 'Reactivar' : 'Pausar'}
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={async () => {
                              if (!await updateBuyerRequestStatus(req.id, 'completada')) {notify({tone:'error',title:'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.'});return;}
                              notify({
                                tone: 'success',
                                title: `Solicitud ${req.code} marcada como completada`,
                              });
                            }}
                          >
                            Completar
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-tp-line bg-tp-bg/70 p-3 text-xs">
                    <div>
                      <p className="text-tp-muted">Tarifa ref.</p>
                      <p className="tp-num font-bold text-tp-ink">{formatCop(req.pricePerKgCop)}/kg</p>
                    </div>
                    <div>
                      <p className="text-tp-muted">Mínimo / Meta</p>
                      <p className="tp-num font-bold text-tp-ink">
                        {formatKg(req.minBatchKg)} / {formatKg(req.targetQuantityKg)}
                      </p>
                    </div>
                    <div>
                      <p className="text-tp-muted">Cumplido</p>
                      <p className="tp-num font-bold text-tp-success">
                        {formatKg(req.fulfilledKg)} ({fulfilledPct} %)
                      </p>
                    </div>
                  </div>

                  <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-tp-line/70">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${committedPct}%` }}
                      transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                      className="absolute inset-y-0 left-0 rounded-full bg-tp-ocean/45"
                    />
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${fulfilledPct}%` }}
                      transition={{ duration: 0.75, ease: EASE_EDITORIAL }}
                      className="absolute inset-y-0 left-0 rounded-full bg-tp-success"
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ECONOMÍA DEL RECUPERADOR */}
      {tab === 'economia' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-tp-ink">Tu esfuerzo tiene valor</h2>
              <p className="text-xs text-tp-muted">
                Seguimiento transparente entre ingresos estimados, acordados, confirmados y tus costos reales.
              </p>
            </div>
            <TruthBadge kind="estimated" label="Cálculo transparente · Sin pagos en línea" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Ingresos estimados"
              value={economics.estimatedGrossCop}
              format={(n) => formatCop(Math.round(n))}
              icon={Coins}
              truth="estimated"
              hint="Lotes disponibles y operaciones activas"
            />
            <KpiCard
              label="Ingresos acordados"
              value={economics.agreedGrossCop}
              format={(n) => formatCop(Math.round(n))}
              icon={Wallet}
              truth="declared"
              hint="Lotes consolidados o reservados"
            />
            <KpiCard
              label="Ingresos confirmados"
              value={economics.confirmedGrossCop}
              format={(n) => formatCop(Math.round(n))}
              icon={CheckCircle2}
              truth="verified"
              hint="Entregas y aprovechamientos verificados"
            />
            <KpiCard
              label="Neto estimado"
              value={economics.estimatedNetCop}
              format={(n) => formatCop(Math.round(n))}
              icon={Scale}
              truth="estimated"
              hint={`Bruto menos ${formatCop(economics.totalCostsCop)} en costos`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
            {/* Registro de costos operativos */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-tp-ink">
                  <Receipt className="h-4 w-4 text-tp-coral" />
                  Registrar costos operativos
                </h3>
                <span className="tp-num text-xs font-bold text-tp-ink">
                  {formatCop(economics.totalCostsCop)}
                </span>
              </div>

              <form onSubmit={handleAddCost} className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Categoría</label>
                  <select
                    value={costCategory}
                    onChange={(e) =>
                      setCostCategory(e.target.value as RecovererCostEntry['category'])
                    }
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  >
                    <option value="transporte">Transporte</option>
                    <option value="limpieza">Limpieza y agua</option>
                    <option value="empaque">Sacos / empaque</option>
                    <option value="otro">Otro costo</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Valor (COP)</label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={costAmount}
                    onChange={(e) => setCostAmount(Number(e.target.value))}
                    className="tp-num min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Detalle</label>
                  <input
                    type="text"
                    value={costNote}
                    onChange={(e) => setCostNote(e.target.value)}
                    placeholder="Ej. Motocarro hacia centro de acopio"
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  />
                </div>
                <Button type="submit" variant="secondary" className="w-full" icon={<Plus className="h-4 w-4" />}>
                  Agregar costo
                </Button>
              </form>

              {costs.length > 0 && (
                <div className="space-y-2 border-t border-tp-line pt-3">
                  {costs.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-tp-line bg-tp-bg/70 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-tp-ink">{c.note}</p>
                        <p className="text-[11px] text-tp-muted">
                          {COST_CATEGORY_LABEL[c.category]}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tp-num font-bold text-tp-danger">
                          −{formatCop(c.amountCop)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {if (!await removeRecovererCost(c.id)) {notify({tone:'error',title:'No se guardó el cambio. Verifica tus permisos y vuelve a intentarlo.'});return;}}}
                          aria-label="Eliminar costo"
                          className="cursor-pointer rounded p-1 text-tp-muted hover:text-tp-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Resumen de kg e historial */}
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-tp-ink">
                  Kg registrados vs. aceptados e historial
                </h3>
                <div className="flex items-center gap-3 text-xs">
                  <span className="tp-num text-tp-muted">
                    Declarados: <strong className="text-tp-ink">{formatKg(economics.declaredKg)}</strong>
                  </span>
                  <span className="tp-num text-tp-success">
                    Verificados: <strong>{formatKg(economics.verifiedKg)}</strong>
                  </span>
                </div>
              </div>

              {opportunities.length === 0 && lots.length === 0 ? (
                <EmptyState
                  icon={Coins}
                  title="Sin operaciones aún"
                  description="Participa en una oportunidad del mercado o registra un lote desde Escáner."
                />
              ) : (
                <div className="space-y-2">
                  {opportunities.map((op) => (
                    <div
                      key={op.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-tp-line bg-tp-white p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="tp-num font-bold text-tp-petrol">{op.code}</span>
                          <Badge tone={op.status === 'completada' ? 'success' : 'info'}>
                            {op.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <p className="mt-0.5 font-medium text-tp-ink">{op.title}</p>
                        <p className="tp-num text-[11px] text-tp-muted">
                          {formatKg(op.estimatedKg)} · {formatCop(op.pricePerKgCop)}/kg
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="tp-num font-bold text-tp-petrol">
                          {formatCop(Math.round(op.estimatedKg * op.pricePerKgCop))}
                        </span>
                        <Link
                          to="/lotes"
                          className="text-xs font-medium text-tp-ocean hover:underline"
                        >
                          Gestionar →
                        </Link>
                      </div>
                    </div>
                  ))}
                  {opportunities.length === 0 &&
                    lots.map((lot) => (
                      <div
                        key={lot.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-tp-line bg-tp-white p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="tp-num font-bold text-tp-petrol">{lot.code}</span>
                            <Badge tone="success">{lot.status.replace(/_/g, ' ')}</Badge>
                          </div>
                          <p className="mt-0.5 font-medium text-tp-ink">
                            {lot.verifiedMaterial ?? lot.declaredMaterial}
                          </p>
                          <p className="tp-num text-[11px] text-tp-muted">
                            {formatKg(lot.verifiedWeightKg ?? lot.declaredWeightKg)} ·{' '}
                            {formatCop(lot.pricePerKgCop ?? 1500)}/kg
                          </p>
                        </div>
                        <Link
                          to="/lotes"
                          className="text-xs font-medium text-tp-ocean hover:underline"
                        >
                          Gestionar →
                        </Link>
                      </div>
                    ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
