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
export default function CollectionMarketPage() {
  const { state, hash } = useLocation();
  const { rows, p, error, loading, reload, save, alerts = [], demo } = useChain();
  const [materialQuery, setMaterialQuery] = useState('');
  const [sort, setSort] = useState('default');
  const [view, setView] = useState<View>('all');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const centers = rows.filter((entry) => entry.kind === 'acopio');
  const [selected, setSelected] = useState(() => typeof state?.center === 'string' ? state.center : '');
  const center = centers.find((entry) => entry.id === selected) ??
    centers.find((entry) => /chambac/i.test(entry.data.zone + ' ' + entry.data.name)) ?? centers[0];
  const coords = center ? { lat: Number(center.data.lat), lon: Number(center.data.lng) } : null;
  const isAdmin = p.role === admin;
  const mayManage = allowed(permissions.acopio, p.role);
  const mayOrder = allowed(permissions.pedido_acopio, p.role) && (!isAdmin || view === 'all' || view === 'buyer');
  const manageCenter = Boolean(center && mayManage && (isAdmin || owns(center, p)));
  const products = rows.filter((entry) => entry.kind === 'producto_acopio' && entry.parent === center?.id);
  const visibleProducts = products.filter(({data}) =>
    [data.material,data.form].join(' ').toLocaleLowerCase().includes(materialQuery.trim().toLocaleLowerCase()));
  if (sort === 'price') visibleProducts.sort((a,b)=> Number(a.data.price)-Number(b.data.price));
  if (sort === 'stock') visibleProducts.sort((a,b)=> Number(b.data.availableKg ?? b.data.kg)-Number(a.data.availableKg ?? a.data.kg));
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
      if (kind === 'pedido_acopio' && parent) setQuantities(old => ({ ...old, [parent]: '' }));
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
    <div className="market mx-auto max-w-[1380px] space-y-5 p-4 md:p-7">
      <PageHeader

        title="Mercado y acopio"
        description={demo ? "Explora el catálogo y prueba un pedido con datos ficticios." : "Consulta existencias y haz pedidos al centro de acopio."}
        actions={
          <div className="flex w-full flex-wrap items-end gap-2">
            {isAdmin && (
              <label className="min-w-0 flex-1 text-xs font-medium text-tp-muted">
                Vista del administrador
                <select className={control} value={view} onChange={(event) => setView(event.target.value as View)}>
                  <option value="all">Vista completa</option>
                  <option value="buyer">Vista de empresa</option>
                  <option value="center">Vista de centro de acopio</option>
                  <option value="collector">Vista de recolector</option>
                </select>
              </label>
            )}
            <Button className="min-h-11!" size="sm" disabled={loading} onClick={() => void reload()}>Actualizar</Button>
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

      {center && coords && <Card className="market-center">
        <div className="flex items-start gap-3">
          <div className="hidden size-11 shrink-0 place-items-center rounded-xl bg-tp-ice text-tp-ocean sm:grid">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold">{center.data.name}</h2>
            <p className="mt-1 text-sm text-tp-muted">
              {demo && center.data.zone === 'Chambacú' ? 'Ubicación de referencia en Chambacú, Cartagena' : center.data.zone}
            </p>
            {isPresentation && center?.data.name === 'Cartagena Amigable · Chambacú' && (
              <details className="mt-2 text-sm text-tp-muted"><summary className="font-medium text-tp-ocean">Consultar dirección de la sede publicada</summary>
                El mapa muestra el punto de la demostración. La{' '}
                <a className="underline" href="https://centrodeacopiocartagena.co/" target="_blank" rel="noreferrer">sede publicada por el centro</a>
                {' '}está en el Parque Industrial El Rodeo, calle 31 #103-47, bodega 4A, Turbaco.{' '}
                <a className="font-semibold text-tp-ocean underline" href="https://www.google.com/maps/dir/?api=1&destination=Parque+Industrial+El+Rodeo+Calle+31+%23103-47+Bodega+4A+Turbaco+Bolivar+Colombia" target="_blank" rel="noreferrer">Ruta a la sede</a>
              </details>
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
          <ButtonLink to="/mapa" state={{ focusCollection: center.id }} icon={<MapPin className="h-4 w-4" />}>
            Ver mapa
          </ButtonLink>
          <a href={directionsTo(coords)} target="_blank" rel="noreferrer" className={buttonClasses('secondary', 'md')}>
            <Navigation className="h-4 w-4" />
            {demo ? 'Google Maps' : 'Cómo llegar'}
          </a>
        </div>
      </Card>}

      <nav aria-label="Secciones del mercado" className="flex flex-wrap gap-x-6 gap-y-3 border-b border-tp-line pb-3 text-sm font-semibold text-tp-ocean">
        {showCatalog && <a href="#material-acopio">Catálogo</a>}
        {showOrders && (mayOrder || manageCenter) && <a href="#pedidos-acopio">Pedidos ({orders.length})</a>}
        {ALERT_ROLES.includes(p.role) && <a href="#alertas">Alertas ({alerts.length})</a>}
      </nav>

      {showCatalog && (
        <section aria-labelledby="material-acopio" className="space-y-3">
          <div className="market-toolbar">
            <h2 id="material-acopio" className="text-xl font-bold">Material disponible</h2>
            {products.length>1 && <div>
              <input type="search" value={materialQuery} onChange={e=>setMaterialQuery(e.target.value)} placeholder="Buscar material…" aria-label="Buscar material"/>
              <select aria-label="Orden del catálogo" value={sort} onChange={e=>setSort(e.target.value)}>
                <option value="default">Orden original</option>
                <option value="price">Menor precio</option>
                <option value="stock">Mayor cantidad</option>
              </select>
            </div>}
          </div>
          {products.length>1 && !visibleProducts.length && <p role="status">Sin resultados. <button type="button" className="font-semibold text-tp-ocean" onClick={()=>setMaterialQuery('')}>Limpiar búsqueda</button></p>}
          {loading && !products.length && <p role="status">Cargando materiales…</p>}
          {!loading && !products.length && !error && <p className="text-sm text-tp-muted">{center ? 'No hay material publicado para este centro.' : 'Todavía no hay centros de acopio registrados.'}</p>}
          {!loading && !center && !demo && !error && (
            <a className="example-entry" href="https://trazaplast-demo.web.app/mercado" target="_blank" rel="noopener noreferrer">
              Ver un catálogo de ejemplo en la demo
            </a>
          )}
          <div className="market-products grid gap-4">
            {(products.length > 1 ? visibleProducts : products).map((product) => {
              const available = Number(product.data.availableKg ?? product.data.kg);
              const quantity = quantities[product.id] ?? '';
              const estimated = Number(quantity) * Number(product.data.price);
              return (
                <Card key={product.id} className="market-item space-y-3 p-5">
                  <span className="float-right grid size-10 place-items-center rounded-xl bg-tp-ice text-tp-ocean"><Package size={20} aria-hidden="true" /></span>
                  <h3 className="text-lg font-bold">{product.data.material} · {product.data.form}</h3>
                  <p className="text-sm text-tp-muted">{formatKg(available)} disponibles</p>
                  <p className="text-2xl font-bold tracking-tight">{formatCop(Number(product.data.price))}<span className="text-xs font-medium text-tp-muted"> / kg</span></p>
                  {mayOrder && available > 0 && (
                    <form className="flex flex-wrap items-end gap-2 border-t border-tp-line pt-3" onSubmit={(e) => submitForm(e, 'pedido_acopio', product.id, 'Enviamos el pedido al centro de acopio.')}>
                      <label className="min-w-24 flex-1 text-xs">
                        Cantidad (kg)
                        <input className={control} type="number" inputMode="decimal" name="kg" min="0.001" max={available} step="0.001" required
                          value={quantity} disabled={busy} placeholder="0"
                          onChange={e => setQuantities({ ...quantities, [product.id]: e.target.value })} />
                      </label>
                      <Button type="submit" variant="primary" className="min-h-11!" size="sm" disabled={busy || Boolean(error)} icon={<ShoppingBag className="h-4 w-4" />}>Hacer pedido</Button>
                      {quantity && <output className="w-full rounded-lg bg-tp-bg p-2 text-center text-sm font-semibold">
                        {Number(quantity) > available ? 'Solo quedan ' + formatKg(available)
                          : Number(quantity) > 0 ? 'Total ' + formatCop(estimated) : 'Indica una cantidad positiva'}
                      </output>}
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
          {manageCenter && <h2 className="text-lg">Publicar existencias</h2>}
          {manageCenter ? (
            <form className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5" onSubmit={(e) => submitForm(e, 'producto_acopio', center!.id, 'Material publicado en el mercado.')}>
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
              <Card key={order.id} className="market-order flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-xs text-tp-muted">
                    Pedido #{order.id.slice(0, 8)} · {new Date(order.at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })}
                  </p>
                  {order.data.company && <p className="text-sm">{order.data.company}</p>}
                  <p className="font-bold">{order.data.material} · {formatKg(Number(order.data.kg))}</p>
                  <p className="text-sm text-tp-muted"><span className="order-state" data-status={response?.data.decision}>{response?.data.decision ?? 'Pendiente de respuesta'}</span> {formatCop(Number(order.data.kg) * Number(order.data.price))}</p>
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
    </div>
  );
}
