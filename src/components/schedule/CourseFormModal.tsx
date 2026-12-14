/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { X, Check, BookOpen, AlertCircle } from '../icons/AdaptiveIcon';
import { CourseItem, DayOfWeek } from '../../types/schedule';
import {
  upsertCourse,
  getStoredCourses,
  hasTimeOverlap,
  setActiveGrade,
} from '../../lib/scheduleStorage';
import { useModalScrollLock } from '../../lib/scrollLock';
import {
  SCHEDULE_FORM_GRADE_OPTIONS,
  getScheduleGradeLabel,
  isValidSelectableGrade,
} from '../../lib/scheduleGrades';
import toast from 'react-hot-toast';

export interface CourseFormQueueInfo {
  current: number;
  total: number;
  onSkip?: () => void;
}

interface CourseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Existing course being edited (has an id) */
  initialCourse?: CourseItem | null;
  /** Pre-filled draft for adding a new course (e.g. from Bologna) */
  prefillCourse?: Partial<CourseItem> | null;
  /** Optional subtitle explaining the prefill source */
  sourceLabel?: string;
  /** Optional queue indicator when adding multiple courses in sequence */
  queueInfo?: CourseFormQueueInfo;
  /** Custom primary submit button text */
  submitLabel?: string;
  /** Switch active grade in scheduleStorage on save (useful from Bologna) */
  switchActiveGradeOnSave?: boolean;
  /** Suppress default toast when caller displays its own bridge toast */
  suppressDefaultToast?: boolean;
  /** Whether to close modal immediately after save (default true) */
  closeOnSave?: boolean;
  onSaved: (course?: CourseItem) => void;
  defaultGrade?: number;
}

const DAYS: DayOfWeek[] = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const CATEGORY_OPTIONS = ['Zorunlu', 'Seçmeli', 'Ortak'] as const;

