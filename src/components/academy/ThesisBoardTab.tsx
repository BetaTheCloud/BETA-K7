import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit2,
  FileDown,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from '../icons/AdaptiveIcon';
import {
  THESIS_LEVEL_LABELS,
  THESIS_STAGES,
  ThesisAdvisee,
  ThesisLevel,
  ThesisMeetingNote,
  ThesisStage,
  getAcademicProfile,
  getThesisAdvisees,
  saveThesisAdvisees,
} from '../../lib/academyStorage';
import {
  downloadSingleThesisPdf,
  downloadThesisBoardPdf,
} from '../../lib/academyBookletExport';
import { cn } from '../../lib/utils';

interface AdviseeFormState {
  id: string | null;
  studentName: string;
  studentNo: string;
  level: ThesisLevel;
  thesisTitle: string;
  stage: ThesisStage;
  lastMeetingDate: string;
  nextDeadline: string;
  contactInfo: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const EMPTY_FORM: AdviseeFormState = {
  id: null,
  studentName: '',
  studentNo: '',
  level: 'yuksek_lisans',
  thesisTitle: '',
  stage: 'oneri',
  lastMeetingDate: getTodayIso(),
  nextDeadline: '',
  contactInfo: '',
};

function formatDateTr(iso: string): string {
  if (!iso) return '—';
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDeadlineStatus(iso: string): { label: string; className: string } | null {
  if (!iso) return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

  if (diffDays < 0) {
    return {
      label: `${Math.abs(diffDays)} gün gecikti`,
      className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Bugün teslim',
      className: 'bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-500/40',
    };
  }
  if (diffDays <= 7) {
    return {
      label: `${diffDays} gün kaldı`,
      className: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    };
  }
  return {
    label: `${diffDays} gün kaldı`,
    className: 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-white/70 border-stone-200 dark:border-white/10',
  };
}

export default function ThesisBoardTab() {
  const [advisees, setAdvisees] = useState<ThesisAdvisee[]>(() => getThesisAdvisees());
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | ThesisLevel>('all');
  const [stageFilter, setStageFilter] = useState<'all' | ThesisStage>('all');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<AdviseeFormState>(EMPTY_FORM);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteSummary, setNoteSummary] = useState('');
  const [noteNextStep, setNoteNextStep] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);

  const persist = (next: ThesisAdvisee[]) => {
    setAdvisees(next);
    saveThesisAdvisees(next);
  };

  const stageCounts = useMemo(() => {
    const counts: Record<ThesisStage, number> = {
      oneri: 0,
      literatur: 0,
      veri: 0,
      yazim: 0,
      savunma: 0,
      tamamlandi: 0,
    };
    advisees.forEach((a) => {
      if (counts[a.stage] !== undefined) counts[a.stage] += 1;
    });
    return counts;
  }, [advisees]);

