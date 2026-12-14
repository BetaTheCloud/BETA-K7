/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Ödev, Proje & Sunum Teslim Takibi Depolama Servisi
 */

import {
  AssignmentCategory,
  AssignmentItem,
  AssignmentPriority
} from '../types/schedule';
import { formatIsoDateOffset } from './utils';
import { getScheduleGradeLabel } from './scheduleGrades';

const ASSIGNMENTS_STORAGE_KEY = 'k7_schedule_assignments_v1';
const ASSIGNMENTS_INIT_KEY = 'k7_schedule_assignments_init_v1';
const ASSIGNMENTS_NO_AUTOSEED_MIGRATION_KEY = 'k7_assignments_no_autoseed_v1';

export const ASSIGNMENTS_CHANGED_EVENT = 'k7_schedule_assignments_changed';

export const ASSIGNMENT_CATEGORY_META: Record<
  AssignmentCategory,
  { label: string; shortLabel: string }
> = {
  odev: { label: 'Ödev', shortLabel: 'Ödev' },
  proje: { label: 'Proje', shortLabel: 'Proje' },
  sunum: { label: 'Sunum', shortLabel: 'Sunum' },
  rapor: { label: 'Rapor / Lab', shortLabel: 'Rapor' }
};

export const ASSIGNMENT_PRIORITY_META: Record<
  AssignmentPriority,
  { label: string }
> = {
  high: { label: 'Yüksek Öncelik' },
  medium: { label: 'Normal' },
  low: { label: 'Düşük' }
};

export function createSampleAssignmentsSeed(): AssignmentItem[] {
  const now = Date.now();
  return [
    {
      id: 'k7-asg-201',
      courseId: 'k7-crs-201',
      courseCode: 'BLG201',
      courseName: 'Veri Yapıları',
      grade: 2,
      gradeLabel: '2. Sınıf',
      title: 'İkili Arama Ağacı (BST) Uygulama Ödevi',
      category: 'odev',
      dueDate: formatIsoDateOffset(2),
      dueTime: '23:59',
      priority: 'high',
      isCompleted: false,
      reminderEnabled: true,
      notes: 'C++ veya Java ile ekleme, silme ve inorder dolaşma fonksiyonları PDF raporu ile yüklenecek.',
      createdAt: now - 3600 * 1000 * 12,
      updatedAt: now - 3600 * 1000 * 12
    },
    {
      id: 'k7-asg-101',
      courseId: 'k7-crs-102',
      courseCode: 'MAT101',
      courseName: 'Matematik I (Calculus)',
      grade: 1,
      gradeLabel: '1. Sınıf',
      title: 'Türev ve Uygulamaları Problem Seti 3',
      category: 'odev',
      dueDate: formatIsoDateOffset(4),
      dueTime: '17:00',
      priority: 'medium',
      isCompleted: false,
      reminderEnabled: true,
      notes: 'Derste dağıtılan çalışma kağıdındaki 1-12 arası sorular.',
      createdAt: now - 3600 * 1000 * 24,
      updatedAt: now - 3600 * 1000 * 24
    },
    {
      id: 'k7-asg-301',
      courseId: 'k7-crs-301',
      courseCode: 'BLG301',
      courseName: 'Veritabanı Yönetim Sistemleri',
      grade: 3,
      gradeLabel: '3. Sınıf',
      title: 'ER Diyagramı ve Normalizasyon Dönem Projesi',
      category: 'proje',
      dueDate: formatIsoDateOffset(7),
      dueTime: '23:59',
      priority: 'high',
      isCompleted: false,
      reminderEnabled: true,
      notes: '3NF normalizasyon adımları ve örnek SQL şema dosyası eklenecek.',
      createdAt: now - 3600 * 1000 * 48,
      updatedAt: now - 3600 * 1000 * 48
    }
  ];
}

function notifyAssignmentsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ASSIGNMENTS_CHANGED_EVENT));
  }
}

function normalizeDueTime(time?: string): string {
  const cleaned = (time || '23:59').trim().replace(/\./g, ':');
  if (/^\d{1,2}:\d{2}$/.test(cleaned)) {
    const [h, m] = cleaned.split(':');
    return `${h.padStart(2, '0')}:${m.padStart(2, '0')}`;
  }
  return '23:59';
}

