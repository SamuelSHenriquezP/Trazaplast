import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Bot,
  Building2,
  Clock,
  Coins,
  Layers,
  MapPin,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/Badge';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { KpiCard } from '@/components/KpiCard';
import { PageHeader } from '@/components/PageHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TruthBadge } from '@/components/TruthBadge';
import { ASSISTANT_TOOL_POLICIES } from '@/domain/assistant/assistantTools';
import {
  computeImpactMetrics,
  type ImpactDateRange,
} from '@/domain/impact/impactMetrics';
import { useMapCamera } from '@/features/map/MapCameraContext';
import { ZERO_PADDING } from '@/features/map/mapConstants';
import { formatCop, formatKg } from '@/lib/format';
import { EASE_EDITORIAL, LAYOUT_IDS, pageTransition } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { ZoneCategory } from '@/types/domain';

export function ImpactPage() {
  const { reports, opportunities, lots, deliveries, buyerRequests } = useDemoRepository();
  const { applyStage } = useMapCamera();

  const [dateRange, setDateRange] = useState<ImpactDateRange>('all');
  const [zoneCategory, setZoneCategory] = useState<ZoneCategory | 'all'>('all');
  const [material, setMaterial] = useState<string>('all');
  const [organization, setOrganization] = useState<string>('all');

  useEffect(() => {
    applyStage({
      mode: 'veiled',
      padding: ZERO_PADDING,
      interaction: 'none',
      drift: false,
    });
  }, [applyStage]);

  const organizations = useMemo(() => {
    const set = new Set<string>();
    for (const l of lots) {
      if (l.organizationName) set.add(l.organizationName);
    }
    return Array.from(set);
  }, [lots]);

  const metrics = useMemo(
    () =>
      computeImpactMetrics({
        reports,
        opportunities,
        lots,
        deliveries,
        buyerRequests,
        filters: { dateRange, zoneCategory, material, organization },
      }),
    [reports, opportunities, lots, deliveries, buyerRequests, dateRange, zoneCategory, material, organization],
  );

  const assistantTools = useMemo(() => Object.values(ASSISTANT_TOOL_POLICIES), []);

  return (
    <motion.div
      {...pageTransition}
      className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8"
    >
      <PageHeader
        eyebrow="Trazabilidad ambiental y económica · SPEC Sección 15"
        title="Dashboard de Impacto"
        description="Métricas consolidadas con conteo único por lote (sin duplicar al cambiar de estado) y separación estricta entre valores estimados, declarados y verificados."
        actions={
          <ButtonLink to="/mapa" variant="secondary" size="sm" icon={<MapPin className="h-4 w-4" />}>
            Explorar Mapa 3D
          </ButtonLink>
        }
      />

      {/* Filtros */}
      <Card className="grid gap-3 md:grid-cols-4 text-xs">
        <div>
          <label className="mb-1 block font-medium text-tp-muted">Rango de fecha</label>
          <SegmentedControl
            ariaLabel="Rango de fechas"
            layoutId={LAYOUT_IDS.dateRange}
            value={dateRange}
            onChange={(v) => setDateRange(v as ImpactDateRange)}
            options={[
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
              { value: '90d', label: '90d' },
              { value: 'all', label: 'Todo' },
            ]}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium text-tp-muted">Categoría territorial</label>
          <select
            value={zoneCategory}
            onChange={(e) => setZoneCategory(e.target.value as ZoneCategory | 'all')}
            className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
          >
            <option value="all">Toda Cartagena</option>
            <option value="playa">Playas</option>
            <option value="canal">Canales</option>
            <option value="zona_turistica">Zonas turísticas</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block font-medium text-tp-muted">Material</label>
          <select
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
          >
            <option value="all">Todos</option>
            <option value="pet">PET</option>
            <option value="hdpe">HDPE</option>
            <option value="pp">PP</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block font-medium text-tp-muted">Organización</label>
          <select
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
          >
            <option value="all">Todas</option>
            {organizations.map((org) => (
              <option key={org} value={org}>
                {org}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* KPIs principales separados por veracidad */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Material recuperado (declarado)"
          value={metrics.declaredRecoveredKg}
          format={(n) => formatKg(Math.round(n * 10) / 10)}
          icon={Scale}
          truth="declared"
          hint={`${metrics.lotsRegistered} lote(s) únicos registrados`}
        />
        <KpiCard
          label="Material verificado en báscula"
          value={metrics.verifiedRecoveredKg}
          format={(n) => formatKg(Math.round(n * 10) / 10)}
          icon={ShieldCheck}
          truth="verified"
          hint={`Entregado: ${formatKg(metrics.deliveredKg)}`}
        />
        <KpiCard
          label="Aprovechamiento confirmado"
          value={metrics.utilizationConfirmedKg}
          format={(n) => formatKg(Math.round(n * 10) / 10)}
          icon={Award}
          truth="verified"
          hint="Solo con evidencia documental adjunta"
        />
        <KpiCard
          label="Reportes ciudadanos"
          value={metrics.reportsReceived}
          format={(n) => String(Math.round(n))}
          icon={MapPin}
          truth="declared"
          hint={`${metrics.reportsPending} pendientes · no suman kg`}
        />
      </div>

      {/* KPIs operativos secundarios */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex items-center justify-between text-xs">
          <div>
            <p className="text-tp-muted">Operaciones completadas</p>
            <p className="tp-num mt-0.5 text-lg font-bold text-tp-ink">
              {metrics.operationsCompleted}
            </p>
          </div>
          <Layers className="h-5 w-5 text-tp-ocean" />
        </Card>
        <Card className="flex items-center justify-between text-xs">
          <div>
            <p className="text-tp-muted">Organizaciones participantes</p>
            <p className="tp-num mt-0.5 text-lg font-bold text-tp-ink">
              {metrics.participatingOrganizations}
            </p>
          </div>
          <Building2 className="h-5 w-5 text-tp-petrol" />
        </Card>
        <Card className="flex items-center justify-between text-xs">
          <div>
            <p className="text-tp-muted">Tiempo prom. atención</p>
            <p className="tp-num mt-0.5 text-lg font-bold text-tp-ink">
              {metrics.avgAttentionHours !== null ? `${metrics.avgAttentionHours} h` : 'Sin entregas aún'}
            </p>
          </div>
          <Clock className="h-5 w-5 text-tp-coral" />
        </Card>
        <Card tone="estimated" className="flex items-center justify-between text-xs">
          <div>
            <p className="text-tp-muted">Potencial abierto (estimado)</p>
            <p className="tp-num mt-0.5 text-lg font-bold text-tp-petrol">
              {formatKg(metrics.estimatedKgFromOpportunities)}
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-tp-coral" />
        </Card>
      </div>

      {/* Gráficas Recharts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-tp-ink">Concentración por sector</h2>
              <p className="text-xs text-tp-muted">Kg declarados vs. verificados (conteo único por lote)</p>
            </div>
            <BarChart3 className="h-4 w-4 text-tp-ocean" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  metrics.sectorConcentration.length > 0
                    ? metrics.sectorConcentration
                    : [{ sector: 'Sin datos', reportes: 0, kgDeclarados: 0, kgVerificados: 0 }]
                }
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE3E0" />
                <XAxis dataKey="sector" tick={{ fontSize: 11, fill: '#64736F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64736F' }} />
                <Tooltip />
                <Bar dataKey="kgDeclarados" name="Declarado (kg)" fill="#397D9B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="kgVerificados" name="Verificado (kg)" fill="#36845B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-tp-ink">Evolución temporal de recuperaciones</h2>
              <p className="text-xs text-tp-muted">Separación diaria entre kg declarados y verificados</p>
            </div>
            <TruthBadge kind="declared" label="Serie trazable" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={
                  metrics.temporalSeries.length > 0
                    ? metrics.temporalSeries
                    : [{ fecha: 'Hoy', declaradosKg: 0, verificadosKg: 0 }]
                }
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE3E0" />
                <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: '#64736F' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64736F' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="declaradosKg"
                  name="Declarado (kg)"
                  stroke="#397D9B"
                  fill="#D9E8EB"
                />
                <Area
                  type="monotone"
                  dataKey="verificadosKg"
                  name="Verificado (kg)"
                  stroke="#36845B"
                  fill="#B9CEC3"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Distribución de materiales + Simulación económica transparente */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-sm font-bold text-tp-ink">Distribución por material</h2>
          {metrics.materialDistribution.length === 0 ? (
            <p className="text-xs text-tp-muted">
              Aún no hay lotes en el rango filtrado.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {metrics.materialDistribution.map((row) => {
                const maxKg = Math.max(
                  1,
                  ...metrics.materialDistribution.map((m) => m.kg),
                );
                const pct = Math.round((row.kg / maxKg) * 100);
                return (
                  <div key={row.material}>
                    <div className="flex justify-between">
                      <span className="font-medium text-tp-ink">{row.material}</span>
                      <span className="tp-num font-bold text-tp-petrol">{formatKg(row.kg)}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-tp-line/70">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                        className="h-full rounded-full bg-tp-petrol"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card tone="estimated" className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-tp-ink">
              <Coins className="h-4 w-4 text-tp-coral" />
              Simulación económica de impacto comunitario
            </h2>
            <TruthBadge kind="simulated" label="Simulación · No es dinero real" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-tp-line bg-tp-white p-3">
              <p className="text-tp-muted">Valor ref. material</p>
              <p className="tp-num mt-0.5 text-base font-bold text-tp-petrol">
                {formatCop(metrics.economicSimulation.materialValueCop)}
              </p>
            </div>
            <div className="rounded-xl border border-tp-line bg-tp-white p-3">
              <p className="text-tp-muted">Remuneración recuperador (bruto)</p>
              <p className="tp-num mt-0.5 text-base font-bold text-tp-success">
                {formatCop(metrics.economicSimulation.recovererRemunerationCop)}
              </p>
            </div>
            <div className="rounded-xl border border-dashed border-tp-muted/50 bg-tp-sand/40 p-2.5">
              <p className="text-tp-muted">Posible aporte ambiental (5 %)</p>
              <p className="tp-num font-bold text-tp-ink">
                {formatCop(metrics.economicSimulation.environmentalFundCop)}
              </p>
            </div>
            <div className="rounded-xl border border-dashed border-tp-muted/50 bg-tp-sand/40 p-2.5">
              <p className="text-tp-muted">Educación (3 %) + Playas (2 %)</p>
              <p className="tp-num font-bold text-tp-ink">
                {formatCop(
                  metrics.economicSimulation.educationInvestmentCop +
                    metrics.economicSimulation.beachProtectionCop,
                )}
              </p>
            </div>
          </div>

          <p className="leading-relaxed text-tp-muted">
            {metrics.economicSimulation.methodologyNote}
          </p>
        </Card>
      </div>

      {/* Arquitectura preparada: 9 herramientas del Asistente Operativo (SPEC Sección 16) */}
      <Card className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-tp-ink">
              <Bot className="h-4 w-4 text-tp-ocean" />
              Asistente Operativo · Contratos de Function Calling (9 herramientas)
            </h2>
            <p className="text-tp-muted">
              Contratos tipados con Zod y control de roles listos para Fase 2 del asistente (aprobación humana obligatoria en mutaciones).
            </p>
          </div>
          <Badge tone="info">Visión futura · Contratos listos</Badge>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {assistantTools.map((tool) => (
            <div key={tool.name} className="rounded-xl border border-tp-line bg-tp-bg/60 p-2.5">
              <div className="flex items-center justify-between gap-1">
                <code className="text-[11px] font-bold text-tp-petrol">{tool.name}</code>
                <Badge tone={tool.requiresHumanApproval ? 'warning' : 'neutral'}>
                  {tool.requiresHumanApproval ? 'Aprobación humana' : 'Lectura'}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-tp-muted">{tool.description}</p>
            </div>
          ))}
        </div>
      </Card>
    </motion.div>
  );
}
