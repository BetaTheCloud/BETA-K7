/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Ödev, Proje & Sunum Teslim Takibi Görünümü
 */

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Bell,
  BellOff,
  Edit2,
  Trash2,
  Download,
  FileCheck,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2
} from '../icons/AdaptiveIcon';
import { Checkbox } from '../liquid-glass/controls/Checkbox';
import { AssignmentCategory, AssignmentItem } from '../../types/schedule';
import {
  ASSIGNMENT_CATEGORY_META,
  ASSIGNMENT_PRIORITY_META,
  formatAssignmentShortDate,
  generateAssignmentsIcsFile,
  getAssignmentDaysRemaining
} from '../../lib/scheduleAssignmentsStorage';
import { downloadFile } from '../../lib/scheduleParser';
import { SCHEDULE_GRADE_OPTIONS } from '../../lib/scheduleGrades';
import toast from 'react-hot-toast';

interface AssignmentsViewProps {
  assignments: AssignmentItem[];
  selectedGrade: number;
  onGradeChange: (grade: number) => void;
  onAddAssignment: () => void;
  onEditAssignment: (item: AssignmentItem) => void;
  onToggleCompleted: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onDeleteAssignment: (id: string) => void;
  onClearCompleted: () => void;
  onClearAll?: () => void;
}

type StatusFilter = 'active' | 'completed' | 'all';

const CATEGORY_FILTERS: Array<{ id: 'all' | AssignmentCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'odev', label: 'Ödev' },
  { id: 'proje', label: 'Proje' },
  { id: 'sunum', label: 'Sunum' },
  { id: 'rapor', label: 'Rapor / Lab' }
];

