import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import AdaptiveIcon, {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  School,
  User,
  X,
} from '../components/icons/AdaptiveIcon';
import LoadingState from '../components/LoadingState';
import {
  ACADEMY_DATA_CHANGED_EVENT,
  AcademicProfile,
  getAcademicCvData,
  getAcademicProfile,
  getAcademyGroupState,
  getMeetingMinutes,
  getOfficeCardProfile,
  getOutcomeMatrices,
  getSectionCourses,
  getThesisAdvisees,
  hasAcademicCvContent,
  hasAcademicProfileData,
} from '../lib/academyStorage';
import {
  calculateIncentiveReport,
  getIncentiveCalculatorState,
} from '../lib/academyIncentiveStorage';
import { cn } from '../lib/utils';

const AcademicProfileTab = lazy(() => import('../components/academy/AcademicProfileTab'));
const AcademicCvTab = lazy(() => import('../components/academy/AcademicCvTab'));
const AcademicIncentiveTab = lazy(() => import('../components/academy/AcademicIncentiveTab'));
const SectionProgressTab = lazy(() => import('../components/academy/SectionProgressTab'));
const SyllabusBookletTab = lazy(() => import('../components/academy/SyllabusBookletTab'));
const OutcomeMatrixTab = lazy(() => import('../components/academy/OutcomeMatrixTab'));
const GroupGeneratorTab = lazy(() => import('../components/academy/GroupGeneratorTab'));
const ThesisBoardTab = lazy(() => import('../components/academy/ThesisBoardTab'));
const MeetingMinutesTab = lazy(() => import('../components/academy/MeetingMinutesTab'));
const OfficePosterTab = lazy(() => import('../components/academy/OfficePosterTab'));

export type AcademyTabKey =
  | 'profile'
  | 'cv'
  | 'incentive'
  | 'progress'
  | 'syllabus'
  | 'matrix'
  | 'groups'
  | 'thesis'
  | 'minutes'
  | 'office';

interface AcademyModuleItem {
  key: AcademyTabKey;
  label: string;
  description: string;
  iconName: string;
  group: 'courses' | 'advising' | 'identity';
  iconBgClass: string;
}

