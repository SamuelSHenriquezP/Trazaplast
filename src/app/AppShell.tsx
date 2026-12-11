import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Camera,
  Globe2,
  Home,
  Layers,
  LayoutDashboard,
  MapPin,
  QrCode,
  Store,
  User,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ButtonLink } from '@/components/Button';
import { JuryDemoGuide } from '@/components/JuryDemoGuide';
import { Modal } from '@/components/Modal';
import { ROLE_LABELS, RoleSwitcher } from '@/components/RoleSwitcher';
import { TruthBadge } from '@/components/TruthBadge';
import { AuthModal } from '@/features/auth/AuthModal';
import { LAYOUT_IDS, SPRING_TACTILE } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';

const SIDEBAR_GROUPS = [
  {
    label: 'Operación',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/mapa', label: 'Mapa 3D', icon: Globe2 },
      { to: '/oportunidades', label: 'Oportunidades', icon: Store },
      { to: '/reportes', label: 'Reportes', icon: MapPin },
    ],
  },
  {
    label: 'Trazabilidad',
    items: [
      { to: '/lotes', label: 'Mis registros', icon: Layers },
      { to: '/pasaporte', label: 'Pasaporte QR', icon: QrCode },
      { to: '/impacto', label: 'Impacto', icon: BarChart3 },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard operativo',
  '/mapa': 'Centro de Operaciones 3D',
  '/oportunidades': 'Oportunidades de recuperación',
  '/reportes': 'Reportes ciudadanos',
  '/lotes': 'Gestión y consolidación de lotes',
  '/pasaporte': 'Pasaporte digital QR',
  '/impacto': 'Impacto ambiental y económico',
};

/**
 * Shell Operativo de Trazaplastic.
 * - Escritorio (>= 768px): sidebar fija 240px en Verde petróleo (#14322F) + barra superior compacta (56px).
 * - Móvil (< 768px): barra superior ligera + barra inferior fija de 5 accesos con botón central Escanear.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { currentUser, currentRole, isFirebaseLive, authProfile, authLoading } =
    useDemoRepository();
  const [profileOpen, setProfileOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const isMapCanvas = pathname === '/mapa';
  const isPublicPassportRoute = pathname.startsWith('/pasaporte');
  const requiresAuthGate =
    isFirebaseLive && !authLoading && !authProfile && !isPublicPassportRoute;
  const sectionTitle = ROUTE_TITLES[pathname] ?? 'Operaciones · Cartagena';

  return (
    <div
      className={`relative z-10 flex min-h-screen flex-col ${
        isMapCanvas ? 'pointer-events-none' : ''
      }`}
    >
      {/* Sidebar fija de 240px en escritorio */}
      <aside
        aria-label="Navegación operativa"
        className="pointer-events-auto fixed inset-y-0 left-0 z-40 hidden w-[var(--size-sidebar)] flex-col justify-between border-r border-white/10 bg-tp-petrol text-tp-bg md:flex"
      >
        <div>
          <div className="flex h-[var(--size-topbar)] items-center border-b border-white/10 px-5">
            <Link to="/" aria-label="Volver al inicio de Trazaplastic">
              <BrandLogo variant="dark" height={24} />
            </Link>
          </div>

          <nav className="mt-4 flex flex-col gap-5 px-3" aria-label="Módulos principales">
            {SIDEBAR_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[10px] font-medium tracking-[0.1em] text-tp-bg/45 uppercase">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                            isActive
                              ? 'text-tp-bg'
                              : 'text-tp-bg/70 hover:bg-white/6 hover:text-tp-bg'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <motion.span
                                layoutId={LAYOUT_IDS.navSidebar}
                                transition={SPRING_TACTILE}
                                className="absolute inset-0 rounded-xl bg-white/12"
                              />
                            )}
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-tp-sage"
                              />
                            )}
                            <Icon className="relative z-10 h-4 w-4 shrink-0" />
                            <span className="relative z-10 truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-[11px] font-medium tracking-[0.06em] text-tp-sage uppercase">
              Sesión activa
            </p>
            <p className="mt-1 truncate text-sm font-medium text-tp-bg">
              {currentUser.displayName}
            </p>
            <p className="truncate text-xs text-tp-bg/65">{currentUser.organizationName}</p>
          </div>

          <Link
            to="/"
            className="mt-3 flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-medium text-tp-bg/75 transition-colors hover:bg-white/8 hover:text-tp-bg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a portada pública
          </Link>
        </div>
      </aside>

      {/* Barra superior compacta (56px) */}
      <header className="pointer-events-auto fixed top-0 right-0 left-0 z-30 flex h-[var(--size-topbar)] items-center justify-between gap-3 border-b border-tp-line bg-tp-white/92 px-4 backdrop-blur-md md:left-[var(--size-sidebar)] md:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link to="/" className="md:hidden" aria-label="Trazaplastic inicio">
            <BrandLogo variant="light" height={22} />
          </Link>
          <span className="hidden text-xs font-medium tracking-[0.06em] text-tp-muted uppercase md:inline">
            Cartagena de Indias
          </span>
          <span aria-hidden="true" className="hidden text-tp-line md:inline">
            /
          </span>
          <span className="hidden truncate text-sm font-medium text-tp-ink md:inline">
            {sectionTitle}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!isFirebaseLive && <JuryDemoGuide />}
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-tp-line bg-tp-white px-2.5 text-xs font-medium text-tp-petrol hover:bg-tp-ice"
          >
            <User className="h-3.5 w-3.5 text-tp-ocean" />
            <span className="hidden sm:inline">
              {authProfile ? authProfile.displayName : 'Cuenta Firebase'}
            </span>
          </button>
          <TruthBadge
            kind={isFirebaseLive ? 'verified' : 'demo'}
            label={isFirebaseLive ? 'Firebase en vivo' : 'Entorno local'}
            className="hidden sm:inline-flex"
          />
          {!isFirebaseLive && <RoleSwitcher />}
        </div>
      </header>

      {/* Área de contenido (con Auth Guard en vivo cuando Firebase está configurado) */}
      <main
        className={`flex-1 pt-[var(--size-topbar)] md:pl-[var(--size-sidebar)] ${
          isMapCanvas
            ? 'h-screen overflow-hidden pb-[calc(var(--size-bottomnav)+env(safe-area-inset-bottom))] md:pb-0'
            : 'pb-[calc(var(--size-bottomnav)+env(safe-area-inset-bottom)+1.5rem)] md:pb-8'
        }`}
      >
        {requiresAuthGate ? (
          <div className="pointer-events-auto mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
            <div className="tp-surface w-full space-y-4 p-6">
              <p className="tp-eyebrow">Acceso autenticado · Firebase</p>
              <h2 className="text-lg font-bold text-tp-ink">
                Inicia sesión para operar en Trazaplastic
              </h2>
              <p className="text-xs leading-relaxed text-tp-muted">
                Tu sesión determina tus permisos por rol en Cloud Firestore y Storage. La portada y los pasaportes QR siguen siendo públicos.
              </p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-tp-petrol px-4 text-sm font-medium text-tp-bg hover:bg-tp-petrol/90"
              >
                Ingresar o crear cuenta
              </button>
            </div>
          </div>
        ) : (
          children
        )}
      </main>

      {/* Barra inferior fija móvil (5 accesos: Inicio, Mapa, Escanear, Mis registros, Perfil) */}
      <nav
        aria-label="Navegación móvil"
        className="pb-safe pointer-events-auto fixed inset-x-0 bottom-0 z-40 border-t border-tp-line bg-tp-white/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-[var(--size-bottomnav)] max-w-md grid-cols-5 items-center px-1">
          <MobileNavItem to="/dashboard" label="Inicio" icon={Home} />
          <MobileNavItem to="/mapa" label="Mapa" icon={Globe2} />

          {/* Botón central protagonista: Escanear (56px, Naranja coral) */}
          <div className="flex justify-center">
            <Link
              to="/reportes"
              aria-label="Escanear o reportar plástico"
              className="group -mt-6 flex flex-col items-center"
            >
              <span className="grid h-14 w-14 place-items-center rounded-full border-4 border-tp-bg bg-tp-coral text-tp-petrol shadow-hud transition-transform active:scale-95">
                <Camera className="h-6 w-6" />
              </span>
              <span className="mt-0.5 text-[11px] font-medium text-tp-petrol">Escanear</span>
            </Link>
          </div>

          <MobileNavItem to="/lotes" label="Mis registros" icon={Layers} />

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label="Perfil y rol activo"
            className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-tp-muted transition-colors hover:text-tp-petrol"
          >
            <User className="h-5 w-5" />
            <span className="text-[11px] font-medium">Perfil</span>
          </button>
        </div>
      </nav>

      {/* Modal de Perfil móvil */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Perfil operativo"
      >
        <div className="space-y-4">
          <div className="tp-surface-estimated p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="tp-eyebrow">Rol activo</p>
              <TruthBadge kind="demo" />
            </div>
            <p className="mt-1 text-base font-bold text-tp-ink">{ROLE_LABELS[currentRole]}</p>
            <p className="mt-0.5 text-xs text-tp-muted">{currentUser.badgeText}</p>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-tp-muted">Cambiar rol de demostración</p>
            <RoleSwitcher className="w-full" />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2">
            <ButtonLink
              to="/oportunidades"
              variant="secondary"
              size="sm"
              onClick={() => setProfileOpen(false)}
              icon={<Store className="h-4 w-4" />}
            >
              Oportunidades
            </ButtonLink>
            <ButtonLink
              to="/pasaporte"
              variant="secondary"
              size="sm"
              onClick={() => setProfileOpen(false)}
              icon={<QrCode className="h-4 w-4" />}
            >
              Pasaporte QR
            </ButtonLink>
            <ButtonLink
              to="/impacto"
              variant="secondary"
              size="sm"
              onClick={() => setProfileOpen(false)}
              icon={<BarChart3 className="h-4 w-4" />}
            >
              Impacto
            </ButtonLink>
            <ButtonLink
              to="/"
              variant="ghost"
              size="sm"
              onClick={() => setProfileOpen(false)}
              icon={<ArrowLeft className="h-4 w-4" />}
            >
              Portada
            </ButtonLink>
          </div>
        </div>
      </Modal>
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

function MobileNavItem({
  to,
  label,
  icon: Icon,
}: {
  to: string;
  label: string;
  icon: typeof Home;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
          isActive ? 'text-tp-petrol' : 'text-tp-muted'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={LAYOUT_IDS.navBottom}
              transition={SPRING_TACTILE}
              className="absolute top-0 h-[2.5px] w-7 rounded-full bg-tp-ocean"
            />
          )}
          <Icon className="h-5 w-5" />
          <span className="truncate text-[11px] font-medium">{label}</span>
        </>
      )}
    </NavLink>
  );
}
