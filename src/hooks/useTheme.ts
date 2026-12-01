/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi Tema & Renk Paleti Yönetimi
 */

import { useState, useEffect, useCallback } from 'react';
import { readPreference, writePreference } from '../lib/preferencesPersistence';

export type ThemeMode = 'light' | 'dark';
export type ThemePalette = 'k7au' | 'heritage' | 'sapphire' | 'amber' | 'minimal';

export interface ThemePaletteColors {
  primary: string;          // Ana marka rengi
  primaryHover: string;     // Vurgu hover
  secondary: string;        // İkincil kurumsal renk
  accent: string;           // Parlak vurgu
  gradient: string;         // Kurumsal degrade
  heroGradient: string;     // Ana sayfa hero hava durumu kartı degrade arka planı
  fgLight: string;          // Açık mod yüksek kontrastlı vurgu metin/ikon rengi
  fgDark: string;           // Koyu mod yüksek kontrastlı vurgu metin/ikon rengi
  softBgLight: string;      // Açık mod yumuşak ikon/rozet arka planı
  softBgDark: string;       // Koyu mod yumuşak ikon/rozet arka planı
  softBorderLight: string;  // Açık mod yumuşak kenarlık
  softBorderDark: string;   // Koyu mod yumuşak kenarlık
  activeBgLight: string;    // Açık mod aktif sekme/buton arka planı
  activeBgDark: string;     // Koyu mod aktif sekme/buton arka planı
  activeTextLight: string;  // Açık mod aktif sekme/buton metin rengi
  activeTextDark: string;   // Koyu mod aktif sekme/buton metin rengi
  badgeBg: string;          // Rozet arka planı
  badgeText: string;        // Rozet yazı rengi
  ringColor: string;        // Seçim halkası rengi
  darkBg: string;           // Koyu mod sayfa arka planı
  darkCard: string;         // Koyu mod kart arka planı
  lightBg: string;          // Açık mod sayfa arka planı
  lightCard: string;        // Açık mod kart arka planı
}

export interface ThemePaletteInfo {
  id: ThemePalette;
  name: string;
  tagline: string;
  badge: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  previewBgLight: string;
  previewBgDark: string;
  colorSwatches: string[];
  colors: ThemePaletteColors;
}