const ACADEMY_MODULES: AcademyModuleItem[] = [
  {
    key: 'progress',
    label: 'Sınıf ve Ders Takibi',
    description: 'Hazırlık, 1–6. sınıf ve lisansüstü derslerin haftalık ilerlemesi ve notları.',
    iconName: 'CheckSquare',
    group: 'courses',
    iconBgClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  {
    key: 'syllabus',
    label: 'İzlence ve Föy Kitapçığı',
    description: 'Bologna bağlantılı A4 PDF ders izlencesi ve haftalık ders föyleri.',
    iconName: 'FileText',
    group: 'courses',
    iconBgClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  {
    key: 'matrix',
    label: 'ÖÇ–Soru Matrisi',
    description: 'Sınav sorularını öğrenme çıktıları ve Bloom düzeyiyle eşleştirin.',
    iconName: 'Target',
    group: 'courses',
    iconBgClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  {
    key: 'thesis',
    label: 'Tez Panosu',
    description: 'Lisans bitirme, yüksek lisans ve doktora danışmanlık aşamaları.',
    iconName: 'BookOpen',
    group: 'advising',
    iconBgClass: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  },
  {
    key: 'groups',
    label: 'Grup ve Sunum Kurası',
    description: 'Rastgele proje grupları ve zaman dilimli sunum sırası oluşturun.',
    iconName: 'Users',
    group: 'advising',
    iconBgClass: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
  },
  {
    key: 'minutes',
    label: 'Toplantı Tutanağı',
    description: 'Bölüm kurulu ve komisyon kararları için imza bloklu A4 PDF tutanak.',
    iconName: 'FileCheck',
    group: 'advising',
    iconBgClass: 'bg-orange-500/12 text-orange-700 dark:text-orange-300',
  },
  {
    key: 'profile',
    label: 'Akademik Profilim',
    description: 'Ünvan, 1:1 fotoğraf, iletişim ve popüler akademik profil bağlantıları.',
    iconName: 'User',
    group: 'identity',
    iconBgClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  {
    key: 'cv',
    label: 'Akademik Özgeçmiş (CV)',
    description: 'Eğitim, görev, yayın ve projelerinizle çok sayfalı A4 PDF ve PNG CV hazırlayın.',
    iconName: 'GraduationCap',
    group: 'identity',
    iconBgClass: 'bg-purple-500/12 text-purple-700 dark:text-purple-300',
  },
  {
    key: 'incentive',
    label: 'Akademik Teşvik Hesaplayıcı',
    description: 'YÖK Tablo 1–4 katsayılarıyla yıllık teşvik puanı ön hesabı ve A4 PDF rapor.',
    iconName: 'Calculator',
    group: 'identity',
    iconBgClass: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300',
  },
  {
    key: 'office',
    label: 'Ofis Afişi ve Kartvizit',
    description: 'A4 yazdırılabilir kapı afişi ve paylaşılabilir dijital kartvizit.',
    iconName: 'CreditCard',
    group: 'identity',
    iconBgClass: 'bg-stone-500/12 text-stone-700 dark:text-stone-300',
  },
];

const MODULE_GROUPS: Array<{
  id: 'courses' | 'advising' | 'identity';
  title: string;
  subtitle: string;
}> = [
  {
    id: 'courses',
    title: 'Ders ve Müfredat Yönetimi',
    subtitle: 'Sınıf düzeyine göre ders takibi, izlence, föy kitapçığı ve sınav matrisi',
  },
  {
    id: 'advising',
    title: 'Danışmanlık, Grup ve Kurul',
    subtitle: 'Tez süreçleri, proje grupları, sunum sırası ve bölüm/komisyon tutanakları',
  },
  {
    id: 'identity',
    title: 'Akademik Kimlik ve Ofis',
    subtitle: 'Profil bilgileriniz tüm PDF çıktıları ve kapı afişiyle otomatik eşleşir',
  },
];

function parseTabParam(raw: string | null): AcademyTabKey | null {
  if (
    raw === 'profile' ||
    raw === 'cv' ||
    raw === 'incentive' ||
    raw === 'progress' ||
    raw === 'syllabus' ||
    raw === 'matrix' ||
    raw === 'groups' ||
    raw === 'thesis' ||
    raw === 'minutes' ||
    raw === 'office'
  ) {
    return raw;
  }
  return null;
}

interface HubSummaryMetrics {
  courseCount: number;
  authoredSheetCount: number;
  matrixCount: number;
  thesisCount: number;
  groupItemCount: number;
  minutesCount: number;
  officeSlotCount: number;
  hasProfile: boolean;
  cvEntryCount: number;
  hasCv: boolean;
  incentiveScore: number;
  incentiveEntryCount: number;
}

function readHubSummaryMetrics(profile: AcademicProfile): HubSummaryMetrics {
  const courses = getSectionCourses();
  let authoredSheetCount = 0;
  courses.forEach((course) => {
    if (!course.weeklySheets) return;
    Object.values(course.weeklySheets).forEach((sheet) => {
      if (
        sheet &&
        (sheet.summary.trim() ||
          sheet.keyConcepts.trim() ||
          sheet.classExamples.trim() ||
          sheet.readings.trim() ||
          sheet.homework.trim())
      ) {
        authoredSheetCount += 1;
      }
    });
  });

  const matrices = getOutcomeMatrices();
  const theses = getThesisAdvisees();
  const groupState = getAcademyGroupState();
  const minutes = getMeetingMinutes();
  const office = getOfficeCardProfile();
  const cv = getAcademicCvData();
  const cvEntryCount =
    cv.education.length +
    cv.experience.length +
    cv.publications.length +
    cv.projects.length +
    cv.coursesTaught.length +
    cv.awards.length;
  const incentiveState = getIncentiveCalculatorState(profile);
  const incentiveReport = calculateIncentiveReport(incentiveState, profile);

  return {
    courseCount: courses.length,
    authoredSheetCount,
    matrixCount: matrices.length,
    thesisCount: theses.length,
    groupItemCount:
      groupState.mode === 'groups' ? groupState.groups.length : groupState.orderList.length,
    minutesCount: minutes.length,
    officeSlotCount: office.hours.length,
    hasProfile: hasAcademicProfileData(profile),
    cvEntryCount,
    hasCv: hasAcademicCvContent(cv),
    incentiveScore: incentiveReport.cappedTotal,
    incentiveEntryCount: incentiveState.entries.length,
  };
}

export default function AcademyPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<AcademyTabKey | null>(() =>
    parseTabParam(searchParams.get('tab'))
  );
  const [profile, setProfile] = useState<AcademicProfile>(() => getAcademicProfile());
  const [metrics, setMetrics] = useState<HubSummaryMetrics>(() =>
    readHubSummaryMetrics(getAcademicProfile())
  );
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );
  const switcherTriggerRef = useRef<HTMLButtonElement | null>(null);
  const switcherMenuRef = useRef<HTMLDivElement | null>(null);
  const courseParam = searchParams.get('course');

  useEffect(() => {
    setActiveTab(parseTabParam(searchParams.get('tab')));
    setSwitcherOpen(false);
  }, [searchParams]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const sync = () => {
      const nextProfile = getAcademicProfile();
      setProfile(nextProfile);
      setMetrics(readHubSummaryMetrics(nextProfile));
    };
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!switcherOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideTrigger = switcherTriggerRef.current?.contains(target);
      const insideMenu = switcherMenuRef.current?.contains(target);
      if (!insideTrigger && !insideMenu) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwitcherOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [switcherOpen]);

  useEffect(() => {
    if (!switcherOpen || !isMobileViewport) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [switcherOpen, isMobileViewport]);

  const handleSelectTab = (tab: AcademyTabKey, courseIdOverride?: string) => {
    setActiveTab(tab);
    setSwitcherOpen(false);
    const targetCourse = courseIdOverride || courseParam;
    if (targetCourse && (tab === 'progress' || tab === 'syllabus' || tab === 'matrix')) {
      setSearchParams({ tab, course: targetCourse }, { replace: true });
      return;
    }
    setSearchParams({ tab }, { replace: true });
  };

  const handleReturnToHub = () => {
    setActiveTab(null);
    setSwitcherOpen(false);
    setSearchParams({}, { replace: true });
  };

  // Synchronize global header back button with Akademi sub-modules & module switcher
  useEffect(() => {
    const handleHeaderBack = (e: Event) => {
      if (switcherOpen) {
        e.preventDefault();
        setSwitcherOpen(false);
      } else if (activeTab !== null) {
        e.preventDefault();
        handleReturnToHub();
      }
    };
    window.addEventListener('k7_header_back', handleHeaderBack);
    return () => window.removeEventListener('k7_header_back', handleHeaderBack);
  }, [switcherOpen, activeTab]);

  const activeModule = useMemo(
    () => (activeTab ? ACADEMY_MODULES.find((m) => m.key === activeTab) || null : null),
    [activeTab]
  );

  const getModuleMetaLine = (key: AcademyTabKey): string => {
    switch (key) {
      case 'progress':
        return metrics.courseCount > 0 ? `${metrics.courseCount} ders kayıtlı` : 'Henüz ders yok';
      case 'syllabus':
        return metrics.authoredSheetCount > 0
          ? `${metrics.authoredSheetCount} ders föyü hazır`
          : 'A4 PDF izlence & kitapçık';
      case 'matrix':
        return metrics.matrixCount > 0
          ? `${metrics.matrixCount} sınav matrisi`
          : 'PDF / PNG çıktı hazır';
      case 'thesis':
        return metrics.thesisCount > 0 ? `${metrics.thesisCount} öğrenci takipte` : 'Danışmanlık panosu';
      case 'groups':
        return metrics.groupItemCount > 0
          ? `${metrics.groupItemCount} kayıtlı kura`
          : 'Grup & sunum sırası';
      case 'minutes':
        return metrics.minutesCount > 0
          ? `${metrics.minutesCount} tutanak · A4 PDF & EBYS`
          : 'Kurul / komisyon tutanağı';
      case 'profile':
        return metrics.hasProfile ? 'Profil tanımlı · Otomatik eşleşir' : 'Bilgilerinizi ekleyin';
      case 'cv':
        return metrics.hasCv
          ? `${metrics.cvEntryCount} akademik kayıt · PDF & PNG hazır`
          : 'A4 PDF & PNG özgeçmiş';
      case 'incentive':
        return metrics.incentiveEntryCount > 0
          ? `${metrics.incentiveScore.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} / 100 puan · ${metrics.incentiveEntryCount} faaliyet`
          : '30 baraj · 100 tavan · A4 PDF';
      case 'office':
        return metrics.officeSlotCount > 0
          ? `${metrics.officeSlotCount} ofis saati dilimi`
          : 'A4 afiş & dijital kartvizit';
    }
  };

  /* =========================================================================
   * VIEW 1: AKADEMİ MODÜL DİZİNİ (HUB) — Tüm 7 modül tek bakışta, kaydırmasız
   * ========================================================================= */
  if (!activeTab || !activeModule) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="space-y-6 max-w-6xl mx-auto pb-10"
      >
        {/* Top utility row */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors border border-stone-200 dark:border-white/10 active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
            <span>Ana Sayfaya Dön</span>
          </button>

          <span className="text-xs text-stone-500 dark:text-white/55">
            Tüm veriler yalnızca cihazınızda saklanır
          </span>
        </div>

        {/* Compact Header with Live Academic Profile Access */}
        <div className="rounded-2xl bg-gradient-to-r from-[#1d3540] via-[#264653] to-[#345966] p-5 sm:p-6 text-white relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-200 mb-1.5">
                <School className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Akademisyen Çalışma Alanı</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-balance">
                Akademi
              </h1>
              <p className="text-white/80 text-sm mt-1.5 leading-relaxed">
                Ders takibi, Bologna izlence ve föy kitapçığı, sınav matrisi, tez danışmanlığı ve ofis araçlarını aşağıdan doğrudan seçin.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleSelectTab('profile')}
              className="flex items-center gap-3 p-3 pr-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors text-left shrink-0 cursor-pointer max-w-full md:max-w-[300px]"
            >
              <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                {profile.photoDataUrl ? (
                  <img
                    src={profile.photoDataUrl}
                    alt={profile.fullName || 'Akademisyen fotoğrafı'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-5 h-5 text-white/85" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                {metrics.hasProfile ? (
                  <>
                    <p className="text-[11px] font-semibold text-amber-200/95 truncate">
                      {profile.title}
                    </p>
                    <p className="text-sm font-display font-bold text-white truncate">
                      {profile.fullName || 'Akademik Profilim'}
                    </p>
                    {(profile.adminRole || profile.department) && (
                      <p className="text-[11px] text-white/75 truncate">
                        {profile.adminRole || profile.department}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm font-display font-bold text-white truncate">
                      Akademik Profil Oluştur
                    </p>
                    <p className="text-[11px] text-white/75 truncate">
                      PDF ve ofis afişine otomatik yansır
                    </p>
                  </>
                )}
              </div>
              <ChevronRight className="w-4 h-4 text-white/65 shrink-0" />
            </button>
          </div>
        </div>

        {/* Grouped Module Directory — All 7 tools visible with zero horizontal scrolling */}
        <div className="space-y-7">
          {MODULE_GROUPS.map((group) => {
            const items = ACADEMY_MODULES.filter((m) => m.group === group.id);
            return (
              <section key={group.id} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-[#e6e2d6] dark:border-white/10 pb-2">
                  <h2 className="text-base sm:text-lg font-display font-bold text-stone-900 dark:text-white">
                    {group.title}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-white/55">{group.subtitle}</p>
                </div>

                <div
                  className={cn(
                    'grid gap-3.5',
                    items.length === 3
                      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                      : 'grid-cols-1 sm:grid-cols-2'
                  )}
                >
                  {items.map((mod) => (
                    <button
                      key={mod.key}
                      type="button"
                      onClick={() => handleSelectTab(mod.key)}
                      className="group text-left rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 hover:border-[var(--brand-fg)]/60 p-4 sm:p-5 transition-all duration-150 active:scale-[0.99] cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className={cn(
                            'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105',
                            mod.iconBgClass
                          )}
                        >
                          <AdaptiveIcon name={mod.iconName} className="w-5 h-5" strokeWidth={1.8} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white group-hover:text-[var(--brand-fg)] transition-colors">
                            {mod.label}
                          </h3>
                          <p className="text-xs text-stone-500 dark:text-white/65 mt-1 leading-relaxed">
                            {mod.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-[#e6e2d6]/70 dark:border-white/10 text-xs">
                        <span className="font-medium text-stone-500 dark:text-white/60 tabular-nums">
                          {getModuleMetaLine(mod.key)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--brand-fg)]">
                          <span>Aç</span>
                          <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </motion.div>
    );
  }

  /* =========================================================================
   * VIEW 2: FOCUSED MODULE WORKSPACE — Compact Top Bar + All-Visible Switcher
   * ========================================================================= */
  return (
    <motion.div
      key={activeTab}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="space-y-5 max-w-6xl mx-auto pb-10"
    >
      {/* Compact Workspace Navigation Bar */}
      <div className="relative z-20 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5 sm:gap-3 flex-wrap">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={handleReturnToHub}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white/85 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
            <span>Akademi Araçları</span>
          </button>

          <span className="text-stone-300 dark:text-white/25 select-none hidden sm:inline">/</span>

          <div className="flex items-center gap-2 min-w-0">
            <div
              className={cn(
                'w-7 h-7 rounded-lg hidden sm:flex items-center justify-center shrink-0',
                activeModule.iconBgClass
              )}
            >
              <AdaptiveIcon name={activeModule.iconName} className="w-4 h-4" strokeWidth={1.9} />
            </div>
            <span className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white truncate">
              {activeModule.label}
            </span>
          </div>
        </div>

        {/* All-in-one Quick Module Switcher Trigger */}
        <button
          ref={switcherTriggerRef}
          type="button"
          onClick={() => setSwitcherOpen((open) => !open)}
          aria-expanded={switcherOpen}
          aria-haspopup="menu"
          className={cn(
            'inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
            switcherOpen
              ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
              : 'bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/85 border-[#e6e2d6] dark:border-white/15 hover:border-[var(--brand-fg)]/50'
          )}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Araç Değiştir</span>
          <ChevronDown
            className={cn(
              'w-3.5 h-3.5 transition-transform duration-150',
              switcherOpen && 'rotate-180'
            )}
          />
        </button>

        {/* Desktop & Tablet Dropdown — anchored to full navigation bar width so it never overflows */}
        {switcherOpen && !isMobileViewport && (
          <div
            ref={switcherMenuRef}
            role="menu"
            className="absolute right-0 top-full mt-2 w-[min(100%,540px)] max-h-[min(70dvh,calc(100dvh-11rem))] flex flex-col rounded-2xl bg-[#fcfbf9] dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 shadow-xl p-3.5 z-50 gap-3"
          >
            <div className="flex items-center justify-between px-1 pb-2 border-b border-[#e6e2d6] dark:border-white/10 shrink-0">
              <span className="text-xs font-bold text-stone-800 dark:text-white">
                Tüm Akademi Modülleri
              </span>
              <button
                type="button"
                onClick={handleReturnToHub}
                className="text-xs font-semibold text-[var(--brand-fg)] hover:underline cursor-pointer"
              >
                Ana Dizin
              </button>
            </div>

            <div className="flex-1 min-h-0 space-y-3 overflow-y-auto overscroll-contain pr-0.5">
              {MODULE_GROUPS.map((group) => {
                const groupItems = ACADEMY_MODULES.filter((m) => m.group === group.id);
                return (
                  <div key={group.id} className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-stone-400 dark:text-white/45 px-1">
                      {group.title}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {groupItems.map((mod) => {
                        const isCurrent = mod.key === activeTab;
                        return (
                          <button
                            key={mod.key}
                            type="button"
                            role="menuitem"
                            onClick={() => handleSelectTab(mod.key)}
                            className={cn(
                              'flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-colors cursor-pointer border',
                              isCurrent
                                ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-soft-border)] text-[var(--brand-fg)]'
                                : 'bg-white dark:bg-[#264653] border-[#e6e2d6]/80 dark:border-white/10 text-stone-800 dark:text-white/90 hover:border-[var(--brand-fg)]/45'
                            )}
                          >
                            <div
                              className={cn(
                                'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                                mod.iconBgClass
                              )}
                            >
                              <AdaptiveIcon
                                name={mod.iconName}
                                className="w-4 h-4"
                                strokeWidth={1.85}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold truncate">{mod.label}</p>
                              <p className="text-[11px] text-stone-500 dark:text-white/55 truncate tabular-nums">
                                {getModuleMetaLine(mod.key)}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet Portal — stays strictly inside viewport on all small screens */}
      {switcherOpen &&
        isMobileViewport &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-black/45 backdrop-blur-[2px]"
            onClick={() => setSwitcherOpen(false)}
          >
            <div
              ref={switcherMenuRef}
              role="menu"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[540px] max-h-[82dvh] flex flex-col rounded-2xl bg-[#fcfbf9] dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 shadow-2xl p-3.5 gap-3"
            >
              <div className="flex items-center justify-between gap-2 px-1 pb-2.5 border-b border-[#e6e2d6] dark:border-white/10 shrink-0">
                <span className="text-sm font-display font-bold text-stone-800 dark:text-white">
                  Tüm Akademi Modülleri
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReturnToHub}
                    className="text-xs font-semibold text-[var(--brand-fg)] hover:underline cursor-pointer px-1.5 py-1"
                  >
                    Ana Dizin
                  </button>
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen(false)}
                    aria-label="Menüyü kapat"
                    className="w-8 h-8 rounded-lg flex items-center justify-center bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/80 hover:bg-stone-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 space-y-3 overflow-y-auto overscroll-contain pr-0.5">
                {MODULE_GROUPS.map((group) => {
                  const groupItems = ACADEMY_MODULES.filter((m) => m.group === group.id);
                  return (
                    <div key={group.id} className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-stone-400 dark:text-white/45 px-1">
                        {group.title}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {groupItems.map((mod) => {
                          const isCurrent = mod.key === activeTab;
                          return (
                            <button
                              key={mod.key}
                              type="button"
                              role="menuitem"
                              onClick={() => handleSelectTab(mod.key)}
                              className={cn(
                                'flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-colors cursor-pointer border',
                                isCurrent
                                  ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-soft-border)] text-[var(--brand-fg)]'
                                  : 'bg-white dark:bg-[#264653] border-[#e6e2d6]/80 dark:border-white/10 text-stone-800 dark:text-white/90 hover:border-[var(--brand-fg)]/45'
                              )}
                            >
                              <div
                                className={cn(
                                  'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                                  mod.iconBgClass
                                )}
                              >
                                <AdaptiveIcon
                                  name={mod.iconName}
                                  className="w-4 h-4"
                                  strokeWidth={1.85}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold truncate">{mod.label}</p>
                                <p className="text-[11px] text-stone-500 dark:text-white/55 truncate tabular-nums">
                                  {getModuleMetaLine(mod.key)}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Active Tool Workspace */}
      <Suspense fallback={<LoadingState message="Araç hazırlanıyor..." minHeight="min-h-[240px]" />}>
        {activeTab === 'profile' && (
          <AcademicProfileTab
            onOpenOfficeCard={() => handleSelectTab('office')}
            onOpenCv={() => handleSelectTab('cv')}
          />
        )}
        {activeTab === 'cv' && (
          <AcademicCvTab onOpenProfile={() => handleSelectTab('profile')} />
        )}
        {activeTab === 'incentive' && (
          <AcademicIncentiveTab
            onOpenProfile={() => handleSelectTab('profile')}
            onOpenCv={() => handleSelectTab('cv')}
          />
        )}
        {activeTab === 'progress' && (
          <SectionProgressTab
            initialCourseId={courseParam}
            onOpenSyllabus={(courseId) => handleSelectTab('syllabus', courseId)}
            onOpenMatrix={(courseId) => handleSelectTab('matrix', courseId)}
          />
        )}
        {activeTab === 'syllabus' && <SyllabusBookletTab initialCourseId={courseParam} />}
        {activeTab === 'matrix' && <OutcomeMatrixTab initialCourseId={courseParam} />}
        {activeTab === 'groups' && <GroupGeneratorTab />}
        {activeTab === 'thesis' && <ThesisBoardTab />}
        {activeTab === 'minutes' && (
          <MeetingMinutesTab onOpenProfile={() => handleSelectTab('profile')} />
        )}
        {activeTab === 'office' && (
          <OfficePosterTab onOpenProfile={() => handleSelectTab('profile')} />
        )}
      </Suspense>
    </motion.div>
  );
}
