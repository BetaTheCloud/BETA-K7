import { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import {
  FileText,
  School,
  ExternalLink,
  Search,
  X,
  Download,
  Share2
} from '../icons/AdaptiveIcon';
import { FACULTIES_FILTER_LIST } from '../../data/formsData';
import { CampusForm } from '../../types';

interface FormsTabProps {
  forms: CampusForm[];
}

export default function FormsTab({ forms }: FormsTabProps) {
  const [selectedFaculty, setSelectedFaculty] = useState<string>('all');
  const [formSearch, setFormSearch] = useState<string>('');

  const activeFacultyConfig = useMemo(() => {
    return FACULTIES_FILTER_LIST.find((f) => f.id === selectedFaculty);
  }, [selectedFaculty]);

  const filteredForms = useMemo(() => {
    return forms.filter((f) => {
      if (selectedFaculty !== 'all' && f.faculty !== selectedFaculty) return false;

      if (formSearch.trim()) {
        const q = formSearch.toLowerCase().trim();
        const matchTitle = (f.title || '').toLowerCase().includes(q);
        const matchDesc = (f.description || '').toLowerCase().includes(q);
        const matchCat = (f.category || '').toLowerCase().includes(q);
        const matchExt = (f.fileType || '').toLowerCase().includes(q);
        const matchSource = (f.sourceName || '').toLowerCase().includes(q);
        const matchFaculty = (f.faculty || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchCat && !matchExt && !matchSource && !matchFaculty) return false;
      }

      return true;
    });
  }, [forms, selectedFaculty, formSearch]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} kopyalandı: ${text}`, { duration: 3000 });
  };

  return (
    <motion.div
      key="forms"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-5"
    >
      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-3 sm:p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600 dark:text-amber-500" />
              Resmi Matbu, Fakülte ve Öğrenci Dilekçeleri
            </h3>
            <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
              K7AÜ Rektörlüğü, Öğrenci İşleri ve 12 Fakülteye ait onaylı güncel matbu form ve dilekçeler.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-stone-400">
            <span className="font-semibold text-amber-600 dark:text-amber-400">{filteredForms.length}</span>
            <span>/ {forms.length} form listeleniyor</span>
          </div>
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5 uppercase tracking-wide">
              <School className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Fakülte Seçimi (Kategoriler)
            </span>
            {selectedFaculty !== 'all' && (
              <button
                onClick={() => setSelectedFaculty('all')}
                className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold"
              >
                Tüm Fakülteleri Göster
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {FACULTIES_FILTER_LIST.map((fac) => {
              const isSelected = selectedFaculty === fac.id;
              const count =
                fac.id === 'all'
                  ? forms.length
                  : forms.filter((f) => f.faculty === fac.id).length;

              return (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => setSelectedFaculty(fac.id)}
                  className={`flex items-center justify-between p-2.5 sm:p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-amber-600 text-white border-amber-600 shadow-md ring-2 ring-amber-500/30'
                      : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-800 dark:text-white/80 hover:border-amber-500/50 hover:bg-stone-50 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0 pr-1">
                    <div className="text-xs font-bold truncate">{fac.shortName}</div>
                    <div className={`text-[10px] truncate ${isSelected ? 'text-white/80' : 'text-stone-400 dark:text-white/40'}`}>
                      {fac.id === 'all' ? 'Tüm Üniversite' : fac.name}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/70'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeFacultyConfig && activeFacultyConfig.id !== 'all' && (
          <div className="p-3.5 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/25 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <School className="w-4 h-4" />
                <span>{activeFacultyConfig.name}</span>
              </div>
              <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
                Bu fakülte için sisteme tanımlı {filteredForms.length} resmi matbu dilekçe ve form listelenmektedir.
              </p>
            </div>
            {activeFacultyConfig.sourceUrl && (
              <a
                href={activeFacultyConfig.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all shrink-0 self-start sm:self-auto"
              >
                <span>Fakülte Sayfasına Git</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        <div className="bg-stone-100/70 dark:bg-white/5 rounded-xl p-3 text-[11px] text-stone-600 dark:text-white/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border border-stone-200/60 dark:border-white/5">
          <span className="flex items-center gap-1.5 font-medium shrink-0">
            <ExternalLink className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400 shrink-0" />
            <span>Resmi Kaynak Portalları:</span>
          </span>
          <div className="flex items-center flex-wrap gap-2.5">
            {activeFacultyConfig && activeFacultyConfig.sourceUrl && (
              <a
                href={activeFacultyConfig.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-700 dark:text-amber-300 font-semibold hover:underline flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20"
              >
                <span>{activeFacultyConfig.shortName} Portalı</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <a
              href="https://ogrenciisleri.kilis.edu.tr/tr/department-forms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded"
            >
              <span>Öğrenci İşleri Portalı</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="https://www.kilis.edu.tr/tr/sayfa/matbu-formlar-7sT5d"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1 bg-blue-500/10 px-2 py-0.5 rounded"
            >
              <span>Rektörlük Matbu Portalı</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      <div className="relative">
        <input
          type="text"
          placeholder="Dilekçe adı, konu veya dosya türü ara (örn. Ek Sınav, intibak, kayıt dondurma, mazeret, docx, pdf)..."
          value={formSearch}
          onChange={(e) => setFormSearch(e.target.value)}
          className="w-full pl-11 pr-10 py-3 bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-xl text-sm focus:border-amber-500 outline-none text-stone-900 dark:text-white"
        />
        <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
        {formSearch && (
          <button
            onClick={() => setFormSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600 dark:hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {filteredForms.length === 0 ? (
        <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <h4 className="font-display font-bold text-lg text-stone-900 dark:text-white">
            Aramanızla Eşleşen Dilekçe / Form Bulunamadı
          </h4>
          <p className="text-xs text-stone-500 dark:text-white/60 max-w-md mx-auto">
            "{formSearch || (activeFacultyConfig && activeFacultyConfig.name)}" kriterleri için kayıt bulunamadı. Filtreleri sıfırlayarak tüm belgelere göz atabilirsiniz.
          </p>
          <button
            onClick={() => {
              setFormSearch('');
              setSelectedFaculty('all');
            }}
            className="px-4 py-2 bg-amber-600 text-white rounded-lg text-xs font-semibold hover:bg-amber-700 transition-colors"
          >
            Filtreleri Sıfırla
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredForms.map((form) => {
            const extUpper = (form.fileType || 'DOC').toUpperCase();
            const isWord = extUpper.includes('DOC');
            const isExcel = extUpper.includes('XLS') || extUpper.includes('XLT');
            const isPdf = extUpper.includes('PDF');
            const facultyObj = FACULTIES_FILTER_LIST.find((f) => f.id === form.faculty);
            const facultyName = facultyObj?.shortName || form.sourceName || 'Fakülte';

            return (
              <div
                key={form.id}
                className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-4 flex flex-col justify-between gap-3 hover:border-amber-500/40 hover:shadow-md transition-all group"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        <School className="w-3 h-3" />
                        {facultyName}
                      </span>

                      {form.category && form.category !== 'Genel' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/70">
                          {form.category}
                        </span>
                      )}
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider ${
                        isWord
                          ? 'bg-blue-600 text-white'
                          : isExcel
                          ? 'bg-emerald-600 text-white'
                          : isPdf
                          ? 'bg-rose-600 text-white'
                          : 'bg-stone-600 text-white'
                      }`}
                    >
                      .{extUpper}
                    </span>
                  </div>

                  <h4 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors leading-snug">
                    {form.title}
                  </h4>

                  {form.description && (
                    <p className="text-xs text-stone-500 dark:text-white/60 leading-relaxed line-clamp-2">
                      {form.description}
                    </p>
                  )}
                </div>

                <div className="pt-2.5 border-t border-stone-200/60 dark:border-white/10 flex items-center justify-between gap-2">
                  <a
                    href={form.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2 px-3 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white rounded-xl text-xs font-semibold tracking-wide transition-all shadow-sm"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Belgeyi İndir ({extUpper})</span>
                  </a>

                  <button
                    onClick={() => copyToClipboard(form.downloadUrl, 'Dilekçe indirme bağlantısı')}
                    title="İndirme bağlantısını kopyala"
                    className="p-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-600 dark:text-white/80 transition-colors shrink-0"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>

                  <a
                    href={form.sourceUrl || facultyObj?.sourceUrl || 'https://kilis.edu.tr'}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Resmi fakülte web sayfasında görüntüle"
                    className="p-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-600 dark:text-white/80 transition-colors shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
