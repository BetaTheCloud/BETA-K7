import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileDown,
  FileText,
  Landmark,
  Layers,
  Plus,
  Trash2,
  X,
} from '../icons/AdaptiveIcon';
import {
  ACADEMY_DATA_CHANGED_EVENT,
  DEFAULT_SYLLABUS_META,
  EMPTY_WEEKLY_SHEET,
  SectionCourse,
  SyllabusAssessmentItem,
  WeeklyTeachingSheet,
  createSampleSectionCourse,
  getAcademicProfile,
  getOfficeCardProfile,
  getSectionCourses,
  resolveEffectiveOfficeProfile,
  saveSectionCourses,
} from '../../lib/academyStorage';
import {
  downloadCourseBookletPdf,
  downloadCourseSyllabusPdf,
  downloadWeeklySheetPdf,
} from '../../lib/academyBookletExport';
import { cn } from '../../lib/utils';

type SubMode = 'syllabus' | 'sheets';

interface SyllabusBookletTabProps {
  initialCourseId?: string | null;
}

export default function SyllabusBookletTab({ initialCourseId }: SyllabusBookletTabProps) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<SectionCourse[]>(() => getSectionCourses());
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(() => {
    const existing = getSectionCourses();
    if (initialCourseId && existing.some((c) => c.id === initialCourseId)) {
      return initialCourseId;
    }
    return existing[0]?.id ?? null;
  });

  const [subMode, setSubMode] = useState<SubMode>('syllabus');
  const [activeWeek, setActiveWeek] = useState<number>(1);
  const [newOutcomeText, setNewOutcomeText] = useState('');
  const [exporting, setExporting] = useState<'syllabus' | 'sheet' | 'booklet' | null>(null);

  useEffect(() => {
    const sync = (ev?: Event) => {
      const area = (ev as CustomEvent | undefined)?.detail?.area;
      if (area && area !== 'progress') return;
      setCourses(getSectionCourses());
    };
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const appliedInitialCourseRef = useRef<string | null>(
    initialCourseId && courses.some((c) => c.id === initialCourseId) ? initialCourseId : null
  );

  useEffect(() => {
    if (!initialCourseId) {
      appliedInitialCourseRef.current = null;
      return;
    }
    if (
      appliedInitialCourseRef.current !== initialCourseId &&
      courses.some((c) => c.id === initialCourseId)
    ) {
      appliedInitialCourseRef.current = initialCourseId;
      setSelectedCourseId(initialCourseId);
    }
  }, [initialCourseId, courses]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0] || null,
    [courses, selectedCourseId]
  );

  const persistCourses = (next: SectionCourse[]) => {
    setCourses(next);
    saveSectionCourses(next);
  };

  const updateActiveCourse = (updater: (course: SectionCourse) => SectionCourse) => {
    if (!activeCourse) return;
    const next = courses.map((c) =>
      c.id === activeCourse.id ? { ...updater(c), updatedAt: Date.now() } : c
    );
    persistCourses(next);
  };

  const handleLoadSample = () => {
    const sample = createSampleSectionCourse();
    const next = [sample, ...courses];
    persistCourses(next);
    setSelectedCourseId(sample.id);
    toast.success('Örnek ders, izlence ve haftalık föyler yüklendi.');
  };

  const syllabus = activeCourse?.syllabus || DEFAULT_SYLLABUS_META;
  const totalWeight = useMemo(
    () => syllabus.assessmentWeights.reduce((acc, w) => acc + (Number(w.percent) || 0), 0),
    [syllabus.assessmentWeights]
  );

  const updateSyllabus = (updater: (prev: typeof syllabus) => typeof syllabus) => {
    updateActiveCourse((course) => ({
      ...course,
      syllabus: updater(course.syllabus || DEFAULT_SYLLABUS_META),
    }));
  };

  const handleAddWeight = () => {
    const item: SyllabusAssessmentItem = {
      id: `w-${Date.now()}`,
      label: 'Ödev / Proje',
      percent: Math.max(0, 100 - totalWeight),
    };
    updateSyllabus((s) => ({ ...s, assessmentWeights: [...s.assessmentWeights, item] }));
  };

  const handleUpdateWeight = (id: string, patch: Partial<SyllabusAssessmentItem>) => {
    updateSyllabus((s) => ({
      ...s,
      assessmentWeights: s.assessmentWeights.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  };

  const handleRemoveWeight = (id: string) => {
    updateSyllabus((s) => ({
      ...s,
      assessmentWeights: s.assessmentWeights.filter((w) => w.id !== id),
    }));
  };

  const handleAddOutcome = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newOutcomeText.trim();
    if (!clean) return;
    updateActiveCourse((course) => ({
      ...course,
      outcomes: [...(course.outcomes || []), clean],
    }));
    setNewOutcomeText('');
  };

  const handleRemoveOutcome = (idx: number) => {
    updateActiveCourse((course) => ({
      ...course,
      outcomes: (course.outcomes || []).filter((_, i) => i !== idx),
    }));
  };

  const currentSheet: WeeklyTeachingSheet =
    activeCourse?.weeklySheets?.[activeWeek] || EMPTY_WEEKLY_SHEET;

  const updateCurrentSheet = (patch: Partial<WeeklyTeachingSheet>) => {
    updateActiveCourse((course) => ({
      ...course,
      weeklySheets: {
        ...(course.weeklySheets || {}),
        [activeWeek]: {
          ...(course.weeklySheets?.[activeWeek] || EMPTY_WEEKLY_SHEET),
          ...patch,
        },
      },
    }));
  };

  const authoredWeekSet = useMemo(() => {
    const set = new Set<number>();
    if (!activeCourse?.weeklySheets) return set;
    Object.entries(activeCourse.weeklySheets).forEach(([wk, sh]) => {
      if (
        sh &&
        (sh.summary.trim() ||
          sh.keyConcepts.trim() ||
          sh.classExamples.trim() ||
          sh.readings.trim() ||
          sh.homework.trim())
      ) {
        set.add(Number(wk));
      }
    });
    return set;
  }, [activeCourse]);

  const handleExportSyllabus = async () => {
    if (!activeCourse || exporting) return;
    setExporting('syllabus');
    try {
      const academic = getAcademicProfile();
      const office = resolveEffectiveOfficeProfile(getOfficeCardProfile(), academic);
      const res = await downloadCourseSyllabusPdf(activeCourse, academic, office);
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Ders izlencesi PDF oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportWeeklySheet = async () => {
    if (!activeCourse || exporting) return;
    setExporting('sheet');
    try {
      const academic = getAcademicProfile();
      const res = await downloadWeeklySheetPdf(activeCourse, activeWeek, academic);
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Haftalık föy PDF oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportBooklet = async () => {
    if (!activeCourse || exporting) return;
    setExporting('booklet');
    try {
      const academic = getAcademicProfile();
      const res = await downloadCourseBookletPdf(activeCourse, academic);
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Dönemlik ders kitapçığı PDF oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
            Ders İzlencesi ve Ders Föyü Kitapçığı
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
            Bologna ders bilgilerinizi ve Akademik Profilinizi birleştirerek A4 Ders İzlencesi (Syllabus), haftalık ders föyleri ve kapaklı dönemlik kitapçık üretin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/bologna')}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
        >
          <Landmark className="w-4 h-4" />
          <span>Bologna&apos;dan Ders Aktar</span>
        </button>
      </div>

      {courses.length === 0 ? (
        <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">
              Başlamak için bir ders seçin
            </h3>
            <p className="text-sm text-stone-500 dark:text-white/65 leading-relaxed">
              Bologna Bilgi Paketi&apos;nden verdiğiniz dersi tek tıkla Akademi&apos;ye aktarabilir veya örnek bir dersle izlence ve kitapçık yapısını hemen inceleyebilirsiniz.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => navigate('/bologna')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
            >
              <Landmark className="w-4 h-4" />
              <span>Bologna&apos;ya Git</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/85 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-white/5 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>Örnek Ders Yükle</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Course Selector Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {courses.map((course) => {
              const isSelected = activeCourse?.id === course.id;
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setActiveWeek(1);
                  }}
                  className={cn(
                    'shrink-0 px-3.5 py-2 rounded-xl border text-left transition-all cursor-pointer',
                    isSelected
                      ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-sm'
                      : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/10 hover:border-[var(--brand-soft-border)]'
                  )}
                >
                  <div className="flex items-center gap-2">
                    {course.code && (
                      <span
                        className={cn(
                          'text-[10px] font-bold px-1.5 py-0.5 rounded',
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/70'
                        )}
                      >
                        {course.code}
                      </span>
                    )}
                    <span className="text-xs sm:text-sm font-bold truncate max-w-[210px]">
                      {course.title}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeCourse && (
            <>
              {/* Sub-mode Switcher + Primary PDF Export Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-3.5">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setSubMode('syllabus')}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
                      subMode === 'syllabus'
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                        : 'text-stone-600 dark:text-white/70'
                    )}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Ders İzlencesi (Syllabus)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubMode('sheets')}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer',
                      subMode === 'sheets'
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                        : 'text-stone-600 dark:text-white/70'
                    )}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Ders Föyleri ({authoredWeekSet.size}/{activeCourse.weekCount})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={handleExportSyllabus}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{exporting === 'syllabus' ? 'Hazırlanıyor...' : 'İzlence PDF'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={exporting !== null}
                    onClick={handleExportBooklet}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer disabled:opacity-50"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>
                      {exporting === 'booklet' ? 'Hazırlanıyor...' : 'Dönemlik Kitapçık PDF'}
                    </span>
                  </button>
                </div>
              </div>

              {subMode === 'syllabus' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: Course Info & Bologna Outcomes */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
                      <h3 className="font-display font-bold text-base text-stone-900 dark:text-white">
                        Bologna Ders Künyesi ve Kapsam
                      </h3>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/60 mb-1">
                            AKTS
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={activeCourse.ects ?? ''}
                            onChange={(e) =>
                              updateActiveCourse((c) => ({
                                ...c,
                                ects: e.target.value ? Number(e.target.value) : undefined,
                              }))
                            }
                            placeholder="Örn. 5"
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm font-bold text-stone-900 dark:text-white outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/60 mb-1">
                            Kredi
                          </label>
                          <input
                            type="text"
                            value={activeCourse.credit ?? ''}
                            onChange={(e) =>
                              updateActiveCourse((c) => ({ ...c, credit: e.target.value }))
                            }
                            placeholder="Örn. 3"
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm font-bold text-stone-900 dark:text-white outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/60 mb-1">
                            Ders Türü
                          </label>
                          <select
                            value={activeCourse.courseType || 'Zorunlu'}
                            onChange={(e) =>
                              updateActiveCourse((c) => ({ ...c, courseType: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
                          >
                            <option value="Zorunlu">Zorunlu</option>
                            <option value="Seçmeli">Seçmeli</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/60 mb-1">
                            Eğitim Dili
                          </label>
                          <input
                            type="text"
                            value={activeCourse.language || 'Türkçe'}
                            onChange={(e) =>
                              updateActiveCourse((c) => ({ ...c, language: e.target.value }))
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Dersin Amacı ve Kapsamı
                        </label>
                        <textarea
                          rows={3}
                          value={activeCourse.description || ''}
                          onChange={(e) =>
                            updateActiveCourse((c) => ({ ...c, description: e.target.value }))
                          }
                          placeholder="Dersin genel amacını ve öğrencilere kazandıracağı temel yetkinlikleri yazın..."
                          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                        />
                      </div>
                    </div>

                    {/* Bologna Outcomes */}
                    <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-stone-900 dark:text-white">
                          Bologna Öğrenme Çıktıları ({(activeCourse.outcomes || []).length})
                        </h3>
                        <span className="text-[11px] text-stone-400 dark:text-white/50">
                          ÖÇ–Soru Matrisi ile ortak kullanılır
                        </span>
                      </div>

                      {(activeCourse.outcomes || []).length === 0 ? (
                        <p className="text-xs text-stone-500 dark:text-white/60">
                          Henüz öğrenme çıktısı tanımlanmadı. Aşağıdan ekleyebilir veya Bologna&apos;dan ders aktarabilirsiniz.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {(activeCourse.outcomes || []).map((oc, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 text-xs sm:text-sm"
                            >
                              <span className="px-2 py-0.5 rounded-md bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] font-display font-bold text-[11px] shrink-0 mt-0.5">
                                ÖÇ{idx + 1}
                              </span>
                              <span className="flex-1 text-stone-800 dark:text-white/90 leading-relaxed">
                                {oc}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveOutcome(idx)}
                                className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer shrink-0"
                                aria-label="Çıktıyı sil"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <form onSubmit={handleAddOutcome} className="flex gap-2">
                        <input
                          type="text"
                          value={newOutcomeText}
                          onChange={(e) => setNewOutcomeText(e.target.value)}
                          placeholder="Yeni öğrenme çıktısı ekle..."
                          className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ekle</span>
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Right: Assessment Weights, Resources & Rules */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-stone-900 dark:text-white">
                          Değerlendirme Ağırlıkları
                        </h3>
                        <span
                          className={cn(
                            'text-xs font-bold px-2.5 py-0.5 rounded-lg tabular-nums',
                            totalWeight === 100
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          )}
                        >
                          Toplam: %{totalWeight}
                        </span>
                      </div>

                      {totalWeight !== 100 && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-900 dark:text-amber-200">
                          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>Değerlendirme yüzdelerinin toplamı %100 olmalıdır.</span>
                        </div>
                      )}

                      <div className="space-y-2">
                        {syllabus.assessmentWeights.map((item) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) =>
                                handleUpdateWeight(item.id, { label: e.target.value })
                              }
                              className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                            />
                            <div className="relative w-20 shrink-0">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={item.percent}
                                onChange={(e) =>
                                  handleUpdateWeight(item.id, {
                                    percent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                                  })
                                }
                                className="w-full pl-2.5 pr-6 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm font-bold text-right text-stone-900 dark:text-white outline-none tabular-nums"
                              />
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 font-bold">
                                %
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveWeight(item.id)}
                              className="p-2 text-stone-400 hover:text-rose-600 cursor-pointer"
                              aria-label="Bileşeni sil"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleAddWeight}
                        className="w-full py-2 rounded-xl border border-dashed border-[#d6d0c0] dark:border-white/20 text-xs font-bold text-stone-600 dark:text-white/75 hover:bg-stone-50 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ölçme Bileşeni Ekle</span>
                      </button>
                    </div>

                    <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Temel ve Yardımcı Kaynaklar
                        </label>
                        <textarea
                          rows={3}
                          value={syllabus.resources}
                          onChange={(e) =>
                            updateSyllabus((s) => ({ ...s, resources: e.target.value }))
                          }
                          placeholder="Ders kitabı, makaleler veya dijital kaynak listesi..."
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Devam ve Değerlendirme Kuralları
                        </label>
                        <textarea
                          rows={3}
                          value={syllabus.attendancePolicy}
                          onChange={(e) =>
                            updateSyllabus((s) => ({ ...s, attendancePolicy: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Sınıf İçi İletişim / Ek Bilgilendirme
                        </label>
                        <textarea
                          rows={2}
                          value={syllabus.classroomNotes}
                          onChange={(e) =>
                            updateSyllabus((s) => ({ ...s, classroomNotes: e.target.value }))
                          }
                          placeholder="İsteğe bağlı ek açıklama..."
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* WEEKLY TEACHING SHEETS & COURSE BOOKLET WORKSPACE */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: Week Selector List */}
                  <div className="lg:col-span-4 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-3 space-y-1.5 max-h-[540px] overflow-y-auto">
                    <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/50">
                      Haftalık Föyler ({authoredWeekSet.size}/{activeCourse.weekCount} hazır)
                    </p>
                    {Array.from({ length: activeCourse.weekCount }, (_, idx) => idx + 1).map(
                      (week) => {
                        const isSelected = activeWeek === week;
                        const isAuthored = authoredWeekSet.has(week);
                        const topic = activeCourse.topics[week]?.trim();
                        return (
                          <button
                            key={week}
                            type="button"
                            onClick={() => setActiveWeek(week)}
                            className={cn(
                              'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer border',
                              isSelected
                                ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-2xs'
                                : 'bg-white dark:bg-[#1d3540] border-[#e6e2d6]/80 dark:border-white/10 text-stone-700 dark:text-white/85 hover:border-[var(--brand-soft-border)]'
                            )}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-display font-bold">
                                {week}. Hafta
                              </div>
                              <div
                                className={cn(
                                  'text-[11px] truncate',
                                  isSelected ? 'text-white/80' : 'text-stone-500 dark:text-white/55'
                                )}
                              >
                                {topic || 'Konu başlığı girilmedi'}
                              </div>
                            </div>
                            {isAuthored && (
                              <CheckCircle2
                                className={cn(
                                  'w-4 h-4 shrink-0',
                                  isSelected
                                    ? 'text-white'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                )}
                              />
                            )}
                          </button>
                        );
                      }
                    )}
                  </div>

                  {/* Right: Selected Week Teaching Sheet Editor */}
                  <div className="lg:col-span-8 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#e6e2d6] dark:border-white/10">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-fg)]">
                          {activeWeek}. Hafta Ders Föyü
                        </span>
                        <h3 className="font-display font-extrabold text-base sm:text-lg text-stone-900 dark:text-white">
                          {activeCourse.topics[activeWeek]?.trim() || `${activeWeek}. Hafta İçeriği`}
                        </h3>
                      </div>

                      <button
                        type="button"
                        disabled={exporting !== null}
                        onClick={handleExportWeeklySheet}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>
                          {exporting === 'sheet'
                            ? 'Hazırlanıyor...'
                            : `${activeWeek}. Hafta Föyü PDF`}
                        </span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        Hafta Konu Başlığı (Sınıf ve Ders Takibi ile eşzamanlı)
                      </label>
                      <input
                        type="text"
                        value={activeCourse.topics[activeWeek] || ''}
                        onChange={(e) =>
                          updateActiveCourse((c) => ({
                            ...c,
                            topics: { ...c.topics, [activeWeek]: e.target.value },
                          }))
                        }
                        placeholder={`${activeWeek}. hafta konu başlığını girin...`}
                        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm font-semibold text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        Konu Özeti ve Ders İçeriği
                      </label>
                      <textarea
                        rows={4}
                        value={currentSheet.summary}
                        onChange={(e) => updateCurrentSheet({ summary: e.target.value })}
                        placeholder="Bu hafta derste aktarılacak temel açıklamaları ve çerçeveyi özetleyin..."
                        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        Temel Kavramlar ve Anahtar Terimler
                      </label>
                      <input
                        type="text"
                        value={currentSheet.keyConcepts}
                        onChange={(e) => updateCurrentSheet({ keyConcepts: e.target.value })}
                        placeholder="Örn. Değişken, Hipotez, Örneklem, Geçerlilik"
                        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        Sınıf İçi Örnekler / Uygulama Soruları
                      </label>
                      <textarea
                        rows={3}
                        value={currentSheet.classExamples}
                        onChange={(e) => updateCurrentSheet({ classExamples: e.target.value })}
                        placeholder="Derste çözülecek örnek problem, vaka çalışması veya tartışma soruları..."
                        className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Okuma Listesi ve Kaynak Sayfaları
                        </label>
                        <textarea
                          rows={2}
                          value={currentSheet.readings}
                          onChange={(e) => updateCurrentSheet({ readings: e.target.value })}
                          placeholder="Kitap bölümü, makale veya sayfa aralığı..."
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Haftalık Ödev / Sonraki Derse Hazırlık
                        </label>
                        <textarea
                          rows={2}
                          value={currentSheet.homework}
                          onChange={(e) => updateCurrentSheet({ homework: e.target.value })}
                          placeholder="Öğrencilerin gelecek haftaya hazırlaması gereken görev..."
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
