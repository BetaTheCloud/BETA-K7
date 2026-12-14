/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Tamamen Yerel (Çevrimdışı) Yedekleme ve Geri Yükleme Servisi
 * Bulut veya harici sunucu kullanmadan tüm ders programı, notlar ve uygulama ayarlarını
 * tek bir doğrulanmış JSON dosyasına yedekler ve geri yükler (Web & Android APK uyumlu).
 */

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { applyThemeToDocument, THEME_CHANGED_EVENT, THEME_PALETTES, ThemeMode, ThemePalette } from '../hooks/useTheme';
import { applyFontThemeToDocument, FONT_CHANGED_EVENT, FONT_THEMES, FontThemeId } from './fontStorage';
import { forceSyncAllToIndexedDb } from './indexedDbStorage';
import { evictDispensableApiCaches, syncAllPreferencesToIndexedDb } from './preferencesPersistence';

export const BACKUP_APP_ID = 'k7au-campus';
export const BACKUP_SCHEMA_VERSION = 1;
export const LAST_BACKUP_AT_KEY = 'k7_last_backup_at_v1';
const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety cap

export const ACADEMIC_BACKUP_KEYS = [
  'k7_schedule_courses_v4',
  'k7_schedule_exams_v4',
  'k7_schedule_active_grade',
  'k7_course_notes_v1',
  'k7_manual_completed_courses_v1',
  'k7_schedule_assignments_v1',
  'k7_schedule_assignments_init_v1',
  'k7_attendance_v1',
  'k7_daily_attendance_v1',
  'k7_gpa_courses_v1',
  'k7_calorie_gender',
  'k7_calorie_goal',
  'k7_calorie_tracker_v2',
  'k7_academy_profile_v1',
  'k7_academy_section_progress_v1',
  'k7_academy_groups_v1',
  'k7_academy_thesis_v1',
  'k7_academy_office_card_v1',
  'k7_academy_outcome_matrix_v1',
  'k7_academy_cv_v1',
  'k7_academy_meeting_minutes_v1',
  'k7_academy_incentive_v1',
  'k7_library_loans_v1',
] as const;

export const SETTINGS_BACKUP_KEYS = [
  'k7_theme_mode',
  'k7_theme_palette',
  'theme',
  'k7_app_font_theme',
  'k7_selected_icon_pack',
  'k7_home_widgets_v5',
  'k7_quick_services_v5',
  'k7_quick_services_v4',
  'k7_bottom_nav_v1',
  'k7_campus_services_v1',
  'k7_pinned_unit',
  'k7_schedule_notification_config_v1',
  'k7_meal_notification_config_v1',
  'k7_library_loan_notif_config_v1',
  'k7_calendar_source_url',
  'k7_weather_provider',
  'k7_welcome_guide_seen_v1',
  'k7_about_seen_v1',
  'CUSTOM_API_BASE_URL',
] as const;

const ACADEMIC_KEY_SET = new Set<string>(ACADEMIC_BACKUP_KEYS);
const SETTINGS_KEY_SET = new Set<string>(SETTINGS_BACKUP_KEYS);
const ALL_ALLOWED_KEYS = new Set<string>([...ACADEMIC_BACKUP_KEYS, ...SETTINGS_BACKUP_KEYS]);

export interface BackupSummary {
  courses: number;
  exams: number;
  notes: number;
  assignments: number;
  attendance: number;
  gpaCourses: number;
  settingsCount: number;
  totalKeys: number;
}

export interface K7LocalBackupPayload {
  app: typeof BACKUP_APP_ID;
  schemaVersion: typeof BACKUP_SCHEMA_VERSION;
  createdAt: string;
  platform: 'android-apk' | 'web';
  summary: BackupSummary;
  checksum: string;
  data: Record<string, string>;
}

export interface ExportBackupResult {
  success: boolean;
  filename: string;
  locationLabel: string;
  shared: boolean;
  payload: K7LocalBackupPayload;
}

export type ParseBackupResult =
  | {
      valid: true;
      filename: string;
      payload: K7LocalBackupPayload;
      summary: BackupSummary;
      hasAcademicData: boolean;
      hasSettingsData: boolean;
      checksumVerified: boolean;
    }
  | {
      valid: false;
      error: string;
    };

export interface RestoreOptions {
  restoreAcademic: boolean;
  restoreSettings: boolean;
}

export interface RestoreBackupResult {
  restoredKeys: number;
  summary: BackupSummary;
}

