import { modules, allowed } from '@/chain/model';
import { isPresentation } from '@/presentation';
import { ChainProvider } from '@/chain/context';
import { lazy, Suspense, useState, useEffect } from 'react';
import { Link, BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { LucideProvider } from 'lucide-react';
import { ToastProvider } from '@/components/ToastProvider';
import { MapCameraProvider } from '@/features/map/MapCameraContext';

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
    <div className="flex min-h-[55vh] items-center justify-center px-4">
      <span className="tp-hud rounded-xl px-4 py-2 text-xs font-medium text-tp-muted">
        Cargando módulo operativo...
      </span>
    </div>
  );
}

function SignInGate() {
  const [mode, setMode] = useState<'login' | 'register' | null>(null);
  return (
    <main className="grid min-h-screen place-items-center bg-tp-bg px-5">
      <section className="tp-surface w-full max-w-md space-y-5 p-7">
        <Link to="/" className="font-bold text-tp-ocean">
          Trazaplastic
        </Link>
        <h1 className="text-2xl font-bold text-tp-petrol">Inicia sesión para continuar</h1>
        <p className="text-sm text-tp-muted">
          {import.meta.env.MODE === 'demo'
            ? 'Usa una cuenta de demostración. Cada cuenta solo puede abrir las secciones de su rol.'
            : 'Usa una cuenta con correo verificado. Tu rol determina a qué información puedes acceder.'}
        </p>
        <button
          className="w-full rounded-xl bg-tp-petrol p-3 font-medium text-white"
          onClick={() => setMode('login')}
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          className="w-full rounded-xl border border-tp-line p-3 font-medium text-tp-petrol"
          onClick={() => setMode('register')}
        >
          Crear cuenta
        </button>
        <Link to="/" className="block text-center text-sm text-tp-ocean">
          Volver al inicio
        </Link>
      </section>
      {mode && <AuthModal open initialMode={mode} onClose={() => setMode(null)} />}
    </main>
  );
}

function AppRoutes() {
  const location = useLocation();
  const isPublic = location.pathname === '/';
  const { authProfile, authLoading, currentRole } = useDemoRepository();
  const role = isPresentation ? currentRole : authProfile?.role;
  const publicToken = /^\/pasaporte\/trzp-pub-[a-f0-9]{32}\/?$/.test(location.pathname);
  const restricted = !isPublic && !publicToken;
  const needsMap = isPublic || (!!role && location.pathname === '/mapa');
  const [mapMounted, setMapMounted] = useState(needsMap);
  useEffect(() => {
    if (needsMap) setMapMounted(true);
  }, [needsMap]);

  if (restricted && authLoading) return <RouteLoadingFallback />;
  if (restricted && !role) return <SignInGate />;
  const section = location.pathname.split('/')[1]?.toLowerCase() || '';
  if (
    restricted &&
    role &&
    modules[section] &&
    !allowed(modules[section][1], role)
  )
    return <Navigate to="/dashboard" replace />;
  const routes = (
    <Suspense fallback={<RouteLoadingFallback />}>
      <AnimatePresence initial={false}>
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
      </AnimatePresence>
    </Suspense>
  );

  return (
    <>
      {(mapMounted || needsMap) && (
        <SpatialMapStage allowOperations={Boolean(role) && location.pathname === '/mapa'} />
      )}
      {isPublic || publicToken ? (
        routes
      ) : (
        <AppShell key={authProfile?.uid + ':' + role}>{routes}</AppShell>
      )}
    </>
  );
}

export function App() {
  return (
    <LucideProvider strokeWidth={1.75}>
      <MotionConfig reducedMotion="user">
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
