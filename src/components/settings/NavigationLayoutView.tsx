/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Alt Bar ve Tüm Servisler Menü Düzeni Ayar Görünümleri
 */

import toast from 'react-hot-toast';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from '../icons/AdaptiveIcon';
import AdaptiveIcon from '../icons/AdaptiveIcon';
import {
  BOTTOM_NAV_MAX_VISIBLE,
  BOTTOM_NAV_MIN_VISIBLE,
  BottomNavItemConfig,
  BottomNavItemId,
  moveBottomNavItem,
  resetBottomNavConfigs,
  saveBottomNavConfigs,
  toggleBottomNavVisibility,
} from '../../lib/bottomNavStorage';
import {
  CAMPUS_SERVICES_MIN_VISIBLE,
  CampusServiceConfig,
  CampusServiceId,
  moveCampusService,
  resetCampusServicesConfigs,
  saveCampusServicesConfigs,
  toggleCampusServiceVisibility,
} from '../../lib/campusServicesStorage';
import { SettingsSection, SettingsToggle } from './SettingsPrimitives';
import { cn } from '../../lib/utils';

const GRID_COLS_CLASS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

interface BottomNavLayoutViewProps {
  bottomNavConfigs: BottomNavItemConfig[];
  setBottomNavConfigs: React.Dispatch<React.SetStateAction<BottomNavItemConfig[]>>;
}

export function BottomNavLayoutView({
  bottomNavConfigs,
  setBottomNavConfigs,
}: BottomNavLayoutViewProps) {
  const visibleItems = bottomNavConfigs.filter((item) => item.visible);
  const gridColsClass = GRID_COLS_CLASS[visibleItems.length] || 'grid-cols-5';

  const handleMove = (id: BottomNavItemId, direction: 'up' | 'down') => {
    const updated = moveBottomNavItem(bottomNavConfigs, id, direction);
    setBottomNavConfigs(updated);
    saveBottomNavConfigs(updated);
  };

  const handleToggle = (id: BottomNavItemId) => {
    const target = bottomNavConfigs.find((item) => item.id === id);
    if (!target) return;
    const activeCount = bottomNavConfigs.filter((item) => item.visible).length;

    if (target.visible && activeCount <= BOTTOM_NAV_MIN_VISIBLE) {
      toast.error(`Alt barda en az ${BOTTOM_NAV_MIN_VISIBLE} sekme açık kalmalıdır.`);
      return;
    }

    if (!target.visible && activeCount >= BOTTOM_NAV_MAX_VISIBLE) {
      toast.error(
        `Alt barda en fazla ${BOTTOM_NAV_MAX_VISIBLE} sekme gösterilebilir. Yeni eklemek için önce birini kapatın.`
      );
      return;
    }

    const updated = toggleBottomNavVisibility(bottomNavConfigs, id);
    setBottomNavConfigs(updated);
    saveBottomNavConfigs(updated);
  };

  const handleReset = () => {
    const defaults = resetBottomNavConfigs();
    setBottomNavConfigs(defaults);
    toast.success('Alt bar menüsü varsayılana sıfırlandı');
  };

  // Track left-to-right slot index for currently active tabs
  const activeOrderMap = new Map<BottomNavItemId, number>();
  visibleItems.forEach((item, idx) => activeOrderMap.set(item.id, idx + 1));

  return (
    <div className="space-y-5">
      {/* Live Left-to-Right Preview of the Mobile Bottom Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            Canlı Alt Bar Önizlemesi
          </span>
          <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {visibleItems.length} / {BOTTOM_NAV_MAX_VISIBLE} sekme aktif
          </span>
        </div>

        <div className="rounded-[20px] bg-white dark:bg-[#162036] border border-stone-200/80 dark:border-white/[0.08] shadow-xs overflow-hidden">
          <div className={cn('grid h-[60px] px-1.5', gridColsClass)}>
            {visibleItems.map((item, idx) => {
              const isPrimaryPreview = idx === 0;
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-center justify-center h-full px-1 select-none"
                >
                  <div
                    className={cn(
                      'flex items-center justify-center w-9 h-6 rounded-[9px] transition-colors',
                      isPrimaryPreview
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                        : 'text-stone-500 dark:text-white/60'
                    )}
                  >
                    <AdaptiveIcon name={item.iconName} className="w-4 h-4" />
                  </div>
                  <span
                    className={cn(
                      'text-[10px] leading-none tracking-tight whitespace-nowrap mt-1 max-w-full truncate',
                      isPrimaryPreview
                        ? 'font-bold text-stone-900 dark:text-white'
                        : 'font-medium text-stone-500 dark:text-white/55'
                    )}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reorder & Visibility Controls */}
      <SettingsSection
        title="Alt Bar Sıralaması ve Sekmeler"
        footer="Yukarı/aşağı oklarla soldan sağa sekme sırasını değiştirebilir, en fazla 5 sekmeyi alt barda gösterebilirsiniz."
        action={
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-[var(--brand-fg)] flex items-center gap-1 cursor-pointer py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Sıfırla</span>
          </button>
        }
      >
        {bottomNavConfigs.map((item, index) => {
          const isFirst = index === 0;
          const isLast = index === bottomNavConfigs.length - 1;
          const slotNumber = activeOrderMap.get(item.id);

          return (
            <div
              key={item.id}
              className={cn(
                'min-h-[60px] px-3 py-2.5 flex items-center gap-2.5 transition-opacity',
                !item.visible && 'opacity-50'
              )}
            >
              <div className="flex flex-col shrink-0">
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => handleMove(item.id, 'up')}
                  aria-label={`${item.label} sola veya yukarı taşı`}
                  className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => handleMove(item.id, 'down')}
                  aria-label={`${item.label} sağa veya aşağı taşı`}
                  className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
                <AdaptiveIcon name={item.iconName} className="w-4.5 h-4.5" />
              </div>

              <div className="flex-1 min-w-0 pr-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                    {item.label}
                  </span>
                  {slotNumber !== undefined && (
                    <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500 tabular-nums shrink-0">
                      · {slotNumber}. sıra
                    </span>
                  )}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                  {item.subtitle}
                </div>
              </div>

              <SettingsToggle
                checked={item.visible}
                onChange={() => handleToggle(item.id)}
                ariaLabel={`${item.label} sekmesini alt barda aç veya kapat`}
              />
            </div>
          );
        })}
      </SettingsSection>
    </div>
  );
}

