import { motion } from 'motion/react';
import { Bus, Clock, Compass, Info } from '../icons/AdaptiveIcon';

interface TransportTabProps {
  transport: any;
}

export default function TransportTab({ transport }: TransportTabProps) {
  if (!transport) return null;

  return (
    <motion.div
      key="transport"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-6"
    >
      {/* Şehir İçi Dolmuşlar */}
      <div className="space-y-3">
        <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white flex items-center gap-2">
          <Bus className="w-5 h-5 text-blue-500" />
          Kilis Kampüs Dolmuş Hatları
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {transport.cityRoutes?.map((route: any) => (
            <div
              key={route.id}
              className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-3 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  {route.badge}
                </span>
                <span className="text-xs font-semibold text-stone-500 dark:text-white/60">
                  {route.frequency}
                </span>
              </div>

              <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
                {route.name}
              </h4>

              <div className="text-xs text-stone-500 dark:text-white/60 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-stone-400" />
                <span>Çalışma Saatleri: {route.hours}</span>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-stone-200/60 dark:border-white/10">
                <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                  Güzergah Durakları:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {route.route?.map((stop: string, sIdx: number) => (
                    <span
                      key={sIdx}
                      className="inline-flex items-center text-[11px] px-2 py-0.5 rounded bg-stone-100 dark:bg-white/5 text-stone-700 dark:text-white/80"
                    >
                      {stop}
                    </span>
                  ))}
                </div>
              </div>

              {route.notes && (
                <p className="text-[11px] text-stone-500 dark:text-white/50 italic flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span>{route.notes}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Şehirlerarası & Havalimanı */}
      <div className="space-y-3">
        <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white flex items-center gap-2">
          <Compass className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          Gaziantep Seferleri & Havalimanı
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {transport.intercityRoutes?.map((ic: any) => (
            <div
              key={ic.id}
              className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-2"
            >
              <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
                {ic.title}
              </h4>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                Mesafe: {ic.distance}
              </p>
              {ic.frequency && (
                <p className="text-xs text-stone-600 dark:text-white/70">
                  <strong>Sefer Sıklığı:</strong> {ic.frequency}
                </p>
              )}
              {ic.departure && (
                <p className="text-xs text-stone-600 dark:text-white/70">
                  <strong>Kalkış Noktası:</strong> {ic.departure}
                </p>
              )}
              {ic.options && (
                <p className="text-xs text-stone-600 dark:text-white/70 leading-relaxed">
                  {ic.options}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
