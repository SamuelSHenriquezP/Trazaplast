import { doc, updateDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/services/firebase/firebaseConfig';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Plus, RefreshCw, FileDown, WifiOff } from 'lucide-react';
import { generateQrDataUrl } from '@/lib/qrCode';
import { validateAndCompressImage } from '@/services/ai/aiProvider';
import { useChain, api } from './context';
import { isPresentation } from '@/presentation';
import { presentationActor } from './presentation';
import {
  classification,
  allowed,
  actions,
  authorize,
  fields,
  labels,
  last,
  ledger,
  match,
  modules,
  net,
  permissions,
  summary,
  titles,
  type Data,
  type Entry,
} from './model';
import './chain.css';
const money = (n: number) => '$' + n.toLocaleString('es-CO');
const name = (r: Entry) =>
  r.data.name || [r.data.material, r.data.color, net(r.data) + ' kg'].join(' · ');
const label = (kind: string, key: string) =>
  labels[key] ||
  String(
    fields[kind]?.[key] ||
      ({ zone: 'Zona', origin: 'Origen', line: 'Línea', lat: 'Latitud', lng: 'Longitud' } as Data)[
        key
      ] ||
      key,
  )
    .split('|')[0]!
    .replace('?', '');
const files = ['before', 'after', 'photo'];
const stage = (rows: Entry[], r: Entry) =>
  rows
    .filter((e) => e.parent === r.id && !['lote', 'costo', 'factura', 'pago'].includes(e.kind))
    .at(-1);
function Edit({
  kind,
  parent,
  draft,
  done,
}: {
  kind: string;
  parent?: Entry;
  draft?: Data;
  done: () => void;
}) {
  const { rows, save } = useChain();
  const [busy, set] = useState(false),
    [error, err] = useState('');
  const [parts, split] = useState(0);
  const [weight, weigh] = useState('');
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = new FormData(ev.currentTarget);
    set(true);
    err('');
    try {
      const data: Data = {};
      for (const key of Object.keys(fields[kind]!)) {
        const v = form.get(key);
        if (v instanceof File)
          data[key] = v.size ? (await validateAndCompressImage(v)).dataUrl : draft?.[key] || '';
        else data[key] = form.getAll(key).join(',');
      }
      if (parts)
        data.fractions = Array.from({ length: parts }, (_, i) =>
          ['material', 'condition', 'kg'].map((k) => form.get(k + i)).join(' · '),
        ).join(' / ');
      await save(kind, parent?.id || null, data);
      done();
    } catch (e) {
      err(e instanceof Error ? e.message : 'Verifica los campos');
    } finally {
      set(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className="record space-y-4"
      onChange={(e) => {
        const f = new FormData(e.currentTarget);
        if (f.has('gross'))
          weigh(String(net({ gross: String(f.get('gross')), tare: String(f.get('tare')) })));
      }}
    >
      <h2>
        {titles[kind]} {parent && ' · ' + name(parent)}
      </h2>
      {kind === 'lote' && (
        <p>
          Confirma visualmente cada dato. La fotografía y la sugerencia automática no certifican el
          polímero. <Link to="/reportes">Abrir cámara</Link>
        </p>
      )}
      {draft && (
        <p>
          Propuesta editable ·{' '}
          {Object.entries(draft)
            .filter(([k]) => k !== 'photo')
            .map(([, v]) => v)
            .join(' / ')}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(fields[kind]!).map(([key, f]) => {
          if (key === 'fractions')
            return (
              <div key={key} className="col-span-full space-y-2">
                <p>
                  El material principal recibe el saldo del potencial total después de descontar
                  estas fracciones.
                </p>
                {Array.from({ length: parts }, (_, i) => (
                  <div key={i} className="grid grid-cols-3 gap-2">
                    {(['material', 'condition'] as const).map((k) => (
                      <label key={k}>
                        {labels[k]}
                        <select name={k + i}>
                          {classification[k].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                    <label>
                      kg
                      <input name={'kg' + i} type="number" step="0.001" min="0.001" required />
                    </label>
                  </div>
                ))}
                <button type="button" disabled={parts >= 9} onClick={() => split(parts + 1)}>
                  Añadir fracción
                </button>
                {parts > 0 && (
                  <button type="button" onClick={() => split(parts - 1)}>
                    Quitar última
                  </button>
                )}
              </div>
            );
          const type = typeof f === 'string' ? f.split('|')[1] : '';
          const multi = kind === 'requisito' && ['color', 'form', 'condition'].includes(key);
          const val = draft?.[key] || '';
          const required = !(typeof f === 'string' && f.includes('?')) && !(type === 'file' && val);
          return (
            <label key={key}>
              {label(kind, key)} {multi ? '· selección múltiple' : !required ? '(opcional)' : ''}
              {key === 'request' ? (
                <select name={key} required defaultValue={val}>
                  <option value="">Selecciona comprador</option>
                  {rows
                    .filter(
                      (e) => e.kind === 'requisito' && parent && match(parent.data, e.data).ok,
                    )
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {name(e)} · {e.data.material} · {e.id.slice(0, 6)}
                      </option>
                    ))}
                </select>
              ) : Array.isArray(f) ? (
                <select
                  name={key}
                  required
                  multiple={multi}
                  defaultValue={
                    multi ? [] : f.find((x) => val.toLowerCase().includes(x.toLowerCase())) || ''
                  }
                >
                  {!multi && <option value="">Seleccionar</option>}
                  {f.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              ) : type === 'file' ? (
                <>
                  {val && <img className="w-32" src={val} />}
                  <input
                    type="file"
                    name={key}
                    accept="image/jpeg,image/png,image/webp"
                    required={required}
                  />
                </>
              ) : (
                <input
                  name={key}
                  defaultValue={val}
                  required={required}
                  maxLength={500}
                  step="any"
                  type={type === 'date' ? 'date' : type ? 'number' : 'text'}
                />
              )}
            </label>
          );
        })}
      </div>
      {weight && <b>Neto · {weight} kg</b>}
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-3">
        <button className="primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar registro'}
        </button>
        <button type="button" onClick={done}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
function Membership({ root }: { root: Entry }) {
  const [uid, setUid] = useState(root.actor),
    [notice, set] = useState('');
  const [orgId, assign] = useState(root.id);
  const { rows } = useChain();
  async function activate() {
    if (isPresentation) {
      const organization = rows.find((e) => e.id === orgId)?.data.name;
      set(uid.startsWith('demo-') && organization
        ? `Asignación simulada · ${uid} · ${root.data.role} · ${organization}`
        : 'Selecciona una organización y usa el identificador de un perfil de demostración.');
      return;
    }
    try {
      await updateDoc(doc(getFirebaseServices()!.db, 'users', uid), {
        orgId,
        organizationName: rows.find((e) => e.id === orgId)!.data.name,
        role: root.data.role,
      });
      set('Perfil actualizado');
    } catch {
      set('No se pudo activar. Verifica el UID, las reglas y el estado de la cuenta.');
    }
  }
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label>
        UID verificado
        <input value={uid} onChange={(e) => setUid(e.target.value)} />
      </label>
      <label>
        Organización
        <select value={orgId} onChange={(e) => assign(e.target.value)}>
          {rows
            .filter(
              (e) =>
                e.kind === 'organizacion' &&
                last(rows, e.id, 'validar')?.data.decision === 'Aprobada',
            )
            .map((e) => (
              <option value={e.id} key={e.id}>
                {e.data.name}
              </option>
            ))}
        </select>
      </label>
      <button onClick={activate}>Asignar rol {root.data.role}</button>
      {notice}
    </div>
  );
}
function QR({ id }: { id: string }) {
  const [src, set] = useState('');
  useEffect(() => {
    void generateQrDataUrl(location.origin + '/lotes?id=' + id).then(set);
  }, [id]);
  return src ? (
    <a href={src} download={'lote-' + id + '.png'}>
      <img width="112" src={src} alt="Descargar QR privado del lote" />
    </a>
  ) : null;
}
async function evidence(id: string) {
  const blob = await (await api('/' + id)).blob();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = id + '.jpg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
async function pdf(rows: Entry[], root: Entry, demo: boolean) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  let y = 22;
  function line(text: string, size = 10) {
    doc.setFontSize(size);
    for (const t of doc.splitTextToSize(text, 170)) {
      if (y > 278) {
        doc.addPage();
        y = 22;
      }
      doc.text(t, 18, y);
      y += size * 0.52;
    }
  }
  doc.setTextColor('#14322F');
  line('Trazaplastic  /  ' + (demo ? 'DEMOSTRACIÓN SIMULADA' : 'Informe de trazabilidad'), 17);
  line(name(root), 14);
  if (root.parent) line('Origen · ' + root.parent);
  line('Registro de etapas documentadas. No certifica transformación ni composición.');
  for (const e of rows) {
    y += 5;
    line(titles[e.kind] + '  /  ' + new Date(e.at).toLocaleString('es-CO'), 13);
    line(e.id + '  ·  ' + e.actor);
    for (const [k, v] of Object.entries(e.data)) {
      line(label(e.kind, k) + '  ·  ' + v);
      if (files.includes(k)) {
        const bytes = new Uint8Array(await (await api('/' + v)).arrayBuffer());
        if (y > 230) {
          doc.addPage();
          y = 22;
        }
        doc.addImage(bytes, 'JPEG', 18, y, 60, 40);
        y += 44;
      }
    }
    if (e.data.gross) line('Neto documentado · ' + net(e.data) + ' kg');
  }
  doc.save('trazaplastic-' + root.id + '.pdf');
}
function Metrics({ roots, title }: { roots: Entry[]; title: string }) {
  const { rows } = useChain();
  const s = summary(rows, roots),
    beach = title === 'Recuperación ambiental';
  const balances = roots.map((e) => last(rows, e.id, 'cierre')?.data);
  const kg = (n: number) => n.toLocaleString('es-CO') + ' kg';
  return (
    <section className="record">
      <h2>{title}</h2>
      <div className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-3">
        {Object.entries({
          ...(beach
            ? {
                Jornadas: roots.filter((e) => e.kind === 'jornada').length,
                Recuperado: kg(s.managed),
                'Potencial clasificado': kg(s.potential),
                'Rechazo de jornada': kg(
                  summary(
                    rows,
                    roots.filter((e) => e.kind === 'jornada'),
                  ).rejected,
                ),
                Participaciones: balances.reduce((n, x) => n + Number(x?.participants || 0), 0),
                Remuneradas: balances.reduce((n, x) => n + Number(x?.paid || 0), 0),
              }
            : {
                'Operaciones acordadas': roots.filter((e) => last(rows, e.id, 'acuerdo')).length,
                'Neto registrado': kg(s.managed),
                Rechazado: kg(s.rejected),
              }),
          Recibido: kg(s.received),
          Aceptado: kg(s.accepted),
          'Transformado documentado': kg(s.transformed),
          'Venta acordada por peso aceptado': money(s.sale),
          Facturado: money(s.invoice),
          'Pendiente de cobro': money(s.pending),
          Cobrado: money(s.paid),
          Costos: money(s.cost),
          'Saldo de caja': money(s.margin),
        }).map(([l, v]) => (
          <div key={l}>
            <small>{l}</small>
            <strong className="block text-lg">{v}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
const sections: Data = {
  organizaciones: 'organizacion',
  fuentes: 'fuente',
  compradores: 'requisito',
  jornadas: 'jornada',
  lotes: 'lote',
  entregas: 'lote',
  compatibilidad: 'lote',
};
function localDate(r: Entry) {
  return new Date(Date.parse(r.at) - 18000000).toISOString().slice(0, 10);
}
export default function Page() {
  const { rows, p, demo, error, loading, reload } = useChain();
  const canAct = (root: Entry, action: string) =>
    authorize(rows, isPresentation ? presentationActor(rows, p, root, action) : p, root, action);
  const { pathname, search, state } = useLocation();
  const page = pathname.split('/')[1]!.toLowerCase(),
    kind = sections[page],
    id = new URLSearchParams(search).get('id');
  const [form, select] = useState<{ kind: string; parent?: Entry; draft?: Data } | undefined>(
    page === 'jornadas' && state?.jornada && allowed(permissions.jornada, p.role)
      ? { kind: 'jornada', draft: state.jornada }
      : page === 'organizaciones' && permissions.organizacion?.includes(p.role) && state?.intent
        ? { kind: 'organizacion', draft: { role: state.intent } }
        : undefined,
  );
  const [filters, filter] = useState<Data>({});
  const [message, msg] = useState('');
  const metrics = ['dashboard', 'impacto', 'finanzas'].includes(page);
  const roots = rows.filter(
    (r) =>
      ['lote', 'jornada'].includes(r.kind) &&
      (!filters.from || localDate(r) >= filters.from) &&
      (!filters.to || localDate(r) <= filters.to) &&
      (!filters.org || r.org === filters.org) &&
      (!filters.source || r.parent === filters.source || r.id === filters.source) &&
      (!filters.operation || r.id === filters.operation || r.parent === filters.operation),
  );
  const commercial = roots.filter((r) => r.data.line === 'Comercial'),
    environmental = roots.filter((r) => r.data.line !== 'Comercial');
  const listed = metrics ? roots : rows.filter((e) => e.kind === kind && (!id || id === e.id));
  const options = rows.filter(
    (e) =>
      ['fuente', 'jornada'].includes(e.kind) &&
      canAct(e, 'lote') &&
      (e.kind !== 'fuente' || last(rows, e.id, 'verificar')?.data.available === 'Disponible'),
  );
  function open(kind: string, parent?: Entry, draft?: Data) {
    select({ kind, parent, draft });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <small>
          {demo ? 'DEMOSTRACIÓN · DATOS SIMULADOS' : 'CARTAGENA'} / {p.role}
        </small>
        <h1 className="text-2xl font-bold">{modules[page]?.[0]}</h1>
        {(!isPresentation || page === 'organizaciones') && <small>Mi UID · {p.uid}</small>}
      </div>
      <div className="flex gap-2">
        <button aria-label="Actualizar" onClick={() => void reload()}>
          <RefreshCw size={16} />
        </button>
        {!error && !loading && kind && kind !== 'lote' && allowed(permissions[kind], p.role) && (
          <button className="primary" onClick={() => open(kind)}>
            <Plus size={17} />
            {titles[kind]}
          </button>
        )}
      </div>
    </div>
  );
  if (error || loading) {
    return (
      <div className="chain mx-auto max-w-6xl space-y-5 p-4 md:p-7">
        {header}
        <section className="record max-w-2xl space-y-4">
          {error ? (
            <>
              <span className="grid size-12 place-items-center rounded-xl bg-tp-sand text-tp-petrol">
                <WifiOff size={21} aria-hidden="true" />
              </span>
              <div>
                <h2>{error}</h2>
                <p className="mt-1 text-tp-muted">
                  Tu sesión sigue activa. Vuelve a intentar la carga o abre una sección disponible.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="primary" onClick={() => void reload()}>
                  Reintentar
                </button>
                <Link to="/reportes">Ir a reportes</Link>
                {!demo && import.meta.env.DEV && window.location.hostname === 'localhost' && (
                  <a href={`http://${window.location.hostname}:5174${pathname}`}>
                    Abrir demo con datos ficticios
                  </a>
                )}
              </div>
            </>
          ) : (
            <p role="status" className="text-tp-muted">Cargando operaciones…</p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="chain mx-auto max-w-6xl space-y-5 p-4 md:p-7">
      {header}
      {isPresentation && page === 'dashboard' && (
        <section className="record space-y-3">
          <h2>Recorre Trazaplastic</h2>
          <p>Prueba un pedido, responde desde el centro y ubica el acopio. Los datos son ficticios y se reinician al recargar la página.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <Link to="/mercado">Mercado y pedidos <ArrowRight size={16} /></Link>
            <Link to="/mapa">Mapa de Chambacú <ArrowRight size={16} /></Link>
            <Link to="/reportes">Cámara y reportes <ArrowRight size={16} /></Link>
          </div>
        </section>
      )}
      {message && <p role="alert">{message}</p>}
      {form && <Edit key={form.kind + form.parent?.id} {...form} done={() => select(undefined)} />}
      {page === 'lotes' && !form && allowed(permissions.lote, p.role) && (
        <section className="record">
          <h2>{state?.draft ? 'Continuar clasificación' : 'Crear lote'}</h2>
          <p>
            Elige una fuente verificada o una jornada con balance.{' '}
            {isPresentation ? 'El QR abre el lote de ejemplo.' : 'El QR requiere una sesión autorizada.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {options.map((o) => (
              <button key={o.id} onClick={() => open('lote', o, state?.draft)}>
                <Plus size={16} />
                {name(o)}
              </button>
            ))}
            <Link to="/fuentes">Registrar fuente</Link>
            {allowed(permissions.jornada, p.role) && <Link to="/jornadas">Ver jornadas</Link>}
          </div>
        </section>
      )}
      {page === 'organizaciones' && (
        <p>
          Solicita una vinculación individual o de organización. Administración comprueba los
          soportes antes de habilitar el rol.
        </p>
      )}
      {metrics && p.role === 'CIUDADANO' ? (
        <section className="record">
          <h2>Participa en Cartagena</h2>
          <p>Registra puntos críticos o solicita un perfil para operar con materiales.</p>
          <Link to="/reportes">Reportar un punto</Link> ·{' '}
          <Link to="/organizaciones">Vincular una organización</Link>
        </section>
      ) : (
        metrics && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {Object.entries({
                from: 'Desde',
                to: 'Hasta',
                org: 'Organización',
                source: 'Origen',
                operation: 'Operación',
              }).map(([key, l]) => (
                <label key={key}>
                  {l}
                  {['from', 'to'].includes(key) ? (
                    <input
                      type="date"
                      onChange={(e) => filter({ ...filters, [key]: e.target.value })}
                    />
                  ) : (
                    <select onChange={(e) => filter({ ...filters, [key]: e.target.value })}>
                      <option value="">Todas</option>
                      {key === 'org'
                        ? [...new Set(rows.map((e) => e.org).filter(Boolean))].map((org) => (
                            <option key={org}>{org}</option>
                          ))
                        : rows
                            .filter((e) =>
                              (key === 'source'
                                ? ['fuente', 'jornada']
                                : ['lote', 'jornada']
                              ).includes(e.kind),
                            )
                            .map((e) => (
                              <option key={e.id} value={e.id}>
                                {name(e)} · {e.id.slice(0, 6)}
                              </option>
                            ))}
                    </select>
                  )}
                </label>
              ))}
            </div>
            <div className="rounded-3xl bg-tp-petrol p-6 text-white">
              <p>
                {demo
                  ? 'Dos fuentes. Dos resultados. Una plataforma.'
                  : 'Material gestionado en el período'}
              </p>
              <div className="my-2 text-4xl font-bold">
                {summary(rows, roots).managed.toLocaleString('es-CO')} kg gestionados
              </div>
              <p className="text-sm">
                Neto comercial y recuperación de jornadas. Los lotes ambientales se cuentan una sola
                vez. La transformación requiere soporte independiente.
              </p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Metrics roots={commercial} title="Abastecimiento comercial" />
              <Metrics roots={environmental} title="Recuperación ambiental" />
            </div>
          </>
        )
      )}
      {!listed.length && page !== 'dashboard' && !error && (
        <section className="record">Sin registros visibles para esta selección.</section>
      )}
      {listed.map((r) => {
        const history = [
          r,
          ...rows.filter((e) => e.parent === r.id && (r.kind === 'jornada' || e.kind !== 'lote')),
        ];
        const event = stage(rows, r);
        const status =
          (event?.kind === 'recepcion'
            ? Number(event.data.accepted) === 0
              ? 'Recepción rechazada'
              : Number(event.data.rejected) > 0
                ? 'Aceptación parcial'
                : 'Recepción confirmada'
            : '') ||
          event?.data.decision ||
          event?.data.available ||
          titles[event?.kind || ''] ||
          (r.kind === 'lote' ? 'Destino pendiente' : 'Registrada');
        const totals = ledger(rows, r);
        return (
          <section key={r.id} className="record space-y-4 chain-entry" data-line={r.data.line}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <small>
                  {r.data.line || titles[r.kind]} / {r.data.zone} · {r.id.slice(0, 8)}
                </small>
                <h2>{name(r)}</h2>
                <span className="mt-2 inline-block rounded-full bg-tp-bg px-3 py-1 text-xs font-bold chain-status">
                  {status}
                </span>
                {r.parent && (
                  <p>Origen · {rows.find((e) => e.id === r.parent)?.data.name || r.parent}</p>
                )}
                {r.kind === 'lote' && (
                  <p>
                    Recibido {totals.received} kg · Aceptado {totals.accepted} kg · Transformado{' '}
                    {totals.transformed} kg
                  </p>
                )}
                {r.kind === 'jornada' && event && (
                  <p>
                    {totals.managed} kg recuperados · {totals.potential} kg potenciales ·{' '}
                    {totals.rejected} kg de rechazo
                    <br />
                    {event.data.destination}
                  </p>
                )}
              </div>
              {r.kind === 'lote' && <QR id={r.id} />}
            </div>
            {page === 'compatibilidad' &&
              rows
                .filter((e) => e.kind === 'requisito')
                .map((b) => {
                  const m = match(r.data, b.data);
                  return (
                    <div className="rounded-xl bg-tp-bg p-4" key={b.id}>
                      <b>
                        {name(b)} · {m.status}
                      </b>
                      <p>
                        {m.reasons.join(' · ') ||
                          'Coinciden material, calidad, peso, vigencia, zona y logística.'}
                      </p>
                      {m.ok && canAct(r, 'oferta') && (
                        <button onClick={() => open('oferta', r, { request: b.id })}>
                          Preparar oferta <ArrowRight size={16} />
                        </button>
                      )}
                    </div>
                  );
                })}
            {page === 'finanzas' && (
              <p>
                Costos {money(totals.cost)} · Pendiente {money(totals.pending)} · Cobrado{' '}
                {money(totals.paid)} · Saldo {money(totals.margin)}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {[...actions(rows, r), ...(page === 'finanzas' ? ['costo', 'factura', 'pago'] : [])]
                .filter((k) => canAct(r, k))
                .map((k) => (
                  <button key={k} className="primary" onClick={() => open(k, r)}>
                    {titles[k]}
                  </button>
                ))}
              <button
                onClick={() =>
                  void pdf(history, r, demo).catch(() =>
                    msg('No se pudo descargar la evidencia para el PDF.'),
                  )
                }
              >
                <FileDown size={16} />
                Informe PDF
              </button>
            </div>
            {p.role === 'ADMINISTRADOR' && r.kind === 'organizacion' && status === 'Aprobada' && (
              <Membership root={r} />
            )}
            <details open={!!id} className="chain-history">
              <summary className="cursor-pointer font-semibold">
                Historial · {history.length}
              </summary>
              {history.map((e) => (
                <div key={e.id} className="my-4 border-l-2 border-tp-sage pl-4">
                  <b>
                    {titles[e.kind]} · {new Date(e.at).toLocaleString('es-CO')}
                  </b>
                  <small className="block">
                    {e.id} · {e.actor}
                  </small>
                  <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Object.entries(e.data).map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-xs text-tp-muted">{label(e.kind, k)}</dt>
                        <dd>
                          {files.includes(k) ? (
                            <button
                              onClick={() =>
                                void evidence(v).catch(() =>
                                  msg('No se pudo descargar el soporte.'),
                                )
                              }
                            >
                              Descargar foto
                            </button>
                          ) : (
                            v
                          )}
                        </dd>
                      </div>
                    ))}
                    {e.data.gross && <div>Neto · {net(e.data)} kg</div>}
                  </dl>
                </div>
              ))}
            </details>
          </section>
        );
      })}
    </div>
  );
}