export const THEME_PALETTES: ThemePaletteInfo[] = [
  {
    id: 'k7au',
    name: 'K7AÜ Logo Kurumsal',
    tagline: 'Resmi K7AÜ Logo Renkleri: Kurumsal Bordo (#8A2A43) & Koyu Füme/Slate (#363D50)',
    badge: 'Resmi Logo',
    primaryColor: '#8a2a43',
    secondaryColor: '#363d50',
    accentColor: '#8a2a43',
    previewBgLight: '#fbf8f3',
    previewBgDark: '#1e2330',
    colorSwatches: ['#8a2a43', '#363d50', '#a83856', '#262b39'],
    colors: {
      primary: '#8a2a43',
      primaryHover: '#732236',
      secondary: '#363d50',
      accent: '#8a2a43',
      gradient: 'linear-gradient(135deg, #8a2a43 0%, #363d50 100%)',
      heroGradient: 'linear-gradient(135deg, #363d50 0%, #682034 55%, #8a2a43 100%)',
      fgLight: '#8a2a43',
      fgDark: '#ff577f',
      softBgLight: 'rgba(138, 42, 67, 0.10)',
      softBgDark: 'rgba(138, 42, 67, 0.28)',
      softBorderLight: 'rgba(138, 42, 67, 0.25)',
      softBorderDark: 'rgba(255, 87, 127, 0.36)',
      activeBgLight: '#8a2a43',
      activeBgDark: '#8a2a43',
      activeTextLight: '#ffffff',
      activeTextDark: '#ffffff',
      badgeBg: 'rgba(138, 42, 67, 0.15)',
      badgeText: '#8a2a43',
      ringColor: 'rgba(138, 42, 67, 0.35)',
      darkBg: '#1a1f2b',
      darkCard: '#262d3d',
      lightBg: '#fbf8f3',
      lightCard: '#ffffff'
    }
  },
  {
    id: 'heritage',
    name: 'Klasik Kampüs',
    tagline: 'Kilis\'in Zeytin Yeşili, Petrol Mavisi & Sıcak Taş Dokusu',
    badge: 'Kampüs',
    primaryColor: '#264653',
    secondaryColor: '#2a9d8f',
    accentColor: '#e9c46a',
    previewBgLight: '#fbf8f3',
    previewBgDark: '#172930',
    colorSwatches: ['#264653', '#2a9d8f', '#e9c46a', '#52b788'],
    colors: {
      primary: '#264653',
      primaryHover: '#1d3540',
      secondary: '#2a9d8f',
      accent: '#e9c46a',
      gradient: 'linear-gradient(135deg, #264653 0%, #2a9d8f 100%)',
      heroGradient: 'linear-gradient(135deg, #19313b 0%, #264653 55%, #236f67 100%)',
      fgLight: '#264653',
      fgDark: '#7ad3c8',
      softBgLight: 'rgba(38, 70, 83, 0.10)',
      softBgDark: 'rgba(122, 211, 200, 0.14)',
      softBorderLight: 'rgba(38, 70, 83, 0.25)',
      softBorderDark: 'rgba(122, 211, 200, 0.28)',
      activeBgLight: '#264653',
      activeBgDark: '#2a9d8f',
      activeTextLight: '#ffffff',
      activeTextDark: '#ffffff',
      badgeBg: 'rgba(42, 157, 143, 0.15)',
      badgeText: '#2a9d8f',
      ringColor: 'rgba(38, 70, 83, 0.35)',
      darkBg: '#172930',
      darkCard: '#203640',
      lightBg: '#fbf8f3',
      lightCard: '#ffffff'
    }
  },
  {
    id: 'sapphire',
    name: 'Gece Safiri',
    tagline: 'Derin Üniversite Laciverti & Kristal Safir Işıltısı',
    badge: 'Akademik',
    primaryColor: '#1e3a8a',
    secondaryColor: '#0f172a',
    accentColor: '#3b82f6',
    previewBgLight: '#f8fafc',
    previewBgDark: '#0b1222',
    colorSwatches: ['#1e3a8a', '#3b82f6', '#0f172a', '#60a5fa'],
    colors: {
      primary: '#1e3a8a',
      primaryHover: '#172554',
      secondary: '#0f172a',
      accent: '#3b82f6',
      gradient: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
      heroGradient: 'linear-gradient(135deg, #0f172a 0%, #172b66 55%, #1e3a8a 100%)',
      fgLight: '#1e3a8a',
      fgDark: '#7cb3ff',
      softBgLight: 'rgba(30, 58, 138, 0.10)',
      softBgDark: 'rgba(124, 179, 255, 0.15)',
      softBorderLight: 'rgba(30, 58, 138, 0.25)',
      softBorderDark: 'rgba(124, 179, 255, 0.28)',
      activeBgLight: '#1e3a8a',
      activeBgDark: '#2563eb',
      activeTextLight: '#ffffff',
      activeTextDark: '#ffffff',
      badgeBg: 'rgba(59, 130, 246, 0.15)',
      badgeText: '#2563eb',
      ringColor: 'rgba(30, 58, 138, 0.35)',
      darkBg: '#0b1222',
      darkCard: '#131d35',
      lightBg: '#f8fafc',
      lightCard: '#ffffff'
    }
  },
  {
    id: 'amber',
    name: 'Zümrüt & Zeytin Dalı',
    tagline: 'Kilis\'in Kadim Zeytin Bahçeleri, Doğal Zümrüt & Huzurlu Kampüs',
    badge: 'Doğal & Asil',
    primaryColor: '#1b4332',
    secondaryColor: '#081c15',
    accentColor: '#2d6a4f',
    previewBgLight: '#f4f7f5',
    previewBgDark: '#0b1612',
    colorSwatches: ['#1b4332', '#2d6a4f', '#081c15', '#74c69d'],
    colors: {
      primary: '#1b4332',
      primaryHover: '#143628',
      secondary: '#081c15',
      accent: '#2d6a4f',
      gradient: 'linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)',
      heroGradient: 'linear-gradient(135deg, #0b1f16 0%, #1b4332 55%, #245942 100%)',
      fgLight: '#1b4332',
      fgDark: '#74c69d',
      softBgLight: 'rgba(27, 67, 50, 0.10)',
      softBgDark: 'rgba(116, 198, 157, 0.15)',
      softBorderLight: 'rgba(27, 67, 50, 0.25)',
      softBorderDark: 'rgba(116, 198, 157, 0.28)',
      activeBgLight: '#1b4332',
      activeBgDark: '#2d6a4f',
      activeTextLight: '#ffffff',
      activeTextDark: '#ffffff',
      badgeBg: 'rgba(45, 106, 79, 0.15)',
      badgeText: '#1b4332',
      ringColor: 'rgba(27, 67, 50, 0.35)',
      darkBg: '#0b1612',
      darkCard: '#13231d',
      lightBg: '#f4f7f5',
      lightCard: '#ffffff'
    }
  },
  {
    id: 'minimal',
    name: 'Modern Minimalist',
    tagline: 'Apple & Vercel Saf Nötr Titanyum & Grafit Estetiği',
    badge: 'Minimal',
    primaryColor: '#18181b',
    secondaryColor: '#27272a',
    accentColor: '#71717a',
    previewBgLight: '#ffffff',
    previewBgDark: '#09090b',
    colorSwatches: ['#09090b', '#18181b', '#71717a', '#e4e4e7'],
    colors: {
      primary: '#18181b',
      primaryHover: '#09090b',
      secondary: '#27272a',
      accent: '#71717a',
      gradient: 'linear-gradient(135deg, #18181b 0%, #3f3f46 100%)',
      heroGradient: 'linear-gradient(135deg, #141417 0%, #222226 55%, #303036 100%)',
      fgLight: '#18181b',
      fgDark: '#f4f4f5',
      softBgLight: 'rgba(24, 24, 27, 0.08)',
      softBgDark: 'rgba(255, 255, 255, 0.12)',
      softBorderLight: 'rgba(24, 24, 27, 0.20)',
      softBorderDark: 'rgba(255, 255, 255, 0.22)',
      activeBgLight: '#18181b',
      activeBgDark: '#f4f4f5',
      activeTextLight: '#ffffff',
      activeTextDark: '#18181b',
      badgeBg: 'rgba(113, 113, 122, 0.15)',
      badgeText: '#3f3f46',
      ringColor: 'rgba(24, 24, 27, 0.35)',
      darkBg: '#09090b',
      darkCard: '#18181b',
      lightBg: '#ffffff',
      lightCard: '#ffffff'
    }
  }
];

