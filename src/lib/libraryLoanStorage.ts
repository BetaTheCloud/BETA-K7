/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Kütüphane Kitap Ödünç Takibi ve İade Hatırlatıcı Servisi
 *
 * K7AÜ Merkez Kütüphanesi resmi ödünç-iade kurallarına uygun olarak kitap iade tarihlerini,
 * en fazla 2 kez süre uzatma hakkını, günlük 1 TL gecikme hesabını ve
 * cihaz içi (Capacitor Android AlarmManager + Web/PWA) bildirimlerini yönetir.
 */

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  getNotificationPermissionStatus,
  playNotificationSound,
  requestNotificationPermission,
} from './scheduleNotificationService';

export type LibraryMemberGroup =
  | 'lisans'
  | 'lisansustu'
  | 'akademik'
  | 'idari';

export interface LibraryMemberPreset {
  id: LibraryMemberGroup;
  label: string;
  shortLabel: string;
  loanDays: number;
  maxBooks: number;
  maxRenewals: number;
}

export const LIBRARY_MEMBER_PRESETS: LibraryMemberPreset[] = [
  {
    id: 'lisans',
    label: 'Önlisans / Lisans Öğrencisi',
    shortLabel: 'Lisans (15 gün)',
    loanDays: 15,
    maxBooks: 5,
    maxRenewals: 2,
  },
  {
    id: 'lisansustu',
    label: 'Yüksek Lisans / Doktora',
    shortLabel: 'Lisansüstü (30 gün)',
    loanDays: 30,
    maxBooks: 7,
    maxRenewals: 2,
  },
  {
    id: 'akademik',
    label: 'Akademik Personel',
    shortLabel: 'Akademik (30 gün)',
    loanDays: 30,
    maxBooks: 10,
    maxRenewals: 2,
  },
  {
    id: 'idari',
    label: 'İdari Personel',
    shortLabel: 'İdari (15 gün)',
    loanDays: 15,
    maxBooks: 5,
    maxRenewals: 2,
  },
];

export const DAILY_OVERDUE_FINE_TL = 1;

export interface LibraryBookLoan {
  id: string;
  title: string;
  author: string;
  callNumber: string; // Yer numarası / Barkod (opsiyonel)
  memberGroup: LibraryMemberGroup;
  borrowDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  renewCount: number;
  maxRenewals: number;
  reminderEnabled: boolean;
  returned: boolean;
  returnedAt: string | null; // YYYY-MM-DD
  note: string;
  createdAt: number;
  updatedAt: number;
}

export interface LibraryNotificationConfig {
  enabled: boolean;
  reminderTime: string; // HH:MM (default 09:30)
  notify3DaysBefore: boolean;
  notify1DayBefore: boolean;
  notifyOnDueDay: boolean;
  sound: boolean;
  vibrate: boolean;
}

export type LoanUrgencyStatus = 'overdue' | 'due_today' | 'due_soon' | 'active' | 'returned';

export interface LoanStatusMeta {
  status: LoanUrgencyStatus;
  daysDiff: number; // positive = remaining, 0 = today, negative = overdue days
  overdueDays: number;
  estimatedFineTl: number;
  label: string;
  shortLabel: string;
}

export const LIBRARY_LOANS_STORAGE_KEY = 'k7_library_loans_v1';
export const LIBRARY_LOAN_NOTIF_CONFIG_KEY = 'k7_library_loan_notif_config_v1';
const LIBRARY_LOAN_SENT_LOG_KEY = 'k7_library_loan_sent_log_v1';

export const LIBRARY_LOANS_CHANGED_EVENT = 'k7_library_loans_changed';
export const LIBRARY_LOAN_NOTIF_CONFIG_CHANGED_EVENT = 'k7_library_loan_notif_config_changed';

// Dedicated notification ID range (schedule: 1000..4999, meal: 6000..6999, library: 7000..7999)
export const LIBRARY_NOTIFICATION_ID_START = 7000;
export const LIBRARY_NOTIFICATION_ID_END = 7999;
export const LIBRARY_CHANNEL_SOUND_ID = 'k7_library_loans_channel_v1';
export const LIBRARY_CHANNEL_SILENT_ID = 'k7_library_loans_silent_v1';

