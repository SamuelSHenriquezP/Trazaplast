import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  BarChart3,
  Clock,
  DollarSign,
  Factory,
  Globe2,
  Layers,
  MapPin,
  PackageCheck,
  Plus,
  Recycle,
  Sparkles,
  Waves,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/Badge';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { KpiCard } from '@/components/KpiCard';
import { PageHeader } from '@/components/PageHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Skeleton } from '@/components/Skeleton';
import { TruthBadge } from '@/components/TruthBadge';
import { computeZoneActivity } from '@/domain/geo/zoneMetrics';
import { useMapCamera } from '@/features/map/MapCameraContext';
import { ZERO_PADDING, ZONE_CATEGORY_META } from '@/features/map/mapConstants';
import {
  calculateEstimatedGrossCop,
  formatCop,
  formatKg,
  GROSS_INCOME_DISCLAIMER,
} from '@/lib/formatters';
import { LAYOUT_IDS, pageTransition } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { TerritorialZone, ZoneCategory } from '@/types/domain';

type DateRangeKey = '7d' | '30d' | '90d';
type PanelTabKey = 'oportunidades' | 'solicitudes' | 'actividad';

/**
 * Dashboard principal operativo (/dashboard).
 * Módulo limpio sin mapa incrustado: KPIs ejecutivos, actividad por sectores de Cartagena,
 * pulso operativo (oportunidades, solicitudes, actividad) y bloque de analítica Fase 5.
 */
