import { motion } from 'motion/react';
import AdaptiveIcon, { ChevronRight } from '../icons/AdaptiveIcon';
import { CampusTabKey } from './types';
import {
  CampusServiceConfig,
  DEFAULT_CAMPUS_SERVICES,
} from '../../lib/campusServicesStorage';
import { cn } from '../../lib/utils';

interface CampusOverviewTabProps {
  services?: CampusServiceConfig[];
  onSelectTab: (tab: CampusTabKey) => void;
  onNavigateSchedule: () => void;
  onNavigateRoute?: (path: string) => void;
}

export default function CampusOverviewTab({
  services = DEFAULT_CAMPUS_SERVICES,
  onSelectTab,
  onNavigateSchedule,
  onNavigateRoute,
}: CampusOverviewTabProps) {
  const visibleServices = services.filter((s) => s.visible);

  return (
    <motion.div
      key="all"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleServices.map((service) => {
          const handleClick = () => {
            if (service.tabKey) {
              onSelectTab(service.tabKey);
            } else if (service.route && onNavigateRoute) {
              onNavigateRoute(service.route);
            } else {
              onNavigateSchedule();
            }
          };

          return (
            <button
              key={service.id}
              type="button"
              onClick={handleClick}
              className="text-left cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-fg)]"
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={cn(
                    'w-11 h-11 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform',
                    service.iconBgClass
                  )}
                >
                  <AdaptiveIcon name={service.iconName} className="w-5 h-5" />
                </div>
                <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1 whitespace-nowrap">
                  {service.actionLabel} <ChevronRight className="w-4 h-4" />
                </span>
              </div>
              <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">
                {service.title}
              </h3>
              <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
                {service.description}
              </p>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}