export const DEFAULT_LIBRARY_NOTIF_CONFIG: LibraryNotificationConfig = {
  enabled: true,
  reminderTime: '09:30',
  notify3DaysBefore: true,
  notify1DayBefore: true,
  notifyOnDueDay: true,
  sound: true,
  vibrate: true,
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function getTodayIsoDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return getTodayIsoDate();
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatIsoDateTR(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return `${pad2(parts[2])}.${pad2(parts[1])}.${parts[0]}`;
  }
}

export function formatIsoDateShortTR(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  return `${pad2(parts[2])}.${pad2(parts[1])}.${parts[0]}`;
}

export function getMemberPreset(group: LibraryMemberGroup): LibraryMemberPreset {
  return LIBRARY_MEMBER_PRESETS.find((p) => p.id === group) || LIBRARY_MEMBER_PRESETS[0];
}

export function sanitizeTimeHHMM(raw: string | undefined, fallback = '09:30'): string {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * Calculates remaining/overdue days and estimated daily 1 TL late fee for a loan.
 */
export function getLoanStatusMeta(loan: LibraryBookLoan, now: Date = new Date()): LoanStatusMeta {
  if (loan.returned) {
    return {
      status: 'returned',
      daysDiff: 0,
      overdueDays: 0,
      estimatedFineTl: 0,
      label: loan.returnedAt ? `İade edildi (${formatIsoDateShortTR(loan.returnedAt)})` : 'İade edildi',
      shortLabel: 'İade Edildi',
    };
  }

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = loan.dueDate.split('-').map(Number);
  const dueMidnight =
    !Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)
      ? new Date(y, m - 1, d).getTime()
      : todayMidnight;

  const daysDiff = Math.round((dueMidnight - todayMidnight) / (24 * 60 * 60 * 1000));

  if (daysDiff < 0) {
    const overdueDays = Math.abs(daysDiff);
    const estimatedFineTl = overdueDays * DAILY_OVERDUE_FINE_TL;
    return {
      status: 'overdue',
      daysDiff,
      overdueDays,
      estimatedFineTl,
      label: `${overdueDays} gün gecikti · Tahmini ${estimatedFineTl} TL`,
      shortLabel: `${overdueDays} gün gecikti`,
    };
  }

  if (daysDiff === 0) {
    return {
      status: 'due_today',
      daysDiff: 0,
      overdueDays: 0,
      estimatedFineTl: 0,
      label: 'Bugün son iade günü',
      shortLabel: 'Bugün son gün',
    };
  }

  if (daysDiff <= 3) {
    return {
      status: 'due_soon',
      daysDiff,
      overdueDays: 0,
      estimatedFineTl: 0,
      label: daysDiff === 1 ? 'Yarın son iade günü' : `İadeye ${daysDiff} gün kaldı`,
      shortLabel: `${daysDiff} gün kaldı`,
    };
  }

  return {
    status: 'active',
    daysDiff,
    overdueDays: 0,
    estimatedFineTl: 0,
    label: `İadeye ${daysDiff} gün kaldı`,
    shortLabel: `${daysDiff} gün kaldı`,
  };
}

export function getStoredLibraryLoans(): LibraryBookLoan[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LIBRARY_LOANS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
  } catch {
    return [];
  }
}

export function saveLibraryLoans(loans: LibraryBookLoan[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LIBRARY_LOANS_STORAGE_KEY, JSON.stringify(loans));
    window.dispatchEvent(new CustomEvent(LIBRARY_LOANS_CHANGED_EVENT, { detail: loans }));
  } catch (err) {
    console.warn('Could not save library loans:', err);
  }
  syncLibraryLoanNotifications(loans);
}

export function getLibraryNotificationConfig(): LibraryNotificationConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_LIBRARY_NOTIF_CONFIG };
  try {
    const raw = localStorage.getItem(LIBRARY_LOAN_NOTIF_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_LIBRARY_NOTIF_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_LIBRARY_NOTIF_CONFIG,
      ...parsed,
      reminderTime: sanitizeTimeHHMM(parsed?.reminderTime, DEFAULT_LIBRARY_NOTIF_CONFIG.reminderTime),
    };
  } catch {
    return { ...DEFAULT_LIBRARY_NOTIF_CONFIG };
  }
}

