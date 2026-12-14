/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { X, Check, Calendar } from '../icons/AdaptiveIcon';
import { ExamItem, ExamType } from '../../types/schedule';
import { upsertExam } from '../../lib/scheduleStorage';
import { generateUniqueId } from '../../lib/scheduleParser';
import { useModalScrollLock } from '../../lib/scrollLock';
import {
  SCHEDULE_FORM_GRADE_OPTIONS,
  getScheduleGradeLabel,
} from '../../lib/scheduleGrades';
import toast from 'react-hot-toast';

interface ExamFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialExam?: ExamItem | null;
  onSaved: (exam?: ExamItem) => void;
  defaultGrade?: number;
}

export default function ExamFormModal({
  isOpen,
  onClose,
  initialExam,
  onSaved,
  defaultGrade = 1,
}: ExamFormModalProps) {
  const [grade, setGrade] = useState<number>(initialExam?.grade ?? defaultGrade ?? 1);
  const [department, setDepartment] = useState<string>(initialExam?.department ?? '');
  const [examType, setExamType] = useState<ExamType>(initialExam?.examType ?? 'vize');
  const [date, setDate] = useState<string>(initialExam?.date ?? new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState<string>(initialExam?.startTime ?? '10:00');
  const [endTime, setEndTime] = useState<string>(initialExam?.endTime ?? '11:30');
  const [courseCode, setCourseCode] = useState<string>(initialExam?.courseCode ?? '');
  const [courseName, setCourseName] = useState<string>(initialExam?.courseName ?? '');
  const [classroom, setClassroom] = useState<string>(initialExam?.classroom ?? '');
  const [instructor, setInstructor] = useState<string>(initialExam?.instructor ?? '');
  const [supervisor, setSupervisor] = useState<string>(initialExam?.supervisor ?? '');
  const [notes, setNotes] = useState<string>(initialExam?.notes ?? '');
  const [mounted, setMounted] = useState(false);

  useModalScrollLock(isOpen);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (initialExam) {
      setGrade(initialExam.grade ?? defaultGrade ?? 1);
      setDepartment(initialExam.department ?? '');
      setExamType(initialExam.examType ?? 'vize');
      setDate(initialExam.date ?? new Date().toISOString().split('T')[0]);
      setStartTime(initialExam.startTime ?? initialExam.time ?? '10:00');
      setEndTime(initialExam.endTime ?? '11:30');
      setCourseCode(initialExam.courseCode ?? '');
      setCourseName(initialExam.courseName ?? '');
      setClassroom(initialExam.classroom ?? '');
      setInstructor(initialExam.instructor ?? '');
      setSupervisor(initialExam.supervisor ?? '');
      setNotes(initialExam.notes ?? '');
    } else {
      setGrade(defaultGrade ?? 1);
      setDepartment('');
      setExamType('vize');
      setDate(new Date().toISOString().split('T')[0]);
      setStartTime('10:00');
      setEndTime('11:30');
      setCourseCode('');
      setCourseName('');
      setClassroom('');
      setInstructor('');
      setSupervisor('');
      setNotes('');
    }
  }, [initialExam, isOpen, defaultGrade]);

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) {
      toast.error('Lütfen ders adını girin.');
      return;
    }

    const exam: ExamItem = {
      id: initialExam?.id || generateUniqueId('exam'),
      grade,
      gradeLabel: getScheduleGradeLabel(grade),
      department: department.trim(),
      examType,
      date,
      startTime,
      endTime,
      courseCode: courseCode.trim().toUpperCase(),
      courseName: courseName.trim(),
      classroom: classroom.trim() || 'Sınav Salonu',
      instructor: instructor.trim() || 'Ders Sorumlusu',
      supervisor: supervisor.trim(),
      notes: notes.trim(),
      isEnrolled: initialExam ? initialExam.isEnrolled : true,
    };

    upsertExam(exam);
    toast.success(initialExam ? 'Sınav güncellendi' : 'Yeni sınav eklendi');
    onSaved(exam);
    onClose();
  };

  const inputClass =
    'w-full p-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[var(--app-card)] text-stone-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500/40 [color-scheme:light] dark:[color-scheme:dark]';

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/80 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="modal-gpu-layer w-full max-w-md max-h-[90vh] flex flex-col bg-[#fcfbf9] dark:bg-[#264653] rounded-2xl shadow-2xl border border-stone-200 dark:border-white/12 overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-stone-200 dark:border-white/12 flex items-center justify-between bg-stone-50/80 dark:bg-white/[0.03] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-semibold text-stone-900 dark:text-white">
              {initialExam ? 'Sınavı Düzenle' : 'Yeni Sınav Ekle'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Sınıf</label>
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
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Sınav Türü</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className={`${inputClass} uppercase font-semibold`}
              >
                <option value="vize">Vize (Ara Sınav)</option>
                <option value="final">Final (Yarıyıl Sonu)</option>
                <option value="butunleme">Bütünleme</option>
                <option value="mazeret">Mazeret Sınavı</option>
                <option value="diger">Diğer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Tarih</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Saat</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Bitiş</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Ders Kodu</label>
              <input
                type="text"
                placeholder="BLG201"
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value)}
                className={`${inputClass} uppercase font-mono`}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Ders Adı *</label>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Sınav Salonu / Derslik</label>
              <input
                type="text"
                placeholder="D-203, Amfi 1"
                value={classroom}
                onChange={(e) => setClassroom(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Gözetmen / Hoca</label>
              <input
                type="text"
                placeholder="Arş. Gör. Esra Aydın"
                value={supervisor}
                onChange={(e) => setSupervisor(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Bölüm / Program</label>
            <input
              type="text"
              placeholder="Örn: Bilgisayar Müh."
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-stone-600 dark:text-stone-300 font-medium mb-1">Ek Notlar / Kurallar</label>
            <input
              type="text"
              placeholder="Hesap makinesi serbesttir, formül kağıdı verilecek"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white font-medium cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Kaydet
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