/**
 * Deterministic 32-bit FNV-1a checksum over canonical sorted key/value pairs
 * to detect truncated or corrupted backup files before modifying device data.
 */
function computeDataChecksum(data: Record<string, string>): string {
  const keys = Object.keys(data).sort();
  let hash = 0x811c9dc5;
  for (const key of keys) {
    const entry = `${key}=${data[key]}\n`;
    for (let i = 0; i < entry.length; i++) {
      hash ^= entry.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function safeJsonParse(raw?: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function summarizeBackupData(data: Record<string, string>): BackupSummary {
  const coursesParsed = safeJsonParse(data['k7_schedule_courses_v4']);
  const examsParsed = safeJsonParse(data['k7_schedule_exams_v4']);
  const notesParsed = safeJsonParse(data['k7_course_notes_v1']);
  const assignmentsParsed = safeJsonParse(data['k7_schedule_assignments_v1']);
  const attendanceParsed = safeJsonParse(data['k7_attendance_v1']);
  const gpaParsed = safeJsonParse(data['k7_gpa_courses_v1']);

  const attendanceCount = Array.isArray(attendanceParsed)
    ? attendanceParsed.length
    : attendanceParsed && typeof attendanceParsed === 'object'
      ? Object.keys(attendanceParsed as Record<string, unknown>).length
      : 0;

  let settingsCount = 0;
  for (const key of SETTINGS_BACKUP_KEYS) {
    if (typeof data[key] === 'string' && data[key].length > 0) {
      settingsCount += 1;
    }
  }

  return {
    courses: Array.isArray(coursesParsed) ? coursesParsed.length : 0,
    exams: Array.isArray(examsParsed) ? examsParsed.length : 0,
    notes: Array.isArray(notesParsed) ? notesParsed.length : 0,
    assignments: Array.isArray(assignmentsParsed) ? assignmentsParsed.length : 0,
    attendance: attendanceCount,
    gpaCourses: Array.isArray(gpaParsed) ? gpaParsed.length : 0,
    settingsCount,
    totalKeys: Object.keys(data).length,
  };
}

export function getLastBackupTimestamp(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(LAST_BACKUP_AT_KEY);
  } catch {
    return null;
  }
}

export function formatBackupDateTR(iso?: string | null): string {
  if (!iso) return 'Henüz yedek alınmadı';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Bilinmiyor';
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString('tr-TR');
  }
}

export function collectCurrentBackupData(): Record<string, string> {
  const data: Record<string, string> = {};
  if (typeof window === 'undefined') return data;

  for (const key of ALL_ALLOWED_KEYS) {
    try {
      const value = localStorage.getItem(key);
      if (typeof value === 'string') {
        data[key] = value;
      }
    } catch {
      // ignore individual read failures
    }
  }
  return data;
}

export function buildLocalBackupPayload(): K7LocalBackupPayload {
  const data = collectCurrentBackupData();
  const summary = summarizeBackupData(data);
  const checksum = computeDataChecksum(data);

  return {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    platform: Capacitor.isNativePlatform() ? 'android-apk' : 'web',
    summary,
    checksum,
    data,
  };
}

function buildBackupFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `k7au-yedek-${y}-${m}-${d}_${hh}-${mm}.json`;
}

/**
 * Exports all local user data + settings into a single JSON backup file.
 * - On Android APK (Capacitor): saves directly to Documents/K7AU-Yedekler (survives app uninstall)
 *   and optionally opens the native Share / Save sheet.
 * - On Web browser: downloads the JSON file directly to Downloads.
 */
export async function exportLocalBackupFile(options?: {
  shareOnNative?: boolean;
}): Promise<ExportBackupResult> {
  // Keep IndexedDB mirrored before exporting
  await forceSyncAllToIndexedDb().catch(() => {});

  const payload = buildLocalBackupPayload();
  const jsonContent = JSON.stringify(payload, null, 2);
  const filename = buildBackupFilename(new Date(payload.createdAt));

  let locationLabel = 'İndirilenler klasörü';
  let shared = false;

  if (Capacitor.isNativePlatform()) {
    let savedDocUri: string | null = null;

    // 1. Request Android storage permission if needed (Android 10 and below) and save to Documents/K7AU-Yedekler
    try {
      try {
        const perm = await Filesystem.checkPermissions();
        if (perm?.publicStorage !== 'granted') {
          await Filesystem.requestPermissions();
        }
      } catch {
        // Android 11+ Scoped Storage allows writing app-owned files to Documents without legacy permission
      }

      const writeRes = await Filesystem.writeFile({
        path: `K7AU-Yedekler/${filename}`,
        data: jsonContent,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      savedDocUri = writeRes.uri;
      locationLabel = `Belgeler / K7AU-Yedekler / ${filename}`;
    } catch (docErr) {
      console.warn('[Backup] Documents write fallback to Cache + Share:', docErr);
    }

    // 2. If user asked to share OR if Documents write wasn't permitted, trigger native Share sheet
    if (options?.shareOnNative || !savedDocUri) {
      let shareUri = savedDocUri;
      if (!shareUri) {
        const cacheRes = await Filesystem.writeFile({
          path: filename,
          data: jsonContent,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        });
        shareUri = cacheRes.uri;
        locationLabel = 'Paylaşım menüsü üzerinden kaydedildi';
      }

      try {
        await Share.share({
          title: 'K7AÜ Yerel Yedek Dosyası',
          text: 'Kilis 7 Aralık Üniversitesi uygulaması ders programı, notlar ve ayarlar yedeği.',
          files: [shareUri],
          dialogTitle: 'Yedek Dosyasını Kaydet veya Paylaş',
        });
        shared = true;
      } catch (shareErr: any) {
        const msg = String(shareErr?.message || '').toLowerCase();
        // If user cancelled share sheet after Documents copy already succeeded, still treat as saved
        if (!savedDocUri && !msg.includes('cancel')) {
          throw shareErr;
        }
      }
    }
  } else {
    // Web browser direct download
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
  }

  try {
    localStorage.setItem(LAST_BACKUP_AT_KEY, payload.createdAt);
  } catch {
    // ignore
  }

  return {
    success: true,
    filename,
    locationLabel,
    shared,
    payload,
  };
}

/**
 * Reads, strictly validates, and summarizes a user-selected .json backup file
 * before modifying any data on the device.
 */
export async function parseAndValidateBackupFile(file: File): Promise<ParseBackupResult> {
  if (!file) {
    return { valid: false, error: 'Lütfen bir yedek dosyası seçin.' };
  }

  if (file.size === 0) {
    return { valid: false, error: 'Seçilen yedek dosyası boş görünüyor.' };
  }

  if (file.size > MAX_BACKUP_FILE_BYTES) {
    return { valid: false, error: 'Yedek dosyası çok büyük (en fazla 5 MB desteklenir).' };
  }

  let rawText = '';
  try {
    rawText = await file.text();
  } catch {
    return { valid: false, error: 'Dosya okunamadı. Lütfen geçerli bir .json dosyası seçin.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'Geçersiz JSON biçimi. Dosya bozulmuş veya yanlış dosya seçilmiş olabilir.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Bu dosya geçerli bir K7AÜ yedek dosyası değil.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== BACKUP_APP_ID) {
    return {
      valid: false,
      error: 'Bu dosya K7AÜ uygulamasına ait bir yedek dosyası değil.',
    };
  }

  if (obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: 'Bu yedek dosyası desteklenmeyen bir sürümle oluşturulmuş.',
    };
  }

  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return {
      valid: false,
      error: 'Yedek dosyası içinde veri alanı bulunamadı.',
    };
  }

  // Strictly filter through allowlist to prevent prototype pollution or unknown key injection
  const sanitizedData: Record<string, string> = {};
  const rawData = obj.data as Record<string, unknown>;
  for (const key of Object.keys(rawData)) {
    if (!ALL_ALLOWED_KEYS.has(key)) continue;
    const val = rawData[key];
    if (typeof val === 'string') {
      sanitizedData[key] = val;
    }
  }

  if (Object.keys(sanitizedData).length === 0) {
    return {
      valid: false,
      error: 'Yedek dosyasında geri yüklenebilecek kayıt veya ayar bulunamadı.',
    };
  }

  let checksumVerified = false;
  if (typeof obj.checksum === 'string' && obj.checksum.length > 0) {
    const expected = computeDataChecksum(sanitizedData);
    if (expected !== obj.checksum) {
      return {
        valid: false,
        error: 'Yedek dosyasının bütünlük doğrulaması başarısız oldu. Dosya eksik veya değiştirilmiş olabilir.',
      };
    }
    checksumVerified = true;
  }

  const summary = summarizeBackupData(sanitizedData);
  const hasAcademicData = Object.keys(sanitizedData).some((k) => ACADEMIC_KEY_SET.has(k));
  const hasSettingsData = Object.keys(sanitizedData).some((k) => SETTINGS_KEY_SET.has(k));

  const createdAt =
    typeof obj.createdAt === 'string' && !isNaN(new Date(obj.createdAt).getTime())
      ? obj.createdAt
      : new Date().toISOString();

  const payload: K7LocalBackupPayload = {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt,
    platform: obj.platform === 'android-apk' ? 'android-apk' : 'web',
    summary,
    checksum: computeDataChecksum(sanitizedData),
    data: sanitizedData,
  };

  return {
    valid: true,
    filename: file.name,
    payload,
    summary,
    hasAcademicData,
    hasSettingsData,
    checksumVerified,
  };
}

/**
 * Restores selected categories from a validated backup payload into localStorage + IndexedDB
 * and immediately broadcasts live-update events across the running app.
 */
export async function restoreLocalBackup(
  payload: K7LocalBackupPayload,
  options: RestoreOptions
): Promise<RestoreBackupResult> {
  const keysToApply: string[] = [];
  if (options.restoreAcademic) keysToApply.push(...ACADEMIC_BACKUP_KEYS);
  if (options.restoreSettings) keysToApply.push(...SETTINGS_BACKUP_KEYS);

  let restoredKeys = 0;

  for (const key of keysToApply) {
    try {
      if (Object.prototype.hasOwnProperty.call(payload.data, key)) {
        try {
          localStorage.setItem(key, payload.data[key]);
        } catch {
          evictDispensableApiCaches();
          localStorage.setItem(key, payload.data[key]);
        }
        restoredKeys += 1;
      } else {
        // Remove stale entries in selected category that did not exist in the backup
        localStorage.removeItem(key);
      }
    } catch (err) {
      console.warn(`[Backup] Failed writing key ${key}:`, err);
    }
  }

  // Re-sync IndexedDB stores cleanly if academic data or settings were restored
  if (options.restoreAcademic) {
    await forceSyncAllToIndexedDb().catch(() => {});
  }
  if (options.restoreSettings) {
    await syncAllPreferencesToIndexedDb(true).catch(() => {});
  }

  // Immediately apply visual settings and broadcast custom events so open screens refresh live
  if (typeof window !== 'undefined') {
    if (options.restoreSettings) {
      const savedMode = localStorage.getItem('k7_theme_mode') || localStorage.getItem('theme');
      const mode: ThemeMode = savedMode === 'light' || savedMode === 'dark' ? savedMode : 'dark';
      const savedPalette = localStorage.getItem('k7_theme_palette') as ThemePalette | null;
      const palette: ThemePalette =
        savedPalette && THEME_PALETTES.some((p) => p.id === savedPalette) ? savedPalette : 'k7au';
      applyThemeToDocument(mode, palette);
      window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: { mode, palette } }));

      const savedFont = localStorage.getItem('k7_app_font_theme') as FontThemeId | null;
      const fontId: FontThemeId =
        savedFont && FONT_THEMES.some((f) => f.id === savedFont) ? savedFont : 'jakarta';
      applyFontThemeToDocument(fontId);
      window.dispatchEvent(new CustomEvent(FONT_CHANGED_EVENT, { detail: { fontId } }));

      const settingsEvents = [
        'k7_icon_pack_changed',
        'k7_home_widgets_changed',
        'k7_quick_services_changed',
        'k7_bottom_nav_changed',
        'k7_campus_services_changed',
        'k7_pinned_unit_changed',
        'k7_calendar_source_changed',
        'k7_weather_provider_changed',
        'k7_schedule_notifications_config_changed',
        'k7_meal_notification_config_changed',
        'k7_library_loan_notif_config_changed',
      ];
      settingsEvents.forEach((evt) => window.dispatchEvent(new CustomEvent(evt)));
    }

    if (options.restoreAcademic) {
      const academicEvents = [
        'k7_schedule_changed',
        'k7_schedule_updated',
        'k7_course_notes_changed',
        'k7_schedule_assignments_changed',
        'k7_attendance_changed',
        'k7_gpa_changed',
        'k7_academy_data_changed',
        'k7_library_loans_changed',
      ];
      academicEvents.forEach((evt) => window.dispatchEvent(new CustomEvent(evt)));
    }
  }

  return {
    restoredKeys,
    summary: summarizeBackupData(collectCurrentBackupData()),
  };
}
