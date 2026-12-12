import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { LogIn, LogOut, ShieldCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/Button';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/ToastProvider';
import { isFirebaseConfigured } from '@/services/firebase/environment';
import { useDemoRepository } from '@/services/repository/DemoRepository';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({ open, initialMode = 'login', onClose, onSuccess }: AuthModalProps) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const firebaseReady = isFirebaseConfigured();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [purpose, setPurpose] = useState('');
  const [displayName, setDisplayName] = useState('');
  const { authProfile } = useDemoRepository();
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPassword('');
    setNotice('');
    if (open) {
      setMode(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  const run = async (action: 'login' | 'register' | 'github' | 'reset') => {
    if (submitting || !firebaseReady) return;
    setSubmitting(true);
    setError(null);
    setNotice('');
    try {
      const api = await import('@/services/firebase/authService');
      if (action === 'reset') {
        if (!email.trim()) {
          setError('Escribe tu correo para recuperar el acceso.');
          return;
        }
        await api.resetPassword(email);
        setNotice(
          'Si hay una cuenta para este correo, recibirás instrucciones para restablecer tu contraseña.',
        );
        return;
      }
      if (action === 'register') {
        if (!purpose) {
          setError('Selecciona para quién es la cuenta.');
          return;
        }
        await api.registerWithFirebase({ email, password, displayName });
        localStorage.setItem('tp-purpose:' + email.trim().toLowerCase(), purpose);
        setNotice('Revisa tu correo y confirma la dirección antes de iniciar sesión.');
        setMode('login');
        return;
      }
      const verified =
        action === 'github'
          ? await api.loginWithGithub()
          : await api.loginWithFirebase({ email, password });
      if (!verified) {
        setNotice(
          'Te enviamos un enlace de verificación. Confirma tu correo y vuelve a iniciar sesión.',
        );
        return;
      }
      onClose();
      onSuccess?.();
      if (action === 'login') {
        const key = 'tp-purpose:' + email.trim().toLowerCase();
        const selected = localStorage.getItem(key);
        if (selected) localStorage.removeItem(key);
        if (selected && selected !== 'CIUDADANO') {
          navigate('/organizaciones', { state: { intent: selected } });
        }
      }
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/popup-closed-by-user') return;
      if (action === 'reset' && code === 'auth/user-not-found') {
        setNotice(
          'Si hay una cuenta para este correo, recibirás instrucciones para restablecer tu contraseña.',
        );
        return;
      }
      if (code === 'auth/too-many-requests') setError('Demasiados intentos. Espera unos minutos.');
      else if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found' ||
        code === 'auth/unauthorized-domain'
      )
        setError('Este método de acceso todavía no está habilitado para el sitio.');
      else if (code === 'auth/popup-blocked')
        setError('Permite la ventana emergente para iniciar sesión con GitHub.');
      else if (action === 'github')
        setError(
          'No se pudo validar el acceso. Comprueba que tu cuenta de GitHub tenga un correo verificado.',
        );
      else
        setError(
          'No se pudo completar la solicitud. Revisa los datos y la conexión o recupera tu contraseña.',
        );
    } finally {
      setPassword('');
      setSubmitting(false);
    }
  };

  if (authProfile)
    return (
      <Modal open={open} onClose={onClose} title="Tu cuenta">
        <p className="text-sm break-all">{authProfile.email}</p>
        <p className="mb-4 text-sm">{authProfile.badgeText}</p>
        <Button
          variant="secondary"
          onClick={async () => {
            await (await import('@/services/firebase/authService')).logoutFromFirebase();
            onClose();
            notify({ tone: 'info', title: 'Sesión cerrada' });
          }}
          icon={<LogOut className="h-4 w-4" />}
        >
          Cerrar sesión
        </Button>
      </Modal>
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Ingresar a Trazaplastic' : 'Crear cuenta'}
    >
      <div className="space-y-4">
        {!firebaseReady && (
          <div className="rounded-xl border border-tp-amber/50 bg-tp-sand/60 p-3 text-xs text-tp-ink">
            El acceso está temporalmente fuera de servicio. No se abrirá una sesión local.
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(mode);
          }}
          className="space-y-3 text-xs"
        >
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-name" className="mb-1 block font-medium text-tp-muted">
                  Nombre completo
                </label>
                <input
                  id="auth-name"
                  type="text"
                  maxLength={120}
                  autoComplete="name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ej. María Fernanda Castro"
                  className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
                />
              </div>
              <label className="block rounded-xl bg-tp-bg p-3 text-sm font-semibold">
                ¿Para quién es esta cuenta?
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  required
                  className="mt-2 block w-full rounded-lg border border-tp-line bg-white p-2 font-normal"
                >
                  <option value="">Elige cómo participarás</option>
                  <option value="CIUDADANO">Ciudadanía · reportar puntos críticos</option>
                  <option value="GENERADOR">Generador · ofrecer material de una fuente</option>
                  <option value="RECUPERADOR">Recuperador · clasificar y gestionar lotes</option>
                  <option value="GESTOR">Gestor · coordinar logística o jornadas</option>
                  <option value="COMPRADOR">Comprador · solicitar y recibir material</option>
                  <option value="ALIADO">Aliado · apoyar jornadas ambientales</option>
                </select>
              </label>
              <p className="text-tp-muted">
                Tu cuenta comienza como ciudadano. Los permisos operativos requieren autorización.
              </p>
            </>
          )}

          <div>
            <label className="mb-1 block font-medium text-tp-muted" htmlFor="auth-email">
              Correo electrónico
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@organizacion.co"
              className="min-h-11 w-full rounded-xl border border-tp-line bg-tp-white px-3 text-sm text-tp-ink"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-tp-muted" htmlFor="auth-password">
              Contraseña
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 12 : 1}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Mínimo 12 caracteres' : 'Contraseña'}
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
            icon={
              mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />
            }
          >
            {submitting
              ? 'Conectando con Firebase...'
              : mode === 'login'
                ? 'Iniciar sesión'
                : 'Crear cuenta en Firebase'}
          </Button>
          {mode === 'login' && (
            <button
              type="button"
              className="text-tp-ocean underline"
              disabled={submitting || !firebaseReady}
              onClick={() => void run('reset')}
            >
              Olvidé mi contraseña
            </button>
          )}
          {notice && (
            <p role="status" className="rounded-xl bg-tp-ice p-3">
              {notice}
            </p>
          )}
        </form>
        {import.meta.env.MODE !== 'demo' && import.meta.env.VITE_GITHUB_AUTH_ENABLED === 'true' && (
          <Button
            type="button"
            className="w-full"
            variant="secondary"
            disabled={submitting || !firebaseReady}
            onClick={() => void run('github')}
          >
            Continuar con GitHub
          </Button>
        )}

        <div className="flex items-center justify-between border-t border-tp-line pt-3 text-[11px] text-tp-muted">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-tp-success" />
            Firebase Auth + reglas por rol
          </span>
        </div>
      </div>
    </Modal>
  );
}
