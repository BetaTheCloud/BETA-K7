/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  Clock,
  Send,
  Smartphone,
  Utensils,
  Volume2,
} from '../icons/AdaptiveIcon';
import {
  MEAL_SERVICE_HOURS_LABEL,
  MEAL_TIME_PRESETS,
  MealNotificationConfig,
  MealNotificationDiagnostics,
  getMealNotificationConfig,
  getMealNotificationDiagnostics,
  openAndroidExactAlarmSettings,
  saveMealNotificationConfig,
  sendTestMealNotification,
  syncMealNotifications,
} from '../../lib/mealNotificationService';
import {
  ScheduleNotificationConfig,
  getNotificationConfig,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  saveNotificationConfig,
  sendTestNotification,
} from '../../lib/scheduleNotificationService';
import { SettingsRow, SettingsSection, SettingsToggle } from './SettingsPrimitives';
import { cn } from '../../lib/utils';

interface NotificationsViewProps {
  onConfigChange?: () => void;
}

export default function NotificationsView({ onConfigChange }: NotificationsViewProps) {
  const [mealConfig, setMealConfig] = useState<MealNotificationConfig>(() =>
    getMealNotificationConfig()
  );
  const [scheduleConfig, setScheduleConfig] = useState<ScheduleNotificationConfig>(() =>
    getNotificationConfig()
  );
  const [permission, setPermission] = useState<NotificationPermission | 'prompt'>('default');
  const [mealDiag, setMealDiag] = useState<MealNotificationDiagnostics | null>(null);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const [sendingMealTest, setSendingMealTest] = useState(false);
  const [sendingScheduleTest, setSendingScheduleTest] = useState(false);

  const refreshStatus = async () => {
    const [perm, diag] = await Promise.all([
      getNotificationPermissionStatus(),
      getMealNotificationDiagnostics(),
    ]);
    setPermission(perm);
    setMealDiag(diag);
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const updateMeal = async (patch: Partial<MealNotificationConfig>) => {
    const next = { ...mealConfig, ...patch };
    setMealConfig(next);
    saveMealNotificationConfig(next);
    await syncMealNotifications();
    await refreshStatus();
    onConfigChange?.();
  };

  const updateSchedule = (patch: Partial<ScheduleNotificationConfig>) => {
    const next = { ...scheduleConfig, ...patch };
    setScheduleConfig(next);
    saveNotificationConfig(next);
    onConfigChange?.();
  };

  const handleRequestPermission = async () => {
    setRequestingPerm(true);
    try {
      const granted = await requestNotificationPermission();
      if (granted) {
        await syncMealNotifications();
        toast.success('Bildirim izni etkinleştirildi.');
      } else {
        toast.error('Bildirim izni verilmedi. Cihaz ayarlarından izin verebilirsiniz.');
      }
      await refreshStatus();
    } finally {
      setRequestingPerm(false);
    }
  };

  const handleExactAlarm = async () => {
    const status = await openAndroidExactAlarmSettings();
    if (status === 'granted') {
      toast.success('Tam zamanlı alarm izni aktif.');
    }
    await refreshStatus();
  };

  const handleTestMeal = async () => {
    setSendingMealTest(true);
    try {
      const res = await sendTestMealNotification();
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setSendingMealTest(false);
    }
  };

  const handleTestSchedule = async () => {
    setSendingScheduleTest(true);
    try {
      const res = await sendTestNotification();
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setSendingScheduleTest(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Permission Banner (only when needed) */}
      {permission !== 'granted' && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-stone-900 dark:text-white">
                Bildirim İzni Gerekli
              </div>
              <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 leading-relaxed">
                Yemek menüsü ve ders hatırlatıcılarının zamanında ekrana düşmesi için bildirim izni verin.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={requestingPerm}
            onClick={handleRequestPermission}
            className="w-full min-h-[44px] rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
          >
            {requestingPerm ? 'İzin İsteniyor...' : 'Bildirimlere İzin Ver'}
          </button>
        </div>
      )}

      {/* Android Exact Alarm Helper (Native only when not granted) */}
      {mealDiag?.isNative && mealDiag.exactAlarmStatus !== 'granted' && (
        <div className="rounded-2xl bg-white dark:bg-[#161f33] border border-stone-200/80 dark:border-white/[0.08] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-stone-900 dark:text-white">
              Tam Zamanlı Alarm İzni
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Android uyku modundayken bildirimlerin gecikmemesi için önerilir.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExactAlarm}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 text-xs font-semibold text-stone-800 dark:text-white hover:bg-stone-200 dark:hover:bg-white/15 shrink-0 cursor-pointer whitespace-nowrap"
          >
            Ayarları Aç
          </button>
        </div>
      )}

      {/* 1. Daily Meal Menu Reminders */}
      <SettingsSection
        title="Günlük Yemek Menüsü"
        footer={`Yemekhane servis saatleri: ${MEAL_SERVICE_HOURS_LABEL}. Hafta sonları bildirim gönderilmez.`}
      >
        <SettingsRow
          icon={<Utensils className="w-4.5 h-4.5" />}
          title="Yemek Menüsü Hatırlatıcısı"
          subtitle={
            mealConfig.enabled
              ? `Hafta içi her gün ${mealConfig.primaryTime}${mealConfig.secondReminderEnabled ? ` · ${mealConfig.secondTime}` : ''}`
              : 'Kapalı'
          }
          trailing={
            <SettingsToggle
              checked={mealConfig.enabled}
              onChange={() => updateMeal({ enabled: !mealConfig.enabled })}
              ariaLabel="Yemek menüsü hatırlatıcısını aç veya kapat"
            />
          }
        />

        {mealConfig.enabled && (
          <>
            {/* Primary Time Presets & Custom Input */}
            <div className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-stone-400" />
                  Hatırlatma Saati
                </span>
                <input
                  type="time"
                  value={mealConfig.primaryTime}
                  onChange={(e) => updateMeal({ primaryTime: e.target.value })}
                  className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-white/10 text-xs font-semibold tabular-nums text-stone-900 dark:text-white border border-stone-200/80 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--brand-fg)]"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {MEAL_TIME_PRESETS.map((preset) => {
                  const active = mealConfig.primaryTime === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => updateMeal({ primaryTime: preset.value })}
                      className={cn(
                        'min-h-[38px] rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                        active
                          ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)]'
                          : 'bg-stone-100 dark:bg-white/[0.06] text-stone-700 dark:text-stone-300 hover:bg-stone-200/80 dark:hover:bg-white/10'
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional 2nd Reminder */}
            <SettingsRow
              title="İkinci Hatırlatma"
              subtitle={
                mealConfig.secondReminderEnabled
                  ? `Saat ${mealConfig.secondTime} için aktif`
                  : 'Servis bitmeden tekrar uyar'
              }
              trailing={
                <div className="flex items-center gap-2">
                  {mealConfig.secondReminderEnabled && (
                    <input
                      type="time"
                      value={mealConfig.secondTime}
                      onChange={(e) => updateMeal({ secondTime: e.target.value })}
                      className="px-2 py-1 rounded-lg bg-stone-100 dark:bg-white/10 text-xs font-semibold tabular-nums text-stone-900 dark:text-white border border-stone-200/80 dark:border-white/10"
                    />
                  )}
                  <SettingsToggle
                    checked={mealConfig.secondReminderEnabled}
                    onChange={() =>
                      updateMeal({
                        secondReminderEnabled: !mealConfig.secondReminderEnabled,
                      })
                    }
                    ariaLabel="İkinci yemek hatırlatıcısını aç veya kapat"
                  />
                </div>
              }
            />

            <SettingsRow
              title="Resmi Tatilleri Atla"
              subtitle="Akademik takvimdeki tatil günlerinde sessiz kal"
              trailing={
                <SettingsToggle
                  checked={mealConfig.skipHolidays}
                  onChange={() => updateMeal({ skipHolidays: !mealConfig.skipHolidays })}
                  ariaLabel="Resmi tatilleri atla"
                />
              }
            />

            <SettingsRow
              title="Ses ve Titreşim"
              subtitle={`${mealConfig.sound ? 'Ses açık' : 'Sessiz'} · ${mealConfig.vibrate ? 'Titreşim açık' : 'Titreşim kapalı'}`}
              trailing={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateMeal({ sound: !mealConfig.sound })}
                    aria-label="Yemek bildirimi sesi"
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                      mealConfig.sound
                        ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)]'
                        : 'bg-stone-100 dark:bg-white/[0.06] text-stone-400'
                    )}
                    title={mealConfig.sound ? 'Ses açık' : 'Ses kapalı'}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateMeal({ vibrate: !mealConfig.vibrate })}
                    aria-label="Yemek bildirimi titreşimi"
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                      mealConfig.vibrate
                        ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)]'
                        : 'bg-stone-100 dark:bg-white/[0.06] text-stone-400'
                    )}
                    title={mealConfig.vibrate ? 'Titreşim açık' : 'Titreşim kapalı'}
                  >
                    <Smartphone className="w-4 h-4" />
                  </button>
                </div>
              }
            />

            <button
              type="button"
              disabled={sendingMealTest}
              onClick={handleTestMeal}
              className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--brand-fg)] hover:bg-stone-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sendingMealTest ? 'Gönderiliyor...' : 'Yemek Bildirimi Test Et'}</span>
            </button>
          </>
        )}
      </SettingsSection>

      {/* 2. Course, Exam & Assignment Reminders */}
      <SettingsSection
        title="Ders, Sınav ve Ödevler"
        footer="Kayıtlı dersleriniz, yaklaşan sınavlarınız ve teslim tarihleriniz için otomatik hatırlatma."
      >
        <SettingsRow
          icon={<CalendarClock className="w-4.5 h-4.5" />}
          title="Akademik Hatırlatıcılar"
          subtitle={
            scheduleConfig.enabled
              ? [
                  scheduleConfig.notifyAt10Min ? '10 dk önce' : null,
                  scheduleConfig.notifyAt5Min ? '5 dk önce' : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Zamanlama seçilmedi'
              : 'Kapalı'
          }
          trailing={
            <SettingsToggle
              checked={scheduleConfig.enabled}
              onChange={() => updateSchedule({ enabled: !scheduleConfig.enabled })}
              ariaLabel="Ders ve sınav bildirimlerini aç veya kapat"
            />
          }
        />

        {scheduleConfig.enabled && (
          <>
            <SettingsRow
              icon={<Bell className="w-4 h-4" />}
              title="10 Dakika Önce Hatırlat"
              subtitle="Ders veya sınav başlamadan 10 dakika önce"
              trailing={
                <SettingsToggle
                  checked={scheduleConfig.notifyAt10Min}
                  onChange={() =>
                    updateSchedule({ notifyAt10Min: !scheduleConfig.notifyAt10Min })
                  }
                  ariaLabel="10 dakika önce hatırlat"
                />
              }
            />

            <SettingsRow
              icon={<Bell className="w-4 h-4" />}
              title="5 Dakika Önce Hatırlat"
              subtitle="Son hazırlık uyarısı"
              trailing={
                <SettingsToggle
                  checked={scheduleConfig.notifyAt5Min}
                  onChange={() =>
                    updateSchedule({ notifyAt5Min: !scheduleConfig.notifyAt5Min })
                  }
                  ariaLabel="5 dakika önce hatırlat"
                />
              }
            />

            <SettingsRow
              title="Ses ve Titreşim"
              subtitle={`${scheduleConfig.sound ? 'Ses açık' : 'Sessiz'} · ${scheduleConfig.vibrate ? 'Titreşim açık' : 'Titreşim kapalı'}`}
              trailing={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateSchedule({ sound: !scheduleConfig.sound })}
                    aria-label="Ders bildirimi sesi"
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                      scheduleConfig.sound
                        ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)]'
                        : 'bg-stone-100 dark:bg-white/[0.06] text-stone-400'
                    )}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSchedule({ vibrate: !scheduleConfig.vibrate })}
                    aria-label="Ders bildirimi titreşimi"
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                      scheduleConfig.vibrate
                        ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)]'
                        : 'bg-stone-100 dark:bg-white/[0.06] text-stone-400'
                    )}
                  >
                    <Smartphone className="w-4 h-4" />
                  </button>
                </div>
              }
            />

            <button
              type="button"
              disabled={sendingScheduleTest}
              onClick={handleTestSchedule}
              className="w-full min-h-[48px] px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--brand-fg)] hover:bg-stone-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sendingScheduleTest ? 'Gönderiliyor...' : 'Ders Bildirimi Test Et'}</span>
            </button>
          </>
        )}
      </SettingsSection>
    </div>
  );
}