export function DashboardPage() {
  const navigate = useNavigate();
  const { buyerRequests, opportunities, lots, reports } = useDemoRepository();
  const { applyStage, zones, geoLoading, selectZone } = useMapCamera();

  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [panelTab, setPanelTab] = useState<PanelTabKey>('oportunidades');
  const [categoryFilter, setCategoryFilter] = useState<ZoneCategory | 'all'>('all');

  // El Dashboard no muestra el mapa 3D: activa el velo limpio #F5F6F0/94
  useEffect(() => {
    applyStage({
      mode: 'veiled',
      padding: ZERO_PADDING,
      interaction: 'none',
      drift: false,
    });
  }, [applyStage]);

  const filteredByDate = useMemo(() => {
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
    const cutoffMs = Date.now() - days * 86_400_000;
    const within = (iso: string) => {
      const ts = Date.parse(iso);
      return Number.isNaN(ts) || ts >= cutoffMs;
    };
    return {
      lots: lots.filter((l) => within(l.createdAt)),
      reports: reports.filter((r) => within(r.reportedAt)),
      opportunities: opportunities.filter((o) => within(o.createdAt)),
    };
  }, [lots, reports, opportunities, dateRange]);

  const metrics = useMemo(() => {
    const priceByRequest = new Map(buyerRequests.map((r) => [r.id, r.pricePerKgCop]));
    const defaultPrice = buyerRequests[0]?.pricePerKgCop ?? 1500;
    const uniqueLots = new Map(filteredByDate.lots.map((l) => [l.id, l]));
    let declaredKg = 0;
    let verifiedKg = 0;
    let deliveredKg = 0;
    let confirmedIncomeCop = 0;
    for (const lot of uniqueLots.values()) {
      declaredKg += lot.declaredWeightKg;
      if (typeof lot.verifiedWeightKg === 'number') verifiedKg += lot.verifiedWeightKg;
      if (lot.status === 'entregado' || lot.status === 'aprovechamiento_confirmado') {
        const effectiveKg = lot.verifiedWeightKg ?? lot.declaredWeightKg;
        deliveredKg += effectiveKg;
        const unitPrice =
          lot.pricePerKgCop ??
          (lot.buyerRequestId ? priceByRequest.get(lot.buyerRequestId) : undefined) ??
          defaultPrice;
        confirmedIncomeCop += calculateEstimatedGrossCop(effectiveKg, unitPrice);
      }
    }

    const activeDemandKg = buyerRequests
      .filter((r) => r.status === 'abierta' || r.status === 'en_cumplimiento')
      .reduce((sum, r) => sum + Math.max(0, r.targetQuantityKg - r.fulfilledKg), 0);

    const estimatedGrossCop = filteredByDate.opportunities.reduce(
      (sum, op) => sum + calculateEstimatedGrossCop(op.estimatedKg, op.pricePerKgCop),
      0,
    );

    return {
      declaredKg,
      verifiedKg,
      deliveredKg,
      activeDemandKg,
      estimatedGrossCop,
      confirmedIncomeCop,
      lotsCount: uniqueLots.size,
      activeRequestsCount: buyerRequests.filter(
        (r) => r.status === 'abierta' || r.status === 'en_cumplimiento',
      ).length,
    };
  }, [filteredByDate, buyerRequests]);

  const openOpportunities = useMemo(
    () =>
      filteredByDate.opportunities.filter(
        (o) => o.status !== 'completada' && o.status !== 'cancelada',
      ),
    [filteredByDate.opportunities],
  );

  const sectorRows = useMemo(() => {
    const filtered =
      categoryFilter === 'all'
        ? zones
        : zones.filter((z) => z.zoneCategory === categoryFilter);
    return filtered.map((zone) => ({
      zone,
      activity: computeZoneActivity({
        zoneId: zone.id,
        buyerRequests,
        opportunities: filteredByDate.opportunities,
        reports: filteredByDate.reports,
        lots: filteredByDate.lots,
      }),
    }));
  }, [zones, categoryFilter, buyerRequests, filteredByDate]);

  const handleOpenSectorInMap = (zone: TerritorialZone) => {
    selectZone(zone);
    navigate('/mapa');
  };

  return (
    <motion.div
      {...pageTransition}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      {/* Encabezado y controles superiores */}
      <PageHeader
        eyebrow="Resumen operativo · Cartagena"
        title="Transformando Cartagena, un residuo a la vez."
        description="Consulta la actividad de recuperación y aprovechamiento de plástico en la ciudad."
        actions={
          <>
            <SegmentedControl
              ariaLabel="Periodo de consulta"
              layoutId={LAYOUT_IDS.dateRange}
              value={dateRange}
              onChange={setDateRange}
              options={[
                { value: '7d', label: '7 días' },
                { value: '30d', label: '30 días' },
                { value: '90d', label: '90 días' },
              ]}
            />
            <ButtonLink
              to="/mapa"
              variant="secondary"
              icon={<Globe2 className="h-4 w-4 text-tp-ocean" />}
            >
              Abrir Mapa 3D
            </ButtonLink>
            <ButtonLink
              to="/reportes"
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
            >
              Registrar material
            </ButtonLink>
          </>
        }
      />

      {/* 4 KpiCard superiores */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Kilogramos recuperados"
          value={metrics.verifiedKg > 0 ? metrics.verifiedKg : metrics.declaredKg}
          format={formatKg}
          icon={Recycle}
          truth={metrics.verifiedKg > 0 ? 'verified' : 'declared'}
          hint={`${metrics.lotsCount} lote(s)`}
          breakdown={[
            { label: 'Declarado', value: formatKg(metrics.declaredKg), truth: 'declared' },
            { label: 'Verificado', value: formatKg(metrics.verifiedKg), truth: 'verified' },
          ]}
        />

        <KpiCard
          label="Material entregado"
          value={metrics.deliveredKg}
          format={formatKg}
          icon={PackageCheck}
          truth="confirmed"
          hint="Recepciones confirmadas"
        />

        <KpiCard
          label="Ingresos generados"
          value={metrics.estimatedGrossCop}
          format={formatCop}
          icon={DollarSign}
          truth="estimated"
          hint="Ingreso bruto estimado"
          breakdown={[
            {
              label: 'Estimado',
              value: formatCop(metrics.estimatedGrossCop),
              truth: 'estimated',
            },
            {
              label: 'Confirmado',
              value: formatCop(metrics.confirmedIncomeCop),
              truth: 'confirmed',
            },
          ]}
        />

        <KpiCard
          label="Demanda industrial activa"
          value={metrics.activeDemandKg}
          format={formatKg}
          icon={Factory}
          truth="demo"
          hint={`${metrics.activeRequestsCount} solicitud(es) abiertas`}
        />
      </div>

      {/* Área central limpia (sin mapa): 65% Resumen territorial por sectores / 35% Pulso operativo */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[65fr_35fr]">
        {/* Tabla/Resumen territorial en vivo */}
        <Card className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="tp-eyebrow">Actividad territorial por sector</p>
              <h2 className="mt-1 text-lg font-bold text-tp-ink">
                Playas, canales y zonas turísticas de Cartagena
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-tp-line bg-tp-bg p-0.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`min-h-8 cursor-pointer rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  categoryFilter === 'all'
                    ? 'bg-tp-petrol text-tp-bg'
                    : 'text-tp-muted hover:text-tp-ink'
                }`}
              >
                Todos
              </button>
              {(['playa', 'canal', 'zona_turistica'] as ZoneCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-8 cursor-pointer rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    categoryFilter === cat
                      ? 'bg-tp-petrol text-tp-bg'
                      : 'text-tp-muted hover:text-tp-ink'
                  }`}
                >
                  {ZONE_CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          {geoLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-tp-line text-[11px] font-medium tracking-[0.06em] text-tp-muted uppercase">
                    <th className="py-2.5 pr-3">Sector</th>
                    <th className="px-3 py-2.5">Categoría</th>
                    <th className="px-3 py-2.5 text-right">Puntos</th>
                    <th className="px-3 py-2.5 text-right">Declarado</th>
                    <th className="px-3 py-2.5 text-right">Verificado</th>
                    <th className="py-2.5 pl-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tp-line">
                  {sectorRows.map(({ zone, activity }) => (
                    <tr key={zone.id} className="transition-colors hover:bg-tp-bg/70">
                      <td className="py-3 pr-3 font-medium text-tp-ink">{zone.name}</td>
                      <td className="px-3 py-3">
                        <Badge tone="action">
                          <Waves className="h-3 w-3" />
                          {zone.categoryLabel}
                        </Badge>
                      </td>
                      <td className="tp-num px-3 py-3 text-right text-tp-ink">
                        {activity.reportsCount}
                      </td>
                      <td className="tp-num px-3 py-3 text-right text-tp-muted">
                        {formatKg(activity.declaredRecoveredKg)}
                      </td>
                      <td className="tp-num px-3 py-3 text-right font-medium text-tp-success">
                        {formatKg(activity.verifiedRecoveredKg)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenSectorInMap(zone)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-tp-ocean hover:bg-tp-ice"
                        >
                          Ver en 3D
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Panel operativo derecho (35%) */}
        <Card className="flex min-h-[380px] flex-col gap-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="tp-eyebrow">Pulso operativo</p>
              <TruthBadge kind="demo" />
            </div>
            <SegmentedControl
              ariaLabel="Secciones del panel operativo"
              layoutId={LAYOUT_IDS.panelTabs}
              value={panelTab}
              onChange={setPanelTab}
              className="w-full justify-between"
              options={[
                { value: 'oportunidades', label: `Oportunidades (${openOpportunities.length})` },
                { value: 'solicitudes', label: `Solicitudes (${buyerRequests.length})` },
                { value: 'actividad', label: `Actividad (${lots.length + reports.length})` },
              ]}
            />
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {panelTab === 'oportunidades' &&
              (openOpportunities.length > 0 ? (
                openOpportunities.map((op) => (
                  <div key={op.id} className="rounded-xl border border-tp-line bg-tp-bg p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-tp-ink">{op.title}</p>
                      <Badge tone="action">{op.code}</Badge>
                    </div>
                    <p className="tp-num mt-1 text-xs text-tp-muted">
                      {formatKg(op.estimatedKg)} · {formatCop(op.pricePerKgCop)}/kg
                    </p>
                    <p className="mt-2 text-[11px] text-tp-muted">{GROSS_INCOME_DISCLAIMER}</p>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={<Sparkles className="h-5 w-5" />}
                  title="Sin oportunidades activas aún"
                  description="El repositorio local inicia limpio sin empresas ni precios inventados. Abre el Mapa 3D o registra un punto para comenzar."
                  action={
                    <ButtonLink to="/mapa" variant="primary" size="sm">
                      Abrir Mapa 3D
                    </ButtonLink>
                  }
                />
              ))}

            {panelTab === 'solicitudes' &&
              (buyerRequests.length > 0 ? (
                buyerRequests.map((req) => {
                  const pct = Math.min(
                    100,
                    Math.round((req.fulfilledKg / Math.max(1, req.targetQuantityKg)) * 100),
                  );
                  return (
                    <div key={req.id} className="rounded-xl border border-tp-line bg-tp-bg p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-tp-ink">{req.buyerName}</p>
                        <span className="tp-num text-xs font-medium text-tp-ocean">
                          {formatCop(req.pricePerKgCop)}/kg
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-tp-muted">
                        {req.materialLabel} · {req.frequency}
                      </p>
                      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-tp-line">
                        <div
                          className="h-full rounded-full bg-tp-ocean"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="tp-num mt-1 text-[11px] text-tp-muted">
                        {formatKg(req.fulfilledKg)} / {formatKg(req.targetQuantityKg)} ({pct}%)
                      </p>
                    </div>
                  );
                })
              ) : (
                <EmptyState
                  icon={<Factory className="h-5 w-5" />}
                  title="Sin solicitudes industriales"
                  description="Publica demanda recurrente con precio de referencia por kilogramo y punto de recepción desde el módulo de Oportunidades."
                  action={
                    <ButtonLink to="/oportunidades" variant="secondary" size="sm">
                      Abrir Oportunidades
                    </ButtonLink>
                  }
                />
              ))}

            {panelTab === 'actividad' &&
              (lots.length + reports.length > 0 ? (
                <>
                  {reports.slice(0, 6).map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-tp-line bg-tp-bg p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-tp-ink">{rep.title}</p>
                        <p className="tp-num mt-0.5 text-xs text-tp-muted">
                          {rep.code} · {rep.declaredMaterial}
                        </p>
                      </div>
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-tp-coral" />
                    </div>
                  ))}
                  {lots.slice(0, 6).map((lot) => (
                    <div
                      key={lot.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-tp-line bg-tp-bg p-3"
                    >
                      <div className="min-w-0">
                        <p className="tp-num truncate text-sm font-medium text-tp-ink">
                          {lot.code}
                        </p>
                        <p className="tp-num mt-0.5 text-xs text-tp-muted">
                          {formatKg(lot.declaredWeightKg)} · {lot.declaredMaterial}
                        </p>
                      </div>
                      <Layers className="mt-0.5 h-4 w-4 shrink-0 text-tp-success" />
                    </div>
                  ))}
                </>
              ) : (
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title="Sin actividad reciente"
                  description="Marca un punto de residuos en el mapa 3D para verlo reflejado aquí en tiempo real."
                  action={
                    <ButtonLink to="/mapa" variant="primary" size="sm">
                      Marcar punto en el mapa
                    </ButtonLink>
                  }
                />
              ))}
          </div>
        </Card>
      </div>

      {/* Bloque inferior con analítica Recharts en vivo */}
      <section className="space-y-4 border-t border-tp-line pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="tp-eyebrow">Analítica de impacto en vivo</p>
            <h2 className="mt-1 text-lg font-bold text-tp-ink">
              Recuperación por sector y cumplimiento industrial
            </h2>
          </div>
          <ButtonLink to="/impacto" variant="secondary" size="sm" icon={<BarChart3 className="h-3.5 w-3.5" />}>
            Abrir Dashboard de Impacto
          </ButtonLink>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-tp-ink">Kg declarados vs. verificados por sector</span>
              <span className="text-tp-muted">Conteo único por lote</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sectorRows.map(({ zone, activity }) => ({
                    sector: zone.name,
                    declarado: activity.declaredRecoveredKg,
                    verificado: activity.verifiedRecoveredKg,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#DDE3E0" />
                  <XAxis dataKey="sector" tick={{ fontSize: 11, fill: '#64736F' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64736F' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #DDE3E0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      boxShadow: '0 10px 30px -12px rgba(20, 50, 47, 0.16)',
                    }}
                  />
                  <Bar dataKey="declarado" name="Declarado (kg)" fill="#397D9B" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="verificado" name="Verificado (kg)" fill="#36845B" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-tp-ink">Cumplimiento de demanda industrial</span>
              <span className="text-tp-muted">Comprometido vs. cumplido</span>
            </div>
            <div className="space-y-3 text-xs">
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
                  <div key={req.id} className="space-y-1.5 rounded-xl border border-tp-line bg-tp-bg/70 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-tp-ink">
                        {req.code} · {req.materialLabel}
                      </span>
                      <span className="tp-num font-bold text-tp-success">{fulfilledPct} %</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-tp-line/70">
                      <div
                        className="h-full rounded-full bg-tp-ocean/50"
                        style={{ width: `${committedPct}%` }}
                      />
                    </div>
                    <div className="tp-num flex justify-between text-[11px] text-tp-muted">
                      <span>Comprometido: {formatKg(req.committedKg)}</span>
                      <span>Verificado: {formatKg(req.fulfilledKg)} / {formatKg(req.targetQuantityKg)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </section>
    </motion.div>
  );
}
