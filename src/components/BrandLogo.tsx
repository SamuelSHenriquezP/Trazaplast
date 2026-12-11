import { useEffect, useState } from 'react';

export type BrandLogoVariant = 'light' | 'dark' | 'compact';

interface BrandLogoProps {
  /**
   * - `light`: para fondos claros (texto en Verde petróleo).
   * - `dark`: para fondos oscuros, p. ej. sidebar (texto en Blanco natural).
   * - `compact`: marca reducida de una letra / isotipo.
   */
  variant?: BrandLogoVariant;
  /** Alto del logotipo en px. */
  height?: number;
  className?: string;
}

/**
 * Candidatos de archivo en orden de preferencia.
 * Convención: `logo.svg|png` = logotipo base; `logo-dark.*` = versión para fondos oscuros;
 * `logo-compact.*` = isotipo. Si ninguno existe se usa el fallback tipográfico en Roboto.
 */
function candidatesFor(variant: BrandLogoVariant): string[] {
  const base = ['/brand/logo.png', '/brand/logo.svg'];
  if (variant === 'dark') return ['/brand/logo-dark.png', '/brand/logo-dark.svg', ...base];
  if (variant === 'compact') return ['/brand/logo-compact.png', '/brand/logo-compact.svg', ...base];
  return base;
}

/** Caché de módulo: se prueba cada candidato una sola vez por sesión. */
const resolved = new Map<BrandLogoVariant, string | null>();

function probe(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

async function resolveLogo(variant: BrandLogoVariant): Promise<string | null> {
  for (const src of candidatesFor(variant)) {
    if (await probe(src)) return src;
  }
  return null;
}

/**
 * Logotipo de Trazaplastic. No define un logo nuevo: carga el existente desde
 * `public/brand/` y, si no está disponible, muestra un fallback tipográfico sobrio.
 */
export function BrandLogo({ variant = 'light', height = 28, className = '' }: BrandLogoProps) {
  const [src, setSrc] = useState<string | null | undefined>(() => resolved.get(variant));

  useEffect(() => {
    if (resolved.has(variant)) {
      setSrc(resolved.get(variant));
      return;
    }
    let active = true;
    void resolveLogo(variant).then((found) => {
      resolved.set(variant, found);
      if (active) setSrc(found);
    });
    return () => {
      active = false;
    };
  }, [variant]);

  if (src) {
    return (
      <img
        src={src}
        alt="Trazaplastic"
        style={{ height }}
        className={`block w-auto select-none ${className}`}
        draggable={false}
      />
    );
  }

  const onDark = variant === 'dark';
  const textColor = onDark ? 'text-tp-bg' : 'text-tp-petrol';

  if (variant === 'compact') {
    return (
      <span
        role="img"
        aria-label="Trazaplastic"
        style={{ height, width: height }}
        className={`inline-grid select-none place-items-center rounded-lg border border-tp-line bg-tp-white font-bold tracking-tight text-tp-petrol ${className}`}
      >
        <span style={{ fontSize: Math.round(height * 0.5) }}>Tp</span>
      </span>
    );
  }

  return (
    <span
      role="img"
      aria-label="Trazaplastic"
      style={{ fontSize: Math.round(height * 0.72), lineHeight: 1 }}
      className={`inline-block select-none font-bold tracking-[-0.035em] ${textColor} ${className}`}
    >
      Trazaplastic
    </span>
  );
}
