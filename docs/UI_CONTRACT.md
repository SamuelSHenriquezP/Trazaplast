# UI_CONTRACT — Trazaplast (Fases 1–5)

> La [revisión de la interfaz operativa](UI_OPERATIVA.md) actualiza la navegación, la paleta, la tipografía y el resumen de estas fases. Consulta los valores actuales en `src/index.css`.

> Contrato técnico de interfaz. Fuente de diseño: `docs/UI_UX_DESIGN.md`. Toda pantalla nueva en Fases 2–5 debe consumir estos tokens, primitivos y presets sin introducir colores, fuentes ni sombras ad hoc.

## 1. Tokens CSS (`src/index.css`)

**Tipografía única:** `Roboto` (`300`, `400`, `500`, `700`). Títulos en Bold con tracking negativo (`-0.025em` / `-0.03em`); toda cifra, peso (`kg`), precio (`COP`) y código (`TP-00021`) usa `.tp-num` (`tabular-nums`). Íconos únicamente de `lucide-react` con `strokeWidth={1.75}` (inyectado por `LucideProvider` en `App.tsx`); cero emojis.

| Grupo | Tokens `@theme` | Hex / Valor |
| :--- | :--- | :--- |
| **Principales** | `--color-tp-petrol` · `--color-tp-ocean` | `#14322F` · `#397D9B` |
| **Secundarios** | `--color-tp-mist` · `--color-tp-sage` · `--color-tp-ice` | `#8FB8C5` · `#B9CEC3` · `#D9E8EB` |
| **Acento** | `--color-tp-coral` | `#E58A56` |
| **Neutros** | `--color-tp-bg` · `--color-tp-white` · `--color-tp-sand` · `--color-tp-line` · `--color-tp-muted` · `--color-tp-ink` | `#F5F6F0` · `#FFFFFF` · `#E8E5DB` · `#DDE3E0` · `#64736F` · `#172B29` |
| **Funcionales** | `--color-tp-success` · `--color-tp-amber` · `--color-tp-danger` · `--color-tp-info` · `--color-tp-inactive` | `#36845B` · `#D99A38` · `#C65353` · `#397D9B` · `#899590` |
| **Cartografía** | `--color-map-sea` · `--color-map-sea-deep` · `--color-map-beach` · `--color-map-land` · `--color-map-park` · `--color-map-building-light` · `--color-map-building-dark` | `#103B4C` · `#0C2C3D` · `#82745B` · `#263F43` · `#365A4D` · `#C0D0CC` · `#778989` |
| **Layout & HUD** | `--size-sidebar` (`15rem`), `--size-topbar` (`3.5rem`), `--size-bottomnav` (`4rem`), `--shadow-hud` | `0 10px 30px -12px rgba(20, 50, 47, 0.16)` |

**Utilidades obligatorias:** `.tp-num`, `.tp-title`, `.tp-eyebrow`, `.tp-surface` (plano `1px solid #DDE3E0`), `.tp-surface-estimated` (Arena 55 % + `1px dashed`), `.tp-surface-verified` (Verde salvia + `1px solid`), `.tp-hud` (frosted glass claro sobre mapa), `.tp-glass-dark` (cristal oceánico translúcido sobre portada 3D), `.pb-safe`.

## 2. Componentes reutilizables obligatorios (`src/components/`)

| Componente | Props clave | Uso / Regla |
| :--- | :--- | :--- |
| `BrandLogo` | `variant?: 'light' \| 'dark' \| 'compact'`, `height?: number` | Carga `/brand/logo.svg` o `.png` con fallback tipográfico en Roboto. |
| `PageHeader` | `title`, `description?`, `eyebrow?`, `actions?`, `meta?` | Encabezado estándar de vistas operativas. |
| `KpiCard` | `label`, `value`, `format?`, `icon`, `truth?`, `hint?`, `breakdown?` | Tarjeta métrica con `AnimatedNumber` y superficie según `truth`. |
| `AnimatedNumber` | `value`, `format?`, `duration?`, `className?` | Interpolación numérica con `.tp-num`; salto inmediato con reduced-motion. |
| `TextReveal` | `lines`, `as?`, `delay?`, `stagger?`, `inView?` | Mask-reveal tipográfico por línea (`overflow-hidden` + `y`/`blur`); respeta reduced-motion. |
| `TruthBadge` | `kind: 'verified' \| 'confirmed' \| 'declared' \| 'estimated' \| 'simulated' \| 'ai' \| 'demo'`, `label?` | Honestidad visual: `verified`/`confirmed` = borde sólido + Verde salvia; resto = Arena + borde discontinuo. |
| `Button` / `ButtonLink` | `variant?: 'primary' \| 'accent' \| 'secondary' \| 'ghost' \| 'danger'`, `size?: 'sm' \| 'md' \| 'lg'`, `icon?` | Altura mínima `>= 48px` (`min-h-12`) en móvil; `active:scale-[0.98]`. |
| `Card` | `tone?: 'default' \| 'estimated' \| 'verified' \| 'petrol' \| 'ice'`, `padded?` | Jerarquía por planos y borde `1px`, sin sombras pesadas. |
| `SegmentedControl` | `options`, `value`, `onChange`, `layoutId`, `ariaLabel` | Filtros y pestañas con indicador deslizante `layoutId`. |
| `FloatingDrawer` | `open`, `onClose`, `title`, `eyebrow?`, `footer?`, `width?` (`380`) | Drawer flotante derecho en escritorio y bottom sheet arrastrable en móvil. |
| `Badge`, `Modal`, `EmptyState`, `Skeleton`, `RoleSwitcher`, `ToastProvider` | Ver tipos TS en `src/components/` | Estados funcionales, diálogos, skeletons y toasts. |

## 3. Presets de animación (`src/lib/motion.ts`) y escenario 3D

- **Física estándar (sin rebotes):** `EASE_EDITORIAL = [0.22, 1, 0.36, 1]`, `SPRING_TACTILE = { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }`, `SPRING_DRAWER = { type: 'spring', stiffness: 320, damping: 32 }`, `STAGGER_HUD = 0.05`.
- **Variantes / helpers:** `fadeUp`, `staggerContainer`, `hudItem`, `editorialFold`, `pageTransition`, `veilTransition`, `drawerMotion(isMobile)`, `cameraMs(ms)`.
- **`LAYOUT_IDS` reservados:** `navSidebar`, `navBottom`, `filterCategory`, `panelTabs`, `journeyStage`, `dateRange`.
- **Accesibilidad:** `MotionConfig reducedMotion="user"` en `App.tsx`; `cameraMs` devuelve `0` y el drift orbital se detiene bajo `prefers-reduced-motion: reduce`.
- **Cámara**. `useMapCamera` conserva la selección y los filtros. Solo se monta `SpatialMapStage` en el mapa operativo y en la versión Canvas de la portada. La versión WebGL de la portada utiliza su propia malla.
