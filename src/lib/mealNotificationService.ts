/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { CalendarEvent, MenuItem } from '../types';
import {
  FALLBACK_CALENDAR_ITEMS,
  FALLBACK_MENU,
  getCachedOrFallback,
  getMenu,
} from '../mockData';
import {
  getNotificationPermissionStatus,
  playNotificationSound,
  requestNotificationPermission,
} from './scheduleNotificationService';

export interface MealNotificationConfig {
  enabled: boolean;
  /** Primary reminder time in HH:MM (default: '11:00', meal service: 11:00 – 13:00) */
  primaryTime: string;
  /** Optional second reminder inside meal hours */
  secondReminderEnabled: boolean;
  /** Second reminder time in HH:MM (default: '12:15') */
  secondTime: string;
  sound: boolean;
  vibrate: boolean;
  /** Skip official university holidays in addition to weekends */
  skipHolidays: boolean;
}

export interface MealNotificationTrigger {
  id: string;
  numericId: number;
  dateIso: string;
  slot: 'primary' | 'second';
  timeLabel: string;
  triggerTime: number;
  title: string;
  body: string;
  largeBody: string;
  summaryText: string;
  hasRealMenu: boolean;
  menuItem?: MenuItem;
}

export type ExactAlarmStatus = 'granted' | 'denied' | 'prompt' | 'unknown';

export interface MealNotificationDiagnostics {
  isNative: boolean;
  permission: NotificationPermission | 'prompt';
  exactAlarmStatus: ExactAlarmStatus;
  scheduledCount: number;
  nextTrigger: MealNotificationTrigger | null;
}

export const MEAL_SERVICE_HOURS_LABEL = '11:00 – 13:00';
export const MEAL_NOTIFICATION_ID_START = 6000;
export const MEAL_NOTIFICATION_ID_END = 6999;

export const MEAL_CHANNEL_SOUND_ID = 'k7_meal_menu_channel_v1';
export const MEAL_CHANNEL_SILENT_ID = 'k7_meal_menu_silent_v1';

const STORAGE_KEY = 'k7_meal_notification_config_v1';
const SENT_LOG_KEY = 'k7_meal_sent_notifications_log_v1';
export const MEAL_NOTIFICATION_CONFIG_CHANGED_EVENT = 'k7_meal_notification_config_changed';
export const MENU_UPDATED_EVENT = 'k7_menu_updated';

export const MEAL_TIME_PRESETS: Array<{ value: string; label: string; hint: string }> = [
  { value: '10:45', label: '10:45', hint: 'Servisten 15 dk önce' },
  { value: '11:00', label: '11:00', hint: 'Servis başlangıcı' },
  { value: '11:30', label: '11:30', hint: 'Öğle arası' },
  { value: '12:00', label: '12:00', hint: 'Öğle saati' },
];

const DEFAULT_CONFIG: MealNotificationConfig = {
  enabled: true,
  primaryTime: '11:00',
  secondReminderEnabled: false,
  secondTime: '12:15',
  sound: true,
  vibrate: true,
  skipHolidays: true,
};

const TURKISH_MONTHS: Record<string, number> = {
  ocak: 0,
  şubat: 1,
  subat: 1,
  mart: 2,
  nisan: 3,
  mayıs: 4,
  mayis: 4,
  haziran: 5,
  temmuz: 6,
  ağustos: 7,
  agustos: 7,
  eylül: 8,
  eylul: 8,
  ekim: 9,
  kasım: 10,
  kasim: 10,
  aralık: 11,
  aralik: 11,
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function sanitizeTimeHHMM(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
  return `${pad2(h)}:${pad2(m)}`;
}

export function getMealNotificationConfig(): MealNotificationConfig {
  try {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_CONFIG,
          ...parsed,
          primaryTime: sanitizeTimeHHMM(parsed.primaryTime, DEFAULT_CONFIG.primaryTime),
          secondTime: sanitizeTimeHHMM(parsed.secondTime, DEFAULT_CONFIG.secondTime),
        };
      }
    }
  } catch {}
  return { ...DEFAULT_CONFIG };
}

