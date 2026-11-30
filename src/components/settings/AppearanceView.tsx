/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import toast from 'react-hot-toast';
import {
  Check,
  MoonStar,
  Palette,
  RotateCcw,
  SunMedium,
} from '../icons/AdaptiveIcon';
import AdaptiveIcon from '../icons/AdaptiveIcon';
import K7Logo from '../K7Logo';
import { ThemeMode, ThemePalette, ThemePaletteInfo } from '../../hooks/useTheme';
import { FONT_THEMES, FontThemeId, applyFontTheme } from '../../lib/fontStorage';
import { ICON_PACKS, IconPackId } from '../../lib/iconPackStorage';
import { SettingsSection } from './SettingsPrimitives';
import { cn } from '../../lib/utils';

export type AppearanceFocusSection = 'palette' | 'font' | 'icons';

interface AppearanceViewProps {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  palette: ThemePalette;
  palettes: ThemePaletteInfo[];
  setPalette: (palette: ThemePalette) => void;
  selectedFont: FontThemeId;
  onSelectFont: (fontId: FontThemeId) => void;
  selectedIconPack: IconPackId;
  onSelectIconPack: (pack: IconPackId) => void;
  initialFocus?: AppearanceFocusSection;
}

const PREVIEW_ICONS = ['Calendar', 'MapPin', 'ChefHat', 'GraduationCap', 'Bell'] as const;

export default function AppearanceView({
  theme,
  setTheme,
  palette,
  palettes,
  setPalette,
  selectedFont,
  onSelectFont,
  selectedIconPack,
  onSelectIconPack,
}: AppearanceViewProps) {
  const handleResetAll = () => {
    setPalette('k7au');
    applyFontTheme('jakarta');
    onSelectFont('jakarta');
    onSelectIconPack('lucide');
    toast.success('Görünüm varsayılana sıfırlandı');
  };

  return (
    <div className="space-y-6">
      {/* 1. Theme Mode Segmented Control */}
      <SettingsSection title="Tema Modu">
        <div className="p-2">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={cn(
                'min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap',
                theme === 'light'
                  ? 'bg-white dark:bg-[#232f48] text-stone-900 dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              )}
            >
              <SunMedium className="w-4 h-4 shrink-0" />
              <span>Açık Mod</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={cn(
                'min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap',
                theme === 'dark'
                  ? 'bg-white dark:bg-[#232f48] text-stone-900 dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              )}
            >
              <MoonStar className="w-4 h-4 shrink-0" />
              <span>Koyu Mod</span>
            </button>
          </div>
        </div>
      </SettingsSection>

      {/* 2. Color Palettes */}
      <SettingsSection
        title="Renk Paleti"
        footer="Seçtiğiniz renk paleti tüm sayfalara anında uygulanır."
      >
        {palettes.map((p) => {
          const isSelected = palette === p.id;
          const isOfficial = p.id === 'k7au';

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPalette(p.id);
                toast.success(`${p.name} paleti uygulandı`, { duration: 1600 });
              }}
              className={cn(
                'w-full min-h-[58px] px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer',
                isSelected
                  ? 'bg-[var(--brand-soft-bg)]/60'
                  : 'hover:bg-stone-50 dark:hover:bg-white/[0.04]'
              )}
            >
              {isOfficial ? (
                <K7Logo className="w-9 h-9 shrink-0" />
              ) : (
                <div
                  style={{ backgroundColor: p.primaryColor }}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                >
                  <Palette className="w-4 h-4 text-white" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                    {p.name}
                  </span>
                  {isOfficial && (
                    <span className="text-xs text-[var(--brand-fg)] font-medium shrink-0">
                      · Varsayılan
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  {p.colorSwatches.slice(0, 4).map((swatch, idx) => (
                    <span
                      key={idx}
                      style={{ backgroundColor: swatch }}
                      className="w-3.5 h-3.5 rounded-full border border-black/10 dark:border-white/20 inline-block"
                    />
                  ))}
                </div>
              </div>

              <div
                className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors',
                  isSelected
                    ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)]'
                    : 'border border-stone-300 dark:border-white/25'
                )}
              >
                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </button>
          );
        })}
      </SettingsSection>

      {/* 3. Font Family */}
      <SettingsSection
        title="Yazı Tipi"
        footer="Seçilen yazı tipi oluşturduğunuz PDF rapor ve ders programlarına da yansır."
      >
        {FONT_THEMES.map((font) => {
          const isSelected = selectedFont === font.id;

          return (
            <button
              key={font.id}
              type="button"
              onClick={() => {
                onSelectFont(font.id);
                applyFontTheme(font.id);
                toast.success(`${font.name} yazı tipi uygulandı`, { duration: 1600 });
              }}
              className={cn(
                'w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer',
                isSelected
                  ? 'bg-[var(--brand-soft-bg)]/60'
                  : 'hover:bg-stone-50 dark:hover:bg-white/[0.04]'
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span
                    style={{ fontFamily: font.fontDisplay }}
                    className="text-sm font-semibold text-stone-900 dark:text-white truncate"
                  >
                    {font.name}
                  </span>
                  <span className="text-xs text-stone-400 dark:text-stone-500 truncate">
                    · {font.familyLabel}
                  </span>
                </div>
                <p
                  style={{ fontFamily: font.fontSans }}
                  className="text-[13px] text-stone-600 dark:text-stone-300 truncate mt-1 tabular-nums"
                >
                  {font.previewSample}
                </p>
              </div>

              <div
                className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors',
                  isSelected
                    ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)]'
                    : 'border border-stone-300 dark:border-white/25'
                )}
              >
                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </button>
          );
        })}
      </SettingsSection>

      {/* 4. Icon Pack */}
      <SettingsSection title="İkon Paketi">
        {ICON_PACKS.map((pack) => {
          const isSelected = selectedIconPack === pack.id;

          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => {
                onSelectIconPack(pack.id);
                toast.success(`${pack.name} seçildi`, { duration: 1600 });
              }}
              className={cn(
                'w-full min-h-[64px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer',
                isSelected
                  ? 'bg-[var(--brand-soft-bg)]/60'
                  : 'hover:bg-stone-50 dark:hover:bg-white/[0.04]'
              )}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                    {pack.name}
                  </span>
                  {pack.id === 'lucide' && (
                    <span className="text-xs text-stone-400 dark:text-stone-500 shrink-0">
                      · Varsayılan
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                  {PREVIEW_ICONS.map((iconName) => (
                    <span
                      key={iconName}
                      className="w-6 h-6 rounded-md bg-stone-100 dark:bg-white/[0.07] flex items-center justify-center"
                    >
                      <AdaptiveIcon name={iconName} pack={pack.id} className="w-3.5 h-3.5" />
                    </span>
                  ))}
                </div>
              </div>

              <div
                className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors',
                  isSelected
                    ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)]'
                    : 'border border-stone-300 dark:border-white/25'
                )}
              >
                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </button>
          );
        })}
      </SettingsSection>

      {/* Subtle Reset Row */}
      <div className="pt-1 flex justify-center">
        <button
          type="button"
          onClick={handleResetAll}
          className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-[var(--brand-fg)] hover:bg-stone-100 dark:hover:bg-white/[0.05] flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Görünümü Varsayılana Sıfırla</span>
        </button>
      </div>
    </div>
  );
}
