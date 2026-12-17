import { motion } from 'motion/react';
import { MapPin, PhoneCall, Info } from '../icons/AdaptiveIcon';

interface HotelTabProps {
  hotel: any;
}

export default function HotelTab({ hotel }: HotelTabProps) {
  if (!hotel) return null;

  return (
    <motion.div
      key="hotel"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-6"
    >
      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-xl text-stone-900 dark:text-white">
              {hotel.name}
            </h3>
            <p className="text-xs text-stone-500 dark:text-white/60 mt-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-stone-400" />
              <span>{hotel.location}</span>
            </p>
          </div>

          <a
            href={`tel:${hotel.phone.replace(/\s+/g, '')}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--brand-active-bg)] hover:opacity-90 text-[var(--brand-active-text)] rounded-xl text-xs font-semibold tracking-wide self-start transition-all"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Resepsiyonu Ara (Dahili: {hotel.extension})</span>
          </a>
        </div>

        <div className="p-3 bg-amber-500/10 rounded-xl border border-amber-500/20 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{hotel.pricingNotes}</span>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
          Oda Tipleri & Özellikleri
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {hotel.roomTypes?.map((room: any, rIdx: number) => (
            <div
              key={rIdx}
              className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-2"
            >
              <h5 className="font-display font-bold text-base text-stone-900 dark:text-white">
                {room.type}
              </h5>
              <p className="text-xs text-stone-500 dark:text-white/60 leading-relaxed">
                {room.features}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
          Restoran & Hizmet Saatleri
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {hotel.services?.map((srv: any, sIdx: number) => (
            <div
              key={sIdx}
              className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-xl p-4"
            >
              <h6 className="font-bold text-sm text-stone-800 dark:text-white">{srv.name}</h6>
              <p className="text-xs text-stone-500 dark:text-white/60 mt-1">{srv.hours}</p>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
