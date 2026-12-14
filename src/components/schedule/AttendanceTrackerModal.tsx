/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - İnteraktif Devamsızlık Takip Modalı
 */

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  UserCheck,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Info,
  Plus,
  Minus,
  Check,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Search,
  Calendar,
  ArrowUpDown,
  ChevronsUpDown
} from '../icons/AdaptiveIcon';
import { CourseItem, AttendanceRecord, WeekAttendanceStatus, DayOfWeek } from '../../types/schedule';
import {
  getAllAttendanceRecords,
  getCourseAttendance,
  toggleWeekAttendance,
  incrementAbsence,
  decrementAbsence,
  updateCourseAttendanceLimit,
  updateCourseTotalWeeks,
  resetCourseAttendance,
  getAttendanceHealthStatus,
  ATTENDANCE_CHANGED_EVENT
} from '../../lib/attendanceStorage';
import { getCurrentDayOfWeek } from '../../lib/scheduleStorage';
import { compareScheduleGrades, getScheduleGradeLabel } from '../../lib/scheduleGrades';
import { useModalScrollLock } from '../../lib/scrollLock';
import toast from 'react-hot-toast';

interface AttendanceTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: CourseItem[];
  activeGrade?: number;
  initialCourseId?: string | null;
}

type GradeFilter = 'all' | number;
type StatusFilter = 'all' | 'today' | 'safe' | 'warning' | 'danger';
type SortMode = 'day' | 'risk' | 'name';

const DAY_ORDER: Record<DayOfWeek, number> = {
  Pazartesi: 0,
  Salı: 1,
  Çarşamba: 2,
  Perşembe: 3,
  Cuma: 4,
  Cumartesi: 5,
  Pazar: 6
};

function getGradeLabel(grade: number): string {
  return getScheduleGradeLabel(grade, 'short');
}