export default function AssignmentsView({
  assignments,
  selectedGrade,
  onGradeChange,
  onAddAssignment,
  onEditAssignment,
  onToggleCompleted,
  onToggleReminder,
  onDeleteAssignment,
  onClearCompleted,
  onClearAll
}: AssignmentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AssignmentCategory>('all');
  const [showAllGrades, setShowAllGrades] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Scope by grade if user opts into single-grade filtering
  const gradeScoped = useMemo(() => {
    if (showAllGrades || selectedGrade === 0) return assignments;
    return assignments.filter((item) => item.grade === selectedGrade || item.grade === 0);
  }, [assignments, showAllGrades, selectedGrade]);

  // Real summary counters
  const stats = useMemo(() => {
    let pending = 0;
    let dueSoon = 0;
    let overdue = 0;
    let completed = 0;

    gradeScoped.forEach((item) => {
      if (item.isCompleted) {
        completed++;
        return;
      }
      pending++;
      const days = getAssignmentDaysRemaining(item.dueDate);
      if (days !== null) {
        if (days < 0) overdue++;
        else if (days <= 3) dueSoon++;
      }
    });

    return { pending, dueSoon, overdue, completed };
  }, [gradeScoped]);

  // Filtered & sorted list
  const visibleAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gradeScoped
      .filter((item) => {
        if (statusFilter === 'active' && item.isCompleted) return false;
        if (statusFilter === 'completed' && !item.isCompleted) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (q) {
          const hay = `${item.title} ${item.courseName} ${item.courseCode} ${item.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Active tasks first, then nearest due date/time
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        const tsA = `${a.dueDate}T${a.dueTime || '23:59'}`;
        const tsB = `${b.dueDate}T${b.dueTime || '23:59'}`;
        if (tsA !== tsB) return tsA.localeCompare(tsB);
        const prioWeight = { high: 0, medium: 1, low: 2 };
        return prioWeight[a.priority] - prioWeight[b.priority];
      });
  }, [gradeScoped, statusFilter, categoryFilter, searchQuery]);

  const handleExportIcs = () => {
    const exportList = visibleAssignments.filter((item) => !item.isCompleted);
    const target = exportList.length > 0 ? exportList : visibleAssignments;
    if (target.length === 0) {
      toast.error('Takvime aktarılacak teslim görevi bulunamadı.');
      return;
    }
    const ics = generateAssignmentsIcsFile(target);
    downloadFile(ics, 'K7AU_Odev_Proje_Teslim_Takvimi.ics', 'text/calendar;charset=utf-8');
    toast.success(`${target.length} teslim görevi .ics takvim dosyası olarak indirildi.`);
  };

  const renderDueIndicator = (item: AssignmentItem) => {
    if (item.isCompleted) {
      return (
        <div className="text-right">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Tamamlandı</span>
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
            {formatAssignmentShortDate(item.dueDate)}
          </div>
        </div>
      );
    }

    const diff = getAssignmentDaysRemaining(item.dueDate);
    let statusText = formatAssignmentShortDate(item.dueDate);
    let statusClass = 'text-stone-700 dark:text-stone-200';
    let showAlertIcon = false;

    if (diff !== null) {
      if (diff < 0) {
        statusText = `${Math.abs(diff)} gün gecikti`;
        statusClass = 'text-rose-700 dark:text-rose-400';
        showAlertIcon = true;
      } else if (diff === 0) {
        statusText = 'Son gün (Bugün)';
        statusClass = 'text-rose-700 dark:text-rose-400';
        showAlertIcon = true;
      } else if (diff === 1) {
        statusText = 'Yarın son gün';
        statusClass = 'text-amber-700 dark:text-amber-400';
      } else if (diff <= 3) {
        statusText = `${diff} gün kaldı`;
        statusClass = 'text-amber-700 dark:text-amber-400';
      } else {
        statusText = `${diff} gün kaldı`;
        statusClass = 'text-teal-700 dark:text-teal-300';
      }
    }

    return (
      <div className="text-left sm:text-right shrink-0">
        <div className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${statusClass}`}>
          {showAlertIcon && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
          <span>{statusText}</span>
        </div>
        <div className="flex items-center sm:justify-end gap-1.5 text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
          <span>{formatAssignmentShortDate(item.dueDate)}</span>
          {item.dueTime && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.dueTime}</span>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Single-elevation Summary & Filter Surface */}
      <div className="rounded-2xl bg-white dark:bg-[#1d3540] border border-stone-200 dark:border-white/10 overflow-hidden">
        {/* 4-column Tabular Summary Strip separated by hairlines */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-stone-200/80 dark:divide-white/10 border-b border-stone-200/80 dark:border-white/10">
          <div className="px-4 py-3.5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Bekleyen Görev
            </div>
            <div className="text-xl font-display font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
              {stats.pending}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Yaklaşan (3 Gün)
            </div>
            <div className="text-xl font-display font-bold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
              {stats.dueSoon}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Geciken
            </div>
            <div className="text-xl font-display font-bold text-rose-700 dark:text-rose-400 tabular-nums mt-0.5">
              {stats.overdue}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Tamamlanan
            </div>
            <div className="text-xl font-display font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {stats.completed}
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Status Segmented Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                {(
                  [
                    { id: 'active', label: `Aktif (${stats.pending})` },
                    { id: 'completed', label: `Tamamlanan (${stats.completed})` },
                    { id: 'all', label: `Tümü (${gradeScoped.length})` }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                      statusFilter === tab.id
                        ? 'bg-white dark:bg-[#264653] text-stone-900 dark:text-white shadow-2xs'
                        : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Grade Scope Selector (Tümü, Hazırlık, 1.–6. Sınıf, Lisansüstü) */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 overflow-x-auto scrollbar-none max-w-full">
                <button
                  type="button"
                  onClick={() => setShowAllGrades(true)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    showAllGrades
                      ? 'bg-white dark:bg-[#264653] text-stone-900 dark:text-white shadow-2xs'
                      : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  Tüm Sınıflar
                </button>
                {SCHEDULE_GRADE_OPTIONS.map((opt) => {
                  const isActive = !showAllGrades && selectedGrade === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setShowAllGrades(false);
                        onGradeChange(opt.value);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-white dark:bg-[#264653] text-stone-900 dark:text-white shadow-2xs'
                          : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search + Calendar Export */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ders, başlık veya not ara..."
                  className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#152730] border border-stone-200 dark:border-white/10 text-xs text-stone-900 dark:text-white focus:outline-none focus:border-[#8a2a43]"
                />
              </div>

              <button
                type="button"
                onClick={handleExportIcs}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Ödev ve proje teslim tarihlerini telefon takvimine (.ics) aktar"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Takvime Aktar (.ics)</span>
              </button>
            </div>
          </div>

          {/* Secondary Category Filter Bar + Clear Completed */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-white/10">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {CATEGORY_FILTERS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    categoryFilter === cat.id
                      ? 'bg-[#8a2a43] text-white'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {stats.completed > 0 && (
                <button
                  type="button"
                  onClick={onClearCompleted}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Tamamlananları Temizle
                </button>
              )}

              {onClearAll && assignments.length > 0 && (
                confirmClearAll ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30">
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      Tümü silinsin mi?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClearAll(false);
                        onClearAll();
                      }}
                      className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      Evet
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="px-2 py-0.5 rounded bg-white dark:bg-white/10 text-stone-700 dark:text-stone-200 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      Vazgeç
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Tüm Ödevleri Sil</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Task Rows List */}
      {visibleAssignments.length === 0 ? (
        <div className="p-8 sm:p-10 rounded-2xl bg-white dark:bg-[#1d3540] border border-stone-200 dark:border-white/10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-300 flex items-center justify-center mx-auto">
            <FileCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-display font-bold text-stone-900 dark:text-white">
              {assignments.length === 0
                ? 'Henüz ödev veya proje teslimi eklenmedi'
                : statusFilter === 'completed'
                ? 'Tamamlanan teslim görevi bulunmuyor'
                : 'Seçili filtrelere uyan teslim görevi yok'}
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-300 leading-relaxed">
              Derslerinize bağlı ödev, proje, sunum ve laboratuvar raporu teslim tarihlerini ekleyerek kalan günleri ve hatırlatıcıları tek yerden takip edebilirsiniz.
            </p>
          </div>
          <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onAddAssignment}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#8a2a43] hover:bg-[#742036] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Yeni Ödev / Proje Ekle</span>
            </button>
            {(searchQuery || categoryFilter !== 'all' || !showAllGrades || statusFilter !== 'all') &&
              assignments.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                    setShowAllGrades(true);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/15 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Filtreleri Sıfırla
                </button>
              )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#1d3540] border border-stone-200 dark:border-white/10 divide-y divide-stone-200/80 dark:divide-white/10 overflow-hidden">
          {visibleAssignments.map((item) => {
            const isConfirmingDelete = confirmDeleteId === item.id;
            const catLabel = ASSIGNMENT_CATEGORY_META[item.category]?.label || 'Ödev';
            const prioLabel = ASSIGNMENT_PRIORITY_META[item.priority]?.label || 'Normal';

            return (
              <div
                key={item.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 transition-colors hover:bg-stone-50/70 dark:hover:bg-white/[0.03] ${
                  item.isCompleted ? 'opacity-70' : ''
                }`}
              >
                {/* Left: Checkbox + Content */}
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="pt-0.5 shrink-0">
                    <Checkbox
                      shape="circle"
                      size="lg"
                      accent="emerald"
                      checked={item.isCompleted}
                      onChange={() => onToggleCompleted(item.id)}
                      ariaLabel={
                        item.isCompleted
                          ? `${item.title} tamamlandı işaretini kaldır`
                          : `${item.title} tamamlandı olarak işaretle`
                      }
                      className="p-1.5 -m-1.5 rounded-full"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    {/* Clean unboxed inline metadata kicker with typographic separators */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-semibold text-stone-700 dark:text-stone-200">
                        {item.courseCode ? `${item.courseCode} · ` : ''}
                        {item.courseName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{catLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.gradeLabel}</span>
                      {item.priority === 'high' && !item.isCompleted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-700 dark:text-rose-400">
                            {prioLabel}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Primary Task Title */}
                    <h4
                      className={`text-sm sm:text-[15px] font-semibold leading-snug break-words ${
                        item.isCompleted
                          ? 'line-through text-stone-500 dark:text-stone-400'
                          : 'text-stone-900 dark:text-white'
                      }`}
                    >
                      {item.title}
                    </h4>

                    {/* Optional Notes Snippet */}
                    {item.notes && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                        {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Countdown + Action Buttons */}
                <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 shrink-0">
                  {renderDueIndicator(item)}

                  <div className="flex items-center gap-1 shrink-0">
                    {/* Reminder Toggle */}
                    {!item.isCompleted && (
                      <button
                        type="button"
                        onClick={() => onToggleReminder(item.id)}
                        aria-label={
                          item.reminderEnabled ? 'Teslim bildirimini kapat' : 'Teslim bildirimini aç'
                        }
                        title={
                          item.reminderEnabled
                            ? 'Bildirim açık (1 gün önce & teslim günü) — kapatmak için tıklayın'
                            : 'Bildirim kapalı — açmak için tıklayın'
                        }
                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                          item.reminderEnabled
                            ? 'text-[#8a2a43] dark:text-[#ff577f] bg-[#8a2a43]/10 dark:bg-[#8a2a43]/20 hover:bg-[#8a2a43]/15'
                            : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {item.reminderEnabled ? (
                          <Bell className="w-4 h-4" />
                        ) : (
                          <BellOff className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => onEditAssignment(item)}
                      aria-label={`${item.title} düzenle`}
                      title="Düzenle"
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {/* Delete with inline confirmation */}
                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1 pl-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteAssignment(item.id);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Sil
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2 py-1 rounded-lg bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          İptal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`${item.title} sil`}
                        title="Sil"
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Reminder Footer Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-500 dark:text-stone-400">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>
            Bildirimi açık ödev ve projeler için teslimden 1 gün önce ve teslim günü otomatik hatırlatma gönderilir.
          </span>
        </div>
        <div className="flex items-center gap-1.5 tabular-nums">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Toplam {assignments.length} kayıt</span>
        </div>
      </div>
    </div>
  );
}
