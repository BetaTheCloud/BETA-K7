/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  CalendarDays,
  Plus,
  RefreshCw,
  BookOpen,
  Calendar,
  Layers,
  Trash2,
  FileDown,
  ArrowLeft,
  BellRing,
  Share2,
  FileText,
  FileCheck,
  GraduationCap,
  SlidersHorizontal,
  UserCheck,
  Calculator,
  ImageDown
} from '../components/icons/AdaptiveIcon';
import WeeklyTimetable from '../components/schedule/WeeklyTimetable';
import ExamScheduleView from '../components/schedule/ExamScheduleView';
import CourseNotesView from '../components/schedule/CourseNotesView';
import AssignmentsView from '../components/schedule/AssignmentsView';
import CourseFormModal from '../components/schedule/CourseFormModal';
import ExamFormModal from '../components/schedule/ExamFormModal';
import CourseNoteFormModal from '../components/schedule/CourseNoteFormModal';
import AssignmentFormModal from '../components/schedule/AssignmentFormModal';
import ScheduleNotificationModal from '../components/schedule/ScheduleNotificationModal';
import ScheduleTemplateModal from '../components/schedule/ScheduleTemplateModal';
import ScheduleExportImageModal from '../components/schedule/ScheduleExportImageModal';
import AttendanceTrackerModal from '../components/schedule/AttendanceTrackerModal';
import GpaCalculatorModal from '../components/schedule/GpaCalculatorModal';
import {
  getStoredCourses,
  getStoredExams,
  getActiveGrade,
  setActiveGrade,
  toggleCourseEnrollment,
  toggleExamEnrollment,
  deleteCourse,
  deleteExam,
  clearAllScheduleData,
  resetSampleSchedule,
  SCHEDULE_CHANGED_EVENT,
} from '../lib/scheduleStorage';
import {
  getStoredCourseNotes,
  resetSampleCourseNotes,
  clearAllCourseNotes,
  COURSE_NOTES_CHANGED_EVENT,
} from '../lib/scheduleNotesStorage';
import {
  getStoredAssignments,
  toggleAssignmentCompleted,
  toggleAssignmentReminder,
  deleteAssignment,
  clearCompletedAssignments,
  clearAllAssignments,
  resetSampleAssignments,
  ASSIGNMENTS_CHANGED_EVENT,
} from '../lib/scheduleAssignmentsStorage';
import { CourseItem, ExamItem, CourseNoteItem, AssignmentItem } from '../types/schedule';
import toast from 'react-hot-toast';

