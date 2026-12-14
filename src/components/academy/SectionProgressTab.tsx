import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Clock,
  Edit2,
  FileText,
  Landmark,
  Plus,
  Target,
  Trash2,
  X,
} from '../icons/AdaptiveIcon';
import {
  ACADEMY_DATA_CHANGED_EVENT,
  COURSE_GRADE_LEVELS,
  COURSE_GRADE_META,
  CourseGradeLevel,
  CourseSection,
  SectionCourse,
  WEEK_STATUS_META,
  WeekStatus,
  createSampleSemesterCourses,
  getSectionCourses,
  nextWeekStatus,
  resolveCourseGradeLevel,
  saveSectionCourses,
} from '../../lib/academyStorage';
import { cn } from '../../lib/utils';

interface SectionProgressTabProps {
  initialCourseId?: string | null;
  onOpenSyllabus?: (courseId: string) => void;
  onOpenMatrix?: (courseId: string) => void;
}

interface CourseFormState {
  id: string | null;
  gradeLevel: CourseGradeLevel;
  code: string;
  title: string;
  term: string;
  weekCount: number;
  scheduleLabel: string;
  parallelGroups: string;
}

const EMPTY_COURSE_FORM: CourseFormState = {
  id: null,
  gradeLevel: '1',
  code: '',
  title: '',
  term: '2025-2026 Bahar',
  weekCount: 14,
  scheduleLabel: '',
  parallelGroups: '',
};

type GradeFilterValue = 'all' | CourseGradeLevel;

function computeSectionStats(section: CourseSection, weekCount: number) {
  let done = 0;
  let partial = 0;
  let makeup = 0;
  let nextWeek: number | null = null;
  for (let w = 1; w <= weekCount; w++) {
    const st = section.weekStatuses[w] || 'pending';
    if (st === 'done') done += 1;
    else {
      if (nextWeek === null) nextWeek = w;
      if (st === 'partial') partial += 1;
      else if (st === 'makeup') makeup += 1;
    }
  }
  const percent = weekCount > 0 ? Math.round(((done + partial * 0.5) / weekCount) * 100) : 0;
  return { done, partial, makeup, percent, nextWeek };
}

function computeCourseSummary(course: SectionCourse) {
  const sections = course.sections.length > 0 ? course.sections : [];
  if (sections.length === 0) {
    return { percent: 0, done: 0, partial: 0, makeup: 0, nextWeek: 1 as number | null };
  }
  const allStats = sections.map((sec) => computeSectionStats(sec, course.weekCount));
  const avgPercent = Math.round(
    allStats.reduce((sum, item) => sum + item.percent, 0) / allStats.length
  );
  const avgDone = Math.round(allStats.reduce((sum, item) => sum + item.done, 0) / allStats.length);
  const totalPartial = allStats.reduce((sum, item) => sum + item.partial, 0);
  const totalMakeup = allStats.reduce((sum, item) => sum + item.makeup, 0);
  const nextWeek = allStats.find((s) => s.nextWeek !== null)?.nextWeek ?? null;
  return {
    percent: avgPercent,
    done: avgDone,
    partial: totalPartial,
    makeup: totalMakeup,
    nextWeek,
  };
}

