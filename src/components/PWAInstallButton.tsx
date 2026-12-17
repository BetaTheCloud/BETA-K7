import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall } from './usePWAInstall';
import { Download } from './icons/AdaptiveIcon';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    const onHeaderBack = (e: Event) => {
      e.preventDefault();
      setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('k7_header_back', onHeaderBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('k7_header_back', onHeaderBack);
    };
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Uygulamayı Cihaza Yükle"
        aria-label="Uygulamayı Yükle"
        className="flex items-center justify-center gap-1.5 h-8.5 sm:h-10 px-2 sm:px-3 rounded-xl sm:rounded-2xl bg-amber-600 text-xs font-bold text-white shadow-sm hover:bg-amber-700 transition cursor-pointer shrink-0"
      >
        <Download strokeWidth={2} className="w-4 h-4 shrink-0" />
        <span className="hidden md:inline">Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="iPhone / iPad'e Yükle"
          aria-label="iOS'a Yükle"
          className="flex items-center justify-center gap-1.5 h-8.5 sm:h-10 px-2 sm:px-3 rounded-xl sm:rounded-2xl border border-[#e6e2d6] dark:border-white/10 text-xs font-semibold text-stone-700 dark:text-white/80 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
        >
          <Download strokeWidth={2} className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">Yükle</span>
        </button>

        {showIOSGuide &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setShowIOSGuide(false)}
              role="dialog"
              aria-modal="true"
              aria-label="iOS Kurulum Rehberi"
              className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-2xl bg-[#fcfbf9] p-6 shadow-2xl border border-[#e6e2d6] dark:border-white/10 dark:bg-[#264653]"
              >
                <h3 className="text-lg font-semibold text-stone-900 dark:text-white mb-2">iPhone / iPad'e Yükle</h3>
                <p className="mt-2 text-sm text-stone-600 dark:text-white/80 mb-6 space-y-2">
                  <span className="block">1. Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.</span>
                  <span className="block">2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> (Add to Home Screen) seçeneğine dokunun.</span>
                </p>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-4 w-full rounded-xl bg-stone-100 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-200 dark:bg-white/10 dark:text-white/90 cursor-pointer"
                >
                  Kapat
                </button>
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  return null;
};
