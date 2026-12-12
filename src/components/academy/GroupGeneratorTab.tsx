import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileDown,
  ImageDown,
  Lock,
  RefreshCw,
  Share2,
  Trash2,
  Unlock,
  Users,
} from '../icons/AdaptiveIcon';
import {
  AcademyGroupState,
  GeneratedGroup,
  PresentationSlot,
  formatSlotTime,
  getAcademicProfile,
  getAcademyGroupState,
  parseStudentList,
  saveAcademyGroupState,
  shuffleArray,
} from '../../lib/academyStorage';
import { downloadGroupResultPng } from '../../lib/academyExport';
import { downloadGroupResultPdf } from '../../lib/academyBookletExport';
import { Switch } from '../liquid-glass/controls/Switch';
import { cn } from '../../lib/utils';

const SAMPLE_STUDENT_LIST = [
  'Ahmet Yılmaz',
  'Ayşe Kaya',
  'Mehmet Demir',
  'Zeynep Çelik',
  'Emre Şahin',
  'Elif Arslan',
  'Burak Özdemir',
  'Merve Aydın',
  'Caner Yıldız',
  'Selin Karaca',
  'Yusuf Koç',
  'Büşra Aksoy',
].join('\n');

export default function GroupGeneratorTab() {
  const [state, setState] = useState<AcademyGroupState>(() => getAcademyGroupState());
  const [exporting, setExporting] = useState(false);

  const updateState = (updater: (prev: AcademyGroupState) => AcademyGroupState) => {
    const next = updater(state);
    setState(next);
    saveAcademyGroupState(next);
  };

  const students = useMemo(() => parseStudentList(state.rawList), [state.rawList]);

  const handleGenerate = () => {
    if (students.length < 2) {
      toast.error('Kura çekebilmek için en az 2 öğrenci adı girin.');
      return;
    }

    if (state.mode === 'groups') {
      // Preserve locked groups and their members
      const lockedGroups = state.groups.filter((g) => g.locked && g.members.length > 0);
      const lockedMemberSet = new Set(
        lockedGroups.flatMap((g) => g.members.map((m) => m.toLocaleLowerCase('tr-TR')))
      );
      const remainingStudents = shuffleArray(
        students.filter((s) => !lockedMemberSet.has(s.toLocaleLowerCase('tr-TR')))
      );

      let targetTotalGroups =
        state.splitMode === 'by_count'
          ? Math.max(1, Math.min(students.length, state.groupCount))
          : Math.max(1, Math.ceil(students.length / Math.max(1, state.groupSize)));

      const openGroupCount = Math.max(
        remainingStudents.length > 0 ? 1 : 0,
        targetTotalGroups - lockedGroups.length
      );

      const newOpenGroups: GeneratedGroup[] = Array.from({ length: openGroupCount }, (_, idx) => ({
        id: `grp-${Date.now()}-${idx}`,
        name: `${lockedGroups.length + idx + 1}. Grup`,
        members: [],
        topic: '',
        locked: false,
      }));

      // Balanced round-robin distribution after Fisher-Yates shuffle
      remainingStudents.forEach((student, idx) => {
        if (newOpenGroups.length > 0) {
          newOpenGroups[idx % newOpenGroups.length].members.push(student);
        }
      });

      const combined = [...lockedGroups, ...newOpenGroups].map((g, idx) => ({
        ...g,
        name: g.locked ? g.name : `${idx + 1}. Grup`,
      }));

      updateState((prev) => ({
        ...prev,
        groups: combined,
        lastShuffledAt: Date.now(),
      }));
      toast.success(`${combined.length} proje grubu rastgele oluşturuldu.`);
    } else {
      // Presentation order preserving locked positions
      const lockedSlots = new Map<number, PresentationSlot>();
      const lockedStudentKeys = new Set<string>();
      const studentSetLower = new Set(students.map((s) => s.toLocaleLowerCase('tr-TR')));

      state.orderList.forEach((slot, idx) => {
        const key = slot.student.toLocaleLowerCase('tr-TR');
        if (slot.locked && idx < students.length && studentSetLower.has(key)) {
          lockedSlots.set(idx, slot);
          lockedStudentKeys.add(key);
        }
      });

      const remaining = shuffleArray(
        students.filter((s) => !lockedStudentKeys.has(s.toLocaleLowerCase('tr-TR')))
      );

      let remCursor = 0;
      const nextOrder: PresentationSlot[] = students.map((_, idx) => {
        const locked = lockedSlots.get(idx);
        const studentName = locked ? locked.student : remaining[remCursor++] || '';
        return {
          id: locked?.id || `slot-${Date.now()}-${idx}`,
          order: idx + 1,
          student: studentName,
          timeLabel: state.useTimeSlots
            ? formatSlotTime(state.startTime, idx, state.slotMinutes)
            : '',
          locked: Boolean(locked),
        };
      });

      updateState((prev) => ({
        ...prev,
        orderList: nextOrder,
        lastShuffledAt: Date.now(),
      }));
      toast.success(`${nextOrder.length} kişilik sunum sırası oluşturuldu.`);
    }
  };

  const handleToggleGroupLock = (groupId: string) => {
    updateState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? { ...g, locked: !g.locked } : g)),
    }));
  };

  const handleGroupTopicChange = (groupId: string, topic: string) => {
    updateState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? { ...g, topic } : g)),
    }));
  };

  const handleMoveMember = (fromGroupId: string, memberName: string, toGroupId: string) => {
    if (fromGroupId === toGroupId) return;
    updateState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => {
        if (g.id === fromGroupId) {
          return { ...g, members: g.members.filter((m) => m !== memberName) };
        }
        if (g.id === toGroupId) {
          return { ...g, members: [...g.members, memberName] };
        }
        return g;
      }),
    }));
  };

  const handleToggleSlotLock = (slotId: string) => {
    updateState((prev) => ({
      ...prev,
      orderList: prev.orderList.map((s) => (s.id === slotId ? { ...s, locked: !s.locked } : s)),
    }));
  };

  const handleMoveSlot = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= state.orderList.length) return;
    updateState((prev) => {
      const next = [...prev.orderList];
      [next[index], next[target]] = [next[target], next[index]];
      return {
        ...prev,
        orderList: next.map((slot, idx) => ({
          ...slot,
          order: idx + 1,
          timeLabel: prev.useTimeSlots
            ? formatSlotTime(prev.startTime, idx, prev.slotMinutes)
            : '',
        })),
      };
    });
  };

  const buildShareText = (): string => {
    const title = state.title.trim() || (state.mode === 'groups' ? 'Proje Grupları' : 'Sunum Sırası');
    if (state.mode === 'groups') {
      const blocks = state.groups.map((g) => {
        const header = g.topic.trim() ? `${g.name} — ${g.topic.trim()}` : g.name;
        const lines = g.members.map((m, idx) => `  ${idx + 1}. ${m}`).join('\n');
        return `${header}\n${lines}`;
      });
      return `${title}\n\n${blocks.join('\n\n')}`;
    }

    const lines = state.orderList.map((s) =>
      s.timeLabel ? `${s.order}. ${s.student} (${s.timeLabel})` : `${s.order}. ${s.student}`
    );
    return `${title}\n\n${lines.join('\n')}`;
  };

  const handleCopyText = async () => {
    const text = buildShareText();
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Liste panoya kopyalandı.');
    } catch {
      toast.error('Panoya kopyalanamadı.');
    }
  };

  const handleExportPng = async (preferShare: boolean) => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await downloadGroupResultPng(state, preferShare);
      if (res.success && res.method !== 'cancelled') {
        toast.success(res.message || 'Görsel kaydedildi.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Görsel oluşturulamadı.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await downloadGroupResultPdf(state, getAcademicProfile());
      if (res.success) {
        toast.success(res.message || 'PDF belgesi indirildi.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'PDF oluşturulamadı.');
    } finally {
      setExporting(false);
    }
  };

  const hasResult = state.mode === 'groups' ? state.groups.length > 0 : state.orderList.length > 0;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
          Rastgele Proje Grubu ve Sunum Sırası Oluşturucu
        </h2>
        <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
          Öğrenci listesini yapıştırın; dengeli proje grupları oluşturun veya saat aralıklı adil sunum sırası çekin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Input & Settings */}
        <div className="lg:col-span-5 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
          {/* Mode Switch */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
            <button
              type="button"
              onClick={() => updateState((p) => ({ ...p, mode: 'groups' }))}
              className={cn(
                'py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
                state.mode === 'groups'
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                  : 'text-stone-600 dark:text-white/65 hover:text-stone-900 dark:hover:text-white'
              )}
            >
              Proje Grupları
            </button>
            <button
              type="button"
              onClick={() => updateState((p) => ({ ...p, mode: 'order' }))}
              className={cn(
                'py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
                state.mode === 'order'
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                  : 'text-stone-600 dark:text-white/65 hover:text-stone-900 dark:hover:text-white'
              )}
            >
              Sunum Sırası
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
              Liste Başlığı
            </label>
            <input
              type="text"
              value={state.title}
              onChange={(e) => updateState((p) => ({ ...p, title: e.target.value }))}
              placeholder="Örn. Bilgisayar Ağları Dönem Projesi"
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-stone-600 dark:text-white/75">
                Öğrenci Listesi ({students.length} kişi)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateState((p) => ({ ...p, rawList: SAMPLE_STUDENT_LIST }))}
                  className="text-[11px] font-semibold text-[var(--brand-fg)] hover:underline cursor-pointer"
                >
                  Örnek Liste
                </button>
                {state.rawList && (
                  <button
                    type="button"
                    onClick={() =>
                      updateState((p) => ({ ...p, rawList: '', groups: [], orderList: [] }))
                    }
                    className="text-[11px] font-semibold text-stone-400 hover:text-rose-600 cursor-pointer"
                  >
                    Temizle
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={7}
              value={state.rawList}
              onChange={(e) => updateState((p) => ({ ...p, rawList: e.target.value }))}
              placeholder={'Her satıra bir öğrenci adı yazın veya Excel/OBS listesinden yapıştırın...\n1. Ahmet Yılmaz\n2. Ayşe Kaya'}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)] leading-relaxed"
            />
            <p className="text-[11px] text-stone-400 dark:text-white/45 mt-1">
              Satır başındaki sıra numaraları otomatik temizlenir, tekrar eden isimler ayıklanır.
            </p>
          </div>

          {/* Mode-Specific Controls */}
          {state.mode === 'groups' ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateState((p) => ({ ...p, splitMode: 'by_size' }))}
                  className={cn(
                    'px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                    state.splitMode === 'by_size'
                      ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border-[var(--brand-soft-border)]'
                      : 'bg-white dark:bg-[#1d3540] text-stone-600 dark:text-white/70 border-[#e6e2d6] dark:border-white/10'
                  )}
                >
                  Kişi Sayısına Göre
                </button>
                <button
                  type="button"
                  onClick={() => updateState((p) => ({ ...p, splitMode: 'by_count' }))}
                  className={cn(
                    'px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                    state.splitMode === 'by_count'
                      ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border-[var(--brand-soft-border)]'
                      : 'bg-white dark:bg-[#1d3540] text-stone-600 dark:text-white/70 border-[#e6e2d6] dark:border-white/10'
                  )}
                >
                  Grup Sayısına Göre
                </button>
              </div>

              {state.splitMode === 'by_size' ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
                  <span className="text-xs font-semibold text-stone-700 dark:text-white/80">
                    Her Grupta Kaç Kişi Olsun?
                  </span>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={state.groupSize}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        groupSize: Math.max(2, Math.min(20, Number(e.target.value) || 2)),
                      }))
                    }
                    className="w-16 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-center text-sm font-bold text-stone-900 dark:text-white outline-none"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
                  <span className="text-xs font-semibold text-stone-700 dark:text-white/80">
                    Toplam Grup Sayısı
                  </span>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    value={state.groupCount}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        groupCount: Math.max(2, Math.min(30, Number(e.target.value) || 2)),
                      }))
                    }
                    className="w-16 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-center text-sm font-bold text-stone-900 dark:text-white outline-none"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <Switch
                size="sm"
                label="Sunum saat aralıklarını otomatik hesapla"
                labelClassName="text-xs text-stone-700 dark:text-white/80"
                checked={state.useTimeSlots}
                onChange={(checked) => updateState((p) => ({ ...p, useTimeSlots: checked }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10"
              />

              {state.useTimeSlots && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/60 mb-1">
                      Başlangıç Saati
                    </label>
                    <input
                      type="time"
                      value={state.startTime}
                      onChange={(e) => updateState((p) => ({ ...p, startTime: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm font-semibold text-stone-900 dark:text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 dark:text-white/60 mb-1">
                      Kişi Başı Süre (dk)
                    </label>
                    <input
                      type="number"
                      min={3}
                      max={60}
                      value={state.slotMinutes}
                      onChange={(e) =>
                        updateState((p) => ({
                          ...p,
                          slotMinutes: Math.max(3, Math.min(60, Number(e.target.value) || 10)),
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm font-semibold text-stone-900 dark:text-white outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>
              {state.mode === 'groups'
                ? hasResult
                  ? 'Grupları Yeniden Dağıt'
                  : 'Grupları Oluştur'
                : hasResult
                ? 'Sırayı Yeniden Çek'
                : 'Sunum Sırasını Çek'}
            </span>
          </button>
        </div>

        {/* Right: Results */}
        <div className="lg:col-span-7 space-y-4">
          {!hasResult ? (
            <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-8 sm:p-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white">
                Sonuçlar burada görünecek
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 max-w-sm mx-auto leading-relaxed">
                Soldaki alana sınıf listenizi yapıştırıp kura çekin. Beğendiğiniz grupları kilitleyebilir, tek dokunuşla metin, PNG görsel veya A4 PDF olarak dışa aktarabilirsiniz.
              </p>
            </div>
          ) : (
            <>
              {/* Export Action Bar */}
              <div className="flex items-center justify-between gap-2 flex-wrap rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 px-4 py-3">
                <div className="text-xs text-stone-600 dark:text-white/75 font-semibold">
                  {state.mode === 'groups'
                    ? `${state.groups.length} Grup · ${state.groups.reduce((a, g) => a + g.members.length, 0)} Öğrenci`
                    : `${state.orderList.length} Öğrenci Sıralandı`}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Metni Kopyala</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>PDF İndir</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportPng(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <ImageDown className="w-3.5 h-3.5" />
                    <span>PNG İndir</span>
                  </button>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => handleExportPng(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold hover:opacity-95 cursor-pointer disabled:opacity-50"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Paylaş</span>
                  </button>
                </div>
              </div>

              {state.mode === 'groups' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {state.groups.map((group) => (
                    <div
                      key={group.id}
                      className={cn(
                        'rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border p-4 space-y-3 transition-colors',
                        group.locked
                          ? 'border-[var(--brand-soft-border)] ring-1 ring-[var(--brand-soft-border)]'
                          : 'border-[#e6e2d6] dark:border-white/10'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white truncate">
                            {group.name}
                          </h4>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/75 shrink-0">
                            {group.members.length} kişi
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleGroupLock(group.id)}
                          className={cn(
                            'p-1.5 rounded-lg transition-colors cursor-pointer',
                            group.locked
                              ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)]'
                              : 'text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10'
                          )}
                          title={group.locked ? 'Kilidi Aç' : 'Yeniden kurada bu grubu sabitle'}
                          aria-label={group.locked ? 'Kilidi Aç' : 'Grubu Sabitle'}
                        >
                          {group.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <input
                        type="text"
                        value={group.topic}
                        onChange={(e) => handleGroupTopicChange(group.id, e.target.value)}
                        placeholder="Proje konusu ekle (isteğe bağlı)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 text-xs text-stone-700 dark:text-white/85 outline-none focus:border-[var(--brand-fg)]"
                      />

                      <ul className="space-y-1.5">
                        {group.members.map((member, mIdx) => (
                          <li
                            key={`${group.id}-${member}`}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6]/70 dark:border-white/5 text-xs sm:text-sm"
                          >
                            <span className="text-stone-800 dark:text-white font-medium truncate">
                              <span className="text-stone-400 dark:text-white/40 font-mono text-[11px] mr-1.5">
                                {mIdx + 1}.
                              </span>
                              {member}
                            </span>
                            {state.groups.length > 1 && (
                              <select
                                aria-label={`${member} için grup değiştir`}
                                value={group.id}
                                onChange={(e) => handleMoveMember(group.id, member, e.target.value)}
                                className="text-[11px] bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 rounded-md px-1.5 py-0.5 text-stone-600 dark:text-white/75 outline-none cursor-pointer"
                              >
                                {state.groups.map((target) => (
                                  <option key={target.id} value={target.id}>
                                    {target.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 divide-y divide-[#e6e2d6]/70 dark:divide-white/10 overflow-hidden">
                  {state.orderList.map((slot, idx) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] font-display font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                          {slot.order}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                            {slot.student}
                          </p>
                          {slot.timeLabel && (
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1 mt-0.5 tabular-nums">
                              <Clock className="w-3 h-3" />
                              <span>{slot.timeLabel}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleSlotLock(slot.id)}
                          className={cn(
                            'p-1.5 rounded-lg cursor-pointer transition-colors',
                            slot.locked
                              ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)]'
                              : 'text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10'
                          )}
                          title={slot.locked ? 'Sıra kilidini aç' : 'Bu sırayı sabitle'}
                          aria-label="Sırayı sabitle"
                        >
                          {slot.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSlot(idx, 'up')}
                          className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/65 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          aria-label="Yukarı taşı"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === state.orderList.length - 1}
                          onClick={() => handleMoveSlot(idx, 'down')}
                          className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/65 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          aria-label="Aşağı taşı"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    updateState((p) => ({
                      ...p,
                      groups: p.mode === 'groups' ? [] : p.groups,
                      orderList: p.mode === 'order' ? [] : p.orderList,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Mevcut Sonucu Temizle</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
