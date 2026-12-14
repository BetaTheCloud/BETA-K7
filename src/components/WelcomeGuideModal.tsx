/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - K7AÜ Dijital Kampüs Tanıtım ve Karşılama Rehberi
 */

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowRight,
  Download,
  ImageDown,
  Eye,
  Share2,
} from './icons/AdaptiveIcon';
import toast from 'react-hot-toast';
import K7Logo from './K7Logo';
import { CAMPUS_DIORAMA_IMAGE_URL } from './weather/globe/campusGlobeTypes';
import {
  INFOGRAPHIC_ITEMS,
  INFOGRAPHIC_THEMES,
  type InfographicCategory,
  type InfographicThemeId,
  downloadWelcomeInfographic,
  generateWelcomeInfographicDataUrl,
} from '../lib/welcomeInfographicExport';

import { ABOUT_STORAGE_KEY } from './AboutModal';
import { useModalScrollLock } from '../lib/scrollLock';

export const WELCOME_STORAGE_KEY = 'k7_welcome_guide_seen_v1';

interface WelcomeGuideModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | InfographicCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'academic', label: 'Akademik' },
  { id: 'faculty', label: 'Akademisyen' },
  { id: 'campus', label: 'Kampüs Yaşamı' },
  { id: 'tools', label: 'Kişiselleştirme' },
];