export function saveMealNotificationConfig(config: MealNotificationConfig): void {
  const sanitized: MealNotificationConfig = {
    ...DEFAULT_CONFIG,
    ...config,
    primaryTime: sanitizeTimeHHMM(config.primaryTime, DEFAULT_CONFIG.primaryTime),
    secondTime: sanitizeTimeHHMM(config.secondTime, DEFAULT_CONFIG.secondTime),
  };

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
      window.dispatchEvent(
        new CustomEvent(MEAL_NOTIFICATION_CONFIG_CHANGED_EVENT, { detail: sanitized })
      );
    }
  } catch {}

  syncMealNotifications();
}

function getLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function isOfficialHoliday(isoDate: string, calendarEvents: CalendarEvent[]): boolean {
  return calendarEvents.some((ev) => {
    if (ev.type !== 'holiday' || !ev.date) return false;
    const start = ev.date.slice(0, 10);
    const end = (ev.endDate || ev.date).slice(0, 10);
    return isoDate >= start && isoDate <= end;
  });
}

function resolveCalendarEvents(explicitEvents?: CalendarEvent[]): CalendarEvent[] {
  if (explicitEvents && explicitEvents.length > 0) return explicitEvents;
  if (typeof window !== 'undefined') {
    const cached = getCachedOrFallback<CalendarEvent[]>(
      'k7_cached_calendar',
      FALLBACK_CALENDAR_ITEMS
    );
    if (Array.isArray(cached) && cached.length > 0) return cached;
  }
  return FALLBACK_CALENDAR_ITEMS;
}

function resolveMenuItems(explicitMenu?: MenuItem[]): MenuItem[] {
  if (explicitMenu && explicitMenu.length > 0) return explicitMenu;
  if (typeof window !== 'undefined') {
    const cached = getCachedOrFallback<MenuItem[]>('k7_cached_menu_v6', FALLBACK_MENU);
    if (Array.isArray(cached) && cached.length > 0) return cached;
  }
  return FALLBACK_MENU;
}

/**
 * Matches a MenuItem strictly by day + Turkish month name so future weeks
 * never accidentally repeat an unrelated day's menu.
 */
export function findMenuItemForDate(date: Date, menuItems: MenuItem[]): MenuItem | null {
  if (!menuItems || menuItems.length === 0) return null;
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return null;

  const targetDayNum = date.getDate();
  const targetMonthIdx = date.getMonth();

  // 1. Exact tokenized day + month name match ("7 kasım ..." won't match "17 kasım")
  const exactTokenMatch = menuItems.find((item) => {
    const parts = (item.date || '').toLowerCase().trim().split(/\s+/);
    if (parts.length >= 2) {
      const itemDay = parseInt(parts[0], 10);
      const itemMonth = parts[1];
      if (!Number.isNaN(itemDay) && itemDay === targetDayNum && TURKISH_MONTHS[itemMonth] === targetMonthIdx) {
        return true;
      }
    }
    return false;
  });
  if (exactTokenMatch) return exactTokenMatch;

  // 2. Regex boundary match ("07.11.2026" or "7 Kasım 2026")
  const monthNames = Object.keys(TURKISH_MONTHS).filter((k) => TURKISH_MONTHS[k] === targetMonthIdx);
  for (const monthKey of monthNames) {
    const regex = new RegExp(`(^|\\D)${targetDayNum}\\s+${monthKey}`, 'i');
    const regexMatch = menuItems.find((item) => regex.test(item.date || ''));
    if (regexMatch) return regexMatch;
  }

  const numericRegex = new RegExp(
    `(^|\\D)0?${targetDayNum}[./-]0?${targetMonthIdx + 1}([./-]\\d{2,4})?(\\D|$)`
  );
  const numericMatch = menuItems.find((item) => numericRegex.test(item.date || ''));
  if (numericMatch) return numericMatch;

  return null;
}

