/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - K7AÜ Dijital Kampüs Tanıtım ve Karşılama Rehberi
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Megaphone,
  ChefHat,
  CalendarClock,
  GraduationCap,
  Landmark,
  Building2,
  ArrowRight,
  CheckCircle2,
  CalendarDays,
  UserCheck,
  Calculator,
  CloudSun,
  Palette,
  MapPin,
  Database,
  Download,
  ImageDown,
  Eye,
  Share2
} from './icons/AdaptiveIcon';
import toast from 'react-hot-toast';
import K7Logo from './K7Logo';
import dioramaPromoUrl from '../assets/images/k7au_diorama_promo_1796173622756.jpg';
import {
  downloadWelcomeInfographic,
  generateWelcomeInfographicDataUrl
} from '../lib/welcomeInfographicExport';

import { ABOUT_STORAGE_KEY } from './AboutModal';
import { useModalScrollLock } from '../lib/scrollLock';

export const WELCOME_STORAGE_KEY = 'k7_welcome_guide_seen_v1';

interface WelcomeGuideModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

export default function WelcomeGuideModal({ forceOpen = false, onClose }: WelcomeGuideModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | 'academic' | 'campus' | 'tools'>('all');
  const [isExportingInfographic, setIsExportingInfographic] = useState(false);
  const [isPreparingPreview, setIsPreparingPreview] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  // Smooth, jitter-free body scroll lock
  useModalScrollLock(isOpen);

  useEffect(() => {
    // If explicitly forced open via props
    if (forceOpen) {
      setIsOpen(true);
      return;
    }

    // Check localStorage for first-time visit:
    // Only auto-open if AboutModal has ALREADY been seen, but WelcomeGuide has not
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

  // Listen to custom event to reopen anytime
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
      preferShare ? 'İnfografik paylaşım için hazırlanıyor...' : 'Tanıtım infografiği hazırlanıyor...'
    );
    try {
      const res = await downloadWelcomeInfographic(preferShare);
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

  const handleOpenPreview = async () => {
    if (isPreparingPreview) return;
    setIsPreparingPreview(true);
    try {
      const dataUrl = await generateWelcomeInfographicDataUrl();
      setPreviewDataUrl(dataUrl);
    } catch {
      toast.error('İnfografik önizlemesi hazırlanamadı.');
    } finally {
      setIsPreparingPreview(false);
    }
  };

  const featureCards = [
    {
      id: 'schedule',
      category: 'academic',
      title: 'Ders, Ödev, Sınav & Notlar',
      badge: 'Derslerim',
      icon: CalendarDays,
      iconBg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20',
      description: 'Haftalık ders programınızı, ödev ve proje teslim tarihlerinizi, sınav takviminizi ve ders notlarınızı tek yerden yönetin; programınızı görsel, PDF veya takvim dosyası olarak kaydedin.'
    },
    {
      id: 'attendance',
      category: 'academic',
      title: '14 Haftalık Devamsızlık Takibi',
      badge: 'Yoklama',
      icon: UserCheck,
      iconBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
      description: 'Her ders için devamsızlık limiti belirleyin, haftalık katılımınızı işaretleyin ve risk durumunuzu anlık görün. Ana sayfadaki Günün Programı kartından tek dokunuşla yoklama girebilirsiniz.'
    },
    {
      id: 'gpa',
      category: 'academic',
      title: 'Not & GNO Hesaplama Simülatörü',
      badge: 'Ortalamam',
      icon: Calculator,
      iconBg: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/20',
      description: 'K7AÜ harf notu sistemine göre vize-final hedef simülatörü ile finalde gereken notu hesaplayın; derslerinizi programdan aktararak dönemlik ve genel ortalamanızı anlık takip edin.'
    },
    {
      id: 'announcements',
      category: 'academic',
      title: 'Üniversite & Bölüm Duyuruları',
      badge: 'Birim Bazlı',
      icon: Megaphone,
      iconBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/20',
      description: 'Rektörlük duyuruları ile tüm fakülte, enstitü ve meslek yüksekokullarının güncel duyuru ve haberlerini takip edin; kendi biriminizi sabitleyip ekli afiş ve belgeleri doğrudan inceleyin.'
    },
    {
      id: 'calendar',
      category: 'academic',
      title: 'Akademik Takvim & Geri Sayım',
      badge: 'Sınav & Kayıt',
      icon: CalendarClock,
      iconBg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/20',
      description: 'Güz, bahar ve resmi tatil tarihlerini canlı geri sayımlarla izleyin; isterseniz kendi bölümünüzün takvim sayfasını bağlayın ve önemli tarihleri kişisel takviminize aktarın.'
    },
    {
      id: 'bologna',
      category: 'academic',
      title: 'Bologna Bilgi Paketi',
      badge: 'Müfredat',
      icon: Landmark,
      iconBg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
      description: 'Ön Lisans, Lisans ve Lisansüstü tüm programların dönemlik ders planlarına, AKTS kredilerine ve ders içeriklerine ulaşın; seçtiğiniz dersleri tek dokunuşla programınıza ve ortalama hesabına aktarın.'
    },
    {
      id: 'weather-diorama',
      category: 'campus',
      title: 'Canlı Kampüs Hava Sahnesi',
      badge: 'Hava Durumu',
      icon: CloudSun,
      iconBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20',
      description: 'Kilis kampüsündeki anlık hava durumunu ve saatlik tahminleri yaşayan bir kampüs sahnesi üzerinde izleyin. Gün doğumu, gün batımı ve gece geçişlerini kaydırarak günün farklı saatlerindeki atmosferi keşfedin.'
    },
    {
      id: 'menu',
      category: 'campus',
      title: 'Yemekhane, Kalori & Öğün Bildirimi',
      badge: 'Beslenme',
      icon: ChefHat,
      iconBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
      description: 'Günlük ve aylık yemek listelerini inceleyin, yediğiniz öğünleri işaretleyerek günlük kalori hedefinizi takip edin ve hafta içi belirlediğiniz saatlerde yemek hatırlatıcısı alın.'
    },
    {
      id: 'campus-map',
      category: 'campus',
      title: 'Yerleşke Haritası & Yol Tarifi',
      badge: 'Harita',
      icon: MapPin,
      iconBg: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/20',
      description: 'Fakülte, kütüphane, yemekhane, yurt ve spor alanlarını harita üzerinde kolayca bulun; kampüs içi mesafeleri görün ve bulunduğunuz noktadan seçtiğiniz binaya yol tarifi alın.'
    },
    {
      id: 'campus-services',
      category: 'campus',
      title: 'Tesisler, Ulaşım & Rehber',
      badge: 'Kampüs Hizmetleri',
      icon: Building2,
      iconBg: 'bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/20',
      description: 'Personel ve dahili telefon rehberi, şehir içi otobüs hatları, kütüphane katalog araması, matbu dilekçe ve formlar, etkinlikler, spor tesisleri ve uygulama oteli tek merkezde.'
    },
    {
      id: 'appearance-layout',
      category: 'tools',
      title: 'Görünüm, Alt Menü & Ana Sayfa Düzeni',
      badge: 'Tasarım & Düzen',
      icon: Palette,
      iconBg: 'bg-[#8a2a43]/15 text-[#8a2a43] dark:text-[#d46682] border-[#8a2a43]/20',
      description: 'Farklı renk paletleri, açık veya koyu mod, yazı tipi ve ikon seçenekleriyle görünümü tarzınıza göre uyarlayın; alt gezinme çubuğunu, Hızlı Servisleri ve ana sayfa kartlarının sırasını dilediğiniz gibi düzenleyin.'
    },
    {
      id: 'notifications-backup',
      category: 'tools',
      title: 'Hatırlatıcılar & Yedekleme',
      badge: 'Bildirim & Veri',
      icon: Database,
      iconBg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/20',
      description: 'Ders, sınav, ödev ve yemekhane bildirimlerini tek ekrandan yönetin. Tüm verileriniz yalnızca kendi cihazınızda saklanır; dilediğiniz zaman tek dokunuşla yedek dosyası alıp başka bir cihaza aktarabilirsiniz.'
    }
  ];

  const filteredCards = activeCategory === 'all'
    ? featureCards
    : featureCards.filter((card) => card.category === activeCategory);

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
          {/* Backdrop with balanced dimming */}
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

          {/* Symmetrical Modal Card (Same dimensions as AboutModal) */}
          <motion.div
            key="welcome-modal-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg max-h-[92vh] bg-[#fcfbf9] dark:bg-[#1f3844] border border-[#e6e2d6] dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col z-10 font-sans mx-auto modal-gpu-layer"
          >
            {/* Header: Symmetrical, Harmonious & Centered */}
            <div className="relative px-5 sm:px-7 pt-5 sm:pt-6 pb-4 sm:pb-5 bg-gradient-to-br from-[#363d50] to-[#8a2a43] text-white border-b border-white/10 shrink-0 text-center">
              {/* Close Button Positioned in Symmetrical Header Corner */}
              <button
                type="button"
                onClick={handleDismiss}
                className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all cursor-pointer border border-white/15 active:scale-95"
                title="Pencereyi Kapat"
                aria-label="Pencereyi Kapat"
              >
                <X className="w-4.5 h-4.5" />
              </button>

              {/* Centered Brand Stack */}
              <div className="flex flex-col items-center">
                <div className="mb-2.5">
                  <K7Logo className="w-12 h-12 sm:w-14 sm:h-14" />
                </div>

                {/* Institutional Tag in Pure Turkish Title Case */}
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-amber-200 border border-white/15 mb-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Kilis 7 Aralık Üniversitesi</span>
                </div>

                <h2
                  id="welcome-modal-title"
                  className="text-lg sm:text-2xl font-display font-extrabold text-white tracking-tight leading-tight"
                >
                  K7AÜ Kampüs Dijital Rehberi
                </h2>

                <p className="mt-1.5 text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl mx-auto font-normal">
                  Ders ve sınav takibinden canlı kampüs hava sahnesine, yemekhane menüsünden yerleşke haritasına kadar üniversite hayatınızı kolaylaştıran tüm araçlar tek bir yerde.
                </p>
              </div>

              {/* Symmetrical Highlights Strip on Medium+ screens */}
              <div className="hidden sm:flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-3 mt-3.5 border-t border-white/10 text-[11px] font-medium text-white/90">
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Ders & Sınav Takibi</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Canlı Hava Sahnesi</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Yerleşke Haritası</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Hatırlatıcı & Yedekleme</span>
                </div>
              </div>
            </div>

            {/* Category Tabs Filter - Balanced & Centered */}
            <div className="px-4 sm:px-6 py-2.5 bg-stone-100/80 dark:bg-black/25 border-b border-[#e6e2d6] dark:border-white/5 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar shrink-0">
              {[
                { id: 'all' as const, label: 'Tümü' },
                { id: 'academic' as const, label: 'Akademik' },
                { id: 'campus' as const, label: 'Kampüs Yaşamı' },
                { id: 'tools' as const, label: 'Kişiselleştirme' }
              ].map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#363d50] dark:bg-amber-500 text-white dark:text-stone-950 shadow-xs font-bold'
                        : 'bg-white dark:bg-white/5 text-stone-600 dark:text-white/70 hover:bg-stone-200/70 dark:hover:bg-white/10 border border-stone-200/60 dark:border-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Features Scrollable Body - Symmetrical Side Paddings */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-3.5">
              {/* Diorama Promotional Infographic Card */}
              <div className="relative rounded-2xl overflow-hidden border border-[#e6e2d6] dark:border-white/15 bg-gradient-to-br from-[#2a3040] via-[#363d50] to-[#7d243b] text-white shadow-sm">
                <div className="flex flex-col sm:flex-row items-stretch">
                  <div className="relative w-full sm:w-44 h-28 sm:h-auto shrink-0 overflow-hidden bg-slate-900">
                    <img
                      src={dioramaPromoUrl}
                      alt="K7AÜ Kampüs Tanıtım İnfografiği"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-[#2a3040]/50 via-transparent to-transparent pointer-events-none" />
                  </div>

                  <div className="flex-1 p-3.5 flex flex-col justify-between gap-2.5">
                    <div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/12 text-[10px] font-bold text-amber-200 border border-white/15 mb-1">
                        Tanıtım Posteri
                      </span>
                      <h3 className="font-display font-bold text-xs sm:text-sm text-white leading-snug">
                        K7AÜ Kampüs Rehber İnfografiği
                      </h3>
                      <p className="mt-0.5 text-[11px] text-white/80 leading-relaxed">
                        Kampüs dioraması ve tüm rehber özelliklerini içeren tanıtım görselini tek dokunuşla indirin veya paylaşın.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownloadInfographic(false)}
                        disabled={isExportingInfographic}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-stone-950 text-[11px] font-bold shadow-xs transition-all cursor-pointer active:scale-95"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>{isExportingInfographic ? 'Hazırlanıyor...' : 'İnfografiği İndir'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenPreview}
                        disabled={isPreparingPreview}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-60 text-white text-[11px] font-semibold border border-white/15 transition-all cursor-pointer active:scale-95"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span>{isPreparingPreview ? 'Açılıyor...' : 'Önizle'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                {filteredCards.map((feat) => {
                  const IconComponent = feat.icon;
                  return (
                    <div
                      key={feat.id}
                      className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#264653]/70 border border-[#e6e2d6] dark:border-white/10 shadow-xs hover:border-[#8a2a43]/40 dark:hover:border-amber-500/40 transition-all flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className={`p-2 rounded-xl border ${feat.iconBg}`}>
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/70 border border-stone-200 dark:border-white/10">
                            {feat.badge}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-xs sm:text-sm text-stone-900 dark:text-white leading-snug group-hover:text-[#8a2a43] dark:group-hover:text-amber-400 transition-colors">
                          {feat.title}
                        </h3>
                        <p className="mt-1 text-[11px] sm:text-xs text-stone-600 dark:text-white/70 leading-relaxed">
                          {feat.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Actions - Minimalized & Sleek */}
            <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-stone-50/90 dark:bg-[#1a2e38]/90 border-t border-[#e6e2d6] dark:border-white/10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0">
              <div className="hidden md:flex items-center gap-1.5 text-[11px] text-stone-400 dark:text-white/40 mr-auto">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>Tekrar açmak için: <span className="font-medium text-stone-600 dark:text-white/70">Ayarlar → Rehber</span></span>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadInfographic(false)}
                disabled={isExportingInfographic}
                className="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl bg-white dark:bg-white/10 hover:bg-stone-100 dark:hover:bg-white/15 border border-[#e6e2d6] dark:border-white/15 text-stone-800 dark:text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-60 whitespace-nowrap"
              >
                <ImageDown className="w-4 h-4 text-[#8a2a43] dark:text-amber-400 shrink-0" />
                <span>{isExportingInfographic ? 'İndiriliyor...' : 'İnfografik İndir'}</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                className="flex-1 sm:flex-none px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#363d50] to-[#8a2a43] hover:from-[#2e3444] hover:to-[#782339] text-white text-xs sm:text-sm font-bold tracking-wide shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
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
                  className="relative w-full max-w-md max-h-[92vh] bg-[#fcfbf9] dark:bg-[#1f3844] rounded-3xl border border-white/15 shadow-2xl overflow-hidden flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-3 border-b border-[#e6e2d6] dark:border-white/10 flex items-center justify-between bg-[#fcfbf9] dark:bg-[#264653]">
                    <div>
                      <h3 className="text-xs sm:text-sm font-display font-bold text-stone-900 dark:text-white">
                        Tanıtım İnfografiği Önizlemesi
                      </h3>
                      <p className="text-[10px] text-stone-500 dark:text-white/60">
                        K7AÜ Kampüs Dijital Rehberi Posteri
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewDataUrl(null)}
                      className="p-1.5 rounded-xl hover:bg-stone-200/70 dark:hover:bg-white/10 text-stone-500 dark:text-stone-300 transition-colors cursor-pointer"
                      aria-label="Önizlemeyi Kapat"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-stone-100 dark:bg-stone-950/60 flex justify-center">
                    <img
                      src={previewDataUrl}
                      alt="K7AÜ Kampüs Dijital Rehberi İnfografik Posteri"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto rounded-2xl shadow-lg border border-[#e6e2d6] dark:border-white/10"
                    />
                  </div>

                  <div className="px-4 py-3 border-t border-[#e6e2d6] dark:border-white/10 bg-[#fcfbf9] dark:bg-[#264653] flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadInfographic(true)}
                      disabled={isExportingInfographic}
                      className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-60"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Paylaş</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadInfographic(false)}
                      disabled={isExportingInfographic}
                      className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-[#363d50] to-[#8a2a43] hover:from-[#2e3444] hover:to-[#782339] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95 disabled:opacity-60"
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
