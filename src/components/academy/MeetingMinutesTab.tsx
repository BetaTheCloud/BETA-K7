import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  FileDown,
  FileText,
  ImageDown,
  Loader2,
  Plus,
  Trash2,
  User,
  Users,
} from '../icons/AdaptiveIcon';
import { Switch } from '../liquid-glass/controls/Switch';
import {
  ACADEMIC_TITLES,
  ACADEMY_DATA_CHANGED_EVENT,
  type AcademicProfile,
  ATTENDEE_STATUS_LABELS,
  type AttendeeStatus,
  createNewMeetingMinute,
  createSampleMeetingMinute,
  DECISION_VOTE_LABELS,
  type DecisionVoteType,
  getAcademicProfile,
  getMeetingMinutes,
  hasAcademicProfileData,
  MEETING_TYPE_META,
  type MeetingAttendee,
  type MeetingDecisionItem,
  type MeetingMinuteRecord,
  type MeetingMinutesType,
  OFFICE_THEME_PALETTES,
  type OfficeCardTheme,
  resolveEffectiveMinuteHeader,
  saveMeetingMinutes,
} from '../../lib/academyStorage';
import {
  downloadMeetingMinutesPdf,
  downloadMeetingMinutesPng,
  formatMeetingMinutesPlainText,
  renderMeetingMinutesPages,
} from '../../lib/academyMinutesExport';
import { cn } from '../../lib/utils';

interface MeetingMinutesTabProps {
  onOpenProfile?: () => void;
}

type EditorSection = 'info' | 'attendees' | 'decisions' | 'format';

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:border-[var(--brand-fg)] transition-colors';

const TEXTAREA_CLASS =
  'w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:border-[var(--brand-fg)] transition-colors resize-y leading-relaxed';

const LABEL_CLASS = 'block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1';

