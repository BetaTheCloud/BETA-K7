/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import AdaptiveIcon from './icons/AdaptiveIcon';
import {
  BOTTOM_NAV_CHANGED_EVENT,
  BOTTOM_NAV_STORAGE_KEY,
  BottomNavItemConfig,
  getBottomNavConfigs,
} from '../lib/bottomNavStorage';
import { cn } from '../lib/utils';

const GRID_COLS_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export default function BottomNav() {
  const prefersReducedMotion = useReducedMotion();
  const [navConfigs, setNavConfigs] = useState<BottomNavItemConfig[]>(() =>
    getBottomNavConfigs()
  );

  useEffect(() => {
    const syncConfigs = () => {
      setNavConfigs(getBottomNavConfigs());
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === BOTTOM_NAV_STORAGE_KEY) {
        syncConfigs();
      }
    };

    window.addEventListener(BOTTOM_NAV_CHANGED_EVENT, syncConfigs);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(BOTTOM_NAV_CHANGED_EVENT, syncConfigs);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const visibleItems = navConfigs.filter((item) => item.visible);
  const gridColsClass = GRID_COLS_CLASS[visibleItems.length] || 'grid-cols-5';

  const springTransition = prefersReducedMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 450, damping: 32, mass: 0.72 };

  return (
    <nav
      aria-label="Mobil Gezinme Menüsü"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pointer-events-none"
    >
      <div className="pointer-events-auto max-w-md mx-auto rounded-[22px] bg-[var(--app-header-bg)] backdrop-blur-2xl border border-[var(--app-border)] shadow-[0_12px_36px_-8px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[0_14px_40px_-6px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors overflow-hidden">
        <div className={cn('grid h-[62px] px-1.5', gridColsClass)}>
          {visibleItems.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              end={item.to === '/'}
              className="relative flex flex-col items-center justify-center h-full px-1 select-none group active:scale-95 transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-fg)] rounded-[18px]"
            >
              {({ isActive }) => (
                <>
                  {/* Subtle top horizon accent & ambient wash */}
                  {isActive && (
                    <motion.span
                      layoutId="k7-nav-horizon"
                      transition={springTransition}
                      className="pointer-events-none absolute inset-x-1 top-0 bottom-0 flex flex-col items-center overflow-hidden rounded-[16px]"
                    >
                      <span className="w-7 h-[3px] rounded-b-full bg-[var(--brand-active-bg)] dark:bg-[var(--brand-fg)]" />
                      <span className="w-full flex-1 bg-[radial-gradient(ellipse_80%_75%_at_50%_0%,var(--brand-soft-bg)_0%,transparent_100%)]" />
                    </motion.span>
                  )}

                  {/* Vibrant corporate brand icon stage */}
                  <div className="relative z-10 flex items-center justify-center w-10 h-7 mt-0.5">
                    {isActive && (
                      <motion.span
                        layoutId="k7-nav-icon-jewel"
                        transition={springTransition}
                        className="absolute inset-0 rounded-[10px] bg-[var(--brand-active-bg)] shadow-[0_4px_14px_-2px_var(--brand-ring)] ring-1 ring-white/20 dark:ring-white/15"
                      />
                    )}
                    <AdaptiveIcon
                      name={item.iconName}
                      className={cn(
                        'relative z-10 w-[18px] h-[18px] transition-all duration-150',
                        isActive
                          ? 'text-[var(--brand-active-text)] stroke-[2.2] scale-105'
                          : 'text-stone-500 dark:text-white/55 stroke-[1.7] group-hover:text-stone-900 dark:group-hover:text-white'
                      )}
                    />
                  </div>

                  {/* Crisp single-line label */}
                  <span
                    className={cn(
                      'relative z-10 text-[10.5px] leading-none tracking-tight whitespace-nowrap mt-1 transition-colors duration-150 max-w-full truncate',
                      isActive
                        ? 'font-bold text-stone-900 dark:text-white'
                        : 'font-medium text-stone-500 dark:text-white/55 group-hover:text-stone-800 dark:group-hover:text-white'
                    )}
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
}