export function formatMealNotificationContent(
  menuItem: MenuItem | null,
  timeLabel: string,
  slot: 'primary' | 'second'
): { title: string; body: string; largeBody: string; summaryText: string } {
  const title =
    slot === 'second'
      ? `Öğle Yemeği Hatırlatıcısı (${timeLabel})`
      : `Günün Yemek Menüsü (${timeLabel})`;

  const summaryText = `Yemekhane · ${MEAL_SERVICE_HOURS_LABEL}`;

  if (!menuItem) {
    const fallbackBody = `Öğle yemeği servisi ${MEAL_SERVICE_HOURS_LABEL} arası açık. Günün menüsünü görmek için dokunun.`;
    return {
      title,
      body: fallbackBody,
      largeBody: fallbackBody,
      summaryText,
    };
  }

  const dishes = [menuItem.mainDish, menuItem.sideDish, menuItem.soup, menuItem.dessertOrFruit]
    .map((d) => (d || '').trim())
    .filter(Boolean);

  const kcalText = menuItem.calories > 0 ? ` (${menuItem.calories} kcal)` : '';
  const body = `${dishes.join(' • ')}${kcalText}`;

  const largeLines: string[] = [];
  if (menuItem.mainDish) largeLines.push(`Ana Yemek: ${menuItem.mainDish}`);
  if (menuItem.sideDish) largeLines.push(`Yardımcı: ${menuItem.sideDish}`);
  if (menuItem.soup) largeLines.push(`Çorba: ${menuItem.soup}`);
  if (menuItem.dessertOrFruit) largeLines.push(`Tatlı / Ek: ${menuItem.dessertOrFruit}`);
  const footerParts: string[] = [];
  if (menuItem.calories > 0) footerParts.push(`Toplam: ${menuItem.calories} kcal`);
  footerParts.push(`Servis: ${MEAL_SERVICE_HOURS_LABEL}`);
  largeLines.push(footerParts.join(' · '));

  return {
    title,
    body,
    largeBody: largeLines.join('\n'),
    summaryText,
  };
}

/**
 * Generates upcoming weekday meal notification triggers for the next `lookaheadDays` days.
 * Automatically skips Saturdays, Sundays, and official holidays (when enabled).
 */
export function getUpcomingMealTriggers(
  menuItems?: MenuItem[],
  config: MealNotificationConfig = getMealNotificationConfig(),
  now: Date = new Date(),
  calendarEvents?: CalendarEvent[],
  lookaheadDays: number = 30
): MealNotificationTrigger[] {
  if (!config.enabled) return [];

  const items = resolveMenuItems(menuItems);
  const events = resolveCalendarEvents(calendarEvents);
  const nowMs = now.getTime();

  const slots: Array<{ slot: 'primary' | 'second'; time: string }> = [
    { slot: 'primary', time: sanitizeTimeHHMM(config.primaryTime, DEFAULT_CONFIG.primaryTime) },
  ];

  if (config.secondReminderEnabled) {
    const second = sanitizeTimeHHMM(config.secondTime, DEFAULT_CONFIG.secondTime);
    if (second !== slots[0].time) {
      slots.push({ slot: 'second', time: second });
    }
  }

  const triggers: MealNotificationTrigger[] = [];

  for (let dayOffset = 0; dayOffset <= lookaheadDays; dayOffset++) {
    const candidateDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + dayOffset,
      0,
      0,
      0,
      0
    );

    const dow = candidateDay.getDay();
    if (dow === 0 || dow === 6) continue; // Weekends: cafeteria closed

    const dateIso = getLocalIsoDate(candidateDay);
    if (config.skipHolidays && isOfficialHoliday(dateIso, events)) {
      continue;
    }

    const matchedMenu = findMenuItemForDate(candidateDay, items);

    for (const s of slots) {
      const [hh, mm] = s.time.split(':').map(Number);
      const triggerDate = new Date(
        candidateDay.getFullYear(),
        candidateDay.getMonth(),
        candidateDay.getDate(),
        hh,
        mm,
        0,
        0
      );

      const triggerTime = triggerDate.getTime();
      if (triggerTime <= nowMs) continue;

      const content = formatMealNotificationContent(matchedMenu, s.time, s.slot);
      triggers.push({
        id: `meal_${dateIso}_${s.slot}_${s.time.replace(':', '')}`,
        numericId: 0, // Assigned sequentially below within 6000..6999
        dateIso,
        slot: s.slot,
        timeLabel: s.time,
        triggerTime,
        title: content.title,
        body: content.body,
        largeBody: content.largeBody,
        summaryText: content.summaryText,
        hasRealMenu: Boolean(matchedMenu),
        menuItem: matchedMenu || undefined,
      });
    }
  }

  triggers.sort((a, b) => a.triggerTime - b.triggerTime);

  // Android AlarmManager safety cap: keep next 30 meal alarms (plenty for 1+ month of weekdays)
  return triggers.slice(0, 30).map((t, index) => ({
    ...t,
    numericId: MEAL_NOTIFICATION_ID_START + index,
  }));
}

