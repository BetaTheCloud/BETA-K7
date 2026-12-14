/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Bologna → Derslerim & GNO Aktarım Köprüsü
 * Bologna müfredatındaki tekil veya tüm yarıyıl derslerini akıllı saat yerleşimi
 * ve gerçek AKTS kredisi ile Derslerim ve GNO Hesaplayıcıya tek tıkla aktarır.
 */

import { BolognaCourse } from '../types';
import { CourseItem, DayOfWeek, GpaCourseItem } from '../types/schedule';
import {
  getStoredCourses,
  saveStoredCourses,
  setActiveGrade,
  hasTimeOverlap
} from './scheduleStorage';
import {
  getStoredGpaCourses,
  saveStoredGpaCourses
} from './gpaCalculator';
import {
  GRADUATE_GRADE,
  HAZIRLIK_GRADE,
  getScheduleGradeLabel,
  isValidSelectableGrade
} from './scheduleGrades';

const WEEKDAY_SLOTS: Array<{ day: DayOfWeek; startTime: string; endTime: string }> = [
  { day: 'Pazartesi', startTime: '08:30', endTime: '10:15' },
  { day: 'Salı', startTime: '08:30', endTime: '10:15' },
  { day: 'Çarşamba', startTime: '08:30', endTime: '10:15' },
  { day: 'Perşembe', startTime: '08:30', endTime: '10:15' },
  { day: 'Cuma', startTime: '08:30', endTime: '10:15' },
  { day: 'Pazartesi', startTime: '10:30', endTime: '12:15' },
  { day: 'Salı', startTime: '10:30', endTime: '12:15' },
  { day: 'Çarşamba', startTime: '10:30', endTime: '12:15' },
  { day: 'Perşembe', startTime: '10:30', endTime: '12:15' },
  { day: 'Cuma', startTime: '10:30', endTime: '12:15' },
  { day: 'Pazartesi', startTime: '13:30', endTime: '15:15' },
  { day: 'Salı', startTime: '13:30', endTime: '15:15' },
  { day: 'Çarşamba', startTime: '13:30', endTime: '15:15' },
  { day: 'Perşembe', startTime: '13:30', endTime: '15:15' },
  { day: 'Cuma', startTime: '13:30', endTime: '15:15' },
  { day: 'Pazartesi', startTime: '15:30', endTime: '17:15' },
  { day: 'Salı', startTime: '15:30', endTime: '17:15' },
  { day: 'Çarşamba', startTime: '15:30', endTime: '17:15' },
  { day: 'Perşembe', startTime: '15:30', endTime: '17:15' },
  { day: 'Cuma', startTime: '15:30', endTime: '17:15' },
];

const COURSE_COLORS = ['#0284c7', '#059669', '#d97706', '#8b5cf6', '#8a2a43', '#0d9488'];

export function normalizeBolognaCourseCode(code?: string): string {
  return (code || '').trim().toLocaleUpperCase('tr').replace(/\s+/g, '');
}