export default function SchedulePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'courses' | 'assignments' | 'exams' | 'notes'>(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (
      tabParam === 'notes' ||
      tabParam === 'exams' ||
      tabParam === 'courses' ||
      tabParam === 'assignments'
    ) {
      return tabParam;
    }
    return 'courses';
  });

  const handleTabChange = (tab: 'courses' | 'assignments' | 'exams' | 'notes') => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab') || (location.state as any)?.tab;
    if (
      tabParam === 'notes' ||
      tabParam === 'exams' ||
      tabParam === 'courses' ||
      tabParam === 'assignments'
    ) {
      setActiveTab(tabParam);
    }
    const gradeParam = searchParams.get('grade') || (location.state as any)?.grade;
    if (gradeParam !== null && gradeParam !== undefined) {
      const parsedGrade = parseInt(String(gradeParam), 10);
      if (!Number.isNaN(parsedGrade) && parsedGrade >= 1 && parsedGrade <= 4) {
        setSelectedGrade(parsedGrade);
        setActiveGrade(parsedGrade);
      }
    }
    const actionParam = searchParams.get('action') || (location.state as any)?.action;
    const gpaTabParam = searchParams.get('gpaTab') || (location.state as any)?.gpaTab;
    if (actionParam === 'attendance') {
      setIsAttendanceModalOpen(true);
    } else if (actionParam === 'gpa') {
      setGpaModalInitialTab(gpaTabParam === 'gpa' ? 'gpa' : 'simulator');
      setIsGpaModalOpen(true);
    } else if (actionParam === 'export_image') {
      setIsExportImageModalOpen(true);
    } else if (actionParam === 'notifications') {
      setIsNotificationModalOpen(true);
    } else if (actionParam === 'template') {
      setIsTemplateModalOpen(true);
    } else if (actionParam === 'add_assignment') {
      setActiveTab('assignments');
      setEditingAssignment(null);
      setAssignmentInitialCourse(null);
      setIsAssignmentFormOpen(true);
    }
  }, [searchParams, location.state]);
  const [courses, setCourses] = useState<CourseItem[]>(getStoredCourses);
  const [exams, setExams] = useState<ExamItem[]>(getStoredExams);
  const [notes, setNotes] = useState<CourseNoteItem[]>(getStoredCourseNotes);
  const [assignments, setAssignments] = useState<AssignmentItem[]>(getStoredAssignments);
  const [selectedGrade, setSelectedGrade] = useState<number>(() => {
    const g = getActiveGrade();
    return g > 0 ? g : 1;
  });
  const [onlyEnrolled, setOnlyEnrolled] = useState<boolean>(false);

  // Modals
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateModalInitialMode, setTemplateModalInitialMode] = useState<'export' | 'import'>('export');
  const [isCourseFormOpen, setIsCourseFormOpen] = useState(false);
  const [isExamFormOpen, setIsExamFormOpen] = useState(false);
  const [isNoteFormOpen, setIsNoteFormOpen] = useState(false);
  const [isAssignmentFormOpen, setIsAssignmentFormOpen] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isExportImageModalOpen, setIsExportImageModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [attendanceInitialCourseId, setAttendanceInitialCourseId] = useState<string | null>(null);
  const [isGpaModalOpen, setIsGpaModalOpen] = useState(false);
  const [gpaModalInitialTab, setGpaModalInitialTab] = useState<'simulator' | 'gpa'>('simulator');
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [confirmingClearTarget, setConfirmingClearTarget] = useState<
    'schedule' | 'notes' | 'assignments' | null
  >(null);
  const toolsButtonRef = useRef<HTMLButtonElement>(null);
  const [toolsMenuPos, setToolsMenuPos] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
  } | null>(null);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [editingExam, setEditingExam] = useState<ExamItem | null>(null);
  const [editingNote, setEditingNote] = useState<CourseNoteItem | null>(null);
  const [noteInitialCourse, setNoteInitialCourse] = useState<CourseItem | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<AssignmentItem | null>(null);
  const [assignmentInitialCourse, setAssignmentInitialCourse] = useState<CourseItem | null>(null);

  const updateToolsMenuPosition = useCallback(() => {
    const btn = toolsButtonRef.current;
    if (!btn || typeof window === 'undefined') return;

    const rect = btn.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(272, Math.max(220, vw - margin * 2));

    const idealLeft = rect.right - width;
    const left = Math.max(margin, Math.min(idealLeft, vw - width - margin));

    const spaceBelow = vh - rect.bottom - margin - 8;
    const spaceAbove = rect.top - margin - 8;
    const openUpward = spaceBelow < 320 && spaceAbove > spaceBelow;

    if (openUpward) {
      setToolsMenuPos({
        left,
        width,
        bottom: Math.max(margin, vh - rect.top + 8),
        maxHeight: Math.max(180, spaceAbove),
        placement: 'top',
      });
    } else {
      setToolsMenuPos({
        left,
        width,
        top: Math.max(margin, rect.bottom + 8),
        maxHeight: Math.max(180, spaceBelow),
        placement: 'bottom',
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!isToolsMenuOpen) return;
    updateToolsMenuPosition();
    window.addEventListener('resize', updateToolsMenuPosition);
    window.addEventListener('scroll', updateToolsMenuPosition, { passive: true, capture: true });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsToolsMenuOpen(false);
        setConfirmingClearTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updateToolsMenuPosition);
      window.removeEventListener('scroll', updateToolsMenuPosition, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isToolsMenuOpen, updateToolsMenuPosition]);

  const reloadData = useCallback(() => {
    setCourses(getStoredCourses());
    setExams(getStoredExams());
    setNotes(getStoredCourseNotes());
    setAssignments(getStoredAssignments());
    setSelectedGrade(getActiveGrade());
  }, []);

  useEffect(() => {
    reloadData();
    const handleChanged = () => reloadData();
    window.addEventListener(SCHEDULE_CHANGED_EVENT, handleChanged);
    window.addEventListener(COURSE_NOTES_CHANGED_EVENT, handleChanged);
    window.addEventListener(ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    return () => {
      window.removeEventListener(SCHEDULE_CHANGED_EVENT, handleChanged);
      window.removeEventListener(COURSE_NOTES_CHANGED_EVENT, handleChanged);
      window.removeEventListener(ASSIGNMENTS_CHANGED_EVENT, handleChanged);
    };
  }, [reloadData]);

  const handleGradeChange = (grade: number) => {
    setSelectedGrade(grade);
    setActiveGrade(grade);
  };

  const handleClearScheduleOnly = () => {
    clearAllScheduleData();
    reloadData();
    toast.success('Ders programı ve sınav takvimi temizlendi.');
  };

  const handleClearNotesOnly = () => {
    clearAllCourseNotes();
    reloadData();
    toast.success('Tüm ders notları silindi.');
  };

  const handleClearAssignmentsOnly = () => {
    clearAllAssignments();
    reloadData();
    toast.success('Tüm ödev ve projeler temizlendi.');
  };

  const handleDeleteCourse = (id: string) => {
    deleteCourse(id);
    reloadData();
    toast.success('Ders programdan silindi.');
  };

  const handleDeleteExam = (id: string) => {
    deleteExam(id);
    reloadData();
    toast.success('Sınav takvimden silindi.');
  };

  const handleToggleAssignmentCompleted = (id: string) => {
    const toggled = toggleAssignmentCompleted(id);
    reloadData();
    if (toggled) {
      toast.success(
        toggled.isCompleted
          ? `"${toggled.title}" tamamlandı olarak işaretlendi.`
          : `"${toggled.title}" aktif görevlere geri alındı.`
      );
    }
  };

  const handleToggleAssignmentReminder = (id: string) => {
    const updated = toggleAssignmentReminder(id);
    reloadData();
    if (updated) {
      if (updated.reminderEnabled) {
        toast.success(`"${updated.title}" için teslim bildirimi açıldı.`);
      } else {
        toast(`"${updated.title}" için teslim bildirimi kapatıldı.`);
      }
    }
  };

  const handleDeleteAssignment = (id: string) => {
    deleteAssignment(id);
    reloadData();
    toast.success('Teslim görevi silindi.');
  };

  const handleClearCompletedAssignments = () => {
    const removed = clearCompletedAssignments();
    reloadData();
    if (removed > 0) {
      toast.success(`${removed} tamamlanan görev temizlendi.`);
    }
  };

  const pendingAssignmentsCount = assignments.filter((a) => !a.isCompleted).length;

  return (
    <div className="max-w-6xl mx-auto pb-8 sm:pb-12 space-y-5 min-w-0">
      {/* Top Back Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-all border border-stone-200/80 dark:border-white/10 active:scale-95 cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
          <span>Ana Sayfaya Dön</span>
        </button>

        <button
          onClick={() => navigate('/calendar')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold transition-all border border-amber-500/20 active:scale-95 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>Akademik Takvim</span>
        </button>
      </div>

      {/* Modern, Clean & Spacious Header Card */}
      <div className="relative p-4 sm:p-6 rounded-3xl bg-white dark:bg-[#1d3540] border border-stone-200/90 dark:border-white/10 shadow-sm overflow-visible">
        {/* Ambient background glow clipped cleanly inside card bounds */}
        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#8a2a43]/5 dark:bg-[#8a2a43]/15 rounded-full blur-2xl" />
        </div>

        {/* Top Section: Title & Actions */}
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Identity */}
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#8a2a43] to-[#681c30] text-white flex items-center justify-center shadow-md shadow-[#8a2a43]/20 shrink-0 ring-4 ring-[#8a2a43]/10">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-stone-900 dark:text-white tracking-tight leading-tight">
                  Derslerim
                </h1>
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400 tabular-nums">
                  {courses.length} Ders · {pendingAssignmentsCount} Aktif Ödev · {notes.length} Not · {exams.length} Sınav
                </span>
              </div>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 font-medium mt-0.5">
                Haftalık Ders Programı, Ödev & Proje Teslimleri, Notlar ve Sınav Takvimi
              </p>
            </div>
          </div>

          {/* Primary Action & Unified Tools Menu */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto sm:self-center shrink-0">
            {/* Primary Action Button */}
            <button
              onClick={
                activeTab === 'courses'
                  ? () => {
                      setEditingCourse(null);
                      setIsCourseFormOpen(true);
                    }
                  : activeTab === 'assignments'
                  ? () => {
                      setEditingAssignment(null);
                      setAssignmentInitialCourse(null);
                      setIsAssignmentFormOpen(true);
                    }
                  : activeTab === 'exams'
                  ? () => {
                      setEditingExam(null);
                      setIsExamFormOpen(true);
                    }
                  : () => {
                      setEditingNote(null);
                      setNoteInitialCourse(null);
                      setIsNoteFormOpen(true);
                    }
              }
              className="px-4 py-2.5 bg-[#8a2a43] hover:bg-[#742036] active:scale-95 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'courses'
                  ? 'Ders Ekle'
                  : activeTab === 'assignments'
                  ? 'Ödev / Proje Ekle'
                  : activeTab === 'exams'
                  ? 'Sınav Ekle'
                  : 'Not Ekle'}
              </span>
            </button>

            {/* Tools & Operations Menu */}
            <div className="relative">
              <button
                ref={toolsButtonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={isToolsMenuOpen}
                onClick={() => {
                  setConfirmingClearTarget(null);
                  if (!isToolsMenuOpen) {
                    updateToolsMenuPosition();
                    setIsToolsMenuOpen(true);
                  } else {
                    setIsToolsMenuOpen(false);
                  }
                }}
                className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
                  isToolsMenuOpen
                    ? 'bg-stone-200 dark:bg-white/20 text-stone-900 dark:text-white border-stone-300 dark:border-white/20'
                    : 'bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10 active:scale-95'
                }`}
                title="Ders programı araçları ve ayarları"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-stone-600 dark:text-stone-300" />
                <span>İşlemler</span>
              </button>

              {/* Tools Dropdown Popover (Viewport-Clamped Portal) */}
              {typeof document !== 'undefined' &&
                createPortal(
                  <AnimatePresence>
                    {isToolsMenuOpen && toolsMenuPos && (
                      <>
                        <div
                          className="fixed inset-0 z-[110] bg-black/15 dark:bg-black/30"
                          onClick={() => {
                            setIsToolsMenuOpen(false);
                            setConfirmingClearTarget(null);
                          }}
                        />

                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, scale: 0.96, y: toolsMenuPos.placement === 'top' ? 6 : -6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96, y: toolsMenuPos.placement === 'top' ? 6 : -6 }}
                          transition={{ duration: 0.15 }}
                          style={{
                            left: toolsMenuPos.left,
                            width: toolsMenuPos.width,
                            maxHeight: toolsMenuPos.maxHeight,
                            ...(toolsMenuPos.placement === 'top'
                              ? { bottom: toolsMenuPos.bottom }
                              : { top: toolsMenuPos.top }),
                          }}
                          className="fixed z-[115] rounded-2xl bg-white dark:bg-[#152730] border border-stone-200 dark:border-white/15 shadow-2xl p-1.5 space-y-1 overflow-y-auto overscroll-contain"
                        >
                          <div className="px-3 py-1.5 border-b border-stone-100 dark:border-white/5">
                            <span className="text-[11px] font-bold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                              Program Araçları
                            </span>
                          </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsMenuOpen(false);
                          setIsExportImageModalOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <ImageDown className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold">K7AÜ Ajanda</div>
                          <div className="text-[10px] text-stone-600 dark:text-stone-300">Program Şeması</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsMenuOpen(false);
                          setAttendanceInitialCourseId(null);
                          setIsAttendanceModalOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold">Devamsızlık Takibi</div>
                          <div className="text-[10px] text-stone-600 dark:text-stone-300">K7AÜ 14 haftalık devamsızlık hakkı & sayaç</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsMenuOpen(false);
                          setIsGpaModalOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Calculator className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold">Not & GNO Hesaplayıcı</div>
                          <div className="text-[10px] text-stone-600 dark:text-stone-300">Final hedefi ve AGNO / GNO simülatörü</div>
                        </div>
                      </button>

                      <div className="border-t border-stone-100 dark:border-white/5 my-1" />

                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsMenuOpen(false);
                          setIsNotificationModalOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <BellRing className="w-4 h-4 text-[#8a2a43] dark:text-[#ff577f] shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold">Ders Bildirimleri</div>
                          <div className="text-[10px] text-stone-600 dark:text-stone-300">10 ve 5 dk kala otomatik uyarı</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsToolsMenuOpen(false);
                          setTemplateModalInitialMode('export');
                          setIsTemplateModalOpen(true);
                        }}
                        className="w-full px-3 py-2 text-left rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-[#8a2a43] dark:text-[#ff577f] shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold">Şablon Paylaş & Yükle</div>
                          <div className="text-[10px] text-stone-600 dark:text-stone-300">Dosya veya kodla paylaş</div>
                        </div>
                      </button>

                      <div className="border-t border-stone-100 dark:border-white/5 my-1" />

                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingClearTarget(null);
                          setIsToolsMenuOpen(false);
                          resetSampleSchedule();
                          resetSampleCourseNotes();
                          resetSampleAssignments();
                          reloadData();
                          toast.success('Örnek ders programı, ödevler ve ders notları yüklendi!');
                        }}
                        className="w-full px-3 py-2 text-left rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/30 text-xs font-medium text-blue-700 dark:text-blue-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <div className="flex-1">
                          <div className="font-semibold">Örnek Verileri Yükle</div>
                          <div className="text-[10px] text-stone-600 dark:text-stone-300">İsteğe bağlı test verisi ekle</div>
                        </div>
                      </button>

                      {(courses.length > 0 || exams.length > 0 || notes.length > 0 || assignments.length > 0) && (
                        <>
                          <div className="border-t border-stone-100 dark:border-white/5 my-1" />
                          <div className="px-3 py-1">
                            <span className="text-[10px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                              Veri Temizleme (Ayrı Ayrı)
                            </span>
                          </div>
                        </>
                      )}

                      {/* 1. Ders Programını ve Sınavları Temizle */}
                      {(courses.length > 0 || exams.length > 0) && (
                        confirmingClearTarget === 'schedule' ? (
                          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/30 space-y-2">
                            <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300 leading-snug">
                              Tüm ders programı ve sınavlar silinsin mi? (Ders notlarınız korunur)
                            </p>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingClearTarget(null);
                                  setIsToolsMenuOpen(false);
                                  handleClearScheduleOnly();
                                }}
                                className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                Evet, Programı Sil
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingClearTarget(null)}
                                className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-white/10 text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Vazgeç
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingClearTarget('schedule')}
                            className="w-full px-3 py-2 text-left rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            <div className="flex-1">
                              <div className="font-semibold">Ders Programını Sil</div>
                              <div className="text-[10px] text-stone-600 dark:text-stone-300">
                                {courses.length} ders ve {exams.length} sınavı temizle
                              </div>
                            </div>
                          </button>
                        )
                      )}

                      {/* 2. Ders Notlarını Temizle */}
                      {notes.length > 0 && (
                        confirmingClearTarget === 'notes' ? (
                          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/30 space-y-2">
                            <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300 leading-snug">
                              Kayıtlı {notes.length} ders notunun tamamı silinsin mi? (Ders programınız korunur)
                            </p>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingClearTarget(null);
                                  setIsToolsMenuOpen(false);
                                  handleClearNotesOnly();
                                }}
                                className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                Evet, Notları Sil
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingClearTarget(null)}
                                className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-white/10 text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Vazgeç
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingClearTarget('notes')}
                            className="w-full px-3 py-2 text-left rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            <div className="flex-1">
                              <div className="font-semibold">Ders Notlarını Sil</div>
                              <div className="text-[10px] text-stone-600 dark:text-stone-300">
                                Kayıtlı {notes.length} ders notunu temizle
                              </div>
                            </div>
                          </button>
                        )
                      )}

                      {/* 3. Ödev ve Projeleri Temizle */}
                      {assignments.length > 0 && (
                        confirmingClearTarget === 'assignments' ? (
                          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/30 space-y-2">
                            <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300 leading-snug">
                              Kayıtlı {assignments.length} ödev ve projenin tamamı silinsin mi?
                            </p>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingClearTarget(null);
                                  setIsToolsMenuOpen(false);
                                  handleClearAssignmentsOnly();
                                }}
                                className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                Evet, Ödevleri Sil
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingClearTarget(null)}
                                className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-white/10 text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                Vazgeç
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingClearTarget('assignments')}
                            className="w-full px-3 py-2 text-left rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <FileCheck className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            <div className="flex-1">
                              <div className="font-semibold">Ödev & Projeleri Sil</div>
                              <div className="text-[10px] text-stone-600 dark:text-stone-300">
                                Kayıtlı {assignments.length} görevi temizle
                              </div>
                            </div>
                          </button>
                        )
                      )}
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>,
                  document.body
                )}
            </div>
          </div>
        </div>

        {/* Symmetrical 5-Tool Quick Bar (5 Integrated Student Tools) */}
        <div className="mt-4 pt-3.5 border-t border-stone-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2 px-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Program Araçları & Paylaşım
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5">
            {/* 1. Şablon Paylaş & Dışa/İçe Aktar */}
            <button
              type="button"
              onClick={() => {
                setTemplateModalInitialMode('export');
                setIsTemplateModalOpen(true);
              }}
              className="col-span-2 sm:col-span-1 flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl bg-stone-50/80 hover:bg-stone-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-stone-200/70 dark:border-white/5 transition-all cursor-pointer text-left active:scale-[0.98] group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#8a2a43]/15 text-[#8a2a43] dark:text-[#ff577f] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Share2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  Şablon Paylaş
                </div>
                <div className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                  Dışa/İçe Aktar & Kod
                </div>
              </div>
            </button>

            {/* 2. Program Görseli / Görsel İndir */}
            <button
              type="button"
              onClick={() => setIsExportImageModalOpen(true)}
              className="flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl bg-stone-50/80 hover:bg-stone-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-stone-200/70 dark:border-white/5 transition-all cursor-pointer text-left active:scale-[0.98] group"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ImageDown className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  K7AÜ Ajanda
                </div>
                <div className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                  Program Şeması
                </div>
              </div>
            </button>

            {/* 3. Devamsızlık Takibi */}
            <button
              type="button"
              onClick={() => {
                setAttendanceInitialCourseId(null);
                setIsAttendanceModalOpen(true);
              }}
              className="flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl bg-stone-50/80 hover:bg-stone-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-stone-200/70 dark:border-white/5 transition-all cursor-pointer text-left active:scale-[0.98] group"
            >
              <div className="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  Devamsızlık Takibi
                </div>
                <div className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                  14 Hafta Sayacı
                </div>
              </div>
            </button>

            {/* 4. GNO Hesapla */}
            <button
              type="button"
              onClick={() => setIsGpaModalOpen(true)}
              className="flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl bg-stone-50/80 hover:bg-stone-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-stone-200/70 dark:border-white/5 transition-all cursor-pointer text-left active:scale-[0.98] group"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Calculator className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  GNO Hesapla
                </div>
                <div className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                  Vize / Final Hedefi
                </div>
              </div>
            </button>

            {/* 5. Ders Bildirimleri */}
            <button
              type="button"
              onClick={() => setIsNotificationModalOpen(true)}
              className="flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl bg-stone-50/80 hover:bg-stone-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-stone-200/70 dark:border-white/5 transition-all cursor-pointer text-left active:scale-[0.98] group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#8a2a43]/15 text-[#8a2a43] dark:text-[#ff577f] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                  Bildirimler
                </div>
                <div className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                  10 ve 5 dk Uyarısı
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Main Mode Segmented Control Bar (Derslerim Modları) - 4-Column Responsive Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 sm:p-1.5 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 max-w-3xl mx-auto w-full min-w-0 shadow-2xs">
        <button
          onClick={() => handleTabChange('courses')}
          className={`min-h-[40px] py-2 px-2 sm:py-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0 whitespace-nowrap ${
            activeTab === 'courses'
              ? 'bg-white dark:bg-[#1d3540] text-[#8a2a43] dark:text-[#ff577f] shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0 text-[#8a2a43] dark:text-[#ff577f]" />
          <span className="truncate">Ders Programı</span>
          <span className="text-[11px] tabular-nums opacity-75 shrink-0">({courses.length})</span>
        </button>

        <button
          onClick={() => handleTabChange('assignments')}
          className={`min-h-[40px] py-2 px-2 sm:py-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0 whitespace-nowrap ${
            activeTab === 'assignments'
              ? 'bg-white dark:bg-[#1d3540] text-amber-700 dark:text-amber-400 shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <FileCheck className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="truncate">Ödev & Proje</span>
          <span className="text-[11px] tabular-nums opacity-75 shrink-0">
            ({pendingAssignmentsCount})
          </span>
        </button>

        <button
          onClick={() => handleTabChange('notes')}
          className={`min-h-[40px] py-2 px-2 sm:py-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0 whitespace-nowrap ${
            activeTab === 'notes'
              ? 'bg-white dark:bg-[#1d3540] text-[#8a2a43] dark:text-[#ff577f] shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4 shrink-0 text-[#8a2a43] dark:text-[#ff577f]" />
          <span className="truncate">Ders Notları</span>
          <span className="text-[11px] tabular-nums opacity-75 shrink-0">({notes.length})</span>
        </button>

        <button
          onClick={() => handleTabChange('exams')}
          className={`min-h-[40px] py-2 px-2 sm:py-2.5 sm:px-3 rounded-xl text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer min-w-0 whitespace-nowrap ${
            activeTab === 'exams'
              ? 'bg-white dark:bg-[#1d3540] text-rose-600 dark:text-rose-400 shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span className="truncate">Sınav Takvimi</span>
          <span className="text-[11px] tabular-nums opacity-75 shrink-0">({exams.length})</span>
        </button>
      </div>

      {/* Active Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === 'courses' ? (
          <motion.div
            key="courses"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <WeeklyTimetable
              courses={courses}
              selectedGrade={selectedGrade}
              onGradeChange={handleGradeChange}
              onToggleEnroll={toggleCourseEnrollment}
              onEditCourse={(course) => {
                setEditingCourse(course);
                setIsCourseFormOpen(true);
              }}
              onDeleteCourse={handleDeleteCourse}
              onAddNote={(course) => {
                setNoteInitialCourse(course);
                setEditingNote(null);
                setIsNoteFormOpen(true);
              }}
              onAddAssignment={(course) => {
                setAssignmentInitialCourse(course);
                setEditingAssignment(null);
                setIsAssignmentFormOpen(true);
              }}
              onOpenAttendance={(courseId) => {
                setAttendanceInitialCourseId(courseId);
                setIsAttendanceModalOpen(true);
              }}
              onlyEnrolled={onlyEnrolled}
              onToggleOnlyEnrolled={setOnlyEnrolled}
            />
          </motion.div>
        ) : activeTab === 'assignments' ? (
          <motion.div
            key="assignments"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <AssignmentsView
              assignments={assignments}
              selectedGrade={selectedGrade}
              onGradeChange={handleGradeChange}
              onAddAssignment={() => {
                setEditingAssignment(null);
                setAssignmentInitialCourse(null);
                setIsAssignmentFormOpen(true);
              }}
              onEditAssignment={(item) => {
                setEditingAssignment(item);
                setAssignmentInitialCourse(null);
                setIsAssignmentFormOpen(true);
              }}
              onToggleCompleted={handleToggleAssignmentCompleted}
              onToggleReminder={handleToggleAssignmentReminder}
              onDeleteAssignment={handleDeleteAssignment}
              onClearCompleted={handleClearCompletedAssignments}
              onClearAll={handleClearAssignmentsOnly}
            />
          </motion.div>
        ) : activeTab === 'exams' ? (
          <motion.div
            key="exams"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <ExamScheduleView
              exams={exams}
              selectedGrade={selectedGrade}
              onGradeChange={handleGradeChange}
              onToggleEnroll={toggleExamEnrollment}
              onEditExam={(exam) => {
                setEditingExam(exam);
                setIsExamFormOpen(true);
              }}
              onDeleteExam={handleDeleteExam}
              onlyEnrolled={onlyEnrolled}
              onToggleOnlyEnrolled={setOnlyEnrolled}
            />
          </motion.div>
        ) : (
          <motion.div
            key="notes"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <CourseNotesView
              notes={notes}
              courses={courses}
              onAddNote={(course) => {
                setNoteInitialCourse(course || null);
                setEditingNote(null);
                setIsNoteFormOpen(true);
              }}
              onEditNote={(note) => {
                setEditingNote(note);
                setNoteInitialCourse(null);
                setIsNoteFormOpen(true);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <CourseFormModal
        isOpen={isCourseFormOpen}
        onClose={() => {
          setIsCourseFormOpen(false);
          setEditingCourse(null);
        }}
        initialCourse={editingCourse}
        defaultGrade={selectedGrade > 0 ? selectedGrade : 1}
        onSaved={(savedCourse) => {
          reloadData();
          if (savedCourse && savedCourse.grade && savedCourse.grade !== selectedGrade) {
            handleGradeChange(savedCourse.grade);
          }
        }}
      />

      <ExamFormModal
        isOpen={isExamFormOpen}
        onClose={() => {
          setIsExamFormOpen(false);
          setEditingExam(null);
        }}
        initialExam={editingExam}
        defaultGrade={selectedGrade > 0 ? selectedGrade : 1}
        onSaved={(savedExam) => {
          reloadData();
          if (savedExam && savedExam.grade && savedExam.grade !== selectedGrade) {
            handleGradeChange(savedExam.grade);
          }
        }}
      />

      <CourseNoteFormModal
        isOpen={isNoteFormOpen}
        onClose={() => {
          setIsNoteFormOpen(false);
          setEditingNote(null);
          setNoteInitialCourse(null);
        }}
        courses={courses}
        initialCourse={noteInitialCourse}
        initialNote={editingNote}
        onSaved={reloadData}
      />

      <AssignmentFormModal
        isOpen={isAssignmentFormOpen}
        onClose={() => {
          setIsAssignmentFormOpen(false);
          setEditingAssignment(null);
          setAssignmentInitialCourse(null);
        }}
        courses={courses}
        defaultGrade={selectedGrade > 0 ? selectedGrade : 1}
        initialCourse={assignmentInitialCourse}
        initialAssignment={editingAssignment}
        onSaved={reloadData}
      />

      <ScheduleNotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
      />

      <ScheduleTemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        onApplied={reloadData}
        currentCourses={courses}
        currentExams={exams}
        initialMode={templateModalInitialMode}
      />

      <ScheduleExportImageModal
        isOpen={isExportImageModalOpen}
        onClose={() => setIsExportImageModalOpen(false)}
        courses={courses}
        activeGrade={selectedGrade}
      />

      <AttendanceTrackerModal
        isOpen={isAttendanceModalOpen}
        onClose={() => {
          setIsAttendanceModalOpen(false);
          setAttendanceInitialCourseId(null);
        }}
        courses={courses}
        activeGrade={selectedGrade}
        initialCourseId={attendanceInitialCourseId}
      />

      <GpaCalculatorModal
        isOpen={isGpaModalOpen}
        onClose={() => {
          setIsGpaModalOpen(false);
          setGpaModalInitialTab('simulator');
        }}
        courses={courses}
        initialTab={gpaModalInitialTab}
        onNavigateBologna={() => {
          setIsGpaModalOpen(false);
          navigate('/bologna');
        }}
      />
    </div>
  );
}