export function saveLibraryNotificationConfig(config: LibraryNotificationConfig): void {
  const sanitized: LibraryNotificationConfig = {
    ...DEFAULT_LIBRARY_NOTIF_CONFIG,
    ...config,
    reminderTime: sanitizeTimeHHMM(config.reminderTime, DEFAULT_LIBRARY_NOTIF_CONFIG.reminderTime),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(LIBRARY_LOAN_NOTIF_CONFIG_KEY, JSON.stringify(sanitized));
      window.dispatchEvent(
        new CustomEvent(LIBRARY_LOAN_NOTIF_CONFIG_CHANGED_EVENT, { detail: sanitized })
      );
    } catch {}
  }
  syncLibraryLoanNotifications();
}

export function createSampleLibraryLoans(now: Date = new Date()): LibraryBookLoan[] {
  const today = getTodayIsoDate(now);
  const stamp = Date.now();
  return [
    {
      id: `loan-${stamp}-1`,
      title: 'Araştırma Yöntemleri ve Bilimsel Etik',
      author: 'Şener Büyüköztürk vd.',
      callNumber: 'Q 180 .A73',
      memberGroup: 'lisans',
      borrowDate: addDaysToIsoDate(today, -13),
      dueDate: addDaysToIsoDate(today, 2),
      renewCount: 0,
      maxRenewals: 2,
      reminderEnabled: true,
      returned: false,
      returnedAt: null,
      note: '1. Kat Fen Bilimleri salonundan alındı',
      createdAt: stamp - 2000,
      updatedAt: stamp - 2000,
    },
    {
      id: `loan-${stamp}-2`,
      title: 'Algoritmalar ve Veri Yapıları',
      author: 'Thomas H. Cormen',
      callNumber: 'QA 76.9 .A43',
      memberGroup: 'lisans',
      borrowDate: addDaysToIsoDate(today, -6),
      dueDate: addDaysToIsoDate(today, 9),
      renewCount: 1,
      maxRenewals: 2,
      reminderEnabled: true,
      returned: false,
      returnedAt: null,
      note: 'Vize projesi kaynak kitabı',
      createdAt: stamp - 1000,
      updatedAt: stamp - 1000,
    },
  ];
}

export interface LibraryLoanNotificationTrigger {
  id: string;
  numericId: number;
  loanId: string;
  triggerTime: number;
  daysBefore: number;
  title: string;
  body: string;
}

export function getUpcomingLibraryLoanTriggers(
  loans: LibraryBookLoan[] = getStoredLibraryLoans(),
  config: LibraryNotificationConfig = getLibraryNotificationConfig(),
  now: Date = new Date()
): LibraryLoanNotificationTrigger[] {
  if (!config.enabled) return [];

  const offsets: number[] = [];
  if (config.notify3DaysBefore) offsets.push(3);
  if (config.notify1DayBefore) offsets.push(1);
  if (config.notifyOnDueDay) offsets.push(0);
  if (offsets.length === 0) return [];

  const [hh, mm] = sanitizeTimeHHMM(config.reminderTime).split(':').map(Number);
  const nowMs = now.getTime();
  const triggers: LibraryLoanNotificationTrigger[] = [];

  for (const loan of loans) {
    if (loan.returned || !loan.reminderEnabled || !loan.dueDate) continue;
    const parts = loan.dueDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) continue;

    for (const daysBefore of offsets) {
      const triggerDate = new Date(parts[0], parts[1] - 1, parts[2] - daysBefore, hh, mm, 0, 0);
      const triggerTime = triggerDate.getTime();
      if (triggerTime <= nowMs) continue;

      const title =
        daysBefore === 0
          ? 'Kitap İadesi İçin Son Gün'
          : daysBefore === 1
            ? 'Kitap İadesine 1 Gün Kaldı'
            : `Kitap İadesine ${daysBefore} Gün Kaldı`;

      const canRenewText =
        loan.renewCount < loan.maxRenewals
          ? 'İsterseniz Yordam hesabından süreyi uzatabilirsiniz.'
          : 'Uzatma hakkınız dolmuştur, lütfen kütüphaneye iade ediniz.';

      const body = `"${loan.title}" için son iade tarihi ${formatIsoDateShortTR(loan.dueDate)}. ${canRenewText}`;

      triggers.push({
        id: `lib_${loan.id}_${daysBefore}d_${loan.dueDate}`,
        numericId: 0,
        loanId: loan.id,
        triggerTime,
        daysBefore,
        title,
        body,
      });
    }
  }

  triggers.sort((a, b) => a.triggerTime - b.triggerTime);
  return triggers.slice(0, 40).map((t, index) => ({
    ...t,
    numericId: LIBRARY_NOTIFICATION_ID_START + index,
  }));
}