export default function MeetingMinutesTab({ onOpenProfile }: MeetingMinutesTabProps) {
  const [profile, setProfile] = useState<AcademicProfile>(() => getAcademicProfile());
  const [records, setRecords] = useState<MeetingMinuteRecord[]>(() => getMeetingMinutes());
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const existing = getMeetingMinutes();
    return existing[0]?.id || null;
  });
  const [section, setSection] = useState<EditorSection>('info');

  // Live A4 Preview State
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [previewPage, setPreviewPage] = useState(0);
  const [renderingPreview, setRenderingPreview] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  useEffect(() => {
    const syncProfile = () => setProfile(getAcademicProfile());
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const activeRecord = useMemo(() => {
    if (records.length === 0) return null;
    return records.find((r) => r.id === selectedId) || records[0];
  }, [records, selectedId]);

  const persistRecords = (next: MeetingMinuteRecord[], nextSelectedId?: string | null) => {
    setRecords(next);
    if (nextSelectedId !== undefined) {
      setSelectedId(nextSelectedId);
    }
    saveMeetingMinutes(next);
  };

  const updateActiveRecord = (updater: (current: MeetingMinuteRecord) => MeetingMinuteRecord) => {
    if (!activeRecord) return;
    const updated: MeetingMinuteRecord = {
      ...updater(activeRecord),
      updatedAt: Date.now(),
    };
    const next = records.map((r) => (r.id === activeRecord.id ? updated : r));
    persistRecords(next);
  };

  // Debounced live WYSIWYG A4 Canvas rendering
  useEffect(() => {
    if (!activeRecord) {
      setPreviewUrls([]);
      setPreviewPage(0);
      return;
    }

    let cancelled = false;
    setRenderingPreview(true);

    const timer = window.setTimeout(async () => {
      try {
        const canvases = await renderMeetingMinutesPages(activeRecord, profile);
        if (cancelled) return;
        const urls = canvases.map((c) => c.toDataURL('image/jpeg', 0.88));
        setPreviewUrls(urls);
        setPreviewPage((prev) => Math.min(prev, Math.max(0, urls.length - 1)));
      } catch (err) {
        console.warn('Meeting minutes preview render failed:', err);
      } finally {
        if (!cancelled) setRenderingPreview(false);
      }
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeRecord, profile]);

  const handleCreateNew = () => {
    const fresh = createNewMeetingMinute(profile);
    // Increment meeting number gently if existing records have a year/nn pattern
    if (records.length > 0) {
      const year = fresh.meetingDate.slice(0, 4);
      const nextNum = String(records.length + 1).padStart(2, '0');
      fresh.meetingNumber = `${year}/${nextNum}`;
      if (fresh.decisions[0]) {
        fresh.decisions[0].decisionNo = `${year}/${nextNum}-01`;
      }
    }
    persistRecords([fresh, ...records], fresh.id);
    setSection('info');
    toast.success('Yeni toplantı tutanağı oluşturuldu.');
  };

  const handleLoadSample = () => {
    const sample = createSampleMeetingMinute(profile);
    persistRecords([sample, ...records], sample.id);
    setSection('info');
    toast.success('Örnek bölüm kurulu tutanağı yüklendi.');
  };

  const handleDuplicate = () => {
    if (!activeRecord) return;
    const stamp = Date.now();
    const copy: MeetingMinuteRecord = {
      ...activeRecord,
      id: `min-${stamp}-copy`,
      meetingNumber: activeRecord.meetingNumber ? `${activeRecord.meetingNumber} (Kopya)` : '',
      attendees: activeRecord.attendees.map((a, i) => ({ ...a, id: `att-${stamp}-${i}` })),
      decisions: activeRecord.decisions.map((d, i) => ({ ...d, id: `dec-${stamp}-${i}` })),
      updatedAt: stamp,
    };
    persistRecords([copy, ...records], copy.id);
    toast.success('Tutanak çoğaltıldı.');
  };

  const handleDeleteActive = () => {
    if (!activeRecord) return;
    const next = records.filter((r) => r.id !== activeRecord.id);
    persistRecords(next, next[0]?.id || null);
    toast.success('Tutanak silindi.');
  };

  const handleAddAttendee = () => {
    updateActiveRecord((curr) => ({
      ...curr,
      attendees: [
        ...curr.attendees,
        {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          title: 'Dr. Öğr. Üyesi',
          fullName: '',
          role: 'Üye',
          status: 'katildi',
        },
      ],
    }));
  };

  const handleUpdateAttendee = (id: string, patch: Partial<MeetingAttendee>) => {
    updateActiveRecord((curr) => ({
      ...curr,
      attendees: curr.attendees.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const handleRemoveAttendee = (id: string) => {
    updateActiveRecord((curr) => ({
      ...curr,
      attendees: curr.attendees.filter((a) => a.id !== id),
    }));
  };

  const handleAddDecision = () => {
    updateActiveRecord((curr) => {
      const nextIdx = curr.decisions.length + 1;
      const prefix = curr.meetingNumber.trim() || new Date().getFullYear().toString();
      const nextNo = `${prefix}-${String(nextIdx).padStart(2, '0')}`;
      return {
        ...curr,
        decisions: [
          ...curr.decisions,
          {
            id: `dec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            decisionNo: nextNo,
            agendaTitle: `Gündem Maddesi ${nextIdx}`,
            discussionSummary: '',
            decisionText: '',
            voteType: 'oy_birligi',
            responsible: '',
            dueDate: '',
          },
        ],
      };
    });
  };

  const handleUpdateDecision = (id: string, patch: Partial<MeetingDecisionItem>) => {
    updateActiveRecord((curr) => ({
      ...curr,
      decisions: curr.decisions.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const handleRemoveDecision = (id: string) => {
    updateActiveRecord((curr) => ({
      ...curr,
      decisions: curr.decisions.filter((d) => d.id !== id),
    }));
  };

  const handleMoveDecision = (index: number, delta: -1 | 1) => {
    updateActiveRecord((curr) => {
      const target = index + delta;
      if (target < 0 || target >= curr.decisions.length) return curr;
      const copy = [...curr.decisions];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...curr, decisions: copy };
    });
  };

  const handleExportPdf = async () => {
    if (!activeRecord) return;
    setExportingPdf(true);
    try {
      const res = await downloadMeetingMinutesPdf(activeRecord, profile);
      toast.success(`A4 PDF indirildi (${res.pageCount} sayfa).`);
    } catch (err) {
      console.error(err);
      toast.error('PDF oluşturulurken bir hata oluştu.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportPng = async (stitchAll = false) => {
    if (!activeRecord) return;
    setExportingPng(true);
    try {
      await downloadMeetingMinutesPng(activeRecord, profile, {
        pageIndex: previewPage,
        stitchAll,
      });
      toast.success(stitchAll ? 'Tüm sayfalar birleşik PNG olarak indirildi.' : 'Seçili sayfa PNG olarak indirildi.');
    } catch (err) {
      console.error(err);
      toast.error('PNG oluşturulurken bir hata oluştu.');
    } finally {
      setExportingPng(false);
    }
  };

  const handleCopyEbysText = async () => {
    if (!activeRecord) return;
    const text = formatMeetingMinutesPlainText(activeRecord, profile);
    try {
      await navigator.clipboard.writeText(text);
      toast.success('EBYS / Word uyumlu tutanak metni panoya kopyalandı.');
    } catch {
      toast.error('Panoya kopyalama izni verilemedi.');
    }
  };

  const hasProfile = hasAcademicProfileData(profile);

  // Empty Workspace State
  if (!activeRecord) {
    return (
      <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-6 sm:p-10 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
          <FileText className="w-7 h-7" />
        </div>
        <div className="max-w-lg mx-auto space-y-2">
          <h2 className="font-display font-bold text-xl text-stone-900 dark:text-white text-balance">
            Bölüm ve Komisyon Toplantı Tutanağı
          </h2>
          <p className="text-sm text-stone-600 dark:text-white/70 leading-relaxed">
            Bölüm kurulu, anabilim dalı ve komisyon toplantılarınız için karar numaralı, yoklama tablolu ve imza bloklu resmi A4 PDF tutanaklar oluşturun veya metni tek tıkla EBYS&apos;ye kopyalayın.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
          <button
            type="button"
            onClick={handleCreateNew}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-sm font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Yeni Tutanak Oluştur</span>
          </button>
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-sm font-semibold border border-stone-200 dark:border-white/15 transition-colors cursor-pointer"
          >
            <span>Örnek Kurul Tutanağı Yükle</span>
          </button>
        </div>
      </div>
    );
  }

  const resolvedHeader = resolveEffectiveMinuteHeader(activeRecord, profile);
  const presentCount =
    1 + activeRecord.attendees.filter((a) => a.status === 'katildi').length;
  const totalMembersCount = 1 + activeRecord.attendees.length;

  return (
    <div className="space-y-5">
      {/* Top Record Switcher & Quick Controls */}
      <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0 flex-1">
          <label htmlFor="minutes-record-select" className="sr-only">
            Kayıtlı Tutanak Seç
          </label>
          <select
            id="minutes-record-select"
            value={activeRecord.id}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setPreviewPage(0);
            }}
            className="min-h-[40px] max-w-full sm:max-w-xs px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm font-semibold text-stone-900 dark:text-white truncate cursor-pointer"
          >
            {records.map((rec) => {
              const typeShort = MEETING_TYPE_META[rec.meetingType].shortLabel;
              const label = `${rec.meetingNumber || 'Taslak'} · ${typeShort}${rec.unitName ? ` (${rec.unitName})` : ''}`;
              return (
                <option key={rec.id} value={rec.id}>
                  {label}
                </option>
              );
            })}
          </select>

          <span className="text-xs text-stone-500 dark:text-white/60 tabular-nums whitespace-nowrap">
            {records.length} kayıt · {activeRecord.decisions.length} karar · Katılım {presentCount}/{totalMembersCount}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Tutanak</span>
          </button>

          <button
            type="button"
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white/85 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Çoğalt</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white/85 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Örnek Ekle</span>
          </button>

          <button
            type="button"
            onClick={handleDeleteActive}
            title="Bu tutanağı sil"
            aria-label="Aktif tutanağı sil"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-rose-500/15 text-stone-500 hover:text-rose-600 dark:text-white/70 dark:hover:text-rose-300 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Structured Editor */}
        <div className="xl:col-span-7 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-5">
          {/* Section Switcher Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
            {(
              [
                { id: 'info', label: 'Künye' },
                { id: 'attendees', label: `Katılımcılar (${totalMembersCount})` },
                { id: 'decisions', label: `Kararlar (${activeRecord.decisions.length})` },
                { id: 'format', label: 'Biçim & İmza' },
              ] as Array<{ id: EditorSection; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={cn(
                  'min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer tabular-nums',
                  section === tab.id
                    ? 'bg-white dark:bg-[#264653] text-stone-900 dark:text-white shadow-2xs'
                    : 'text-stone-600 dark:text-white/65 hover:text-stone-900 dark:hover:text-white'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* SECTION 1: TOPLANTI KÜNYESİ */}
          {section === 'info' && (
            <div className="space-y-4">
              {/* Profile Sync Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#e6e2d6] dark:border-white/10">
                <Switch
                  size="sm"
                  label="Başkan ve birim bilgilerini Akademik Profilim'den eşle"
                  description={
                    hasProfile
                      ? `${profile.title} ${profile.fullName || ''} bilgileri otomatik uygulanır`
                      : 'Akademik Profilim boş; profil eklediğinizde otomatik dolar'
                  }
                  checked={activeRecord.syncChairFromProfile}
                  onChange={(checked) =>
                    updateActiveRecord((curr) => ({ ...curr, syncChairFromProfile: checked }))
                  }
                  className="w-full sm:w-auto"
                />
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-fg)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Profili Düzenle</span>
                  </button>
                )}
              </div>

              {/* Meeting Type Selector */}
              <div>
                <span className={LABEL_CLASS}>Toplantı Türü</span>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(MEETING_TYPE_META) as MeetingMinutesType[]).map((typeKey) => {
                    const active = activeRecord.meetingType === typeKey;
                    return (
                      <button
                        key={typeKey}
                        type="button"
                        onClick={() =>
                          updateActiveRecord((curr) => ({ ...curr, meetingType: typeKey }))
                        }
                        className={cn(
                          'min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                          active
                            ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
                            : 'bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/15 hover:border-[var(--brand-fg)]/50'
                        )}
                      >
                        {MEETING_TYPE_META[typeKey].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Fakülte / Yüksekokul / Enstitü</label>
                  <input
                    type="text"
                    placeholder="Örn: Mühendislik-Mimarlık Fakültesi"
                    value={
                      activeRecord.syncChairFromProfile && hasProfile && profile.faculty
                        ? profile.faculty
                        : activeRecord.faculty
                    }
                    disabled={Boolean(activeRecord.syncChairFromProfile && hasProfile && profile.faculty)}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, faculty: e.target.value }))
                    }
                    className={cn(INPUT_CLASS, 'disabled:opacity-65')}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Bölüm veya Komisyon Adı</label>
                  <input
                    type="text"
                    placeholder="Örn: Bilgisayar Mühendisliği Bölümü"
                    value={activeRecord.unitName}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, unitName: e.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Toplantı Sayısı</label>
                  <input
                    type="text"
                    placeholder="Örn: 2026/05"
                    value={activeRecord.meetingNumber}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, meetingNumber: e.target.value }))
                    }
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Toplantı Tarihi</label>
                  <input
                    type="date"
                    value={activeRecord.meetingDate}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, meetingDate: e.target.value }))
                    }
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={LABEL_CLASS}>Başlangıç</label>
                    <input
                      type="time"
                      value={activeRecord.startTime}
                      onChange={(e) =>
                        updateActiveRecord((curr) => ({ ...curr, startTime: e.target.value }))
                      }
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Bitiş</label>
                    <input
                      type="time"
                      value={activeRecord.endTime}
                      onChange={(e) =>
                        updateActiveRecord((curr) => ({ ...curr, endTime: e.target.value }))
                      }
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Toplantı Yeri</label>
                  <input
                    type="text"
                    placeholder="Örn: A Blok Toplantı Salonu / Çevrimiçi"
                    value={activeRecord.location}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, location: e.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Chair & Rapporteur */}
              <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Toplantı Başkanı Ünvanı</label>
                  <select
                    value={resolvedHeader.chairTitle}
                    disabled={Boolean(activeRecord.syncChairFromProfile && hasProfile && profile.title)}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, chairTitle: e.target.value }))
                    }
                    className={cn(INPUT_CLASS, 'disabled:opacity-65')}
                  >
                    {ACADEMIC_TITLES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Toplantı Başkanı Adı Soyadı</label>
                  <input
                    type="text"
                    placeholder="Örn: Mehmet Demir"
                    value={
                      activeRecord.syncChairFromProfile && hasProfile && profile.fullName
                        ? profile.fullName
                        : activeRecord.chairName
                    }
                    disabled={Boolean(activeRecord.syncChairFromProfile && hasProfile && profile.fullName)}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, chairName: e.target.value }))
                    }
                    className={cn(INPUT_CLASS, 'disabled:opacity-65')}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Başkanın Kurul Görevi</label>
                  <input
                    type="text"
                    placeholder="Örn: Bölüm Başkanı / Komisyon Başkanı"
                    value={activeRecord.chairRole}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, chairRole: e.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Raportör / Yazman (İsteğe Bağlı)</label>
                  <input
                    type="text"
                    placeholder="Örn: Arş. Gör. Selin Kaya"
                    value={activeRecord.rapporteurName}
                    onChange={(e) =>
                      updateActiveRecord((curr) => ({ ...curr, rapporteurName: e.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: KATILIMCILAR */}
          {section === 'attendees' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[var(--brand-fg)]" />
                    <span>Kurul / Komisyon Üyeleri</span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5 tabular-nums">
                    Başkan dahil toplam {totalMembersCount} üye · {presentCount} üye katıldı · Mazeretli/İzinli üyeler imza bloğunda otomatik işaretlenir.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddAttendee}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Üye Ekle</span>
                </button>
              </div>

              {/* Chairman fixed info line */}
              <div className="rounded-xl bg-stone-50 dark:bg-[#1d3540]/65 border border-[#e6e2d6] dark:border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-stone-900 dark:text-white">
                    1. {[resolvedHeader.chairTitle, resolvedHeader.chairName].filter(Boolean).join(' ') || 'Toplantı Başkanı'}
                  </span>
                  <span className="text-stone-500 dark:text-white/60">
                    {' '}· {resolvedHeader.chairRole}
                  </span>
                </div>
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                  Başkan · Katıldı
                </span>
              </div>

              <div className="space-y-3">
                {activeRecord.attendees.map((att, idx) => (
                  <div
                    key={att.id}
                    className="rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-white/70 dark:bg-[#1d3540]/45 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-500 dark:text-white/60 tabular-nums">
                        Üye #{idx + 2}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAttendee(att.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-rose-600 dark:text-white/60 dark:hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Kaldır</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className={LABEL_CLASS}>Ünvan</label>
                        <select
                          value={att.title}
                          onChange={(e) =>
                            handleUpdateAttendee(att.id, { title: e.target.value })
                          }
                          className={INPUT_CLASS}
                        >
                          <option value="">Ünvan Yok</option>
                          {ACADEMIC_TITLES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Ad Soyad</label>
                        <input
                          type="text"
                          placeholder="Ad Soyad"
                          value={att.fullName}
                          onChange={(e) =>
                            handleUpdateAttendee(att.id, { fullName: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Kurul Görevi</label>
                        <input
                          type="text"
                          placeholder="Örn: Üye / Koordinatör"
                          value={att.role}
                          onChange={(e) =>
                            handleUpdateAttendee(att.id, { role: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {(Object.keys(ATTENDEE_STATUS_LABELS) as AttendeeStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleUpdateAttendee(att.id, { status: st })}
                          className={cn(
                            'min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                            att.status === st
                              ? st === 'katildi'
                                ? 'bg-emerald-600 text-white border-transparent'
                                : 'bg-amber-600 text-white border-transparent'
                              : 'bg-white dark:bg-[#264653] text-stone-600 dark:text-white/75 border-[#e6e2d6] dark:border-white/15'
                          )}
                        >
                          {ATTENDEE_STATUS_LABELS[st]}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 3: GÜNDEM VE KARARLAR */}
          {section === 'decisions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                    Gündem Maddeleri ve Alınan Kararlar
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
                    Her maddeye karar numarası, görüşme özeti, karar metni ve oy durumunu ekleyin.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddDecision}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gündem / Karar Ekle</span>
                </button>
              </div>

              <div className="space-y-4">
                {activeRecord.decisions.map((dec, idx) => (
                  <div
                    key={dec.id}
                    className="rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-white/70 dark:bg-[#1d3540]/45 p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--brand-fg)] tabular-nums">
                        Gündem Maddesi {idx + 1}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveDecision(idx, -1)}
                          title="Yukarı taşı"
                          aria-label="Yukarı taşı"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/75 disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeRecord.decisions.length - 1}
                          onClick={() => handleMoveDecision(idx, 1)}
                          title="Aşağı taşı"
                          aria-label="Aşağı taşı"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/75 disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveDecision(dec.id)}
                          title="Maddeyi sil"
                          aria-label="Maddeyi sil"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 hover:bg-rose-500/15 text-stone-500 hover:text-rose-600 dark:text-white/70 dark:hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <label className={LABEL_CLASS}>Gündem Başlığı</label>
                        <input
                          type="text"
                          placeholder="Örn: Bologna Ders Bilgi Paketlerinin Güncellenmesi"
                          value={dec.agendaTitle}
                          onChange={(e) =>
                            handleUpdateDecision(dec.id, { agendaTitle: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Karar No</label>
                        <input
                          type="text"
                          placeholder="Örn: 2026/05-01"
                          value={dec.decisionNo}
                          onChange={(e) =>
                            handleUpdateDecision(dec.id, { decisionNo: e.target.value })
                          }
                          className={cn(INPUT_CLASS, 'tabular-nums')}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Görüşme Özeti (İsteğe Bağlı)</label>
                      <textarea
                        rows={2}
                        placeholder="Toplantıda ele alınan temel noktalar ve değerlendirmeler..."
                        value={dec.discussionSummary}
                        onChange={(e) =>
                          handleUpdateDecision(dec.id, { discussionSummary: e.target.value })
                        }
                        className={TEXTAREA_CLASS}
                      />
                    </div>

                    <div>
                      <label className={LABEL_CLASS}>Karar Metni</label>
                      <textarea
                        rows={3}
                        placeholder="... oy birliği ile karar verilmiştir."
                        value={dec.decisionText}
                        onChange={(e) =>
                          handleUpdateDecision(dec.id, { decisionText: e.target.value })
                        }
                        className={TEXTAREA_CLASS}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className={LABEL_CLASS}>Oylama / Sonuç</label>
                        <select
                          value={dec.voteType}
                          onChange={(e) =>
                            handleUpdateDecision(dec.id, {
                              voteType: e.target.value as DecisionVoteType,
                            })
                          }
                          className={INPUT_CLASS}
                        >
                          {(Object.keys(DECISION_VOTE_LABELS) as DecisionVoteType[]).map((v) => (
                            <option key={v} value={v}>
                              {DECISION_VOTE_LABELS[v]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Sorumlu Kişi / Birim</label>
                        <input
                          type="text"
                          placeholder="Örn: Sınav Komisyonu"
                          value={dec.responsible}
                          onChange={(e) =>
                            handleUpdateDecision(dec.id, { responsible: e.target.value })
                          }
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>Hedef Tarih (Ops.)</label>
                        <input
                          type="date"
                          value={dec.dueDate}
                          onChange={(e) =>
                            handleUpdateDecision(dec.id, { dueDate: e.target.value })
                          }
                          className={cn(INPUT_CLASS, 'tabular-nums')}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: BİÇİM, METİNLER VE İMZA */}
          {section === 'format' && (
            <div className="space-y-4">
              <div>
                <span className={LABEL_CLASS}>Kurumsal Renk Paleti</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(Object.keys(OFFICE_THEME_PALETTES) as OfficeCardTheme[]).map((themeKey) => {
                    const pal = OFFICE_THEME_PALETTES[themeKey];
                    const active = activeRecord.theme === themeKey;
                    return (
                      <button
                        key={themeKey}
                        type="button"
                        onClick={() =>
                          updateActiveRecord((curr) => ({ ...curr, theme: themeKey }))
                        }
                        className={cn(
                          'flex items-center gap-2 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer',
                          active
                            ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-fg)] text-stone-900 dark:text-white'
                            : 'bg-white dark:bg-[#1d3540] border-[#e6e2d6] dark:border-white/15 text-stone-700 dark:text-white/80'
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: pal.primary }}
                        />
                        <span className="truncate">{pal.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Özel Belge Başlığı (Boş bırakılırsa otomatik)</label>
                <input
                  type="text"
                  placeholder={MEETING_TYPE_META[activeRecord.meetingType].docTitle}
                  value={activeRecord.customDocTitle}
                  onChange={(e) =>
                    updateActiveRecord((curr) => ({ ...curr, customDocTitle: e.target.value }))
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Açılış ve Yoklama Metni</label>
                <textarea
                  rows={3}
                  value={activeRecord.openingNote}
                  onChange={(e) =>
                    updateActiveRecord((curr) => ({ ...curr, openingNote: e.target.value }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Kapanış Metni</label>
                <textarea
                  rows={2}
                  value={activeRecord.closingNote}
                  onChange={(e) =>
                    updateActiveRecord((curr) => ({ ...curr, closingNote: e.target.value }))
                  }
                  className={TEXTAREA_CLASS}
                />
              </div>

              <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10 space-y-3">
                <Switch
                  size="sm"
                  label="Katılım Listesi Tablosunu Belgeye Ekle"
                  description="Üyelerin görev ve katılım durumlarını tablo halinde gösterir"
                  checked={activeRecord.showAttendanceTable}
                  onChange={(checked) =>
                    updateActiveRecord((curr) => ({ ...curr, showAttendanceTable: checked }))
                  }
                  className="w-full"
                />

                <Switch
                  size="sm"
                  label="Resmi İmza Bloğunu Ekle"
                  description="Başkan ve tüm üyeler için bölünmeyen çok sütunlu imza alanı oluşturur"
                  checked={activeRecord.showSignatureBlock}
                  onChange={(checked) =>
                    updateActiveRecord((curr) => ({ ...curr, showSignatureBlock: checked }))
                  }
                  className="w-full"
                />
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky Live A4 WYSIWYG Preview & Export */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-display font-bold text-sm text-stone-900 dark:text-white">
                Canlı A4 Önizleme
              </h3>
              <p className="text-xs text-stone-500 dark:text-white/60 tabular-nums">
                {previewUrls.length > 0
                  ? `${previewUrls.length} sayfa · Sayfa ${previewPage + 1} / ${previewUrls.length}`
                  : 'Önizleme hazırlanıyor'}
              </p>
            </div>

            {previewUrls.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={previewPage <= 0}
                  onClick={() => setPreviewPage((p) => Math.max(0, p - 1))}
                  aria-label="Önceki sayfa"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-stone-700 dark:text-white/85 px-1.5 tabular-nums">
                  {previewPage + 1}/{previewUrls.length}
                </span>
                <button
                  type="button"
                  disabled={previewPage >= previewUrls.length - 1}
                  onClick={() => setPreviewPage((p) => Math.min(previewUrls.length - 1, p + 1))}
                  aria-label="Sonraki sayfa"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* A4 Paper Frame */}
          <div className="relative rounded-xl overflow-hidden border border-[#dcd6c8] dark:border-white/15 bg-stone-200/70 dark:bg-[#162932] aspect-[210/297] flex items-center justify-center">
            {previewUrls[previewPage] ? (
              <img
                src={previewUrls[previewPage]}
                alt={`Toplantı tutanağı sayfa ${previewPage + 1}`}
                className="w-full h-full object-contain bg-white"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-xs text-stone-500 dark:text-white/60">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Sayfa oluşturuluyor...</span>
              </div>
            )}

            {renderingPreview && previewUrls.length > 0 && (
              <div className="absolute top-2.5 right-2.5 rounded-lg bg-stone-900/75 text-white px-2.5 py-1 text-[11px] font-medium flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Güncelleniyor</span>
              </div>
            )}
          </div>

          {/* Export Buttons */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs sm:text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-55"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{exportingPdf ? 'A4 PDF Hazırlanıyor...' : 'A4 PDF Olarak İndir'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exportingPng}
                onClick={() => handleExportPng(false)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-semibold border border-[#e6e2d6] dark:border-white/10 transition-colors cursor-pointer disabled:opacity-55"
              >
                <ImageDown className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
                <span>PNG İndir</span>
              </button>

              <button
                type="button"
                onClick={handleCopyEbysText}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-semibold border border-[#e6e2d6] dark:border-white/10 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
                <span>EBYS Metni Kopyala</span>
              </button>
            </div>

            {previewUrls.length > 1 && (
              <button
                type="button"
                disabled={exportingPng}
                onClick={() => handleExportPng(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#1d3540] hover:border-[var(--brand-fg)]/50 text-stone-700 dark:text-white/85 text-xs font-semibold border border-[#e6e2d6] dark:border-white/15 transition-colors cursor-pointer disabled:opacity-55"
              >
                <ImageDown className="w-3.5 h-3.5" />
                <span>Tüm Sayfaları Tek PNG Olarak İndir ({previewUrls.length} sayfa)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