export default function CourseFormModal({
  isOpen,
  onClose,
  initialCourse,
  prefillCourse,
  sourceLabel,
  queueInfo,
  submitLabel,
  switchActiveGradeOnSave = false,
  suppressDefaultToast = false,
  closeOnSave = true,
  onSaved,
  defaultGrade = 1,
}: CourseFormModalProps) {
  const seed = initialCourse ?? prefillCourse ?? null;
  const isEditing = Boolean(initialCourse);

  const [grade, setGrade] = useState<number>(seed?.grade ?? defaultGrade ?? 1);
  const [day, setDay] = useState<DayOfWeek>(seed?.day ?? 'Pazartesi');
  const [department, setDepartment] = useState<string>(seed?.department ?? '');
  const [category, setCategory] = useState<string>(seed?.category ?? 'Zorunlu');
  const [startTime, setStartTime] = useState<string>(seed?.startTime ?? '08:30');
  const [endTime, setEndTime] = useState<string>(seed?.endTime ?? '10:15');
  const [courseCode, setCourseCode] = useState<string>(seed?.courseCode ?? '');
  const [courseName, setCourseName] = useState<string>(seed?.courseName ?? '');
  const [ects, setEcts] = useState<string>(
    seed?.ects !== undefined && seed?.ects !== null ? String(seed.ects) : ''
  );
  const [localCredit, setLocalCredit] = useState<string>(seed?.localCredit ?? '');
  const [classroom, setClassroom] = useState<string>(seed?.classroom ?? '');
  const [instructor, setInstructor] = useState<string>(seed?.instructor ?? '');
  const [color, setColor] = useState<string>(seed?.color ?? '#0284c7');
  const [notes, setNotes] = useState<string>(seed?.notes ?? '');
  const [mounted, setMounted] = useState(false);

  useModalScrollLock(isOpen);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    const activeSeed = initialCourse ?? prefillCourse ?? null;
    if (activeSeed) {
      setGrade(activeSeed.grade ?? defaultGrade ?? 1);
      setDay(activeSeed.day ?? 'Pazartesi');
      setDepartment(activeSeed.department ?? '');
      setCategory(activeSeed.category ?? 'Zorunlu');
      setStartTime(activeSeed.startTime ?? '08:30');
      setEndTime(activeSeed.endTime ?? '10:15');
      setCourseCode(activeSeed.courseCode ?? '');
      setCourseName(activeSeed.courseName ?? '');
      setEcts(
        activeSeed.ects !== undefined && activeSeed.ects !== null
          ? String(activeSeed.ects)
          : ''
      );
      setLocalCredit(activeSeed.localCredit ?? '');
      setClassroom(activeSeed.classroom ?? '');
      setInstructor(activeSeed.instructor ?? '');
      setColor(activeSeed.color ?? '#0284c7');
      setNotes(activeSeed.notes ?? '');
    } else {
      setGrade(defaultGrade ?? 1);
      setDay('Pazartesi');
      setDepartment('');
      setCategory('Zorunlu');
      setStartTime('08:30');
      setEndTime('10:15');
      setCourseCode('');
      setCourseName('');
      setEcts('');
      setLocalCredit('');
      setClassroom('');
      setInstructor('');
      setColor('#0284c7');
      setNotes('');
    }
  }, [initialCourse, prefillCourse, isOpen, defaultGrade]);

  // Live schedule conflict check for immediate feedback while picking day/time
  const overlappingCourse = useMemo(() => {
    if (!isOpen || !startTime || !endTime || endTime <= startTime) return null;
    const all = getStoredCourses();
    return (
      all.find(
        (c) =>
          c.id !== initialCourse?.id &&
          c.grade === grade &&
          c.day === day &&
          hasTimeOverlap({ startTime, endTime }, c)
      ) || null
    );
  }, [isOpen, initialCourse?.id, grade, day, startTime, endTime]);

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) {
      toast.error('Lütfen ders adını girin.');
      return;
    }

    if (endTime <= startTime) {
      toast.error('Bitiş saati başlangıç saatinden sonra olmalıdır.');
      return;
    }

    const parsedEcts = ects.trim() ? Number(ects.replace(',', '.')) : undefined;
    const validEcts =
      parsedEcts !== undefined && !Number.isNaN(parsedEcts) && parsedEcts > 0
        ? parsedEcts
        : undefined;

    const course: CourseItem = {
      id:
        initialCourse?.id ||
        `course-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      grade,
      gradeLabel: getScheduleGradeLabel(grade),
      department: department.trim(),
      category: category.trim() || 'Zorunlu',
      day,
      startTime,
      endTime,
      courseCode: courseCode.trim().toLocaleUpperCase('tr'),
      courseName: courseName.trim(),
      classroom: classroom.trim() || 'Belirtilmedi',
      instructor: instructor.trim() || 'Belirtilmedi',
      ects: validEcts,
      localCredit: localCredit.trim() || undefined,
      branch: initialCourse?.branch,
      notes: notes.trim() || undefined,
      color,
      isEnrolled: initialCourse ? initialCourse.isEnrolled : true,
    };

    const existing = getStoredCourses().filter(
      (c) =>
        c.id !== course.id &&
        c.grade === course.grade &&
        c.day === course.day &&
        hasTimeOverlap(course, c)
    );

    upsertCourse(course);
    if (switchActiveGradeOnSave && isValidSelectableGrade(course.grade)) {
      setActiveGrade(course.grade);
    }

    if (!suppressDefaultToast) {
      if (existing.length > 0) {
        toast.success(
          `Ders kaydedildi (Çakışma: ${day} ${startTime}-${endTime} aralığında ${existing[0].courseName} dersi mevcut).`
        );
      } else {
        toast.success(isEditing ? 'Ders güncellendi' : 'Yeni ders eklendi');
      }
    }

    onSaved(course);
    if (closeOnSave) {
      onClose();
    }
  };

  const inputClass =
    'w-full min-w-0 max-w-full box-border min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[var(--app-card)] text-stone-800 dark:text-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-fg)]/40 [color-scheme:light] dark:[color-scheme:dark]';

  const modalTitle = isEditing
    ? 'Dersi Düzenle'
    : prefillCourse
      ? 'Ders Programına Ekle'
      : 'Yeni Ders Ekle';

  const resolvedSubmitLabel =
    submitLabel ||
    (queueInfo && queueInfo.current < queueInfo.total
      ? 'Kaydet ve Sonraki'
      : prefillCourse
        ? 'Programıma Ekle'
        : 'Kaydet');

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 backdrop-blur-[2px] overflow-x-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="modal-gpu-layer relative w-full max-w-[min(28rem,calc(100vw-1.5rem))] max-h-[88dvh] flex flex-col bg-[#fcfbf9] dark:bg-[#162235] rounded-2xl sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-white/12 overflow-hidden mx-auto"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-3 bg-white/75 dark:bg-white/[0.03] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-base font-display font-bold text-stone-900 dark:text-white truncate">
                  {modalTitle}
                </h2>
                {queueInfo && queueInfo.total > 1 && (
                  <span className="text-xs font-semibold text-[var(--brand-fg)] tabular-nums shrink-0">
                    · {queueInfo.current}/{queueInfo.total}
                  </span>
                )}
              </div>
              {sourceLabel && (
                <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                  {sourceLabel}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 rounded-xl cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto overflow-x-hidden"
        >
          {/* Course Schedule Slot: Day & Times */}
          <div className="space-y-3 min-w-0">
            <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              Gün, Saat ve Derslik Bilgileri
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Gün *
                </label>
                <select
                  value={day}
                  onChange={(e) => setDay(e.target.value as DayOfWeek)}
                  className={inputClass}
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Sınıf
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(Number(e.target.value))}
                  className={inputClass}
                >
                  {SCHEDULE_FORM_GRADE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Başlangıç Saati *
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Bitiş Saati *
                </label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            {overlappingCourse && (
              <div className="px-3 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="min-w-0 break-words">
                  Bu saat aralığında <strong>{overlappingCourse.courseName}</strong> ({overlappingCourse.startTime}–{overlappingCourse.endTime}) dersiniz bulunuyor.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Öğretim Elemanı
                </label>
                <input
                  type="text"
                  placeholder="Örn: Doç. Dr. Ahmet Yılmaz"
                  value={instructor}
                  onChange={(e) => setInstructor(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Derslik / Salon
                </label>
                <input
                  type="text"
                  placeholder="Örn: D-203 veya Lab 1"
                  value={classroom}
                  onChange={(e) => setClassroom(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-stone-200/70 dark:border-white/10 pt-3.5 space-y-3 min-w-0">
            <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              Ders Bilgileri {prefillCourse ? '· Bologna verisiyle dolduruldu' : ''}
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Ders Kodu
                </label>
                <input
                  type="text"
                  placeholder="BM201"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className={`${inputClass} uppercase font-mono`}
                />
              </div>
              <div className="col-span-2 min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Ders Adı *
                </label>
                <input
                  type="text"
                  placeholder="Veri Yapıları"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  AKTS
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  step="1"
                  placeholder="5"
                  value={ects}
                  onChange={(e) => setEcts(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Kredi
                </label>
                <input
                  type="text"
                  placeholder="3"
                  value={localCredit}
                  onChange={(e) => setLocalCredit(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="min-w-0">
                <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                  Türü
                </label>
                <select
                  value={CATEGORY_OPTIONS.includes(category as any) ? category : 'Zorunlu'}
                  onChange={(e) => setCategory(e.target.value)}
                  className={inputClass}
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="min-w-0">
              <label className="block text-stone-700 dark:text-stone-200 font-medium mb-1">
                Bölüm / Program
              </label>
              <input
                type="text"
                placeholder="Örn: Bilgisayar Mühendisliği"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              {queueInfo?.onSkip && (
                <button
                  type="button"
                  onClick={queueInfo.onSkip}
                  className="min-h-[42px] px-3 py-2 text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white rounded-xl hover:bg-stone-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Bu Dersi Atla
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-3.5 sm:px-4 py-2 text-xs sm:text-sm text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white font-medium cursor-pointer rounded-xl hover:bg-stone-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              >
                İptal
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-4 sm:px-5 py-2 bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] hover:opacity-95 active:scale-[0.98] rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-all shadow-sm whitespace-nowrap"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{resolvedSubmitLabel}</span>
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
