import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, ZoomIn, ZoomOut, X, ExternalLink, Check } from '../icons/AdaptiveIcon';
import { SportsSchedulePreview } from './types';

interface SportsScheduleModalProps {
  schedule: SportsSchedulePreview | null;
  onClose: () => void;
}

export default function SportsScheduleModal({ schedule, onClose }: SportsScheduleModalProps) {
  const [sportsZoomLevel, setSportsZoomLevel] = useState<number>(1);

  useEffect(() => {
    if (!schedule) return;

    setSportsZoomLevel(1);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [schedule, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {schedule && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sports-modal-title"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div
            className="fixed inset-0 transition-opacity bg-transparent"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="bg-[#182730] text-white border border-white/20 rounded-3xl w-full max-w-4xl max-h-[92vh] my-auto flex flex-col shadow-2xl relative z-10 overflow-hidden"
            style={{ contain: 'layout' }}
          >
            <div className="sticky top-0 z-30 px-4 py-3 bg-gradient-to-r from-[#264653] to-[#1a343f] border-b border-white/10 shrink-0 flex items-center justify-between gap-3 shadow-md">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold tracking-wide">
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                  <span>{schedule.facilityName}</span>
                </div>
                <h3 id="sports-modal-title" className="font-display font-bold text-sm sm:text-base text-white truncate">
                  {schedule.title}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSportsZoomLevel((prev) => Math.max(1, Number((prev - 0.25).toFixed(2))))}
                  disabled={sportsZoomLevel <= 1}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white transition-all cursor-pointer border border-white/10"
                  title="Küçült"
                  aria-label="Küçült"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSportsZoomLevel((prev) => (prev > 1.2 ? 1 : 1.6))}
                  className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-all cursor-pointer border border-white/10 min-w-[46px] text-center"
                  title="Yakınlaştır / Sıfırla"
                >
                  {Math.round(sportsZoomLevel * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setSportsZoomLevel((prev) => Math.min(2.5, Number((prev + 0.25).toFixed(2))))}
                  disabled={sportsZoomLevel >= 2.5}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white transition-all cursor-pointer border border-white/10"
                  title="Büyüt"
                  aria-label="Büyüt"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all cursor-pointer border border-white/10 shrink-0 ml-1"
                  aria-label="Kapat"
                  title="Kapat (ESC)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-3 sm:p-5 overflow-auto overscroll-contain flex-1 flex items-center justify-center bg-black/50 min-h-[320px]">
              <div className="overflow-auto max-w-full max-h-[72vh] flex items-center justify-center p-2">
                <img
                  src={schedule.imageUrl}
                  alt={schedule.title}
                  style={{
                    transform: `scale(${sportsZoomLevel})`,
                    transformOrigin: 'center center',
                    transition: 'transform 0.2s ease-out'
                  }}
                  className="max-w-full max-h-[70vh] w-auto h-auto object-contain rounded-2xl shadow-2xl border border-white/10 cursor-zoom-in"
                  onClick={() => setSportsZoomLevel((prev) => (prev > 1.2 ? 1 : 1.6))}
                  loading="eager"
                />
              </div>
            </div>

            <div className="sticky bottom-0 z-30 px-4 py-3 bg-[#132028] border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-stone-400">
                Kilis 7 Aralık Üniversitesi Sağlık Kültür ve Spor Daire Başkanlığı
              </span>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <a
                  href={schedule.imageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold text-xs rounded-xl transition-all border border-white/10 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Tam Boyutta Aç</span>
                </a>

                <button
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--brand-active-bg)] hover:opacity-90 active:scale-95 text-[var(--brand-active-text)] font-bold text-xs rounded-xl transition-all shadow-md cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Tamam</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
