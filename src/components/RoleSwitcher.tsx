import { ChevronDown, ShieldCheck } from 'lucide-react';
import { useDemoRepository } from '@/services/repository/DemoRepository';
import type { UserRole } from '@/types/domain';

const ROLE_ORDER: UserRole[] = ['RECUPERADOR', 'COMPRADOR', 'GESTOR', 'CIUDADANO', 'ADMINISTRADOR'];

export const ROLE_LABELS: Record<UserRole, string> = {
  GENERADOR: 'Generador',
  ALIADO: 'Aliado',
  CIUDADANO: 'Ciudadano',
  RECUPERADOR: 'Recuperador',
  GESTOR: 'Gestor',
  COMPRADOR: 'Comprador',
  ADMINISTRADOR: 'Administrador',
};

export function RoleSwitcher({ className = '' }: { className?: string }) {
  const { currentRole, currentUser, setRole } = useDemoRepository();

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <ShieldCheck
        aria-hidden="true"
        className="pointer-events-none absolute left-3 h-4 w-4 text-tp-ocean"
      />
      <label className="sr-only" htmlFor="demo-role-select">
        Seleccionar rol de demostración
      </label>
      <select
        id="demo-role-select"
        value={currentRole}
        onChange={(e) => setRole(e.target.value as UserRole)}
        title={`${currentUser.displayName} · ${currentUser.organizationName}`}
        className="h-10 min-w-[9.5rem] cursor-pointer appearance-none rounded-xl border border-tp-line bg-tp-white pr-8 pl-9 text-sm font-medium text-tp-ink hover:border-tp-mist"
      >
        {ROLE_ORDER.map((role) => (
          <option key={role} value={role}>
            {ROLE_LABELS[role]}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 h-4 w-4 text-tp-muted"
      />
    </div>
  );
}
