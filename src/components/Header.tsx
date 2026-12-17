/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, lazy, Suspense } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { SunMoon, Settings, ArrowLeft, HelpCircle } from './icons/AdaptiveIcon';
import { useTheme } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';
import SyncStatusBadge from './SyncStatusBadge';
import K7Logo from './K7Logo';

import type { SettingsInitialTab } from './AppSettingsModal';

const AppSettingsModal = lazy(() => import('./AppSettingsModal'));

const VALID_SETTINGS_TABS = new Set<SettingsInitialTab>([
  'root',
  'theme',
  'appearance',
  'quick_services',
  'widgets',
  'home_layout',
  'bottom_nav',
  'campus_services',
  'font',
  'icons',
  'notifications',
  'storage',
  'server',
  'guide',
  'about',
]);

export default function Header() {
  const { theme, toggleTheme } = useTheme();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsInitialTab>('root');
  const location = useLocation();
  const navigate = useNavigate();

  const isNotHome = location.pathname !== '/';

  const handleGoBack = () => {
    if (isSettingsOpen) {
      setIsSettingsOpen(false);
      return;
    }

    // 1. Allow active page or open modal to handle step-back navigation (e.g. Bologna depth, CampusHub subtabs, open modals)
    const backEvent = new CustomEvent('k7_header_back', { cancelable: true });
    const wasHandled = !window.dispatchEvent(backEvent);
    if (wasHandled) {
      return;
    }

    // 2. Default: Clean return to home screen avoiding disparate history loops
    navigate('/');
  };

  useEffect(() => {
    const handleOpenSettingsEvent = (e: any) => {
      const requested = e?.detail?.tab as SettingsInitialTab | undefined;
      const tab: SettingsInitialTab =
        requested && VALID_SETTINGS_TABS.has(requested) ? requested : 'root';
      setSettingsInitialTab(tab);
      setIsSettingsOpen(true);
    };
    window.addEventListener('k7_open_settings', handleOpenSettingsEvent);
    return () => {
      window.removeEventListener('k7_open_settings', handleOpenSettingsEvent);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-[#fcfbf9]/90 dark:bg-[#264653]/90 backdrop-blur-xl border-b border-[#e6e2d6]/80 dark:border-white/10 transition-colors pt-safe">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-2">
        
        {/* Logo & Back Button Section */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          {isNotHome && (
            <button
              onClick={handleGoBack}
              title="Önceki Menüye / Sayfaya Geri Dön"
              className="flex items-center gap-1.5 px-2 sm:px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-bold transition-all border border-stone-200 dark:border-white/10 shadow-sm active:scale-95 cursor-pointer shrink-0"
              aria-label="Geri Dön"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--brand-fg)]" />
              <span className="hidden sm:inline">Geri</span>
            </button>
          )}

          <Link to="/" className="flex items-center gap-2 sm:gap-3 group min-w-0">
            <K7Logo className="w-9 h-9 sm:w-11 sm:h-11 group-hover:scale-105 transition-transform shrink-0" />
            <div className="flex flex-col justify-center min-w-0">
              <span className="text-lg sm:text-2xl font-display font-extrabold tracking-tight text-stone-900 dark:text-white leading-none truncate">
                K7AÜ
              </span>
              <span className="text-[8.5px] sm:text-[10px] font-semibold tracking-[0.14em] sm:tracking-[0.2em] text-stone-400 dark:text-white/40 mt-0.5 sm:mt-1 truncate">
                KAMPÜS DİJİTAL
              </span>
            </div>
          </Link>
        </div>
        
        {/* Actions Section */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <SyncStatusBadge />

          {/* Hakkımda & Geliştirici Beyanı Modal Trigger */}
          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent('k7_open_about_modal'));
            }}
            title="Hakkımda & Geliştirici Beyanı"
            className="relative w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 hover:text-[var(--brand-fg)] hover:bg-stone-200 dark:hover:bg-white/10 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer shrink-0 flex items-center justify-center p-0.5"
            aria-label="Hakkımda"
          >
            <img
              src="/beta_dev_logo.webp"
              alt="BETA"
              loading="eager"
              decoding="sync"
              className="w-6.5 h-6.5 sm:w-8 sm:h-8 object-contain"
              onError={(e) => {
                const target = e.currentTarget;
                if (!target.src.includes('beta_dev_logo.png')) {
                  target.src = '/beta_dev_logo.png';
                }
              }}
            />
          </button>

          {/* App Settings */}
          <button
            onClick={() => {
              setSettingsInitialTab('root');
              setIsSettingsOpen(true);
            }}
            title="Uygulama Ayarları"
            className="relative w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 hover:text-[var(--brand-fg)] hover:bg-stone-200 dark:hover:bg-white/10 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer shrink-0 flex items-center justify-center"
            aria-label="Ayarlar"
          >
            <Settings className="w-4.5 h-4.5 sm:w-5.5 sm:h-5.5" strokeWidth={1.6} />
          </button>
          
          <PWAInstallButton />
          
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={toggleTheme}
            title={`Görünüm Modu: ${theme === 'dark' ? 'Koyu Mod (Tıkla: Açık Moda Geç)' : 'Açık Mod (Tıkla: Koyu Moda Geç)'}`}
            className="relative flex items-center justify-center gap-1.5 w-8.5 h-8.5 sm:w-auto sm:h-auto sm:px-2.5 sm:py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 border border-stone-200/80 dark:border-white/10 transition-colors duration-300 cursor-pointer shrink-0 shadow-xs group overflow-hidden"
            aria-label="Koyu veya Açık Görünüm Modunu Değiştir"
          >
            <motion.div
              key={theme}
              initial={{ rotate: -120, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 280, damping: 18 }}
              className="shrink-0"
            >
              <SunMoon className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-amber-600 dark:text-amber-400" strokeWidth={1.8} />
            </motion.div>
            <span className="hidden sm:inline text-[11px] font-bold text-stone-700 dark:text-stone-200">
              {theme === 'dark' ? 'Koyu' : 'Açık'}
            </span>
          </motion.button>
        </div>

      </div>

      {/* App Settings Modal (Widget Management & Protected Server/API) */}
      {isSettingsOpen && (
        <Suspense fallback={null}>
          <AppSettingsModal 
            isOpen={isSettingsOpen} 
            onClose={() => setIsSettingsOpen(false)}
            initialTab={settingsInitialTab}
          />
        </Suspense>
      )}
    </header>
  );
}
