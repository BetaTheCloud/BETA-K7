/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Tema Uyumlu Liquid Glass Popover Sistemi
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import { cn } from '../../lib/utils';

export type GlassPopoverAlign = 'start' | 'center' | 'end';
export type GlassPopoverSide = 'bottom' | 'top';

interface GlassPopoverContextValue {
  open: boolean;
  setOpen: (next: boolean) => void;
  toggle: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  titleId: string;
  descriptionId: string;
  contentId: string;
}

const GlassPopoverContext = createContext<GlassPopoverContextValue | null>(null);

function useGlassPopoverContext(componentName: string): GlassPopoverContextValue {
  const ctx = useContext(GlassPopoverContext);
  if (!ctx) {
    throw new Error(`${componentName} must be used within a <GlassPopover>.`);
  }
  return ctx;
}

export interface GlassPopoverProps {
  /** Controlled open state */
  open?: boolean;
  /** Initial open state when uncontrolled */
  defaultOpen?: boolean;
  /** Fired whenever open state changes */
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

export function GlassPopover({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
}: GlassPopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const baseId = useId();

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange]
  );

  const toggle = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  return (
    <GlassPopoverContext.Provider
      value={{
        open,
        setOpen,
        toggle,
        triggerRef,
        contentRef,
        titleId: `${baseId}-title`,
        descriptionId: `${baseId}-desc`,
        contentId: `${baseId}-content`,
      }}
    >
      {children}
    </GlassPopoverContext.Provider>
  );
}

export interface GlassPopoverTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Custom visual override when wrapping custom button styles; keeps native glass look by default */
  unstyled?: boolean;
  /** Optional active-state classes applied while popover is open */
  activeClassName?: string;
}

export function GlassPopoverTrigger({
  children,
  className,
  activeClassName,
  unstyled = false,
  onClick,
  disabled,
  type = 'button',
  ...rest
}: GlassPopoverTriggerProps) {
  const { open, toggle, triggerRef, contentId } = useGlassPopoverContext('GlassPopoverTrigger');

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented && !disabled) {
      toggle();
    }
  };

  return (
    <button
      ref={triggerRef}
      type={type}
      disabled={disabled}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? contentId : undefined}
      data-state={open ? 'open' : 'closed'}
      onClick={handleClick}
      className={cn(
        !unstyled && [
          'group/lgpop-trigger relative inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold select-none overflow-hidden transition-all duration-200 cursor-pointer',
          'bg-[color-mix(in_srgb,var(--app-card)_84%,white_16%)] dark:bg-[color-mix(in_srgb,var(--app-card)_78%,#0b1318_22%)] backdrop-blur-xl',
          'text-stone-800 dark:text-white',
          'border border-stone-300/80 dark:border-white/20',
          'shadow-[0_6px_18px_-8px_rgba(15,23,42,0.22),inset_0_1px_0.5px_rgba(255,255,255,0.9)] dark:shadow-[0_8px_22px_-8px_rgba(0,0,0,0.55),inset_0_1px_0.5px_rgba(255,255,255,0.22)]',
          'hover:border-[var(--brand-soft-border)] hover:bg-[var(--brand-soft-bg)] dark:hover:border-white/30',
          'active:scale-[0.97]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-bg)]',
          open &&
            'border-[var(--brand-soft-border)] bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] shadow-[0_10px_24px_-10px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.85)]',
        ],
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        className,
        open && activeClassName
      )}
      {...rest}
    >
      {/* Subtle top specular glass gleam */}
      {!unstyled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-0 h-[46%] rounded-full bg-gradient-to-b from-white/60 via-white/15 to-transparent dark:from-white/18 dark:via-white/5"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2 min-w-0 w-full justify-center">
        {children}
      </span>
    </button>
  );
}

interface FloatingPosition {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
  placement: GlassPopoverSide;
  originX: number;
}

export interface GlassPopoverContentProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  /** Horizontal alignment relative to trigger */
  align?: GlassPopoverAlign;
  /** Preferred side relative to trigger; flips automatically if space is insufficient */
  side?: GlassPopoverSide;
  /** Gap in pixels between trigger and floating glass panel */
  sideOffset?: number;
  /** Target width in pixels (clamped to viewport) or custom Tailwind width via className */
  widthPx?: number;
  /** Accessible role for the floating panel */
  role?: 'dialog' | 'menu';
  /** Accessible label fallback when no GlassPopoverTitle is rendered */
  ariaLabel?: string;
  children: ReactNode;
}