function normalizeAssignment(raw: Partial<AssignmentItem>): AssignmentItem {
  const now = Date.now();
  const gradeNum = typeof raw.grade === 'number' && !Number.isNaN(raw.grade) ? raw.grade : 1;
  const validCategories: AssignmentCategory[] = ['odev', 'proje', 'sunum', 'rapor'];
  const validPriorities: AssignmentPriority[] = ['low', 'medium', 'high'];

  return {
    id: raw.id || `asg-${now}-${Math.random().toString(36).slice(2, 7)}`,
    courseId: raw.courseId || undefined,
    courseCode: (raw.courseCode || '').trim().toUpperCase(),
    courseName: (raw.courseName || '').trim() || 'Genel Ders',
    grade: gradeNum,
    gradeLabel: raw.gradeLabel || getScheduleGradeLabel(gradeNum),
    title: (raw.title || '').trim() || 'Teslim Görevi',
    category: validCategories.includes(raw.category as AssignmentCategory)
      ? (raw.category as AssignmentCategory)
      : 'odev',
    dueDate: (raw.dueDate || formatIsoDateOffset(3)).trim(),
    dueTime: normalizeDueTime(raw.dueTime),
    priority: validPriorities.includes(raw.priority as AssignmentPriority)
      ? (raw.priority as AssignmentPriority)
      : 'medium',
    isCompleted: Boolean(raw.isCompleted),
    completedAt: raw.isCompleted ? raw.completedAt || now : undefined,
    reminderEnabled: raw.reminderEnabled !== undefined ? Boolean(raw.reminderEnabled) : true,
    notes: (raw.notes || '').trim(),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now
  };
}

let assignmentsMigrationChecked = false;
const LEGACY_SAMPLE_ASSIGNMENT_IDS = new Set(['k7-asg-201', 'k7-asg-101', 'k7-asg-301']);

function ensureNoLegacyAutoSeededAssignments(): void {
  if (typeof window === 'undefined' || assignmentsMigrationChecked) return;
  assignmentsMigrationChecked = true;
  try {
    if (localStorage.getItem(ASSIGNMENTS_NO_AUTOSEED_MIGRATION_KEY) === '1') return;

    const raw = localStorage.getItem(ASSIGNMENTS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const userItems = parsed.filter(
            (item: any) =>
              item && typeof item === 'object' && item.id && !LEGACY_SAMPLE_ASSIGNMENT_IDS.has(item.id)
          );
          if (userItems.length !== parsed.length) {
            localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(userItems));
          }
        }
      } catch {}
    }

    localStorage.setItem(ASSIGNMENTS_INIT_KEY, '1');
    localStorage.setItem(ASSIGNMENTS_NO_AUTOSEED_MIGRATION_KEY, '1');
  } catch {}
}

export function getStoredAssignments(): AssignmentItem[] {
  if (typeof window === 'undefined') return [];
  ensureNoLegacyAutoSeededAssignments();
  try {
    const raw = localStorage.getItem(ASSIGNMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && item.id && item.title)
      .map((item) => normalizeAssignment(item));
  } catch {
    return [];
  }
}

export function saveStoredAssignments(items: AssignmentItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = items.filter((i) => i && i.id).map(normalizeAssignment);
    assignmentsMigrationChecked = true;
    localStorage.setItem(ASSIGNMENTS_NO_AUTOSEED_MIGRATION_KEY, '1');
    localStorage.setItem(ASSIGNMENTS_STORAGE_KEY, JSON.stringify(normalized));
    localStorage.setItem(ASSIGNMENTS_INIT_KEY, '1');
    notifyAssignmentsChanged();
  } catch (err) {
    console.error('Ödev ve projeler kaydedilemedi:', err);
  }
}

