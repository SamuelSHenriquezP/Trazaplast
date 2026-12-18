import { BrandLogo } from '@/components/BrandLogo';
import { ArrowLeft, Camera, MapPin } from 'lucide-react';
import { modules, allowed } from '@/chain/model';
import { isPresentation } from '@/presentation';
import { ChainProvider } from '@/chain/context';
import { lazy, Suspense } from 'react';
import { Link, BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import './motion.css';
import { LucideProvider } from 'lucide-react';
import { ToastProvider } from '@/components/ToastProvider';
import { MapCameraProvider, useMapCamera } from '@/features/map/MapCameraContext';

import { SpatialMapStage } from '@/features/map/SpatialMapStage';
import { LandingPage } from '@/features/public/LandingPage';
import { DemoRepositoryProvider, useDemoRepository } from '@/services/repository/DemoRepository';
import { AuthModal } from '@/features/auth/AuthModal';
import { AppShell } from './AppShell';

const OperationsMapPage = lazy(() =>
  import('@/features/map/OperationsMapPage').then((m) => ({ default: m.OperationsMapPage })),
);
const ChainPage = lazy(() => import('@/chain/Page'));
const CollectionMarketPage = lazy(() => import('@/features/marketplace/CollectionMarketPage'));
const PassportPage = lazy(() =>
  import('@/features/passports/PassportPage').then((m) => ({ default: m.PassportPage })),
);
const ReportsAndVisionPage = lazy(() =>
  import('@/features/reports/ReportsAndVisionPage').then((m) => ({
    default: m.ReportsAndVisionPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div role="status" className="route-pending flex min-h-[55vh] items-center justify-center px-4">
      <span className="tp-hud rounded-xl px-4 py-2 text-xs font-medium text-tp-muted">
        Cargando módulo operativo...
      </span>
    </div>
  );
}

function SignInGate() {
  const { pathname, search } = useLocation();
  const camera = pathname === '/reportes';
  return (
    <main className="access-page">
      <section>
        <Link to="/" aria-label="Inicio de Trazaplast">
          <BrandLogo variant="dark" height={40} />
        </Link>
        <div>
          <span>
            <MapPin size={17} /> Cartagena de Indias
          </span>
          <h2>Del punto de origen al destino del plástico.</h2>
          <p>Registra material, coordina entregas y consulta los resultados de tu equipo.</p>
        </div>
      </section>
      <div>
        <div className="access-panel">
          <Link className="inline-flex items-center gap-2 text-sm font-semibold text-tp-ocean" to="/">
            <ArrowLeft size={16} /> Volver al inicio
          </Link>
          {camera && <div className="access-camera"><Camera size={20} /> Cámara y reportes</div>}
          <h1>{camera ? 'Accede para usar la cámara' : 'Accede a Trazaplast'}</h1>
          <p>{camera ? 'Al iniciar sesión volverás aquí. Tú decides cuándo activar la cámara.' : 'Usa tu correo verificado o crea una cuenta para comenzar.'}</p>
          <AuthModal inline open onClose={() => {}} />
          <a className="example-entry" href={'https://trazaplast-demo.web.app' + (camera ? '/reportes' + search : '/dashboard')}>
            Explorar la demo sin cuenta
          </a>
        </div>
      </div>
    </main>
  );
}

function MapLayer({ landing }: { landing: boolean }) {
  const { engine } = useMapCamera();
  if (landing && engine !== 'canvas') return null;
  return <SpatialMapStage allowOperations={!landing} />;
}

function AppRoutes() {
  const location = useLocation();
  const isPublic = location.pathname === '/';
  const { authProfile, authLoading, currentRole } = useDemoRepository();
  const role = isPresentation ? currentRole : authProfile?.role;
  const publicToken = /^\/pasaporte\/trzp-pub-[a-f0-9]{32}\/?$/.test(location.pathname);
  const restricted = !isPublic && !publicToken;

  if (restricted && authLoading) return <RouteLoadingFallback />;
  if (restricted && !role) return <SignInGate />;
  const section = location.pathname.split('/')[1]?.toLowerCase() || '';
  if (restricted && role && modules[section] && !allowed(modules[section][1], role))
    return <Navigate to="/dashboard" replace />;
  const routes = (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/mapa" element={<OperationsMapPage />} />
        <Route path="/reportes" element={<ReportsAndVisionPage />} />
        <Route path="/mercado" element={<CollectionMarketPage />} />
        <Route path="/pasaporte" element={<PassportPage />} />
        <Route path="/pasaporte/:publicId" element={<PassportPage />} />
        {Object.keys(modules)
          .filter((m) => !['mapa', 'reportes', 'pasaporte', 'mercado'].includes(m))
          .map((m) => (
            <Route key={m} path={'/' + m} element={<ChainPage />} />
          ))}
        <Route path="/oportunidades" element={<Navigate to="/entregas" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );

  return (
    <>
      {(isPublic || section === 'mapa') && <MapLayer landing={isPublic} />}
      {isPublic || publicToken ? (
        routes
      ) : (
        <AppShell key={authProfile?.uid + ':' + role}>{routes}</AppShell>
      )}
    </>
  );
}

export function App() {
  const reduced = useReducedMotion();
  return (
    <LucideProvider strokeWidth={1.75}>
      <MotionConfig reducedMotion="user" skipAnimations={reduced}>
        <DemoRepositoryProvider>
          <ToastProvider>
            <ChainProvider>
              <MapCameraProvider>
                <BrowserRouter>
                  <AppRoutes />
                </BrowserRouter>
              </MapCameraProvider>
            </ChainProvider>
          </ToastProvider>
        </DemoRepositoryProvider>
      </MotionConfig>
    </LucideProvider>
  );
}

export default App;