export function GlassPopoverContent({
  children,
  className,
  style,
  align = 'center',
  side = 'bottom',
  sideOffset = 10,
  widthPx = 300,
  role = 'dialog',
  ariaLabel,
  ...rest
}: GlassPopoverContentProps) {
  const { open, setOpen, triggerRef, contentRef, titleId, descriptionId, contentId } =
    useGlassPopoverContext('GlassPopoverContent');
  const [pos, setPos] = useState<FloatingPosition | null>(null);

  const computePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl || typeof window === 'undefined') return;

    const rect = triggerEl.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Prefer rendered content width when available; fall back to clamped widthPx
    const measuredWidth = contentRef.current?.offsetWidth;
    const panelWidth = Math.min(
      measuredWidth && measuredWidth > 0 ? measuredWidth : widthPx,
      Math.max(220, vw - margin * 2)
    );

    let idealLeft = rect.left;
    if (align === 'center') {
      idealLeft = rect.left + rect.width / 2 - panelWidth / 2;
    } else if (align === 'end') {
      idealLeft = rect.right - panelWidth;
    }

    const left = Math.max(margin, Math.min(idealLeft, vw - panelWidth - margin));

    // Anchor transformOrigin horizontally at the trigger's center relative to the panel
    const triggerCenterX = rect.left + rect.width / 2;
    const originX = Math.max(24, Math.min(panelWidth - 24, triggerCenterX - left));

    const spaceBelow = vh - rect.bottom - margin - sideOffset;
    const spaceAbove = rect.top - margin - sideOffset;

    let placement: GlassPopoverSide = side;
    if (side === 'bottom' && spaceBelow < 260 && spaceAbove > spaceBelow) {
      placement = 'top';
    } else if (side === 'top' && spaceAbove < 260 && spaceBelow > spaceAbove) {
      placement = 'bottom';
    }

    if (placement === 'top') {
      setPos({
        left,
        bottom: Math.max(margin, vh - rect.top + sideOffset),
        maxHeight: Math.max(180, Math.min(vh - margin * 2, spaceAbove)),
        placement: 'top',
        originX,
      });
    } else {
      setPos({
        left,
        top: Math.max(margin, rect.bottom + sideOffset),
        maxHeight: Math.max(180, Math.min(vh - margin * 2, spaceBelow)),
        placement: 'bottom',
        originX,
      });
    }
  }, [align, side, sideOffset, widthPx, triggerRef, contentRef]);

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
    // Re-measure one frame later in case content width settles after portal mount
    const raf = window.requestAnimationFrame(computePosition);
    window.addEventListener('resize', computePosition);
    window.addEventListener('scroll', computePosition, { passive: true, capture: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', computePosition);
      window.removeEventListener('scroll', computePosition, { capture: true });
    };
  }, [open, computePosition]);

  // Dismiss on Escape or outside pointerdown
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (contentRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [open, setOpen, triggerRef, contentRef]);

  if (typeof document === 'undefined') return null;

  const isTop = pos?.placement === 'top';
  const yOffset = isTop ? 10 : -10;
  const originStyle = pos
    ? `${pos.originX}px ${isTop ? '100%' : '0%'}`
    : align === 'end'
    ? '100% 0%'
    : align === 'start'
    ? '0% 0%'
    : '50% 0%';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={contentRef}
          id={contentId}
          role={role}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabel ? undefined : titleId}
          aria-describedby={descriptionId}
          data-state="open"
          data-side={pos?.placement ?? side}
          initial={{ opacity: 0, scale: 0.88, y: yOffset }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.91, y: yOffset * 0.75 }}
          transition={{
            type: 'spring',
            stiffness: 430,
            damping: 27,
            mass: 0.72,
          }}
          style={{
            position: 'fixed',
            left: pos ? `${pos.left}px` : '-9999px',
            top: pos?.top !== undefined ? `${pos.top}px` : undefined,
            bottom: pos?.bottom !== undefined ? `${pos.bottom}px` : undefined,
            maxHeight: pos ? `${pos.maxHeight}px` : '75vh',
            width: `min(${widthPx}px, calc(100vw - 24px))`,
            transformOrigin: originStyle,
            ...style,
          }}
          className={cn(
            'z-[130] flex flex-col overflow-hidden rounded-[24px] p-3.5 font-sans',
            // Translucent Liquid Glass body synced with K7AÜ theme CSS variables (light & dark)
            'bg-[color-mix(in_srgb,var(--app-card)_84%,white_16%)] dark:bg-[color-mix(in_srgb,var(--app-card)_82%,#0a1116_18%)]',
            'backdrop-blur-2xl backdrop-saturate-[185%]',
            // Glass rim border harmonizing with active theme palette
            'border border-[color-mix(in_srgb,var(--brand-fg)_18%,rgba(120,113,108,0.24))] dark:border-white/[0.18]',
            // Multi-layer Liquid Glass elevation & crisp inner specular rim
            'shadow-[0_24px_56px_-14px_rgba(15,23,42,0.26),0_8px_22px_-8px_rgba(15,23,42,0.14),inset_0_1px_0.5px_rgba(255,255,255,0.92),inset_0_-1px_0.5px_rgba(0,0,0,0.06)]',
            'dark:shadow-[0_28px_64px_-12px_rgba(0,0,0,0.72),0_10px_24px_-8px_rgba(0,0,0,0.45),inset_0_1px_0.5px_rgba(255,255,255,0.24),inset_0_-1px_0.5px_rgba(0,0,0,0.4)]',
            className
          )}
          {...rest}
        >
          {/* Top specular liquid reflection sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-14 rounded-t-[24px] bg-gradient-to-b from-white/65 via-white/15 to-transparent dark:from-white/[0.14] dark:via-white/[0.03] dark:to-transparent"
          />

          {/* Subtle theme-palette ambient crown tint */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 rounded-t-[24px] opacity-80"
            style={{
              background:
                'radial-gradient(70% 100% at 50% 0%, var(--brand-soft-bg) 0%, transparent 78%)',
            }}
          />

          {/* Scrollable content body */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export interface GlassPopoverTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
}

export function GlassPopoverTitle({ children, className, ...rest }: GlassPopoverTitleProps) {
  const { titleId } = useGlassPopoverContext('GlassPopoverTitle');
  return (
    <h3
      id={titleId}
      className={cn(
        'font-display text-sm font-bold tracking-tight text-stone-900 dark:text-white leading-snug',
        className
      )}
      {...rest}
    >
      {children}
    </h3>
  );
}

export interface GlassPopoverDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;
}

