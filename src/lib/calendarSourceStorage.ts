/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Akademik Takvim Kaynak URL Yönetimi
 */

export const DEFAULT_CALENDAR_SOURCE_URL = 'https://ogrenciisleri.kilis.edu.tr/tr/page/6461';
export const CALENDAR_SOURCE_STORAGE_KEY = 'k7_calendar_source_url';
export const CALENDAR_SOURCE_CACHE_META_KEY = 'k7_cached_calendar_source_url';
export const CALENDAR_SOURCE_CHANGED_EVENT = 'k7_calendar_source_changed';

export interface CalendarSourceValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
}

/**
 * Validates that a candidate academic calendar URL belongs strictly to an official kilis.edu.tr domain.
 */
export function validateCalendarSourceUrl(rawUrl: string): CalendarSourceValidationResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Lütfen geçerli bir web sayfası adresi girin.' };
  }

  let withScheme = trimmed;
  if (!/^https?:\/\//i.test(withScheme)) {
    withScheme = `https://${withScheme}`;
  }

  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: 'Yalnızca http veya https adresleri desteklenmektedir.' };
    }
    if (parsed.username || parsed.password) {
      return { valid: false, error: 'Geçersiz adres formatı.' };
    }

    const host = parsed.hostname.toLowerCase();
    if (host !== 'kilis.edu.tr' && !host.endsWith('.kilis.edu.tr')) {
      return {
        valid: false,
        error: 'Güvenlik gereği yalnızca resmi kilis.edu.tr uzantılı sayfalar eklenebilir.'
      };
    }

    if (parsed.pathname.toLowerCase().endsWith('.pdf')) {
      return {
        valid: false,
        error: 'Bu adres doğrudan bir PDF dosyasıdır. Lütfen takvim tablosunun bulunduğu web sayfası linkini girin.'
      };
    }

    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: 'Geçerli bir URL formatı değil (Örn: https://ogrenciisleri.kilis.edu.tr/tr/page/...).' };
  }
}

export function getCustomCalendarUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(CALENDAR_SOURCE_STORAGE_KEY);
    if (!stored || !stored.trim()) return null;
    if (stored.trim() === DEFAULT_CALENDAR_SOURCE_URL) return null;
    return stored.trim();
  } catch {
    return null;
  }
}

export function getActiveCalendarUrl(): string {
  return getCustomCalendarUrl() || DEFAULT_CALENDAR_SOURCE_URL;
}

export function isUsingCustomCalendarUrl(): boolean {
  return Boolean(getCustomCalendarUrl());
}

export function saveCustomCalendarUrl(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = url.trim();
    if (!normalized || normalized === DEFAULT_CALENDAR_SOURCE_URL) {
      localStorage.removeItem(CALENDAR_SOURCE_STORAGE_KEY);
    } else {
      localStorage.setItem(CALENDAR_SOURCE_STORAGE_KEY, normalized);
    }
    window.dispatchEvent(new CustomEvent(CALENDAR_SOURCE_CHANGED_EVENT, { detail: { url: getActiveCalendarUrl() } }));
  } catch {
    // Ignore storage errors
  }
}

export function resetCustomCalendarUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CALENDAR_SOURCE_STORAGE_KEY);
    localStorage.removeItem('k7_cached_calendar');
    localStorage.removeItem(CALENDAR_SOURCE_CACHE_META_KEY);
    window.dispatchEvent(new CustomEvent(CALENDAR_SOURCE_CHANGED_EVENT, { detail: { url: DEFAULT_CALENDAR_SOURCE_URL } }));
  } catch {
    // Ignore storage errors
  }
}

export function getCachedCalendarSourceMeta(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(CALENDAR_SOURCE_CACHE_META_KEY);
  } catch {
    return null;
  }
}

export function setCachedCalendarSourceMeta(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CALENDAR_SOURCE_CACHE_META_KEY, url);
  } catch {
    // Ignore storage errors
  }
}
