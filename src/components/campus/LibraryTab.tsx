import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Search,
  ExternalLink,
  Users,
  Globe,
  Info,
  Clock,
  Calendar,
  Compass,
  AlertCircle,
  FileCheck,
  CheckCircle2
} from '../icons/AdaptiveIcon';
import { getLibraryLiveStatus, type LibraryStatusMode } from '../../lib/libraryStatus';
import { getCalendarEvents } from '../../mockData';
import type { CalendarEvent } from '../../types';
import LibraryLoanTracker from './LibraryLoanTracker';

interface LibraryTabProps {
  library: any;
}

const STATUS_STYLES: Record<
  LibraryStatusMode,
  { container: string; icon: string; badgeText: string; subText: string }
> = {
  open: {
    container:
      'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/30',
    icon: 'text-emerald-700 dark:text-emerald-300',
    badgeText: 'text-emerald-800 dark:text-emerald-200',
    subText: 'text-emerald-700/80 dark:text-emerald-300/80',
  },
  exam_24_7: {
    container:
      'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/30',
    icon: 'text-amber-700 dark:text-amber-300',
    badgeText: 'text-amber-900 dark:text-amber-200',
    subText: 'text-amber-800/80 dark:text-amber-300/80',
  },
  closing_soon: {
    container:
      'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/30',
    icon: 'text-amber-700 dark:text-amber-300',
    badgeText: 'text-amber-900 dark:text-amber-200',
    subText: 'text-amber-800/80 dark:text-amber-300/80',
  },
  closed: {
    container:
      'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/30',
    icon: 'text-rose-700 dark:text-rose-300',
    badgeText: 'text-rose-800 dark:text-rose-200',
    subText: 'text-rose-700/80 dark:text-rose-300/80',
  },
  holiday_closed: {
    container:
      'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/30',
    icon: 'text-rose-700 dark:text-rose-300',
    badgeText: 'text-rose-800 dark:text-rose-200',
    subText: 'text-rose-700/80 dark:text-rose-300/80',
  },
};