export function upsertAssignment(input: Partial<AssignmentItem>): AssignmentItem {
  const current = getStoredAssignments();
  const now = Date.now();
  const existingIdx = input.id ? current.findIndex((item) => item.id === input.id) : -1;

  if (existingIdx >= 0) {
    const updatedItem = normalizeAssignment({
      ...current[existingIdx],
      ...input,
      updatedAt: now
    });
    const next = [...current];
    next[existingIdx] = updatedItem;
    saveStoredAssignments(next);
    return updatedItem;
  }

  const created = normalizeAssignment({
    ...input,
    id: input.id || `asg-${now}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now
  });
  saveStoredAssignments([created, ...current]);
  return created;
}

export function toggleAssignmentCompleted(id: string): AssignmentItem | null {
  const current = getStoredAssignments();
  let toggled: AssignmentItem | null = null;
  const now = Date.now();

  const next = current.map((item) => {
    if (item.id !== id) return item;
    const isCompleted = !item.isCompleted;
    toggled = {
      ...item,
      isCompleted,
      completedAt: isCompleted ? now : undefined,
      updatedAt: now
    };
    return toggled;
  });

  if (toggled) {
    saveStoredAssignments(next);
  }
  return toggled;
}

export function toggleAssignmentReminder(id: string): AssignmentItem | null {
  const current = getStoredAssignments();
  let updated: AssignmentItem | null = null;
  const now = Date.now();

  const next = current.map((item) => {
    if (item.id !== id) return item;
    updated = {
      ...item,
      reminderEnabled: !item.reminderEnabled,
      updatedAt: now
    };
    return updated;
  });

  if (updated) {
    saveStoredAssignments(next);
  }
  return updated;
}

export function deleteAssignment(id: string): void {
  const current = getStoredAssignments();
  saveStoredAssignments(current.filter((item) => item.id !== id));
}

export function clearCompletedAssignments(): number {
  const current = getStoredAssignments();
  const remaining = current.filter((item) => !item.isCompleted);
  const removed = current.length - remaining.length;
  if (removed > 0) {
    saveStoredAssignments(remaining);
  }
  return removed;
}

export function clearAllAssignments(): void {
  saveStoredAssignments([]);
}

export function resetSampleAssignments(): AssignmentItem[] {
  const seed = createSampleAssignmentsSeed();
  saveStoredAssignments(seed);
  return seed;
}

export function parseAssignmentDueDate(dueDate: string): Date | null {
  if (!dueDate) return null;
  const m = dueDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const d = new Date(dueDate);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Returns whole calendar days remaining from today (negative = overdue, 0 = today, 1 = tomorrow).
 */
export function getAssignmentDaysRemaining(dueDate: string): number | null {
  const target = parseAssignmentDueDate(dueDate);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatAssignmentShortDate(dueDate: string): string {
  const target = parseAssignmentDueDate(dueDate);
  if (!target) return dueDate;
  return target.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    weekday: 'short'
  });
}

/**
 * Generates an iCalendar (.ics) file for assignment & project deadlines with 24h and 2h reminders.
 */
export function generateAssignmentsIcsFile(
  assignments: AssignmentItem[],
  calendarName: string = 'K7AÜ Ödev ve Proje Teslim Takvimi'
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kilis 7 Aralik Universitesi//Odev Proje Takvimi//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${calendarName}`,
    'X-WR-TIMEZONE:Europe/Istanbul'
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  assignments.forEach((item) => {
    const cleanDate = item.dueDate.replace(/-/g, '');
    const dueTime = normalizeDueTime(item.dueTime);
    const [hh, mm] = dueTime.split(':').map(Number);
    const startH = String(Math.max(0, hh - 1)).padStart(2, '0');
    const dtStart = `${cleanDate}T${startH}${String(mm).padStart(2, '0')}00`;
    const dtEnd = `${cleanDate}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
    const catLabel = ASSIGNMENT_CATEGORY_META[item.category]?.label || 'Ödev';
    const coursePrefix = item.courseCode ? `${item.courseCode} - ` : '';
    const descParts = [
      `Ders: ${coursePrefix}${item.courseName}`,
      `Tür: ${catLabel}`,
      item.notes ? `Not: ${item.notes.replace(/\r?\n/g, '\\n')}` : ''
    ].filter(Boolean);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@kilis.edu.tr`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:[${catLabel}] ${coursePrefix}${item.title}`,
      `DESCRIPTION:${descParts.join('\\n')}`,
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${item.title} teslimine 1 gün kaldı!`,
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${item.title} teslimine 2 saat kaldı!`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
