import { motion } from 'motion/react';
import {
  Trophy,
  ExternalLink,
  Globe,
  FileSpreadsheet,
  ZoomIn,
  Clock,
  Check,
  HelpCircle
} from '../icons/AdaptiveIcon';
import { openExternalUrl } from '../../lib/openExternal';
import { SportsSchedulePreview } from './types';

interface SportsTabProps {
  sports: any;
  onSelectSchedule: (item: SportsSchedulePreview) => void;
}

export default function SportsTab({ sports, onSelectSchedule }: SportsTabProps) {
  if (!sports) return null;

  return (
    <motion.div
      key="sports"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-6"
    >
      <div className="bg-gradient-to-br from-emerald-900 via-teal-800 to-[#182730] text-white p-5 sm:p-6 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-lg border border-emerald-500/20">
        <div className="space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            <span>K7AÜ Spor Dostu Kampüs</span>
          </div>
          <h3 className="font-display font-bold text-xl sm:text-2xl text-white">
            Spor Tesisleri, Seans Saatleri ve Ücretleri
          </h3>
          <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
            Sentetik Halı Saha, Yarı Olimpik Yüzme Havuzu ve Fitness Salonu seans tabloları, kadın/erkek gün ve saatleri ile güncel fiyat listelerine aşağıdan ulaşabilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap md:flex-col gap-2.5 shrink-0">
          <a
            href={sports.reservationUrl || 'https://rezervasyon.kilis.edu.tr/'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => openExternalUrl(sports.reservationUrl || 'https://rezervasyon.kilis.edu.tr/', e)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs sm:text-sm rounded-2xl transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <span>Online Rezervasyon Yap</span>
            <ExternalLink className="w-4 h-4" />
          </a>

          {sports.sksOfficialUrl && (
            <a
              href={sports.sksOfficialUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => openExternalUrl(sports.sksOfficialUrl, e)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs rounded-xl transition-all border border-white/10 active:scale-95 cursor-pointer"
            >
              <span>SKS Spor Sayfası</span>
              <Globe className="w-3.5 h-3.5 opacity-80" />
            </a>
          )}
        </div>
      </div>

      {/* Quick SKS Official Visual Schedule & Price Hub */}
      <div className="bg-[#fcfbf9] dark:bg-[#1f3741] border border-emerald-500/30 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200/60 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                SKS Resmi Seans Tabloları & Fiyat Listeleri
              </h4>
              <p className="text-[11px] text-stone-500 dark:text-white/60">
                Resmi SKS duyuru görselleri (Kadın/erkek seans saatleri ve güncel fiyat listesi)
              </p>
            </div>
          </div>
          <a
            href={sports.sksOfficialUrl || 'https://sks.kilis.edu.tr/tr/page/5063'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-all self-start sm:self-auto cursor-pointer"
          >
            <span>sks.kilis.edu.tr/tr/page/5063</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              onSelectSchedule({
                title: 'Yüzme Havuzu Kadın - Erkek Seans Saatleri',
                subtitle: 'Haftalık kadın ve erkek seans günleri ve saat dağılım tablosu',
                facilityName: 'Yarı Olimpik Kapalı Yüzme Havuzu',
                imageUrl: 'https://sks.kilis.edu.tr/subdomain_files/sks/files/87/WhatsApp%20Image%202026-07-15%20at%2018.01.23.jpeg'
              })
            }
            className="group flex flex-col p-3 rounded-2xl bg-white dark:bg-[#264653] border border-stone-200 dark:border-white/10 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition-all text-left cursor-pointer active:scale-[0.98]"
          >
            <div className="relative h-28 w-full rounded-xl overflow-hidden bg-stone-100 dark:bg-black/30 mb-2 border border-stone-100 dark:border-white/5">
              <img
                src="https://sks.kilis.edu.tr/subdomain_files/sks/files/87/WhatsApp%20Image%202026-07-15%20at%2018.01.23.jpeg"
                alt="Yüzme Havuzu Seans Saatleri"
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold shadow">
                Havuz Seansları
              </div>
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="px-2.5 py-1 rounded-lg bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 shadow">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-400" /> Büyüt & İncele
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-stone-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
              Yüzme Havuzu Seans Tablosu
            </span>
            <span className="text-[11px] text-stone-500 dark:text-white/60 line-clamp-1 mt-0.5">
              Kadın & Erkek Seans Saatleri
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onSelectSchedule({
                title: 'Yüzme Havuzu Seans ve Ücret Tarifesi',
                subtitle: 'Öğrenci, personel, mezun ve sivil misafir seans ve abonelik ücretleri',
                facilityName: 'Yarı Olimpik Kapalı Yüzme Havuzu',
                imageUrl: 'https://sks.kilis.edu.tr/subdomain_files/sks/files/87/WhatsApp%20Image%202026-07-15%20at%2018.01.22.jpeg'
              })
            }
            className="group flex flex-col p-3 rounded-2xl bg-white dark:bg-[#264653] border border-stone-200 dark:border-white/10 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition-all text-left cursor-pointer active:scale-[0.98]"
          >
            <div className="relative h-28 w-full rounded-xl overflow-hidden bg-stone-100 dark:bg-black/30 mb-2 border border-stone-100 dark:border-white/5">
              <img
                src="https://sks.kilis.edu.tr/subdomain_files/sks/files/87/WhatsApp%20Image%202026-07-15%20at%2018.01.22.jpeg"
                alt="Yüzme Havuzu Ücret Listesi"
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-teal-600 text-white text-[10px] font-bold shadow">
                Havuz Ücretleri
              </div>
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="px-2.5 py-1 rounded-lg bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 shadow">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-400" /> Büyüt & İncele
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-stone-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
              Yüzme Havuzu Ücret Listesi
            </span>
            <span className="text-[11px] text-stone-500 dark:text-white/60 line-clamp-1 mt-0.5">
              Öğrenci, Personel & Misafir Fiyatları
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onSelectSchedule({
                title: 'Spor Salonu (Fitness) Kadın / Erkek Seansları & Fiyat Listesi',
                subtitle: 'Kadın - erkek seans saatleri ve güncel abonelik ücret tarifesi tablosu',
                facilityName: 'Fitness & Kondisyon Merkezi (Spor Salonu)',
                imageUrl: 'https://sks.kilis.edu.tr/subdomain_files/sks/files/87/G%C3%9CNCEL%20F%C4%B0YATLAR%20F%C4%B0TNES.png'
              })
            }
            className="group flex flex-col p-3 rounded-2xl bg-white dark:bg-[#264653] border border-stone-200 dark:border-white/10 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition-all text-left cursor-pointer active:scale-[0.98]"
          >
            <div className="relative h-28 w-full rounded-xl overflow-hidden bg-stone-100 dark:bg-black/30 mb-2 border border-stone-100 dark:border-white/5">
              <img
                src="https://sks.kilis.edu.tr/subdomain_files/sks/files/87/G%C3%9CNCEL%20F%C4%B0YATLAR%20F%C4%B0TNES.png"
                alt="Fitness Salonu Seans ve Fiyat Tablosu"
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-bold shadow">
                Spor Salonu & Fitness
              </div>
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="px-2.5 py-1 rounded-lg bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 shadow">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-400" /> Büyüt & İncele
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-stone-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
              Spor Salonu Seans & Fiyat
            </span>
            <span className="text-[11px] text-stone-500 dark:text-white/60 line-clamp-1 mt-0.5">
              Kadın/Erkek Saatleri & Abonelikler
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onSelectSchedule({
                title: 'Halı Saha Seans ve Ücret Listesi',
                subtitle: 'Gündüz ve gece seans tarifeleri ve saatlik ücretler',
                facilityName: 'Sentetik Çim Halı Saha',
                imageUrl: 'https://sks.kilis.edu.tr/subdomain_files/sks/files/87/sks%20hal%C4%B1%20saha%20(1)%20(1).pdf.jpg'
              })
            }
            className="group flex flex-col p-3 rounded-2xl bg-white dark:bg-[#264653] border border-stone-200 dark:border-white/10 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition-all text-left cursor-pointer active:scale-[0.98]"
          >
            <div className="relative h-28 w-full rounded-xl overflow-hidden bg-stone-100 dark:bg-black/30 mb-2 border border-stone-100 dark:border-white/5">
              <img
                src="https://sks.kilis.edu.tr/subdomain_files/sks/files/87/sks%20hal%C4%B1%20saha%20(1)%20(1).pdf.jpg"
                alt="Halı Saha Ücret Listesi"
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold shadow">
                Halı Saha
              </div>
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="px-2.5 py-1 rounded-lg bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 shadow">
                  <ZoomIn className="w-3.5 h-3.5 text-amber-400" /> Büyüt & İncele
                </span>
              </div>
            </div>
            <span className="text-xs font-bold text-stone-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
              Halı Saha Ücret Listesi
            </span>
            <span className="text-[11px] text-stone-500 dark:text-white/60 line-clamp-1 mt-0.5">
              Gündüz / Gece Seans Tarifesi
            </span>
          </button>
        </div>
      </div>

      {/* Facility Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {sports.facilities?.map((f: any) => (
          <div
            key={f.id}
            className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-3xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3.5">
              {f.coverImage && (
                <div className="relative h-44 sm:h-48 w-full rounded-2xl overflow-hidden bg-stone-100 dark:bg-black/20 border border-stone-200/60 dark:border-white/10">
                  <img
                    src={f.coverImage}
                    alt={f.name}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  {f.category && (
                    <div className="absolute top-3 left-3 px-3 py-1 rounded-xl bg-black/65 backdrop-blur-md text-white text-[11px] font-bold tracking-wide">
                      {f.category}
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <h4 className="font-display font-bold text-lg sm:text-xl text-stone-900 dark:text-white">
                    {f.name}
                  </h4>
                </div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{f.specs}</p>
                <p className="text-xs text-stone-600 dark:text-white/70 leading-relaxed mt-1.5">{f.info}</p>
              </div>

              {f.hours && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs font-medium text-amber-900 dark:text-amber-200">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>
                    <strong>Seans Saatleri:</strong> {f.hours}
                  </span>
                </div>
              )}

              {f.branches && f.branches.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {f.branches.map((b: string, bIdx: number) => (
                    <span
                      key={bIdx}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-white/10 text-[11px] font-semibold text-stone-700 dark:text-white/80 border border-stone-200/60 dark:border-white/10"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}

              {f.images && f.images.length > 0 && (
                <div className="pt-2 border-t border-stone-200/60 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-white">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Resmi Seans & Fiyat Belgeleri:</span>
                    </div>
                    <span className="text-[10px] text-stone-400 dark:text-white/40">Büyütmek için tıklayın</span>
                  </div>

                  <div className={`grid grid-cols-1 ${f.images.length > 1 ? 'sm:grid-cols-2' : ''} gap-2.5`}>
                    {f.images.map((img: any, imgIdx: number) => (
                      <button
                        key={imgIdx}
                        type="button"
                        onClick={() =>
                          onSelectSchedule({
                            title: img.title,
                            subtitle: img.subtitle,
                            facilityName: f.name,
                            imageUrl: img.url
                          })
                        }
                        className="group relative flex flex-col text-left p-3 rounded-2xl bg-white dark:bg-[#1f3741] border border-stone-200 dark:border-white/10 hover:border-emerald-500 dark:hover:border-emerald-400 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="relative h-32 w-full rounded-xl overflow-hidden bg-stone-100 dark:bg-black/30 mb-2 border border-stone-100 dark:border-white/5">
                          <img
                            src={img.url}
                            alt={img.title}
                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                          {img.badge && (
                            <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-stone-900/80 backdrop-blur-sm text-white text-[10px] font-bold shadow">
                              {img.badge}
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]">
                            <span className="px-2.5 py-1 rounded-lg bg-black/80 text-white text-[11px] font-bold flex items-center gap-1 shadow">
                              <ZoomIn className="w-3.5 h-3.5 text-amber-400" />
                              <span>Büyüt & İncele</span>
                            </span>
                          </div>
                        </div>

                        <span className="text-xs font-bold text-stone-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                          {img.title}
                        </span>
                        {img.subtitle && (
                          <span className="text-[10px] text-stone-400 dark:text-white/50 line-clamp-1 mt-0.5">
                            {img.subtitle}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-stone-200/60 dark:border-white/10 flex items-center justify-between gap-3">
              {f.bookingUrl && (
                <a
                  href={f.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => openExternalUrl(f.bookingUrl, e)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl transition-all shadow-sm active:scale-95 cursor-pointer"
                >
                  <span>Rezervasyon Yap</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <span className="text-[11px] text-stone-400 dark:text-white/40 italic">
                Kilis 7 Aralık Ünv. SKS
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-3 shadow-sm">
          <h4 className="font-display font-bold text-base text-stone-900 dark:text-white flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Rezervasyon Nasıl Yapılır?
          </h4>
          <div className="space-y-2 text-xs text-stone-600 dark:text-white/70">
            {sports.reservationSteps?.map((step: string, sIdx: number) => (
              <div key={sIdx} className="flex items-start gap-2">
                <div className="w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {sIdx + 1}
                </div>
                <span className="leading-relaxed">{step.replace(/^\d+\.\s*/, '')}</span>
              </div>
            ))}
          </div>
          <div className="pt-2 text-xs text-stone-400 border-t border-stone-100 dark:border-white/5">
            <strong>Danışma & İletişim:</strong> {sports.contactPhone}
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-transparent border border-amber-500/30 rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
              <HelpCircle className="w-3.5 h-3.5" />
              Görüş & Öneri
            </span>
            <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
              Spor Dostu Kampüs Memnuniyet Anketi
            </h4>
            <p className="text-xs text-stone-600 dark:text-white/70 leading-relaxed">
              Spor tesislerimizin kalitesini ve hizmet seanslarını geliştirmek için resmi memnuniyet anketimize katılabilirsiniz.
            </p>
          </div>

          <a
            href={
              sports.surveyUrl ||
              'https://docs.google.com/forms/d/e/1FAIpQLSfzlMmVodJScaaNNWPxzZWvZc5_pfOlYJlZ-UwTHA-DbAZmuw/viewform'
            }
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) =>
              openExternalUrl(
                sports.surveyUrl ||
                  'https://docs.google.com/forms/d/e/1FAIpQLSfzlMmVodJScaaNNWPxzZWvZc5_pfOlYJlZ-UwTHA-DbAZmuw/viewform',
                e
              )
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all shadow active:scale-95 cursor-pointer self-start"
          >
            <span>Ankete Katıl</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </motion.div>
  );
}
