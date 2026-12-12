import { useEffect, useMemo, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  FileDown,
  ImageDown,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  User,
  X,
} from '../icons/AdaptiveIcon';
import { Checkbox } from '../liquid-glass/controls/Checkbox';
import { Switch } from '../liquid-glass/controls/Switch';
import {
  ACADEMY_DATA_CHANGED_EVENT,
  type AcademicProfile,
  getAcademicCvData,
  getAcademicProfile,
  hasAcademicProfileData,
  OFFICE_THEME_PALETTES,
  type OfficeCardTheme,
} from '../../lib/academyStorage';
import {
  buildIncentiveEntriesFromCv,
  calculateIncentiveReport,
  createSampleIncentiveEntries,
  getAuthorKFactor,
  getCategoryMeta,
  getIncentiveCalculatorState,
  getSubTypeById,
  getSubTypesForCategory,
  INCENTIVE_CATEGORIES,
  type IncentiveCalculatorState,
  type IncentiveCategoryId,
  type IncentiveEntry,
  type JournalQuartile,
  PROJECT_ROLE_MULTIPLIERS,
  type ProjectRole,
  QUARTILE_MULTIPLIERS,
  round2,
  saveIncentiveCalculatorState,
  TITLE_INCENTIVE_RATIOS,
} from '../../lib/academyIncentiveStorage';
import {
  downloadIncentiveReportPdf,
  downloadIncentiveReportPng,
  renderIncentiveReportPages,
} from '../../lib/academyIncentiveExport';
import { cn } from '../../lib/utils';

interface AcademicIncentiveTabProps {
  onOpenProfile?: () => void;
  onOpenCv?: () => void;
}

interface EntryFormState {
  category: IncentiveCategoryId;
  subTypeId: string;
  title: string;
  authorCount: number;
  quartile: JournalQuartile;
  projectRole: ProjectRole;
  quantity: number;
  manualOverridePoints: string;
  note: string;
}

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:border-[var(--brand-fg)] transition-colors';

const LABEL_CLASS = 'block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1';