async function ensureLibraryAndroidChannels(config: LibraryNotificationConfig): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.createChannel({
    id: LIBRARY_CHANNEL_SOUND_ID,
    name: 'Kütüphane Kitap İade Hatırlatıcısı',
    description: 'Ödünç alınan kütüphane kitaplarının son iade tarihi hatırlatmaları',
    importance: 4,
    visibility: 1,
    vibration: config.vibrate,
    lights: true,
    lightColor: '#d97706',
  });
  await LocalNotifications.createChannel({
    id: LIBRARY_CHANNEL_SILENT_ID,
    name: 'Kütüphane İade Hatırlatıcısı (Sessiz)',
    description: 'Sessiz kütüphane iade hatırlatmaları',
    importance: 3,
    visibility: 1,
    vibration: config.vibrate,
  });
}

async function cancelOwnNativeLibraryAlarms(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const own = pending.notifications.filter(
      (n) => n.id >= LIBRARY_NOTIFICATION_ID_START && n.id <= LIBRARY_NOTIFICATION_ID_END
    );
    if (own.length > 0) {
      await LocalNotifications.cancel({
        notifications: own.map((n) => ({ id: n.id })),
      });
    }
  } catch (err) {
    console.warn('Library notification cancel error:', err);
  }
}

export async function syncLibraryLoanNotifications(
  loansOverride?: LibraryBookLoan[]
): Promise<number> {
  const config = getLibraryNotificationConfig();
  if (!config.enabled) {
    await cancelOwnNativeLibraryAlarms();
    return 0;
  }

  const loans = loansOverride ?? getStoredLibraryLoans();
  const triggers = getUpcomingLibraryLoanTriggers(loans, config);

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return 0;

      await ensureLibraryAndroidChannels(config);
      await cancelOwnNativeLibraryAlarms();
      if (triggers.length === 0) return 0;

      const channelId = config.sound ? LIBRARY_CHANNEL_SOUND_ID : LIBRARY_CHANNEL_SILENT_ID;
      const buildBatch = (allowWhileIdle: boolean) =>
        triggers.map((t) => ({
          id: t.numericId,
          title: t.title,
          body: t.body,
          summaryText: 'K7AÜ Merkez Kütüphanesi',
          autoCancel: true,
          channelId,
          smallIcon: 'ic_stat_icon',
          largeIcon: 'ic_notification_large',
          iconColor: '#d97706',
          schedule: {
            at: new Date(t.triggerTime),
            allowWhileIdle,
          },
          extra: {
            route: '/library',
            type: 'library_loan',
            loanId: t.loanId,
          },
        }));

      try {
        await LocalNotifications.schedule({ notifications: buildBatch(true) });
      } catch {
        await LocalNotifications.schedule({ notifications: buildBatch(false) });
      }
      return triggers.length;
    } catch (err) {
      console.warn('Library native notification sync error:', err);
      return 0;
    }
  }

  return triggers.length;
}

async function dispatchImmediateLibraryNotification(
  title: string,
  body: string,
  tag: string,
  config: LibraryNotificationConfig
): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureLibraryAndroidChannels(config);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 98000 + Math.floor(Math.random() * 1500),
            title,
            body,
            summaryText: 'K7AÜ Merkez Kütüphanesi',
            autoCancel: true,
            channelId: config.sound ? LIBRARY_CHANNEL_SOUND_ID : LIBRARY_CHANNEL_SILENT_ID,
            smallIcon: 'ic_stat_icon',
            largeIcon: 'ic_notification_large',
            iconColor: '#d97706',
            schedule: { at: new Date(Date.now() + 250) },
            extra: { route: '/library', type: 'library_loan' },
          },
        ],
      });
      return true;
    } catch (err) {
      console.warn('Library immediate native notification error:', err);
    }
  }

  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      if (config.sound) playNotificationSound();
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body,
            icon: '/notification-icon-192.png',
            badge: '/notification-badge-96.png',
            tag,
            vibrate: config.vibrate ? [180, 90, 180] : undefined,
            renotify: true,
            data: { url: '/library' },
          } as any);
          return true;
        }
      }
      new Notification(title, {
        body,
        icon: '/notification-icon-192.png',
        tag,
      });
      return true;
    } catch (err) {
      console.warn('Library web notification error:', err);
    }
  }

  return false;
}

