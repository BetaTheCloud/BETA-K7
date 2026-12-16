import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileDown,
  FileText,
  GraduationCap,
  ImageDown,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
} from '../icons/AdaptiveIcon';
import { Switch } from '../liquid-glass/controls/Switch';
import {
  ACADEMY_DATA_CHANGED_EVENT,
  ACADEMIC_TITLES,
  AcademicCvData,
  AcademicProfile,
  CvCourseLevel,
  CvEducationDegree,
  CvLanguageMode,
  CvLayoutStyle,
  CvPublicationCategory,
  DEFAULT_ACADEMIC_CV,
  OFFICE_THEME_PALETTES,
  OfficeCardTheme,
  createSampleAcademicCv,
  getAcademicCvData,
  getAcademicProfile,
  getSectionCourses,
  hasAcademicCvContent,
  hasAcademicProfileData,
  resolveCourseGradeLevel,
  resolveEffectiveCvIdentity,
  saveAcademicCvData,
} from '../../lib/academyStorage';
import {
  downloadAcademicCvPdf,
  downloadAcademicCvPng,
  renderAcademicCvPages,
} from '../../lib/academyCvExport';
import { cn } from '../../lib/utils';

type EditorSectionKey =
  | 'identity'
  | 'education'
  | 'experience'
  | 'publications'
  | 'projects'
  | 'extras';

interface AcademicCvTabProps {
  onOpenProfile?: () => void;
}

const LAYOUT_OPTIONS: Array<{ id: CvLayoutStyle; label: string; hint: string }> = [
  { id: 'classic', label: 'Klasik Akademik', hint: 'YÖK / Kurumsal tek sütun' },
  { id: 'sidebar', label: 'İki Sütunlu', hint: 'Sol bilgi paneli + akış' },
  { id: 'editorial', label: 'Editoryal Başlık', hint: 'Tam genişlik üst bant' },
];

const EDUCATION_DEGREES: CvEducationDegree[] = [
  'Doktora',
  'Yüksek Lisans',
  'Lisans',
  'Doçentlik',
  'Diğer',
];

const PUBLICATION_CATEGORIES: CvPublicationCategory[] = [
  'Makale',
  'Bildiri',
  'Kitap / Bölüm',
  'Editörlük / Hakemlik',
];

const COURSE_LEVELS: CvCourseLevel[] = [
  'Hazırlık',
  'Ön Lisans',
  'Lisans',
  'Yüksek Lisans',
  'Doktora',
];

function moveArrayItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return copy;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)] transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1';

