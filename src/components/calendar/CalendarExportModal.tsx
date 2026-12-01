/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Akademik Takvim Dışa Aktarım Modalı (PDF, Sade PNG & .ics)
 */

import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  FileText,
  ImageDown,
  Calendar,
  Download,
  Share2,
  Smartphone,
  Monitor,
  Check,
  Loader2,
  Layers
} from '../icons/AdaptiveIcon';
import { CalendarEvent } from '../../types';
import { generateAcademicCalendarPdf } from '../../lib/calendarPdfExport';
import {
  CalendarImageFormat,
  downloadCalendarImage,
  shareCalendarImage
} from '../../lib/calendarImageExport';
import { downloadAllCalendarIcs } from '../../utils/calendarHelpers';
import { useModalScrollLock } from '../../lib/scrollLock';
import toast from 'react-hot-toast';

interface CalendarExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  allEvents: CalendarEvent[];
  filteredEvents: CalendarEvent[];
  hasActiveFilters: boolean;
  terms: string[];
  academicYearLabel: string;
  activeSourceUrl?: string;
}

export default function CalendarExportModal({
  isOpen,
  onClose,
  allEvents,
  filteredEvents,
  hasActiveFilters,
  terms,
  academicYearLabel,
  activeSourceUrl
}: CalendarExportModalProps) {
  const [scope, setScope] = useState<string>(hasActiveFilters ? 'filtered' : 'all');
  const [imageFormat, setImageFormat] = useState<CalendarImageFormat>('story');
  const [busyAction, setBusyAction] = useState<'pdf' | 'png-download' | 'png-share' | null>(null);

  useEffect(() => {
    if (isOpen) {
      setScope(hasActiveFilters && filteredEvents.length !== allEvents.length ? 'filtered' : 'all');
    }
  }, [isOpen, hasActiveFilters, filteredEvents.length, allEvents.length]);

  useModalScrollLock(isOpen);

  const { scopedEvents, scopeLabel } = useMemo(() => {
    if (scope === 'filtered') {
      return {
        scopedEvents: filteredEvents,
        scopeLabel: 'Filtrelenmiş Görünüm'
      };
    }
    if (scope === 'all') {
      return {
        scopedEvents: allEvents,
        scopeLabel: 'Tüm Akademik Takvim'
      };
    }
    const termFiltered = allEvents.filter((ev) => (ev.term || 'Diğer') === scope);
    return {
      scopedEvents: termFiltered,
      scopeLabel: scope
    };
  }, [scope, allEvents, filteredEvents]);

  if (typeof document === 'undefined') return null;

  const handleExportPdf = async () => {
    if (scopedEvents.length === 0) return;
    setBusyAction('pdf');
    try {
      const result = await generateAcademicCalendarPdf(scopedEvents, {
        scopeLabel,
        academicYearLabel,
        sourceUrl: activeSourceUrl
      });
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error('PDF oluşturulurken bir hata oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPng = async () => {
    if (scopedEvents.length === 0) return;
    setBusyAction('png-download');
    try {
      const res = await downloadCalendarImage(scopedEvents, {
        format: imageFormat,
        scopeLabel,
        academicYearLabel
      });
      if (!res.success) {
        toast.error(res.error || 'Görsel kaydedilirken bir hata oluştu.');
        return;
      }
      if (res.method !== 'cancelled') {
        toast.success(res.message || 'Akademik takvim görseli (PNG) kaydedildi.');
      }
    } catch {
      toast.error('Görsel oluşturulurken bir hata oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSharePng = async () => {
    if (scopedEvents.length === 0) return;
    setBusyAction('png-share');
    try {
      const ok = await shareCalendarImage(scopedEvents, {
        format: imageFormat,
        scopeLabel,
        academicYearLabel
      });
      if (ok) {
        toast.success('Akademik takvim görseli paylaşıma hazır.');
      }
    } catch {
      toast.error('Görsel paylaşılırken bir hata oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportIcs = () => {
    if (scopedEvents.length === 0) return;
    downloadAllCalendarIcs(scopedEvents);
    toast.success(`${scopedEvents.length} etkinlik .ics takvim dosyası olarak indirildi.`);
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#fcfbf9] dark:bg-[#1f3741] border border-[#e6e2d6] dark:border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#e6e2d6] dark:border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
                    Akademik Takvimi Dışa Aktar
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-white/60">
                    Detaylı PDF belgesi, sade PNG görsel veya takvim (.ics) dosyası olarak kaydedin.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scope Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Dışa Aktarılacak Kapsam
                </span>
                <span className="font-semibold text-stone-500 dark:text-white/60">
                  {scopedEvents.length} etkinlik seçili
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hasActiveFilters && filteredEvents.length !== allEvents.length && (
                  <button
                    type="button"
                    onClick={() => setScope('filtered')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                      scope === 'filtered'
                        ? 'bg-amber-500 text-stone-950 border-amber-500 shadow-xs'
                        : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 border-stone-200 dark:border-white/10 hover:bg-stone-200 dark:hover:bg-white/10'
                    }`}
                  >
                    Mevcut Filtre ({filteredEvents.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    scope === 'all'
                      ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 border-stone-900 dark:border-white shadow-xs'
                      : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 border-stone-200 dark:border-white/10 hover:bg-stone-200 dark:hover:bg-white/10'
                  }`}
                >
                  Tüm Takvim ({allEvents.length})
                </button>
                {terms.map((term) => {
                  const count = allEvents.filter((e) => (e.term || 'Diğer') === term).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setScope(term)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        scope === term
                          ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 border-stone-900 dark:border-white shadow-xs'
                          : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 border-stone-200 dark:border-white/10 hover:bg-stone-200 dark:hover:bg-white/10'
                      }`}
                    >
                      {term} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Option 1: Detailed A4 PDF */}
            <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-stone-900 dark:text-white">
                      Detaylı PDF Belgesi (A4)
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
                      Dönemlere göre gruplanmış, süre bilgisi ve kategori etiketli çok sayfalı resmî A4 belge.
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={busyAction !== null || scopedEvents.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                {busyAction === 'pdf' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>PDF Hazırlanıyor...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>PDF İndir / Paylaş</span>
                  </>
                )}
              </button>
            </div>

            {/* Option 2: Minimal Visual PNG */}
            <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/25 shrink-0">
                  <ImageDown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-stone-900 dark:text-white">
                    Sade Görsel Kart (PNG)
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
                    Ek açıklamalar olmadan yalnızca tarih ve başlık içeren, paylaşım için ideal sade liste görseli.
                  </p>
                </div>
              </div>

              {/* Format Switcher */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImageFormat('story')}
                  className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    imageFormat === 'story'
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-900 dark:text-amber-200'
                      : 'bg-stone-100/70 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-600 dark:text-white/70 hover:bg-stone-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Dikey (Mobil)</span>
                  {imageFormat === 'story' && <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => setImageFormat('landscape')}
                  className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    imageFormat === 'landscape'
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-900 dark:text-amber-200'
                      : 'bg-stone-100/70 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-600 dark:text-white/70 hover:bg-stone-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  <Monitor className="w-4 h-4 shrink-0" />
                  <span>Yatay (2 Sütun)</span>
                  {imageFormat === 'landscape' && <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={busyAction !== null || scopedEvents.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 text-xs font-bold shadow-xs transition-all cursor-pointer"
                >
                  {busyAction === 'png-download' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>PNG İndir</span>
                </button>
                <button
                  type="button"
                  onClick={handleSharePng}
                  disabled={busyAction !== null || scopedEvents.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-stone-200/80 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 disabled:opacity-50 text-stone-800 dark:text-white text-xs font-bold transition-all cursor-pointer"
                >
                  {busyAction === 'png-share' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  <span>Görseli Paylaş</span>
                </button>
              </div>
            </div>

            {/* Option 3: .ics Calendar File */}
            <div className="p-3.5 rounded-2xl bg-stone-100/80 dark:bg-white/[0.03] border border-stone-200 dark:border-white/10 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-stone-800 dark:text-white block">
                    Telefon / Outlook Takvimine Ekle (.ics)
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-white/55">
                    Seçili tarihleri cihaz takvim uygulamanıza aktarır.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportIcs}
                disabled={scopedEvents.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 border border-stone-200 dark:border-white/10 text-xs font-bold text-stone-800 dark:text-white cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.ics İndir</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
