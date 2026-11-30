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
  Users,
  Building2,
  SlidersHorizontal,
  ArrowRight,
  CheckCircle2,
  CalendarDays,
  UserCheck,
  Calculator,
  CloudSun,
  Palette
} from './icons/AdaptiveIcon';
import K7Logo from './K7Logo';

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
    setIsOpen(false);
    if (onClose) onClose();
  };

  const featureCards = [
    {
      id: 'schedule',
      category: 'academic',
      title: 'Ders, Ödev/Proje, Sınav & Notlar',
      badge: 'Derslerim',
      icon: CalendarDays,
      iconBg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20',
      description: 'Haftalık ders çizelgenizi, derslere bağlı ödev/proje/sunum teslim tarihlerinizi, sınav takviminizi ve ders notlarınızı tek yerden yönetin. Programınızı şablon, PNG görsel, PDF veya .ics takvim olarak dışa aktarabilir ve otomatik hatırlatıcılar kurabilirsiniz.'
    },
    {
      id: 'attendance',
      category: 'academic',
      title: '14 Haftalık Devamsızlık Takibi',
      badge: 'Yoklama',
      icon: UserCheck,
      iconBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
      description: 'Her ders için devamsızlık limiti belirleyin, 14 haftalık yoklama çizelgesinde katılımınızı işaretleyin ve risk durumunuzu anlık izleyin. Ana sayfadaki Günün Programı kartından tek dokunuşla yoklama girebilirsiniz.'
    },
    {
      id: 'gpa',
      category: 'academic',
      title: 'Not & GNO Hesaplama Simülatörü',
      badge: 'Ortalamam',
      icon: Calculator,
      iconBg: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/20',
      description: 'K7AÜ harf notu skalasına göre vize-final hedef simülatörü ile finalde gereken puanı hesaplayın; derslerinizi programdan aktararak dönemlik ve genel ağırlıklı not ortalamanızı (GNO) anlık görün.'
    },
    {
      id: 'announcements',
      category: 'academic',
      title: 'Üniversite & Bölüm Duyuruları',
      badge: 'Birim Bazlı',
      icon: Megaphone,
      iconBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/20',
      description: 'Rektörlük duyuruları ile tüm fakülte, enstitü ve meslek yüksekokullarının güncel duyurularını ayrı sekmelerde inceleyin; duyuru içi afiş, tablo ve ekli PDF/dokümanları doğrudan açıp indirin.'
    },
    {
      id: 'calendar',
      category: 'academic',
      title: 'Akademik Takvim & Özel Kaynak',
      badge: 'Sınav & Kayıt',
      icon: CalendarClock,
      iconBg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/20',
      description: 'Güz, bahar ve resmi tatil tarihlerini geri sayımlarla takip edin; isterseniz biriminize özel kilis.edu.tr takvim sayfasını bağlayın. Etkinlikleri Google Takvim, .ics veya PDF olarak dışa aktarın.'
    },
    {
      id: 'bologna',
      category: 'academic',
      title: 'Bologna Bilgi Paketi',
      badge: 'Müfredat',
      icon: Landmark,
      iconBg: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
      description: 'Ön Lisans, Lisans, Yüksek Lisans ve Doktora düzeyinde tüm bölümlerin yarıyıl bazlı ders planlarına, AKTS kredilerine ve ders kazanımlarına erişin; tek dersi veya tüm yarıyılı tek tıkla Derslerim ile GNO Hesaplayıcıya aktarın ya da PDF olarak kaydedin.'
    },
    {
      id: 'menu',
      category: 'campus',
      title: 'Yemekhane Menüsü & Kalori Takibi',
      badge: 'Beslenme',
      icon: ChefHat,
      iconBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
      description: 'Tarih seçici ile günlük ve aylık yemek listelerini inceleyin; yediğiniz öğünleri işaretleyerek kişisel günlük kalori hedefinizi takip edin ve online yemek rezervasyon portalına hızlıca ulaşın.'
    },
    {
      id: 'weather',
      category: 'campus',
      title: 'Kampüs Hava Durumu',
      badge: 'MGM & Open-Meteo',
      icon: CloudSun,
      iconBg: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20',
      description: 'Kilis kampüsü için resmi MGM istasyonu ve Open-Meteo verileri arasında geçiş yaparak anlık sıcaklık, hissedilen, nem, rüzgar, yağış olasılığı ile saatlik ve çok günlük tahminleri görüntüleyin.'
    },
    {
      id: 'directory',
      category: 'campus',
      title: 'Personel & Telefon Rehberi',
      badge: 'İletişim',
      icon: Users,
      iconBg: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/20',
      description: 'Rektörlük, dekanlıklar ve daire başkanlıklarının dahili telefon hatlarını santral rehberinde arayın; akademik ve idari personelin birim, unvan ve iletişim bilgilerine profil kartlarıyla ulaşın.'
    },
    {
      id: 'campus',
      category: 'campus',
      title: 'Kampüs Hizmetleri & Haberler',
      badge: 'Tesisler & Akış',
      icon: Building2,
      iconBg: 'bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/20',
      description: 'Üniversite ve bölüm haberlerinin yanı sıra kampüs etkinlikleri, şehir içi ulaşım hatları, matbu dilekçe ve formlar, kütüphane katalog araması, spor tesisleri, uygulama oteli ve yerleşke haritası tek merkezde.'
    },
    {
      id: 'appearance',
      category: 'tools',
      title: 'Tema, Yazı Tipi & İkon Paketi',
      badge: 'Görünüm',
      icon: Palette,
      iconBg: 'bg-[#8a2a43]/15 text-[#8a2a43] dark:text-[#d46682] border-[#8a2a43]/20',
      description: 'K7AÜ kurumsal bordo-füme başta olmak üzere 5 renk paleti, açık/koyu mod, 5 farklı yazı tipi ailesi ve 4 değiştirilebilir ikon paketi (Lucide, Material Symbols, Tabler, Heroicons) ile arayüzü kişiselleştirin.'
    },
    {
      id: 'layout-tools',
      category: 'tools',
      title: 'Ana Sayfa Bölümleri & Kısayollar',
      badge: 'Düzen',
      icon: SlidersHorizontal,
      iconBg: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/20',
      description: 'Ana sayfadaki widget bölümlerini ve Hızlı Servisler kısayollarını istediğiniz sıraya dizin veya gizleyin; favori fakülte ve bölümünüzü sabitleyerek kendi duyuru ve haber akışınıza öncelik verin.'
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
                  K7AÜ Dijital Kampüs Rehberi
                </h2>

                <p className="mt-1.5 text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl mx-auto font-normal">
                  Ders ve sınav programı, devamsızlık ile GNO takibi, fakülte duyuruları, Bologna müfredatı, yemekhane kalori sayacı ve tüm kampüs sistemleri tek platformda.
                </p>
              </div>

              {/* Symmetrical Highlights Strip on Medium+ screens */}
              <div className="hidden sm:flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-3 mt-3.5 border-t border-white/10 text-[11px] font-medium text-white/90">
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Ders & Sınav Yönetimi</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Devamsızlık & GNO</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Kampüs Servisleri</span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Tam Kişiselleştirme</span>
                </div>
              </div>
            </div>

            {/* Category Tabs Filter - Balanced & Centered */}
            <div className="px-4 sm:px-6 py-2.5 bg-stone-100/80 dark:bg-black/25 border-b border-[#e6e2d6] dark:border-white/5 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar shrink-0">
              {[
                { id: 'all' as const, label: 'Tüm Sistemler' },
                { id: 'academic' as const, label: 'Akademik & Dersler' },
                { id: 'campus' as const, label: 'Kampüs & Yaşam' },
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
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-3">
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
            <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-stone-50/90 dark:bg-[#1a2e38]/90 border-t border-[#e6e2d6] dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-stone-400 dark:text-white/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>Tekrar açmak için: <span className="font-medium text-stone-600 dark:text-white/70">Ayarlar → Rehber</span></span>
              </div>

              <button
                type="button"
                onClick={handleDismiss}
                className="w-full sm:w-auto px-5 sm:px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#363d50] to-[#8a2a43] hover:from-[#2e3444] hover:to-[#782339] text-white text-xs sm:text-sm font-bold tracking-wide shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 shrink-0 sm:ml-auto"
              >
                <span>Anladım, Keşfetmeye Başla</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
