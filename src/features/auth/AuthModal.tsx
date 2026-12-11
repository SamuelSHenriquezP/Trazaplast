import { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/Button';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/ToastProvider';
import {
  loginWithFirebase,
  logoutFromFirebase,
  registerWithFirebase,
} from '@/services/firebase/authService';
import { isFirebaseConfigured } from '@/services/firebase/firebaseConfig';
import type { UserRole } from '@/types/domain';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const { notify } = useToast();
  const firebaseReady = isFirebaseConfigured();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [role, setRole] = useState<UserRole>('RECUPERADOR');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const profile = await registerWithFirebase({
          email,
          password,
          displayName,
          role,
          organizationName,
        });
        notify({
          tone: 'success',
          title: `Bienvenido, ${profile.displayName}`,
          description: `Cuenta real creada en Firebase (${profile.role}).`,
        });
      } else {
        const profile = await loginWithFirebase({ email, password });
        notify({
          tone: 'success',
          title: `Sesión iniciada (${profile.displayName})`,
          description: `Conectado a Cloud Firestore · Rol ${profile.role}.`,
        });
      }
      onClose();
      onSuccess?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de autenticación.';
      setError(msg);
      notify({ tone: 'error', title: 'Error de acceso', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Ingresar a Trazaplastic' : 'Crear cuenta real'}
    >
      <div className="space-y-4">
        {!firebaseReady && (
          <div className="rounded-xl border border-tp-amber/50 bg-tp-sand/60 p-3 text-xs text-tp-ink">
            <p className="font-bold text-tp-petrol">Credenciales Firebase pendientes en .env</p>
            <p className="mt-1 text-tp-muted">
              Agrega tus claves <code>VITE_FIREBASE_*</code> en <code>.env</code> y reinicia Vite para activar autenticación y Cloud Firestore en vivo.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-tp-line bg-tp-bg p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-9 cursor-pointer rounded-lg font-medium ${
              mode === 'login' ? 'bg-tp-petrol text-tp-bg' : 'text-tp-muted hover:text-tp-ink'
            }`}
          >
            Ingresar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`min-h-9 cursor-pointer rounded-lg font-medium ${
              mode === 'register' ? 'bg-tp-petrol text-tp-bg' : 'text-tp-muted hover:text-tp-ink'
            }`}
          >
            Registrarse
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block font-medium text-tp-muted">Nombre completo</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ej. María Fernanda Castro"
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Rol operativo</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-2.5 text-sm text-tp-ink"
                  >
                    <option value="CIUDADANO">Ciudadano</option>
                    <option value="RECUPERADOR">Recuperador</option>
                    <option value="GESTOR">Gestor ambiental</option>
                    <option value="COMPRADOR">Comprador industrial</option>
                    <option value="ADMINISTRADOR">Administrador</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-tp-muted">Organización</label>
                  <input
                    type="text"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="Asociación o empresa"
                    className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block font-medium text-tp-muted">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@organizacion.co"
              className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-tp-muted">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-tp-danger/40 bg-tp-danger/10 px-3 py-2 text-xs text-tp-danger">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={submitting || !firebaseReady}
            icon={mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          >
            {submitting
              ? 'Conectando con Firebase...'
              : mode === 'login'
                ? 'Iniciar sesión real'
                : 'Crear cuenta en Firebase'}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-tp-line pt-3 text-[11px] text-tp-muted">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-tp-success" />
            Firebase Auth + reglas por rol
          </span>
          {firebaseReady && (
            <button
              type="button"
              onClick={async () => {
                await logoutFromFirebase();
                notify({ tone: 'info', title: 'Sesión cerrada' });
                onClose();
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-tp-danger hover:underline"
            >
              <LogOut className="h-3 w-3" />
              Cerrar sesión
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