export function normalizeBolognaCourseName(name?: string): string {
  return (name || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
}

export function getBolognaCourseCredits(course: BolognaCourse): number {
  if (typeof course.ects === 'number' && !Number.isNaN(course.ects) && course.ects > 0) {
    return course.ects;
  }
  const parsedCredit = parseFloat(String(course.credit || '').replace(',', '.'));
  if (!Number.isNaN(parsedCredit) && parsedCredit > 0) {
    return Math.round(parsedCredit);
  }
  return 3;
}

export function semesterToScheduleGrade(semester: number, degreeType?: string): number {
  if (semester === 0) return HAZIRLIK_GRADE;
  const normalizedDegree = (degreeType || '').trim().toLowerCase();
  if (normalizedDegree === 'yls' || normalizedDegree === 'dok') {
    return GRADUATE_GRADE;
  }
  if (!semester || semester < 0) return 1;
  return Math.min(6, Math.max(1, Math.ceil(semester / 2)));
}

export function isBolognaCourseInSchedule(
  course: BolognaCourse,
  scheduleCourses: CourseItem[]
): boolean {
  const targetCode = normalizeBolognaCourseCode(course.code);
  const targetName = normalizeBolognaCourseName(course.name);

  return scheduleCourses.some((item) => {
    const itemCode = normalizeBolognaCourseCode(item.courseCode);
    if (targetCode && itemCode && itemCode === targetCode) {
      return true;
    }
    const itemName = normalizeBolognaCourseName(item.courseName);
    return Boolean(targetName && itemName && itemName === targetName);
  });
}

export function isBolognaCourseInGpa(
  course: BolognaCourse,
  gpaCourses: GpaCourseItem[]
): boolean {
  const targetCode = normalizeBolognaCourseCode(course.code);
  const targetName = normalizeBolognaCourseName(course.name);

  return gpaCourses.some((item) => {
    const itemCode = normalizeBolognaCourseCode(item.courseCode);
    if (targetCode && itemCode && itemCode === targetCode) {
      return true;
    }
    const itemName = normalizeBolognaCourseName(item.courseName);
    return Boolean(targetName && itemName && itemName === targetName);
  });
}

function findNextAvailableSlot(
  grade: number,
  existingCourses: CourseItem[],
  fallbackIndex: number
): { day: DayOfWeek; startTime: string; endTime: string } {
  const sameGradeCourses = existingCourses.filter((c) => c.grade === grade);

  for (const slot of WEEKDAY_SLOTS) {
    const conflicts = sameGradeCourses.some(
      (existing) => existing.day === slot.day && hasTimeOverlap(existing, slot)
    );
    if (!conflicts) {
      return slot;
    }
  }

  return WEEKDAY_SLOTS[fallbackIndex % WEEKDAY_SLOTS.length];
}

export function buildCourseDraftFromBologna(
  course: BolognaCourse,
  meta: {
    departmentName?: string;
    facultyName?: string;
    degreeType?: string;
    existingCourses?: CourseItem[];
  } = {}
): Partial<CourseItem> {
  const existingCourses = meta.existingCourses ?? getStoredCourses();
  const grade = semesterToScheduleGrade(course.semester, meta.degreeType);
  const slot = findNextAvailableSlot(grade, existingCourses, existingCourses.length);
  const ects = getBolognaCourseCredits(course);
  const localCredit = course.credit !== undefined && course.credit !== null ? String(course.credit).trim() : '';
  const degreeTag =
    meta.degreeType === 'yls'
      ? 'Yüksek Lisans · '
      : meta.degreeType === 'dok'
        ? 'Doktora · '
        : '';
  const semesterTag =
    course.semester === 0 ? 'Hazırlık Sınıfı' : `${degreeTag}${course.semester}. Yarıyıl`;
  const creditParts: string[] = [`${ects} AKTS`];
  if (localCredit) {
    creditParts.push(`Kredi: ${localCredit}`);
  }

  return {
    grade,
    gradeLabel: getScheduleGradeLabel(grade),
    department: (meta.departmentName || '').trim(),
    category: (course.type || 'Zorunlu').trim(),
    day: slot.day,
    startTime: slot.startTime,
    endTime: slot.endTime,
    courseCode: (course.code || '').trim().toLocaleUpperCase('tr'),
    courseName: (course.name || '').trim(),
    classroom: '',
    instructor: '',
    isEnrolled: true,
    ects,
    localCredit: localCredit || undefined,
    color: COURSE_COLORS[existingCourses.length % COURSE_COLORS.length],
    notes: `Bologna (${semesterTag} · ${creditParts.join(' · ')})`,
  };
}

export interface AddToScheduleResult {
  addedCount: number;
  skippedCount: number;
  targetGrade: number;
  totalEctsAdded: number;
}

export function addBolognaCoursesToSchedule(
  bolognaCourses: BolognaCourse[],
  meta: {
    departmentName?: string;
    facultyName?: string;
    degreeType?: string;
    switchActiveGrade?: boolean;
  } = {}
): AddToScheduleResult {
  if (!bolognaCourses.length) {
    return { addedCount: 0, skippedCount: 0, targetGrade: 1, totalEctsAdded: 0 };
  }

  const currentCourses = getStoredCourses();
  const workingList = [...currentCourses];
  let addedCount = 0;
  let skippedCount = 0;
  let totalEctsAdded = 0;
  const targetGrade = semesterToScheduleGrade(bolognaCourses[0].semester, meta.degreeType);

  for (let i = 0; i < bolognaCourses.length; i++) {
    const bc = bolognaCourses[i];
    if (isBolognaCourseInSchedule(bc, workingList)) {
      skippedCount++;
      continue;
    }

    const grade = semesterToScheduleGrade(bc.semester, meta.degreeType);
    const slot = findNextAvailableSlot(grade, workingList, workingList.length + i);
    const ects = getBolognaCourseCredits(bc);
    const creditParts: string[] = [`${ects} AKTS`];
    if (bc.credit && String(bc.credit).trim()) {
      creditParts.push(`Kredi: ${String(bc.credit).trim()}`);
    }
    const degreeTag =
      meta.degreeType === 'yls'
        ? 'Yüksek Lisans · '
        : meta.degreeType === 'dok'
          ? 'Doktora · '
          : '';
    const semesterTag =
      bc.semester === 0 ? 'Hazırlık Sınıfı' : `${degreeTag}${bc.semester}. Yarıyıl`;
    const noteText = `Bologna (${semesterTag} • ${creditParts.join(' • ')}) — Ders saati ve dersliği programınızdan düzenleyebilirsiniz.`;

    const newCourse: CourseItem = {
      id: `bologna-crs-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      grade,
      gradeLabel: getScheduleGradeLabel(grade),
      department: (meta.departmentName || '').trim(),
      category: (bc.type || 'Zorunlu').trim(),
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
      courseCode: (bc.code || '').trim().toLocaleUpperCase('tr'),
      courseName: (bc.name || '').trim(),
      classroom: 'Derslik Belirtin',
      instructor: 'Ders Sorumlusu',
      isEnrolled: true,
      ects,
      localCredit: bc.credit ? String(bc.credit).trim() : undefined,
      color: COURSE_COLORS[(workingList.length + i) % COURSE_COLORS.length],
      notes: noteText,
    };

    workingList.push(newCourse);
    addedCount++;
    totalEctsAdded += ects;
  }

  if (addedCount > 0) {
    saveStoredCourses(workingList);
    if (meta.switchActiveGrade !== false && isValidSelectableGrade(targetGrade)) {
      setActiveGrade(targetGrade);
    }
  }

  return {
    addedCount,
    skippedCount,
    targetGrade,
    totalEctsAdded,
  };
}

export interface AddToGpaResult {
  addedCount: number;
  skippedCount: number;
  totalCreditsAdded: number;
}

export function addBolognaCoursesToGpa(
  bolognaCourses: BolognaCourse[]
): AddToGpaResult {
  if (!bolognaCourses.length) {
    return { addedCount: 0, skippedCount: 0, totalCreditsAdded: 0 };
  }

  const currentGpaCourses = getStoredGpaCourses();
  const workingList = [...currentGpaCourses];
  let addedCount = 0;
  let skippedCount = 0;
  let totalCreditsAdded = 0;

  for (let i = 0; i < bolognaCourses.length; i++) {
    const bc = bolognaCourses[i];
    if (isBolognaCourseInGpa(bc, workingList)) {
      skippedCount++;
      continue;
    }

    const credits = getBolognaCourseCredits(bc);
    const normCode = normalizeBolognaCourseCode(bc.code);

    const newGpaItem: GpaCourseItem = {
      id: `gpa-bologna-${normCode || bc.id}-${Date.now()}-${i}`,
      courseCode: (bc.code || 'DERS').trim().toLocaleUpperCase('tr'),
      courseName: (bc.name || '').trim(),
      credits,
      vize: null,
      vizeWeight: 40,
      final: null,
      finalWeight: 60,
      isCustom: true,
    };

    workingList.push(newGpaItem);
    addedCount++;
    totalCreditsAdded += credits;
  }

  if (addedCount > 0) {
    saveStoredGpaCourses(workingList);
  }

  return {
    addedCount,
    skippedCount,
    totalCreditsAdded,
  };
}
