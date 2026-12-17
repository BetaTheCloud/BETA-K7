/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Sade, Gruplanmış & Alt Sayfalı Uygulama Ayarları
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Database,
  HelpCircle,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  MoonStar,
  Palette,
  Smartphone,
  SunMedium,
  Unlock,
  X,
} from './icons/AdaptiveIcon';
import {
  StorageQuotaInfo,
  getStorageQuotaInfo,
} from '../lib/indexedDbStorage';
import {
  WidgetConfig,
  getHomeWidgetConfigs,
} from '../lib/widgetStorage';
import {
  QuickServiceConfig,
  getQuickServicesConfigs,
} from '../lib/quickServicesStorage';
import {
  BottomNavItemConfig,
  BOTTOM_NAV_MAX_VISIBLE,
  getBottomNavConfigs,
} from '../lib/bottomNavStorage';
import {
  CampusServiceConfig,
  getCampusServicesConfigs,
} from '../lib/campusServicesStorage';
import {
  FONT_CHANGED_EVENT,
  FONT_THEMES,
  FontThemeId,
  getStoredFontTheme,
} from '../lib/fontStorage';
import { ICON_PACKS, useIconPack } from '../lib/iconPackStorage';
import { getMealNotificationConfig } from '../lib/mealNotificationService';
import { getNotificationConfig } from '../lib/scheduleNotificationService';
import { getLibraryNotificationConfig } from '../lib/libraryLoanStorage';
import { useTheme } from '../hooks/useTheme';
import { AboutContent } from './AboutModal';
import { useModalScrollLock } from '../lib/scrollLock';
import {
  SettingsRow,
  SettingsSection,
  SettingsToggle,
} from './settings/SettingsPrimitives';
import AppearanceView from './settings/AppearanceView';
import HomeLayoutView, { HomeLayoutSubTab } from './settings/HomeLayoutView';
import {
  BottomNavLayoutView,
  CampusServicesLayoutView,
} from './settings/NavigationLayoutView';
import NotificationsView from './settings/NotificationsView';
import { ServerView, StorageView } from './settings/StorageAndServerViews';

export type SettingsInitialTab =
  | 'root'
  | 'theme'
  | 'appearance'
  | 'quick_services'
  | 'widgets'
  | 'home_layout'
  | 'bottom_nav'
  | 'campus_services'
  | 'font'
  | 'icons'
  | 'notifications'
  | 'storage'
  | 'server'
  | 'guide'
  | 'about';

export interface AppSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsInitialTab;
}

type SettingsView =
  | 'root'
  | 'appearance'
  | 'home_layout'
  | 'bottom_nav'
  | 'campus_services'
  | 'notifications'
  | 'storage'
  | 'about'
  | 'server';

const VIEW_TITLES: Record<SettingsView, string> = {
  root: 'Ayarlar',
  appearance: 'Görünüm',
  home_layout: 'Ana Sayfa Düzeni',
  bottom_nav: 'Alt Bar Menüsü',
  campus_services: 'Tüm Servisler Menüsü',
  notifications: 'Bildirimler',
  storage: 'Veri ve Depolama',
  about: 'Uygulama Hakkında',
  server: 'Gelişmiş Sunucu Ayarı',
};

function mapInitialTabToView(tab?: SettingsInitialTab): {
  view: SettingsView;
  homeSubTab: HomeLayoutSubTab;
} {
  switch (tab) {
    case 'theme':
    case 'font':
    case 'icons':
    case 'appearance':
      return { view: 'appearance', homeSubTab: 'quick_services' };
    case 'quick_services':
    case 'home_layout':
      return { view: 'home_layout', homeSubTab: 'quick_services' };
    case 'widgets':
      return { view: 'home_layout', homeSubTab: 'widgets' };
    case 'bottom_nav':
      return { view: 'bottom_nav', homeSubTab: 'quick_services' };
    case 'campus_services':
      return { view: 'campus_services', homeSubTab: 'quick_services' };
    case 'notifications':
      return { view: 'notifications', homeSubTab: 'quick_services' };
    case 'storage':
      return { view: 'storage', homeSubTab: 'quick_services' };
    case 'server':
      return { view: 'server', homeSubTab: 'quick_services' };
    case 'about':
      return { view: 'about', homeSubTab: 'quick_services' };
    case 'root':
    case 'guide':
    default:
      return { view: 'root', homeSubTab: 'quick_services' };
  }
}

