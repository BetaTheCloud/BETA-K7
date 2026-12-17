/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Ödev / Proje / Sunum Ekleme & Düzenleme Modalı
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Save,
  BookOpen,
  Calendar,
  Clock,
  Bell,
  BellOff,
  FileCheck,
  Flag
} from '../icons/AdaptiveIcon';
import {
  AssignmentCategory,
  AssignmentItem,
  AssignmentPriority,
  CourseItem
} from '../../types/schedule';
import {
  ASSIGNMENT_CATEGORY_META,
  ASSIGNMENT_PRIORITY_META,
  upsertAssignment
} from '../../lib/scheduleAssignmentsStorage';
import { formatIsoDateOffset } from '../../lib/utils';
import { useModalScrollLock } from '../../lib/scrollLock';
import {
  SCHEDULE_FORM_GRADE_OPTIONS,
  getScheduleGradeLabel,
} from '../../lib/scheduleGrades';
import toast from 'react-hot-toast';

interface AssignmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: CourseItem[];
  defaultGrade?: number;
  initialCourse?: CourseItem | null;
  initialAssignment?: AssignmentItem | null;
  onSaved?: (item: AssignmentItem) => void;
}

const CATEGORIES: AssignmentCategory[] = ['odev', 'proje', 'sunum', 'rapor'];
const PRIORITIES: AssignmentPriority[] = ['low', 'medium', 'high'];

