/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  GraduationCap,
  Clock,
  MapPin,
  User,
  Plus,
  ChevronRight,
  BookOpen,
  BellRing,
  FileText,
  CheckCircle2,
  CalendarClock,
  Check,
  X,
  UserCheck
} from './icons/AdaptiveIcon';
import {
  CourseScheduleItem,
  ExamScheduleItem,
  DayOfWeek,
  DAYS_OF_WEEK,
  getCourses,
  getSortedExams,
  getCurrentDayOfWeek,
  getActiveGrade,
  SCHEDULE_UPDATED_EVENT,
  SCHEDULE_CHANGED_EVENT
} from '../lib/scheduleStorage';
import {
  isCourseCompletedToday,
  markCourseCompletedToday,
  COURSE_NOTES_CHANGED_EVENT
} from '../lib/scheduleNotesStorage';
import {
  getCourseAttendance,
  getTodayAttendanceMap,
  markTodayCourseAttendance,
  ATTENDANCE_CHANGED_EVENT
} from '../lib/attendanceStorage';
import ScheduleNotificationModal from './schedule/ScheduleNotificationModal';
import CourseNoteFormModal from './schedule/CourseNoteFormModal';
import AttendanceTrackerModal from './schedule/AttendanceTrackerModal';
import SectionHeader from './SectionHeader';
import {
  SCHEDULE_GRADE_OPTIONS,
  getScheduleGradeLabel,
  isValidSelectableGrade,
} from '../lib/scheduleGrades';
import toast from 'react-hot-toast';

interface TodayScheduleWidgetProps {
  onOpenManager?: () => void;
}

const MONTHS_TR_SHORT = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara'
];

const WEEKDAYS_TR_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

function formatExamTypeLabel(type?: string): string {
  const normalized = (type || '').toLowerCase().trim();
  switch (normalized) {
    case 'vize':
      return 'Vize';
    case 'final':
      return 'Final';
    case 'butunleme':
    case 'bütünleme':
      return 'Bütünleme';
    case 'mazeret':
      return 'Mazeret';
    default:
      return type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Sınav';
  }
}

function parseExamDateParts(dateStr: string): {
  isoDate: string;
  dayNum: string;
  monthShort: string;
  weekdayShort: string;
  fullLabel: string;
} {
  let iso = (dateStr || '').trim();
  const dotMatch = iso.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotMatch) {
    iso = `${dotMatch[3]}-${dotMatch[2].padStart(2, '0')}-${dotMatch[1].padStart(2, '0')}`;
  }

  const parts = iso.split('-').map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    const [year, month, day] = parts;
    const d = new Date(year, month - 1, day);
    if (!isNaN(d.getTime())) {
      const mShort = MONTHS_TR_SHORT[d.getMonth()] || '';
      const wShort = WEEKDAYS_TR_SHORT[d.getDay()] || '';
      const dayPadded = String(d.getDate()).padStart(2, '0');
      return {
        isoDate: iso,
        dayNum: dayPadded,
        monthShort: mShort,
        weekdayShort: wShort,
        fullLabel: `${d.getDate()} ${mShort} ${wShort}`
      };
    }
  }

  return {
    isoDate: iso,
    dayNum: '--',
    monthShort: '---',
    weekdayShort: '---',
    fullLabel: dateStr || 'Tarih Belirsiz'
  };
}

const SAPPHIRE_BLUE = '#0284c7';
const AMBER_ACCENT = '#d97706';

function hexToRgba(color: string, alpha: number): string {
  const hex = color.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}

