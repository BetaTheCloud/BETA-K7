import { useId, type MouseEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';

export type SwitchSize = 'sm' | 'md' | 'lg';
export type SwitchAccent = 'brand' | 'emerald' | 'amber' | 'rose';

export interface SwitchProps {
  /** Primary visible title next to the switch */
  label?: ReactNode;
  /** Optional secondary description rendered below the label */
  description?: ReactNode;
  /** Controlled on/off state */
  checked: boolean;
  /** Callback invoked with the next boolean state */
  onChange?: (checked: boolean) => void;
  /** Visual size of the switch track & glass thumb */
  size?: SwitchSize;
  /** Active color accent; defaults to active K7AÜ theme brand variable */
  accent?: SwitchAccent;
  /** Place text on the left (default, iOS Settings style) or right */
  labelPosition?: 'left' | 'right';
  disabled?: boolean;
  /** Accessible label when no visible label is provided */
  ariaLabel?: string;
  /** Stops click bubbling (useful inside clickable list rows) */
  stopPropagation?: boolean;
  /** Extra classes for the outer wrapper */
  className?: string;
  /** Extra classes for the label text */
  labelClassName?: string;
  /** Extra classes for the description text */
  descriptionClassName?: string;
  id?: string;
}

const SIZE_CONFIG: Record<
  SwitchSize,
  {
    track: string;
    thumb: string;
    travelPx: number;
    labelText: string;
    gap: string;
  }
> = {
  sm: {
    track: 'w-[42px] h-[24px] p-[3px]',
    thumb: 'w-[18px] h-[18px]',
    travelPx: 18,
    labelText: 'text-xs',
    gap: 'gap-2.5',
  },
  md: {
    track: 'w-[50px] h-[28px] p-[3px]',
    thumb: 'w-[22px] h-[22px]',
    travelPx: 22,
    labelText: 'text-sm',
    gap: 'gap-3',
  },
  lg: {
    track: 'w-[56px] h-[32px] p-[3px]',
    thumb: 'w-[26px] h-[26px]',
    travelPx: 24,
    labelText: 'text-sm',
    gap: 'gap-3.5',
  },
};

const ACCENT_TRACK_ON: Record<SwitchAccent, string> = {
  brand:
    'bg-[var(--brand-active-bg)] border-transparent shadow-[0_4px_14px_-3px_rgba(0,0,0,0.28),inset_0_1px_1.5px_rgba(255,255,255,0.42)]',
  emerald:
    'bg-emerald-600 dark:bg-emerald-500 border-transparent shadow-[0_4px_14px_-3px_rgba(5,150,105,0.45),inset_0_1px_1.5px_rgba(255,255,255,0.42)]',
  amber:
    'bg-amber-600 dark:bg-amber-500 border-transparent shadow-[0_4px_14px_-3px_rgba(217,119,6,0.45),inset_0_1px_1.5px_rgba(255,255,255,0.42)]',
  rose:
    'bg-rose-600 dark:bg-rose-500 border-transparent shadow-[0_4px_14px_-3px_rgba(225,29,72,0.45),inset_0_1px_1.5px_rgba(255,255,255,0.42)]',
};

export function Switch({
  label,
  description,
  checked,
  onChange,
  size = 'md',
  accent = 'brand',
  labelPosition = 'left',
  disabled = false,
  ariaLabel,
  stopPropagation = false,
  className,
  labelClassName,
  descriptionClassName,
  id,
}: SwitchProps) {
  const autoId = useId();
  const switchId = id || autoId;
  const labelId = `${switchId}-label`;
  const descId = `${switchId}-desc`;
  const sizeMeta = SIZE_CONFIG[size];

  const hasText = label !== undefined && label !== null && label !== false;

  const handleToggle = (e: MouseEvent) => {
    if (stopPropagation) {
      e.stopPropagation();
    }
    if (disabled) return;
    onChange?.(!checked);
  };

  const trackControl = (
    <button
      id={switchId}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={!hasText ? ariaLabel : undefined}
      aria-labelledby={hasText ? labelId : undefined}
      aria-describedby={description ? descId : undefined}
      disabled={disabled}
      onClick={handleToggle}
      className={cn(
        'group/lgsw relative inline-flex shrink-0 items-center rounded-full border transition-all duration-200 select-none overflow-hidden',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fcfbf9] dark:focus-visible:ring-offset-[#1d3540]',
        sizeMeta.track,
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer',
        checked
          ? ACCENT_TRACK_ON[accent]
          : cn(
              'bg-stone-200/90 backdrop-blur-md border-stone-300/90',
              'shadow-[inset_0_2px_4px_rgba(28,25,23,0.12),inset_0_-1px_1px_rgba(255,255,255,0.85)]',
              'hover:bg-stone-200 hover:border-stone-400/80',
              'dark:bg-white/[0.12] dark:border-white/20',
              'dark:shadow-[inset_0_2px_5px_rgba(0,0,0,0.42),inset_0_-1px_1px_rgba(255,255,255,0.14)]',
              'dark:hover:bg-white/[0.17] dark:hover:border-white/30'
            )
      )}
    >
      {/* Top liquid-glass specular sheen along track */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-[2px] top-[1px] h-[48%] rounded-full transition-opacity duration-200',
          checked
            ? 'bg-gradient-to-b from-white/38 via-white/10 to-transparent opacity-100'
            : 'bg-gradient-to-b from-white/55 via-white/12 to-transparent dark:from-white/16 dark:via-white/4 opacity-85'
        )}
      />

      {/* Subtle inner rim when active */}
      {checked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/30"
        />
      )}

      {/* Tactile Liquid Glass Thumb */}
      <motion.span
        aria-hidden="true"
        animate={{ x: checked ? sizeMeta.travelPx : 0 }}
        whileTap={disabled ? undefined : { scaleX: 1.14, scaleY: 0.94 }}
        transition={{ type: 'spring', stiffness: 520, damping: 32, mass: 0.75 }}
        className={cn(
          'relative z-10 block rounded-full',
          sizeMeta.thumb,
          'bg-gradient-to-b from-white via-[#fcfbf9] to-[#efede6]',
          'ring-1 ring-black/[0.08] dark:ring-black/25',
          'shadow-[0_2px_6px_rgba(0,0,0,0.22),0_1px_2px_rgba(0,0,0,0.12),inset_0_1.5px_1.5px_rgba(255,255,255,1),inset_0_-1px_1.5px_rgba(0,0,0,0.08)]'
        )}
      >
        {/* Specular bead dot reflection on thumb */}
        <span className="pointer-events-none absolute inset-x-[3px] top-[2px] h-[42%] rounded-full bg-gradient-to-b from-white/95 to-transparent" />
      </motion.span>
    </button>
  );

  if (!hasText) {
    return (
      <span className={cn('inline-flex items-center shrink-0', className)}>
        {trackControl}
      </span>
    );
  }

  const textNode = (
    <span
      onClick={handleToggle}
      className={cn(
        'min-w-0 flex flex-col select-none',
        disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
      )}
    >
      <span
        id={labelId}
        className={cn(
          'font-semibold leading-snug text-stone-900 dark:text-white',
          sizeMeta.labelText,
          labelClassName
        )}
      >
        {label}
      </span>
      {description && (
        <span
          id={descId}
          className={cn(
            'text-xs leading-snug text-stone-500 dark:text-white/60 mt-0.5',
            descriptionClassName
          )}
        >
          {description}
        </span>
      )}
    </span>
  );

  return (
    <div
      className={cn(
        'inline-flex items-center justify-between',
        sizeMeta.gap,
        className
      )}
    >
      {labelPosition === 'left' ? (
        <>
          {textNode}
          {trackControl}
        </>
      ) : (
        <>
          {trackControl}
          {textNode}
        </>
      )}
    </div>
  );
}

export default Switch;
