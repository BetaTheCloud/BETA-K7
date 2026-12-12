import { useEffect, useMemo, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  ExternalLink,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from '../icons/AdaptiveIcon';
import { Checkbox } from '../liquid-glass/controls/Checkbox';
import { Switch } from '../liquid-glass/controls/Switch';
import {
  addDaysToIsoDate,
  createSampleLibraryLoans,
  DAILY_OVERDUE_FINE_TL,
  formatIsoDateShortTR,
  formatIsoDateTR,
  getLibraryNotificationConfig,
  getLoanStatusMeta,
  getMemberPreset,
  getStoredLibraryLoans,
  getTodayIsoDate,
  getUpcomingLibraryLoanTriggers,
  LIBRARY_LOAN_NOTIF_CONFIG_CHANGED_EVENT,
  LIBRARY_LOANS_CHANGED_EVENT,
  LIBRARY_MEMBER_PRESETS,
  type LibraryBookLoan,
  type LibraryMemberGroup,
  type LibraryNotificationConfig,
  saveLibraryLoans,
  saveLibraryNotificationConfig,
  sendTestLibraryLoanNotification,
} from '../../lib/libraryLoanStorage';
import { cn } from '../../lib/utils';

interface LibraryLoanTrackerProps {
  accountUrl?: string;
}

type LoanFilter = 'active' | 'returned' | 'all';

interface LoanFormState {
  title: string;
  author: string;
  callNumber: string;
  memberGroup: LibraryMemberGroup;
  borrowDate: string;
  dueDate: string;
  renewCount: number;
  reminderEnabled: boolean;
  note: string;
}

function createInitialForm(group: LibraryMemberGroup = 'lisans'): LoanFormState {
  const today = getTodayIsoDate();
  const preset = getMemberPreset(group);
  return {
    title: '',
    author: '',
    callNumber: '',
    memberGroup: group,
    borrowDate: today,
    dueDate: addDaysToIsoDate(today, preset.loanDays),
    renewCount: 0,
    reminderEnabled: true,
    note: '',
  };
}

export default function LibraryLoanTracker({ accountUrl }: LibraryLoanTrackerProps) {
  const [loans, setLoans] = useState<LibraryBookLoan[]>(() => getStoredLibraryLoans());
  const [notifConfig, setNotifConfig] = useState<LibraryNotificationConfig>(() =>
    getLibraryNotificationConfig()
  );
  const [filter, setFilter] = useState<LoanFilter>('active');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [form, setForm] = useState<LoanFormState>(() => createInitialForm('lisans'));

  useEffect(() => {
    const syncLoans = () => setLoans(getStoredLibraryLoans());
    const syncConfig = () => setNotifConfig(getLibraryNotificationConfig());
    window.addEventListener(LIBRARY_LOANS_CHANGED_EVENT, syncLoans);
    window.addEventListener(LIBRARY_LOAN_NOTIF_CONFIG_CHANGED_EVENT, syncConfig);
    window.addEventListener('storage', syncLoans);
    return () => {
      window.removeEventListener(LIBRARY_LOANS_CHANGED_EVENT, syncLoans);
      window.removeEventListener(LIBRARY_LOAN_NOTIF_CONFIG_CHANGED_EVENT, syncConfig);
      window.removeEventListener('storage', syncLoans);
    };
  }, []);

  const persistLoans = (next: LibraryBookLoan[]) => {
    setLoans(next);
    saveLibraryLoans(next);
  };

  const persistNotifConfig = (next: LibraryNotificationConfig) => {
    setNotifConfig(next);
    saveLibraryNotificationConfig(next);
  };

  const enrichedLoans = useMemo(() => {
    const now = new Date();
    return loans
      .map((loan) => ({ loan, meta: getLoanStatusMeta(loan, now) }))
      .sort((a, b) => {
        if (a.loan.returned !== b.loan.returned) return a.loan.returned ? 1 : -1;
        return a.loan.dueDate.localeCompare(b.loan.dueDate);
      });
  }, [loans]);

  const metrics = useMemo(() => {
    let activeCount = 0;
    let urgentCount = 0;
    let overdueCount = 0;
    let totalFineTl = 0;
    let returnedCount = 0;

    for (const { loan, meta } of enrichedLoans) {
      if (loan.returned) {
        returnedCount += 1;
      } else {
        activeCount += 1;
        if (meta.status === 'overdue') {
          overdueCount += 1;
          urgentCount += 1;
          totalFineTl += meta.estimatedFineTl;
        } else if (meta.status === 'due_today' || meta.status === 'due_soon') {
          urgentCount += 1;
        }
      }
    }

    const scheduledCount = getUpcomingLibraryLoanTriggers(loans, notifConfig).length;

    return { activeCount, urgentCount, overdueCount, totalFineTl, returnedCount, scheduledCount };
  }, [enrichedLoans, loans, notifConfig]);

  const visibleLoans = useMemo(() => {
    if (filter === 'active') return enrichedLoans.filter((item) => !item.loan.returned);
    if (filter === 'returned') return enrichedLoans.filter((item) => item.loan.returned);
    return enrichedLoans;
  }, [enrichedLoans, filter]);

  const openAddForm = () => {
    setEditingId(null);
    setForm(createInitialForm(loans[0]?.memberGroup || 'lisans'));
    setShowForm(true);
  };

  const openEditForm = (loan: LibraryBookLoan) => {
    setEditingId(loan.id);
    setForm({
      title: loan.title,
      author: loan.author,
      callNumber: loan.callNumber,
      memberGroup: loan.memberGroup,
      borrowDate: loan.borrowDate,
      dueDate: loan.dueDate,
      renewCount: loan.renewCount,
      reminderEnabled: loan.reminderEnabled,
      note: loan.note,
    });
    setShowForm(true);
  };

  const handleGroupSelect = (group: LibraryMemberGroup) => {
    const preset = getMemberPreset(group);
    setForm((prev) => ({
      ...prev,
      memberGroup: group,
      dueDate: addDaysToIsoDate(prev.borrowDate || getTodayIsoDate(), preset.loanDays),
    }));
  };

  const handleBorrowDateChange = (nextBorrowDate: string) => {
    const preset = getMemberPreset(form.memberGroup);
    setForm((prev) => ({
      ...prev,
      borrowDate: nextBorrowDate,
      dueDate: nextBorrowDate ? addDaysToIsoDate(nextBorrowDate, preset.loanDays) : prev.dueDate,
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) {
      toast.error('Lütfen kitap adını girin.');
      return;
    }
    if (!form.dueDate) {
      toast.error('Lütfen son iade tarihini seçin.');
      return;
    }

    const preset = getMemberPreset(form.memberGroup);
    const nowTs = Date.now();

    if (editingId) {
      const next = loans.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title,
              author: form.author.trim(),
              callNumber: form.callNumber.trim(),
              memberGroup: form.memberGroup,
              borrowDate: form.borrowDate || getTodayIsoDate(),
              dueDate: form.dueDate,
              renewCount: Math.max(0, Math.min(preset.maxRenewals, form.renewCount)),
              maxRenewals: preset.maxRenewals,
              reminderEnabled: form.reminderEnabled,
              note: form.note.trim(),
              updatedAt: nowTs,
            }
          : item
      );
      persistLoans(next);
      toast.success('Kitap kaydı güncellendi.');
    } else {
      const created: LibraryBookLoan = {
        id: `loan-${nowTs}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        author: form.author.trim(),
        callNumber: form.callNumber.trim(),
        memberGroup: form.memberGroup,
        borrowDate: form.borrowDate || getTodayIsoDate(),
        dueDate: form.dueDate,
        renewCount: Math.max(0, Math.min(preset.maxRenewals, form.renewCount)),
        maxRenewals: preset.maxRenewals,
        reminderEnabled: form.reminderEnabled,
        returned: false,
        returnedAt: null,
        note: form.note.trim(),
        createdAt: nowTs,
        updatedAt: nowTs,
      };
      persistLoans([created, ...loans]);
      setFilter('active');
      toast.success('Kitap ödünç listesine eklendi.');
    }

    setShowForm(false);
    setEditingId(null);
  };

  const handleToggleReturned = (loan: LibraryBookLoan, returned: boolean) => {
    const today = getTodayIsoDate();
    const next = loans.map((item) =>
      item.id === loan.id
        ? {
            ...item,
            returned,
            returnedAt: returned ? today : null,
            updatedAt: Date.now(),
          }
        : item
    );
    persistLoans(next);
    toast.success(returned ? `"${loan.title}" iade edildi olarak işaretlendi.` : 'Kitap tekrar aktif listeye alındı.');
  };

  const handleRenewLoan = (loan: LibraryBookLoan) => {
    if (loan.renewCount >= loan.maxRenewals) {
      toast.error('K7AÜ yönergesine göre en fazla 2 kez uzatma yapılabilir.');
      return;
    }
    const preset = getMemberPreset(loan.memberGroup);
    const today = getTodayIsoDate();
    const baseDate = loan.dueDate > today ? loan.dueDate : today;
    const nextDueDate = addDaysToIsoDate(baseDate, preset.loanDays);
    const next = loans.map((item) =>
      item.id === loan.id
        ? {
            ...item,
            dueDate: nextDueDate,
            renewCount: item.renewCount + 1,
            updatedAt: Date.now(),
          }
        : item
    );
    persistLoans(next);
    toast.success(`İade tarihi ${formatIsoDateShortTR(nextDueDate)} tarihine uzatıldı (+${preset.loanDays} gün).`);
  };

  const handleToggleLoanReminder = (loan: LibraryBookLoan) => {
    const next = loans.map((item) =>
      item.id === loan.id
        ? { ...item, reminderEnabled: !item.reminderEnabled, updatedAt: Date.now() }
        : item
    );
    persistLoans(next);
  };

  const handleDeleteLoan = (loan: LibraryBookLoan) => {
    const next = loans.filter((item) => item.id !== loan.id);
    persistLoans(next);
    toast.success('Kitap kaydı silindi.');
  };

  const handleLoadSample = () => {
    const samples = createSampleLibraryLoans();
    persistLoans([...samples, ...loans]);
    setFilter('active');
    toast.success('Örnek ödünç kayıtları eklendi.');
  };

  const handleTestNotification = async () => {
    setTestingNotif(true);
    try {
      const res = await sendTestLibraryLoanNotification();
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setTestingNotif(false);
    }
  };

  return (
    <section
      aria-label="Kütüphane Kitap İade Hatırlatıcısı"
      className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-5 space-y-5 shadow-sm"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--brand-fg)] shrink-0" />
            <h4 className="font-display font-bold text-lg text-stone-900 dark:text-white">
              Kitap İade Hatırlatıcısı
            </h4>
          </div>
          <p className="text-xs text-stone-500 dark:text-white/65 mt-1 leading-relaxed">
            Ödünç aldığınız kitapların son iade gününü, 2 uzatma hakkınızı ve olası günlük {DAILY_OVERDUE_FINE_TL} TL gecikme hesabını takip edin.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            aria-expanded={showSettings}
            className={cn(
              'inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              showSettings
                ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-soft-border)] text-[var(--brand-fg)]'
                : 'bg-stone-100 dark:bg-white/10 border-stone-200 dark:border-white/10 text-stone-700 dark:text-white/85 hover:bg-stone-200/80 dark:hover:bg-white/15'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Hatırlatma Ayarları</span>
          </button>

          <button
            type="button"
            onClick={() => (showForm ? setShowForm(false) : openAddForm())}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showForm ? 'Formu Kapat' : 'Kitap Ekle'}</span>
          </button>
        </div>
      </div>

      {/* Summary Metric Strip (Single-Elevation, Clean Dividers, Tabular Numerals) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#e6e2d6] dark:border-white/10">
        <div className="py-1">
          <p className="text-xs text-stone-500 dark:text-white/60">Aktif Ödünç</p>
          <p className="text-xl font-display font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
            {metrics.activeCount}
          </p>
        </div>
        <div className="py-1 sm:border-l sm:border-[#e6e2d6] sm:dark:border-white/10 sm:pl-4">
          <p className="text-xs text-stone-500 dark:text-white/60">Yaklaşan / Geciken</p>
          <p
            className={cn(
              'text-xl font-display font-bold tabular-nums mt-0.5',
              metrics.overdueCount > 0
                ? 'text-rose-600 dark:text-rose-300'
                : metrics.urgentCount > 0
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-stone-900 dark:text-white'
            )}
          >
            {metrics.urgentCount}
          </p>
        </div>
        <div className="py-1 sm:border-l sm:border-[#e6e2d6] sm:dark:border-white/10 sm:pl-4">
          <p className="text-xs text-stone-500 dark:text-white/60">Tahmini Gecikme</p>
          <p
            className={cn(
              'text-xl font-display font-bold tabular-nums mt-0.5',
              metrics.totalFineTl > 0
                ? 'text-rose-600 dark:text-rose-300'
                : 'text-emerald-700 dark:text-emerald-300'
            )}
          >
            {metrics.totalFineTl} TL
          </p>
        </div>
        <div className="py-1 sm:border-l sm:border-[#e6e2d6] sm:dark:border-white/10 sm:pl-4">
          <p className="text-xs text-stone-500 dark:text-white/60">Planlı Bildirim</p>
          <p className="text-xl font-display font-bold text-stone-900 dark:text-white tabular-nums mt-0.5">
            {notifConfig.enabled ? metrics.scheduledCount : 0}
          </p>
        </div>
      </div>

      {/* Collapsible Reminder Settings Drawer */}
      {showSettings && (
        <div className="rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-stone-50/80 dark:bg-[#1d3540]/70 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e6e2d6] dark:border-white/10">
            <Switch
              label="İade Bildirimlerini Etkinleştir"
              description="Seçtiğiniz günlerde cihaz üzerinden hatırlatma gönderir"
              checked={notifConfig.enabled}
              onChange={(checked) => persistNotifConfig({ ...notifConfig, enabled: checked })}
              className="w-full sm:w-auto"
            />

            <button
              type="button"
              disabled={testingNotif}
              onClick={handleTestNotification}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-white hover:border-[var(--brand-fg)]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Bell className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
              <span>{testingNotif ? 'Gönderiliyor...' : 'Test Bildirimi Gönder'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-stone-700 dark:text-white/85">
                Hatırlatma Günleri
              </p>
              <div className="flex flex-col gap-2.5">
                <Checkbox
                  size="sm"
                  label="İadeden 3 gün önce hatırlat"
                  checked={notifConfig.notify3DaysBefore}
                  disabled={!notifConfig.enabled}
                  onChange={(checked) =>
                    persistNotifConfig({ ...notifConfig, notify3DaysBefore: checked })
                  }
                />
                <Checkbox
                  size="sm"
                  label="İadeden 1 gün önce hatırlat"
                  checked={notifConfig.notify1DayBefore}
                  disabled={!notifConfig.enabled}
                  onChange={(checked) =>
                    persistNotifConfig({ ...notifConfig, notify1DayBefore: checked })
                  }
                />
                <Checkbox
                  size="sm"
                  label="Son iade günü sabahında hatırlat"
                  checked={notifConfig.notifyOnDueDay}
                  disabled={!notifConfig.enabled}
                  onChange={(checked) =>
                    persistNotifConfig({ ...notifConfig, notifyOnDueDay: checked })
                  }
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="lib-reminder-time"
                  className="block text-xs font-semibold text-stone-700 dark:text-white/85 mb-1.5"
                >
                  Bildirim Saati
                </label>
                <input
                  id="lib-reminder-time"
                  type="time"
                  value={notifConfig.reminderTime}
                  disabled={!notifConfig.enabled}
                  onChange={(e) =>
                    persistNotifConfig({ ...notifConfig, reminderTime: e.target.value })
                  }
                  className="w-full sm:w-44 min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm font-medium text-stone-900 dark:text-white tabular-nums disabled:opacity-50"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Checkbox
                  size="sm"
                  label="Sesli uyarı"
                  checked={notifConfig.sound}
                  disabled={!notifConfig.enabled}
                  onChange={(checked) => persistNotifConfig({ ...notifConfig, sound: checked })}
                />
                <Checkbox
                  size="sm"
                  label="Titreşim"
                  checked={notifConfig.vibrate}
                  disabled={!notifConfig.enabled}
                  onChange={(checked) => persistNotifConfig({ ...notifConfig, vibrate: checked })}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Book Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-stone-50/80 dark:bg-[#1d3540]/70 p-4 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white">
              {editingId ? 'Ödünç Kitap Kaydını Düzenle' : 'Yeni Ödünç Kitap Ekle'}
            </h5>
            <span className="text-xs text-stone-500 dark:text-white/55">
              Üye grubu süreyi otomatik hesaplar
            </span>
          </div>

          {/* Member Group Quick Presets */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-stone-700 dark:text-white/80">
              Üye Grubu ve Standart Ödünç Süresi
            </span>
            <div className="flex flex-wrap gap-1.5">
              {LIBRARY_MEMBER_PRESETS.map((preset) => {
                const active = form.memberGroup === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleGroupSelect(preset.id)}
                    className={cn(
                      'min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                      active
                        ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent'
                        : 'bg-white dark:bg-[#264653] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/15 hover:border-[var(--brand-fg)]/50'
                    )}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1">
                Kitap Adı *
              </label>
              <input
                type="text"
                required
                placeholder="Örn: Bilimsel Araştırma Yöntemleri"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white placeholder:text-stone-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1">
                Yazar (İsteğe Bağlı)
              </label>
              <input
                type="text"
                placeholder="Örn: Şener Büyüköztürk"
                value={form.author}
                onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white placeholder:text-stone-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1">
                Ödünç Alma Tarihi
              </label>
              <input
                type="date"
                value={form.borrowDate}
                onChange={(e) => handleBorrowDateChange(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1">
                Son İade Tarihi *
              </label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1">
                Yer Numarası / Barkod (İsteğe Bağlı)
              </label>
              <input
                type="text"
                placeholder="Örn: QA 76.9 .A43"
                value={form.callNumber}
                onChange={(e) => setForm((prev) => ({ ...prev, callNumber: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm font-mono text-stone-900 dark:text-white placeholder:font-sans placeholder:text-stone-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-white/80 mb-1">
                Kısa Not (Salon / Ders)
              </label>
              <input
                type="text"
                placeholder="Örn: 1. Kat, Bitirme tezi kaynağı"
                value={form.note}
                onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white placeholder:text-stone-400"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#e6e2d6] dark:border-white/10">
            <Switch
              size="sm"
              label="Bu kitap için iade bildirimi gönder"
              checked={form.reminderEnabled}
              onChange={(checked) => setForm((prev) => ({ ...prev, reminderEnabled: checked }))}
            />

            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-white/75 hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
              >
                {editingId ? 'Değişiklikleri Kaydet' : 'Listeye Ekle'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      {loans.length > 0 && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
            {(
              [
                { id: 'active', label: `Aktif (${metrics.activeCount})` },
                { id: 'returned', label: `İade Edilen (${metrics.returnedCount})` },
                { id: 'all', label: `Tümü (${loans.length})` },
              ] as Array<{ id: LoanFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums',
                  filter === tab.id
                    ? 'bg-white dark:bg-[#264653] text-stone-900 dark:text-white shadow-2xs'
                    : 'text-stone-600 dark:text-white/65 hover:text-stone-900 dark:hover:text-white'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <a
            href={accountUrl || 'https://yordam.kilis.edu.tr/'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-fg)] hover:underline whitespace-nowrap"
          >
            <span>Yordam Hesabımda Süre Uzat</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Loans List or Empty State */}
      {visibleLoans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#d8d2c4] dark:border-white/15 p-6 text-center space-y-3">
          <div className="w-11 h-11 mx-auto rounded-xl bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-white/70 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white">
              {loans.length === 0
                ? 'Henüz kayıtlı kütüphane kitabınız yok'
                : filter === 'active'
                  ? 'Aktif ödünç kitabınız bulunmuyor'
                  : 'Henüz iade edilmiş kitap kaydı yok'}
            </h5>
            <p className="text-xs text-stone-500 dark:text-white/65 leading-relaxed">
              {loans.length === 0
                ? 'Kütüphaneden ödünç aldığınız kitapları ekleyin; son iade tarihinden 3 gün önce, 1 gün önce ve iade günü sabahında hatırlatma alın.'
                : 'Farklı bir sekme seçebilir veya yeni kitap ekleyebilirsiniz.'}
            </p>
          </div>
          {loans.length === 0 && (
            <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>İlk Kitabını Ekle</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/85 text-xs font-semibold hover:bg-stone-200 dark:hover:bg-white/15 transition-colors cursor-pointer"
              >
                <span>Örnek Kayıtla Dene</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[#e6e2d6] dark:divide-white/10 border-t border-[#e6e2d6] dark:border-white/10">
          {visibleLoans.map(({ loan, meta }) => {
            const preset = getMemberPreset(loan.memberGroup);
            const canRenew = !loan.returned && loan.renewCount < loan.maxRenewals;
            const statusTextClass =
              meta.status === 'overdue'
                ? 'text-rose-700 dark:text-rose-300'
                : meta.status === 'due_today' || meta.status === 'due_soon'
                  ? 'text-amber-700 dark:text-amber-300'
                  : meta.status === 'returned'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-stone-600 dark:text-white/75';

            const StatusIcon =
              meta.status === 'overdue'
                ? AlertTriangle
                : meta.status === 'returned'
                  ? CheckCircle2
                  : Clock;

            return (
              <div
                key={loan.id}
                className={cn(
                  'py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 transition-opacity',
                  loan.returned && 'opacity-75'
                )}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="pt-0.5 shrink-0">
                    <Checkbox
                      shape="circle"
                      size="md"
                      accent="emerald"
                      checked={loan.returned}
                      ariaLabel={`${loan.title} iade edildi`}
                      onChange={(checked) => handleToggleReturned(loan, checked)}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h5
                        className={cn(
                          'font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white',
                          loan.returned && 'line-through text-stone-500 dark:text-white/55'
                        )}
                      >
                        {loan.title}
                      </h5>
                      {loan.author && (
                        <span className="text-xs text-stone-500 dark:text-white/60">
                          — {loan.author}
                        </span>
                      )}
                    </div>

                    {/* Clean Unboxed Metadata Row (Zero-Pill Discipline) */}
                    <div className="flex items-center gap-2 flex-wrap text-xs text-stone-500 dark:text-white/65 tabular-nums">
                      <span>Son İade: {formatIsoDateTR(loan.dueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Uzatma: {loan.renewCount}/{loan.maxRenewals}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{preset.label}</span>
                      {loan.callNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-stone-700 dark:text-white/80">
                            {loan.callNumber}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Status Line with Icon + Explicit Text (No Color-Only Signaling) */}
                    <div className={cn('flex items-center gap-1.5 text-xs font-semibold tabular-nums pt-0.5', statusTextClass)}>
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{meta.label}</span>
                      {loan.note && (
                        <>
                          <span aria-hidden="true" className="text-stone-400 dark:text-white/30 font-normal">
                            ·
                          </span>
                          <span className="font-normal text-stone-500 dark:text-white/60 truncate">
                            {loan.note}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Controls */}
                <div className="flex items-center gap-1.5 flex-wrap pl-8 lg:pl-0 shrink-0">
                  {!loan.returned && (
                    <button
                      type="button"
                      disabled={!canRenew}
                      onClick={() => handleRenewLoan(loan)}
                      title={
                        canRenew
                          ? `Son iade tarihini ${preset.loanDays} gün uzat`
                          : 'Maksimum 2 uzatma hakkı doldu'
                      }
                      className={cn(
                        'inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 tabular-nums',
                        canRenew
                          ? 'bg-white dark:bg-[#1d3540] border-[#e6e2d6] dark:border-white/15 text-stone-800 dark:text-white hover:border-[var(--brand-fg)]/60 cursor-pointer'
                          : 'bg-stone-100 dark:bg-white/5 border-transparent text-stone-400 dark:text-white/35 cursor-not-allowed'
                      )}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {canRenew ? `+${preset.loanDays} Gün Uzat` : 'Uzatma Doldu'}
                      </span>
                    </button>
                  )}

                  {!loan.returned && (
                    <button
                      type="button"
                      onClick={() => handleToggleLoanReminder(loan)}
                      title={loan.reminderEnabled ? 'Bu kitabın hatırlatmasını kapat' : 'Hatırlatmayı aç'}
                      aria-label={loan.reminderEnabled ? 'Hatırlatma açık' : 'Hatırlatma kapalı'}
                      className={cn(
                        'inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer',
                        loan.reminderEnabled
                          ? 'bg-[var(--brand-soft-bg)] border-[var(--brand-soft-border)] text-[var(--brand-fg)]'
                          : 'bg-stone-100 dark:bg-white/5 border-transparent text-stone-400 dark:text-white/40 hover:text-stone-600'
                      )}
                    >
                      {loan.reminderEnabled ? (
                        <Bell className="w-4 h-4" />
                      ) : (
                        <BellOff className="w-4 h-4" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditForm(loan)}
                    title="Düzenle"
                    aria-label={`${loan.title} kaydını düzenle`}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-stone-100 dark:bg-white/5 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-600 dark:text-white/75 transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteLoan(loan)}
                    title="Sil"
                    aria-label={`${loan.title} kaydını sil`}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-stone-100 dark:bg-white/5 hover:bg-rose-500/15 text-stone-500 hover:text-rose-600 dark:text-white/65 dark:hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
