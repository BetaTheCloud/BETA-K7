/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from '../icons/AdaptiveIcon';
import AdaptiveIcon from '../icons/AdaptiveIcon';
import {
  QuickServiceConfig,
  QuickServiceId,
  moveQuickService,
  resetQuickServicesConfigs,
  saveQuickServicesConfigs,
  toggleQuickServiceVisibility,
} from '../../lib/quickServicesStorage';
import {
  WidgetConfig,
  WidgetId,
  moveWidget,
  resetHomeWidgetConfigs,
  saveHomeWidgetConfigs,
  toggleWidgetVisibility,
} from '../../lib/widgetStorage';
import { SettingsSection, SettingsToggle } from './SettingsPrimitives';
import { cn } from '../../lib/utils';

export type HomeLayoutSubTab = 'quick_services' | 'widgets';

interface HomeLayoutViewProps {
  initialSubTab?: HomeLayoutSubTab;
  quickServiceConfigs: QuickServiceConfig[];
  setQuickServiceConfigs: React.Dispatch<React.SetStateAction<QuickServiceConfig[]>>;
  widgetConfigs: WidgetConfig[];
  setWidgetConfigs: React.Dispatch<React.SetStateAction<WidgetConfig[]>>;
}

export default function HomeLayoutView({
  initialSubTab = 'quick_services',
  quickServiceConfigs,
  setQuickServiceConfigs,
  widgetConfigs,
  setWidgetConfigs,
}: HomeLayoutViewProps) {
  const [subTab, setSubTab] = useState<HomeLayoutSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const visibleShortcutsCount = quickServiceConfigs.filter((s) => s.visible).length;
  const visibleWidgetsCount = widgetConfigs.filter((w) => w.visible).length;

  const handleMoveShortcut = (id: QuickServiceId, direction: 'up' | 'down') => {
    setQuickServiceConfigs((prev) => {
      const updated = moveQuickService(prev, id, direction);
      saveQuickServicesConfigs(updated);
      return updated;
    });
  };

  const handleToggleShortcut = (id: QuickServiceId) => {
    setQuickServiceConfigs((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target) return prev;
      const activeCount = prev.filter((s) => s.visible).length;
      if (target.visible && activeCount <= 2) {
        toast.error('En az 2 hızlı kısayol açık kalmalıdır.');
        return prev;
      }
      const updated = toggleQuickServiceVisibility(prev, id);
      saveQuickServicesConfigs(updated);
      return updated;
    });
  };

  const handleResetShortcuts = () => {
    const defaults = resetQuickServicesConfigs();
    setQuickServiceConfigs(defaults);
    toast.success('Hızlı kısayollar varsayılana sıfırlandı');
  };

  const handleMoveWidget = (id: WidgetId, direction: 'up' | 'down') => {
    setWidgetConfigs((prev) => {
      const updated = moveWidget(prev, id, direction);
      saveHomeWidgetConfigs(updated);
      return updated;
    });
  };

  const handleToggleWidget = (id: WidgetId) => {
    setWidgetConfigs((prev) => {
      const target = prev.find((w) => w.id === id);
      if (!target) return prev;
      const activeCount = prev.filter((w) => w.visible).length;
      if (target.visible && activeCount <= 1) {
        toast.error('En az 1 ana sayfa bölümü açık kalmalıdır.');
        return prev;
      }
      const updated = toggleWidgetVisibility(prev, id);
      saveHomeWidgetConfigs(updated);
      return updated;
    });
  };

  const handleResetWidgets = () => {
    const defaults = resetHomeWidgetConfigs();
    setWidgetConfigs(defaults);
    toast.success('Ana sayfa bölümleri varsayılana sıfırlandı');
  };

  return (
    <div className="space-y-5">
      {/* Clean 2-way Segmented Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-200/70 dark:bg-white/[0.07]">
        <button
          type="button"
          onClick={() => setSubTab('quick_services')}
          className={cn(
            'min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums',
            subTab === 'quick_services'
              ? 'bg-white dark:bg-[#232f48] text-stone-900 dark:text-white shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          )}
        >
          Hızlı Kısayollar ({visibleShortcutsCount})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('widgets')}
          className={cn(
            'min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums',
            subTab === 'widgets'
              ? 'bg-white dark:bg-[#232f48] text-stone-900 dark:text-white shadow-xs'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          )}
        >
          Ana Sayfa Bölümleri ({visibleWidgetsCount})
        </button>
      </div>

      {subTab === 'quick_services' ? (
        <>
          <SettingsSection
            title="Kısayol Sıralaması ve Görünürlük"
            footer="Oklarla sırayı değiştirebilir, anahtarlarla ana sayfada gizleyebilirsiniz."
            action={
              <button
                type="button"
                onClick={handleResetShortcuts}
                className="text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-[var(--brand-fg)] flex items-center gap-1 cursor-pointer py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sıfırla</span>
              </button>
            }
          >
            {quickServiceConfigs.map((service, index) => {
              const isFirst = index === 0;
              const isLast = index === quickServiceConfigs.length - 1;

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
                      onClick={() => handleMoveShortcut(service.id, 'up')}
                      aria-label={`${service.title} yukarı taşı`}
                      className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMoveShortcut(service.id, 'down')}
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
                      {service.subtitle}
                    </div>
                  </div>

                  <SettingsToggle
                    checked={service.visible}
                    onChange={() => handleToggleShortcut(service.id)}
                    ariaLabel={`${service.title} kısayolunu aç veya kapat`}
                  />
                </div>
              );
            })}
          </SettingsSection>
        </>
      ) : (
        <>
          <SettingsSection
            title="Ana Sayfa Kart Sıralaması"
            footer="Değişiklikler ana sayfa ekranına anında uygulanır."
            action={
              <button
                type="button"
                onClick={handleResetWidgets}
                className="text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-[var(--brand-fg)] flex items-center gap-1 cursor-pointer py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sıfırla</span>
              </button>
            }
          >
            {widgetConfigs.map((widget, index) => {
              const isFirst = index === 0;
              const isLast = index === widgetConfigs.length - 1;

              return (
                <div
                  key={widget.id}
                  className={cn(
                    'min-h-[60px] px-3 py-2.5 flex items-center gap-2.5 transition-opacity',
                    !widget.visible && 'opacity-50'
                  )}
                >
                  <div className="flex flex-col shrink-0">
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => handleMoveWidget(widget.id, 'up')}
                      aria-label={`${widget.title} yukarı taşı`}
                      className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMoveWidget(widget.id, 'down')}
                      aria-label={`${widget.title} aşağı taşı`}
                      className="w-7 h-6 flex items-center justify-center rounded-md text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-20 cursor-pointer transition-colors"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
                    <AdaptiveIcon name={widget.iconName} className="w-4.5 h-4.5" />
                  </div>

                  <div className="flex-1 min-w-0 pr-1">
                    <div className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                      {widget.title}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                      {widget.shortDesc}
                    </div>
                  </div>

                  <SettingsToggle
                    checked={widget.visible}
                    onChange={() => handleToggleWidget(widget.id)}
                    ariaLabel={`${widget.title} bölümünü aç veya kapat`}
                  />
                </div>
              );
            })}
          </SettingsSection>
        </>
      )}
    </div>
  );
}
