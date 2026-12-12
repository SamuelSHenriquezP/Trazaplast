import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, Building2, MapPin, Navigation, Package, ShoppingBag } from 'lucide-react';
import { Button, ButtonLink, buttonClasses } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { useChain } from '@/chain/context';
import {
  admin,
  allowed,
  ALERT_ROLES,
  CHAMBACU,
  classification,
  directionsTo,
  last,
  materials,
  owns,
  permissions,
  type Data,
  type Entry,
} from '@/chain/model';
import { formatCop, formatKg } from '@/lib/formatters';
import { isPresentation } from '@/presentation';

type View = 'all' | 'buyer' | 'center' | 'collector';
const EXAMPLE_CATALOG = [
  { label: 'PET · Botellas', kg: 120, price: 1500 },
  { label: 'PEAD · Envases', kg: 60, price: 2100 },
  { label: 'PP · Rígido', kg: 35, price: 1350 },
];

export default function CollectionMarketPage() {
  const { state, hash } = useLocation();
  const { rows, p, error, loading, reload, save, alerts = [], demo } = useChain();
  const [view, setView] = useState<View>('all');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const centers = rows.filter((entry) => entry.kind === 'acopio');
  const [selected, setSelected] = useState(() => typeof state?.center === 'string' ? state.center : '');
  const center = centers.find((entry) => entry.id === selected) ??
    centers.find((entry) => /chambac/i.test(entry.data.zone + ' ' + entry.data.name)) ?? centers[0];
  const coords = center ? { lat: Number(center.data.lat), lon: Number(center.data.lng) } : CHAMBACU;
  const isAdmin = p.role === admin;
  const mayManage = allowed(permissions.acopio, p.role);
  const mayOrder = allowed(permissions.pedido_acopio, p.role) && (!isAdmin || view === 'all' || view === 'buyer');
  const manageCenter = Boolean(center && mayManage && (isAdmin || owns(center, p)));
  const products = rows.filter((entry) => entry.kind === 'producto_acopio' && entry.parent === center?.id);
  const orders = rows.filter((entry) => entry.kind === 'pedido_acopio' && entry.data.center === center?.id);
  useEffect(() => {
    if (hash === '#alertas') document.getElementById('alertas')?.scrollIntoView();
  }, [hash, alerts.length]);

  useEffect(() => {
    if (isPresentation || busy || loading || error || (!mayOrder && !manageCenter)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void reload();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [busy, loading, error, mayOrder, manageCenter, reload]);

  async function submit(kind: string, parent: string | null, fields: Data, success: string) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await save(kind, parent, fields);
      if (kind === 'acopio') setNewCenter(fields);
      setNotice(success);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'No pudimos guardar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  const [newCenter, setNewCenter] = useState<Data | null>(null);
  useEffect(() => {
    if (!newCenter) return;
    const created = rows.find((item) => item.kind === 'acopio' && item.actor === p.uid &&
      item.data.name === newCenter.name?.trim() && item.data.zone === newCenter.zone?.trim());
    if (created) {
      setSelected(created.id);
      setNewCenter(null);
    }
  }, [newCenter, rows, p.uid]);

  const submitForm = (event: FormEvent<HTMLFormElement>, kind: string, parent: string | null, success: string) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries()) as Data;
    void submit(kind, parent, data, success);
  };

  const control = 'mt-1 min-h-11 w-full rounded-lg border border-tp-line bg-tp-white px-3 text-sm';
  const showCatalog = !isAdmin || view !== 'collector';
  const showOrders = !isAdmin || view !== 'collector';
  const showManagement = mayManage && (!isAdmin || view === 'all' || view === 'center');

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:py-9">
      <PageHeader
        eyebrow={demo ? 'Demostración · productos y pedidos ficticios' : 'Cartagena'}
        title="Mercado y acopio"
        description="Encuentra dónde entregar plástico, consulta el material disponible y haz un pedido directamente al centro."
        actions={
          <div className="flex items-end gap-3">
            {isAdmin && (
              <label className="text-xs font-medium text-tp-muted">
                Vista del administrador
                <select className={control} value={view} onChange={(event) => setView(event.target.value as View)}>
                  <option value="all">Vista completa</option>
                  <option value="buyer">Vista de empresa</option>
                  <option value="center">Vista de centro de acopio</option>
                  <option value="collector">Vista de recolector</option>
                </select>
              </label>
            )}
            <Button size="sm" disabled={loading} onClick={() => void reload()}>Actualizar pedidos</Button>
          </div>
        }
      />
      {error && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p role="alert">No se pudieron cargar las existencias y los pedidos.</p>
          <Button size="sm" onClick={() => void reload()}>Reintentar</Button>
        </Card>
      )}
      {failure && <p role="alert" className="rounded-xl bg-tp-sand p-3">{failure}</p>}
      {notice && <p role="status" className="rounded-xl bg-tp-ice p-3">{notice}</p>}

      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-tp-ice text-tp-ocean">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">{center?.data.name ?? 'Chambacú'}</h2>
            <p className="mt-1 text-sm text-tp-muted">
              {!center || (demo && center.data.zone === 'Chambacú') ? 'Ubicación de referencia en Chambacú, Cartagena' : center.data.zone}
            </p>
            {isPresentation && center?.data.name === 'Cartagena Amigable · Chambacú' && (
              <p className="mt-2 text-sm text-tp-muted">
                El mapa muestra el punto de la demostración. La{' '}
                <a className="underline" href="https://centrodeacopiocartagena.co/" target="_blank" rel="noreferrer">sede publicada por el centro</a>
                {' '}está en el Parque Industrial El Rodeo, calle 31 #103-47, bodega 4A, Turbaco.{' '}
                <a className="font-semibold text-tp-ocean underline" href="https://www.google.com/maps/dir/?api=1&destination=Parque+Industrial+El+Rodeo+Calle+31+%23103-47+Bodega+4A+Turbaco+Bolivar+Colombia" target="_blank" rel="noreferrer">Ruta a la sede</a>
              </p>
            )}
            {!center && !loading && (
              <p className="mt-2 text-sm">Todavía no hay un centro registrado con inventario para hacer pedidos.</p>
            )}
          </div>
        </div>
        {centers.length > 1 && (
          <label className="block max-w-xs text-sm">
            Centro de acopio
            <select className={control} value={center?.id ?? ''} onChange={(event) => setSelected(event.target.value)}>
              {centers.map((entry) => <option key={entry.id} value={entry.id}>{entry.data.name}</option>)}
            </select>
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/mapa" state={{ focusCollection: center?.id ?? 'chambacu-referencia' }} icon={<MapPin className="h-4 w-4" />}>
            Ver en el mapa
          </ButtonLink>
          <a href={directionsTo(coords)} target="_blank" rel="noreferrer" className={buttonClasses('secondary', 'md')}>
            <Navigation className="h-4 w-4" />
            {demo || !center ? 'Ver la referencia en Google Maps' : 'Cómo llegar con Google Maps'}
          </a>
        </div>
      </Card>

      {showCatalog && (
        <section aria-labelledby="material-acopio" className="space-y-3">
          <h2 id="material-acopio" className="text-xl font-bold">Material disponible</h2>
          {loading && !products.length && <p role="status">Cargando materiales…</p>}
          {!loading && !products.length && !error && <p className="text-sm text-tp-muted">No hay material publicado para este centro.</p>}
          {!loading && !center && !demo && !error && (
            <Card className="space-y-3 p-4">
              <h3 className="font-bold">Ejemplo de catálogo · datos ficticios</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                {EXAMPLE_CATALOG.map((item) => (
                  <div key={item.label} className="rounded-lg bg-tp-bg p-3 text-sm">
                    <p className="font-bold">{item.label}</p>
                    <p>{formatKg(item.kg)} · {formatCop(item.price)}/kg</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => {
              const available = Number(product.data.availableKg ?? product.data.kg);
              return (
                <Card key={product.id} className="space-y-3 p-5">
                  <Package className="h-5 w-5 text-tp-ocean" aria-hidden="true" />
                  <h3 className="text-lg font-bold">{product.data.material} · {product.data.form}</h3>
                  <p className="text-sm text-tp-muted">{formatKg(available)} disponibles</p>
                  <p className="text-xl font-bold">{formatCop(Number(product.data.price))}<span className="text-xs font-medium text-tp-muted"> / kg</span></p>
                  {mayOrder && available > 0 && (
                    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => submitForm(e, 'pedido_acopio', product.id, 'Enviamos el pedido al centro de acopio.')}>
                      <label className="min-w-24 flex-1 text-xs">
                        Cantidad (kg)
                        <input className={control} type="number" name="kg" min="0.001" max={available} step="0.001" required />
                      </label>
                      <Button type="submit" variant="primary" size="sm" disabled={busy || Boolean(error)} icon={<ShoppingBag className="h-4 w-4" />}>Hacer pedido</Button>
                    </form>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {showManagement && (
        <Card className="space-y-4 p-5">
          {manageCenter ? (
            <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => submitForm(e, 'producto_acopio', center!.id, 'Material publicado en el mercado.')}>
              <label className="text-xs">Material<select className={control} name="material">{materials.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label className="text-xs">Presentación<select className={control} name="form">{classification.form.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label className="text-xs">Existencias (kg)<input className={control} name="kg" type="number" min="0.001" step="0.001" required /></label>
              <label className="text-xs">Precio (COP/kg)<input className={control} name="price" type="number" min="1" step="1" required /></label>
              <Button type="submit" variant="primary" disabled={busy || loading || Boolean(error)}>Publicar material</Button>
            </form>
          ) : null}
            <details>
              <summary className="cursor-pointer font-bold">Registrar un centro de acopio</summary>
              <form className="mt-4 grid items-end gap-3 sm:grid-cols-2" onSubmit={(e) => submitForm(e, 'acopio', null, 'Centro registrado. Ya puedes publicar material.')}>
                <label className="text-xs">Nombre del centro<input className={control} name="name" required /></label>
                <label className="text-xs">Sector o dirección<input className={control} name="zone" placeholder="Chambacú" required /></label>
                <label className="text-xs">Latitud confirmada<input className={control} name="lat" type="number" min="-90" max="90" step="any" required /></label>
                <label className="text-xs">Longitud confirmada<input className={control} name="lng" type="number" min="-180" max="180" step="any" required /></label>
                <Button type="submit" variant="primary" disabled={busy || loading || Boolean(error)}>Registrar centro</Button>
              </form>
            </details>
        </Card>
      )}

      {showOrders && (mayOrder || manageCenter) && (
        <section aria-labelledby="pedidos-acopio" className="space-y-3">
          <h2 id="pedidos-acopio" className="text-xl font-bold">{manageCenter && view !== 'buyer' ? 'Pedidos recibidos' : 'Pedidos enviados'}</h2>
          {!orders.length && <p className="text-sm text-tp-muted">Todavía no hay pedidos para este centro.</p>}
          {orders.map((order: Entry) => {
            const response = last(rows, order.id, 'respuesta_acopio');
            return (
              <Card key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-xs text-tp-muted">
                    Pedido #{order.id.slice(0, 8)} · {new Date(order.at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}
                  </p>
                  {order.data.company && <p className="text-sm">{order.data.company}</p>}
                  <p className="font-bold">{order.data.material} · {formatKg(Number(order.data.kg))}</p>
                  <p className="text-sm text-tp-muted">{response?.data.decision ?? 'Pendiente de respuesta'} · {formatCop(Number(order.data.kg) * Number(order.data.price))}</p>
                </div>
                {manageCenter && (view === 'all' || view === 'center') && !response && (
                  <div className="flex flex-wrap gap-2">
                    {['Aceptado', 'Rechazado'].map((decision) => (
                      <Button key={decision} size="sm" variant={decision === 'Aceptado' ? 'primary' : 'secondary'} disabled={busy || Boolean(error)}
                        onClick={() => void submit('respuesta_acopio', order.id, { decision }, 'Respuesta enviada al comprador.')}>
                        {decision === 'Aceptado' ? 'Aceptar' : 'Rechazar'}
                      </Button>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </section>
      )}

      {ALERT_ROLES.includes(p.role) && (
        <section id="alertas" aria-labelledby="alertas-acopio" className="scroll-mt-36 space-y-3">
          <h2 id="alertas-acopio" className="flex items-center gap-2 text-xl font-bold"><Bell className="h-5 w-5 text-tp-ocean" /> Alertas de plástico</h2>
          {!alerts.length && <p className="text-sm text-tp-muted">No hay alertas recientes para mostrar.</p>}
          {alerts.map((alert) => (
            <Card key={alert.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-bold">{alert.material}</p>
                <p className="text-xs text-tp-muted">{alert.risk ? 'Posible riesgo · ' : ''}{alert.title || 'Ubicación aproximada'}{alert.demo ? ' · Demo' : ''}</p>
              </div>
              <ButtonLink size="sm" to="/mapa" state={isPresentation && !alert.risk
                ? { focusPickup: alert.id } : { focusCollection: 'alerta-' + alert.id }}>Ver punto</ButtonLink>
            </Card>
          ))}
        </section>
      )}
    </main>
  );
}