export function GlassPopoverDescription({
  children,
  className,
  ...rest
}: GlassPopoverDescriptionProps) {
  const { descriptionId } = useGlassPopoverContext('GlassPopoverDescription');
  return (
    <p
      id={descriptionId}
      className={cn(
        'text-xs text-stone-600 dark:text-white/65 leading-relaxed mt-0.5',
        className
      )}
      {...rest}
    >
      {children}
    </p>
  );
}

export interface GlassPopoverCloseProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Keeps the popover open after click (useful for multi-step inline confirmations) */
  preventClose?: boolean;
  /** Optional semantic color variant matching K7AÜ palettes */
  tone?: 'default' | 'brand' | 'info' | 'danger';
  /** Skip default glass item chrome for fully custom child styling */
  unstyled?: boolean;
}

const CLOSE_TONE_CLASSES: Record<NonNullable<GlassPopoverCloseProps['tone']>, string> = {
  default:
    'text-stone-800 dark:text-stone-100 hover:bg-[var(--brand-soft-bg)] hover:text-stone-950 dark:hover:text-white border-transparent hover:border-[var(--brand-soft-border)]',
  brand:
    'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border-[var(--brand-soft-border)] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.16)]',
  info:
    'text-sky-700 dark:text-sky-300 border-transparent hover:bg-sky-500/12 hover:border-sky-500/25',
  danger:
    'text-rose-700 dark:text-rose-300 border-transparent hover:bg-rose-500/12 hover:border-rose-500/25',
};

export function GlassPopoverClose({
  children,
  className,
  onClick,
  preventClose = false,
  tone = 'default',
  unstyled = false,
  type = 'button',
  ...rest
}: GlassPopoverCloseProps) {
  const { setOpen } = useGlassPopoverContext('GlassPopoverClose');

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    onClick?.(e);
    if (!e.defaultPrevented && !preventClose) {
      setOpen(false);
    }
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      className={cn(
        !unstyled && [
          'group/lgpop-item relative flex w-full items-center justify-center gap-2.5 rounded-2xl border px-3 py-2 text-left text-xs font-semibold transition-all duration-150 cursor-pointer select-none',
          'active:scale-[0.985]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-fg)]',
          CLOSE_TONE_CLASSES[tone],
        ],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function GlassPopoverSeparator({ className }: { className?: string }) {
  return (
    <div
      role="separator"
      className={cn(
        'my-1.5 h-px w-full bg-gradient-to-r from-transparent via-stone-300/75 to-transparent dark:via-white/15',
        className
      )}
    />
  );
}

export default GlassPopover;