export default function WelcomeGuideModal({ forceOpen = false, onClose }: WelcomeGuideModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | InfographicCategory>('all');
  const [infographicTheme, setInfographicTheme] = useState<InfographicThemeId>('forest');
  const [isExportingInfographic, setIsExportingInfographic] = useState(false);
  const [isPreparingPreview, setIsPreparingPreview] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  // Smooth, jitter-free body scroll lock
  useModalScrollLock(isOpen);

  useEffect(() => {
    if (forceOpen) {
      setIsOpen(true);
      return;
    }

    try {
      const aboutSeen = localStorage.getItem(ABOUT_STORAGE_KEY);
      const welcomeSeen = localStorage.getItem(WELCOME_STORAGE_KEY);
      if (aboutSeen && !welcomeSeen) {
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 300);
        return () => clearTimeout(timer);
      }
    } catch {
      // localStorage may fail in private mode
    }
  }, [forceOpen]);

  useEffect(() => {
    const handleReopen = () => {
      setActiveCategory('all');
      setIsOpen(true);
    };
    window.addEventListener('k7_open_welcome_guide', handleReopen);
    return () => {
      window.removeEventListener('k7_open_welcome_guide', handleReopen);
    };
  }, []);

  const handleDismiss = () => {
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
    setPreviewDataUrl(null);
    setIsOpen(false);
    if (onClose) onClose();
  };

  const handleDownloadInfographic = async (preferShare = false) => {
    if (isExportingInfographic) return;
    setIsExportingInfographic(true);
    const toastId = toast.loading(
      preferShare ? 'İnfografik paylaşım için hazırlanıyor...' : 'Kurumsal infografik hazırlanıyor...'
    );
    try {
      const res = await downloadWelcomeInfographic(preferShare, infographicTheme);
      if (!res.success) {
        toast.error(res.error || 'İnfografik kaydedilemedi.', { id: toastId });
        return;
      }
      if (res.method === 'cancelled') {
        toast.dismiss(toastId);
        return;
      }
      toast.success(res.message || 'Tanıtım infografiği cihazınıza indirildi.', { id: toastId });
    } catch {
      toast.error('İnfografik oluşturulurken bir sorun oluştu.', { id: toastId });
    } finally {
      setIsExportingInfographic(false);
    }
  };

  const renderPreviewForTheme = useCallback(async (themeId: InfographicThemeId) => {
    setIsPreparingPreview(true);
    try {
      const dataUrl = await generateWelcomeInfographicDataUrl(themeId);
      setPreviewDataUrl(dataUrl);
    } catch {
      toast.error('İnfografik önizlemesi hazırlanamadı.');
    } finally {
      setIsPreparingPreview(false);
    }
  }, []);

  const handleOpenPreview = async () => {
    if (isPreparingPreview) return;
    await renderPreviewForTheme(infographicTheme);
  };

  const handleSwitchTheme = (nextTheme: InfographicThemeId) => {
    setInfographicTheme(nextTheme);
    if (previewDataUrl) {
      void renderPreviewForTheme(nextTheme);
    }
  };

  const filteredItems =
    activeCategory === 'all'
      ? INFOGRAPHIC_ITEMS
      : INFOGRAPHIC_ITEMS.filter((item) => item.category === activeCategory);

  const activeThemeSpec = INFOGRAPHIC_THEMES[infographicTheme];

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-hidden pointer-events-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            key="welcome-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={handleDismiss}
            className="fixed inset-0 bg-stone-950/80"
            aria-hidden="true"
          />

          {/* Main Guide Modal */}
          <motion.div
            key="welcome-modal-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[92vh] bg-[#f6f2ea] dark:bg-[#172824] border border-[#d8cdba] dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col z-10 font-sans mx-auto modal-gpu-layer"
          >
            {/* Institutional Header */}
            <div
              className="relative px-5 sm:px-7 pt-5 sm:pt-6 pb-4 sm:pb-5 text-white border-b border-white/10 shrink-0 text-center transition-colors duration-200"
              style={{
                background:
                  infographicTheme === 'forest'
                    ? 'linear-gradient(155deg, #15332a 0%, #0e231c 100%)'
                    : 'linear-gradient(155deg, #4b1524 0%, #300b16 100%)',
              }}
            >
              <button
                type="button"
                onClick={handleDismiss}
                className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 hover:text-white transition-all cursor-pointer border border-white/15 active:scale-95"
                title="Pencereyi Kapat"
                aria-label="Pencereyi Kapat"
              >
                <X className="w-4.5 h-4.5" />
              </button>

              <div className="flex flex-col items-center">
                <div className="mb-2">
                  <K7Logo className="w-11 h-11 sm:w-12 sm:h-12" />
                </div>

                <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#e6d5b8]/90">
                  Kilis 7 Aralık Üniversitesi · 16 Modül
                </p>

                <h2
                  id="welcome-modal-title"
                  className="mt-1 text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight"
                  style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
                >
                  K7AÜ Kampüs Dijital Rehberi
                </h2>

                <p className="mt-1.5 text-xs sm:text-sm text-white/80 leading-relaxed max-w-xl mx-auto font-normal">
                  Öğrenciler ve akademisyenler için ders yönetimi, akademik araçlar, 3B canlı kampüs dioramı ve yerleşke rehberi tek uygulamada.
                </p>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="px-4 sm:px-6 py-2.5 bg-[#ede7da]/80 dark:bg-black/25 border-b border-[#d8cdba] dark:border-white/10 flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? infographicTheme === 'forest'
                          ? 'bg-[#143027] text-[#f6f1e7] dark:bg-[#7b1f32] dark:text-white'
                          : 'bg-[#461321] text-[#f6f1e7] dark:bg-[#194032] dark:text-white'
                        : 'text-stone-700 dark:text-white/75 hover:bg-black/[0.05] dark:hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4">
              {/* Institutional Stationery Infographic Poster Card */}
              <div
                className="relative rounded-2xl overflow-hidden border border-[#2c463c]/40 dark:border-white/15 shadow-sm transition-colors duration-200 p-3.5 sm:p-4"
                style={{
                  backgroundColor: activeThemeSpec.backdropBase,
                }}
              >
                <div className="relative rounded-xl bg-[#f5f0e6] text-[#191e1b] border border-[#d6c9b0] shadow-md overflow-hidden">
                  {/* Miniature Signature Hanging Bookmark Ribbon */}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 right-5 w-6 h-11 shadow-sm pointer-events-none"
                    style={{
                      background: `linear-gradient(180deg, ${activeThemeSpec.ribbonTop}, ${activeThemeSpec.ribbonBottom})`,
                      clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
                    }}
                  />

                  <div className="flex flex-col sm:flex-row items-stretch">
                    <div className="relative w-full sm:w-48 h-36 sm:h-auto shrink-0 p-2.5 bg-[#efe9dc] border-b sm:border-b-0 sm:border-r border-[#d6c9b0]">
                      <div className="w-full h-full rounded-md overflow-hidden border border-[#cfc0a5] bg-black flex items-center justify-center p-1.5">
                        <img
                          src={CAMPUS_DIORAMA_IMAGE_URL}
                          alt="K7AÜ Kampüs Kurumsal Tanıtım İnfografiği"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain object-center"
                        />
                      </div>
                    </div>

                    <div className="flex-1 p-3.5 sm:p-4 pr-12 sm:pr-14 flex flex-col justify-between gap-3">
                      <div>
                        <p
                          className="text-[10px] font-bold tracking-[0.14em] uppercase"
                          style={{ color: activeThemeSpec.accentInk, fontFamily: '"Outfit", system-ui, sans-serif' }}
                        >
                          Kurumsal Defter Baskısı · 16 Modül
                        </p>
                        <h3
                          className="mt-0.5 text-sm sm:text-base font-bold text-[#191e1b] leading-snug"
                          style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
                        >
                          K7AÜ Kampüs Rehber İnfografiği
                        </h3>
                        <p className="mt-1 text-[11px] sm:text-xs text-[#4f4a41] leading-relaxed">
                          Tüm öğrenci ve akademisyen modüllerini özetleyen yüksek çözünürlüklü kurumsal posteri çam yeşili veya bordo temayla indirin.
                        </p>
                      </div>

                      {/* Theme Switcher + Export Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ddd1bc]">
                        <div
                          className="inline-flex items-center p-0.5 rounded-lg bg-[#e8e0d0] border border-[#d6c9b0]"
                          role="group"
                          aria-label="İnfografik renk teması"
                        >
                          {(['forest', 'burgundy'] as const).map((tId) => {
                            const spec = INFOGRAPHIC_THEMES[tId];
                            const selected = infographicTheme === tId;
                            return (
                              <button
                                key={tId}
                                type="button"
                                onClick={() => handleSwitchTheme(tId)}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                                  selected
                                    ? 'bg-[#f8f4ec] text-[#191e1b] shadow-xs'
                                    : 'text-[#5b554a] hover:text-[#191e1b]'
                                }`}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/15"
                                  style={{ backgroundColor: spec.backdropBase }}
                                  aria-hidden="true"
                                />
                                <span>{spec.shortLabel}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleOpenPreview}
                            disabled={isPreparingPreview}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ebe3d4] hover:bg-[#e1d6c2] disabled:opacity-60 text-[#1d201e] text-[11px] font-semibold border border-[#d1c2a7] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0" />
                            <span>{isPreparingPreview ? 'Açılıyor...' : 'Önizle'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownloadInfographic(false)}
                            disabled={isExportingInfographic}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[#f7f2e8] disabled:opacity-60 text-[11px] font-semibold transition-opacity hover:opacity-95 cursor-pointer whitespace-nowrap"
                            style={{ backgroundColor: activeThemeSpec.backdropBase }}
                          >
                            <Download className="w-3.5 h-3.5 shrink-0" />
                            <span>{isExportingInfographic ? 'Hazırlanıyor...' : 'İndir'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean Editorial 2-Column Module Ledger */}
              <div className="rounded-2xl bg-[#fbf8f2] dark:bg-[#1d312c]/70 border border-[#ded4c1] dark:border-white/10 divide-y divide-[#e6decb] dark:divide-white/10 overflow-hidden">
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-[#e6decb] dark:divide-white/10">
                  {filteredItems.map((feat, idx) => {
                    const globalIdx = INFOGRAPHIC_ITEMS.findIndex((x) => x.id === feat.id) + 1;
                    const numStr = String(globalIdx).padStart(2, '0');
                    const isRightCol = idx % 2 === 1;
                    const isAfterFirstRow = idx >= 2;
                    return (
                      <div
                        key={feat.id}
                        className={`p-4 flex flex-col justify-start ${
                          isRightCol ? 'sm:border-l border-[#e6decb] dark:border-white/10' : ''
                        } ${isAfterFirstRow ? 'sm:border-t border-[#e6decb] dark:border-white/10' : ''}`}
                      >
                        <div
                          className="text-[10.5px] font-bold tracking-[0.12em] uppercase tabular-nums text-[#781d30] dark:text-[#e3c89e]"
                        >
                          {numStr} <span aria-hidden="true">·</span> {feat.kicker}
                        </div>
                        <h3 className="mt-1 font-display font-bold text-xs sm:text-sm text-[#1b1e1c] dark:text-white leading-snug">
                          {feat.title}
                        </h3>
                        <p className="mt-1 text-[11.5px] sm:text-xs text-[#514c44] dark:text-white/75 leading-relaxed">
                          {feat.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-4 sm:px-6 py-3 bg-[#efe9dc] dark:bg-[#13221f] border-t border-[#d8cdba] dark:border-white/10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0">
              <div className="hidden md:block text-[11px] text-[#5e584e] dark:text-white/55 mr-auto">
                Tekrar açmak için: <span className="font-semibold text-[#1e221f] dark:text-white/80">Ayarlar → Rehber</span>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadInfographic(false)}
                disabled={isExportingInfographic}
                className="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl bg-[#fbf8f2] dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-[#d4c7ae] dark:border-white/15 text-[#1c201d] dark:text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <ImageDown className="w-4 h-4 text-[#781d30] dark:text-[#e3c89e] shrink-0" />
                <span>{isExportingInfographic ? 'İndiriliyor...' : 'İnfografik İndir'}</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                className="flex-1 sm:flex-none px-4 sm:px-5 py-2.5 rounded-xl text-[#f7f2e8] text-xs sm:text-sm font-semibold tracking-wide shadow-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: activeThemeSpec.backdropBase }}
              >
                <span>Keşfetmeye Başla</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* Infographic Preview Lightbox Overlay */}
            {previewDataUrl && (
              <div
                className="fixed inset-0 z-[130] bg-stone-950/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
                onClick={() => setPreviewDataUrl(null)}
              >
                <div
                  className="relative w-full max-w-lg max-h-[92vh] bg-[#f5f0e6] dark:bg-[#162723] rounded-3xl border border-[#d6c9b0] dark:border-white/15 shadow-2xl overflow-hidden flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-3 border-b border-[#dcd0ba] dark:border-white/10 flex items-center justify-between gap-2 bg-[#f5f0e6] dark:bg-[#192c27]">
                    <div className="min-w-0">
                      <h3
                        className="text-xs sm:text-sm font-bold text-[#191e1b] dark:text-white truncate"
                        style={{ fontFamily: '"Outfit", system-ui, sans-serif' }}
                      >
                        Kurumsal İnfografik Önizlemesi
                      </h3>
                      <p className="text-[11px] text-[#5e584e] dark:text-white/65 truncate">
                        {activeThemeSpec.label}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Instant Theme Switcher inside Preview */}
                      <div
                        className="inline-flex items-center p-0.5 rounded-lg bg-[#e7dfd0] dark:bg-black/30 border border-[#d5c7ad] dark:border-white/10"
                        role="group"
                        aria-label="Önizleme teması"
                      >
                        {(['forest', 'burgundy'] as const).map((tId) => {
                          const spec = INFOGRAPHIC_THEMES[tId];
                          const selected = infographicTheme === tId;
                          return (
                            <button
                              key={tId}
                              type="button"
                              onClick={() => handleSwitchTheme(tId)}
                              disabled={isPreparingPreview}
                              className={`px-2 py-1 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                                selected
                                  ? 'bg-[#fbf8f2] dark:bg-white/15 text-[#191e1b] dark:text-white shadow-xs'
                                  : 'text-[#5b554a] dark:text-white/65 hover:text-[#191e1b] dark:hover:text-white'
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-sm shrink-0 border border-black/15"
                                style={{ backgroundColor: spec.backdropBase }}
                                aria-hidden="true"
                              />
                              <span>{spec.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewDataUrl(null)}
                        className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300 transition-colors cursor-pointer"
                        aria-label="Önizlemeyi Kapat"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="relative flex-1 overflow-y-auto p-3 sm:p-4 bg-[#e8e1d2] dark:bg-[#0d1815] flex justify-center">
                    <img
                      src={previewDataUrl}
                      alt="K7AÜ Kampüs Dijital Rehberi Kurumsal İnfografik Posteri"
                      referrerPolicy="no-referrer"
                      className={`w-full h-auto rounded-xl shadow-lg border border-black/10 transition-opacity duration-200 ${
                        isPreparingPreview ? 'opacity-60' : 'opacity-100'
                      }`}
                    />
                  </div>

                  <div className="px-4 py-3 border-t border-[#dcd0ba] dark:border-white/10 bg-[#f5f0e6] dark:bg-[#192c27] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadInfographic(true)}
                      disabled={isExportingInfographic || isPreparingPreview}
                      className="px-3.5 py-2 rounded-xl bg-[#e9e1d2] dark:bg-white/10 hover:bg-[#dfd5c1] dark:hover:bg-white/15 text-[#1b1f1c] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Paylaş</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadInfographic(false)}
                      disabled={isExportingInfographic || isPreparingPreview}
                      className="flex-1 px-4 py-2 rounded-xl text-[#f7f2e8] text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      style={{ backgroundColor: activeThemeSpec.backdropBase }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isExportingInfographic ? 'İndiriliyor...' : 'Cihaza İndir'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