async function ensureMealAndroidChannels(config: MealNotificationConfig): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  // High-priority heads-up channel using Android's native default sound
  await LocalNotifications.createChannel({
    id: MEAL_CHANNEL_SOUND_ID,
    name: 'Günün Yemek Menüsü',
    description: 'Hafta içi yemekhane servis saatlerinde günün menüsü hatırlatmaları',
    importance: 4, // IMPORTANCE_HIGH -> heads-up banner + lock screen + default sound
    visibility: 1, // VISIBILITY_PUBLIC -> full menu preview on lock screen
    vibration: config.vibrate,
    lights: true,
    lightColor: '#8a2a43',
  });

  // Separate silent channel because Android 8+ locks sound config per channel ID
  await LocalNotifications.createChannel({
    id: MEAL_CHANNEL_SILENT_ID,
    name: 'Günün Yemek Menüsü (Sessiz)',
    description: 'Ses çalmadan gösterilen günlük yemek menüsü hatırlatmaları',
    importance: 3, // IMPORTANCE_DEFAULT without sound override
    visibility: 1,
    vibration: config.vibrate,
  });
}

async function cancelOwnNativeMealAlarms(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const mealPending = pending.notifications.filter(
      (n) => n.id >= MEAL_NOTIFICATION_ID_START && n.id <= MEAL_NOTIFICATION_ID_END
    );
    if (mealPending.length > 0) {
      await LocalNotifications.cancel({
        notifications: mealPending.map((n) => ({ id: n.id })),
      });
    }
  } catch (e) {
    console.warn('Meal notification cancel error:', e);
  }
}

export async function checkAndroidExactAlarmStatus(): Promise<ExactAlarmStatus> {
  if (!Capacitor.isNativePlatform()) return 'unknown';
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    if (res.exact_alarm === 'granted') return 'granted';
    if (res.exact_alarm === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unknown';
  }
}

export async function openAndroidExactAlarmSettings(): Promise<ExactAlarmStatus> {
  if (!Capacitor.isNativePlatform()) return 'unknown';
  try {
    const res = await LocalNotifications.changeExactNotificationSetting();
    if (res.exact_alarm === 'granted') {
      await syncMealNotifications();
      return 'granted';
    }
    return res.exact_alarm === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'unknown';
  }
}

/**
 * Synchronizes upcoming weekday meal notifications into Android AlarmManager (Capacitor APK)
 * and Web/PWA Notification Triggers (when supported).
 */
export async function syncMealNotifications(menuItems?: MenuItem[]): Promise<number> {
  const config = getMealNotificationConfig();

  if (!config.enabled) {
    await cancelOwnNativeMealAlarms();
    return 0;
  }

  const triggers = getUpcomingMealTriggers(menuItems, config);

  // 1. Native Android APK (Capacitor LocalNotifications + AlarmManager)
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        return 0;
      }

      await ensureMealAndroidChannels(config);
      await cancelOwnNativeMealAlarms();

      if (triggers.length === 0) return 0;

      const channelId = config.sound ? MEAL_CHANNEL_SOUND_ID : MEAL_CHANNEL_SILENT_ID;

      const buildNativeBatch = (allowWhileIdle: boolean) =>
        triggers.map((t) => ({
          id: t.numericId,
          title: t.title,
          body: t.body,
          largeBody: t.largeBody,
          summaryText: t.summaryText,
          autoCancel: true,
          channelId,
          smallIcon: 'ic_stat_icon',
          largeIcon: 'ic_notification_large',
          iconColor: '#8a2a43',
          schedule: {
            at: new Date(t.triggerTime),
            allowWhileIdle,
          },
          extra: {
            route: '/menu',
            type: 'meal_menu',
            dateIso: t.dateIso,
            slot: t.slot,
          },
        }));

      try {
        await LocalNotifications.schedule({ notifications: buildNativeBatch(true) });
      } catch {
        // Fallback if a restricted Android OEM rejects exact idle alarms
        await LocalNotifications.schedule({ notifications: buildNativeBatch(false) });
      }

      return triggers.length;
    } catch (e) {
      console.warn('Capacitor meal notification sync error:', e);
      return 0;
    }
  }

  // 2. Web / Android Chrome PWA TimestampTrigger (where supported)
  if (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      const reg = await navigator.serviceWorker.ready;
      if (
        reg &&
        'showTrigger' in Notification.prototype &&
        typeof (window as any).TimestampTrigger !== 'undefined'
      ) {
        for (const t of triggers.slice(0, 14)) {
          try {
            await (reg as any).showNotification(t.title, {
              body: t.body,
              tag: t.id,
              icon: '/notification-icon-192.png',
              badge: '/notification-badge-96.png',
              vibrate: config.vibrate ? [180, 90, 180] : undefined,
              showTrigger: new (window as any).TimestampTrigger(t.triggerTime),
              data: { url: '/menu', dateIso: t.dateIso },
            });
          } catch {}
        }
      }
    } catch {}
  }

  return triggers.length;
}

