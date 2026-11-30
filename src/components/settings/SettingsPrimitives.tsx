/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ChevronRight } from '../icons/AdaptiveIcon';
import { cn } from '../../lib/utils';

export function SettingsToggle({
  checked,
  onChange,
  disabled,
  ariaLabel,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-fg)] disabled:opacity-40 disabled:cursor-not-allowed',
        checked
          ? 'bg-[var(--brand-active-bg)]'
          : 'bg-stone-300 dark:bg-white/20'
      )}
    >
      <span
        className={cn(
          'pointer-events-none block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  );
}

export function SettingsSection({
  title,
  footer,
  action,
  children,
}: {
  title?: string;
  footer?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-1.5">
      {(title || action) && (
        <div className="flex items-center justify-between gap-2 px-1">
          {title ? (
            <h4 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              {title}
            </h4>
          ) : (
            <span />
          )}
          {action}
        </div>
      )}
      <div className="rounded-2xl bg-white dark:bg-[#161f33] border border-stone-200/80 dark:border-white/[0.08] divide-y divide-stone-100 dark:divide-white/[0.06] overflow-hidden">
        {children}
      </div>
      {footer && (
        <p className="px-1 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
          {footer}
        </p>
      )}
    </section>
  );
}

export function SettingsRow({
  icon,
  title,
  subtitle,
  onClick,
  trailing,
  showChevron = false,
  muted = false,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  onClick?: () => void;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  muted?: boolean;
}) {
  const interactive = Boolean(onClick);
  const content = (
    <>
      {icon && (
        <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0 text-left">
        <div
          className={cn(
            'text-sm font-semibold truncate',
            muted
              ? 'text-stone-600 dark:text-stone-300'
              : 'text-stone-900 dark:text-white'
          )}
        >
          {title}
        </div>
        {subtitle && (
          <div className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
            {subtitle}
          </div>
        )}
      </div>
      {trailing && <div className="shrink-0 flex items-center">{trailing}</div>}
      {showChevron && (
        <ChevronRight className="w-4 h-4 text-stone-400 dark:text-stone-500 shrink-0" />
      )}
    </>
  );

  if (interactive && !trailing) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full min-h-[56px] px-4 py-3 flex items-center gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.04] active:bg-stone-100/80 dark:active:bg-white/[0.07] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-fg)]"
      >
        {content}
      </button>
    );
  }

  if (interactive && trailing) {
    return (
      <div
        onClick={onClick}
        className="w-full min-h-[56px] px-4 py-3 flex items-center gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.04] active:bg-stone-100/80 dark:active:bg-white/[0.07] transition-colors cursor-pointer"
      >
        {content}
      </div>
    );
  }

  return (
    <div className="w-full min-h-[56px] px-4 py-3 flex items-center gap-3">
      {content}
    </div>
  );
}