export default function AssignmentFormModal({
  isOpen,
  onClose,
  courses,
  defaultGrade = 1,
  initialCourse,
  initialAssignment,
  onSaved
}: AssignmentFormModalProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [customCourseName, setCustomCourseName] = useState('');
  const [customCourseCode, setCustomCourseCode] = useState('');
  const [customGrade, setCustomGrade] = useState<number>(defaultGrade > 0 ? defaultGrade : 1);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AssignmentCategory>('odev');
  const [dueDate, setDueDate] = useState(() => formatIsoDateOffset(3));
  const [dueTime, setDueTime] = useState('23:59');
  const [priority, setPriority] = useState<AssignmentPriority>('medium');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [notes, setNotes] = useState('');

  useModalScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;

    if (initialAssignment) {
      const matchedCourse = initialAssignment.courseId
        ? courses.find((c) => c.id === initialAssignment.courseId)
        : undefined;
      setSelectedCourseId(matchedCourse ? matchedCourse.id : 'custom');
      setCustomCourseName(initialAssignment.courseName || '');
      setCustomCourseCode(initialAssignment.courseCode || '');
      setCustomGrade(initialAssignment.grade ?? defaultGrade ?? 1);
      setTitle(initialAssignment.title || '');
      setCategory(initialAssignment.category || 'odev');
      setDueDate(initialAssignment.dueDate || formatIsoDateOffset(3));
      setDueTime(initialAssignment.dueTime || '23:59');
      setPriority(initialAssignment.priority || 'medium');
      setReminderEnabled(initialAssignment.reminderEnabled);
      setNotes(initialAssignment.notes || '');
    } else if (initialCourse) {
      setSelectedCourseId(initialCourse.id);
      setCustomCourseName(initialCourse.courseName);
      setCustomCourseCode(initialCourse.courseCode || '');
      setCustomGrade(initialCourse.grade ?? defaultGrade ?? 1);
      setTitle('');
      setCategory('odev');
      setDueDate(formatIsoDateOffset(3));
      setDueTime('23:59');
      setPriority('medium');
      setReminderEnabled(true);
      setNotes('');
    } else {
      const gradeCourses =
        defaultGrade > 0 ? courses.filter((c) => c.grade === defaultGrade) : courses;
      const fallbackCourse = gradeCourses[0] || courses[0];
      if (fallbackCourse) {
        setSelectedCourseId(fallbackCourse.id);
        setCustomGrade(fallbackCourse.grade ?? defaultGrade ?? 1);
      } else {
        setSelectedCourseId('custom');
        setCustomGrade(defaultGrade > 0 ? defaultGrade : 1);
      }
      setCustomCourseName('');
      setCustomCourseCode('');
      setTitle('');
      setCategory('odev');
      setDueDate(formatIsoDateOffset(3));
      setDueTime('23:59');
      setPriority('medium');
      setReminderEnabled(true);
      setNotes('');
    }
  }, [isOpen, initialAssignment, initialCourse, courses, defaultGrade]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const isCustomCourse = selectedCourseId === 'custom' || courses.length === 0;
  const activeCourse = !isCustomCourse
    ? courses.find((c) => c.id === selectedCourseId) || initialCourse || null
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      toast.error('Lütfen ödev veya proje başlığını yazın.');
      return;
    }

    if (!dueDate.trim()) {
      toast.error('Lütfen son teslim tarihini seçin.');
      return;
    }

    let courseId: string | undefined;
    let courseName = '';
    let courseCode = '';
    let grade = customGrade;
    let gradeLabel = getScheduleGradeLabel(grade);

    if (activeCourse) {
      courseId = activeCourse.id;
      courseName = activeCourse.courseName;
      courseCode = activeCourse.courseCode || '';
      grade = typeof activeCourse.grade === 'number' ? activeCourse.grade : 1;
      gradeLabel = activeCourse.gradeLabel || getScheduleGradeLabel(grade);
    } else {
      if (!customCourseName.trim()) {
        toast.error('Lütfen ilişkili ders adını girin.');
        return;
      }
      courseName = customCourseName.trim();
      courseCode = customCourseCode.trim().toUpperCase();
    }

    const saved = upsertAssignment({
      id: initialAssignment?.id,
      courseId,
      courseCode,
      courseName,
      grade,
      gradeLabel,
      title: title.trim(),
      category,
      dueDate: dueDate.trim(),
      dueTime: dueTime.trim() || '23:59',
      priority,
      isCompleted: initialAssignment?.isCompleted ?? false,
      completedAt: initialAssignment?.completedAt,
      reminderEnabled,
      notes: notes.trim()
    });

    toast.success(
      initialAssignment ? 'Teslim görevi güncellendi.' : 'Ödev / proje teslim takibine eklendi.'
    );
    onSaved?.(saved);
    onClose();
  };

  if (typeof document === 'undefined' || !isOpen) return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[125] flex items-center justify-center p-3 sm:p-5 overflow-hidden">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 bg-stone-950/75 backdrop-blur-[2px] z-0"
        />

        {/* Dialog */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assignment-modal-title"
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-lg max-h-[90vh] bg-[#fcfbf9] dark:bg-[#1d3540] rounded-3xl shadow-2xl border border-stone-200 dark:border-white/10 flex flex-col overflow-hidden text-stone-900 dark:text-white modal-gpu-layer"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-stone-200/80 dark:border-white/10 flex items-center justify-between bg-stone-50/70 dark:bg-white/5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[#8a2a43]/10 dark:bg-[#8a2a43]/25 text-[#8a2a43] dark:text-[#ff577f] flex items-center justify-center shrink-0">
                <FileCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="assignment-modal-title"
                  className="text-base sm:text-lg font-display font-bold tracking-tight leading-snug text-stone-900 dark:text-white truncate"
                >
                  {initialAssignment ? 'Teslim Görevini Düzenle' : 'Ödev / Proje Ekle'}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-300 truncate">
                  Son teslim tarihi, öncelik ve otomatik hatırlatıcı ayarlayın
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
            {/* Linked Course */}
            <div className="space-y-1.5">
              <label
                htmlFor="assignment-course-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200"
              >
                <BookOpen className="w-3.5 h-3.5 text-stone-400" />
                <span>İlişkili Ders</span>
              </label>
              <select
                id="assignment-course-select"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#8a2a43]/30 focus:border-[#8a2a43]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.courseCode ? `${c.courseCode} · ` : ''}
                    {c.courseName} ({c.gradeLabel})
                  </option>
                ))}
                <option value="custom">Program dışı / Özel ders adı gir...</option>
              </select>
            </div>

            {/* Custom course fields if custom selected */}
            {isCustomCourse && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                    Ders Adı
                  </label>
                  <input
                    type="text"
                    value={customCourseName}
                    onChange={(e) => setCustomCourseName(e.target.value)}
                    placeholder="Örn: Algoritma Analizi"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-[#8a2a43]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                    Ders Kodu
                  </label>
                  <input
                    type="text"
                    value={customCourseCode}
                    onChange={(e) => setCustomCourseCode(e.target.value)}
                    placeholder="BLG304"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-[#8a2a43]"
                  />
                </div>
                <div className="sm:col-span-3 flex items-center gap-2 pt-0.5">
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    Sınıf:
                  </span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {SCHEDULE_FORM_GRADE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCustomGrade(opt.value)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          customGrade === opt.value
                            ? 'bg-[#8a2a43] text-white'
                            : 'bg-white dark:bg-white/10 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-white/10'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Title */}
            <div className="space-y-1.5">
              <label
                htmlFor="assignment-title-input"
                className="text-xs font-semibold text-stone-700 dark:text-stone-200 block"
              >
                Görev Başlığı
              </label>
              <input
                id="assignment-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Hafta 6 Laboratuvar Raporu, Dönem Sonu Sunumu"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#8a2a43]/30 focus:border-[#8a2a43]"
              />
            </div>

            {/* Category Segmented Buttons */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-stone-700 dark:text-stone-200 block">
                Teslim Türü
              </span>
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap truncate ${
                      category === cat
                        ? 'bg-white dark:bg-[#264653] text-[#8a2a43] dark:text-white shadow-xs'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {ASSIGNMENT_CATEGORY_META[cat].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Due Date & Time + Quick Presets */}
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="assignment-due-date"
                    className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200"
                  >
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    <span>Son Teslim Tarihi</span>
                  </label>
                  <input
                    id="assignment-due-date"
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm tabular-nums text-stone-900 dark:text-white focus:outline-none focus:border-[#8a2a43]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="assignment-due-time"
                    className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200"
                  >
                    <Clock className="w-3.5 h-3.5 text-stone-400" />
                    <span>Teslim Saati</span>
                  </label>
                  <input
                    id="assignment-due-time"
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm tabular-nums text-stone-900 dark:text-white focus:outline-none focus:border-[#8a2a43]"
                  />
                </div>
              </div>

              {/* Quick Date Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-stone-500 dark:text-stone-400 mr-0.5">Hızlı tarih:</span>
                {[
                  { label: 'Bugün', offset: 0 },
                  { label: 'Yarın', offset: 1 },
                  { label: '+3 Gün', offset: 3 },
                  { label: '+1 Hafta', offset: 7 },
                  { label: '+2 Hafta', offset: 14 }
                ].map((preset) => {
                  const targetIso = formatIsoDateOffset(preset.offset);
                  const active = dueDate === targetIso;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setDueDate(targetIso)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#264653] text-white'
                          : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-white/15'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Priority & Reminder Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200">
                  <Flag className="w-3.5 h-3.5 text-stone-400" />
                  <span>Öncelik</span>
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  {PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        priority === p
                          ? p === 'high'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : p === 'medium'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-stone-700 dark:bg-stone-200 text-white dark:text-stone-900 shadow-xs'
                          : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      {p === 'high' ? 'Yüksek' : ASSIGNMENT_PRIORITY_META[p].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-200 block">
                  Teslim Bildirimi
                </span>
                <button
                  type="button"
                  onClick={() => setReminderEnabled((prev) => !prev)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    reminderEnabled
                      ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-soft-border)] text-[var(--brand-fg)]'
                      : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/15 text-stone-500 dark:text-stone-400'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    {reminderEnabled ? (
                      <Bell className="w-4 h-4 shrink-0" />
                    ) : (
                      <BellOff className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {reminderEnabled ? '1 gün önce & teslim günü' : 'Bildirim kapalı'}
                    </span>
                  </span>
                  <span className="text-[11px] font-bold shrink-0">
                    {reminderEnabled ? 'Açık' : 'Kapalı'}
                  </span>
                </button>
              </div>
            </div>

            {/* Optional Notes */}
            <div className="space-y-1.5">
              <label
                htmlFor="assignment-notes-input"
                className="text-xs font-semibold text-stone-700 dark:text-stone-200 block"
              >
                Teslim Detayları / Not (İsteğe Bağlı)
              </label>
              <textarea
                id="assignment-notes-input"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Örn: UBYS üzerinden PDF formatında yüklenecek, kapak sayfası zorunlu..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#8a2a43]/30 focus:border-[#8a2a43] resize-none"
              />
            </div>

            {/* Footer Buttons */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-stone-200/80 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#8a2a43] hover:bg-[#742036] active:scale-[0.98] text-white text-xs font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>{initialAssignment ? 'Değişiklikleri Kaydet' : 'Teslimi Ekle'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