function formatCourseDuration(startTime?: string, endTime?: string): string | null {
  if (!startTime || !endTime) return null;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some(isNaN)) return null;
  const mins = eh * 60 + em - (sh * 60 + sm);
  if (mins <= 0) return null;
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60} sa`;
  return `${mins} dk`;
}

export default function TodayScheduleWidget({ onOpenManager }: TodayScheduleWidgetProps) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseScheduleItem[]>(() => getCourses());
  const [exams, setExams] = useState<ExamScheduleItem[]>(() => getSortedExams());
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [noteModalCourse, setNoteModalCourse] = useState<CourseScheduleItem | null>(null);
  const [attendanceCourseId, setAttendanceCourseId] = useState<string | null>(null);
  const [todayAttendanceMap, setTodayAttendanceMap] = useState(() => getTodayAttendanceMap());
  const [, setNotesTick] = useState(0);
  const [, setAttendanceTick] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const currentTodayDay = getCurrentDayOfWeek();
  const [activeViewDay, setActiveViewDay] = useState<DayOfWeek>(currentTodayDay);
  const [showOnlyExams, setShowOnlyExams] = useState(false);
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<number>(() => {
    const g = getActiveGrade();
    return isValidSelectableGrade(g) ? g : 0;
  });

  const loadData = () => {
    setCourses(getCourses());
    setExams(getSortedExams());
  };

  useEffect(() => {
    const handleUpdate = () => loadData();
    const handleNotesUpdate = () => setNotesTick((t) => t + 1);
    const handleAttendanceUpdate = () => {
      setTodayAttendanceMap(getTodayAttendanceMap());
      setAttendanceTick((t) => t + 1);
    };
    window.addEventListener(SCHEDULE_UPDATED_EVENT, handleUpdate);
    window.addEventListener(SCHEDULE_CHANGED_EVENT, handleUpdate);
    window.addEventListener(COURSE_NOTES_CHANGED_EVENT, handleNotesUpdate);
    window.addEventListener(ATTENDANCE_CHANGED_EVENT, handleAttendanceUpdate);
    const interval = setInterval(() => setNowTick(Date.now()), 60000);
    return () => {
      window.removeEventListener(SCHEDULE_UPDATED_EVENT, handleUpdate);
      window.removeEventListener(SCHEDULE_CHANGED_EVENT, handleUpdate);
      window.removeEventListener(COURSE_NOTES_CHANGED_EVENT, handleNotesUpdate);
      window.removeEventListener(ATTENDANCE_CHANGED_EVENT, handleAttendanceUpdate);
      clearInterval(interval);
    };
  }, []);

  const openManager = (tab: 'courses' | 'exams' | 'notes' = 'courses') => {
    if (onOpenManager && tab !== 'notes') {
      onOpenManager();
    } else {
      navigate(`/schedule?tab=${tab}`);
    }
  };

  const getTomorrowDay = (): DayOfWeek => {
    const idx = DAYS_OF_WEEK.indexOf(currentTodayDay);
    return DAYS_OF_WEEK[(idx + 1) % DAYS_OF_WEEK.length];
  };

  const tomorrowDay = getTomorrowDay();

  // Filter courses for active day and grade
  const dayCourses = useMemo(() => {
    return courses
      .filter((c) => {
        if (c.day !== activeViewDay) return false;
        if (selectedGradeFilter !== 0 && c.grade !== selectedGradeFilter && c.grade !== 0) return false;
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [courses, activeViewDay, selectedGradeFilter]);

  // Filter exams for active grade (0 = All, also include grade === 0 general exams)
  const displayExams = useMemo(() => {
    if (selectedGradeFilter === 0) return exams;
    return exams.filter((e) => e.grade === selectedGradeFilter || e.grade === 0);
  }, [exams, selectedGradeFilter]);

  // Check current time status for today's classes
  const getCurrentClassStatus = (startTime: string, endTime: string, day: DayOfWeek) => {
    if (day !== currentTodayDay) return null;
    const now = new Date(nowTick);
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    if ([startH, startM, endH, endM].some(isNaN)) return null;

    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    if (currentMins >= startMins && currentMins <= endMins) {
      const remainingMins = Math.max(1, endMins - currentMins);
      return {
        status: 'in_progress' as const,
        label: `Şu An Derste · ${remainingMins} dk kaldı`,
        remainingMins
      };
    }
    if (currentMins < startMins && startMins - currentMins <= 45) {
      const minsLeft = startMins - currentMins;
      return {
        status: 'next_soon' as const,
        label: `${minsLeft} dk içinde`,
        minsLeft
      };
    }
    return null;
  };

  // Detailed countdown calculation
  const getExamCountdown = (dateStr: string, timeStr?: string) => {
    const now = new Date(nowTick);
    const { isoDate } = parseExamDateParts(dateStr);
    const normalizedTime = (timeStr || '09:00').trim().slice(0, 5);
    const examDate = new Date(`${isoDate}T${normalizedTime}:00`);

    if (isNaN(examDate.getTime())) {
      return {
        label: 'Planlandı',
        urgency: 'normal' as const
      };
    }

    const diffMs = examDate.getTime() - now.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

    // Compare calendar day boundary as well
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const examMidnight = new Date(
      examDate.getFullYear(),
      examDate.getMonth(),
      examDate.getDate()
    ).getTime();
    const calendarDiffDays = Math.round((examMidnight - todayMidnight) / (1000 * 60 * 60 * 24));

    if (diffMs <= 0) {
      return {
        label: 'Tamamlandı',
        urgency: 'passed' as const
      };
    }

    if (calendarDiffDays === 0 || diffHours < 24) {
      return {
        label: diffHours < 1 ? '1 saatten az' : `${diffHours} saat kaldı`,
        urgency: 'critical' as const
      };
    }

    if (calendarDiffDays === 1) {
      return {
        label: 'Yarın',
        urgency: 'urgent' as const
      };
    }

    if (calendarDiffDays <= 3) {
      return {
        label: `${calendarDiffDays} gün kaldı`,
        urgency: 'urgent' as const
      };
    }

    return {
      label: `${calendarDiffDays} gün kaldı`,
      urgency: 'normal' as const
    };
  };

  // Upcoming exams filtered by active grade (and sorted upcoming first)
  const upcomingExams = useMemo(() => {
    const now = nowTick;
    return displayExams.filter((e) => {
      const { isoDate } = parseExamDateParts(e.date);
      const t = (e.time || e.startTime || '09:00').trim().slice(0, 5);
      const ts = new Date(`${isoDate}T${t}:00`).getTime();
      return isNaN(ts) || ts > now;
    });
  }, [displayExams, nowTick]);

  const passedExamsCount = Math.max(0, displayExams.length - upcomingExams.length);

  const sectionSubtitle = showOnlyExams
    ? `${selectedGradeFilter === 0 ? 'Tüm Sınıflar' : getScheduleGradeLabel(selectedGradeFilter, 'short')} · ${upcomingExams.length} Yaklaşan Sınav`
    : `${activeViewDay === currentTodayDay ? `Bugün (${currentTodayDay})` : activeViewDay} · ${dayCourses.length} Ders`;

  return (
    <section className="space-y-3.5">
      <SectionHeader
        icon={GraduationCap}
        theme="amber"
        title="Derslerim & Günün Akışı"
        subtitle={sectionSubtitle}
        secondaryAction={{
          label: 'Ders Notları',
          onClick: () => openManager('notes'),
          icon: FileText
        }}
        action={{
          label: 'Derslerime Git',
          onClick: () => openManager(showOnlyExams ? 'exams' : 'courses'),
          icon: ChevronRight
        }}
      />

      {/* Unified Filter Toolbar */}
      <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-2 sm:p-2.5 space-y-2">
        {/* Top Row: Day Tabs + Exams Tab + Notification Trigger */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setActiveViewDay(currentTodayDay);
                setShowOnlyExams(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeViewDay === currentTodayDay && !showOnlyExams
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-2xs'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Bugün ({currentTodayDay.slice(0, 3)})
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveViewDay(tomorrowDay);
                setShowOnlyExams(false);
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeViewDay === tomorrowDay && !showOnlyExams
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-2xs'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Yarın ({tomorrowDay.slice(0, 3)})
            </button>

            {DAYS_OF_WEEK.map((day) => {
              if (day === currentTodayDay || day === tomorrowDay) return null;
              const count = courses.filter((c) => {
                if (c.day !== day) return false;
                if (selectedGradeFilter !== 0 && c.grade !== selectedGradeFilter && c.grade !== 0) return false;
                return true;
              }).length;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setActiveViewDay(day);
                    setShowOnlyExams(false);
                  }}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-xl font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeViewDay === day && !showOnlyExams
                      ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] font-semibold shadow-2xs'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {day.slice(0, 3)}
                  {count > 0 && (
                    <span className="tabular-nums text-[10px] opacity-75 ml-1">({count})</span>
                  )}
                </button>
              );
            })}

            <div className="w-px h-5 bg-[#e6e2d6] dark:bg-white/15 mx-1 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setShowOnlyExams(true)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                showOnlyExams
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/15'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              <span>Sınavlar</span>
              <span className="tabular-nums text-[11px] opacity-85">({displayExams.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsNotificationModalOpen(true)}
            title="Ders ve Sınav Bildirim Ayarları"
            aria-label="Ders ve Sınav Bildirim Ayarları"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-stone-100 dark:bg-white/8 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-600 dark:text-stone-300 border border-stone-200/70 dark:border-white/10 transition-colors cursor-pointer shrink-0"
          >
            <BellRing className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom Row: Grade Filter Segmented Strip */}
        <div className="pt-2 border-t border-[#e6e2d6]/70 dark:border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
          <span className="text-[11px] font-semibold text-stone-400 dark:text-white/45 shrink-0 pl-1">
            Sınıf
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedGradeFilter(0)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedGradeFilter === 0
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 font-semibold'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
              }`}
            >
              Tümü
            </button>
            {SCHEDULE_GRADE_OPTIONS.map((opt) => {
              const count = showOnlyExams
                ? exams.filter((e) => e.grade === opt.value).length
                : courses.filter((c) => c.grade === opt.value).length;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedGradeFilter(opt.value)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedGradeFilter === opt.value
                      ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] font-semibold'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.shortLabel}
                  {count > 0 && (
                    <span className="tabular-nums text-[10px] opacity-75 ml-1">({count})</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <AnimatePresence mode="wait">
        {!showOnlyExams ? (
          <motion.div
            key={`courses-${activeViewDay}-${selectedGradeFilter}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-3"
          >
            {/* Upcoming Exam Spotlight Bar (when an upcoming exam exists) */}
            {upcomingExams.length > 0 && (() => {
              const nextExam = upcomingExams[0];
              const countdown = getExamCountdown(nextExam.date, nextExam.time || nextExam.startTime);
              const dateParts = parseExamDateParts(nextExam.date);

              return (
                <div
                  onClick={() => setShowOnlyExams(true)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setShowOnlyExams(true);
                    }
                  }}
                  style={{
                    borderLeftWidth: '5px',
                    borderLeftColor: AMBER_ACCENT,
                    backgroundImage: `linear-gradient(120deg, ${hexToRgba(AMBER_ACCENT, 0.2)} 0%, ${hexToRgba(AMBER_ACCENT, 0.07)} 50%, transparent 100%)`
                  }}
                  className="rounded-2xl border border-stone-200/90 dark:border-white/12 hover:border-amber-500/45 bg-[var(--app-card)] p-3.5 sm:p-4 flex items-center justify-between gap-3.5 transition-all cursor-pointer group shadow-xs hover:shadow-sm"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {/* Calendar Tile */}
                    <div className="w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 border bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent">
                      <span className="text-[9px] font-bold uppercase tracking-wider opacity-85 leading-none">
                        {dateParts.monthShort}
                      </span>
                      <span className="text-lg font-display font-extrabold tabular-nums leading-tight mt-0.5">
                        {dateParts.dayNum}
                      </span>
                    </div>

                    {/* Exam Info */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-white/60 truncate">
                        <span className="font-bold text-amber-700 dark:text-amber-300">
                          Sıradaki {formatExamTypeLabel(nextExam.examType)}
                        </span>
                        {nextExam.courseCode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{nextExam.courseCode}</span>
                          </>
                        )}
                        {nextExam.gradeLabel && nextExam.grade !== 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{nextExam.gradeLabel}</span>
                          </>
                        )}
                      </div>

                      <h4 className="font-display font-bold text-sm sm:text-[15px] text-stone-900 dark:text-white truncate">
                        {nextExam.courseName}
                      </h4>

                      <div className="flex items-center gap-2.5 text-xs text-stone-600 dark:text-white/75 truncate">
                        <span className="inline-flex items-center gap-1 tabular-nums font-medium shrink-0">
                          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          {nextExam.time || nextExam.startTime}
                        </span>
                        <span aria-hidden="true" className="opacity-35">·</span>
                        <span className="inline-flex items-center gap-1 truncate font-medium">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="truncate">{nextExam.classroom}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Countdown & Action */}
                  <div className="flex flex-col items-end justify-center gap-1 shrink-0 pl-2">
                    <span className="text-xs font-bold tabular-nums whitespace-nowrap text-amber-800 dark:text-amber-300">
                      {countdown.label}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-stone-500 dark:text-white/60 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors whitespace-nowrap">
                      <span>{upcomingExams.length > 1 ? `${upcomingExams.length} Sınav` : 'Detay'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Classic 5px Left-Bordered Course Cards */}
            {dayCourses.length > 0 ? (
              <div className="space-y-3">
                {dayCourses.map((course) => {
                  const liveStatus = getCurrentClassStatus(
                    course.startTime,
                    course.endTime,
                    activeViewDay
                  );
                  const completedToday =
                    activeViewDay === currentTodayDay && isCourseCompletedToday(course);
                  const isCurrent = !completedToday && liveStatus?.status === 'in_progress';
                  const isSoon = !completedToday && liveStatus?.status === 'next_soon';
                  const accentColor = SAPPHIRE_BLUE;
                  const durationLabel = formatCourseDuration(course.startTime, course.endTime);
                  const attRecord = getCourseAttendance(course.id, course.courseName, course);
                  const todayAttStatus =
                    activeViewDay === currentTodayDay ? todayAttendanceMap[course.id]?.status : undefined;

                  return (
                    <div
                      key={course.id}
                      onClick={() => openManager('courses')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openManager('courses');
                        }
                      }}
                      style={{
                        borderLeftWidth: '5px',
                        borderLeftColor: accentColor,
                        backgroundImage: `linear-gradient(120deg, ${hexToRgba(accentColor, 0.18)} 0%, ${hexToRgba(accentColor, 0.06)} 48%, transparent 100%)`
                      }}
                      className="p-3.5 sm:p-4 rounded-2xl border border-stone-200/90 dark:border-white/12 hover:border-sky-500/40 bg-[var(--app-card)] transition-all cursor-pointer group shadow-xs hover:shadow-sm"
                    >
                      <div className="space-y-2">
                        {/* Top Badges Row: Time Pill + Grade + Code + Live Status */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 h-6 px-2 rounded-md text-[11px] font-bold leading-none tabular-nums shrink-0 bg-white/80 dark:bg-white/10 text-stone-800 dark:text-stone-100 border border-stone-200/60 dark:border-white/10">
                            <Clock
                              className="w-3 h-3 shrink-0"
                              style={{ color: accentColor }}
                            />
                            <span>
                              {course.startTime} - {course.endTime}
                            </span>
                            {durationLabel && (
                              <span className="opacity-70 font-medium text-[10px]">
                                ({durationLabel})
                              </span>
                            )}
                          </span>

                          {course.gradeLabel && course.grade !== 0 && (
                            <span className="inline-flex items-center justify-center h-6 px-2 rounded-md text-[11px] font-semibold leading-none shrink-0 bg-white/80 dark:bg-white/10 text-stone-700 dark:text-stone-200 border border-stone-200/60 dark:border-white/10">
                              {course.gradeLabel}
                            </span>
                          )}

                          {course.courseCode && (
                            <span className="inline-flex items-center justify-center h-6 px-2 rounded-md text-[11px] font-mono font-bold leading-none shrink-0 text-amber-800 dark:text-amber-300 bg-amber-500/12 border border-amber-500/25 tabular-nums">
                              {course.courseCode}
                            </span>
                          )}

                          {/* Right Status Indicator */}
                          {(isCurrent || isSoon) && (
                            <div className="ml-auto flex items-center gap-1.5 shrink-0">
                              {isCurrent && liveStatus?.status === 'in_progress' && (
                                <span className="inline-flex items-center h-6 px-2 rounded-md text-[11px] font-bold leading-none bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] tabular-nums">
                                  Şu An Derste · {liveStatus.remainingMins} dk kaldı
                                </span>
                              )}
                              {isSoon && (
                                <span className="inline-flex items-center h-6 px-2 rounded-md text-[11px] font-bold leading-none bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25 tabular-nums">
                                  {liveStatus?.label}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Course Title */}
                        <h4 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white leading-snug group-hover:text-[var(--brand-fg)] transition-colors">
                          {course.courseName}
                        </h4>

                        {/* Classroom & Instructor Row */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-stone-300 pt-0.5 min-w-0">
                          <span className="inline-flex items-center gap-1.5 font-medium min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                              {course.classroom || 'Derslik Belirtilmemiş'}
                            </span>
                          </span>

                          {course.instructor && (
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <User className="w-3.5 h-3.5 text-stone-400 dark:text-white/45 shrink-0" />
                              <span className="truncate">{course.instructor}</span>
                            </span>
                          )}
                        </div>

                        {/* Bottom Action Strip: Direct Attendance Check-in + Complete/Note + Detay */}
                        <div className="pt-2 mt-1 border-t border-stone-200/65 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                          {/* Left: Direct Attendance Check-In & 14-Week Counter */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {activeViewDay === currentTodayDay && (
                              <div
                                className="inline-flex items-center rounded-lg border border-stone-200/80 dark:border-white/12 bg-white/75 dark:bg-white/5 p-0.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const res = markTodayCourseAttendance(course.id, 'present', course);
                                    if (res.status === 'present') {
                                      toast.success(`"${course.courseName}" dersine katılım işaretlendi`);
                                    } else {
                                      toast(`"${course.courseName}" katılım işareti kaldırıldı`);
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                    todayAttStatus === 'present'
                                      ? 'bg-emerald-600 text-white shadow-2xs'
                                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                                  }`}
                                  title="Bugün derse girdim"
                                >
                                  <Check className="w-3 h-3 shrink-0" />
                                  <span>Girdim</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const res = markTodayCourseAttendance(course.id, 'absent', course);
                                    if (res.status === 'absent') {
                                      toast(`"${course.courseName}" devamsızlık olarak işaretlendi (${res.record.absenceCount}/${res.record.maxAllowedAbsenceWeeks})`);
                                    } else {
                                      toast(`"${course.courseName}" devamsızlık işareti kaldırıldı`);
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                                    todayAttStatus === 'absent'
                                      ? 'bg-rose-600 text-white shadow-2xs'
                                      : 'text-stone-600 dark:text-stone-300 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300'
                                  }`}
                                  title="Bugün derse girmedim"
                                >
                                  <X className="w-3 h-3 shrink-0" />
                                  <span>Girmedim</span>
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAttendanceCourseId(course.id);
                              }}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                                !attRecord.isExempt && attRecord.absenceCount >= attRecord.maxAllowedAbsenceWeeks
                                  ? 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20'
                                  : !attRecord.isExempt && attRecord.maxAllowedAbsenceWeeks - attRecord.absenceCount <= 1
                                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'
                                  : 'bg-white/75 dark:bg-white/5 border-stone-200/80 dark:border-white/12 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                              }`}
                              title="Haftalık devamsızlık çizelgesini aç"
                            >
                              <UserCheck className="w-3 h-3 shrink-0" />
                              <span>
                                {attRecord.isExempt
                                  ? 'Muaf'
                                  : `${attRecord.absenceCount}/${attRecord.maxAllowedAbsenceWeeks}`}
                              </span>
                            </button>
                          </div>

                          {/* Right: Complete/Note Action & Detay */}
                          <div className="flex items-center gap-2 ml-auto shrink-0">
                            {activeViewDay === currentTodayDay && !completedToday ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markCourseCompletedToday(course.id);
                                  setNoteModalCourse(course);
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold text-[11px] transition-colors cursor-pointer"
                                title="Dersi bugün tamamlandı olarak işaretle ve ders notu ekle"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Tamamlandı · Not Ekle</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setNoteModalCourse(course);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--brand-soft-bg)] hover:opacity-90 text-[var(--brand-fg)] font-bold text-[11px] transition-opacity cursor-pointer"
                                title="Bu ders için not ekle"
                              >
                                <FileText className="w-3 h-3 shrink-0" />
                                <span>Not Ekle</span>
                              </button>
                            )}

                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-stone-400 dark:text-white/45 group-hover:text-[var(--brand-fg)] transition-colors">
                              <span>Detay</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Clean Empty State for Courses */
              <div className="p-6 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-dashed border-[#e6e2d6] dark:border-white/15 text-center space-y-2.5">
                <BookOpen className="w-8 h-8 text-stone-300 dark:text-white/25 mx-auto" />
                <p className="text-sm font-semibold text-stone-800 dark:text-white">
                  {activeViewDay} günü için{' '}
                  {selectedGradeFilter !== 0 ? `${getScheduleGradeLabel(selectedGradeFilter, 'short')} ` : ''}
                  kayıtlı ders bulunmuyor.
                </p>
                <p className="text-xs text-stone-500 dark:text-white/55 max-w-sm mx-auto">
                  Derslerim sayfasından programınızı ekleyebilir veya sınıf filtresini “Tümü” yapabilirsiniz.
                </p>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {selectedGradeFilter !== 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedGradeFilter(0)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Tüm Sınıfları Göster
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openManager('courses')}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[var(--brand-active-bg)] hover:opacity-95 text-[var(--brand-active-text)] font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ders Ekle</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          /* Exams Ticket View */
          <motion.div
            key={`exams-${selectedGradeFilter}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-3"
          >
            {/* Exams Subheader Strip */}
            {displayExams.length > 0 && (
              <div className="flex items-center justify-between gap-2 px-1 text-xs text-stone-500 dark:text-white/60">
                <div className="flex items-center gap-2 font-medium">
                  <span className="text-stone-800 dark:text-white font-semibold tabular-nums">
                    {upcomingExams.length} yaklaşan sınav
                  </span>
                  {passedExamsCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{passedExamsCount} tamamlanan</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openManager('exams')}
                  className="font-bold text-[var(--brand-fg)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Takvimde Yönet</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {displayExams.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {displayExams.map((exam) => {
                  const countdown = getExamCountdown(exam.date, exam.time || exam.startTime);
                  const dateParts = parseExamDateParts(exam.date);
                  const isPassed = countdown.urgency === 'passed';

                  return (
                    <div
                      key={exam.id}
                      onClick={() => openManager('exams')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openManager('exams');
                        }
                      }}
                      style={{
                        borderLeftWidth: '5px',
                        borderLeftColor: AMBER_ACCENT,
                        backgroundImage: `linear-gradient(120deg, ${hexToRgba(AMBER_ACCENT, 0.2)} 0%, ${hexToRgba(AMBER_ACCENT, 0.07)} 50%, transparent 100%)`
                      }}
                      className={`rounded-2xl border border-stone-200/90 dark:border-white/12 hover:border-amber-500/45 bg-[var(--app-card)] p-3.5 sm:p-4 flex items-stretch gap-3.5 transition-all cursor-pointer group shadow-xs hover:shadow-sm ${
                        isPassed ? 'opacity-75 hover:opacity-100' : ''
                      }`}
                    >
                      {/* Left Calendar Ticket Date Tile */}
                      <div
                        className={`w-14 shrink-0 rounded-xl flex flex-col items-center justify-center py-2 px-1 text-center border ${
                          isPassed
                            ? 'bg-stone-100 dark:bg-white/5 text-stone-500 dark:text-white/45 border-stone-200/70 dark:border-white/10'
                            : 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
                        }`}
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80 leading-none">
                          {dateParts.weekdayShort}
                        </span>
                        <span className="text-xl font-display font-extrabold tabular-nums leading-tight my-0.5">
                          {dateParts.dayNum}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wide opacity-85 leading-none">
                          {dateParts.monthShort}
                        </span>
                      </div>

                      {/* Right Content Body */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        {/* Unboxed Metadata Line + Countdown */}
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="text-[11px] text-stone-500 dark:text-white/60 truncate">
                            <span className="font-bold text-amber-700 dark:text-amber-300">
                              {formatExamTypeLabel(exam.examType)}
                            </span>
                            {exam.courseCode && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono tabular-nums">{exam.courseCode}</span>
                              </>
                            )}
                            {exam.gradeLabel && exam.grade !== 0 && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{exam.gradeLabel}</span>
                              </>
                            )}
                          </div>

                          <span className="text-[11px] font-bold tabular-nums shrink-0 whitespace-nowrap text-amber-800 dark:text-amber-300">
                            {countdown.label}
                          </span>
                        </div>

                        {/* Course Title */}
                        <h4 className="font-display font-bold text-[15px] sm:text-base text-stone-900 dark:text-white leading-snug line-clamp-2 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                          {exam.courseName}
                        </h4>

                        {/* Time, Salon & Instructor */}
                        <div className="pt-2 border-t border-stone-200/70 dark:border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-white/75">
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-stone-800 dark:text-white tabular-nums shrink-0">
                            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            {exam.time || exam.startTime}
                          </span>

                          <span className="inline-flex items-center gap-1 font-semibold text-stone-800 dark:text-white/90 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="truncate">{exam.classroom}</span>
                          </span>

                          {exam.instructor && (
                            <span className="inline-flex items-center gap-1 text-stone-500 dark:text-white/60 min-w-0 ml-auto">
                              <User className="w-3.5 h-3.5 text-stone-400 dark:text-white/45 shrink-0" />
                              <span className="truncate">{exam.instructor}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-dashed border-[#e6e2d6] dark:border-white/15 text-center space-y-2.5">
                <CalendarClock className="w-8 h-8 text-stone-300 dark:text-white/25 mx-auto" />
                <p className="text-sm font-semibold text-stone-800 dark:text-white">
                  {selectedGradeFilter !== 0
                    ? `${getScheduleGradeLabel(selectedGradeFilter, 'short')} için kayıtlı sınav bulunmuyor.`
                    : 'Henüz kayıtlı bir sınav bulunmuyor.'}
                </p>
                <div className="pt-1 flex items-center justify-center gap-2">
                  {selectedGradeFilter !== 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedGradeFilter(0)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Tüm Sınıfları Göster
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openManager('exams')}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Sınav Ekle</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Schedule Notification Modal */}
      <ScheduleNotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
      />

      {/* Quick Course Note Modal */}
      <CourseNoteFormModal
        isOpen={noteModalCourse !== null}
        onClose={() => setNoteModalCourse(null)}
        courses={courses}
        initialCourse={noteModalCourse}
        onSaved={() => setNotesTick((t) => t + 1)}
      />

      {/* Attendance Tracker Modal */}
      <AttendanceTrackerModal
        isOpen={attendanceCourseId !== null}
        onClose={() => setAttendanceCourseId(null)}
        courses={courses.map((c) =>
          c.id === attendanceCourseId ? { ...c, isEnrolled: true } : c
        )}
        activeGrade={selectedGradeFilter > 0 ? selectedGradeFilter : undefined}
        initialCourseId={attendanceCourseId}
      />
    </section>
  );
}