export const THEME_MODE_STORAGE_KEY = 'k7_theme_mode';
export const THEME_PALETTE_STORAGE_KEY = 'k7_theme_palette';
export const THEME_CHANGED_EVENT = 'k7_theme_changed';

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  const saved = readPreference(THEME_MODE_STORAGE_KEY) || readPreference('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  try {
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
  } catch {
    return 'dark';
  }
}

export function getStoredThemePalette(): ThemePalette {
  if (typeof window === 'undefined') return 'k7au';
  const saved = readPreference(THEME_PALETTE_STORAGE_KEY) as ThemePalette | null;
  if (saved && THEME_PALETTES.some((p) => p.id === saved)) return saved;
  return 'k7au'; // Varsayılan Resmi K7AÜ Bordo & Füme
}

/**
 * Applies the currently stored theme & palette to the document DOM WITHOUT
 * mutating localStorage or broadcasting events (safe to call on app startup).
 */
export function syncThemeToDocumentFromStorage(): { mode: ThemeMode; palette: ThemePalette } {
  const mode = getStoredThemeMode();
  const palette = getStoredThemePalette();
  applyThemeToDocument(mode, palette);
  return { mode, palette };
}

function commitThemeUpdate(nextMode: ThemeMode, nextPalette: ThemePalette): void {
  applyThemeToDocument(nextMode, nextPalette);
  writePreference(THEME_MODE_STORAGE_KEY, nextMode);
  writePreference('theme', nextMode);
  writePreference(THEME_PALETTE_STORAGE_KEY, nextPalette);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(THEME_CHANGED_EVENT, {
        detail: { mode: nextMode, palette: nextPalette },
      })
    );
  }
}

export function setStoredThemeMode(mode: ThemeMode): void {
  const currentPalette = getStoredThemePalette();
  commitThemeUpdate(mode, currentPalette);
}

export function setStoredThemePalette(palette: ThemePalette): void {
  const currentMode = getStoredThemeMode();
  commitThemeUpdate(currentMode, palette);
}

export function toggleStoredThemeMode(): ThemeMode {
  const nextMode: ThemeMode = getStoredThemeMode() === 'light' ? 'dark' : 'light';
  const currentPalette = getStoredThemePalette();
  commitThemeUpdate(nextMode, currentPalette);
  return nextMode;
}