export default function AttendanceTrackerModal({
  isOpen,
  onClose,
  courses,
  activeGrade,
  initialCourseId = null
}: AttendanceTrackerModalProps) {
  const [records, setRecords] = useState<Record<string, AttendanceRecord>>({});
  const [editingLimitCourseId, setEditingLimitCourseId] = useState<string | null>(null);
  const [confirmResetCourseId, setConfirmResetCourseId] = useState<string | null>(null);

  // Filters, search, sort & accordion state
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('day');
  const [expandedCourseIds, setExpandedCourseIds] = useState<Set<string>>(new Set());

  const currentDayName = useMemo(() => getCurrentDayOfWeek(), []);

  useModalScrollLock(isOpen);

  const enrolledCourses = useMemo(
    () => courses.filter((c) => c.isEnrolled),
    [courses]
  );

  // Available grades sorted: Hazırlık (7), 1..6. Sınıf, Lisansüstü (8), then 0 (Ortak)
  const availableGrades = useMemo(() => {
    const gradeSet = new Set<number>();
    enrolledCourses.forEach((c) => gradeSet.add(c.grade ?? 0));
    return Array.from(gradeSet).sort(compareScheduleGrades);
  }, [enrolledCourses]);

  // Sync storage records
  useEffect(() => {
    const refresh = () => {
      setRecords(getAllAttendanceRecords());
    };
    refresh();
    window.addEventListener(ATTENDANCE_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(ATTENDANCE_CHANGED_EVENT, refresh);
  }, [isOpen]);

  // Smart initialization whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    setSearchQuery('');
    setStatusFilter('all');
    setEditingLimitCourseId(null);
    setConfirmResetCourseId(null);

    if (initialCourseId) {
      const targetCourse = enrolledCourses.find((c) => c.id === initialCourseId);
      if (targetCourse) {
        setGradeFilter(targetCourse.grade ?? 0);
        setExpandedCourseIds(new Set([initialCourseId]));
        return;
      }
    }

    // Default to activeGrade from Derslerim if it has enrolled courses, else 'all'
    let initialGrade: GradeFilter = 'all';
    if (
      activeGrade !== undefined &&
      enrolledCourses.some((c) => c.grade === activeGrade)
    ) {
      initialGrade = activeGrade;
    }
    setGradeFilter(initialGrade);

    const initialScoped =
      initialGrade === 'all'
        ? enrolledCourses
        : enrolledCourses.filter((c) => c.grade === initialGrade);

    if (initialScoped.length > 0 && initialScoped.length <= 2) {
      setExpandedCourseIds(new Set(initialScoped.map((c) => c.id)));
    } else {
      setExpandedCourseIds(new Set());
    }
  }, [isOpen, initialCourseId, activeGrade, enrolledCourses]);

  // Courses scoped to the selected grade tab (used for ribbon counters)
  const gradeScopedCourses = useMemo(() => {
    if (gradeFilter === 'all') return enrolledCourses;
    return enrolledCourses.filter((c) => (c.grade ?? 0) === gradeFilter);
  }, [enrolledCourses, gradeFilter]);

  // Health & today counters for the active grade scope
  const stats = useMemo(() => {
    let safeCount = 0;
    let warningCount = 0;
    let dangerCount = 0;
    let todayCount = 0;

    gradeScopedCourses.forEach((c) => {
      const rec = records[c.id] || getCourseAttendance(c.id, c.courseName, c);
      const health = getAttendanceHealthStatus(rec);
      if (health.status === 'safe') safeCount++;
      else if (health.status === 'warning') warningCount++;
      else dangerCount++;

      if (c.day === currentDayName) todayCount++;
    });

    return { safeCount, warningCount, dangerCount, todayCount };
  }, [gradeScopedCourses, records, currentDayName]);

  // Filtered & sorted final list
  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');

    const list = gradeScopedCourses.filter((c) => {
      if (q) {
        const hay = `${c.courseName} ${c.courseCode || ''} ${c.instructor || ''} ${c.classroom || ''}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }

      if (statusFilter === 'today') {
        return c.day === currentDayName;
      }

      if (statusFilter !== 'all') {
        const rec = records[c.id] || getCourseAttendance(c.id, c.courseName, c);
        const health = getAttendanceHealthStatus(rec);
        if (health.status !== statusFilter) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'risk') {
        const recA = records[a.id] || getCourseAttendance(a.id, a.courseName, a);
        const recB = records[b.id] || getCourseAttendance(b.id, b.courseName, b);
        const healthA = getAttendanceHealthStatus(recA);
        const healthB = getAttendanceHealthStatus(recB);
        const rank = { danger: 0, warning: 1, safe: 2 };
        const diff = rank[healthA.status] - rank[healthB.status];
        if (diff !== 0) return diff;
        return recB.absenceCount - recA.absenceCount;
      }

      if (sortMode === 'name') {
        return a.courseName.localeCompare(b.courseName, 'tr-TR');
      }

      // Default: 'day' (Chronological Mon-Sun, then startTime)
      const dayDiff = (DAY_ORDER[a.day] ?? 99) - (DAY_ORDER[b.day] ?? 99);
      if (dayDiff !== 0) return dayDiff;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }, [gradeScopedCourses, searchQuery, statusFilter, sortMode, records, currentDayName]);

  if (!isOpen || typeof document === 'undefined') return null;

  const toggleCourseExpanded = (courseId: string) => {
    setExpandedCourseIds((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) next.delete(courseId);
      else next.add(courseId);
      return next;
    });
  };

  const allVisibleExpanded =
    filteredCourses.length > 0 && filteredCourses.every((c) => expandedCourseIds.has(c.id));

  const handleToggleExpandAll = () => {
    if (allVisibleExpanded) {
      setExpandedCourseIds(new Set());
    } else {
      setExpandedCourseIds(new Set(filteredCourses.map((c) => c.id)));
    }
  };

  const cycleSortMode = () => {
    setSortMode((prev) => {
      if (prev === 'day') return 'risk';
      if (prev === 'risk') return 'name';
      return 'day';
    });
  };

  const sortLabel =
    sortMode === 'day' ? 'Gün Sırası' : sortMode === 'risk' ? 'Riske Göre' : 'A–Z';

  const handleToggleWeek = (course: CourseItem, weekNum: number) => {
    const updated = toggleWeekAttendance(course.id, weekNum, course);
    const health = getAttendanceHealthStatus(updated);
    const newStatus = updated.weekStatuses?.[weekNum];

    if (newStatus === 'absent') {
      if (health.status === 'danger') {
        toast.error(`${weekNum}. Hafta devamsız işaretlendi. Sınır aşıldı!`);
      } else if (health.status === 'warning') {
        toast(`${weekNum}. Hafta devamsız işaretlendi. Son 1 hafta hakkınız kaldı!`);
      } else {
        toast(`${weekNum}. Hafta devamsız olarak işaretlendi.`);
      }
    } else if (newStatus === 'present') {
      toast.success(`${weekNum}. Hafta derse katıldım olarak işaretlendi.`);
    } else {
      toast(`${weekNum}. Hafta işareti temizlendi.`);
    }
  };

  const handleQuickAdd = (course: CourseItem) => {
    const updated = incrementAbsence(course.id, course);
    const health = getAttendanceHealthStatus(updated);
    if (health.status === 'danger') {
      toast.error(`"${course.courseName}" devamsızlık sınırı aşıldı!`);
    } else {
      toast.success(
        `+1 devamsızlık eklendi (${updated.absenceCount}/${updated.maxAllowedAbsenceWeeks} Hafta)`
      );
    }
  };

  const handleQuickRemove = (courseId: string) => {
    decrementAbsence(courseId);
    toast.success('Son devamsızlık kaydı geri alındı.');
  };

  const handleConfirmReset = (courseId: string, courseName: string) => {
    resetCourseAttendance(courseId);
    setConfirmResetCourseId(null);
    toast.success(`"${courseName}" devamsızlıkları sıfırlandı.`);
  };

  const handleSetLimit = (courseId: string, limit: number, isExempt: boolean = false) => {
    updateCourseAttendanceLimit(courseId, limit, isExempt);
    setEditingLimitCourseId(null);
    toast.success(
      isExempt
        ? 'Ders devamsızlıktan muaf tutuldu.'
        : `Devamsızlık sınırı ${limit} hafta olarak ayarlandı.`
    );
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-5 overflow-hidden">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 bg-stone-950/80 backdrop-blur-[2px] z-0"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-2xl max-h-[92vh] bg-[#fcfbf9] dark:bg-[#1d3540] rounded-3xl shadow-2xl border border-stone-200 dark:border-white/10 flex flex-col overflow-hidden text-stone-900 dark:text-white modal-gpu-layer"
        >
          {/* Header */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-stone-200/80 dark:border-white/10 flex items-center justify-between bg-stone-50/70 dark:bg-white/5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-teal-500/15 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-display font-extrabold tracking-tight leading-none text-stone-900 dark:text-white truncate">
                  Devamsızlık Takibi
                </h3>
                <p className="text-[11px] sm:text-xs text-stone-500 dark:text-white/60 mt-0.5 truncate">
                  Haftalık Dönem • Sınıf &amp; Ders Bazlı Hızlı Takip
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Controls Area: Grade Tabs + Search + Sort + Clickable Status Filters */}
          {enrolledCourses.length > 0 && (
            <div className="px-4 sm:px-5 py-3 bg-stone-100/75 dark:bg-white/[0.04] border-b border-stone-200/70 dark:border-white/10 space-y-2.5 shrink-0 min-w-0">
              {/* 1. Grade / Class Tabs */}
              {availableGrades.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGradeFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      gradeFilter === 'all'
                        ? 'bg-[#8a2a43] text-white border-[#8a2a43] shadow-2xs'
                        : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/10'
                    }`}
                  >
                    <span>Tümü</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                        gradeFilter === 'all'
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-300'
                      }`}
                    >
                      {enrolledCourses.length}
                    </span>
                  </button>

                  {availableGrades.map((g) => {
                    const count = enrolledCourses.filter((c) => (c.grade ?? 0) === g).length;
                    const isActive = gradeFilter === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGradeFilter(g)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                          isActive
                            ? 'bg-[#8a2a43] text-white border-[#8a2a43] shadow-2xs'
                            : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{getGradeLabel(g)}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-300'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 2. Search Input + Sort & Expand-All Actions */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ders adı, kodu veya hoca ara..."
                    className="w-full pl-8 pr-8 py-1.5 sm:py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/10 text-xs text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:border-amber-500 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-white cursor-pointer"
                      aria-label="Aramayı temizle"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={cycleSortMode}
                  className="px-2.5 py-1.5 sm:py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/10 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                  title="Sıralamayı değiştir"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="hidden xs:inline sm:inline">{sortLabel}</span>
                </button>

                {filteredCourses.length > 1 && (
                  <button
                    type="button"
                    onClick={handleToggleExpandAll}
                    className="px-2.5 py-1.5 sm:py-2 rounded-xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/10 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-white/10 transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                    title={allVisibleExpanded ? 'Tüm kartları daralt' : 'Tüm haftalık şeritleri aç'}
                  >
                    <ChevronsUpDown className="w-3.5 h-3.5 text-stone-500 dark:text-stone-300" />
                    <span className="hidden sm:inline">
                      {allVisibleExpanded ? 'Daralt' : 'Tümünü Aç'}
                    </span>
                  </button>
                )}
              </div>

              {/* 3. Interactive Status & Today Quick Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                    statusFilter === 'all'
                      ? 'bg-stone-800 dark:bg-white text-white dark:text-stone-900 border-stone-800 dark:border-white'
                      : 'bg-white/80 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  Tümü ({gradeScopedCourses.length})
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === 'today' ? 'all' : 'today'))
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1 ${
                    statusFilter === 'today'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                  }`}
                >
                  <Calendar className="w-3 h-3" />
                  <span>
                    Bugün · {currentDayName} ({stats.todayCount})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === 'danger' ? 'all' : 'danger'))
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    statusFilter === 'danger'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white/80 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      statusFilter === 'danger' ? 'bg-white' : 'bg-rose-500'
                    }`}
                  />
                  <span>Sınırda ({stats.dangerCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === 'warning' ? 'all' : 'warning'))
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    statusFilter === 'warning'
                      ? 'bg-amber-500 text-stone-950 border-amber-500'
                      : 'bg-white/80 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      statusFilter === 'warning' ? 'bg-stone-950' : 'bg-amber-500'
                    }`}
                  />
                  <span>Kritik ({stats.warningCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === 'safe' ? 'all' : 'safe'))
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all whitespace-nowrap cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    statusFilter === 'safe'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white/80 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      statusFilter === 'safe' ? 'bg-white' : 'bg-emerald-500'
                    }`}
                  />
                  <span>Güvende ({stats.safeCount})</span>
                </button>
              </div>
            </div>
          )}

          {/* Modal Body: Course Cards */}
          <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 space-y-2.5 custom-scrollbar">
            {enrolledCourses.length === 0 ? (
              <div className="py-12 text-center text-stone-400 space-y-2">
                <Info className="w-8 h-8 mx-auto text-stone-400" />
                <p className="font-semibold text-stone-600 dark:text-stone-300">
                  Henüz kayıtlı dersiniz bulunmuyor.
                </p>
                <p className="text-xs max-w-sm mx-auto">
                  Ders Programı sayfasındaki derslerinizin yanındaki yıldız (★) simgesine basarak devamsızlık takibini başlatabilirsiniz.
                </p>
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="py-10 text-center text-stone-500 dark:text-stone-400 space-y-3">
                <Search className="w-8 h-8 mx-auto text-stone-300 dark:text-white/20" />
                <div>
                  <p className="font-semibold text-sm text-stone-700 dark:text-stone-200">
                    Bu filtreye uygun ders bulunamadı.
                  </p>
                  <p className="text-xs mt-1">
                    {statusFilter === 'today'
                      ? `${currentDayName} günü için seçili sınıfta kayıtlı ders görünmüyor.`
                      : 'Arama metnini veya aktif filtreleri temizleyerek tüm dersleri görebilirsiniz.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                    setGradeFilter('all');
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-stone-200/80 dark:bg-white/10 text-stone-800 dark:text-white text-xs font-bold hover:bg-stone-300 dark:hover:bg-white/15 transition-colors cursor-pointer"
                >
                  Filtreleri Sıfırla
                </button>
              </div>
            ) : (
              filteredCourses.map((course) => {
                const record =
                  records[course.id] || getCourseAttendance(course.id, course.courseName, course);
                const health = getAttendanceHealthStatus(record);
                const weekStatuses = record.weekStatuses || {};
                const isExpanded = expandedCourseIds.has(course.id);
                const isEditingLimit = editingLimitCourseId === course.id;
                const isConfirmingReset = confirmResetCourseId === course.id;
                const isTodayCourse = course.day === currentDayName;

                const ratioPct = record.isExempt
                  ? 0
                  : Math.min(
                      100,
                      Math.round(
                        (record.absenceCount / Math.max(1, record.maxAllowedAbsenceWeeks)) * 100
                      )
                    );

                const barColor =
                  health.status === 'danger'
                    ? 'bg-rose-500'
                    : health.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

                return (
                  <div
                    key={course.id}
                    className={`rounded-2xl bg-white dark:bg-white/5 border shadow-xs transition-all overflow-hidden ${
                      isExpanded
                        ? 'border-stone-300 dark:border-white/20 shadow-sm'
                        : 'border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                    }`}
                    style={{
                      borderLeftWidth: '5px',
                      borderLeftColor: course.color || '#0284c7'
                    }}
                  >
                    {/* Compact Always-Visible Header Row */}
                    <div className="p-3 sm:p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2.5">
                        {/* Clickable Title & Meta Area -> Expands/Collapses 14 Weeks */}
                        <button
                          type="button"
                          onClick={() => toggleCourseExpanded(course.id)}
                          className="min-w-0 flex-1 text-left cursor-pointer group focus:outline-none"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300">
                              {course.gradeLabel || getGradeLabel(course.grade ?? 0)}
                            </span>

                            {course.courseCode && (
                              <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">
                                {course.courseCode}
                              </span>
                            )}

                            <span className="text-[11px] text-stone-500 dark:text-stone-400">
                              {course.day} {course.startTime ? `• ${course.startTime}` : ''}
                            </span>

                            {isTodayCourse && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25">
                                Bugün
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-sm text-stone-900 dark:text-white leading-snug break-words group-hover:text-[#8a2a43] dark:group-hover:text-amber-300 transition-colors">
                            {course.courseName}
                          </h4>
                        </button>

                        {/* Health Badge */}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${health.badgeClass}`}
                        >
                          {health.status === 'safe' && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                          {health.status === 'warning' && <AlertTriangle className="w-3 h-3 shrink-0" />}
                          {health.status === 'danger' && <ShieldAlert className="w-3 h-3 shrink-0" />}
                          <span>{health.label}</span>
                        </span>
                      </div>

                      {/* Slim Progress Bar + Quick Actions Row */}
                      <div className="flex items-center justify-between gap-3 pt-1">
                        {/* Slim Progress Bar */}
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${ratioPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-mono font-bold text-stone-600 dark:text-stone-300 shrink-0">
                            {record.isExempt
                              ? 'Muaf'
                              : `${record.absenceCount}/${record.maxAllowedAbsenceWeeks}`}
                          </span>
                        </div>

                        {/* Quick Stepper (- / +) & Weekly Expand Toggle */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuickRemove(course.id)}
                            disabled={record.absenceCount === 0}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-stone-200 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
                            title="1 Devamsızlık Azalt"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickAdd(course)}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/25 transition-all cursor-pointer active:scale-95"
                            title="1 Devamsızlık Ekle"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleCourseExpanded(course.id)}
                            className={`ml-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer flex items-center gap-1 ${
                              isExpanded
                                ? 'bg-[#8a2a43] text-white border-[#8a2a43]'
                                : 'bg-stone-50 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                            }`}
                            title={isExpanded ? 'Haftalık detayı gizle' : 'Haftalık çizelgeyi aç'}
                          >
                            <span>Haftalar</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Weekly Interactive Strip & Settings */}
                    {isExpanded && (
                      <div className="px-3 sm:px-3.5 pb-3.5 pt-2.5 border-t border-stone-100 dark:border-white/10 bg-stone-50/60 dark:bg-black/15 space-y-3">
                        {/* Weekly Interactive Strip */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 flex-wrap gap-1">
                            <span className="font-medium">
                              Haftalık Dönem Akışı (Dokunarak Değiştir):
                            </span>
                            <span className="text-[10px]">
                              🔴 Devamsız • 🟢 Katıldım • ⚪ Boş
                            </span>
                          </div>

                          <div className="grid grid-cols-7 gap-1.5">
                            {Array.from({ length: record.totalWeeks || 14 }, (_, i) => i + 1).map(
                              (weekNum) => {
                                const status: WeekAttendanceStatus =
                                  weekStatuses[weekNum] || 'unmarked';

                                return (
                                  <button
                                    key={weekNum}
                                    type="button"
                                    onClick={() => handleToggleWeek(course, weekNum)}
                                    className={`h-9 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center justify-center relative active:scale-90 select-none shadow-2xs ${
                                      status === 'absent'
                                        ? 'bg-rose-500 text-white border border-rose-600 shadow-rose-500/20'
                                        : status === 'present'
                                        ? 'bg-emerald-500 text-white border border-emerald-600 shadow-emerald-500/20'
                                        : 'bg-white dark:bg-white/10 text-stone-600 dark:text-stone-300 border border-stone-200/80 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/15'
                                    }`}
                                    title={`${weekNum}. Hafta: ${
                                      status === 'absent'
                                        ? 'Devamsız (Dokunarak Katıldı Yap)'
                                        : status === 'present'
                                        ? 'Katıldım (Dokunarak Sıfırla)'
                                        : 'Boş (Dokunarak Devamsız Yap)'
                                    }`}
                                  >
                                    <span className="text-[10px] leading-none opacity-80">
                                      H{weekNum}
                                    </span>
                                    <div className="mt-0.5">
                                      {status === 'absent' && <X className="w-3.5 h-3.5 stroke-[3]" />}
                                      {status === 'present' && (
                                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                                      )}
                                      {status === 'unmarked' && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-stone-400/40 dark:bg-white/30 block" />
                                      )}
                                    </div>
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>

                        {/* Limit & Week Count Editor Popover (Inline) */}
                        {isEditingLimit && (
                          <div className="p-3 rounded-xl bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 space-y-3">
                            {/* Flexible Term Week Count */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] font-bold text-stone-700 dark:text-stone-300">
                                Ders Hafta Sayısı:
                              </span>
                              <div className="inline-flex items-center rounded-lg border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-white/5 overflow-hidden">
                                <button
                                  type="button"
                                  disabled={(record.totalWeeks || 14) <= 1}
                                  onClick={() =>
                                    updateCourseTotalWeeks(
                                      course.id,
                                      Math.max(1, (record.totalWeeks || 14) - 1)
                                    )
                                  }
                                  className="px-2.5 py-1 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                                  title="Hafta sayısını 1 azalt"
                                >
                                  −
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={52}
                                  value={record.totalWeeks || 14}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (val >= 1) updateCourseTotalWeeks(course.id, val);
                                  }}
                                  className="w-12 py-1 text-center text-xs font-bold bg-transparent text-stone-900 dark:text-white outline-none tabular-nums"
                                  aria-label="Ders hafta sayısı"
                                />
                                <button
                                  type="button"
                                  disabled={(record.totalWeeks || 14) >= 52}
                                  onClick={() =>
                                    updateCourseTotalWeeks(
                                      course.id,
                                      Math.min(52, (record.totalWeeks || 14) + 1)
                                    )
                                  }
                                  className="px-2.5 py-1 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                                  title="1 hafta ekle"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            {/* Flexible Absence Limit */}
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-bold text-stone-700 dark:text-stone-300">
                                Devamsızlık Hakkı (Hafta):
                              </div>
                              <div className="flex items-center flex-wrap gap-1.5">
                                {[2, 3, 4, 5, 6].map((weeks) => (
                                  <button
                                    key={weeks}
                                    type="button"
                                    onClick={() => handleSetLimit(course.id, weeks, false)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                      !record.isExempt && record.maxAllowedAbsenceWeeks === weeks
                                        ? 'bg-[#8a2a43] text-white border-[#8a2a43]'
                                        : 'bg-stone-50 dark:bg-white/10 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 hover:bg-stone-100'
                                    }`}
                                  >
                                    {weeks} Hafta
                                  </button>
                                ))}
                                <input
                                  type="number"
                                  min={1}
                                  max={52}
                                  value={record.isExempt ? '' : record.maxAllowedAbsenceWeeks}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (val >= 1) updateCourseAttendanceLimit(course.id, val, false);
                                  }}
                                  placeholder="Özel"
                                  className="w-16 px-2 py-1 rounded-lg text-xs font-semibold bg-stone-50 dark:bg-white/10 border border-stone-200 dark:border-white/15 text-stone-900 dark:text-white outline-none tabular-nums"
                                  aria-label="Özel devamsızlık hakkı"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSetLimit(course.id, 99, true)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                    record.isExempt
                                      ? 'bg-blue-600 text-white border-blue-600'
                                      : 'bg-stone-50 dark:bg-white/10 border-stone-200 dark:border-white/10 text-blue-700 dark:text-blue-300 hover:bg-blue-50'
                                  }`}
                                >
                                  Muaf
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Expanded Card Bottom Toolbar */}
                        <div className="flex items-center justify-between flex-wrap gap-2 pt-1 text-xs">
                          <div className="text-stone-600 dark:text-stone-300">
                            Yapılan:{' '}
                            <strong className="text-stone-900 dark:text-white font-bold">
                              {record.absenceCount}
                            </strong>{' '}
                            / {record.isExempt ? 'Muaf' : `${record.maxAllowedAbsenceWeeks} Hafta`}
                            {!record.isExempt && (
                              <span className="ml-1 text-stone-400">
                                ({Math.max(0, record.maxAllowedAbsenceWeeks - record.absenceCount)}{' '}
                                Hak Kaldı)
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingLimitCourseId(isEditingLimit ? null : course.id)
                              }
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                isEditingLimit
                                  ? 'bg-[#8a2a43]/10 border-[#8a2a43]/40 text-[#8a2a43] dark:text-rose-300'
                                  : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                              }`}
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>Hafta ve Sınır</span>
                            </button>

                            {(record.absenceCount > 0 || record.presentCount > 0) &&
                              (!isConfirmingReset ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmResetCourseId(course.id)}
                                  className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-white/5 text-[11px] font-semibold text-stone-500 hover:text-rose-600 dark:text-stone-300 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Sıfırla</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2 py-0.5">
                                  <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                    Sıfırlansın mı?
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmReset(course.id, course.courseName)}
                                    className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Evet
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmResetCourseId(null)}
                                    className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-white/10 text-stone-700 dark:text-stone-200 text-[10px] font-semibold cursor-pointer"
                                  >
                                    Vazgeç
                                  </button>
                                </div>
                              ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 sm:px-5 py-3.5 border-t border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-white/5 flex items-center justify-between gap-3 text-xs text-stone-500 dark:text-stone-400 shrink-0">
            <span className="text-[11px] leading-snug">
              K7AÜ Yönetmeliği: Mazeretsiz devamsızlık teorik derslerde %30'u aşamaz.
            </span>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-[#8a2a43] hover:bg-[#722237] text-white rounded-xl font-bold transition-all active:scale-95 cursor-pointer shrink-0"
            >
              Tamam
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
