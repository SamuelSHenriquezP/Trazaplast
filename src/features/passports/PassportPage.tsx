import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  Lock,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/Badge';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { useToast } from '@/components/ToastProvider';
import { TruthBadge } from '@/components/TruthBadge';
import {
  buildPublicPassport,
  sectorPublicName,
  type PublicPassportView,
} from '@/domain/passport/publicPassport';

import { useMapCamera } from '@/features/map/MapCameraContext';
import { ZERO_PADDING } from '@/features/map/mapConstants';
import { formatKg } from '@/lib/format';
import { pageTransition } from '@/lib/motion';
import { generateDeliveryReceiptPdf } from '@/lib/pdfReceipt';
import { buildPublicPassportUrl, generateQrDataUrl } from '@/lib/qrCode';
import { useDemoRepository } from '@/services/repository/DemoRepository';

export function PassportPage() {
  const { publicId } = useParams<{ publicId?: string }>();
  const navigate = useNavigate();
  const { lots, deliveries, buyerRequests, consolidations, isFirebaseLive } = useDemoRepository();
  const { applyStage } = useMapCamera();
  const { notify } = useToast();

  const [lookupInput, setLookupInput] = useState(publicId ?? '');
  const [qrUrl, setQrUrl] = useState<string>('');
  const [remotePassport, setRemotePassport] = useState<PublicPassportView | null>(null);

  useEffect(() => {
    applyStage({
      mode: 'veiled',
      padding: ZERO_PADDING,
      interaction: 'none',
      drift: false,
    });
  }, [applyStage]);

  const activeLot = useMemo(() => {
    if (publicId) {
      const q = publicId.trim().toLowerCase();
      return (
        lots.find((l) => l.publicToken.toLowerCase() === q || l.code.toLowerCase() === q) ?? null
      );
    }
    return lots[0] ?? null;
  }, [lots, publicId]);

  const relatedDelivery = useMemo(() => {
    if (!activeLot) return null;
    return (
      deliveries.find(
        (d) =>
          d.status !== 'rechazada' &&
          (!d.reservationId || d.reservationId === activeLot.reservationId) &&
          (d.lotId === activeLot.id ||
            (activeLot.consolidationId && d.consolidationId === activeLot.consolidationId)),
      ) ?? null
    );
  }, [activeLot, deliveries]);

  const relatedBuyerRequest = useMemo(() => {
    if (!activeLot?.buyerRequestId) return null;
    return buyerRequests.find((r) => r.id === activeLot.buyerRequestId) ?? null;
  }, [activeLot, buyerRequests]);

  const localPassport = useMemo(() => {
    if (!activeLot) return null;
    return buildPublicPassport({
      lot: activeLot,
      delivery: relatedDelivery,
      buyerRequest: relatedBuyerRequest,
    });
  }, [activeLot, relatedDelivery, relatedBuyerRequest]);

  useEffect(() => {
    setRemotePassport(null);
    if (!isFirebaseLive || !publicId || localPassport) {
      return;
    }
    let cancelled = false;
    void import('@/services/firebase/firestoreRepository')
      .then((m) => m.fetchPublicPassportFromFirestore(publicId))
      .then((res) => {
        if (!cancelled) setRemotePassport(res);
      })
      .catch(() => {
        if (!cancelled) notify({ tone: 'error', title: 'No se pudo consultar el pasaporte' });
      });
    return () => {
      cancelled = true;
    };
  }, [publicId, localPassport, isFirebaseLive, notify]);

  const passport = localPassport ?? remotePassport;

  useEffect(() => {
    if (!passport) {
      setQrUrl('');
      return;
    }
    let cancelled = false;
    void generateQrDataUrl(buildPublicPassportUrl(passport.publicToken)).then((url) => {
      if (!cancelled) setQrUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [passport]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const q = lookupInput.trim();
    if (!q) return;
    navigate(`/pasaporte/${encodeURIComponent(q)}`);
  };

  return (
    <motion.div {...pageTransition} className="passport mx-auto max-w-[1380px] space-y-5 p-4 md:p-7">
      <PageHeader
        title="Pasaporte digital"
        description="Consulta el recorrido y los pesos de un lote con su código o identificador público."
        actions={
          <ButtonLink
            to="/lotes"
            variant="secondary"
            size="sm"
            icon={<ArrowRight className="h-4 w-4" />}
          >
            Gestionar lotes
          </ButtonLink>
        }
      />

      <Card className="passport-query flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleLookup} className="flex flex-1 flex-wrap items-center gap-2">
          <div className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-tp-line bg-tp-white px-3">
            <Search className="h-4 w-4 text-tp-muted" />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              aria-label="Código de lote o identificador público" placeholder="Código de lote o token…"
              className="w-full bg-transparent text-sm text-tp-ink placeholder:text-tp-muted"
            />
          </div>
          <Button type="submit" variant="primary" size="sm">
            Consultar pasaporte
          </Button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {lots.slice(0, 4).map((l) => (
            <Link
              key={l.id}
              to={`/pasaporte/${l.publicToken}`}
              className={`tp-num rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                activeLot?.id === l.id
                  ? 'border-tp-petrol bg-tp-petrol text-tp-bg'
                  : 'border-tp-line bg-tp-bg text-tp-ink hover:bg-tp-ice'
              }`}
            >
              {l.code}
            </Link>
          ))}
        </div>
      </Card>

      {!passport ? (
        <EmptyState
          icon={QrCode}
          title="Pasaporte no encontrado"
          description="Verifica el código del lote o selecciona uno de los lotes registrados en el sistema."
          action={
            <ButtonLink to="/lotes" variant="primary" size="sm">
              Ver lotes disponibles
            </ButtonLink>
          }
        />
      ) : (
        <div className="passport-layout">
          <div className="space-y-5">
            <Card className="passport-record space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tp-num rounded-md bg-tp-petrol px-2.5 py-1 text-xs font-bold text-tp-bg">
                      {passport.lotCode}
                    </span>
                    <Badge
                      tone={passport.status === 'aprovechamiento_confirmado' ? 'success' : 'info'}
                    >
                      {passport.status.replace(/_/g, ' ')}
                    </Badge>
                    {passport.isDemo && <TruthBadge kind="demo" />}
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-tp-ink">
                    {passport.verifiedMaterial ?? passport.declaredMaterial}
                    {passport.color && !(passport.verifiedMaterial ?? passport.declaredMaterial).toLowerCase().includes(passport.color.toLowerCase()) && ' · ' + passport.color}
                  </h2>
                  <p className="text-xs text-tp-muted">
                    Sector público:{' '}
                    <strong className="text-tp-ink">{sectorPublicName(passport.sectorId)}</strong> ·{' '}
                    {passport.organizationPublicLabel}
                  </p>
                </div>

                {relatedDelivery &&
                  ['recibida', 'aprovechamiento_confirmado'].includes(relatedDelivery.status) &&
                  activeLot && (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Download className="h-3.5 w-3.5" />}
                      onClick={async () => {
                        const cons = activeLot.consolidationId
                          ? consolidations.find((c) => c.id === activeLot.consolidationId)
                          : null;
                        await generateDeliveryReceiptPdf({
                          delivery: relatedDelivery,
                          lot: activeLot,
                          consolidation: cons,
                          buyerRequest: relatedBuyerRequest,
                        });
                        notify({ tone: 'success', title: 'Constancia PDF descargada' });
                      }}
                    >
                      Constancia PDF
                    </Button>
                  )}
              </div>

              <div className="passport-weights">
                <div>
                  <p className="text-tp-muted">Peso declarado</p>
                  <p className="tp-num mt-0.5 text-base font-bold text-tp-ink">
                    {formatKg(passport.declaredWeightKg)}
                  </p>
                </div>
                <div>
                  <p className="text-tp-muted">Peso verificado</p>
                  <p className="tp-num mt-0.5 text-base font-bold text-tp-success">
                    {typeof passport.verifiedWeightKg === 'number'
                      ? formatKg(passport.verifiedWeightKg)
                      : 'Pendiente'}
                  </p>
                </div>
                <div>
                  <p className="text-tp-muted">Destino industrial</p>
                  <p className="mt-0.5 font-bold text-tp-ink">
                    {passport.buyerPublicLabel ?? 'Por asignar'}
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <h3 className="flex flex-wrap items-center justify-between gap-2 text-lg">Recorrido del lote <span className="text-xs font-medium text-tp-ocean">{passport.milestones.filter(m=>m.completed).length} de {passport.milestones.length} etapas</span></h3>
                <div className="passport-progress" aria-hidden="true">{passport.milestones.map(m=><span key={m.key} data-complete={m.completed}/>)}</div>
                <ol className="passport-steps">
                  {passport.milestones.map((m) => (
                    <li
                      key={m.key}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-xs ${
                        m.completed
                          ? 'border-tp-line bg-tp-white'
                          : 'border-dashed border-tp-line bg-tp-bg/50'
                      }`}
                    >
                      {m.completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-tp-success" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-tp-inactive" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-tp-ink">
                            {m.step}. {m.label}
                          </span>
                          <TruthBadge
                            kind={m.verified ? 'verified' : m.completed ? 'declared' : 'estimated'}
                            label={
                              m.verified ? 'Verificado' : m.completed ? 'Registrado' : 'Pendiente'
                            }
                          />
                        </div>
                        <p className="mt-0.5 text-tp-muted">{m.summary}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="passport-code flex flex-col items-center space-y-3 text-center">
              <div className="flex items-center gap-1.5 text-xs font-bold text-tp-petrol">
                <QrCode className="h-4 w-4" />
                Código QR público
              </div>
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt={`Código QR del lote ${passport.lotCode}`}
                  className="h-48 w-48 rounded-xl border border-tp-line bg-white p-2"
                />
              ) : (
                <div className="grid h-48 w-48 place-items-center rounded-xl border border-tp-line bg-tp-bg text-xs text-tp-muted">
                  Generando QR...
                </div>
              )}
              <p className="tp-num text-xs font-medium text-tp-muted">
                Token: {passport.publicToken}
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={async () => {
                  const link = buildPublicPassportUrl(passport.publicToken);
                  try { await navigator.clipboard.writeText(link); }
                  catch { notify({tone:'info',title:'Copia el enlace manualmente',description:link}); return; }
                  notify({ tone: 'info', title: 'Enlace público copiado', description: link });
                }}
              >
                Copiar enlace de verificación
              </Button>
            </Card>

            <Card className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-tp-ink">
                  <MapPin className="h-3.5 w-3.5 text-tp-ocean" />
                  Recorrido territorial
                </span>
                <span className="text-[11px] text-tp-muted">Cartagena</span>
              </div>
              <svg
                viewBox="0 0 280 120"
                className="w-full rounded-xl border border-tp-line bg-[#0c2c3d]"
                role="img"
                aria-label="Esquema de recorrido territorial del lote en Cartagena"
              >
                <path
                  d="M20,90 Q110,20 250,46"
                  fill="none"
                  stroke="#63DBF6"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                />
                <circle cx="28" cy="86" r="6" fill="#E58A56" stroke="#FFFFFF" strokeWidth="2" />
                <text x="16" y="108" fill="#DCEBEA" fontSize="9" fontWeight="600">
                  {sectorPublicName(passport.sectorId)}
                </text>
                <circle cx="142" cy="48" r="5" fill="#68F2A3" stroke="#FFFFFF" strokeWidth="2" />
                <text x="116" y="34" fill="#B9CEC3" fontSize="9">
                  Acopio / Gestor
                </text>
                <circle cx="248" cy="46" r="6" fill="#63DBF6" stroke="#FFFFFF" strokeWidth="2" />
                <text x="194" y="66" fill="#DCEBEA" fontSize="9" fontWeight="600">
                  Industria local
                </text>
              </svg>
            </Card>

            <Card tone="estimated" className="space-y-1.5 text-xs">
              <p className="flex items-center gap-1.5 font-bold text-tp-petrol">
                <Lock className="h-3.5 w-3.5" />
                Privacidad protegida
              </p>
              <p className="leading-relaxed text-tp-muted">{passport.privacyNotice}</p>
              {passport.receiverPublicLabel && (
                <p className="flex items-center gap-1 pt-1 text-[11px] font-medium text-tp-success">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Receptor: {passport.receiverPublicLabel}
                </p>
              )}
            </Card>
          </div>
        </div>
      )}
    </motion.div>
  );
}