  const filteredAdvisees = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return advisees
      .filter((a) => {
        if (levelFilter !== 'all' && a.level !== levelFilter) return false;
        if (stageFilter !== 'all' && a.stage !== stageFilter) return false;
        if (!q) return true;
        return (
          a.studentName.toLocaleLowerCase('tr-TR').includes(q) ||
          a.thesisTitle.toLocaleLowerCase('tr-TR').includes(q) ||
          a.studentNo.toLocaleLowerCase('tr-TR').includes(q)
        );
      })
      .sort((a, b) => {
        // Put completed last, otherwise sort by soonest deadline or recent update
        if (a.stage === 'tamamlandi' && b.stage !== 'tamamlandi') return 1;
        if (b.stage === 'tamamlandi' && a.stage !== 'tamamlandi') return -1;
        if (a.nextDeadline && b.nextDeadline) return a.nextDeadline.localeCompare(b.nextDeadline);
        if (a.nextDeadline) return -1;
        if (b.nextDeadline) return 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [advisees, levelFilter, stageFilter, searchQuery]);

  const openCreateForm = () => {
    setForm({ ...EMPTY_FORM, lastMeetingDate: getTodayIso() });
    setShowForm(true);
  };

  const openEditForm = (item: ThesisAdvisee) => {
    setForm({
      id: item.id,
      studentName: item.studentName,
      studentNo: item.studentNo,
      level: item.level,
      thesisTitle: item.thesisTitle,
      stage: item.stage,
      lastMeetingDate: item.lastMeetingDate,
      nextDeadline: item.nextDeadline,
      contactInfo: item.contactInfo,
    });
    setShowForm(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentName.trim() || !form.thesisTitle.trim()) {
      toast.error('Öğrenci adı ve tez/proje başlığı zorunludur.');
      return;
    }

    if (form.id) {
      const next = advisees.map((a) =>
        a.id === form.id
          ? {
              ...a,
              studentName: form.studentName.trim(),
              studentNo: form.studentNo.trim(),
              level: form.level,
              thesisTitle: form.thesisTitle.trim(),
              stage: form.stage,
              lastMeetingDate: form.lastMeetingDate,
              nextDeadline: form.nextDeadline,
              contactInfo: form.contactInfo.trim(),
              updatedAt: Date.now(),
            }
          : a
      );
      persist(next);
      setShowForm(false);
      toast.success('Danışmanlık kaydı güncellendi.');
      return;
    }

    const newItem: ThesisAdvisee = {
      id: `thesis-${Date.now()}`,
      studentName: form.studentName.trim(),
      studentNo: form.studentNo.trim(),
      level: form.level,
      thesisTitle: form.thesisTitle.trim(),
      stage: form.stage,
      lastMeetingDate: form.lastMeetingDate,
      nextDeadline: form.nextDeadline,
      contactInfo: form.contactInfo.trim(),
      notes: [],
      updatedAt: Date.now(),
    };

    persist([newItem, ...advisees]);
    setShowForm(false);
    toast.success('Öğrenci danışmanlık panosuna eklendi.');
  };

  const handleDelete = (id: string) => {
    persist(advisees.filter((a) => a.id !== id));
    if (expandedId === id) setExpandedId(null);
    toast.success('Kayıt silindi.');
  };

  const handleStageChange = (id: string, stage: ThesisStage) => {
    persist(
      advisees.map((a) => (a.id === id ? { ...a, stage, updatedAt: Date.now() } : a))
    );
  };

  const handleAdvanceStage = (item: ThesisAdvisee) => {
    const idx = THESIS_STAGES.findIndex((s) => s.id === item.stage);
    if (idx === -1 || idx >= THESIS_STAGES.length - 1) return;
    const nextStage = THESIS_STAGES[idx + 1];
    handleStageChange(item.id, nextStage.id);
    toast.success(`${item.studentName}: "${nextStage.label}" aşamasına geçirildi.`);
  };

  const handleAddMeetingNote = (adviseeId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!noteSummary.trim()) {
      toast.error('Lütfen görüşme özetini yazın.');
      return;
    }
    const today = getTodayIso();
    const newNote: ThesisMeetingNote = {
      id: `note-${Date.now()}`,
      date: today,
      summary: noteSummary.trim(),
      nextStep: noteNextStep.trim(),
    };
    persist(
      advisees.map((a) =>
        a.id === adviseeId
          ? {
              ...a,
              lastMeetingDate: today,
              notes: [newNote, ...a.notes],
              updatedAt: Date.now(),
            }
          : a
      )
    );
    setNoteSummary('');
    setNoteNextStep('');
    toast.success('Görüşme notu kaydedildi.');
  };

  const handleDeleteNote = (adviseeId: string, noteId: string) => {
    persist(
      advisees.map((a) =>
        a.id === adviseeId
          ? { ...a, notes: a.notes.filter((n) => n.id !== noteId), updatedAt: Date.now() }
          : a
      )
    );
  };