interface CampusServicesLayoutViewProps {
  campusServiceConfigs: CampusServiceConfig[];
  setCampusServiceConfigs: React.Dispatch<React.SetStateAction<CampusServiceConfig[]>>;
}

export function CampusServicesLayoutView({
  campusServiceConfigs,
  setCampusServiceConfigs,
}: CampusServicesLayoutViewProps) {
  const handleMove = (id: CampusServiceId, direction: 'up' | 'down') => {
    const updated = moveCampusService(campusServiceConfigs, id, direction);
    setCampusServiceConfigs(updated);
    saveCampusServicesConfigs(updated);
  };

  const handleToggle = (id: CampusServiceId) => {
    const target = campusServiceConfigs.find((s) => s.id === id);
    if (!target) return;
    const activeCount = campusServiceConfigs.filter((s) => s.visible).length;

    if (target.visible && activeCount <= CAMPUS_SERVICES_MIN_VISIBLE) {
      toast.error(`Tüm Servisler menüsünde en az ${CAMPUS_SERVICES_MIN_VISIBLE} servis açık kalmalıdır.`);
      return;
    }

    const updated = toggleCampusServiceVisibility(campusServiceConfigs, id);
    setCampusServiceConfigs(updated);
    saveCampusServicesConfigs(updated);
  };

  const handleReset = () => {
    const defaults = resetCampusServicesConfigs();
    setCampusServiceConfigs(defaults);
    toast.success('Tüm Servisler menüsü varsayılana sıfırlandı');
  };

  return (
    <div className="space-y-5">
      <SettingsSection
        title="Tüm Servisler Sıralaması ve Görünürlük"
        footer="Oklarla Hızlı Kampüs Servisleri 'Tüm Servisler' ekranındaki sekme ve kart sırasını değiştirebilir, anahtarlarla gizleyebilirsiniz."
        action={
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-[var(--brand-fg)] flex items-center gap-1 cursor-pointer py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Sıfırla</span>
          </button>
        }
      >
        {campusServiceConfigs.map((service, index) => {
          const isFirst = index === 0;
          const isLast = index === campusServiceConfigs.length - 1;

          return (
            <div
              key={service.id}
              className={cn(
                'min-h-[60px] px-3 py-2.5 flex items-center gap-2.5 transition-opacity',
                !service.visible && 'opacity-50'
              )}
            >
              <div className="flex flex-col shrink-0">
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => handleMove(service.id, 'up')}
                  aria-label={`${service.title} yukarı taşı`}
                  className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => handleMove(service.id, 'down')}
                  aria-label={`${service.title} aşağı taşı`}
                  className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
                <AdaptiveIcon name={service.iconName} className="w-4.5 h-4.5" />
              </div>

              <div className="flex-1 min-w-0 pr-1">
                <div className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                  {service.title}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                  {service.shortDesc}
                </div>
              </div>

              <SettingsToggle
                checked={service.visible}
                onChange={() => handleToggle(service.id)}
                ariaLabel={`${service.title} servisini aç veya kapat`}
              />
            </div>
          );
        })}
      </SettingsSection>
    </div>
  );
}
