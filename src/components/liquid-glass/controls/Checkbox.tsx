import { useId, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '../../../lib/utils';

export type CheckboxShape = 'square' | 'circle';
export type CheckboxSize = 'sm' | 'md' | 'lg';
export type CheckboxAccent = 'brand' | 'emerald' | 'amber' | 'rose';

export interface CheckboxProps {
  /** Visible text or rich content next to the checkbox control */
  label?: ReactNode;
  /** Optional secondary helper text rendered below the label */
  description?: ReactNode;
  /** Controlled checked state */
  checked: boolean;
  /** Callback invoked with the next boolean state */
  onChange?: (checked: boolean) => void;
  /** Control geometry: rounded-square (default) or circle */
  shape?: CheckboxShape;
  /** Visual size of the glass control */
  size?: CheckboxSize;
  /** Place label on the right (default) or left (useful for full-width setting rows) */
  labelPosition?: 'right' | 'left';
  /** Active color accent; defaults to active K7AÜ theme brand variable */
  accent?: CheckboxAccent;
  /** Renders a horizontal dash instead of a checkmark (useful for partial multi-select) */
  indeterminate?: boolean;
  disabled?: boolean;
  /** Accessible label when no visible text label is provided */
  ariaLabel?: string;
  /** Stops click event bubbling (useful when placed inside a clickable card) */
  stopPropagation?: boolean;
  /** Extra classes for the outer container */
  className?: string;
  /** Extra classes for the label text */
  labelClassName?: string;
  /** Extra classes for the description text */
  descriptionClassName?: string;
  id?: string;
}

const SIZE_STYLES: Record<
  CheckboxSize,
  { box: string; squareRadius: string; icon: string; gap: string; text: string }
> = {
  sm: {
    box: 'w-[18px] h-[18px]',
    squareRadius: 'rounded-[6px]',
    icon: 'w-3 h-3',
    gap: 'gap-2',
    text: 'text-xs',
  },
  md: {
    box: 'w-[22px] h-[22px]',
    squareRadius: 'rounded-[7px]',
    icon: 'w-3.5 h-3.5',
    gap: 'gap-2.5',
    text: 'text-xs sm:text-sm',
  },
  lg: {
    box: 'w-[26px] h-[26px]',
    squareRadius: 'rounded-[8px]',
    icon: 'w-4 h-4',
    gap: 'gap-3',
    text: 'text-sm',
  },
};

const ACCENT_CHECKED_STYLES: Record<CheckboxAccent, string> = {
  brand:
    'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-[0_4px_12px_-3px_rgba(0,0,0,0.28),inset_0_1px_1px_rgba(255,255,255,0.45)]',
  emerald:
    'bg-emerald-600 dark:bg-emerald-500 text-white border-transparent shadow-[0_4px_12px_-3px_rgba(5,150,105,0.45),inset_0_1px_1px_rgba(255,255,255,0.45)]',
  amber:
    'bg-amber-600 dark:bg-amber-500 text-white border-transparent shadow-[0_4px_12px_-3px_rgba(217,119,6,0.45),inset_0_1px_1px_rgba(255,255,255,0.45)]',
  rose:
    'bg-rose-600 dark:bg-rose-500 text-white border-transparent shadow-[0_4px_12px_-3px_rgba(225,29,72,0.45),inset_0_1px_1px_rgba(255,255,255,0.45)]',
};

export function Checkbox({
  label,
  description,
  checked,
  onChange,
  shape = 'square',
  size = 'md',
  labelPosition = 'right',
  accent = 'brand',
  indeterminate = false,
  disabled = false,
  ariaLabel,
  stopPropagation = false,
  className,
  labelClassName,
  descriptionClassName,
  id,
}: CheckboxProps) {
  const autoId = useId();
  const inputId = id || autoId;
  const isActive = checked || indeterminate;
  const sizeMeta = SIZE_STYLES[size];
  const radiusClass = shape === 'circle' ? 'rounded-full' : sizeMeta.squareRadius;

  const handleContainerClick = (e: MouseEvent<HTMLLabelElement>) => {
    if (stopPropagation) {
      e.stopPropagation();
    }
  };

  const controlNode = (
    <span className="relative inline-flex items-center justify-center shrink-0">
      <input
        id={inputId}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-checked={indeterminate ? 'mixed' : checked}
        onChange={(e) => {
          if (disabled) return;
          onChange?.(e.target.checked);
        }}
        className="peer sr-only"
      />

      {/* Liquid Glass Lens Control */}
      <motion.span
        aria-hidden="true"
        whileTap={disabled ? undefined : { scale: 0.88 }}
        transition={{ type: 'spring', stiffness: 520, damping: 28 }}
        className={cn(
          'relative inline-flex items-center justify-center overflow-hidden border transition-all duration-200 select-none',
          sizeMeta.box,
          radiusClass,
          'peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--brand-fg)] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#fcfbf9] dark:peer-focus-visible:ring-offset-[#1d3540]',
          isActive
            ? ACCENT_CHECKED_STYLES[accent]
            : cn(
                'bg-white/75 backdrop-blur-md border-stone-300/95',
                'shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.95),inset_0_-1px_1.5px_rgba(28,25,23,0.06),0_1px_3px_rgba(28,25,23,0.08)]',
                'group-hover/lgcb:bg-white/95 group-hover/lgcb:border-stone-400',
                'dark:bg-white/[0.09] dark:border-white/25',
                'dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),inset_0_-1px_2px_rgba(0,0,0,0.35),0_2px_6px_rgba(0,0,0,0.24)]',
                'dark:group-hover/lgcb:bg-white/[0.15] dark:group-hover/lgcb:border-white/40'
              )
        )}
      >
        {/* Top specular glass meniscus reflection */}
        <span
          className={cn(
            'pointer-events-none absolute inset-x-[1px] top-[1px] h-[52%] transition-opacity duration-200',
            shape === 'circle' ? 'rounded-t-full' : 'rounded-t-[5px]',
            isActive
              ? 'bg-gradient-to-b from-white/45 via-white/12 to-transparent opacity-100'
              : 'bg-gradient-to-b from-white/75 via-white/20 to-transparent dark:from-white/25 dark:via-white/5 opacity-90'
          )}
        />

        {/* Subtle inner rim glow when checked */}
        {isActive && (
          <span
            className={cn(
              'pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/35',
              radiusClass
            )}
          />
        )}

        {/* Spring-animated Checkmark or Indeterminate Dash */}
        <AnimatePresence initial={false} mode="wait">
          {indeterminate ? (
            <motion.svg
              key="indeterminate"
              viewBox="0 0 16 16"
              fill="none"
              className={cn('relative z-10', sizeMeta.icon)}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 480, damping: 28 }}
            >
              <motion.path
                d="M3.75 8H12.25"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              />
            </motion.svg>
          ) : checked ? (
            <motion.svg
              key="checked"
              viewBox="0 0 16 16"
              fill="none"
              className={cn('relative z-10', sizeMeta.icon)}
              initial={{ scale: 0.72, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.72, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 28 }}
            >
              <motion.path
                d="M3.5 8.4L6.6 11.4L12.6 4.8"
                stroke="currentColor"
                strokeWidth="2.35"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              />
            </motion.svg>
          ) : null}
        </AnimatePresence>
      </motion.span>
    </span>
  );

  const hasText = label !== undefined && label !== null && label !== false;

  const textNode = hasText ? (
    <span className="min-w-0 flex flex-col">
      <span
        className={cn(
          'font-semibold leading-snug text-stone-800 dark:text-white/90 transition-colors',
          sizeMeta.text,
          labelClassName
        )}
      >
        {label}
      </span>
      {description && (
        <span
          className={cn(
            'text-[11px] leading-snug text-stone-500 dark:text-stone-400 mt-0.5',
            descriptionClassName
          )}
        >
          {description}
        </span>
      )}
    </span>
  ) : null;

  return (
    <label
      htmlFor={inputId}
      onClick={handleContainerClick}
      className={cn(
        'group/lgcb inline-flex select-none transition-opacity',
        description ? 'items-start' : 'items-center',
        hasText ? sizeMeta.gap : '',
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      {labelPosition === 'left' ? (
        <>
          {textNode}
          {controlNode}
        </>
      ) : (
        <>
          {controlNode}
          {textNode}
        </>
      )}
    </label>
  );
}

export default Checkbox;