export async function dispatchImmediateMealNotification(
  title: string,
  body: string,
  largeBody: string,
  summaryText: string,
  tag: string,
  options?: { sound?: boolean; vibrate?: boolean }
): Promise<boolean> {
  const config = getMealNotificationConfig();
  const shouldSound = options?.sound ?? config.sound;
  const shouldVibrate = options?.vibrate ?? config.vibrate;

  // 1. Native Android APK
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureMealAndroidChannels({ ...config, sound: shouldSound, vibrate: shouldVibrate });
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 95000 + Math.floor(Math.random() * 4000),
            title,
            body,
            largeBody,
            summaryText,
            autoCancel: true,
            channelId: shouldSound ? MEAL_CHANNEL_SOUND_ID : MEAL_CHANNEL_SILENT_ID,
            smallIcon: 'ic_stat_icon',
            largeIcon: 'ic_notification_large',
            iconColor: '#8a2a43',
            schedule: { at: new Date(Date.now() + 250) },
            extra: { route: '/menu', type: 'meal_menu' },
          },
        ],
      });
      return true;
    } catch (e) {
      console.warn('Capacitor immediate meal notification error:', e);
    }
  }

  // 2. Web / PWA
  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    try {
      if (shouldSound) playNotificationSound();

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body,
            icon: '/notification-icon-192.png',
            badge: '/notification-badge-96.png',
            tag,
            vibrate: shouldVibrate ? [180, 90, 180] : undefined,
            renotify: true,
            data: { url: '/menu' },
          } as any);
          return true;
        }
      }

      new Notification(title, {
        body,
        icon: '/notification-icon-192.png',
        badge: '/notification-badge-96.png',
        tag,
      } as any);
      return true;
    } catch (e) {
      console.warn('Web meal notification dispatch error:', e);
    }
  }

  return false;
}

export async function sendTestMealNotification(
  menuItems?: MenuItem[]
): Promise<{ success: boolean; message: string }> {
  const perm = await getNotificationPermissionStatus();
  if (perm !== 'granted') {
    const granted = await requestNotificationPermission();
    if (!granted) {
      return {
        success: false,
        message: 'Bildirim izni verilmedi. Lütfen cihaz ayarlarından uygulama bildirimlerine izin verin.',
      };
    }
  }

  const config = getMealNotificationConfig();
  const items = resolveMenuItems(menuItems);
  const now = new Date();
  // Prefer today's menu; on weekends/holidays preview the nearest upcoming weekday menu
  let previewItem = findMenuItemForDate(now, items);
  if (!previewItem) {
    for (let offset = 1; offset <= 7; offset++) {
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      previewItem = findMenuItemForDate(nextDay, items);
      if (previewItem) break;
    }
  }
  if (!previewItem && items.length > 0) {
    previewItem = items[0];
  }

  const content = formatMealNotificationContent(previewItem, config.primaryTime, 'primary');
  const sent = await dispatchImmediateMealNotification(
    `${content.title} (Test)`,
    content.body,
    content.largeBody,
    content.summaryText,
    `meal_test_${Date.now()}`,
    { sound: config.sound, vibrate: config.vibrate }
  );

  if (sent) {
    await syncMealNotifications(items);
  }

  return {
    success: sent,
    message: sent
      ? 'Örnek yemek menüsü bildirimi gönderildi!'
      : 'Bildirim gönderilemedi. Tarayıcı veya cihaz bildirim ayarlarını kontrol edin.',
  };
}