export default function AppSettingsModal({
  isOpen,
  onClose,
  initialTab = 'root',
}: AppSettingsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [activeView, setActiveView] = useState<SettingsView>(() =>
    mapInitialTabToView(initialTab).view
  );
  const [homeSubTab, setHomeSubTab] = useState<HomeLayoutSubTab>(() =>
    mapInitialTabToView(initialTab).homeSubTab
  );

  // Appearance state
  const { theme, palette, setTheme, toggleTheme, setPalette, palettes } = useTheme();
  const [selectedFont, setSelectedFont] = useState<FontThemeId>(() => getStoredFontTheme());
  const [selectedIconPack, setSelectedIconPack] = useIconPack();

  // Home & Navigation layout state
  const [widgetConfigs, setWidgetConfigs] = useState<WidgetConfig[]>(() =>
    getHomeWidgetConfigs()
  );
  const [quickServiceConfigs, setQuickServiceConfigs] = useState<QuickServiceConfig[]>(
    () => getQuickServicesConfigs()
  );
  const [bottomNavConfigs, setBottomNavConfigs] = useState<BottomNavItemConfig[]>(() =>
    getBottomNavConfigs()
  );
  const [campusServiceConfigs, setCampusServiceConfigs] = useState<CampusServiceConfig[]>(
    () => getCampusServicesConfigs()
  );

  // Storage & Server state
  const [quotaInfo, setQuotaInfo] = useState<StorageQuotaInfo | null>(null);
  const [isServerUnlocked, setIsServerUnlocked] = useState(false);

  // Notification summary refresh tick
  const [notifTick, setNotifTick] = useState(0);

  const loadQuota = useCallback(async () => {
    try {
      const info = await getStorageQuotaInfo();
      setQuotaInfo(info);
    } catch {
      // ignore quota estimation errors
    }
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useModalScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const mapped = mapInitialTabToView(initialTab);
    setActiveView(mapped.view);
    setHomeSubTab(mapped.homeSubTab);
    setSelectedFont(getStoredFontTheme());
    setWidgetConfigs(getHomeWidgetConfigs());
    setQuickServiceConfigs(getQuickServicesConfigs());
    setBottomNavConfigs(getBottomNavConfigs());
    setCampusServiceConfigs(getCampusServicesConfigs());
    setNotifTick((t) => t + 1);
    loadQuota();
  }, [isOpen, initialTab, loadQuota]);

  // Keep open settings dialog live-synced if preferences recover from IndexedDB or update externally
  useEffect(() => {
    if (!isOpen) return;
    const syncFont = () => setSelectedFont(getStoredFontTheme());
    window.addEventListener(FONT_CHANGED_EVENT, syncFont);
    return () => {
      window.removeEventListener(FONT_CHANGED_EVENT, syncFont);
    };
  }, [isOpen]);

  // Step-back on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeView !== 'root') {
          setActiveView('root');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeView, onClose]);

  // Live concise subtitles for Root Hub
  const appearanceSummary = useMemo(() => {
    const paletteName = palettes.find((p) => p.id === palette)?.name || 'K7AÜ';
    const fontName = FONT_THEMES.find((f) => f.id === selectedFont)?.name || 'Modern Kampüs';
    const packName = ICON_PACKS.find((i) => i.id === selectedIconPack)?.name || 'Lucide';
    return `${paletteName} · ${fontName} · ${packName}`;
  }, [palette, palettes, selectedFont, selectedIconPack]);

  const homeLayoutSummary = useMemo(() => {
    const shortcuts = quickServiceConfigs.filter((s) => s.visible).length;
    const widgets = widgetConfigs.filter((w) => w.visible).length;
    return `${shortcuts} kısayol · ${widgets} bölüm aktif`;
  }, [quickServiceConfigs, widgetConfigs]);

  const bottomNavSummary = useMemo(() => {
    const active = bottomNavConfigs.filter((item) => item.visible);
    const preview = active
      .slice(0, 3)
      .map((item) => item.label)
      .join(', ');
    return `${active.length}/${BOTTOM_NAV_MAX_VISIBLE} sekme · ${preview}${active.length > 3 ? '…' : ''}`;
  }, [bottomNavConfigs]);

  const campusServicesSummary = useMemo(() => {
    const activeCount = campusServiceConfigs.filter((s) => s.visible).length;
    return `${activeCount}/${campusServiceConfigs.length} servis aktif · Kampüs sıralaması`;
  }, [campusServiceConfigs]);

  const notificationsSummary = useMemo(() => {
    void notifTick;
    const meal = getMealNotificationConfig();
    const sched = getNotificationConfig();
    const lib = getLibraryNotificationConfig();
    const parts: string[] = [];
    if (meal.enabled) parts.push(`Yemek ${meal.primaryTime}`);
    if (sched.enabled) {
      const mins = sched.notifyAt10Min ? '10 dk' : sched.notifyAt5Min ? '5 dk' : 'Açık';
      parts.push(`Ders ${mins}`);
    }
    if (lib.enabled) parts.push(`Kütüphane ${lib.reminderTime}`);
    return parts.length > 0 ? parts.join(' · ') : 'Tüm bildirimler kapalı';
  }, [notifTick]);

  const storageSummary = useMemo(() => {
    if (!quotaInfo) return 'Yerel yedekleme ve cihaz içi depolama';
    const totalRecords =
      quotaInfo.courseCount +
      quotaInfo.examCount +
      quotaInfo.noteCount +
      quotaInfo.attendanceCount;
    return `Yedekleme · ${totalRecords} kayıt · ${quotaInfo.usageFormatted}`;
  }, [quotaInfo]);

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  const isSubView = activeView !== 'root';

  const modalMarkup = (
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-0 sm:p-5 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={VIEW_TITLES[activeView]}
    >
      {/* Dimming Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        onClick={onClose}
        className="fixed inset-0 bg-stone-950/60 dark:bg-black/75 backdrop-blur-[2px]"
      />

      {/* Responsive Mobile Bottom Sheet / Desktop Centered Dialog */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full sm:max-w-lg bg-[#f6f5f2] dark:bg-[#0e1526] rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-stone-200/90 dark:border-white/10 overflow-hidden z-10 flex flex-col max-h-[90vh] sm:max-h-[85vh] modal-gpu-layer"
      >
        {/* Mobile grab affordance */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 bg-white/80 dark:bg-[#131c31]/90 shrink-0">
          <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-white/20" />
        </div>

        {/* Clean Single-Row Top Bar */}
        <header className="h-14 px-3 sm:px-4 border-b border-stone-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#131c31]/90 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 min-w-0">
            {isSubView && (
              <button
                type="button"
                onClick={() => setActiveView('root')}
                className="min-h-[44px] min-w-[44px] -ml-1 px-2 rounded-xl flex items-center justify-center gap-1 text-[var(--brand-fg)] hover:bg-stone-100 dark:hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
                aria-label="Ayarlara geri dön"
              >
                <ArrowLeft className="w-5 h-5" />
                <span className="text-xs font-semibold hidden sm:inline">Ayarlar</span>
              </button>
            )}
            <h3
              className={`font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white truncate ${
                isSubView ? '' : 'pl-2'
              }`}
            >
              {VIEW_TITLES[activeView]}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Ayarları kapat"
            title="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeView}
              initial={{ opacity: 0, x: isSubView ? 14 : -14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isSubView ? -10 : 10 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
            >
              {activeView === 'root' && (
                <div className="space-y-6">
                  {/* Group 1: Personalization */}
                  <SettingsSection title="Kişiselleştirme">
                    <SettingsRow
                      icon={
                        theme === 'dark' ? (
                          <MoonStar className="w-4.5 h-4.5" />
                        ) : (
                          <SunMedium className="w-4.5 h-4.5" />
                        )
                      }
                      title="Koyu Mod"
                      subtitle={theme === 'dark' ? 'Koyu görünüm aktif' : 'Açık görünüm aktif'}
                      onClick={toggleTheme}
                      trailing={
                        <SettingsToggle
                          checked={theme === 'dark'}
                          onChange={toggleTheme}
                          ariaLabel="Koyu modu aç veya kapat"
                        />
                      }
                    />
                    <SettingsRow
                      icon={<Palette className="w-4.5 h-4.5" />}
                      title="Görünüm"
                      subtitle={appearanceSummary}
                      onClick={() => setActiveView('appearance')}
                      showChevron
                    />
                    <SettingsRow
                      icon={<LayoutGrid className="w-4.5 h-4.5" />}
                      title="Ana Sayfa Düzeni"
                      subtitle={homeLayoutSummary}
                      onClick={() => {
                        setHomeSubTab('quick_services');
                        setActiveView('home_layout');
                      }}
                      showChevron
                    />
                    <SettingsRow
                      icon={<Smartphone className="w-4.5 h-4.5" />}
                      title="Alt Bar Menüsü"
                      subtitle={bottomNavSummary}
                      onClick={() => setActiveView('bottom_nav')}
                      showChevron
                    />
                    <SettingsRow
                      icon={<Layers className="w-4.5 h-4.5" />}
                      title="Tüm Servisler Menüsü"
                      subtitle={campusServicesSummary}
                      onClick={() => setActiveView('campus_services')}
                      showChevron
                    />
                  </SettingsSection>

                  {/* Group 2: Notifications & Data */}
                  <SettingsSection title="Bildirimler ve Veri">
                    <SettingsRow
                      icon={<Bell className="w-4.5 h-4.5" />}
                      title="Bildirimler"
                      subtitle={notificationsSummary}
                      onClick={() => setActiveView('notifications')}
                      showChevron
                    />
                    <SettingsRow
                      icon={<Database className="w-4.5 h-4.5" />}
                      title="Veri ve Depolama"
                      subtitle={storageSummary}
                      onClick={() => setActiveView('storage')}
                      showChevron
                    />
                  </SettingsSection>

                  {/* Group 3: Help, About & Quiet Advanced Entry */}
                  <SettingsSection title="Yardım ve Bilgi">
                    <SettingsRow
                      icon={<HelpCircle className="w-4.5 h-4.5" />}
                      title="Karşılama Rehberi"
                      subtitle="Uygulama özelliklerini tekrar incele"
                      onClick={() => {
                        onClose();
                        window.dispatchEvent(new CustomEvent('k7_open_welcome_guide'));
                      }}
                      showChevron
                    />
                    <SettingsRow
                      icon={<Info className="w-4.5 h-4.5" />}
                      title="Uygulama Hakkında"
                      subtitle="Geliştirici beyanı, gizlilik ve iletişim"
                      onClick={() => setActiveView('about')}
                      showChevron
                    />
                    <SettingsRow
                      icon={
                        isServerUnlocked ? (
                          <Unlock className="w-4 h-4" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )
                      }
                      title="Gelişmiş Sunucu Ayarı"
                      subtitle={isServerUnlocked ? 'Yönetici erişimi açık' : 'Yönetici erişimi'}
                      onClick={() => setActiveView('server')}
                      showChevron
                      muted
                    />
                  </SettingsSection>
                </div>
              )}

              {activeView === 'appearance' && (
                <AppearanceView
                  theme={theme}
                  setTheme={setTheme}
                  palette={palette}
                  palettes={palettes}
                  setPalette={setPalette}
                  selectedFont={selectedFont}
                  onSelectFont={setSelectedFont}
                  selectedIconPack={selectedIconPack}
                  onSelectIconPack={setSelectedIconPack}
                />
              )}

              {activeView === 'home_layout' && (
                <HomeLayoutView
                  initialSubTab={homeSubTab}
                  quickServiceConfigs={quickServiceConfigs}
                  setQuickServiceConfigs={setQuickServiceConfigs}
                  widgetConfigs={widgetConfigs}
                  setWidgetConfigs={setWidgetConfigs}
                />
              )}

              {activeView === 'bottom_nav' && (
                <BottomNavLayoutView
                  bottomNavConfigs={bottomNavConfigs}
                  setBottomNavConfigs={setBottomNavConfigs}
                />
              )}

              {activeView === 'campus_services' && (
                <CampusServicesLayoutView
                  campusServiceConfigs={campusServiceConfigs}
                  setCampusServiceConfigs={setCampusServiceConfigs}
                />
              )}

              {activeView === 'notifications' && (
                <NotificationsView onConfigChange={() => setNotifTick((t) => t + 1)} />
              )}

              {activeView === 'storage' && (
                <StorageView
                  quotaInfo={quotaInfo}
                  onRefreshQuota={loadQuota}
                  onDataRestored={() => {
                    setSelectedFont(getStoredFontTheme());
                    setWidgetConfigs(getHomeWidgetConfigs());
                    setQuickServiceConfigs(getQuickServicesConfigs());
                    setBottomNavConfigs(getBottomNavConfigs());
                    setCampusServiceConfigs(getCampusServicesConfigs());
                    setNotifTick((t) => t + 1);
                  }}
                />
              )}

              {activeView === 'about' && (
                <div className="space-y-4">
                  <AboutContent isModal={false} />
                </div>
              )}

              {activeView === 'server' && (
                <ServerView
                  isUnlocked={isServerUnlocked}
                  setIsUnlocked={setIsServerUnlocked}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );

  return createPortal(modalMarkup, document.body);
}
