import type { ReactNode } from 'react';
import { useReducedMotion } from '@/lib/motion';
import { motion } from 'motion/react';
import { EASE_EDITORIAL } from '@/lib/motion';

interface TextRevealProps {
  /** Líneas que emergen en cascada desde una máscara `overflow-hidden`. */
  lines: ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  stagger?: number;
  as?: 'h1' | 'h2' | 'h3';
  /** Si es true, dispara al entrar en viewport en lugar de al montar. */
  inView?: boolean;
}

/**
 * Reveal tipográfico moderno por máscara de línea (estilo Apple / Linear / Motion).
 * Degrada limpiamente a aparición directa cuando `prefers-reduced-motion` está activo.
 */
export function TextReveal({
  lines,
  className = '',
  lineClassName = '',
  delay = 0.08,
  stagger = 0.11,
  as = 'h1',
  inView = false,
}: TextRevealProps) {
  const reduced = useReducedMotion();
  const Tag = as;

  return (
    <Tag className={className}>
      {lines.map((line, index) => (
        <span key={index} className="block overflow-hidden pb-[0.06em]">
          <motion.span
            className={`block will-change-transform ${lineClassName}`}
            initial={reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: '105%' }}
            {...(inView
              ? {
                  whileInView: { opacity: 1, y: '0%' },
                  viewport: { once: true, amount: 0.4 },
                }
              : {
                  animate: { opacity: 1, y: '0%' },
                })}
            transition={{
              duration: reduced ? 0 : 0.72,
              delay: reduced ? 0 : delay + index * stagger,
              ease: EASE_EDITORIAL,
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
