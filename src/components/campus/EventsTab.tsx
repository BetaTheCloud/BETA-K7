import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Clock, MapPin, ChevronRight, ExternalLink } from '../icons/AdaptiveIcon';
import { CampusEvent } from '../../types';
import { DetailModalItem } from '../DetailModal';
import { cleanDuplicateTitle, parseDateToTimestamp } from '../../lib/utils';
import { openExternalUrl } from '../../lib/openExternal';

interface EventsTabProps {
  events: CampusEvent[];
  onSelectDetail: (item: DetailModalItem) => void;
}

export default function EventsTab({ events, onSelectDetail }: EventsTabProps) {
  const uniqueEvents = useMemo(() => {
    const seenKeys = new Set<string>();
    const seenImages = new Set<string>();
    return events
      .filter((ev) => {
        const cleanedTitle = cleanDuplicateTitle(ev.title);
        const key = (ev.url || cleanedTitle || '').trim().toLowerCase();
        const imgKey = ev.img ? ev.img.trim().toLowerCase() : '';
        if (seenKeys.has(key)) return false;
        if (imgKey && seenImages.has(imgKey)) return false;
        seenKeys.add(key);
        if (imgKey) seenImages.add(imgKey);
        return true;
      })
      .map((ev) => ({ ...ev, title: cleanDuplicateTitle(ev.title) }))
      .sort((a, b) => parseDateToTimestamp(b.date) - parseDateToTimestamp(a.date));
  }, [events]);

  return (
    <motion.div
      key="events"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {uniqueEvents.map((ev) => (
          <div
            key={ev.id}
            onClick={() =>
              onSelectDetail({
                url: ev.url,
                title: ev.title,
                imageUrl: ev.img,
                images: ev.img ? [ev.img] : [],
                date: ev.date,
                category: ev.category || 'Etkinlik',
                content: ev.content || ev.description || ev.title,
                attachments: (ev as any).attachments || []
              })
            }
            className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl overflow-hidden hover:shadow-lg transition-all flex flex-col justify-between"
          >
            <div>
              {ev.img && (
                <div className="h-44 w-full bg-stone-200 dark:bg-stone-800 overflow-hidden relative">
                  <img
                    src={ev.img}
                    alt={ev.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div className="absolute top-3 left-3 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-md text-[10px] font-semibold text-white tracking-wider uppercase">
                    {ev.category || 'Etkinlik'}
                  </div>
                </div>
              )}

              <div className="p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-[#8a2a43] dark:text-[#ff577f] font-semibold">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">
                    {(() => {
                      const raw = (ev.date || '').replace(/^Duyuru\s*Tarihi\s*:\s*/i, '').trim();
                      const dateMatch =
                        raw.match(/(\d{1,2}\s+[A-Za-zÇĞİÖŞÜçğıöşü]+\s+\d{4})/i) ||
                        raw.match(/(\d{1,2}[./-]\d{1,2}[./-]\d{4})/);
                      if (dateMatch) return dateMatch[1];
                      if (raw && !raw.toLowerCase().includes('tarih')) {
                        return raw;
                      }
                      return 'Yaklaşan';
                    })()}
                  </span>
                </div>

                <h3 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white group-hover:text-[#8a2a43] dark:group-hover:text-[#ff577f] transition-colors line-clamp-2">
                  {ev.title}
                </h3>

                {(ev.content || ev.description) && (
                  <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-3 leading-relaxed font-normal pt-0.5">
                    {ev.content || ev.description}
                  </p>
                )}

                <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-white/60 pt-1">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span>{ev.location || 'Konum için bilgi afişini referans alın.'}</span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 pt-0">
              <div className="pt-2.5 flex items-center justify-between border-t border-stone-200/50 dark:border-white/5">
                <span className="text-xs font-semibold text-[#8a2a43] dark:text-[#ff577f] flex items-center gap-1">
                  Etkinlik Detayı <ChevronRight className="w-4 h-4" />
                </span>
                {ev.url && ev.url.startsWith('http') && (
                  <a
                    href={ev.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => openExternalUrl(ev.url!, e)}
                    className="text-[11px] font-medium text-stone-400 hover:text-stone-700 dark:hover:text-white flex items-center gap-1 transition-colors z-10"
                    title="Resmi web sitesinde aç"
                  >
                    <span>Webde Gör</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