export async function getMealNotificationDiagnostics(
  menuItems?: MenuItem[]
): Promise<MealNotificationDiagnostics> {
  const isNative = Capacitor.isNativePlatform();
  const permission = await getNotificationPermissionStatus();
  const exactAlarmStatus = await checkAndroidExactAlarmStatus();
  const config = getMealNotificationConfig();
  const triggers = getUpcomingMealTriggers(menuItems, config);

  let scheduledCount = triggers.length;
  if (isNative) {
    try {
      const pending = await LocalNotifications.getPending();
      scheduledCount = pending.notifications.filter(
        (n) => n.id >= MEAL_NOTIFICATION_ID_START && n.id <= MEAL_NOTIFICATION_ID_END
      ).length;
    } catch {}
  }

  return {
    isNative,
    permission,
    exactAlarmStatus,
    scheduledCount,
    nextTrigger: triggers[0] || null,
  };
}

let mealWatcherStarted = false;

export function initMealNotificationWatcher(): void {
  if (typeof window === 'undefined' || mealWatcherStarted) return;
  mealWatcherStarted = true;

  const getSentLog = (): Record<string, number> => {
    try {
      const raw = localStorage.getItem(SENT_LOG_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const markAsSent = (triggerId: string) => {
    try {
      const log = getSentLog();
      log[triggerId] = Date.now();
      const cutoff = Date.now() - 5 * 24 * 60 * 60 * 1000;
      for (const key of Object.keys(log)) {
        if (log[key] < cutoff) delete log[key];
      }
      localStorage.setItem(SENT_LOG_KEY, JSON.stringify(log));
    } catch {}
  };

  // Web/PWA foreground due-check (skipped on native Android because AlarmManager delivers natively without duplicates)
  const checkDueWebMealNotifications = async () => {
    if (Capacitor.isNativePlatform()) return;
    const config = getMealNotificationConfig();
    if (!config.enabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = new Date();
    const dow = now.getDay();
    if (dow === 0 || dow === 6) return;

    const dateIso = getLocalIsoDate(now);
    const events = resolveCalendarEvents();
    if (config.skipHolidays && isOfficialHoliday(dateIso, events)) return;

    const items = resolveMenuItems();
    const todayMenu = findMenuItemForDate(now, items);
    const sentLog = getSentLog();
    const nowMs = now.getTime();

    const slots: Array<{ slot: 'primary' | 'second'; time: string }> = [
      { slot: 'primary', time: sanitizeTimeHHMM(config.primaryTime, DEFAULT_CONFIG.primaryTime) },
    ];
    if (config.secondReminderEnabled) {
      const second = sanitizeTimeHHMM(config.secondTime, DEFAULT_CONFIG.secondTime);
      if (second !== slots[0].time) {
        slots.push({ slot: 'second', time: second });
      }
    }

    for (const s of slots) {
      const [hh, mm] = s.time.split(':').map(Number);
      const targetMs = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        hh,
        mm,
        0,
        0
      ).getTime();

      const diff = nowMs - targetMs;
      // Fire if within [-15s, +3min] of scheduled meal reminder time
      if (diff >= -15_000 && diff <= 180_000) {
        const triggerId = `meal_${dateIso}_${s.slot}_${s.time.replace(':', '')}`;
        if (!sentLog[triggerId]) {
          markAsSent(triggerId);
          const content = formatMealNotificationContent(todayMenu, s.time, s.slot);
          await dispatchImmediateMealNotification(
            content.title,
            content.body,
            content.largeBody,
            content.summaryText,
            triggerId,
            { sound: config.sound, vibrate: config.vibrate }
          );
        }
      }
    }
  };

  // Initial sync using cached menu immediately, then refresh from live API so Android AlarmManager stays current
  syncMealNotifications();
  getMenu()
    .then((freshMenu) => {
      if (Array.isArray(freshMenu) && freshMenu.length > 0) {
        syncMealNotifications(freshMenu);
      }
    })
    .catch(() => {});

  window.setInterval(checkDueWebMealNotifications, 20_000);
  checkDueWebMealNotifications();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncMealNotifications();
      checkDueWebMealNotifications();
    }
  });

  window.addEventListener('focus', () => {
    checkDueWebMealNotifications();
  });

  window.addEventListener(MENU_UPDATED_EVENT, (ev: Event) => {
    const custom = ev as CustomEvent<MenuItem[]>;
    syncMealNotifications(Array.isArray(custom.detail) ? custom.detail : undefined);
  });

  window.addEventListener(MEAL_NOTIFICATION_CONFIG_CHANGED_EVENT, () => {
    syncMealNotifications();
    checkDueWebMealNotifications();
  });
}