  const handleExportBoardPdf = async () => {
    if (exportingPdf || filteredAdvisees.length === 0) return;
    setExportingPdf(true);
    try {
      const filterParts: string[] = [];
      if (levelFilter !== 'all') filterParts.push(THESIS_LEVEL_LABELS[levelFilter]);
      if (stageFilter !== 'all') {
        const st = THESIS_STAGES.find((s) => s.id === stageFilter);
        if (st) filterParts.push(st.label);
      }
      if (searchQuery.trim()) filterParts.push(`Arama: "${searchQuery.trim()}"`);

      const res = await downloadThesisBoardPdf(filteredAdvisees, getAcademicProfile(), {
        filterSummary: filterParts.length > 0 ? filterParts.join(' · ') : undefined,
      });
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Danışmanlık PDF raporu oluşturulamadı.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportSinglePdf = async (item: ThesisAdvisee) => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const res = await downloadSingleThesisPdf(item, getAcademicProfile());
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'Öğrenci tez föyü oluşturulamadı.');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
            Tez ve Bitirme Projesi Danışmanlık Panosu
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
            Lisans, yüksek lisans ve doktora öğrencilerinizin aşamalarını, son görüşmelerini ve revizyon notlarını tek yerden yönetin.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {advisees.length > 0 && (
            <button
              type="button"
              disabled={exportingPdf || filteredAdvisees.length === 0}
              onClick={handleExportBoardPdf}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs sm:text-sm font-bold hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              title="Listelenen danışmanlık kayıtlarını A4 PDF rapor olarak indir"
            >
              <FileDown className="w-4 h-4" />
              <span>{exportingPdf ? 'Hazırlanıyor...' : 'PDF Raporu'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs sm:text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Öğrenci Ekle</span>
          </button>
        </div>
      </div>

      {/* Pipeline Stage Summary Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {THESIS_STAGES.map((stage) => {
          const isActive = stageFilter === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setStageFilter(isActive ? 'all' : stage.id)}
              className={cn(
                'rounded-xl p-2.5 sm:p-3 border text-left transition-all cursor-pointer',
                isActive
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-sm'
                  : 'bg-[#fcfbf9] dark:bg-[#264653] border-[#e6e2d6] dark:border-white/10 hover:border-[var(--brand-soft-border)]'
              )}
            >
              <div
                className={cn(
                  'text-lg sm:text-xl font-display font-extrabold tabular-nums leading-none',
                  isActive ? 'text-white' : 'text-stone-900 dark:text-white'
                )}
              >
                {stageCounts[stage.id]}
              </div>
              <div
                className={cn(
                  'text-[11px] font-semibold mt-1 truncate',
                  isActive ? 'text-white/85' : 'text-stone-500 dark:text-white/60'
                )}
              >
                {stage.shortLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSaveForm}
          className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 p-4 sm:p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-stone-900 dark:text-white">
              {form.id ? 'Danışmanlık Kaydını Düzenle' : 'Yeni Danışmanlık Öğrencisi'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/60 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Formu kapat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Öğrenci Adı Soyadı *
              </label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setForm((p) => ({ ...p, studentName: e.target.value }))}
                placeholder="Örn. Zeynep Karahan"
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Öğrenci No
              </label>
              <input
                type="text"
                value={form.studentNo}
                onChange={(e) => setForm((p) => ({ ...p, studentNo: e.target.value }))}
                placeholder="İsteğe bağlı"
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Program Düzeyi
              </label>
              <select
                value={form.level}
                onChange={(e) => setForm((p) => ({ ...p, level: e.target.value as ThesisLevel }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              >
                <option value="lisans">Lisans Bitirme</option>
                <option value="yuksek_lisans">Yüksek Lisans</option>
                <option value="doktora">Doktora</option>
              </select>
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Tez veya Bitirme Projesi Başlığı *
              </label>
              <input
                type="text"
                required
                value={form.thesisTitle}
                onChange={(e) => setForm((p) => ({ ...p, thesisTitle: e.target.value }))}
                placeholder="Çalışmanın başlığını veya çalışma konusunu girin..."
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Mevcut Aşama
              </label>
              <select
                value={form.stage}
                onChange={(e) => setForm((p) => ({ ...p, stage: e.target.value as ThesisStage }))}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
              >
                {THESIS_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Son Görüşme Tarihi
              </label>
              <input
                type="date"
                value={form.lastMeetingDate}
                onChange={(e) => setForm((p) => ({ ...p, lastMeetingDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                Sonraki Teslim / Savunma Tarihi
              </label>
              <input
                type="date"
                value={form.nextDeadline}
                onChange={(e) => setForm((p) => ({ ...p, nextDeadline: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                İletişim (E-posta / Not)
              </label>
              <input
                type="text"
                value={form.contactInfo}
                onChange={(e) => setForm((p) => ({ ...p, contactInfo: e.target.value }))}
                placeholder="İsteğe bağlı"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-white/70 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] hover:opacity-95 cursor-pointer"
            >
              {form.id ? 'Değişiklikleri Kaydet' : 'Öğrenciyi Kaydet'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Level Filter */}
      {advisees.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Öğrenci adı, numara veya tez başlığı ara..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Tümü' },
                { id: 'lisans', label: 'Bitirme' },
                { id: 'yuksek_lisans', label: 'Y. Lisans' },
                { id: 'doktora', label: 'Doktora' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevelFilter(opt.id)}
                className={cn(
                  'shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer',
                  levelFilter === opt.id
                    ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border-[var(--brand-soft-border)] font-bold'
                    : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-600 dark:text-white/70 border-[#e6e2d6] dark:border-white/10'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Advisee List or Empty State */}
      {advisees.length === 0 ? (
        <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">
              Danışmanlık listeniz boş
            </h3>
            <p className="text-sm text-stone-500 dark:text-white/65 leading-relaxed">
              Bitirme projesi, yüksek lisans veya doktora öğrencilerinizi ekleyerek aşama takibini, teslim tarihlerini ve görüşme revizyonlarını cihazınızda düzenli tutabilirsiniz.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>İlk Öğrenciyi Ekle</span>
          </button>
        </div>
      ) : filteredAdvisees.length === 0 ? (
        <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-6 text-center text-sm text-stone-500 dark:text-white/65">
          Seçili filtrelere uyan öğrenci kaydı bulunamadı.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredAdvisees.map((item) => {
            const stageMeta =
              THESIS_STAGES.find((s) => s.id === item.stage) || THESIS_STAGES[0];
            const stageIdx = THESIS_STAGES.findIndex((s) => s.id === item.stage);
            const canAdvance = stageIdx >= 0 && stageIdx < THESIS_STAGES.length - 1;
            const deadlineInfo = item.stage !== 'tamamlandi' ? getDeadlineStatus(item.nextDeadline) : null;
            const isExpanded = expandedId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 overflow-hidden transition-all"
              >
                <div className="p-4 sm:p-5 space-y-3">
                  {/* Top Row */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/80">
                          {THESIS_LEVEL_LABELS[item.level]}
                        </span>
                        <span
                          className={cn(
                            'text-[11px] font-bold px-2 py-0.5 rounded-md border',
                            stageMeta.colorClass
                          )}
                        >
                          {stageMeta.label}
                        </span>
                        {deadlineInfo && (
                          <span
                            className={cn(
                              'text-[11px] font-bold px-2 py-0.5 rounded-md border',
                              deadlineInfo.className
                            )}
                          >
                            {deadlineInfo.label}
                          </span>
                        )}
                      </div>

                      <h3 className="font-display font-extrabold text-base sm:text-lg text-stone-900 dark:text-white">
                        {item.studentName}
                        {item.studentNo && (
                          <span className="ml-2 text-xs font-mono font-medium text-stone-400 dark:text-white/50">
                            #{item.studentNo}
                          </span>
                        )}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-700 dark:text-white/85 leading-snug">
                        {item.thesisTitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canAdvance && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStage(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer"
                          title="Sonraki aşamaya geçir"
                        >
                          <span>İlerlet</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={exportingPdf}
                        onClick={() => handleExportSinglePdf(item)}
                        className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/70 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
                        title="Öğrenci tez danışmanlık föyünü PDF indir"
                        aria-label="Tez föyünü PDF indir"
                      >
                        <FileDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/70 dark:hover:bg-white/10 cursor-pointer"
                        aria-label="Düzenle"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                        aria-label="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Meta & Stage Selector */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#e6e2d6]/70 dark:border-white/10 text-xs text-stone-500 dark:text-white/65">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-stone-400" />
                        Son görüşme: <strong className="text-stone-800 dark:text-white">{formatDateTr(item.lastMeetingDate)}</strong>
                      </span>
                      {item.nextDeadline && (
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-stone-400" />
                          Hedef tarih: <strong className="text-stone-800 dark:text-white">{formatDateTr(item.nextDeadline)}</strong>
                        </span>
                      )}
                      {item.contactInfo && (
                        <span className="truncate max-w-[200px]">{item.contactInfo}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`${item.studentName} aşaması`}
                        value={item.stage}
                        onChange={(e) => handleStageChange(item.id, e.target.value as ThesisStage)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-white outline-none cursor-pointer"
                      >
                        {THESIS_STAGES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setExpandedId(isExpanded ? null : item.id);
                          setNoteSummary('');
                          setNoteNextStep('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white font-semibold cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Notlar ({item.notes.length})</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Meeting & Revision Log */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-3 bg-stone-50/80 dark:bg-[#1d3540]/70 border-t border-[#e6e2d6] dark:border-white/10 space-y-3.5">
                    <form
                      onSubmit={(e) => handleAddMeetingNote(item.id, e)}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                    >
                      <input
                        type="text"
                        value={noteSummary}
                        onChange={(e) => setNoteSummary(e.target.value)}
                        placeholder="Görüşme özeti / istenen revizyon..."
                        className="sm:col-span-6 px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                      <input
                        type="text"
                        value={noteNextStep}
                        onChange={(e) => setNoteNextStep(e.target.value)}
                        placeholder="Sonraki görüşmeye hazırlık (isteğe bağlı)"
                        className="sm:col-span-4 px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 px-3 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                      >
                        Not Ekle
                      </button>
                    </form>

                    {item.notes.length === 0 ? (
                      <p className="text-xs text-stone-400 dark:text-white/50">
                        Henüz görüşme notu eklenmedi. Yeni bir not eklediğinizde son görüşme tarihi otomatik güncellenir.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {item.notes.map((note) => (
                          <div
                            key={note.id}
                            className="flex items-start justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6]/80 dark:border-white/10"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--brand-fg)]">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{formatDateTr(note.date)}</span>
                              </div>
                              <p className="text-xs sm:text-sm text-stone-800 dark:text-white leading-relaxed">
                                {note.summary}
                              </p>
                              {note.nextStep && (
                                <p className="text-xs text-stone-500 dark:text-white/65">
                                  <strong>Sonraki adım:</strong> {note.nextStep}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(item.id, note.id)}
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer shrink-0"
                              aria-label="Notu sil"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
