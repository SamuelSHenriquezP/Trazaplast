import * as Tooltip from '@radix-ui/react-tooltip';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { modules, allowed } from '@/chain/model';
import { isPresentation } from '@/presentation';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Building2,
  Camera,
  ChevronRight,
  ChevronsUpDown,
  Factory,
  FileCheck2,
  Globe2,
  Home,
  Layers,
  LayoutDashboard,
  MapPin,
  Menu,
  QrCode,
  Search,
  Store,
  Truck,
  User,
  Wallet,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ButtonLink } from '@/components/Button';
import { JuryDemoGuide } from '@/components/JuryDemoGuide';
import { Modal } from '@/components/Modal';
import { ROLE_LABELS, RoleSwitcher } from '@/components/RoleSwitcher';
import { TruthBadge } from '@/components/TruthBadge';
import { AuthModal } from '@/features/auth/AuthModal';
import { MapExit } from '@/features/map/MapExit';
import { LAYOUT_IDS, SPRING_TACTILE } from '@/lib/motion';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { UserRole } from '@/types/domain';

const navigation: [string, [string, LucideIcon][]][] = [
  [
    'General',
    [
      ['dashboard', LayoutDashboard],
      ['mapa', Globe2],
      ['reportes', Camera],
    ],
  ],
  [
    'Operación',
    [
      ['fuentes', MapPin],
      ['lotes', Boxes],
      ['jornadas', Waves],
      ['mercado', Store],
      ['compradores', Factory],
      ['compatibilidad', FileCheck2],
      ['entregas', Truck],
    ],
  ],
  [
    'Gestión',
    [
      ['organizaciones', Building2],
      ['finanzas', Wallet],
      ['impacto', BarChart3],
      ['pasaporte', QrCode],
    ],
  ],
];
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { currentUser, currentRole, isFirebaseLive, authProfile } = useDemoRepository();
  const [profileOpen, setProfileOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [roleView, setRoleView] = useState<UserRole>('ADMINISTRADOR');
  const navRole = authProfile?.role === 'ADMINISTRADOR' ? roleView : currentRole;

  const isMapCanvas = pathname === '/mapa';

  const [compact, setCompact] = useState(false);
  const collapsed = compact && !isMapCanvas;
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState('');
  const sectionTitle = modules[pathname.split('/')[1] ?? '']?.[0] ?? 'Operaciones';
  const groups = navigation.map(([label, links]) => ({
    label,
    items: links
      .filter(([key]) => allowed(modules[key]?.[1], navRole))
      .map(([key, Icon]) => ({
        key,
        Icon,
        label: modules[key]![0],
      })),
  }));
  const results = groups
    .flatMap((g) => g.items)
    .filter((i) => normalize(i.label).includes(normalize(query.trim())));
  const openMenu = () => {
    setQuery('');
    setMenu(true);
  };
  useEffect(() => {
    document.title = sectionTitle + ' · Trazaplast';
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
    return () => {
      document.title = 'Trazaplast · Cartagena';
    };
  }, [pathname, sectionTitle]);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('[aria-modal="true"],.entry-sheet')
      ) {
        e.preventDefault();
        openMenu();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const roleViewPicker = authProfile?.role === 'ADMINISTRADOR' && (
    <label className="block text-xs font-medium">
      Vista del menú
      <select
        className="mt-1 min-h-9 w-full rounded-lg border border-tp-line bg-tp-white px-2 text-tp-petrol"
        value={roleView}
        onChange={(event) => setRoleView(event.target.value as UserRole)}
      >
        <option value="ADMINISTRADOR">Todos los módulos</option>
        {Object.entries(ROLE_LABELS)
          .filter(([role]) => role !== 'ADMINISTRADOR')
          .map(([role, label]) => (
            <option key={role} value={role}>
              {label}
            </option>
          ))}
      </select>
    </label>
  );

  return (
    <div
      data-compact={collapsed}
      className={`app-frame relative z-10 flex min-h-screen flex-col ${
        isMapCanvas ? 'map-frame pointer-events-none' : 'bg-tp-bg'
      }`}
    >
      <a className="tp-skip" href="#contenido">
        Saltar al contenido
      </a>
      <aside
        aria-label="Navegación operativa"
        className="tp-rail pointer-events-auto fixed inset-y-0 left-0 z-40 hidden w-[var(--size-sidebar)] flex-col md:flex"
      >
        <Link to="/" className="tp-wordmark" aria-label="Volver al inicio de Trazaplast">
          <BrandLogo variant={collapsed ? 'compact' : 'dark'} height={34} />
        </Link>
        <Tooltip.Provider delayDuration={250}>
          <nav aria-label="Módulos principales" className="min-h-0 flex-1 overflow-y-auto">
            {groups.map(
              ({ label, items }) =>
                items.length > 0 && (
                  <div key={label}>
                    <p>{label}</p>
                    {items.map(({ key, label, Icon }) => (
                      <Tooltip.Root key={key}>
                        <Tooltip.Trigger asChild>
                          <NavLink to={'/' + key} className={key === 'reportes' ? 'camera-destination' : undefined}>
                            <Icon size={18} aria-hidden="true" />
                            <span>{label}</span>
                          </NavLink>
                        </Tooltip.Trigger>
                        {collapsed && (
                          <Tooltip.Portal>
                            <Tooltip.Content className="rail-tooltip" side="right" sideOffset={14}>
                              {label}
                            </Tooltip.Content>
                          </Tooltip.Portal>
                        )}
                      </Tooltip.Root>
                    ))}
                  </div>
                ),
            )}
          </nav>
        </Tooltip.Provider>
        <div className="tp-account">
          <Link to="/">
            <ArrowLeft size={15} />
            <span>Portada pública</span>
          </Link>
          <button title="Perfil operativo" onClick={() => setProfileOpen(true)}>
            <span aria-hidden="true" className="tp-avatar">
              {currentUser.displayName.slice(0, 2).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 text-left">
              <strong className="block truncate">{currentUser.displayName}</strong>
              <span className="block truncate text-xs text-white/70">
                {currentUser.organizationName ||
                  (isPresentation ? 'Perfil de demostración' : ROLE_LABELS[currentRole])}
              </span>
            </span>
            <ChevronsUpDown size={16} />
          </button>
        </div>
      </aside>
      <header className="tp-bar pointer-events-auto fixed top-0 right-0 left-0 z-30 flex h-[var(--size-topbar)] items-center justify-between gap-2 border-b border-tp-line bg-white px-3 md:left-[var(--size-sidebar)] md:px-6">
        <div className="flex min-w-0 items-center gap-2">
          {isMapCanvas ? (
            <MapExit />
          ) : (
            <button
              type="button"
              className="rail-toggle hidden md:grid"
              aria-label={compact ? 'Expandir menú' : 'Contraer menú'}
              onClick={() => setCompact((v) => !v)}
            >
              {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          )}
          <button
            onClick={openMenu}
            className="grid size-10 shrink-0 place-items-center md:hidden"
            aria-label="Abrir menú"
          >
            <Menu size={21} />
          </button>
          <Link to="/" className={isMapCanvas ? 'hidden' : 'md:hidden'} aria-label="Trazaplast inicio">
            <BrandLogo variant="dark" height={28} />
          </Link>
          <span className="hidden items-center gap-2 text-sm font-medium text-tp-muted min-[1480px]:flex">
            <MapPin size={16} /> Cartagena de Indias <ChevronRight size={14} />
          </span>
          <span className="hidden truncate text-sm font-semibold min-[1380px]:block">
            {sectionTitle}
          </span>
          <button
            onClick={openMenu}
            className="tp-search hidden md:flex"
            aria-keyshortcuts="Control+k Meta+k"
          >
            <Search size={16} />
            <span className="sr-only lg:not-sr-only">Buscar módulo…</span>
            <kbd aria-hidden="true" className="hidden lg:inline">
              Ctrl K
            </kbd>
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {(isPresentation || import.meta.env.MODE === 'demo') && (
            <span className="tp-demo" title="Datos simulados">
              Demo<span className="hidden min-[1380px]:inline"> · Datos simulados</span>
            </span>
          )}
          {isPresentation && <JuryDemoGuide />}
          {!isFirebaseLive && (
            <div className="hidden lg:block">
              <RoleSwitcher />
            </div>
          )}
          <button
            type="button"
            onClick={() => (isPresentation ? setProfileOpen(true) : setAuthModalOpen(true))}
            aria-label={isPresentation ? 'Ver perfil de demostración' : 'Mi cuenta'}
            className="hidden min-h-10 items-center gap-2 rounded-lg border border-tp-line px-3 text-sm font-medium hover:bg-tp-ice md:flex"
          >
            <User size={16} />
            {isPresentation ? 'Perfil' : 'Mi cuenta'}
          </button>
        </div>
      </header>

      <Modal open={menu} onClose={() => setMenu(false)} title="Ir a un módulo">
        <input
          type="search"
          autoFocus
          aria-label="Buscar módulo"
          value={query}
          placeholder="Buscar módulo…"
          className="mb-3 min-h-11 w-full rounded-lg border border-tp-line px-3"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') document.querySelector<HTMLAnchorElement>('#module-list a')?.click();
          }}
        />
        <nav id="module-list" className="max-h-[54dvh] overflow-y-auto p-1">
          {results.map(({ key, Icon, label }) => (
            <NavLink
              key={key}
              to={'/' + key}
              onClick={() => setMenu(false)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-tp-bg aria-[current=page]:bg-tp-ice"
            >
              <Icon size={17} />
              {label}
              <ArrowUpRight size={14} className="ml-auto" />
            </NavLink>
          ))}
          {!results.length && (
            <p role="status" className="p-3 text-sm text-tp-muted">
              No se encontraron módulos.
            </p>
          )}
        </nav>
      </Modal>

      <main
        id="contenido"
        tabIndex={-1}
        className={`flex-1 pt-[var(--size-topbar)] md:pl-[var(--size-sidebar)] ${
          isMapCanvas
            ? 'h-dvh overflow-hidden pb-[calc(var(--size-bottomnav)+env(safe-area-inset-bottom))] md:h-screen md:pb-0'
            : 'pb-[calc(var(--size-bottomnav)+env(safe-area-inset-bottom)+1.5rem)] md:pb-8'
        }`}
      >
        {children}
      </main>

      <nav
        aria-label="Navegación móvil"
        className="mobile-dock pb-safe pointer-events-auto fixed inset-x-0 bottom-0 z-40 border-t border-tp-line bg-tp-white/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-[var(--size-bottomnav)] max-w-md grid-cols-5 items-center px-1">
          <MobileNavItem to="/dashboard" label="Inicio" icon={Home} />
          <MobileNavItem to="/mapa" label="Mapa" icon={Globe2} />

          <MobileNavItem to="/reportes" label="Cámara" icon={Camera} />

          {!allowed(modules.lotes?.[1], currentRole) ? (
            <MobileNavItem to="/mercado" label="Mercado" icon={Store} />
          ) : (
            <MobileNavItem to="/lotes" label="Lotes" icon={Layers} />
          )}

          <button
            type="button"
            onClick={() =>
              isPresentation || authProfile ? setProfileOpen(true) : setAuthModalOpen(true)
            }
            aria-label="Perfil y rol activo"
            className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-tp-muted transition-colors hover:text-tp-petrol"
          >
            <User className="h-5 w-5" />
            <span className="text-[11px] font-medium">Perfil</span>
          </button>
        </div>
      </nav>

      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="Perfil operativo">
        <div className="space-y-4">
          {roleViewPicker}
          <div className="tp-surface-estimated p-4">
            <p className="mb-3 truncate text-sm font-semibold">{currentUser.displayName}</p>
            <div className="flex items-center justify-between gap-2">
              <p className="tp-eyebrow">Rol activo</p>
              <TruthBadge kind={isFirebaseLive ? 'verified' : 'demo'} />
            </div>
            <p className="mt-1 text-base font-bold text-tp-ink">{ROLE_LABELS[currentRole]}</p>
            <p className="mt-0.5 text-xs text-tp-muted">{currentUser.badgeText}</p>
          </div>

          {authProfile && (
            <button
              type="button"
              className="text-sm font-medium text-tp-ocean"
              onClick={() => {
                setProfileOpen(false);
                setAuthModalOpen(true);
              }}
            >
              Cuenta y cierre de sesión
            </button>
          )}
          {!isFirebaseLive && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-tp-muted">Cambiar rol de demostración</p>
              <RoleSwitcher className="w-full" />
            </div>
          )}

          <a className="example-entry" href={isPresentation ? 'https://trazaplast.web.app/dashboard' : 'https://trazaplast-demo.web.app/dashboard'}
            target="_blank" rel="noopener noreferrer">
            {isPresentation ? 'Entrar a la aplicación real' : 'Ver la demo con datos de ejemplo'} <ArrowUpRight size={16} />
          </a>
          <ButtonLink to="/" variant="secondary" icon={<ArrowLeft size={16} />}>
            Portada pública
          </ButtonLink>
        </div>
      </Modal>
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}

function MobileNavItem({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Home }) {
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
              className="dock-active"
            />
          )}
          <Icon className="relative h-5 w-5" />
          <span className="relative truncate text-[11px] font-medium">{label}</span>
        </>
      )}
    </NavLink>
  );
}
