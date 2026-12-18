import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Boxes, CircleCheck, Coins, PackageCheck, Recycle, Wallet } from 'lucide-react';
import { summary, type Entry } from './model';
import { Territory } from './Territory';

const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 });
const money = (amount: number) => '$' + number.format(amount);
const kg = (value: number) => number.format(value) + ' kg';

export function Overview({ rows, roots, page }: { rows: Entry[]; roots: Entry[]; page: string }) {
  const [financial, setFinancial] = useState(page === 'finanzas');
  const commercial = summary(
    rows,
    roots.filter((r) => r.data.line === 'Comercial'),
  );
  const environmental = summary(
    rows,
    roots.filter((r) => r.data.line !== 'Comercial'),
  );
  const totals = summary(rows, roots);
  const lots = roots.filter((r) => r.kind === 'lote').length;
  const events = roots.length - lots;
  const cards =
    page === 'finanzas'
      ? [
          {
            label: 'Saldo de caja',
            value: money(totals.margin),
            Icon: Wallet,
            caption: 'Cobros menos costos',
          },
          { label: 'Facturado', value: money(totals.invoice), Icon: Coins, caption: 'Total en COP' },
          {
            label: 'Cobrado',
            value: money(totals.paid),
            Icon: CircleCheck,
            caption: 'Pagos registrados',
          },
          {
            label: 'Por cobrar',
            value: money(totals.pending),
            Icon: PackageCheck,
            caption: 'Saldo de facturas',
          },
        ]
      : [
          {
            label: 'Material gestionado',
            value: kg(totals.managed),
            Icon: Recycle,
            caption:
              events +
              (events === 1 ? ' jornada' : ' jornadas') +
              ' · ' +
              lots +
              (lots === 1 ? ' lote' : ' lotes'),
          },
          {
            label: 'Material recibido',
            value: kg(totals.received),
            Icon: Boxes,
            caption: 'Peso neto en destino',
          },
          {
            label: 'Material aceptado',
            value: kg(totals.accepted),
            Icon: PackageCheck,
            caption: totals.received
              ? number.format(Math.round((1000 * totals.accepted) / totals.received) / 10) +
                ' % de lo recibido'
              : 'Sin recepciones',
          },
          { label: 'Saldo de caja', value: money(totals.margin), Icon: Wallet, caption: 'Saldo en COP' },
        ];
  const series = financial
    ? ([
        ['Facturado', 'invoice'],
        ['Cobrado', 'paid'],
        ['Costos', 'cost'],
        ['Por cobrar', 'pending'],
      ] as const)
    : ([
        ['Gestionado', 'managed'],
        ['Recibido', 'received'],
        ['Aceptado', 'accepted'],
        ['Rechazado', 'rejected'],
      ] as const);
  const shareKey = financial ? 'paid' : 'managed';
  const share = totals[shareKey] ? (commercial[shareKey] / totals[shareKey]) * 100 : 0;
  const max = Math.max(1, ...series.map(([, key]) => totals[key]));
  const format = financial ? money : kg;
  return (
    <>
      <section className="stat-grid" aria-label="Indicadores principales" aria-live="polite">
        {cards.map(({ label, value, Icon, caption }) => (
          <article className="stat" key={label}>
            <div>
              <span>
                <Icon size={19} aria-hidden="true" />
              </span>
              {label}
            </div>
            <strong>{value}</strong>
            <small>{caption}</small>
          </article>
        ))}
      </section>
      <div className="overview-grid">
        <section className="record flow-chart">
          <header>
            <h2>{financial ? 'Balance financiero' : 'Flujo de material'}</h2>
            <div role="group" aria-label="Métrica del gráfico">
              <button aria-pressed={!financial} onClick={() => setFinancial(false)}>
                Kg
              </button>
              <button aria-pressed={financial} onClick={() => setFinancial(true)}>
                COP
              </button>
            </div>
          </header>
          <div className="flow-key">
            <span>Comercial</span>
            <span>Ambiental</span>
          </div>
          <dl>
            {series.map(([label, key], index) => (
              <div key={index}>
                <dt>{label}</dt>
                <dd>
                  <div className="flow-track" aria-hidden="true">
                    <i style={{ transform: `scaleX(${commercial[key] / max})` }} />
                    <i style={{ transform: `translateX(${commercial[key] / max * 100}%) scaleX(${environmental[key] / max})` }} />
                  </div>
                  <b>{format(totals[key])}</b>
                  <span className="sr-only">
                    Comercial {format(commercial[key])} · Ambiental {format(environmental[key])}
                  </span>
                  <span className="flow-tip" aria-hidden="true">
                    Comercial {format(commercial[key])} · Ambiental {format(environmental[key])}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          <footer>
            {page === 'dashboard' ? (
              <Link to={financial ? '/finanzas' : '/impacto'}>
                Ver {financial ? 'finanzas' : 'informe de impacto'} <ArrowUpRight size={15} />
              </Link>
            ) : (
              <a href="#desglose">
                Comparar las dos líneas <ArrowUpRight size={15} />
              </a>
            )}
          </footer>
        </section>
        {page === 'dashboard' ? (
          <Territory rows={rows} roots={roots} />
        ) : (
          <section className="record share-panel">
            <h2>{financial ? 'Cobros por línea' : 'Origen del material'}</h2>
            <div
              className="share-donut"
              style={{
                background: totals[shareKey]
                  ? 'conic-gradient(var(--green) ' + share + '%, var(--blue) 0)'
                  : 'var(--line)',
              }}
            >
              <div>
                <small>{financial ? 'Cobrado' : 'Gestionado'}</small>
                <strong>{format(totals[shareKey])}</strong>
              </div>
            </div>
            <div className="flow-key">
              <span>
                Comercial <b>{format(commercial[shareKey])}</b>
              </span>
              <span>
                Ambiental <b>{format(environmental[shareKey])}</b>
              </span>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
