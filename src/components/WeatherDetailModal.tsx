import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useModalScrollLock } from '../lib/scrollLock';
import WeatherDetailView, { getWeatherConditionInfo } from './weather/WeatherDetailView';
import type { DetailedWeatherInfo, HourlyForecastItem, WeatherProvider } from '../lib/weatherClient';

export { getWeatherConditionInfo };
export type { DetailedWeatherInfo, HourlyForecastItem };

interface WeatherDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  weather: DetailedWeatherInfo | null;
  onRefresh?: () => Promise<void> | void;
  isRefreshing?: boolean;
  provider?: WeatherProvider;
  onProviderChange?: (newProvider: WeatherProvider) => void;
  isProviderSwitching?: boolean;
}

export default function WeatherDetailModal({
  isOpen,
  onClose,
  weather,
  onRefresh,
  isRefreshing = false,
  provider,
  onProviderChange,
  isProviderSwitching = false,
}: WeatherDetailModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useModalScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    const handleHeaderBack = (e: Event) => {
      e.preventDefault();
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('k7_header_back', handleHeaderBack);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('k7_header_back', handleHeaderBack);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !weather || !mounted || typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && weather && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="weather-modal-title"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div className="fixed inset-0 bg-transparent" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[94dvh] sm:max-h-[92vh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] modal-gpu-layer"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <WeatherDetailView
              mode="modal"
              weather={weather}
              onRefresh={onRefresh}
              isRefreshing={isRefreshing}
              provider={provider}
              onProviderChange={onProviderChange}
              isProviderSwitching={isProviderSwitching}
              onClose={onClose}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