function formatNum(n: number): string {
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTl(n: number): string {
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
}

function createInitialForm(category: IncentiveCategoryId = 'yayin'): EntryFormState {
  const firstSub = getSubTypesForCategory(category)[0];
  return {
    category,
    subTypeId: firstSub?.id || 'yayin_sci_ozgun',
    title: '',
    authorCount: 1,
    quartile: firstSub?.supportsQuartile ? 'Q1' : 'none',
    projectRole: 'yurutucu',
    quantity: 1,
    manualOverridePoints: '',
    note: '',
  };
}

export default function AcademicIncentiveTab({
  onOpenProfile,
  onOpenCv,
}: AcademicIncentiveTabProps) {
  const [profile, setProfile] = useState<AcademicProfile>(() => getAcademicProfile());
  const [state, setState] = useState<IncentiveCalculatorState>(() =>
    getIncentiveCalculatorState(getAcademicProfile())
  );
  const [filterCategory, setFilterCategory] = useState<IncentiveCategoryId | 'all'>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EntryFormState>(() => createInitialForm('yayin'));

  // Preview & export state
  const [showPreview, setShowPreview] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [previewPage, setPreviewPage] = useState(0);
  const [renderingPreview, setRenderingPreview] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    const syncProfile = () => setProfile(getAcademicProfile());
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const persistState = (next: IncentiveCalculatorState) => {
    setState(next);
    saveIncentiveCalculatorState(next);
  };

  const report = useMemo(() => calculateIncentiveReport(state, profile), [state, profile]);

  const filteredEntries = useMemo(() => {
    if (filterCategory === 'all') return report.entries;
    return report.entries.filter((e) => e.entry.category === filterCategory);
  }, [report.entries, filterCategory]);

  // Live preview of the form's calculated points before adding
  const formPreviewPoints = useMemo(() => {
    const catMeta = getCategoryMeta(form.category);
    const subType = getSubTypeById(form.subTypeId, form.category);
    const manualNum = Number(form.manualOverridePoints.replace(',', '.').trim());
    if (form.manualOverridePoints.trim() !== '' && Number.isFinite(manualNum) && manualNum >= 0) {
      return round2(manualNum);
    }
    const base = (catMeta.maxCap * subType.ratePercent) / 100;
    const k = catMeta.usesAuthorK ? getAuthorKFactor(form.authorCount) : 1;
    const p = subType.supportsQuartile ? QUARTILE_MULTIPLIERS[form.quartile]?.p ?? 1 : 1;
    const r = catMeta.usesProjectR ? PROJECT_ROLE_MULTIPLIERS[form.projectRole]?.r ?? 1 : 1;
    const qty = catMeta.usesQuantity ? Math.max(1, Math.floor(form.quantity || 1)) : 1;
    return round2(base * k * p * r * qty);
  }, [form]);

  // Debounced live A4 preview when user opens the preview panel
  useEffect(() => {
    if (!showPreview) return;
    let cancelled = false;
    setRenderingPreview(true);
    const timer = window.setTimeout(async () => {
      try {
        const pages = await renderIncentiveReportPages(state, profile);
        if (cancelled) return;
        const urls = pages.map((c) => c.toDataURL('image/jpeg', 0.88));
        setPreviewUrls(urls);
        setPreviewPage((prev) => Math.min(prev, Math.max(0, urls.length - 1)));
      } catch (err) {
        console.warn('Incentive preview render error:', err);
      } finally {
        if (!cancelled) setRenderingPreview(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showPreview, state, profile]);

  const openAddForm = (initialCat: IncentiveCategoryId = 'yayin') => {
    setEditingId(null);
    setForm(createInitialForm(initialCat));
    setShowForm(true);
  };

  const openEditForm = (entry: IncentiveEntry) => {
    setEditingId(entry.id);
    setForm({
      category: entry.category,
      subTypeId: entry.subTypeId,
      title: entry.title,
      authorCount: entry.authorCount,
      quartile: entry.quartile,
      projectRole: entry.projectRole,
      quantity: entry.quantity,
      manualOverridePoints:
        entry.manualOverridePoints !== null ? String(entry.manualOverridePoints) : '',
      note: entry.note,
    });
    setShowForm(true);
  };

  const handleCategoryChange = (category: IncentiveCategoryId) => {
    const firstSub = getSubTypesForCategory(category)[0];
    setForm((prev) => ({
      ...prev,
      category,
      subTypeId: firstSub?.id || prev.subTypeId,
      quartile: firstSub?.supportsQuartile ? (prev.quartile === 'none' ? 'Q1' : prev.quartile) : 'none',
    }));
  };

  const handleSubTypeChange = (subTypeId: string) => {
    const sub = getSubTypeById(subTypeId, form.category);
    setForm((prev) => ({
      ...prev,
      subTypeId,
      quartile: sub.supportsQuartile ? (prev.quartile === 'none' ? 'Q1' : prev.quartile) : 'none',
    }));
  };

  const handleSubmitEntry = (e: FormEvent) => {
    e.preventDefault();
    const sub = getSubTypeById(form.subTypeId, form.category);
    const title = form.title.trim() || sub.label;
    const rawManual = form.manualOverridePoints.replace(',', '.').trim();
    const parsedManual = rawManual === '' ? null : Number(rawManual);
    const manualOverridePoints =
      parsedManual !== null && Number.isFinite(parsedManual) && parsedManual >= 0
        ? round2(parsedManual)
        : null;

    if (editingId) {
      const nextEntries = state.entries.map((item) =>
        item.id === editingId
          ? {
              ...item,
              category: form.category,
              subTypeId: form.subTypeId,
              title,
              authorCount: Math.max(1, Math.floor(form.authorCount || 1)),
              quartile: form.quartile,
              projectRole: form.projectRole,
              quantity: Math.max(1, Math.floor(form.quantity || 1)),
              manualOverridePoints,
              note: form.note.trim(),
            }
          : item
      );
      persistState({ ...state, entries: nextEntries });
      toast.success('Faaliyet kaydı güncellendi.');
    } else {
      const newEntry: IncentiveEntry = {
        id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: form.category,
        subTypeId: form.subTypeId,
        title,
        authorCount: Math.max(1, Math.floor(form.authorCount || 1)),
        quartile: form.quartile,
        projectRole: form.projectRole,
        quantity: Math.max(1, Math.floor(form.quantity || 1)),
        included: true,
        manualOverridePoints,
        note: form.note.trim(),
        createdAt: Date.now(),
      };
      persistState({ ...state, entries: [newEntry, ...state.entries] });
      toast.success(`Faaliyet eklendi (${formatNum(formPreviewPoints)} puan).`);
    }

    setShowForm(false);
    setEditingId(null);
  };

  const handleToggleIncluded = (id: string, included: boolean) => {
    const nextEntries = state.entries.map((item) =>
      item.id === id ? { ...item, included } : item
    );
    persistState({ ...state, entries: nextEntries });
  };

  const handleDeleteEntry = (id: string) => {
    const nextEntries = state.entries.filter((item) => item.id !== id);
    persistState({ ...state, entries: nextEntries });
    toast.success('Faaliyet kaydı silindi.');
  };

  const handleImportFromCv = (matchYearOnly: boolean) => {
    const cv = getAcademicCvData();
    const totalCvItems = cv.publications.length + cv.projects.length + cv.awards.length;
    if (totalCvItems === 0) {
      toast.error('Akademik Özgeçmiş (CV) modülünde aktarılacak yayın, proje veya ödül kaydı bulunamadı.');
      return;
    }

    const imported = buildIncentiveEntriesFromCv(
      cv,
      state.entries,
      matchYearOnly ? state.year : null
    );

    if (imported.length === 0) {
      if (matchYearOnly) {
        const fallbackAll = buildIncentiveEntriesFromCv(cv, state.entries, null);
        if (fallbackAll.length > 0) {
          persistState({ ...state, entries: [...fallbackAll, ...state.entries] });
          toast.success(
            `${state.year} yılına eşleşen yeni kayıt yoktu; CV'deki tüm dönemlerden ${fallbackAll.length} kayıt aktarıldı.`
          );
          return;
        }
      }
      toast('CV kayıtlarınız zaten aktarılmış görünüyor.');
      return;
    }

    persistState({ ...state, entries: [...imported, ...state.entries] });
    toast.success(`Akademik CV'den ${imported.length} faaliyet kaydı aktarıldı.`);
  };

  const handleLoadSample = () => {
    const samples = createSampleIncentiveEntries();
    persistState({ ...state, entries: [...samples, ...state.entries] });
    toast.success('Örnek teşvik faaliyetleri yüklendi.');
  };

  const handleClearAll = () => {
    if (state.entries.length === 0) return;
    persistState({ ...state, entries: [] });
    toast.success('Tüm faaliyet kayıtları temizlendi.');
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const res = await downloadIncentiveReportPdf(state, profile);
      toast.success(`A4 PDF raporu indirildi (${res.pageCount} sayfa).`);
    } catch (err) {
      console.error(err);
      toast.error('PDF oluşturulurken hata oluştu.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportPng = async () => {
    setExportingPng(true);
    try {
      await downloadIncentiveReportPng(state, profile, {
        pageIndex: previewPage,
        stitchAll: previewUrls.length > 1,
      });
      toast.success('Teşvik raporu PNG olarak indirildi.');
    } catch (err) {
      console.error(err);
      toast.error('PNG oluşturulurken hata oluştu.');
    } finally {
      setExportingPng(false);
    }
  };

  const activeFormCatMeta = getCategoryMeta(form.category);
  const activeFormSubTypes = getSubTypesForCategory(form.category);
  const activeFormSubType = getSubTypeById(form.subTypeId, form.category);
  const hasProfile = hasAcademicProfileData(profile);
  const includedCount = state.entries.filter((e) => e.included).length;

  return (
    <div className="space-y-5">
      {/* TOP EXECUTIVE SCORE SUMMARY STRIP */}
      <section className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[var(--brand-fg)] shrink-0" />
              <h2 className="font-display font-bold text-lg sm:text-xl text-stone-900 dark:text-white">
                Akademik Teşvik Puanı Ön Hesaplayıcı
              </h2>
            </div>
            <p className="text-xs text-stone-500 dark:text-white/65 mt-1 leading-relaxed">
              YÖK Akademik Teşvik Ödeneği Yönetmeliği Tablo 1 kişi katsayısı ve Tablo 4 faaliyet tavanlarıyla {state.year} yılı ön puanınızı hesaplayın.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => handleImportFromCv(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-semibold border border-[#e6e2d6] dark:border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
              <span>CV&apos;den Aktar</span>
            </button>

            <button
              type="button"
              onClick={() => (showForm ? setShowForm(false) : openAddForm(filterCategory === 'all' ? 'yayin' : filterCategory))}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showForm ? 'Formu Kapat' : 'Faaliyet Ekle'}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Tabular KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3.5 border-t border-[#e6e2d6] dark:border-white/10">
          <div>
            <p className="text-xs text-stone-500 dark:text-white/60">Net Teşvik Puanı</p>
            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
              <span className="text-2xl sm:text-3xl font-display font-extrabold text-stone-900 dark:text-white">
                {formatNum(report.cappedTotal)}
              </span>
              <span className="text-xs font-semibold text-stone-500 dark:text-white/55">/ 100</span>
            </div>
          </div>

          <div className="lg:border-l lg:border-[#e6e2d6] lg:dark:border-white/10 lg:pl-4">
            <p className="text-xs text-stone-500 dark:text-white/60">30 Puan Alt Barajı</p>
            <div
              className={cn(
                'flex items-center gap-1.5 mt-1.5 text-sm font-bold tabular-nums',
                report.isEligible
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300'
              )}
            >
              {report.isEligible ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {report.isEligible
                  ? 'Hak Kazandı'
                  : `${formatNum(report.pointsNeededForThreshold)} puan eksik`}
              </span>
            </div>
          </div>

          <div className="lg:border-l lg:border-[#e6e2d6] lg:dark:border-white/10 lg:pl-4">
            <p className="text-xs text-stone-500 dark:text-white/60">Aktif Faaliyet</p>
            <p className="text-xl font-display font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
              {includedCount}
              <span className="text-xs font-normal text-stone-500 dark:text-white/55">
                {' '}/ {state.entries.length} kayıt
              </span>
            </p>
          </div>

          <div className="lg:border-l lg:border-[#e6e2d6] lg:dark:border-white/10 lg:pl-4">
            <p className="text-xs text-stone-500 dark:text-white/60">
              {report.estimatedMonthlyTl !== null ? 'Tahmini Aylık Ödenek' : 'Ünvan Oranı'}
            </p>
            <p className="text-xl font-display font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
              {report.estimatedMonthlyTl !== null
                ? formatTl(report.estimatedMonthlyTl)
                : `%${report.titleRatioPercent}`}
            </p>
          </div>
        </div>

        {/* 0-100 Progress Meter with 30-Point Threshold Marker */}
        <div className="space-y-1.5 pt-1">
          <div className="relative h-2.5 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-200',
                report.isEligible ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-500'
              )}
              style={{ width: `${Math.min(100, report.cappedTotal)}%` }}
            />
            {/* 30-point threshold indicator */}
            <div
              aria-hidden="true"
              title="30 Puan Alt Barajı"
              className="absolute top-0 bottom-0 left-[30%] w-0.5 bg-stone-900/55 dark:bg-white/75"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-white/55 tabular-nums">
            <span>0</span>
            <span className="font-semibold text-stone-700 dark:text-white/80">
              Baraj: 30 puan
            </span>
            <span>Tavan: 100 puan</span>
          </div>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Add Form & Activity List */}
        <div className="xl:col-span-7 space-y-4">
          {/* Add / Edit Form */}
          {showForm && (
            <form
              onSubmit={handleSubmitEntry}
              className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                  {editingId ? 'Faaliyet Kaydını Düzenle' : 'Yeni Akademik Faaliyet Ekle'}
                </h3>
                <span className="text-xs font-bold text-[var(--brand-fg)] tabular-nums">
                  Tahmini: {formatNum(formPreviewPoints)} puan
                </span>
              </div>

              {/* 9 Categories Picker */}
              <div>
                <span className={LABEL_CLASS}>Faaliyet Türü (Tavan Puan)</span>
                <div className="flex flex-wrap gap-1.5">
                  {INCENTIVE_CATEGORIES.map((cat) => {
                    const active = form.category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryChange(cat.id)}
                        className={cn(
                          'min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums',
                          active
                            ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
                            : 'bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/15 hover:border-[var(--brand-fg)]/50'
                        )}
                      >
                        {cat.shortLabel} ({cat.maxCap})
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-stone-500 dark:text-white/60 mt-1.5">
                  {activeFormCatMeta.description}
                </p>
              </div>

              {/* Sub-type Select */}
              <div>
                <label className={LABEL_CLASS}>Alt Faaliyet Türü (Tablo 4 Oranı)</label>
                <select
                  value={form.subTypeId}
                  onChange={(e) => handleSubTypeChange(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {activeFormSubTypes.map((st) => {
                    const baz = round2((activeFormCatMeta.maxCap * st.ratePercent) / 100);
                    return (
                      <option key={st.id} value={st.id}>
                        {st.label} — %{st.ratePercent} ({formatNum(baz)} baz puan)
                      </option>
                    );
                  })}
                </select>
                {activeFormSubType.hint && (
                  <p className="text-[11px] text-stone-500 dark:text-white/60 mt-1">
                    {activeFormSubType.hint}
                  </p>
                )}
              </div>

              {/* Title */}
              <div>
                <label className={LABEL_CLASS}>Eser / Proje / Faaliyet Adı</label>
                <input
                  type="text"
                  placeholder="Örn: SCI-Expanded Q1 makale başlığı veya proje adı"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              {/* Dynamic Coefficients Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {activeFormSubType.supportsQuartile && (
                  <div>
                    <label className={LABEL_CLASS}>Dergi Çeyrekliği (p)</label>
                    <select
                      value={form.quartile}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          quartile: e.target.value as JournalQuartile,
                        }))
                      }
                      className={INPUT_CLASS}
                    >
                      {(['Q1', 'Q2', 'Q3', 'Q4', 'AHCI'] as JournalQuartile[]).map((q) => (
                        <option key={q} value={q}>
                          {QUARTILE_MULTIPLIERS[q].label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {activeFormCatMeta.usesAuthorK && (
                  <div>
                    <label className={LABEL_CLASS}>
                      Yazar / Kişi Sayısı (k = {round2(getAuthorKFactor(form.authorCount))})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={form.authorCount}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          authorCount: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                  </div>
                )}

                {activeFormCatMeta.usesProjectR && (
                  <div>
                    <label className={LABEL_CLASS}>Projedeki Görev (r)</label>
                    <select
                      value={form.projectRole}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          projectRole: e.target.value as ProjectRole,
                        }))
                      }
                      className={INPUT_CLASS}
                    >
                      {(Object.keys(PROJECT_ROLE_MULTIPLIERS) as ProjectRole[]).map((role) => (
                        <option key={role} value={role}>
                          {PROJECT_ROLE_MULTIPLIERS[role].label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {activeFormCatMeta.usesQuantity && (
                  <div>
                    <label className={LABEL_CLASS}>Atıf Adedi</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={form.quantity}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          quantity: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                  </div>
                )}

                <div>
                  <label className={LABEL_CLASS}>Manuel Puan (Opsiyonel)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Otomatik hesaplanır"
                    value={form.manualOverridePoints}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, manualOverridePoints: e.target.value }))
                    }
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Kısa Not (İsteğe Bağlı)</label>
                <input
                  type="text"
                  placeholder="Örn: DOI, kanıt belge notu veya komisyon açıklaması"
                  value={form.note}
                  onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e6e2d6] dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-white/75 hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  {editingId ? 'Değişiklikleri Kaydet' : 'Faaliyeti Ekle'}
                </button>
              </div>
            </form>
          )}

          {/* Activities List Card */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                Faaliyet Kayıtları ({filteredEntries.length})
              </h3>

              <div className="flex items-center gap-2 flex-wrap">
                {state.entries.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-rose-600 dark:text-white/60 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Listeyi Temizle</span>
                  </button>
                )}
              </div>
            </div>

            {/* Category Filter Buttons */}
            {state.entries.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterCategory('all')}
                  className={cn(
                    'min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums',
                    filterCategory === 'all'
                      ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
                      : 'bg-white dark:bg-[#1d3540] text-stone-600 dark:text-white/75 border-[#e6e2d6] dark:border-white/15'
                  )}
                >
                  Tümü ({state.entries.length})
                </button>
                {report.categories
                  .filter((c) => c.entryCount > 0)
                  .map((c) => (
                    <button
                      key={c.meta.id}
                      type="button"
                      onClick={() => setFilterCategory(c.meta.id)}
                      className={cn(
                        'min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums',
                        filterCategory === c.meta.id
                          ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
                          : 'bg-white dark:bg-[#1d3540] text-stone-600 dark:text-white/75 border-[#e6e2d6] dark:border-white/15'
                      )}
                    >
                      {c.meta.shortLabel} ({c.entryCount})
                    </button>
                  ))}
              </div>
            )}

            {/* Empty State or Populated List */}
            {filteredEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#d8d2c4] dark:border-white/15 p-6 text-center space-y-3">
                <div className="w-11 h-11 mx-auto rounded-xl bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-white/70 flex items-center justify-center">
                  <Calculator className="w-5 h-5" />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h4 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                    {state.entries.length === 0
                      ? 'Henüz akademik faaliyet kaydı yok'
                      : 'Bu kategoride kayıt bulunmuyor'}
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-white/65 leading-relaxed">
                    Yayın, proje, atıf, bildiri veya ödül kayıtlarınızı ekleyebilir ya da Akademik Özgeçmiş (CV) modülünüzden tek tıkla aktarabilirsiniz.
                  </p>
                </div>
                {state.entries.length === 0 && (
                  <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                    <button
                      type="button"
                      onClick={() => openAddForm('yayin')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>İlk Faaliyeti Ekle</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleImportFromCv(true)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-800 dark:text-white text-xs font-semibold hover:bg-stone-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CV&apos;den Aktar</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/85 text-xs font-semibold hover:bg-stone-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <span>Örnek Veri Yükle</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#e6e2d6] dark:divide-white/10 border-t border-[#e6e2d6] dark:border-white/10">
                {filteredEntries.map((item) => (
                  <div
                    key={item.entry.id}
                    className={cn(
                      'py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-opacity',
                      !item.entry.included && 'opacity-55'
                    )}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="pt-0.5 shrink-0">
                        <Checkbox
                          size="sm"
                          checked={item.entry.included}
                          ariaLabel={`${item.entry.title} hesaba dahil et`}
                          onChange={(checked) => handleToggleIncluded(item.entry.id, checked)}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[var(--brand-fg)]">
                            {item.categoryMeta.shortLabel}
                          </span>
                          <span aria-hidden="true" className="text-stone-300 dark:text-white/25">
                            ·
                          </span>
                          <h4 className="font-display font-bold text-sm text-stone-900 dark:text-white break-words">
                            {item.entry.title}
                          </h4>
                        </div>

                        <p className="text-xs text-stone-500 dark:text-white/65 tabular-nums">
                          {item.subType.label}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-stone-500 dark:text-white/55 tabular-nums">
                          <span>{item.formulaText}</span>
                          {item.entry.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-xs">{item.entry.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 pl-7 sm:pl-0 shrink-0">
                      <div className="text-right tabular-nums">
                        <span className="block font-display font-extrabold text-base text-stone-900 dark:text-white">
                          {formatNum(item.effectivePoints)}
                        </span>
                        <span className="block text-[10px] text-stone-500 dark:text-white/55">
                          puan
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(item.entry)}
                          title="Düzenle"
                          aria-label={`${item.entry.title} düzenle`}
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-600 dark:text-white/75 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(item.entry.id)}
                          title="Sil"
                          aria-label={`${item.entry.title} sil`}
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 hover:bg-rose-500/15 text-stone-500 hover:text-rose-600 dark:text-white/70 dark:hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: 9-Category Cap Table, Settings & PDF/PNG Export */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
          {/* 9-Category Cap Breakdown */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                Faaliyet Türü Tavan Dağılımı
              </h3>
              <span className="text-xs text-stone-500 dark:text-white/60 tabular-nums">
                Ham: {formatNum(report.rawTotal)} · Net: {formatNum(report.cappedTotal)}
              </span>
            </div>

            <div className="space-y-2.5">
              {report.categories.map((cat) => {
                const pct = Math.min(100, (cat.cappedPoints / cat.meta.maxCap) * 100);
                return (
                  <div key={cat.meta.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span
                        className={cn(
                          'font-semibold',
                          cat.includedCount > 0
                            ? 'text-stone-900 dark:text-white'
                            : 'text-stone-400 dark:text-white/45'
                        )}
                      >
                        {cat.meta.label}
                        {cat.includedCount > 0 && (
                          <span className="font-normal text-stone-500 dark:text-white/55">
                            {' '}({cat.includedCount})
                          </span>
                        )}
                      </span>
                      <span className="font-semibold text-stone-700 dark:text-white/85">
                        {formatNum(cat.cappedPoints)}
                        <span className="font-normal text-stone-400 dark:text-white/45">
                          {' '}/ {cat.meta.maxCap}
                        </span>
                        {cat.isCapped && (
                          <span className="text-amber-600 dark:text-amber-300 font-bold"> · Tavan</span>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-200',
                          cat.isCapped
                            ? 'bg-amber-500'
                            : cat.cappedPoints > 0
                              ? 'bg-[var(--brand-active-bg)]'
                              : 'bg-transparent'
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Calculation Parameters & Report Export */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white">
              Hesaplama Ayarları ve Rapor Çıktısı
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>Faaliyet Yılı</label>
                <input
                  type="number"
                  min={2018}
                  max={2035}
                  value={state.year}
                  onChange={(e) =>
                    persistState({
                      ...state,
                      year: Math.max(2018, Math.min(2035, Number(e.target.value) || state.year)),
                    })
                  }
                  className={cn(INPUT_CLASS, 'tabular-nums')}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Ünvan Oranı</label>
                <select
                  value={
                    state.syncFromProfile && hasProfile
                      ? TITLE_INCENTIVE_RATIOS.find((r) => r.ratioPercent === report.titleRatioPercent)?.id || state.titleRatioId
                      : state.titleRatioId
                  }
                  disabled={state.syncFromProfile && hasProfile}
                  onChange={(e) => persistState({ ...state, titleRatioId: e.target.value })}
                  className={cn(INPUT_CLASS, 'disabled:opacity-65')}
                >
                  {TITLE_INCENTIVE_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} (%{r.ratioPercent})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>
                Brüt Aylık Referans Tutarı (TL — Opsiyonel Ödenek Tahmini)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Örn: güncel en yüksek devlet memuru brüt aylığı"
                value={state.baseSalaryReferenceTl}
                onChange={(e) =>
                  persistState({ ...state, baseSalaryReferenceTl: e.target.value })
                }
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
              {report.estimatedAnnualTl !== null && (
                <p className="text-xs text-stone-600 dark:text-white/75 mt-1.5 tabular-nums">
                  Tahmini Aylık: <strong>{formatTl(report.estimatedMonthlyTl || 0)}</strong> · 12 Aylık:{' '}
                  <strong>{formatTl(report.estimatedAnnualTl)}</strong>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Switch
                size="sm"
                label="Akademik Profilim ile eşle"
                checked={state.syncFromProfile}
                onChange={(checked) => persistState({ ...state, syncFromProfile: checked })}
              />
              <div className="flex items-center gap-2 shrink-0">
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-fg)] hover:underline cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Profil</span>
                  </button>
                )}
                {onOpenCv && (
                  <button
                    type="button"
                    onClick={onOpenCv}
                    className="text-xs font-semibold text-[var(--brand-fg)] hover:underline cursor-pointer"
                  >
                    CV&apos;ye Git
                  </button>
                )}
              </div>
            </div>

            {/* Report Theme Color */}
            <div className="grid grid-cols-4 gap-1.5">
              {(Object.keys(OFFICE_THEME_PALETTES) as OfficeCardTheme[]).map((tKey) => {
                const pal = OFFICE_THEME_PALETTES[tKey];
                const active = state.theme === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => persistState({ ...state, theme: tKey })}
                    title={pal.label}
                    className={cn(
                      'flex items-center justify-center gap-1.5 min-h-[34px] px-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer',
                      active
                        ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-fg)] text-stone-900 dark:text-white'
                        : 'bg-white dark:bg-[#1d3540] border-[#e6e2d6] dark:border-white/15 text-stone-600 dark:text-white/75'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: pal.primary }}
                    />
                    <span className="truncate">{pal.label.split(' ')[1] || pal.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Export Controls */}
            <div className="space-y-2 pt-2 border-t border-[#e6e2d6] dark:border-white/10">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs sm:text-sm font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-55"
              >
                {exportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                <span>{exportingPdf ? 'A4 PDF Hazırlanıyor...' : 'Ön Değerlendirme Raporu (A4 PDF)'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={exportingPng}
                  onClick={handleExportPng}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-semibold border border-[#e6e2d6] dark:border-white/10 transition-colors cursor-pointer disabled:opacity-55"
                >
                  <ImageDown className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
                  <span>PNG İndir</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-semibold border border-[#e6e2d6] dark:border-white/10 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
                  <span>{showPreview ? 'Önizlemeyi Gizle' : 'A4 Önizle'}</span>
                </button>
              </div>
            </div>

            {/* Optional Collapsible A4 Live Preview */}
            {showPreview && (
              <div className="space-y-2.5 pt-2 border-t border-[#e6e2d6] dark:border-white/10">
                {previewUrls.length > 1 && (
                  <div className="flex items-center justify-between text-xs text-stone-600 dark:text-white/75 tabular-nums">
                    <span>
                      Sayfa {previewPage + 1} / {previewUrls.length}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={previewPage <= 0}
                        onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
                        aria-label="Önceki sayfa"
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={previewPage >= previewUrls.length - 1}
                        onClick={() =>
                          setPreviewPage((p) => Math.min(previewUrls.length - 1, p + 1))
                        }
                        aria-label="Sonraki sayfa"
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="relative rounded-xl overflow-hidden border border-[#dcd6c8] dark:border-white/15 bg-stone-200/70 dark:bg-[#162932] aspect-[210/297] flex items-center justify-center">
                  {previewUrls[previewPage] ? (
                    <img
                      src={previewUrls[previewPage]}
                      alt={`Akademik teşvik ön değerlendirme sayfa ${previewPage + 1}`}
                      className="w-full h-full object-contain bg-white"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-xs text-stone-500 dark:text-white/60">
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Önizleme oluşturuluyor...</span>
                    </div>
                  )}

                  {renderingPreview && previewUrls.length > 0 && (
                    <div className="absolute top-2 right-2 rounded-lg bg-stone-900/75 text-white px-2 py-1 text-[11px] flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Güncelleniyor</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Legal/Regulation Disclaimer */}
            <div className="flex items-start gap-2 text-[11px] text-stone-500 dark:text-white/60 leading-relaxed pt-1">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-stone-400" />
              <span>
                Ön hazırlık amaçlıdır; kesin puanlama YÖK Akademik Teşvik Ödeneği Yönetmeliği kapsamında ilgili birim ve üniversite komisyonlarınca belirlenir.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