export default function AcademicCvTab({ onOpenProfile }: AcademicCvTabProps) {
  const [cv, setCv] = useState<AcademicCvData>(() => getAcademicCvData());
  const [academicProfile, setAcademicProfile] = useState<AcademicProfile>(() =>
    getAcademicProfile()
  );
  const [activeSection, setActiveSection] = useState<EditorSectionKey>('identity');
  const [previewDataUrls, setPreviewDataUrls] = useState<string[]>([]);
  const [previewPage, setPreviewPage] = useState(0);
  const [renderingPreview, setRenderingPreview] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'png' | 'png-all' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Sync live updates from AcademicProfile
  useEffect(() => {
    const syncProfile = (ev?: Event) => {
      const area = (ev as CustomEvent | undefined)?.detail?.area;
      if (area && area !== 'profile') return;
      setAcademicProfile(getAcademicProfile());
    };
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const updateCv = (updater: (prev: AcademicCvData) => AcademicCvData) => {
    const next = updater(cv);
    setCv(next);
    saveAcademicCvData(next);
  };

  // Debounced WYSIWYG A4 Canvas preview render (pixel-identical to PDF & PNG)
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setRenderingPreview(true);
      try {
        const pages = await renderAcademicCvPages(cv, academicProfile);
        if (cancelled) return;
        const urls = pages.map((canvas) => canvas.toDataURL('image/jpeg', 0.84));
        setPreviewDataUrls(urls);
        setPreviewPage((curr) => Math.min(curr, Math.max(0, urls.length - 1)));
      } catch (err) {
        console.warn('CV preview render error:', err);
      } finally {
        if (!cancelled) setRenderingPreview(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cv, academicProfile]);

  const effectiveIdentity = useMemo(
    () => resolveEffectiveCvIdentity(cv, academicProfile),
    [cv, academicProfile]
  );

  const profileAvailable = hasAcademicProfileData(academicProfile);
  const hasContent = hasAcademicCvContent(cv);

  const sectionTabs: Array<{
    key: EditorSectionKey;
    label: string;
    count?: number;
  }> = [
    { key: 'identity', label: 'Kimlik & Özet' },
    { key: 'education', label: 'Eğitim', count: cv.education.length },
    { key: 'experience', label: 'Görevler', count: cv.experience.length },
    { key: 'publications', label: 'Yayınlar', count: cv.publications.length },
    {
      key: 'projects',
      label: 'Proje & Ders',
      count: cv.projects.length + cv.coursesTaught.length,
    },
    {
      key: 'extras',
      label: 'Dil & Ödül',
      count: cv.languages.length + cv.awards.length,
    },
  ];

  const handleLoadSample = () => {
    const sample = createSampleAcademicCv(academicProfile);
    setCv(sample);
    saveAcademicCvData(sample);
    setConfirmReset(false);
    toast.success('Örnek akademik özgeçmiş yüklendi. Dilediğiniz gibi düzenleyebilirsiniz.');
  };

  const handleClearAll = () => {
    const cleared: AcademicCvData = {
      ...DEFAULT_ACADEMIC_CV,
      syncFromProfile: cv.syncFromProfile,
      theme: cv.theme,
      layoutStyle: cv.layoutStyle,
      languageMode: cv.languageMode,
    };
    setCv(cleared);
    saveAcademicCvData(cleared);
    setConfirmReset(false);
    toast.success('Özgeçmiş içeriği temizlendi.');
  };

  const handleImportCoursesFromAcademy = () => {
    const storedCourses = getSectionCourses();
    if (storedCourses.length === 0) {
      toast('Sınıf ve Ders Takibi modülünde henüz kayıtlı ders bulunmuyor.');
      return;
    }

    const existingNames = new Set(
      cv.coursesTaught.map((c) => c.name.trim().toLocaleLowerCase('tr-TR'))
    );
    const additions = storedCourses
      .map((sc) => {
        const displayName = sc.code.trim() ? `${sc.code.trim()} – ${sc.title.trim()}` : sc.title.trim();
        const grade = resolveCourseGradeLevel(sc);
        const level: CvCourseLevel =
          grade === 'hazirlik'
            ? 'Hazırlık'
            : grade === 'dr'
              ? 'Doktora'
              : grade === 'yl'
                ? 'Yüksek Lisans'
                : 'Lisans';
        return {
          id: `crs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          level,
          name: displayName,
          termOrYears: sc.term.trim() || 'Güncel Dönem',
        };
      })
      .filter((item) => !existingNames.has(item.name.trim().toLocaleLowerCase('tr-TR')));

    if (additions.length === 0) {
      toast('Kayıtlı tüm dersler zaten özgeçmiş listenizde yer alıyor.');
      return;
    }

    updateCv((prev) => ({
      ...prev,
      coursesTaught: [...prev.coursesTaught, ...additions],
    }));
    toast.success(`${additions.length} ders Akademi ders listesinden aktarıldı.`);
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      const res = await downloadAcademicCvPdf(cv, academicProfile);
      toast.success(`Akademik CV PDF indirildi (${res.pageCount} sayfa A4).`);
    } catch (err: any) {
      toast.error(err?.message || 'PDF oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPng = async (stitchAll = false) => {
    setExporting(stitchAll ? 'png-all' : 'png');
    try {
      const res = await downloadAcademicCvPng(cv, academicProfile, {
        pageIndex: previewPage,
        stitchAll,
      });
      if (stitchAll && res.pageCount > 1) {
        toast.success(`Tüm ${res.pageCount} sayfa tek PNG görseli olarak indirildi.`);
      } else if (res.pageCount > 1) {
        toast.success(`Sayfa ${previewPage + 1} yüksek çözünürlüklü PNG olarak indirildi.`);
      } else {
        toast.success('Akademik CV görseli (PNG) indirildi.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Görsel oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const totalPages = Math.max(1, previewDataUrls.length);

  return (
    <div className="space-y-5">
      {/* Top Header & Quick Starter Utilities */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
            Akademik Özgeçmiş (CV) Oluşturucu
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
            Eğitim, görevler, yayınlar, projeler ve ders bilgilerinizi girerek çok sayfalı A4 PDF veya yüksek çözünürlüklü görsel (PNG) özgeçmiş oluşturun.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:brightness-95 dark:hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Örnek CV Doldur</span>
          </button>

          {hasContent &&
            (confirmReset ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Evet, Temizle
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/80 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Vazgeç
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white/80 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Temizle</span>
              </button>
            ))}
        </div>
      </div>

      {/* Main 2-Column Builder + Live A4 Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Template Settings & Structured Academic Editor */}
        <div className="lg:col-span-7 space-y-4">
          {/* Style, Palette, Language & Sync Settings */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--brand-fg)]" />
                <span>Tasarım, Dil ve Profil Eşleştirme</span>
              </h3>

              {/* Language Mode (TR / EN) */}
              <div className="inline-flex items-center p-1 rounded-xl bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
                {(
                  [
                    { id: 'tr', label: 'Türkçe Başlıklar' },
                    { id: 'en', label: 'English Headings' },
                  ] as Array<{ id: CvLanguageMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateCv((p) => ({ ...p, languageMode: opt.id }))}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap',
                      cv.languageMode === opt.id
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                        : 'text-stone-600 dark:text-white/70 hover:text-stone-900 dark:hover:text-white'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Layout Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = cv.layoutStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateCv((p) => ({ ...p, layoutStyle: opt.id }))}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all cursor-pointer',
                      active
                        ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-soft-border)] text-[var(--brand-fg)]'
                        : 'bg-white dark:bg-[#1d3540] border-[#e6e2d6] dark:border-white/10 text-stone-800 dark:text-white/90 hover:border-[var(--brand-fg)]/45'
                    )}
                  >
                    <p className="text-xs font-bold leading-snug">{opt.label}</p>
                    <p className="text-[11px] text-stone-500 dark:text-white/55 mt-0.5">
                      {opt.hint}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Color Palette Swatches */}
            <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
              <span className="text-xs font-semibold text-stone-600 dark:text-white/75">
                Çıktı Renk Teması
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {(Object.keys(OFFICE_THEME_PALETTES) as OfficeCardTheme[]).map((themeKey) => {
                  const pal = OFFICE_THEME_PALETTES[themeKey];
                  const active = cv.theme === themeKey;
                  return (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => updateCv((p) => ({ ...p, theme: themeKey }))}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                        active
                          ? 'border-[var(--brand-fg)] bg-white dark:bg-[#1d3540] text-stone-900 dark:text-white shadow-xs'
                          : 'border-[#e6e2d6] dark:border-white/10 bg-stone-50/80 dark:bg-white/5 text-stone-600 dark:text-white/70 hover:border-stone-400'
                      )}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: pal.primary }}
                      />
                      <span>{pal.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sync & Display Switches */}
            <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10 space-y-2.5">
              <Switch
                size="sm"
                className="w-full"
                label="Akademik Profilden Otomatik Doldur"
                description={
                  profileAvailable
                    ? 'Ünvan, ad-soyad, birim, fotoğraf ve bağlantılar Akademik Profilim bölümünden senkronize edilir.'
                    : 'Akademik Profilim henüz boş; bilgileri aşağıda manuel girebilir veya önce profilinizi doldurabilirsiniz.'
                }
                checked={cv.syncFromProfile}
                onChange={(checked) => updateCv((p) => ({ ...p, syncFromProfile: checked }))}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Switch
                  size="sm"
                  className="w-full"
                  label="Profil Fotoğrafı"
                  description="1:1 vesikalık kare fotoğraf"
                  checked={cv.showPhoto}
                  onChange={(checked) => updateCv((p) => ({ ...p, showPhoto: checked }))}
                />
                <Switch
                  size="sm"
                  className="w-full"
                  label="Akademik Bağlantılar"
                  description="Scholar, YÖKSİS, ORCID vb."
                  checked={cv.showAcademicLinks}
                  onChange={(checked) => updateCv((p) => ({ ...p, showAcademicLinks: checked }))}
                />
              </div>
            </div>
          </div>

          {/* Section Switcher Bar */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap gap-1.5 pb-3 border-b border-[#e6e2d6] dark:border-white/10">
              {sectionTabs.map((tab) => {
                const active = activeSection === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveSection(tab.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)]'
                        : 'bg-stone-100 dark:bg-[#1d3540] text-stone-700 dark:text-white/80 hover:bg-stone-200 dark:hover:bg-white/15'
                    )}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && tab.count > 0 && (
                      <span
                        className={cn(
                          'text-[11px] tabular-nums opacity-85',
                          active ? 'text-current' : 'text-stone-500 dark:text-white/55'
                        )}
                      >
                        ({tab.count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* SECTION 1: IDENTITY & SUMMARY */}
            {activeSection === 'identity' && (
              <div className="space-y-4">
                {cv.syncFromProfile && profileAvailable && (
                  <div className="rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-[var(--brand-fg)]">
                        {effectiveIdentity.title} {effectiveIdentity.fullName}
                      </span>
                      <span className="text-stone-600 dark:text-white/70">
                        {' '}
                        · Kimlik ve iletişim bilgileri Akademik Profilim üzerinden otomatik çekiliyor.
                      </span>
                    </div>
                    {onOpenProfile && (
                      <button
                        type="button"
                        onClick={onOpenProfile}
                        className="inline-flex items-center gap-1 font-bold text-[var(--brand-fg)] hover:underline cursor-pointer shrink-0"
                      >
                        <span>Profili Düzenle</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-12">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-stone-600 dark:text-white/75">
                        Kurum / Üniversite Adı{' '}
                        <span className="font-normal text-stone-400 dark:text-white/45">
                          (İsteğe Bağlı)
                        </span>
                      </label>
                      {cv.institution.trim() && (
                        <button
                          type="button"
                          onClick={() => updateCv((p) => ({ ...p, institution: '' }))}
                          className="text-[11px] font-semibold text-stone-500 dark:text-white/55 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          Temizle
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={cv.institution}
                      onChange={(e) => updateCv((p) => ({ ...p, institution: e.target.value }))}
                      placeholder="Opsiyonel — Örn. Kilis 7 Aralık Üniversitesi (Boş bırakılırsa CV'de görünmez)"
                      className={INPUT_CLASS}
                    />
                  </div>

                  {(!cv.syncFromProfile || !profileAvailable) && (
                    <>
                      <div className="sm:col-span-5">
                        <label className={LABEL_CLASS}>Akademik Ünvan</label>
                        <select
                          value={
                            ACADEMIC_TITLES.includes(cv.title as any)
                              ? cv.title
                              : ACADEMIC_TITLES[2]
                          }
                          onChange={(e) => updateCv((p) => ({ ...p, title: e.target.value }))}
                          className={INPUT_CLASS}
                        >
                          {ACADEMIC_TITLES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-7">
                        <label className={LABEL_CLASS}>Ad Soyad</label>
                        <input
                          type="text"
                          value={cv.fullName}
                          onChange={(e) => updateCv((p) => ({ ...p, fullName: e.target.value }))}
                          placeholder="Örn. Ayşe Yılmaz"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className={LABEL_CLASS}>Fakülte / Birim</label>
                        <input
                          type="text"
                          value={cv.faculty}
                          onChange={(e) => updateCv((p) => ({ ...p, faculty: e.target.value }))}
                          placeholder="Örn. Mühendislik-Mimarlık Fakültesi"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className={LABEL_CLASS}>Bölüm / Anabilim Dalı</label>
                        <input
                          type="text"
                          value={cv.department}
                          onChange={(e) => updateCv((p) => ({ ...p, department: e.target.value }))}
                          placeholder="Örn. Bilgisayar Mühendisliği Bölümü"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className={LABEL_CLASS}>İdari Görev</label>
                        <input
                          type="text"
                          value={cv.adminRole}
                          onChange={(e) => updateCv((p) => ({ ...p, adminRole: e.target.value }))}
                          placeholder="Örn. Bölüm Başkan Yardımcısı"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className={LABEL_CLASS}>E-Posta</label>
                        <input
                          type="email"
                          value={cv.email}
                          onChange={(e) => updateCv((p) => ({ ...p, email: e.target.value }))}
                          placeholder="adsoyad@kilis.edu.tr"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className={LABEL_CLASS}>Telefon</label>
                        <input
                          type="text"
                          value={cv.phone}
                          onChange={(e) => updateCv((p) => ({ ...p, phone: e.target.value }))}
                          placeholder="Örn. 0348 814 26 66 · Dahili 2400"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className={LABEL_CLASS}>Ofis Konumu</label>
                        <input
                          type="text"
                          value={cv.officeLocation}
                          onChange={(e) =>
                            updateCv((p) => ({ ...p, officeLocation: e.target.value }))
                          }
                          placeholder="Merkez Yerleşke · A Blok · Oda 214"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-12">
                        <label className={LABEL_CLASS}>Çalışma / Araştırma Alanları</label>
                        <input
                          type="text"
                          value={cv.researchAreas}
                          onChange={(e) =>
                            updateCv((p) => ({ ...p, researchAreas: e.target.value }))
                          }
                          placeholder="Veri Bilimi, Eğitim Teknolojileri, Yapay Zeka..."
                          className={INPUT_CLASS}
                        />
                      </div>
                    </>
                  )}

                  <div className="sm:col-span-12">
                    <label className={LABEL_CLASS}>Akademik Özet / Kısa Biyografi</label>
                    <textarea
                      rows={4}
                      value={cv.summary}
                      onChange={(e) => updateCv((p) => ({ ...p, summary: e.target.value }))}
                      placeholder="Araştırma odağınızı, akademik uzmanlığınızı ve öne çıkan çalışmalarınızı 2–4 cümleyle özetleyin..."
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: EDUCATION */}
            {activeSection === 'education' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-stone-500 dark:text-white/65">
                    En yeni dereceden başlayarak (Doktora, Yüksek Lisans, Lisans) ekleyebilirsiniz.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      updateCv((p) => ({
                        ...p,
                        education: [
                          ...p.education,
                          {
                            id: `edu-${Date.now()}`,
                            degree: 'Doktora',
                            institution: '',
                            department: '',
                            yearRange: '',
                            thesisTitle: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Eğitim Ekle</span>
                  </button>
                </div>

                {cv.education.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-500 dark:text-white/55 border border-dashed border-[#e6e2d6] dark:border-white/15 rounded-xl">
                    Henüz eğitim kaydı eklenmedi. Yukarıdaki &ldquo;Eğitim Ekle&rdquo; butonuyla başlayabilirsiniz.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cv.education.map((edu, idx) => (
                      <div
                        key={edu.id}
                        className="p-3.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-stone-700 dark:text-white/85">
                            {idx + 1}. Eğitim Kaydı
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  education: moveArrayItem(p.education, idx, -1),
                                }))
                              }
                              className="p-1 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                              aria-label="Yukarı taşı"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cv.education.length - 1}
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  education: moveArrayItem(p.education, idx, 1),
                                }))
                              }
                              className="p-1 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                              aria-label="Aşağı taşı"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  education: p.education.filter((x) => x.id !== edu.id),
                                }))
                              }
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-500/15 cursor-pointer"
                              aria-label="Kaydı sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-4">
                            <label className={LABEL_CLASS}>Derece</label>
                            <select
                              value={edu.degree}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  education: p.education.map((x) =>
                                    x.id === edu.id
                                      ? { ...x, degree: e.target.value as CvEducationDegree }
                                      : x
                                  ),
                                }))
                              }
                              className={INPUT_CLASS}
                            >
                              {EDUCATION_DEGREES.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-4">
                            <label className={LABEL_CLASS}>Yıl Aralığı</label>
                            <input
                              type="text"
                              value={edu.yearRange}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  education: p.education.map((x) =>
                                    x.id === edu.id ? { ...x, yearRange: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="2018 – 2023"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className={LABEL_CLASS}>Üniversite</label>
                            <input
                              type="text"
                              value={edu.institution}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  education: p.education.map((x) =>
                                    x.id === edu.id ? { ...x, institution: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Üniversite adı"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-12">
                            <label className={LABEL_CLASS}>Bölüm / Anabilim Dalı</label>
                            <input
                              type="text"
                              value={edu.department}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  education: p.education.map((x) =>
                                    x.id === edu.id ? { ...x, department: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Örn. Bilgisayar Mühendisliği Anabilim Dalı"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-12">
                            <label className={LABEL_CLASS}>Tez Başlığı (İsteğe Bağlı)</label>
                            <input
                              type="text"
                              value={edu.thesisTitle}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  education: p.education.map((x) =>
                                    x.id === edu.id ? { ...x, thesisTitle: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Tez konusunu yazın..."
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 3: EXPERIENCE */}
            {activeSection === 'experience' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-stone-500 dark:text-white/65">
                    Akademik kadrolar, idari görevler ve komisyon/koordinatörlük deneyimleriniz.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      updateCv((p) => ({
                        ...p,
                        experience: [
                          ...p.experience,
                          {
                            id: `exp-${Date.now()}`,
                            role: '',
                            institution: effectiveIdentity.institution,
                            department: '',
                            yearRange: '',
                            description: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Görev Ekle</span>
                  </button>
                </div>

                {cv.experience.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-500 dark:text-white/55 border border-dashed border-[#e6e2d6] dark:border-white/15 rounded-xl">
                    Henüz görev kaydı eklenmedi.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cv.experience.map((exp, idx) => (
                      <div
                        key={exp.id}
                        className="p-3.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-stone-700 dark:text-white/85">
                            {idx + 1}. Görev
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: moveArrayItem(p.experience, idx, -1),
                                }))
                              }
                              className="p-1 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cv.experience.length - 1}
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: moveArrayItem(p.experience, idx, 1),
                                }))
                              }
                              className="p-1 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: p.experience.filter((x) => x.id !== exp.id),
                                }))
                              }
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-6">
                            <label className={LABEL_CLASS}>Ünvan / Görev</label>
                            <input
                              type="text"
                              value={exp.role}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: p.experience.map((x) =>
                                    x.id === exp.id ? { ...x, role: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Örn. Dr. Öğr. Üyesi"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-6">
                            <label className={LABEL_CLASS}>Tarih Aralığı</label>
                            <input
                              type="text"
                              value={exp.yearRange}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: p.experience.map((x) =>
                                    x.id === exp.id ? { ...x, yearRange: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="2022 – Devam"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-6">
                            <label className={LABEL_CLASS}>Kurum</label>
                            <input
                              type="text"
                              value={exp.institution}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: p.experience.map((x) =>
                                    x.id === exp.id ? { ...x, institution: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Üniversite / Kurum"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-6">
                            <label className={LABEL_CLASS}>Fakülte / Bölüm</label>
                            <input
                              type="text"
                              value={exp.department}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: p.experience.map((x) =>
                                    x.id === exp.id ? { ...x, department: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Birim bilgisi"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-12">
                            <label className={LABEL_CLASS}>Kısa Açıklama (İsteğe Bağlı)</label>
                            <textarea
                              rows={2}
                              value={exp.description}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  experience: p.experience.map((x) =>
                                    x.id === exp.id ? { ...x, description: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Yürütülen görev ve sorumluluklar..."
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 4: PUBLICATIONS */}
            {activeSection === 'publications' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-stone-500 dark:text-white/65">
                    Makale, bildiri, kitap bölümü ve hakemlik kayıtlarınızı APA/IEEE künyesiyle ekleyin.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      updateCv((p) => ({
                        ...p,
                        publications: [
                          ...p.publications,
                          {
                            id: `pub-${Date.now()}`,
                            category: 'Makale',
                            year: String(new Date().getFullYear()),
                            indexTag: 'SCI-E',
                            citation: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Yayın Ekle</span>
                  </button>
                </div>

                {cv.publications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-500 dark:text-white/55 border border-dashed border-[#e6e2d6] dark:border-white/15 rounded-xl">
                    Henüz yayın eklenmedi.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cv.publications.map((pub, idx) => (
                      <div
                        key={pub.id}
                        className="p-3.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-stone-700 dark:text-white/85 tabular-nums">
                            [{idx + 1}] Yayın Kaydı
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: moveArrayItem(p.publications, idx, -1),
                                }))
                              }
                              className="p-1 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cv.publications.length - 1}
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: moveArrayItem(p.publications, idx, 1),
                                }))
                              }
                              className="p-1 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: p.publications.filter((x) => x.id !== pub.id),
                                }))
                              }
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-5">
                            <label className={LABEL_CLASS}>Yayın Türü</label>
                            <select
                              value={pub.category}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: p.publications.map((x) =>
                                    x.id === pub.id
                                      ? { ...x, category: e.target.value as CvPublicationCategory }
                                      : x
                                  ),
                                }))
                              }
                              className={INPUT_CLASS}
                            >
                              {PUBLICATION_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-4">
                            <label className={LABEL_CLASS}>İndeks / Kapsam</label>
                            <input
                              type="text"
                              value={pub.indexTag}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: p.publications.map((x) =>
                                    x.id === pub.id ? { ...x, indexTag: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="SCI-E, SSCI, TR Dizin..."
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className={LABEL_CLASS}>Yıl</label>
                            <input
                              type="text"
                              value={pub.year}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: p.publications.map((x) =>
                                    x.id === pub.id ? { ...x, year: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="2025"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div className="sm:col-span-12">
                            <label className={LABEL_CLASS}>Tam Künye / Atıf Metni</label>
                            <textarea
                              rows={2}
                              value={pub.citation}
                              onChange={(e) =>
                                updateCv((p) => ({
                                  ...p,
                                  publications: p.publications.map((x) =>
                                    x.id === pub.id ? { ...x, citation: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="Yazar, A. (2025). Makale başlığı. Dergi Adı, Cilt(Sayı), s. 1–14."
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 5: PROJECTS & COURSES TAUGHT */}
            {activeSection === 'projects' && (
              <div className="space-y-5">
                {/* Projects sub-block */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-stone-800 dark:text-white">
                      Araştırma Projeleri (TÜBİTAK, BAP, AB vb.)
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        updateCv((p) => ({
                          ...p,
                          projects: [
                            ...p.projects,
                            {
                              id: `prj-${Date.now()}`,
                              title: '',
                              funder: 'TÜBİTAK',
                              role: 'Yürütücü',
                              yearRange: '',
                              summary: '',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Proje Ekle</span>
                    </button>
                  </div>

                  {cv.projects.length === 0 ? (
                    <div className="py-5 text-center text-xs text-stone-500 dark:text-white/55 border border-dashed border-[#e6e2d6] dark:border-white/15 rounded-xl">
                      Henüz proje eklenmedi.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {cv.projects.map((prj, idx) => (
                        <div
                          key={prj.id}
                          className="p-3.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-stone-700 dark:text-white/85">
                              {idx + 1}. Proje
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCv((p) => ({
                                  ...p,
                                  projects: p.projects.filter((x) => x.id !== prj.id),
                                }))
                              }
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-12">
                              <label className={LABEL_CLASS}>Proje Adı</label>
                              <input
                                type="text"
                                value={prj.title}
                                onChange={(e) =>
                                  updateCv((p) => ({
                                    ...p,
                                    projects: p.projects.map((x) =>
                                      x.id === prj.id ? { ...x, title: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="Proje başlığı"
                                className={INPUT_CLASS}
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className={LABEL_CLASS}>Destekleyici Kurum</label>
                              <input
                                type="text"
                                value={prj.funder}
                                onChange={(e) =>
                                  updateCv((p) => ({
                                    ...p,
                                    projects: p.projects.map((x) =>
                                      x.id === prj.id ? { ...x, funder: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="TÜBİTAK 1001, BAP..."
                                className={INPUT_CLASS}
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className={LABEL_CLASS}>Görev</label>
                              <input
                                type="text"
                                value={prj.role}
                                onChange={(e) =>
                                  updateCv((p) => ({
                                    ...p,
                                    projects: p.projects.map((x) =>
                                      x.id === prj.id ? { ...x, role: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="Yürütücü / Araştırmacı"
                                className={INPUT_CLASS}
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className={LABEL_CLASS}>Yıl Aralığı</label>
                              <input
                                type="text"
                                value={prj.yearRange}
                                onChange={(e) =>
                                  updateCv((p) => ({
                                    ...p,
                                    projects: p.projects.map((x) =>
                                      x.id === prj.id ? { ...x, yearRange: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="2024 – 2025"
                                className={INPUT_CLASS}
                              />
                            </div>
                            <div className="sm:col-span-12">
                              <label className={LABEL_CLASS}>Kısa Özet (İsteğe Bağlı)</label>
                              <input
                                type="text"
                                value={prj.summary}
                                onChange={(e) =>
                                  updateCv((p) => ({
                                    ...p,
                                    projects: p.projects.map((x) =>
                                      x.id === prj.id ? { ...x, summary: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="Proje çıktısı veya kapsam özeti"
                                className={INPUT_CLASS}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Courses Taught sub-block */}
                <div className="pt-4 border-t border-[#e6e2d6] dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="text-xs font-bold text-stone-800 dark:text-white">
                      Verilen Dersler
                    </h4>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleImportCoursesFromAcademy}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Derslerimden Aktar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCv((p) => ({
                            ...p,
                            coursesTaught: [
                              ...p.coursesTaught,
                              {
                                id: `crs-${Date.now()}`,
                                level: 'Lisans',
                                name: '',
                                termOrYears: '',
                              },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ders Ekle</span>
                      </button>
                    </div>
                  </div>

                  {cv.coursesTaught.length === 0 ? (
                    <div className="py-5 text-center text-xs text-stone-500 dark:text-white/55 border border-dashed border-[#e6e2d6] dark:border-white/15 rounded-xl">
                      Henüz ders eklenmedi. &ldquo;Derslerimden Aktar&rdquo; ile Sınıf ve Ders Takibi modülündeki derslerinizi tek tıkla çekebilirsiniz.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cv.coursesTaught.map((crs) => (
                        <div
                          key={crs.id}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 items-center"
                        >
                          <select
                            value={crs.level}
                            onChange={(e) =>
                              updateCv((p) => ({
                                ...p,
                                coursesTaught: p.coursesTaught.map((x) =>
                                  x.id === crs.id
                                    ? { ...x, level: e.target.value as CvCourseLevel }
                                    : x
                                ),
                              }))
                            }
                            className={cn(INPUT_CLASS, 'sm:col-span-3')}
                          >
                            {COURSE_LEVELS.map((lv) => (
                              <option key={lv} value={lv}>
                                {lv}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={crs.name}
                            onChange={(e) =>
                              updateCv((p) => ({
                                ...p,
                                coursesTaught: p.coursesTaught.map((x) =>
                                  x.id === crs.id ? { ...x, name: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder="Ders adı"
                            className={cn(INPUT_CLASS, 'sm:col-span-5')}
                          />
                          <input
                            type="text"
                            value={crs.termOrYears}
                            onChange={(e) =>
                              updateCv((p) => ({
                                ...p,
                                coursesTaught: p.coursesTaught.map((x) =>
                                  x.id === crs.id ? { ...x, termOrYears: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder="2023 – 2026"
                            className={cn(INPUT_CLASS, 'sm:col-span-3')}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateCv((p) => ({
                                ...p,
                                coursesTaught: p.coursesTaught.filter((x) => x.id !== crs.id),
                              }))
                            }
                            className="sm:col-span-1 p-2 rounded-lg text-rose-600 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                            aria-label="Dersi sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SECTION 6: LANGUAGES, AWARDS & SKILLS */}
            {activeSection === 'extras' && (
              <div className="space-y-5">
                {/* Languages */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-stone-800 dark:text-white">
                      Yabancı Diller
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        updateCv((p) => ({
                          ...p,
                          languages: [
                            ...p.languages,
                            {
                              id: `lng-${Date.now()}`,
                              language: '',
                              level: 'İleri Düzey (C1)',
                              examScore: '',
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Dil Ekle</span>
                    </button>
                  </div>

                  {cv.languages.map((lng) => (
                    <div
                      key={lng.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 items-center"
                    >
                      <input
                        type="text"
                        value={lng.language}
                        onChange={(e) =>
                          updateCv((p) => ({
                            ...p,
                            languages: p.languages.map((x) =>
                              x.id === lng.id ? { ...x, language: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="Dil (örn. İngilizce)"
                        className={cn(INPUT_CLASS, 'sm:col-span-4')}
                      />
                      <input
                        type="text"
                        value={lng.level}
                        onChange={(e) =>
                          updateCv((p) => ({
                            ...p,
                            languages: p.languages.map((x) =>
                              x.id === lng.id ? { ...x, level: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="Düzey (örn. C1 / İleri)"
                        className={cn(INPUT_CLASS, 'sm:col-span-4')}
                      />
                      <input
                        type="text"
                        value={lng.examScore}
                        onChange={(e) =>
                          updateCv((p) => ({
                            ...p,
                            languages: p.languages.map((x) =>
                              x.id === lng.id ? { ...x, examScore: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="YDS: 87.5"
                        className={cn(INPUT_CLASS, 'sm:col-span-3')}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCv((p) => ({
                            ...p,
                            languages: p.languages.filter((x) => x.id !== lng.id),
                          }))
                        }
                        className="sm:col-span-1 p-2 rounded-lg text-rose-600 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Awards & Memberships */}
                <div className="pt-4 border-t border-[#e6e2d6] dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-stone-800 dark:text-white">
                      Ödüller, Burslar ve Bilimsel Üyelikler
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        updateCv((p) => ({
                          ...p,
                          awards: [
                            ...p.awards,
                            {
                              id: `awd-${Date.now()}`,
                              title: '',
                              organization: '',
                              year: String(new Date().getFullYear()),
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ödül Ekle</span>
                    </button>
                  </div>

                  {cv.awards.map((awd) => (
                    <div
                      key={awd.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-2.5 rounded-xl bg-stone-50/70 dark:bg-[#1d3540]/70 border border-[#e6e2d6] dark:border-white/10 items-center"
                    >
                      <input
                        type="text"
                        value={awd.title}
                        onChange={(e) =>
                          updateCv((p) => ({
                            ...p,
                            awards: p.awards.map((x) =>
                              x.id === awd.id ? { ...x, title: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="Ödül / Üyelik başlığı"
                        className={cn(INPUT_CLASS, 'sm:col-span-5')}
                      />
                      <input
                        type="text"
                        value={awd.organization}
                        onChange={(e) =>
                          updateCv((p) => ({
                            ...p,
                            awards: p.awards.map((x) =>
                              x.id === awd.id ? { ...x, organization: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="Veren kurum"
                        className={cn(INPUT_CLASS, 'sm:col-span-4')}
                      />
                      <input
                        type="text"
                        value={awd.year}
                        onChange={(e) =>
                          updateCv((p) => ({
                            ...p,
                            awards: p.awards.map((x) =>
                              x.id === awd.id ? { ...x, year: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="2025"
                        className={cn(INPUT_CLASS, 'sm:col-span-2')}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCv((p) => ({
                            ...p,
                            awards: p.awards.filter((x) => x.id !== awd.id),
                          }))
                        }
                        className="sm:col-span-1 p-2 rounded-lg text-rose-600 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Skills */}
                <div className="pt-4 border-t border-[#e6e2d6] dark:border-white/10">
                  <label className={LABEL_CLASS}>
                    Teknik Yetkinlikler, Yazılımlar ve Yöntemler
                  </label>
                  <textarea
                    rows={3}
                    value={cv.skills}
                    onChange={(e) => updateCv((p) => ({ ...p, skills: e.target.value }))}
                    placeholder="Örn. SPSS, R, Python, LaTeX, NVivo, Nitel Veri Analizi, Bologna Süreç Yönetimi..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live WYSIWYG A4 Preview & Export Actions */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 space-y-3.5">
            {/* Preview Header & Page Navigation */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[var(--brand-fg)] shrink-0" />
                  <span>Canlı A4 Önizleme</span>
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-white/60 tabular-nums">
                  {renderingPreview
                    ? 'Önizleme güncelleniyor...'
                    : `Toplam ${totalPages} sayfa · PDF ve PNG ile birebir uyumlu`}
                </p>
              </div>

              {totalPages > 1 && (
                <div className="inline-flex items-center gap-1 bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 rounded-xl p-1 shrink-0">
                  <button
                    type="button"
                    disabled={previewPage === 0}
                    onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
                    className="p-1 rounded-lg text-stone-700 dark:text-white/80 hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                    aria-label="Önceki sayfa"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-bold text-stone-700 dark:text-white px-1.5 tabular-nums">
                    {previewPage + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={previewPage >= totalPages - 1}
                    onClick={() => setPreviewPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="p-1 rounded-lg text-stone-700 dark:text-white/80 hover:bg-stone-200 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                    aria-label="Sonraki sayfa"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Crisp A4 Sheet Frame */}
            <div className="rounded-xl bg-stone-200/75 dark:bg-black/30 p-2.5 sm:p-3 flex items-center justify-center">
              <div className="w-full aspect-[1240/1754] rounded-lg overflow-hidden bg-white shadow-md border border-stone-300/80 dark:border-white/15 relative">
                {previewDataUrls[previewPage] ? (
                  <img
                    src={previewDataUrls[previewPage]}
                    alt={`Akademik Özgeçmiş Sayfa ${previewPage + 1}`}
                    className="w-full h-full object-contain block"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-stone-400">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span className="text-xs font-medium">A4 sayfa hazırlanıyor...</span>
                  </div>
                )}
              </div>
            </div>

            {/* Export Buttons */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={handleExportPdf}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-xs hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {exporting === 'pdf' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileDown className="w-4 h-4" />
                  )}
                  <span>PDF İndir (A4)</span>
                </button>

                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExportPng(false)}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:brightness-95 dark:hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {exporting === 'png' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImageDown className="w-4 h-4" />
                  )}
                  <span>
                    {totalPages > 1 ? `Sayfa ${previewPage + 1} Görsel (PNG)` : 'Görsel İndir (PNG)'}
                  </span>
                </button>
              </div>

              {totalPages > 1 && (
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExportPng(true)}
                  className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {exporting === 'png-all' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Tüm {totalPages} Sayfayı Tek Görsel İndir (PNG)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