export default function LibraryTab({ library }: LibraryTabProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[] | undefined>(undefined);

  useEffect(() => {
    const updateClock = () => setNow(new Date());
    const interval = window.setInterval(updateClock, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') updateClock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getCalendarEvents()
      .then((events) => {
        if (active && Array.isArray(events) && events.length > 0) {
          setCalendarEvents(events);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const liveStatus = useMemo(
    () => getLibraryLiveStatus(library?.hours, now, calendarEvents),
    [library?.hours, now, calendarEvents]
  );

  if (!library) return null;

  const style = STATUS_STYLES[liveStatus.mode];
  const StatusIcon =
    liveStatus.mode === 'open' || liveStatus.mode === 'exam_24_7'
      ? CheckCircle2
      : liveStatus.mode === 'holiday_closed'
        ? AlertCircle
        : Clock;

  const isWeekdayActive =
    liveStatus.activeScheduleType === 'weekday' && liveStatus.mode !== 'holiday_closed';
  const isWeekendActive =
    liveStatus.activeScheduleType === 'weekend' && liveStatus.mode !== 'holiday_closed';
  const isExamActive = liveStatus.activeScheduleType === 'exams';

  return (
    <motion.div
      key="library"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-6"
    >
      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <h3 className="font-display font-bold text-xl text-stone-900 dark:text-white">
                {library.name}
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-white/60 mt-1 flex-wrap">
              <span>
                Danışma: <strong>{library.phone || '0348 814 26 66'}</strong>
              </span>
              <span>•</span>
              <span>
                Ödünç-İade Bankosu: <strong>Dahili 1338</strong>
              </span>
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl px-3.5 py-2 border self-start sm:self-auto max-w-full ${style.container}`}
          >
            <div className={`flex items-center gap-2 text-xs font-bold tabular-nums ${style.badgeText}`}>
              <StatusIcon className={`w-4 h-4 shrink-0 ${style.icon}`} />
              <span>{liveStatus.fullLabel}</span>
            </div>
            <div className={`text-[11px] mt-0.5 tabular-nums ${style.subText}`}>
              <span>
                {liveStatus.istanbulDayLabel} · {liveStatus.istanbulTimeStr}
              </span>
              {liveStatus.subNote && <span> · {liveStatus.subNote}</span>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-stone-200/60 dark:border-white/10">
          <div
            className={`rounded-xl p-3.5 border transition-colors ${
              isWeekdayActive
                ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300/70 dark:border-emerald-500/35'
                : 'bg-stone-50 dark:bg-white/5 border-stone-100 dark:border-white/5'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-stone-500 dark:text-white/55 uppercase tracking-wider">
                Hafta İçi
              </span>
              {isWeekdayActive && (
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Bugün geçerli
                </span>
              )}
            </div>
            <span className="font-display font-bold text-base text-stone-800 dark:text-white tabular-nums block mt-0.5">
              {library.hours?.weekday || '08:00 – 22:00'}
            </span>
          </div>

          <div
            className={`rounded-xl p-3.5 border transition-colors ${
              isWeekendActive
                ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-300/70 dark:border-emerald-500/35'
                : 'bg-stone-50 dark:bg-white/5 border-stone-100 dark:border-white/5'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-stone-500 dark:text-white/55 uppercase tracking-wider">
                Hafta Sonu
              </span>
              {isWeekendActive && (
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Bugün geçerli
                </span>
              )}
            </div>
            <span className="font-display font-bold text-base text-stone-800 dark:text-white tabular-nums block mt-0.5">
              {library.hours?.weekend || '09:00 – 18:00'}
            </span>
          </div>

          <div
            className={`rounded-xl p-3.5 border transition-colors ${
              isExamActive
                ? 'bg-amber-100/80 dark:bg-amber-950/40 border-amber-400/80 dark:border-amber-400/50'
                : 'bg-amber-500/10 border-amber-500/20'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider">
                Vize / Final Dönemleri
              </span>
              {isExamActive && (
                <span className="text-[10px] font-bold text-amber-800 dark:text-amber-200">
                  Aktif dönem
                </span>
              )}
            </div>
            <span className="font-display font-bold text-sm text-amber-800 dark:text-amber-200 block mt-0.5">
              {library.hours?.exams || '7/24 Kesintisiz Açık (İkramlı)'}
            </span>
          </div>
        </div>

        <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <a
            href={library.catalogUrl || 'https://yordam.kilis.edu.tr/'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold tracking-wide shadow-md transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>Katalogda Kitap Ara (Yordam)</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <a
            href={library.accountUrl || 'https://yordam.kilis.edu.tr/'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-3 bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white rounded-xl text-xs font-semibold transition-colors border border-stone-200 dark:border-white/10"
          >
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Kütüphane Hesabım / Uzatma</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <a
            href={library.vetisUrl || 'https://yordam.kilis.edu.tr/vetisbt/'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-3 bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white rounded-xl text-xs font-semibold transition-colors border border-stone-200 dark:border-white/10"
          >
            <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Kampüs Dışı Erişim (VETİS)</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>

      <LibraryLoanTracker accountUrl={library.accountUrl || 'https://yordam.kilis.edu.tr/'} />

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white flex items-center gap-2">
            <Info className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            Kitap Ödünç, İade & Uzatma Yönergeleri
          </h4>
          <a
            href={library.officialGuideUrl || 'https://kutuphane.kilis.edu.tr/tr/page/4172'}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold flex items-center gap-1"
          >
            <span>Resmi Yönerge Sayfası</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <BookOpen className="w-4 h-4" />
              <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                1. Kitap Ödünç Alma İşlemi
              </h5>
            </div>
            <ul className="text-xs text-stone-600 dark:text-white/80 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>
                Kütüphane binasının <strong>giriş katında yer alan Ödünç-İade Bankosu</strong>'ndan veya,
              </li>
              <li>
                Giriş katındaki <strong>K-Matik (Self-Check Otomasyon Cihazı)</strong> üzerinden öğrenci/personel kimliğinizle doğrudan alınabilir.
              </li>
            </ul>
          </div>

          <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <Clock className="w-4 h-4" />
              <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                2. Kitap İade Etme İşlemi (Nerede ve Nasıl?)
              </h5>
            </div>
            <ul className="text-xs text-stone-600 dark:text-white/80 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>
                Giriş katındaki <strong>Ödünç-İade Bankosu</strong>'ndan,
              </li>
              <li>
                Giriş katındaki <strong>K-Matik</strong> cihazı üzerinden,
              </li>
              <li>
                Kütüphane bina girişinde bulunan <strong>RFID Akıllı İade Sistemi (7/24 Kesintisiz İade Kutusu)</strong> ile mesai saatleri dışında da iade edilebilir.
              </li>
            </ul>
          </div>

          <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
              <Calendar className="w-4 h-4" />
              <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                3. Ödünç Süresi Uzatma (En Fazla 2 Defa)
              </h5>
            </div>
            <ul className="text-xs text-stone-600 dark:text-white/80 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>Ödünç-İade Bankosu'ndan bizzat,</li>
              <li>
                <strong>0 348 814 26 66 (Dahili: 1338)</strong> banko telefonunu arayarak,
              </li>
              <li>Giriş katındaki K-Matik cihazından veya,</li>
              <li>
                Online Kütüphane Hesabı (
                <a href="https://yordam.kilis.edu.tr/" target="_blank" rel="noreferrer" className="text-amber-600 underline">
                  yordam.kilis.edu.tr
                </a>
                ) üzerinden sürenizi 2 kez uzatabilirsiniz (Başka üye ayırtmadıysa).
              </li>
            </ul>
          </div>

          <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5 shadow-sm">
            <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
              <Users className="w-4 h-4" />
              <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                4. Ödünçteki Kitap İçin Ayırtma (Rezervasyon)
              </h5>
            </div>
            <ul className="text-xs text-stone-600 dark:text-white/80 space-y-1.5 list-disc list-inside leading-relaxed">
              <li>Ödünç-İade Bankosu, Dahili 1338 telefonu veya online kütüphane hesabından ayırtma yapılabilir.</li>
              <li>
                Ayırtılan kitap iade edildiğinde okuyucu için <strong>3 iş günü</strong> boyunca ayırtma rafında bekletilir. Teslim alınmazsa genel rafa çıkar.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
          Üye Gruplarına Göre Kitap Sayıları ve Ödünç Süreleri
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-xl overflow-hidden shadow-sm">
            <thead className="bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 font-bold border-b border-[#e6e2d6] dark:border-white/10">
              <tr>
                <th className="p-3.5">Üye Grubu</th>
                <th className="p-3.5">Ödünç Kitap Sayısı</th>
                <th className="p-3.5">Ödünç Süresi</th>
                <th className="p-3.5">Uzatma Hakkı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e6e2d6] dark:divide-white/10">
              {(library.borrowingRules || []).map((rule: any, rIdx: number) => (
                <tr key={rIdx} className="hover:bg-stone-50 dark:hover:bg-white/5 transition-colors">
                  <td className="p-3.5 font-semibold text-stone-800 dark:text-white">{rule.user}</td>
                  <td className="p-3.5 text-amber-600 dark:text-amber-400 font-bold">{rule.bookCount}</td>
                  <td className="p-3.5 font-medium">{rule.duration}</td>
                  <td className="p-3.5 text-stone-500 dark:text-white/60">{rule.renewCount || '2 Kez Uzatma'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              Kat Yerleşim Planı & Kitap Salonları (Kongre Kütüphanesi Sistemi)
            </h4>
            <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
              Kitaplar konularına göre 1. ve 2. kat salonlarında yer almaktadır. Her iki katta yer numarası fişi veren Katalog Bilgisayarları mevcuttur.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          <div className="border border-stone-200 dark:border-white/10 rounded-xl p-4 bg-white/50 dark:bg-white/5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200/60 dark:border-white/10">
              <span className="font-display font-bold text-sm text-stone-900 dark:text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                2. Kat Kitap Salonu
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                Referans, Felsefe, Tarih
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-amber-600 dark:text-amber-400 font-mono block">Ref.</strong>
                <span className="text-stone-600 dark:text-white/70">Referans Kitaplar (Ansiklopedi, Sözlük)</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-amber-600 dark:text-amber-400 font-mono block">A -</strong>
                <span className="text-stone-600 dark:text-white/70">Genel Eserler</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-amber-600 dark:text-amber-400 font-mono block">B -</strong>
                <span className="text-stone-600 dark:text-white/70">Felsefe, Psikoloji, Din</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-amber-600 dark:text-amber-400 font-mono block">C -</strong>
                <span className="text-stone-600 dark:text-white/70">Arkeoloji, Nümizmatik, Biyografi</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5 sm:col-span-2">
                <strong className="text-amber-600 dark:text-amber-400 font-mono block">D, E, F -</strong>
                <span className="text-stone-600 dark:text-white/70">Dünya Tarihi, Avrupa, Asya, Afrika ve Amerika Tarihleri</span>
              </div>
            </div>
          </div>

          <div className="border border-stone-200 dark:border-white/10 rounded-xl p-4 bg-white/50 dark:bg-white/5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200/60 dark:border-white/10">
              <span className="font-display font-bold text-sm text-stone-900 dark:text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                1. Kat Kitap Salonu
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                Edebiyat, Sosyal, Fen, Tıp & Teknoloji
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono block">P -</strong>
                <span className="text-stone-600 dark:text-white/70">Dil ve Edebiyat (Şiir, Hikâye, Roman)</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono block">H, J, K -</strong>
                <span className="text-stone-600 dark:text-white/70">Sosyal Bilimler, Siyaset, Hukuk</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono block">Q, R -</strong>
                <span className="text-stone-600 dark:text-white/70">Fen Bilimleri, Tıp & Sağlık</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5">
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono block">T, S -</strong>
                <span className="text-stone-600 dark:text-white/70">Teknoloji (Mühendislikler), Tarım</span>
              </div>
              <div className="p-2 rounded bg-stone-50 dark:bg-white/5 sm:col-span-2">
                <strong className="text-emerald-600 dark:text-emerald-400 font-mono block">G, L, M, N, Z -</strong>
                <span className="text-stone-600 dark:text-white/70">Coğrafya, Eğitim, Müzik, Sanat, Büyük Boy Kitaplar Rafı</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/25 rounded-2xl p-4 sm:p-5 space-y-2.5">
          <h5 className="font-display font-bold text-sm text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            Gecikme Cezası & Önemli Kurallar
          </h5>
          <ul className="text-xs text-amber-800 dark:text-amber-200/90 space-y-1.5 list-disc list-inside leading-relaxed">
            <li>
              Ödünç süresini aşan her gün için <strong>günlük 1 TL</strong> gecikme cezası uygulanır.
            </li>
            <li>Gecikme borcu bulunan ve materyali iade etmeyen üyeye yeni kitap verilmez.</li>
            <li>Bir başka kişi adına kitap ödünç alınamaz ve devredilemez.</li>
            <li>90 günü aşan gecikmelerde resmi uyarı tebliğ edilir ve yasal/disiplin işlemi başlatılır.</li>
          </ul>
        </div>

        <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-2.5 shadow-sm">
          <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-rose-500" />
            Ödünç Verilemeyecek Materyaller
          </h5>
          <p className="text-xs text-stone-500 dark:text-white/60">
            Aşağıdaki eserler sadece kütüphane salonları içerisinde incelenebilir:
          </p>
          <ul className="text-xs text-stone-700 dark:text-white/80 space-y-1.5 list-disc list-inside leading-relaxed">
            <li>
              <strong>Rezerv Kitaplar:</strong> Akademisyenlerin talep ettiği ders kitapları
            </li>
            <li>Yayınlanmamış Yüksek Lisans ve Doktora Tezleri</li>
            <li>Yazma Eserler ve Nadir Matbu Eserler</li>
            <li>Başvuru Eserleri (Almanak, Dizin, Sözlük, Ansiklopedi vb.)</li>
          </ul>
        </div>
      </div>

      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-3 shadow-sm">
        <h4 className="font-display font-bold text-base text-stone-900 dark:text-white flex items-center gap-2">
          <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          Abone Olunan Akademik Veritabanları
        </h4>
        <div className="flex flex-wrap gap-2">
          {(library.databases || []).map((db: string, dIdx: number) => (
            <span
              key={dIdx}
              className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/10 text-xs font-medium text-stone-700 dark:text-white/80 border border-stone-200/50 dark:border-white/10"
            >
              {db}
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
