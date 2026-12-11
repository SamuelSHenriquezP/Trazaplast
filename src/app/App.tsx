import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { LucideProvider } from 'lucide-react';
import { ToastProvider } from '@/components/ToastProvider';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ImpactPage } from '@/features/impact/ImpactPage';
import { LotsAndCompatibilityPage } from '@/features/lots/LotsAndCompatibilityPage';
import { MapCameraProvider } from '@/features/map/MapCameraContext';
import { OperationsMapPage } from '@/features/map/OperationsMapPage';
import { SpatialMapStage } from '@/features/map/SpatialMapStage';
import { OpportunitiesPage } from '@/features/marketplace/OpportunitiesPage';
import { PassportPage } from '@/features/passports/PassportPage';
import { LandingPage } from '@/features/public/LandingPage';
import { ReportsAndVisionPage } from '@/features/reports/ReportsAndVisionPage';
import { DemoRepositoryProvider } from '@/services/repository/DemoRepository';
import { AppShell } from './AppShell';

function AppRoutes() {
  const location = useLocation();
  const isPublic = location.pathname === '/';

  const routes = (
    <AnimatePresence initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/mapa" element={<OperationsMapPage />} />
        <Route path="/oportunidades" element={<OpportunitiesPage />} />
        <Route path="/reportes" element={<ReportsAndVisionPage />} />
        <Route path="/lotes" element={<LotsAndCompatibilityPage />} />
        <Route path="/pasaporte" element={<PassportPage />} />
        <Route path="/pasaporte/:publicId" element={<PassportPage />} />
        <Route path="/impacto" element={<ImpactPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );

  return (
    <>
      {/* Escenario 3D persistente montado siempre detrás de ambos shells */}
      <SpatialMapStage />
      {isPublic ? routes : <AppShell>{routes}</AppShell>}
    </>
  );
}

export function App() {
  return (
    <LucideProvider strokeWidth={1.75}>
      <MotionConfig reducedMotion="user">
        <DemoRepositoryProvider>
          <ToastProvider>
            <MapCameraProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </MapCameraProvider>
          </ToastProvider>
        </DemoRepositoryProvider>
      </MotionConfig>
    </LucideProvider>
  );
}

export default App;
