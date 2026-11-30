import { motion } from 'motion/react';
import {
  PhoneCall,
  Users,
  Calendar,
  Bus,
  FileText,
  BookOpen,
  Trophy,
  Hotel,
  MapPin,
  GraduationCap,
  ChevronRight
} from '../icons/AdaptiveIcon';
import { CampusTabKey } from './types';

interface CampusOverviewTabProps {
  onSelectTab: (tab: CampusTabKey) => void;
  onNavigateSchedule: () => void;
}

export default function CampusOverviewTab({ onSelectTab, onNavigateSchedule }: CampusOverviewTabProps) {
  return (
    <motion.div
      key="all"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-6"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Telefon Rehberi */}
        <div
          onClick={() => onSelectTab('phonebook')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <PhoneCall className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Telefon Rehberi</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Fakülteler, bölümler, daire başkanlıkları ve santral dahililerinin hiyerarşik iletişim rehberi.
          </p>
        </div>

        {/* Personel Rehberi */}
        <div
          onClick={() => onSelectTab('directory')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Personel Rehberi</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            12 Fakülte ve tüm bölümlerin güncel akademik kadrosu, unvanları ve doğrudan iletişim adresleri.
          </p>
        </div>

        {/* Etkinlikler */}
        <div
          onClick={() => onSelectTab('events')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Calendar className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Etkinlik Takvimi</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Konferanslar, sergiler, fuarlar, paneller ve salon bilgileri.
          </p>
        </div>

        {/* Ulaşım */}
        <div
          onClick={() => onSelectTab('transport')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Bus className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Ulaşım & Dolmuş</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Kilis şehir içi dolmuş hatları (1, 2, 3 Nolu), Gaziantep seferleri ve taksi.
          </p>
        </div>

        {/* Matbu Formlar */}
        <div
          onClick={() => onSelectTab('forms')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Matbu Formlar</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Mazeret sınavı, tek ders, kayıt dondurma, yatay geçiş dilekçeleri (DOCX/PDF).
          </p>
        </div>

        {/* Kütüphane */}
        <div
          onClick={() => onSelectTab('library')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <BookOpen className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Merkez Kütüphane</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Çalışma saatleri, vize/final 7/24 salonları, kitap arama ve ödünç kuralları.
          </p>
        </div>

        {/* Spor */}
        <div
          onClick={() => onSelectTab('sports')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Trophy className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Spor</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Tesisler, yarı olimpik yüzme havuzu, fitness & spor salonu ve halı saha seans saatleri ile ücret tarifeleri.
          </p>
        </div>

        {/* Uygulama Oteli */}
        <div
          onClick={() => onSelectTab('hotel')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Hotel className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Uygulama Oteli</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Kampüs konukevi oda seçenekleri, indirimli tarifeler ve resepsiyon iletişimi.
          </p>
        </div>

        {/* Harita */}
        <div
          onClick={() => onSelectTab('map')}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <MapPin className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Görüntüle <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Harita</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Yerleşkeler: Merkez, Karataş ve Mercidabık fakülteleri, amfileri ve Google Haritalar rotası.
          </p>
        </div>

        {/* Derslerim */}
        <div
          onClick={onNavigateSchedule}
          className="cursor-pointer group bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 hover:border-amber-500/50 hover:shadow-lg transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="text-xs text-stone-400 dark:text-white/40 group-hover:text-amber-600 dark:group-hover:text-amber-400 flex items-center gap-1">
              Aç <ChevronRight className="w-4 h-4" />
            </span>
          </div>
          <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">Derslerim</h3>
          <p className="text-xs text-stone-500 dark:text-white/60 mt-1 line-clamp-2">
            Haftalık ders programınız, ders notları arşivi, PDF aktarma ve yaklaşan sınav takviminiz.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
