import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Factory,
  Leaf,
  MapPinned,
  Package,
  Scale,
  Truck,
  Users,
  Wallet,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { last, ledger, match, net, type Entry } from './model';

export const introductions: Record<string, string> = {
  organizaciones: 'Solicita una vinculación o consulta el estado de los permisos de tu equipo.',
  fuentes: 'Consulta los puntos de origen, el material disponible y su frecuencia de recolección.',
  compradores: 'Compara los requisitos de compra, las cantidades mínimas y los precios por kilo.',
  lotes: 'Clasifica material, descarga códigos QR y consulta el recorrido de cada lote.',
  compatibilidad: 'Compara cada lote con las condiciones de compra antes de preparar una oferta.',
  entregas: 'Sigue cada acuerdo desde la primera oferta hasta la recepción y transformación.',
  jornadas: 'Planifica las jornadas y revisa el balance de material recuperado.',
  finanzas: 'Consulta facturas, pagos y costos en pesos colombianos.',
  impacto: 'Compara la recuperación comercial y ambiental sin duplicar los kilos de las jornadas.',
};

export const recordIcons: Record<string, LucideIcon> = {
  fuente: MapPinned,
  organizacion: Building2,
  requisito: Factory,
  jornada: Waves,
  lote: Package,
};

const qty = (n: number) => n.toLocaleString('es-CO');
const kg = (n: number) => qty(n) + ' kg';
const cop = (n: number) => '$' + qty(n);
const sum = (items: Entry[], key: string) => items.reduce((n, r) => n + Number(r.data[key] || 0), 0);

type Stat = [LucideIcon, string, string | number];
export function RegistryStats({ page, items, rows, events }: {
  page: string; items: Entry[]; rows: Entry[]; events: Map<string, Entry[]>;
}) {
  const latest = (r: Entry, kind: string) => last(events.get(r.id) ?? [], r.id, kind);
  const count = (kind: string) => items.filter((r) => latest(r, kind)).length;
  const totals = items.map((r) => ledger(events.get(r.id) ?? [], r));
  const buyers = rows.filter((r) => r.kind === 'requisito');
  const zones = new Set(items.map((r) => r.data.zone).filter(Boolean)).size;
  let stats: Stat[];
  switch (page) {
    case 'fuentes':
      stats = [
        [MapPinned, 'Fuentes', items.length],
        [
          CheckCircle2,
          'Disponibles',
          items.filter((r) => latest(r, 'verificar')?.data.available === 'Disponible').length,
        ],
        [Building2, 'Zonas', zones],
      ];
      break;
    case 'organizaciones':
      stats = [
        [Users, 'Solicitudes', items.length],
        [
          CheckCircle2,
          'Aprobadas',
          items.filter((r) => latest(r, 'validar')?.data.decision === 'Aprobada').length,
        ],
        [CalendarDays, 'Por revisar', items.length - count('validar')],
      ];
      break;
    case 'compradores':
      stats = [
        [Factory, 'Requisitos', items.length],
        [Package, 'Polímeros', new Set(items.map((r) => r.data.material)).size],
        [Scale, 'Mínimo acumulado', kg(sum(items, 'min'))],
      ];
      break;
    case 'jornadas':
      stats = [
        [CalendarDays, 'Jornadas', items.length],
        [Waves, 'Recuperado', kg(totals.reduce((n, t) => n + t.managed, 0))],
        [Leaf, 'Clasificado', kg(totals.reduce((n, t) => n + t.potential, 0))],
      ];
      break;
    case 'entregas':
      stats = [
        [Wallet, 'Con acuerdo', count('acuerdo')],
        [Truck, 'Despachados', count('despacho')],
        [CheckCircle2, 'Con recepción', count('recepcion')],
      ];
      break;
    case 'compatibilidad':
      stats = [
        [Package, 'Lotes', items.length],
        [Factory, 'Requisitos', buyers.length],
        [
          CheckCircle2,
          'Lotes compatibles',
          items.filter((r) => buyers.some((b) => match(r.data, b.data).ok)).length,
        ],
      ];
      break;
    case 'lotes':
      stats = [
        [Package, 'Lotes', items.length],
        [Scale, 'Peso neto', kg(items.reduce((n, r) => n + net(r.data), 0))],
        [CheckCircle2, 'Aceptado', kg(totals.reduce((n, t) => n + t.accepted, 0))],
      ];
      break;
    default:
      return null;
  }
  return (
    <section className="registry-stats" aria-label="Resumen de registros">
      {stats.map(([Icon, label, value]) => (
        <div key={label}>
          <span>
            <Icon size={21} />
          </span>
          <div>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        </div>
      ))}
    </section>
  );
}

export function RecordFacts({
  item,
  totals,
  page,
  rows,
}: {
  item: Entry;
  totals: ReturnType<typeof ledger>;
  page: string;
  rows: Entry[];
}) {
  const d = item.data;
  const closing = last(rows, item.id, 'cierre')?.data;
  const facts: Record<string, Record<string, string | undefined>> = {
    fuente: {
      Establecimiento: d.type,
      Material: d.material,
      'Peso estimado': d.estimate && kg(+d.estimate),
      Frecuencia: d.frequency,
    },
    requisito: {
      Material: d.material,
      'Pedido mínimo': d.min && kg(+d.min),
      'Precio por kg': d.price && cop(+d.price),
      Logística: d.logistics,
    },
    organizacion: {
      Tipo: d.type,
      'Rol solicitado': d.role?.toLowerCase(),
      Integrantes: d.members,
      Materiales: d.materials,
    },
    jornada: closing
      ? {
          Recuperado: kg(totals.managed),
          Clasificado: kg(totals.potential),
          Rechazado: kg(totals.rejected),
          Participantes: closing.participants,
        }
      : {
          Fecha: d.date,
          Entorno: d.type,
          Patrocinador: d.sponsor,
          Presupuesto: d.budget && cop(+d.budget),
        },
    lote: {
      Neto: kg(net(d)),
      Recibido: kg(totals.received),
      Aceptado: kg(totals.accepted),
      Transformado: kg(totals.transformed),
    },
    finanzas: {
      Costos: cop(totals.cost),
      'Por cobrar': cop(totals.pending),
      Cobrado: cop(totals.paid),
      Saldo: cop(totals.margin),
    },
  };
  const steps = [
    ['oferta', 'Oferta'],
    ['acuerdo', 'Acuerdo'],
    ['despacho', 'Despacho'],
    ['recepcion', 'Recepción'],
    ['transformacion', 'Transformación'],
  ] as const;
  return (
    <>
      {page === 'entregas' && (
        <ol className="shipment">
          {steps.map(([key, label], i) => {
            const logged = last(rows, item.id, key);
            return (
              <li key={key} data-logged={!!logged}>
                <span>{logged ? <CheckCircle2 size={16} /> : i + 1}</span>
                {label}
                <span className="sr-only">{logged ? 'registrada' : 'sin registro'}</span>
              </li>
            );
          })}
        </ol>
      )}
      <dl className="record-facts">
        {Object.entries(facts[page === 'finanzas' ? page : item.kind] ?? {}).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || 'Sin dato'}</dd>
          </div>
        ))}
      </dl>
      {closing?.destination && <p>{closing.destination}</p>}
    </>
  );
}
