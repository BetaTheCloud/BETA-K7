import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import type { MenuItem } from '../../types';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Send,
  Smartphone,
  Volume2,
  X,
  AlertCircle,
  Calendar,
} from '../icons/AdaptiveIcon';
import {
  getMealNotificationConfig,
  saveMealNotificationConfig,
  sendTestMealNotification,
  getMealNotificationDiagnostics,
  openAndroidExactAlarmSettings,
  syncMealNotifications,
  MEAL_TIME_PRESETS,
  MEAL_SERVICE_HOURS_LABEL,
  type MealNotificationConfig,
  type MealNotificationDiagnostics,
} from '../../lib/mealNotificationService';
import { requestNotificationPermission } from '../../lib/scheduleNotificationService';
import { cn } from '../../lib/utils';

interface MealNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  menuItems: MenuItem[];
}

function formatTriggerDateTR(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      weekday: 'long',
    });
  } catch {
    return '';
  }
}

export default function MealNotificationModal({
  isOpen,
  onClose,
  menuItems,
}: MealNotificationModalProps) {
  const [config, setConfig] = useState<MealNotificationConfig>(() => getMealNotificationConfig());
  const [diagnostics, setDiagnostics] = useState<MealNotificationDiagnostics | null>(null);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const refreshDiagnostics = async (overrideItems?: MenuItem[]) => {
    const diag = await getMealNotificationDiagnostics(overrideItems ?? menuItems);
    setDiagnostics(diag);
  };

  useEffect(() => {
    if (!isOpen) return;
    setConfig(getMealNotificationConfig());
    refreshDiagnostics();
  }, [isOpen, menuItems]);

  const updateConfig = async (patch: Partial<MealNotificationConfig>) => {
    const next: MealNotificationConfig = { ...config, ...patch };
    setConfig(next);
    saveMealNotificationConfig(next);
    await syncMealNotifications(menuItems);
    await refreshDiagnostics();
  };

  const handleRequestPermission = async () => {
    setRequestingPerm(true);
    try {
      const granted = await requestNotificationPermission();
      if (granted) {
        if (!config.enabled) {
          const next = { ...config, enabled: true };
          setConfig(next);
          saveMealNotificationConfig(next);
        }
        const count = await syncMealNotifications(menuItems);
        toast.success(
          count > 0
            ? `Bildirim izni verildi. ${count} günlük yemek hatırlatıcısı planlandı.`
            : 'Bildirim izni verildi.'
        );
      } else {
        toast.error('Bildirim izni verilmedi. Cihaz ayarlarından bildirimlere izin verebilirsiniz.');
      }
      await refreshDiagnostics();
    } finally {
      setRequestingPerm(false);
    }
  };

  const handleOpenExactAlarmSettings = async () => {
    const status = await openAndroidExactAlarmSettings();
    if (status === 'granted') {
      toast.success('Tam zamanlı alarm izni aktif.');
    }
    await refreshDiagnostics();
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      const res = await sendTestMealNotification(menuItems);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
      await refreshDiagnostics();
    } finally {
      setSendingTest(false);
    }
  };

  const hasPermission = diagnostics?.permission === 'granted';
  const needsExactAlarm =
    diagnostics?.isNative &&
    diagnostics.exactAlarmStatus !== 'granted' &&
    diagnostics.exactAlarmStatus !== 'unknown';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="bg-white dark:bg-[#1f3a47] border border-[#e6e2d6] dark:border-white/10 rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl relative space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pr-8">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[var(--brand-primary)]/15 text-[var(--brand-primary)] dark:text-[var(--brand-accent)] flex items-center justify-center shrink-0 border border-[var(--brand-primary)]/20">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">
                    Yemek Menüsü Hatırlatıcısı
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-white/65">
                    Hafta içi öğle yemeği ({MEAL_SERVICE_HOURS_LABEL}) için günün menüsünü bildirimle al
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="absolute top-4 right-4 p-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-500 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Permission Banner if not granted */}
            {diagnostics && !hasPermission && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Bildirim izni gerekli</p>
                    <p className="text-amber-800/80 dark:text-amber-200/80 mt-0.5 leading-relaxed">
                      Günün menüsünün telefon ekranına bildirim olarak düşebilmesi için izin vermeniz gerekir.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRequestPermission}
                  disabled={requestingPerm}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {requestingPerm ? 'İsteniyor...' : 'İzin Ver'}
                </button>
              </div>
            )}

            {/* Android 12+ Exact Alarm Recommendation (only on native Android when restricted) */}
            {needsExactAlarm && (
              <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
                  <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Android Tam Zamanlı Alarm İzni</p>
                    <p className="text-blue-800/80 dark:text-blue-200/80 mt-0.5 leading-relaxed">
                      Ekran kapalıyken bildirimin tam seçtiğiniz dakikada gelmesi için tam zamanlı alarm iznini açabilirsiniz.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleOpenExactAlarmSettings}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Ayarları Aç
                </button>
              </div>
            )}

            {/* Master Enable Toggle */}
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {config.enabled ? (
                  <Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <BellOff className="w-5 h-5 text-stone-400 shrink-0" />
                )}
                <div>
                  <div className="text-sm font-bold text-stone-900 dark:text-white">
                    Günlük Yemek Menüsü Bildirimi
                  </div>
                  <div className="text-xs text-stone-500 dark:text-white/60">
                    Hafta içi her gün seçtiğiniz saatte günün yemeklerini gönderir
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.enabled}
                onClick={async () => {
                  const target = !config.enabled;
                  if (target && !hasPermission) {
                    const granted = await requestNotificationPermission();
                    if (!granted) {
                      toast.error('Bildirim izni verilmediği için hatırlatıcı açılamadı.');
                      await refreshDiagnostics();
                      return;
                    }
                  }
                  await updateConfig({ enabled: target });
                  toast.success(
                    target ? 'Yemek menüsü hatırlatıcısı açıldı.' : 'Yemek menüsü hatırlatıcısı kapatıldı.'
                  );
                }}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                  config.enabled ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-white/20'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform',
                    config.enabled ? 'translate-x-5.5' : 'translate-x-1'
                  )}
                />
              </button>
            </div>

            {/* Time Settings */}
            <div className={cn('space-y-4 transition-opacity', !config.enabled && 'opacity-50 pointer-events-none')}>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-700 dark:text-white/85 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--brand-primary)] dark:text-[var(--brand-accent)]" />
                    <span>Bildirim Saati</span>
                  </label>
                  <span className="text-[11px] font-medium text-stone-500 dark:text-white/55">
                    Servis: {MEAL_SERVICE_HOURS_LABEL}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MEAL_TIME_PRESETS.map((preset) => {
                    const active = config.primaryTime === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => updateConfig({ primaryTime: preset.value })}
                        className={cn(
                          'px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer',
                          active
                            ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-sm'
                            : 'bg-stone-50 dark:bg-white/5 text-stone-800 dark:text-white border-stone-200 dark:border-white/10 hover:border-[var(--brand-primary)]/40'
                        )}
                      >
                        <div className="text-sm font-bold tabular-nums">{preset.label}</div>
                        <div
                          className={cn(
                            'text-[10px] truncate mt-0.5',
                            active ? 'text-white/85' : 'text-stone-500 dark:text-white/55'
                          )}
                        >
                          {preset.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Time Picker */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-stone-600 dark:text-white/70">Özel saat seç:</span>
                  <input
                    type="time"
                    value={config.primaryTime}
                    onChange={(e) => {
                      if (e.target.value) updateConfig({ primaryTime: e.target.value });
                    }}
                    className="px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#152832] text-stone-900 dark:text-white text-xs font-bold tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              {/* Optional Second Reminder */}
              <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-stone-800 dark:text-white">
                      İkinci Hatırlatma (Servis Bitmeden)
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-white/60">
                      İlk bildirimi kaçırırsanız servis bitmeden tekrar hatırlatır
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.secondReminderEnabled}
                    onChange={(e) => updateConfig({ secondReminderEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                  />
                </div>
                {config.secondReminderEnabled && (
                  <div className="flex items-center justify-between gap-3 pt-1 border-t border-stone-200/60 dark:border-white/10">
                    <span className="text-xs text-stone-600 dark:text-white/70">İkinci bildirim saati:</span>
                    <input
                      type="time"
                      value={config.secondTime}
                      onChange={(e) => {
                        if (e.target.value) updateConfig({ secondTime: e.target.value });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#152832] text-stone-900 dark:text-white text-xs font-bold tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
                    />
                  </div>
                )}
              </div>

              {/* Sound / Vibrate / Skip Holidays */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/10 text-xs font-semibold text-stone-700 dark:text-white/85 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-stone-500 dark:text-white/60" />
                    Ses
                  </span>
                  <input
                    type="checkbox"
                    checked={config.sound}
                    onChange={(e) => updateConfig({ sound: e.target.checked })}
                    className="w-4 h-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/10 text-xs font-semibold text-stone-700 dark:text-white/85 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-stone-500 dark:text-white/60" />
                    Titreşim
                  </span>
                  <input
                    type="checkbox"
                    checked={config.vibrate}
                    onChange={(e) => updateConfig({ vibrate: e.target.checked })}
                    className="w-4 h-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/10 text-xs font-semibold text-stone-700 dark:text-white/85 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-stone-500 dark:text-white/60" />
                    Tatilde sus
                  </span>
                  <input
                    type="checkbox"
                    checked={config.skipHolidays}
                    onChange={(e) => updateConfig({ skipHolidays: e.target.checked })}
                    className="w-4 h-4 accent-[var(--brand-primary)] rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Next Scheduled Notification Preview */}
            {config.enabled && diagnostics?.nextTrigger && (
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-500/30 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Sıradaki Planlı Bildirim</span>
                  </span>
                  <span className="tabular-nums text-[11px] font-semibold">
                    {diagnostics.nextTrigger.timeLabel}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200/85">
                  {formatTriggerDateTR(diagnostics.nextTrigger.triggerTime)}
                </p>
                <p className="text-xs text-stone-700 dark:text-white/80 leading-relaxed">
                  {diagnostics.nextTrigger.body}
                </p>
                {diagnostics.scheduledCount > 1 && (
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/75 tabular-nums pt-0.5">
                    Önümüzdeki {diagnostics.scheduledCount} yemek servisi için hatırlatma cihaza planlandı (hafta sonları otomatik atlanır).
                  </p>
                )}
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-2.5 pt-1 border-t border-stone-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={handleSendTest}
                disabled={sendingTest}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-primary)] hover:opacity-90 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingTest ? 'Gönderiliyor...' : 'Test Bildirimi Gönder'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer"
              >
                Tamam
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