export default function SectionProgressTab({
  initialCourseId,
  onOpenSyllabus,
  onOpenMatrix,
}: SectionProgressTabProps) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<SectionCourse[]>(() => getSectionCourses());
  const [gradeFilter, setGradeFilter] = useState<GradeFilterValue>('all');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(() => {
    const existing = getSectionCourses();
    if (initialCourseId && existing.some((c) => c.id === initialCourseId)) {
      return initialCourseId;
    }
    return existing[0]?.id ?? null;
  });

  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseForm, setCourseForm] = useState<CourseFormState>(EMPTY_COURSE_FORM);

  const [showAddGroup, setShowAddGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupSchedule, setNewGroupSchedule] = useState('');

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
      setGradeFilter('all');
    }
  }, [initialCourseId, courses]);

  const persistCourses = (next: SectionCourse[]) => {
    setCourses(next);
    saveSectionCourses(next);
  };

  // Sort courses naturally by grade level order then code/title
  const sortedCourses = useMemo(() => {
    return [...courses].sort((a, b) => {
      const gA = COURSE_GRADE_META[resolveCourseGradeLevel(a)].order;
      const gB = COURSE_GRADE_META[resolveCourseGradeLevel(b)].order;
      if (gA !== gB) return gA - gB;
      return (a.code || a.title).localeCompare(b.code || b.title, 'tr');
    });
  }, [courses]);

  // Count courses per class level
  const gradeCounts = useMemo(() => {
    const counts: Record<CourseGradeLevel, number> = {
      hazirlik: 0,
      '1': 0,
      '2': 0,
      '3': 0,
      '4': 0,
      '5': 0,
      '6': 0,
      yl: 0,
      dr: 0,
      ortak: 0,
    };
    sortedCourses.forEach((c) => {
      const g = resolveCourseGradeLevel(c);
      counts[g] += 1;
    });
    return counts;
  }, [sortedCourses]);

  // Always show 1-4. Sınıf plus any extra grade levels (Hazırlık, 5-6. Sınıf, YL, DR, Ortak) that have courses
  const visibleGradeFilters = useMemo(() => {
    const core: CourseGradeLevel[] = ['1', '2', '3', '4'];
    const extras: CourseGradeLevel[] = ['hazirlik', '5', '6', 'yl', 'dr', 'ortak'].filter(
      (g) => gradeCounts[g as CourseGradeLevel] > 0
    ) as CourseGradeLevel[];
    const combined = [...core, ...extras];
    return combined.sort((a, b) => COURSE_GRADE_META[a].order - COURSE_GRADE_META[b].order);
  }, [gradeCounts]);

  const filteredCourses = useMemo(() => {
    if (gradeFilter === 'all') return sortedCourses;
    return sortedCourses.filter((c) => resolveCourseGradeLevel(c) === gradeFilter);
  }, [sortedCourses, gradeFilter]);

  const activeCourse = useMemo(() => {
    if (filteredCourses.length === 0) return null;
    return filteredCourses.find((c) => c.id === selectedCourseId) || filteredCourses[0];
  }, [filteredCourses, selectedCourseId]);

  const handleLoadSampleSemester = () => {
    const samples = createSampleSemesterCourses();
    const next = [...samples, ...courses];
    persistCourses(next);
    setGradeFilter('all');
    setSelectedCourseId(samples[0].id);
    toast.success('1–4. sınıf örnek dönem dersleri yüklendi.');
  };

  const openCreateCourse = () => {
    const presetGrade: CourseGradeLevel = gradeFilter !== 'all' ? gradeFilter : '1';
    setCourseForm({
      ...EMPTY_COURSE_FORM,
      gradeLevel: presetGrade,
    });
    setShowCourseForm(true);
  };

  const openEditCourse = (course: SectionCourse) => {
    setCourseForm({
      id: course.id,
      gradeLevel: resolveCourseGradeLevel(course),
      code: course.code,
      title: course.title,
      term: course.term,
      weekCount: course.weekCount,
      scheduleLabel: course.sections[0]?.scheduleLabel || '',
      parallelGroups: course.sections.map((s) => s.name).join(', '),
    });
    setShowCourseForm(true);
  };

  const handleSaveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = courseForm.title.trim();
    if (!cleanTitle) {
      toast.error('Lütfen ders adını girin.');
      return;
    }
    const parsedWeeks = Math.floor(Number(courseForm.weekCount));
    const weekCount = Number.isFinite(parsedWeeks) && parsedWeeks >= 1 ? Math.min(52, parsedWeeks) : 14;

    if (courseForm.id) {
      const updated = courses.map((c) => {
        if (c.id !== courseForm.id) return c;
        const nextSections = c.sections.map((sec, idx) =>
          idx === 0 && c.sections.length === 1
            ? { ...sec, scheduleLabel: courseForm.scheduleLabel.trim() }
            : sec
        );
        return {
          ...c,
          gradeLevel: courseForm.gradeLevel,
          code: courseForm.code.trim().toLocaleUpperCase('tr-TR'),
          title: cleanTitle,
          term: courseForm.term.trim(),
          weekCount,
          sections: nextSections,
          updatedAt: Date.now(),
        };
      });
      persistCourses(updated);
      setShowCourseForm(false);
      toast.success('Ders bilgileri güncellendi.');
      return;
    }

    const parsedGroups = courseForm.parallelGroups
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalNames = parsedGroups.length > 0 ? parsedGroups : ['Genel Sınıf'];

    const newCourse: SectionCourse = {
      id: `course-${Date.now()}`,
      gradeLevel: courseForm.gradeLevel,
      code: courseForm.code.trim().toLocaleUpperCase('tr-TR'),
      title: cleanTitle,
      term: courseForm.term.trim() || 'Güncel Dönem',
      weekCount,
      topics: {},
      sections: finalNames.map((name, idx) => ({
        id: `sec-${Date.now()}-${idx}`,
        name,
        scheduleLabel: idx === 0 ? courseForm.scheduleLabel.trim() : '',
        lastNote: '',
        weekStatuses: {},
      })),
      updatedAt: Date.now(),
    };

    const next = [newCourse, ...courses];
    persistCourses(next);
    if (gradeFilter !== 'all' && gradeFilter !== courseForm.gradeLevel) {
      setGradeFilter(courseForm.gradeLevel);
    }
    setSelectedCourseId(newCourse.id);
    setShowCourseForm(false);
    toast.success(`${COURSE_GRADE_META[courseForm.gradeLevel].label} dersi eklendi.`);
  };

  const handleDeleteCourse = (courseId: string) => {
    const next = courses.filter((c) => c.id !== courseId);
    persistCourses(next);
    if (selectedCourseId === courseId) {
      setSelectedCourseId(next[0]?.id ?? null);
    }
    toast.success('Ders silindi.');
  };

  const updateActiveCourse = (updater: (course: SectionCourse) => SectionCourse) => {
    if (!activeCourse) return;
    const next = courses.map((c) =>
      c.id === activeCourse.id ? { ...updater(c), updatedAt: Date.now() } : c
    );
    persistCourses(next);
  };

  const handleCycleWeekStatus = (sectionId: string, week: number) => {
    updateActiveCourse((course) => ({
      ...course,
      sections: course.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const nextStatus = nextWeekStatus(sec.weekStatuses[week]);
        return {
          ...sec,
          weekStatuses: {
            ...sec.weekStatuses,
            [week]: nextStatus,
          },
        };
      }),
    }));
  };

  const handleTopicChange = (week: number, value: string) => {
    updateActiveCourse((course) => ({
      ...course,
      topics: {
        ...course.topics,
        [week]: value,
      },
    }));
  };

  const handleSectionFieldChange = (
    sectionId: string,
    field: 'lastNote' | 'scheduleLabel',
    value: string
  ) => {
    updateActiveCourse((course) => ({
      ...course,
      sections: course.sections.map((sec) =>
        sec.id === sectionId ? { ...sec, [field]: value } : sec
      ),
    }));
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newGroupName.trim();
    if (!cleanName) {
      toast.error('Grup veya şube adı girin (örn. 2. Öğretim veya B Şubesi).');
      return;
    }
    const newSec: CourseSection = {
      id: `sec-${Date.now()}`,
      name: cleanName,
      scheduleLabel: newGroupSchedule.trim(),
      lastNote: '',
      weekStatuses: {},
    };
    updateActiveCourse((course) => {
      // If the existing single group was named "Genel Sınıf", rename it gracefully to "1. Grup" only if helpful, or keep it clear
      const updatedExisting =
        course.sections.length === 1 && course.sections[0].name === 'Genel Sınıf'
          ? [{ ...course.sections[0], name: '1. Grup / Normal Öğr.' }]
          : course.sections;
      return {
        ...course,
        sections: [...updatedExisting, newSec],
      };
    });
    setNewGroupName('');
    setNewGroupSchedule('');
    setShowAddGroup(false);
    toast.success(`${cleanName} eklendi.`);
  };

  const handleRemoveGroup = (sectionId: string) => {
    if (!activeCourse || activeCourse.sections.length <= 1) {
      toast.error('Bir derste en az bir takip grubu bulunmalıdır.');
      return;
    }
    updateActiveCourse((course) => ({
      ...course,
      sections: course.sections.filter((s) => s.id !== sectionId),
    }));
    toast.success('Paralel grup kaldırıldı.');
  };

  // Detect progress drift when a course has multiple parallel groups
  const driftNotice = useMemo(() => {
    if (!activeCourse || activeCourse.sections.length < 2) return null;
    const stats = activeCourse.sections.map((sec) => ({
      name: sec.name,
      ...computeSectionStats(sec, activeCourse.weekCount),
    }));
    const sorted = [...stats].sort((a, b) => b.done - a.done);
    const diff = sorted[0].done - sorted[sorted.length - 1].done;
    if (diff >= 1) {
      return `${sorted[0].name} şu an ${sorted[sorted.length - 1].name} grubunun ${diff} hafta önünde ilerliyor.`;
    }
    return null;
  }, [activeCourse]);

  const activeGradeMeta = activeCourse
    ? COURSE_GRADE_META[resolveCourseGradeLevel(activeCourse)]
    : null;
  const hasMultipleGroups = Boolean(activeCourse && activeCourse.sections.length > 1);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
            Sınıf ve Ders Takibi
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
            1., 2., 3., 4. sınıf ve lisansüstü derslerinizi sınıf düzeyine göre düzenleyip haftalık ilerlemesini takip edin.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => navigate('/bologna')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-[#e6e2d6] dark:border-white/15 bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/85 hover:bg-stone-100 dark:hover:bg-white/10 transition-all cursor-pointer"
          >
            <Landmark className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
            <span>Bologna&apos;dan Aktar</span>
          </button>
          {courses.length === 0 && (
            <button
              type="button"
              onClick={handleLoadSampleSemester}
              className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-[#e6e2d6] dark:border-white/15 bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/85 hover:bg-stone-100 dark:hover:bg-white/10 transition-all cursor-pointer"
            >
              Örnek Dönem Yükle
            </button>
          )}
          <button
            type="button"
            onClick={openCreateCourse}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs sm:text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Yeni Ders Ekle</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Course Form */}
      {showCourseForm && (
        <form
          onSubmit={handleSaveCourse}
          className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 p-4 sm:p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-stone-900 dark:text-white">
              {courseForm.id ? 'Ders Bilgilerini Düzenle' : 'Yeni Ders Oluştur'}
            </h3>
            <button
              type="button"
              onClick={() => setShowCourseForm(false)}
              className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/60 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Formu kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Class Level Selector */}
          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1.5">
              Sınıf Düzeyi *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COURSE_GRADE_LEVELS.map((level) => {
                const isSelected = courseForm.gradeLevel === level.value;
                return (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => setCourseForm((p) => ({ ...p, gradeLevel: level.value }))}
                    className={cn(
                      'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                      isSelected
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-xs'
                        : 'bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/15 hover:border-[var(--brand-soft-border)]'
                    )}
                  >
                    {level.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Ders Kodu
              </label>
              <input
                type="text"
                value={courseForm.code}
                onChange={(e) => setCourseForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="Örn. BMÜ 204"
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            <div className="sm:col-span-6">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Ders Adı *
              </label>
              <input
                type="text"
                required
                value={courseForm.title}
                onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Örn. Veri Yapıları ve Algoritmalar"
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Hafta Sayısı
              </label>
              <input
                type="number"
                min={1}
                max={52}
                value={courseForm.weekCount}
                onChange={(e) =>
                  setCourseForm((p) => ({ ...p, weekCount: Number(e.target.value) }))
                }
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Dönem
              </label>
              <input
                type="text"
                value={courseForm.term}
                onChange={(e) => setCourseForm((p) => ({ ...p, term: e.target.value }))}
                placeholder="Örn. 2025-2026 Bahar"
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            <div className={courseForm.id ? 'sm:col-span-8' : 'sm:col-span-4'}>
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Gün / Saat / Derslik
              </label>
              <input
                type="text"
                value={courseForm.scheduleLabel}
                onChange={(e) => setCourseForm((p) => ({ ...p, scheduleLabel: e.target.value }))}
                placeholder="Örn. Salı 10:00 · Amfi 2"
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            {!courseForm.id && (
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Paralel Grup / Şube (isteğe bağlı)
                </label>
                <input
                  type="text"
                  value={courseForm.parallelGroups}
                  onChange={(e) => setCourseForm((p) => ({ ...p, parallelGroups: e.target.value }))}
                  placeholder="Boş bırakılabilir (örn. 1. Öğr., 2. Öğr.)"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowCourseForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-white/70 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] hover:opacity-95 cursor-pointer"
            >
              {courseForm.id ? 'Değişiklikleri Kaydet' : 'Dersi Oluştur'}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {courses.length === 0 ? (
        <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
            <CheckSquare className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">
              Henüz ders eklenmedi
            </h3>
            <p className="text-sm text-stone-500 dark:text-white/65 leading-relaxed">
              1., 2., 3., 4. sınıf ve lisansüstü düzeylerde girdiğiniz tüm dersleri tek listede toplayın; hangi derste kaçıncı haftada kaldığınızı, telafi konularını ve ders notlarınızı kolayca izleyin.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
            <button
              type="button"
              onClick={openCreateCourse}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>İlk Dersi Ekle</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/bologna')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/85 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-white/5 cursor-pointer"
            >
              <Landmark className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>Bologna&apos;dan Ders Aktar</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSampleSemester}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/85 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-white/5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>1–4. Sınıf Örnek Dönem Yükle</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Class-Level Filter Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setGradeFilter('all')}
              className={cn(
                'shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                gradeFilter === 'all'
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-xs'
                  : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/10 hover:border-[var(--brand-soft-border)]'
              )}
            >
              <span>Tüm Sınıflar</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-md text-[10px] tabular-nums',
                  gradeFilter === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-white/70'
                )}
              >
                {courses.length}
              </span>
            </button>

            {visibleGradeFilters.map((grade) => {
              const meta = COURSE_GRADE_META[grade];
              const count = gradeCounts[grade];
              const isSelected = gradeFilter === grade;
              return (
                <button
                  key={grade}
                  type="button"
                  onClick={() => setGradeFilter(grade)}
                  className={cn(
                    'shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                    isSelected
                      ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-xs'
                      : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/10 hover:border-[var(--brand-soft-border)]',
                    count === 0 && !isSelected && 'opacity-60'
                  )}
                >
                  <span>{meta.label}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-md text-[10px] tabular-nums',
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-white/70'
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Filtered Empty Grade State */}
          {filteredCourses.length === 0 ? (
            <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-stone-700 dark:text-white/85">
                {gradeFilter !== 'all' ? COURSE_GRADE_META[gradeFilter].label : 'Bu sınıf'} için henüz ders eklenmedi.
              </p>
              <button
                type="button"
                onClick={openCreateCourse}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {gradeFilter !== 'all'
                    ? `${COURSE_GRADE_META[gradeFilter].label} Dersi Ekle`
                    : 'Yeni Ders Ekle'}
                </span>
              </button>
            </div>
          ) : (
            <>
              {/* Class-Grouped Semester Overview Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredCourses.map((course) => {
                  const isSelected = activeCourse?.id === course.id;
                  const grade = resolveCourseGradeLevel(course);
                  const gradeMeta = COURSE_GRADE_META[grade];
                  const summary = computeCourseSummary(course);
                  const nextTopic =
                    summary.nextWeek && course.topics[summary.nextWeek]
                      ? course.topics[summary.nextWeek]
                      : null;

                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setSelectedCourseId(course.id)}
                      className={cn(
                        'text-left rounded-2xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3',
                        isSelected
                          ? 'bg-white dark:bg-[#1d3540] border-[var(--brand-fg)] ring-2 ring-[var(--brand-fg)]/20 shadow-sm'
                          : 'bg-[#fcfbf9] dark:bg-[#264653] border-[#e6e2d6] dark:border-white/10 hover:border-[var(--brand-soft-border)]'
                      )}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={cn(
                                'text-[10px] font-bold px-2 py-0.5 rounded-md border',
                                gradeMeta.badgeClass
                              )}
                            >
                              {gradeMeta.shortLabel}
                            </span>
                            {course.code && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/75">
                                {course.code}
                              </span>
                            )}
                            {course.sections.length > 1 && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-white/65">
                                {course.sections.length} Grup
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-extrabold text-[var(--brand-fg)] tabular-nums shrink-0">
                            %{summary.percent}
                          </span>
                        </div>

                        <div>
                          <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white line-clamp-2 leading-snug">
                            {course.title}
                          </h3>
                          {course.sections[0]?.scheduleLabel && (
                            <p className="text-[11px] text-stone-500 dark:text-white/55 flex items-center gap-1 mt-1 truncate">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span className="truncate">{course.sections[0].scheduleLabel}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="h-1.5 rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--brand-active-bg)] transition-all duration-300"
                            style={{ width: `${summary.percent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-stone-500 dark:text-white/60 truncate">
                            {summary.nextWeek
                              ? nextTopic
                                ? `${summary.nextWeek}. Hf: ${nextTopic}`
                                : `Sıradaki: ${summary.nextWeek}. Hafta`
                              : 'Tüm haftalar tamamlandı'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {summary.partial > 0 && (
                              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                {summary.partial} yarım
                              </span>
                            )}
                            {summary.makeup > 0 && (
                              <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                {summary.makeup} telafi
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Course Detail & 14-Week Tracker */}
              {activeCourse && activeGradeMeta && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={cn(
                              'text-xs font-bold px-2.5 py-0.5 rounded-md border',
                              activeGradeMeta.badgeClass
                            )}
                          >
                            {activeGradeMeta.label}
                          </span>
                          {activeCourse.code && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border border-[var(--brand-soft-border)]">
                              {activeCourse.code}
                            </span>
                          )}
                          {activeCourse.term && (
                            <span className="text-xs font-medium text-stone-500 dark:text-white/60">
                              {activeCourse.term}
                            </span>
                          )}
                          <span className="text-xs font-medium text-stone-400 dark:text-white/45">
                            · {activeCourse.weekCount} Hafta
                            {hasMultipleGroups ? ` · ${activeCourse.sections.length} Grup` : ''}
                          </span>
                        </div>
                        <h3 className="text-lg font-display font-extrabold text-stone-900 dark:text-white mt-1.5">
                          {activeCourse.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        {onOpenSyllabus && (
                          <button
                            type="button"
                            onClick={() => onOpenSyllabus(activeCourse.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border border-[var(--brand-soft-border)] hover:opacity-90 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>İzlence &amp; Föy</span>
                          </button>
                        )}
                        {onOpenMatrix && (
                          <button
                            type="button"
                            onClick={() => onOpenMatrix(activeCourse.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/85 hover:bg-stone-200 dark:hover:bg-white/15 cursor-pointer"
                          >
                            <Target className="w-3.5 h-3.5" />
                            <span>ÖÇ Matrisi</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowAddGroup((v) => !v)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/85 hover:bg-stone-200 dark:hover:bg-white/15 cursor-pointer"
                          title="Aynı dersi birden fazla grup veya şubeye veriyorsanız ekleyin"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Paralel Grup</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCourse(activeCourse)}
                          className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/70 dark:hover:bg-white/10 cursor-pointer"
                          title="Dersi Düzenle"
                          aria-label="Dersi Düzenle"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCourse(activeCourse.id)}
                          className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                          title="Dersi Sil"
                          aria-label="Dersi Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Add Parallel Group Inline Form */}
                    {showAddGroup && (
                      <form
                        onSubmit={handleAddGroup}
                        className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 flex flex-col sm:flex-row gap-2.5"
                      >
                        <input
                          type="text"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          placeholder="Grup / şube adı (örn. 2. Öğretim veya B Şubesi)"
                          className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                        <input
                          type="text"
                          value={newGroupSchedule}
                          onChange={(e) => setNewGroupSchedule(e.target.value)}
                          placeholder="Gün / Saat / Derslik (isteğe bağlı)"
                          className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            className="px-3.5 py-2 rounded-lg bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                          >
                            Ekle
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddGroup(false)}
                            className="px-2.5 py-2 rounded-lg text-xs text-stone-500 hover:bg-stone-200/70 dark:text-white/60 dark:hover:bg-white/10 cursor-pointer"
                          >
                            İptal
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Drift Alert (only relevant when course has 2+ parallel groups) */}
                    {driftNotice && (
                      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="font-medium">{driftNotice}</span>
                      </div>
                    )}

                    {/* Class / Group Summary & "Nerede Kaldım?" Notes */}
                    <div
                      className={cn(
                        'grid gap-3',
                        hasMultipleGroups ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                      )}
                    >
                      {activeCourse.sections.map((section) => {
                        const stats = computeSectionStats(section, activeCourse.weekCount);
                        return (
                          <div
                            key={section.id}
                            className="rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 p-3.5 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <h4 className="font-display font-bold text-sm text-stone-900 dark:text-white truncate">
                                  {hasMultipleGroups ? section.name : 'Ders Durum Özeti'}
                                </h4>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                  <input
                                    type="text"
                                    value={section.scheduleLabel}
                                    onChange={(e) =>
                                      handleSectionFieldChange(
                                        section.id,
                                        'scheduleLabel',
                                        e.target.value
                                      )
                                    }
                                    placeholder="Gün / Saat / Derslik ekleyin (örn. Salı 10:00 · Amfi 2)"
                                    className="w-full text-[11px] bg-transparent text-stone-600 dark:text-white/70 placeholder:text-stone-400 dark:placeholder:text-white/35 outline-none focus:text-stone-900 dark:focus:text-white"
                                  />
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-bold text-[var(--brand-fg)] tabular-nums">
                                  %{stats.percent}
                                </span>
                                {hasMultipleGroups && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveGroup(section.id)}
                                    className="p-1 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                                    title="Grubu Kaldır"
                                    aria-label="Grubu Kaldır"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Progress Bar */}
                            <div className="h-2 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--brand-active-bg)] transition-all duration-300"
                                style={{ width: `${stats.percent}%` }}
                              />
                            </div>

                            <div className="flex items-center gap-3 text-[11px] text-stone-500 dark:text-white/60 flex-wrap">
                              <span className="inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                {stats.done} / {activeCourse.weekCount} hafta işlendi
                              </span>
                              {stats.partial > 0 && (
                                <span className="text-amber-700 dark:text-amber-300 font-medium">
                                  {stats.partial} yarım
                                </span>
                              )}
                              {stats.makeup > 0 && (
                                <span className="text-rose-700 dark:text-rose-300 font-medium">
                                  {stats.makeup} telafi
                                </span>
                              )}
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/55 mb-1">
                                Nerede Kaldım? Notu
                              </label>
                              <textarea
                                rows={2}
                                value={section.lastNote}
                                onChange={(e) =>
                                  handleSectionFieldChange(section.id, 'lastNote', e.target.value)
                                }
                                placeholder="Örn. 5. slaytta kalındı, haftaya örnek çözümüyle başlanacak..."
                                className="w-full px-2.5 py-2 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 text-xs text-stone-800 dark:text-white/90 outline-none focus:border-[var(--brand-fg)] resize-none"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Weekly Curriculum Table */}
                  <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-[#e6e2d6] dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <h4 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                          {hasMultipleGroups
                            ? 'Haftalık Müfredat ve Paralel Grup Takibi'
                            : 'Haftalık Ders İlerleme Planı'}
                        </h4>
                        <p className="text-[11px] text-stone-500 dark:text-white/60">
                          Durumu değiştirmek için kutucuğa dokunun: Bekliyor → İşlendi → Yarım → Telafi
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="inline-flex items-center rounded-lg border border-[#e6e2d6] dark:border-white/15 bg-white dark:bg-[#1d3540] overflow-hidden text-xs">
                          <button
                            type="button"
                            disabled={activeCourse.weekCount <= 1}
                            onClick={() =>
                              updateActiveCourse((c) => ({
                                ...c,
                                weekCount: Math.max(1, c.weekCount - 1),
                              }))
                            }
                            className="px-2.5 py-1 font-bold text-stone-600 dark:text-white/80 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                            title="Hafta sayısını 1 azalt"
                          >
                            −
                          </button>
                          <span className="px-2.5 py-1 font-bold text-stone-800 dark:text-white tabular-nums border-x border-[#e6e2d6] dark:border-white/10">
                            {activeCourse.weekCount} Hafta
                          </span>
                          <button
                            type="button"
                            disabled={activeCourse.weekCount >= 52}
                            onClick={() =>
                              updateActiveCourse((c) => ({
                                ...c,
                                weekCount: Math.min(52, c.weekCount + 1),
                              }))
                            }
                            className="px-2.5 py-1 font-bold text-stone-600 dark:text-white/80 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                            title="1 hafta daha ekle"
                          >
                            +
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(['done', 'partial', 'makeup'] as WeekStatus[]).map((st) => (
                            <span
                              key={st}
                              className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-bold',
                                WEEK_STATUS_META[st].badgeClass
                              )}
                            >
                              {WEEK_STATUS_META[st].label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[520px]">
                        <thead>
                          <tr className="border-b border-[#e6e2d6] dark:border-white/10 bg-stone-50/70 dark:bg-white/5 text-[11px] font-bold text-stone-500 dark:text-white/60 uppercase tracking-wider">
                            <th className="py-2.5 px-4 w-20">Hafta</th>
                            <th className="py-2.5 px-3">Konu Başlığı</th>
                            {activeCourse.sections.map((sec) => (
                              <th key={sec.id} className="py-2.5 px-3 text-center w-32">
                                {hasMultipleGroups ? sec.name : 'Durum'}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e6e2d6]/70 dark:divide-white/10">
                          {Array.from(
                            { length: activeCourse.weekCount },
                            (_, idx) => idx + 1
                          ).map((week) => (
                            <tr
                              key={week}
                              className="hover:bg-stone-50/60 dark:hover:bg-white/[0.03] transition-colors"
                            >
                              <td className="py-2.5 px-4 font-mono text-xs font-bold text-stone-500 dark:text-white/60 tabular-nums whitespace-nowrap">
                                {week}. Hafta
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="text"
                                  value={activeCourse.topics[week] || ''}
                                  onChange={(e) => handleTopicChange(week, e.target.value)}
                                  placeholder={`${week}. hafta konusunu yazın...`}
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-transparent hover:bg-white dark:hover:bg-[#1d3540] focus:bg-white dark:focus:bg-[#1d3540] border border-transparent focus:border-[var(--brand-fg)] text-xs sm:text-sm text-stone-800 dark:text-white outline-none transition-colors"
                                />
                              </td>
                              {activeCourse.sections.map((sec) => {
                                const status: WeekStatus = sec.weekStatuses[week] || 'pending';
                                const meta = WEEK_STATUS_META[status];
                                return (
                                  <td key={sec.id} className="py-2 px-3 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleCycleWeekStatus(sec.id, week)}
                                      className={cn(
                                        'w-full min-h-[34px] px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-all active:scale-95 cursor-pointer',
                                        meta.cellClass
                                      )}
                                      title={`${hasMultipleGroups ? `${sec.name} · ` : ''}${week}. Hafta: ${meta.label} (değiştirmek için tıklayın)`}
                                    >
                                      {meta.short}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