export async function sendTestLibraryLoanNotification(): Promise<{
  success: boolean;
  message: string;
}> {
  const perm = await getNotificationPermissionStatus();
  if (perm !== 'granted') {
    const granted = await requestNotificationPermission();
    if (!granted) {
      return {
        success: false,
        message: 'Bildirim izni verilmedi. Cihaz veya tarayıcı ayarlarından izin verin.',
      };
    }
  }

  const config = getLibraryNotificationConfig();
  const activeLoan = getStoredLibraryLoans().find((l) => !l.returned);
  const title = 'Kitap İade Hatırlatıcısı (Test)';
  const body = activeLoan
    ? `"${activeLoan.title}" kitabının son iade tarihi ${formatIsoDateShortTR(activeLoan.dueDate)}.`
    : 'K7AÜ Merkez Kütüphanesi kitap iade hatırlatıcılarınız aktif ve hazır.';

  const sent = await dispatchImmediateLibraryNotification(
    title,
    body,
    `lib_test_${Date.now()}`,
    config
  );

  if (sent) {
    await syncLibraryLoanNotifications();
  }

  return {
    success: sent,
    message: sent
      ? 'Örnek kütüphane iade bildirimi gönderildi.'
      : 'Bildirim gönderilemedi. Tarayıcı veya cihaz bildirim izinlerini kontrol edin.',
  };
}

let libraryWatcherStarted = false;

export function initLibraryLoanNotificationWatcher(): void {
  if (typeof window === 'undefined' || libraryWatcherStarted) return;
  libraryWatcherStarted = true;

  const getSentLog = (): Record<string, number> => {
    try {
      const raw = localStorage.getItem(LIBRARY_LOAN_SENT_LOG_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const markAsSent = (id: string) => {
    try {
      const log = getSentLog();
      log[id] = Date.now();
      const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
      for (const k of Object.keys(log)) {
        if (log[k] < cutoff) delete log[k];
      }
      localStorage.setItem(LIBRARY_LOAN_SENT_LOG_KEY, JSON.stringify(log));
    } catch {}
  };

  const checkDueWebLibraryNotifications = async () => {
    if (Capacitor.isNativePlatform()) return;
    const config = getLibraryNotificationConfig();
    if (!config.enabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = new Date();
    const loans = getStoredLibraryLoans();
    const [hh, mm] = sanitizeTimeHHMM(config.reminderTime).split(':').map(Number);
    const sentLog = getSentLog();
    const nowMs = now.getTime();
    const offsets: number[] = [];
    if (config.notify3DaysBefore) offsets.push(3);
    if (config.notify1DayBefore) offsets.push(1);
    if (config.notifyOnDueDay) offsets.push(0);

    for (const loan of loans) {
      if (loan.returned || !loan.reminderEnabled || !loan.dueDate) continue;
      const parts = loan.dueDate.split('-').map(Number);
      if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) continue;

      for (const daysBefore of offsets) {
        const targetMs = new Date(parts[0], parts[1] - 1, parts[2] - daysBefore, hh, mm, 0, 0).getTime();
        const diff = nowMs - targetMs;
        if (diff >= -15_000 && diff <= 30 * 60 * 1000) {
          const triggerId = `lib_${loan.id}_${daysBefore}d_${loan.dueDate}`;
          if (!sentLog[triggerId]) {
            markAsSent(triggerId);
            const title =
              daysBefore === 0
                ? 'Kitap İadesi İçin Son Gün'
                : daysBefore === 1
                  ? 'Kitap İadesine 1 Gün Kaldı'
                  : `Kitap İadesine ${daysBefore} Gün Kaldı`;
            const body = `"${loan.title}" için son iade tarihi ${formatIsoDateShortTR(loan.dueDate)}.`;
            await dispatchImmediateLibraryNotification(title, body, triggerId, config);
          }
        }
      }
    }
  };

  syncLibraryLoanNotifications();
  window.setInterval(checkDueWebLibraryNotifications, 60_000);
  checkDueWebLibraryNotifications();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncLibraryLoanNotifications();
      checkDueWebLibraryNotifications();
    }
  });

  window.addEventListener(LIBRARY_LOANS_CHANGED_EVENT, () => {
    syncLibraryLoanNotifications();
  });

  window.addEventListener(LIBRARY_LOAN_NOTIF_CONFIG_CHANGED_EVENT, () => {
    syncLibraryLoanNotifications();
    checkDueWebLibraryNotifications();
  });
}