export function applyThemeToDocument(mode: ThemeMode, palette: ThemePalette) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // Clear existing palette & mode classes
  root.classList.remove('light', 'dark', 'palette-k7au', 'palette-heritage', 'palette-sapphire', 'palette-amber', 'palette-minimal');

  // Add updated classes
  root.classList.add(mode);
  root.classList.add(`palette-${palette}`);

  // Set data attributes
  root.setAttribute('data-theme-mode', mode);
  root.setAttribute('data-theme-palette', palette);

  // Inject CSS Custom Properties for live styling
  const pInfo = THEME_PALETTES.find((p) => p.id === palette) || THEME_PALETTES[0];
  const isDark = mode === 'dark';

  root.style.setProperty('--brand-primary', pInfo.colors.primary);
  root.style.setProperty('--brand-primary-hover', pInfo.colors.primaryHover);
  root.style.setProperty('--brand-secondary', pInfo.colors.secondary);
  root.style.setProperty('--brand-accent', pInfo.colors.accent);
  root.style.setProperty('--brand-gradient', pInfo.colors.gradient);
  root.style.setProperty('--hero-gradient', pInfo.colors.heroGradient);
  root.style.setProperty('--brand-fg', isDark ? pInfo.colors.fgDark : pInfo.colors.fgLight);
  root.style.setProperty('--brand-soft-bg', isDark ? pInfo.colors.softBgDark : pInfo.colors.softBgLight);
  root.style.setProperty('--brand-soft-border', isDark ? pInfo.colors.softBorderDark : pInfo.colors.softBorderLight);
  root.style.setProperty('--brand-active-bg', isDark ? pInfo.colors.activeBgDark : pInfo.colors.activeBgLight);
  root.style.setProperty('--brand-active-text', isDark ? pInfo.colors.activeTextDark : pInfo.colors.activeTextLight);
  root.style.setProperty('--brand-badge-bg', pInfo.colors.badgeBg);
  root.style.setProperty('--brand-badge-text', pInfo.colors.badgeText);
  root.style.setProperty('--brand-ring', pInfo.colors.ringColor);

  const surfaceBg = isDark ? pInfo.colors.darkBg : pInfo.colors.lightBg;
  const cardBg = isDark ? pInfo.colors.darkCard : pInfo.colors.lightCard;
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.09)' : '#e2e8f0';

  root.style.setProperty('--brand-surface-bg', surfaceBg);
  root.style.setProperty('--brand-card-bg', cardBg);
  root.style.setProperty('--app-bg', surfaceBg);
  root.style.setProperty('--app-card', cardBg);
  root.style.setProperty('--app-border', borderColor);
  root.style.setProperty('--app-header-bg', isDark ? `${cardBg}f0` : `${cardBg}f5`);
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(getStoredThemeMode);
  const [palette, setPaletteState] = useState<ThemePalette>(getStoredThemePalette);

  // Subscribe cleanly to authoritative theme events & cross-tab storage updates
  // (Never write to localStorage inside useEffect — prevents multi-instance overwrite races!)
  useEffect(() => {
    const syncStateFromStorage = () => {
      const nextMode = getStoredThemeMode();
      const nextPalette = getStoredThemePalette();
      setThemeState(nextMode);
      setPaletteState(nextPalette);
    };

    const handleThemeChange = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: ThemeMode; palette?: ThemePalette }>).detail;
      if (detail) {
        if (detail.mode === 'light' || detail.mode === 'dark') {
          setThemeState(detail.mode);
        }
        if (detail.palette && THEME_PALETTES.some((p) => p.id === detail.palette)) {
          setPaletteState(detail.palette);
        }
      } else {
        syncStateFromStorage();
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === THEME_MODE_STORAGE_KEY ||
        e.key === THEME_PALETTE_STORAGE_KEY ||
        e.key === 'theme'
      ) {
        const next = syncThemeToDocumentFromStorage();
        setThemeState(next.mode);
        setPaletteState(next.palette);
      }
    };

    window.addEventListener(THEME_CHANGED_EVENT, handleThemeChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(THEME_CHANGED_EVENT, handleThemeChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    toggleStoredThemeMode();
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setStoredThemeMode(mode);
  }, []);

  const setPalette = useCallback((p: ThemePalette) => {
    setStoredThemePalette(p);
  }, []);

  return {
    theme,
    palette,
    toggleTheme,
    setTheme,
    setPalette,
    palettes: THEME_PALETTES
  };
}
