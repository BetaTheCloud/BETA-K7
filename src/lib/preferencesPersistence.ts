/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Çift Katmanlı Kalıcı Kişiselleştirme Deposu
 *
 * Kişiselleştirme ayarlarının (tema, renk paleti, yazı tipi, ikon paketi,
 * ana sayfa düzeni, hızlı kısayollar, alt bar ve tüm servisler sıralaması)
 * localStorage kotası dolduğunda veya tarayıcı/WebView tarafından temizlendiğinde
 * sessizce kaybolmasını önler:
 * 1. localStorage yazımında QuotaExceededError oluşursa yalnızca geçici `k7_cached_*`
 *    uzak veri önbelleklerini temizleyip yazımı yeniden dener.
 * 2. Her ayarı eşzamanlı olarak IndexedDB `app_meta` deposuna aynalar.
 * 3. Açılışta localStorage'da eksik kalan herhangi bir kişiselleştirme anahtarını
 *    IndexedDB aynasından otomatik geri yükler (mevcut localStorage değerlerini asla ezmez).
 */

import { idbDeleteItem, idbGetAll, idbPutItem } from './indexedDbStorage';

export const PROTECTED_PREFERENCE_KEYS = [
  'k7_theme_mode',
  'k7_theme_palette',
  'theme',
  'k7_app_font_theme',
  'k7_selected_icon_pack',
  'k7_home_widgets_v5',
  'k7_quick_services_v5',
  'k7_bottom_nav_v1',
  'k7_campus_services_v1',
  'k7_pinned_unit',
  'k7_weather_provider',
  'k7_calendar_source_url',
  'k7_schedule_notification_config_v1',
  'k7_meal_notification_config_v1',
  'k7_library_loan_notif_config_v1',
] as const;

const PROTECTED_KEY_SET = new Set<string>(PROTECTED_PREFERENCE_KEYS);

interface AppMetaRecord {
  key: string;
  value: string;
  updatedAt: number;
}

/**
 * Evicts ONLY dispensable remote API cache keys (`k7_cached_*`) to free space
 * for user personalization preferences. Never touches user data or settings.
 */
export function evictDispensableApiCaches(): number {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 0;
  let removed = 0;
  try {
    const cacheKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('k7_cached_')) {
        cacheKeys.push(k);
      }
    }
    for (const k of cacheKeys) {
      try {
        localStorage.removeItem(k);
        removed += 1;
      } catch {}
    }
  } catch {}
  return removed;
}

/**
 * Synchronous preference read from localStorage.
 */
export function readPreference(key: string): string | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Quota-resilient write to localStorage + durable background mirror to IndexedDB `app_meta`.
 */
export function writePreference(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;

  let wroteLocal = false;
  try {
    localStorage.setItem(key, value);
    wroteLocal = true;
  } catch {
    // Likely QuotaExceededError from large k7_cached_* remote feeds: free cache and retry immediately
    evictDispensableApiCaches();
    try {
      localStorage.setItem(key, value);
      wroteLocal = true;
    } catch (retryErr) {
      console.warn(`[Prefs] Could not persist "${key}" to localStorage:`, retryErr);
    }
  }

  // Always mirror protected personalization keys into IndexedDB app_meta
  if (PROTECTED_KEY_SET.has(key)) {
    const record: AppMetaRecord = {
      key,
      value,
      updatedAt: Date.now(),
    };
    idbPutItem<AppMetaRecord>('app_meta', record).catch(() => {});
  }

  return wroteLocal;
}

/**
 * Removes a preference from both localStorage and IndexedDB mirror (used on explicit user reset).
 */
export function deletePreference(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(key);
  } catch {}
  if (PROTECTED_KEY_SET.has(key)) {
    idbDeleteItem('app_meta', key).catch(() => {});
  }
}

/**
 * Mirrors all current protected preferences in localStorage into IndexedDB `app_meta`.
 * When `pruneMissing` is true (e.g. after restoring a backup), removes keys absent from localStorage.
 */
export async function syncAllPreferencesToIndexedDb(pruneMissing = false): Promise<void> {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;

  const ops: Promise<void>[] = [];
  const now = Date.now();

  for (const key of PROTECTED_PREFERENCE_KEYS) {
    let val: string | null = null;
    try {
      val = localStorage.getItem(key);
    } catch {
      val = null;
    }

    if (typeof val === 'string') {
      ops.push(
        idbPutItem<AppMetaRecord>('app_meta', {
          key,
          value: val,
          updatedAt: now,
        }).catch(() => {})
      );
    } else if (pruneMissing) {
      ops.push(idbDeleteItem('app_meta', key).catch(() => {}));
    }
  }

  await Promise.all(ops);
}

/**
 * Startup bootstrap:
 * 1. Requests browser/WebView persistent storage so the OS won't silently evict user preferences.
 * 2. Restores any missing personalization keys in localStorage from IndexedDB `app_meta`
 *    WITHOUT ever overwriting preferences that already exist in localStorage.
 * 3. Mirrors any localStorage-only preferences into IndexedDB so future boots are protected.
 */
export async function bootstrapPreferencesPersistence(options?: {
  onRecovered?: (recoveredKeys: string[]) => void;
}): Promise<string[]> {
  if (typeof window === 'undefined') return [];

  // Ask browser/WebView for persistent storage protection (best-effort, silent)
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const alreadyPersisted =
        typeof navigator.storage.persisted === 'function'
          ? await navigator.storage.persisted().catch(() => false)
          : false;
      if (!alreadyPersisted) {
        navigator.storage.persist().catch(() => {});
      }
    }
  } catch {}

  const recoveredKeys: string[] = [];

  try {
    const metaRows = await idbGetAll<AppMetaRecord>('app_meta');
    const idbMap = new Map<string, AppMetaRecord>();
    for (const row of metaRows) {
      if (row && typeof row.key === 'string' && typeof row.value === 'string') {
        idbMap.set(row.key, row);
      }
    }

    const mirrorOps: Promise<void>[] = [];
    const now = Date.now();

    for (const key of PROTECTED_PREFERENCE_KEYS) {
      const lsVal = readPreference(key);
      const idbRow = idbMap.get(key);

      if (lsVal === null && idbRow && typeof idbRow.value === 'string') {
        // Recover missing preference from durable IndexedDB mirror
        try {
          localStorage.setItem(key, idbRow.value);
          recoveredKeys.push(key);
        } catch {
          evictDispensableApiCaches();
          try {
            localStorage.setItem(key, idbRow.value);
            recoveredKeys.push(key);
          } catch {}
        }
      } else if (typeof lsVal === 'string' && (!idbRow || idbRow.value !== lsVal)) {
        // LocalStorage is authoritative when present — keep IndexedDB mirror fresh
        mirrorOps.push(
          idbPutItem<AppMetaRecord>('app_meta', {
            key,
            value: lsVal,
            updatedAt: now,
          }).catch(() => {})
        );
      }
    }

    if (mirrorOps.length > 0) {
      await Promise.all(mirrorOps);
    }

    if (recoveredKeys.length > 0) {
      options?.onRecovered?.(recoveredKeys);
    }
  } catch (err) {
    console.warn('[Prefs] Bootstrap persistence warning:', err);
  }

  return recoveredKeys;
}
