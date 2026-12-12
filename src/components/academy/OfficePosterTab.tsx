import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Building2,
  Clock,
  Copy,
  CreditCard,
  Edit2,
  FileDown,
  Globe,
  ImageDown,
  Mail,
  MapPin,
  Phone,
  Plus,
  Printer,
  Share2,
  Trash2,
  UserCheck,
} from '../icons/AdaptiveIcon';
import { Switch } from '../liquid-glass/controls/Switch';
import {
  ACADEMIC_TITLES,
  ACADEMY_DATA_CHANGED_EVENT,
  AcademicProfile,
  OFFICE_THEME_PALETTES,
  OFFICE_WEEKDAYS,
  OfficeCardProfile,
  OfficeCardTheme,
  OfficeHourSlot,
  OfficeWeekday,
  getAcademicProfile,
  getOfficeCardProfile,
  hasAcademicProfileData,
  resolveEffectiveOfficeProfile,
  saveOfficeCardProfile,
} from '../../lib/academyStorage';
import {
  downloadBusinessCardPng,
  downloadOfficePosterPdf,
} from '../../lib/academyExport';
import { cn } from '../../lib/utils';

type PreviewMode = 'poster' | 'card';

interface OfficePosterTabProps {
  onOpenProfile?: () => void;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AK';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR');
}

function formatPhoneCombo(phone: string, internalPhone: string): string {
  const p = phone.trim();
  const ext = internalPhone.trim();
  if (p && ext) return `${p} · Dahili ${ext}`;
  if (p) return p;
  if (ext) return `Dahili: ${ext}`;
  return '';
}

export default function OfficePosterTab({ onOpenProfile }: OfficePosterTabProps) {
  const [rawOffice, setRawOffice] = useState<OfficeCardProfile>(() => getOfficeCardProfile());
  const [academicProfile, setAcademicProfile] = useState<AcademicProfile>(() =>
    getAcademicProfile()
  );
  const [previewMode, setPreviewMode] = useState<PreviewMode>('poster');
  const [exporting, setExporting] = useState<'pdf' | 'png' | 'share' | null>(null);

  useEffect(() => {
    const syncProfile = (ev?: Event) => {
      const customArea = (ev as CustomEvent | undefined)?.detail?.area;
      if (customArea && customArea !== 'profile') return;
      setAcademicProfile(getAcademicProfile());
    };
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const hasSavedAcademic = hasAcademicProfileData(academicProfile);
  const isSynced = rawOffice.syncFromProfile && hasSavedAcademic;

  const profile = useMemo(
    () => resolveEffectiveOfficeProfile(rawOffice, academicProfile),
    [rawOffice, academicProfile]
  );

  const updateOffice = (updater: (prev: OfficeCardProfile) => OfficeCardProfile) => {
    const next = updater(rawOffice);
    setRawOffice(next);
    saveOfficeCardProfile(next);
  };

  const palette = OFFICE_THEME_PALETTES[profile.theme] || OFFICE_THEME_PALETTES.burgundy;

  const handleAddHourSlot = () => {
    if (rawOffice.hours.length >= 5) {
      toast.error('Kapı afişinde en fazla 5 görüşme satırı gösterilebilir.');
      return;
    }
    const usedDays = new Set(rawOffice.hours.map((h) => h.day));
    const nextDay: OfficeWeekday =
      OFFICE_WEEKDAYS.find((d) => !usedDays.has(d)) || 'Çarşamba';

    const newSlot: OfficeHourSlot = {
      id: `slot-${Date.now()}`,
      day: nextDay,
      startTime: '14:00',
      endTime: '16:00',
      note: 'Öğrenci görüşmeleri',
    };
    updateOffice((p) => ({ ...p, hours: [...p.hours, newSlot] }));
  };

  const handleUpdateSlot = (id: string, patch: Partial<OfficeHourSlot>) => {
    updateOffice((p) => ({
      ...p,
      hours: p.hours.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  };

  const handleRemoveSlot = (id: string) => {
    updateOffice((p) => ({
      ...p,
      hours: p.hours.filter((h) => h.id !== id),
    }));
  };

  const handleDownloadPdf = async () => {
    if (exporting) return;
    setExporting('pdf');
    try {
      const res = await downloadOfficePosterPdf(profile);
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'PDF oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadCard = async (preferShare: boolean) => {
    if (exporting) return;
    setExporting(preferShare ? 'share' : 'png');
    try {
      const res = await downloadBusinessCardPng(profile, preferShare);
      if (res.success && res.method !== 'cancelled') {
        toast.success(res.message || 'Dijital kartvizit hazırlandı.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Kartvizit görseli oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const handleCopyContactSummary = async () => {
    const hoursText = profile.hours
      .map((h) => `• ${h.day}: ${h.startTime} – ${h.endTime}${h.note ? ` (${h.note})` : ''}`)
      .join('\n');
    const phoneDisplay = formatPhoneCombo(profile.phone, profile.internalPhone);
    const summary = [
      `${profile.title} ${profile.fullName}`.trim(),
      profile.adminRole ? profile.adminRole : '',
      [profile.faculty, profile.department].filter(Boolean).join(' · '),
      [profile.building, profile.roomNo].filter(Boolean).join(' · '),
      phoneDisplay,
      profile.email ? `E-posta: ${profile.email}` : '',
      profile.websiteOrOrcid ? `Akademik Profil: ${profile.websiteOrOrcid}` : '',
      hoursText ? `\nOfis Saatleri:\n${hoursText}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      toast.success('İletişim ve ofis saatleri metni kopyalandı.');
    } catch {
      toast.error('Panoya kopyalanamadı.');
    }
  };

  const phoneDisplay = formatPhoneCombo(profile.phone, profile.internalPhone);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
          Ofis Saatleri Kapı Afişi ve Dijital Kartvizit
        </h2>
        <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
          Akademik Profilim bilgileriniz ve 1:1 fotoğrafınızla yazdırılabilir A4 kapı afişi (PDF) ve paylaşılabilir dijital kartvizit (PNG) oluşturun.
        </p>
      </div>

      {/* Auto-Sync Banner with Akademik Profilim */}
      <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white">
              {isSynced
                ? 'Bilgiler Akademik Profilim sekmesinden otomatik alınıyor'
                : hasSavedAcademic
                ? 'Bu kart için manuel düzenleme aktif'
                : 'Akademik Profilim henüz doldurulmadı'}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-white/60 mt-0.5">
              {isSynced
                ? 'Ad-soyad, ünvan, bölüm, idari görev, iletişim, akademik bağlantı ve 1:1 fotoğrafınız otomatik yansıtılır.'
                : 'Akademik Profilim bilgilerinizi doldurduğunuzda tüm kart ve afişlere otomatik aktarılır.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {hasSavedAcademic && (
            <div className="inline-flex items-center px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10">
              <Switch
                size="sm"
                label="Profilden al"
                labelClassName="text-xs text-stone-700 dark:text-white/85"
                checked={rawOffice.syncFromProfile}
                onChange={(checked) =>
                  updateOffice((p) => ({ ...p, syncFromProfile: checked }))
                }
              />
            </div>
          )}
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>{hasSavedAcademic ? 'Profili Düzenle' : 'Profili Oluştur'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Settings & Office Hours Editor */}
        <div className="lg:col-span-6 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
          {/* Theme Palette Swatches */}
          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-2">
              Tasarım Renk Paleti
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(OFFICE_THEME_PALETTES) as OfficeCardTheme[]).map((themeKey) => {
                const t = OFFICE_THEME_PALETTES[themeKey];
                const active = rawOffice.theme === themeKey;
                return (
                  <button
                    key={themeKey}
                    type="button"
                    onClick={() => updateOffice((p) => ({ ...p, theme: themeKey }))}
                    className={cn(
                      'flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                      active
                        ? 'border-stone-900 dark:border-white bg-white dark:bg-[#1d3540] shadow-xs'
                        : 'border-[#e6e2d6] dark:border-white/10 bg-stone-50/70 dark:bg-white/5 text-stone-600 dark:text-white/70'
                    )}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: t.primary }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1:1 Photo Display Toggles */}
          {profile.photoDataUrl && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Switch
                size="sm"
                label="Kapı afişinde 1:1 fotoğrafı göster"
                labelClassName="text-xs text-stone-700 dark:text-white/85"
                checked={rawOffice.showPhotoOnPoster}
                onChange={(checked) =>
                  updateOffice((p) => ({ ...p, showPhotoOnPoster: checked }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10"
              />
              <Switch
                size="sm"
                label="Kartvizitte 1:1 fotoğrafı göster"
                labelClassName="text-xs text-stone-700 dark:text-white/85"
                checked={rawOffice.showPhotoOnCard}
                onChange={(checked) =>
                  updateOffice((p) => ({ ...p, showPhotoOnCard: checked }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10"
              />
            </div>
          )}

          {/* Identity Fields (shown when manual mode or no academic profile yet) */}
          {!isSynced && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Akademik Ünvan
                </label>
                <select
                  value={
                    ACADEMIC_TITLES.includes(rawOffice.title as any) ? rawOffice.title : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      updateOffice((p) => ({ ...p, title: e.target.value }));
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                >
                  {ACADEMIC_TITLES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                  <option value="__custom__">Diğer</option>
                </select>
              </div>
              <div className="sm:col-span-7">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Ad Soyad
                </label>
                <input
                  type="text"
                  value={rawOffice.fullName}
                  onChange={(e) => updateOffice((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Örn. Ayşe Yılmaz"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Fakülte / Yüksekokul / MYO
                </label>
                <input
                  type="text"
                  value={rawOffice.faculty}
                  onChange={(e) => updateOffice((p) => ({ ...p, faculty: e.target.value }))}
                  placeholder="Fakülte veya birim adı"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Bölüm / Anabilim Dalı
                </label>
                <input
                  type="text"
                  value={rawOffice.department}
                  onChange={(e) => updateOffice((p) => ({ ...p, department: e.target.value }))}
                  placeholder="Bölüm adı"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-12">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  İdari Görev (İsteğe bağlı)
                </label>
                <input
                  type="text"
                  value={rawOffice.adminRole}
                  onChange={(e) => updateOffice((p) => ({ ...p, adminRole: e.target.value }))}
                  placeholder="Örn. Bölüm Başkan Yardımcısı"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Yerleşke / Bina
                </label>
                <input
                  type="text"
                  value={rawOffice.building}
                  onChange={(e) => updateOffice((p) => ({ ...p, building: e.target.value }))}
                  placeholder="Örn. Merkez Yerleşke · A Blok"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Kat / Oda Numarası
                </label>
                <input
                  type="text"
                  value={rawOffice.roomNo}
                  onChange={(e) => updateOffice((p) => ({ ...p, roomNo: e.target.value }))}
                  placeholder="Örn. Kat 2 · Oda 214"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Telefon
                </label>
                <input
                  type="text"
                  value={rawOffice.phone}
                  onChange={(e) => updateOffice((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="0348 814 26 66"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Dahili Telefon
                </label>
                <input
                  type="text"
                  value={rawOffice.internalPhone}
                  onChange={(e) => updateOffice((p) => ({ ...p, internalPhone: e.target.value }))}
                  placeholder="Örn. 2400"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Kurumsal E-Posta
                </label>
                <input
                  type="email"
                  value={rawOffice.email}
                  onChange={(e) => updateOffice((p) => ({ ...p, email: e.target.value }))}
                  placeholder="adsoyad@kilis.edu.tr"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Akademik Profil / ORCID
                </label>
                <input
                  type="text"
                  value={rawOffice.websiteOrOrcid}
                  onChange={(e) => updateOffice((p) => ({ ...p, websiteOrOrcid: e.target.value }))}
                  placeholder="orcid.org/0000-..."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
                />
              </div>
            </div>
          )}

          {/* Semester Label */}
          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
              Dönem Başlığı
            </label>
            <input
              type="text"
              value={rawOffice.semesterLabel}
              onChange={(e) => updateOffice((p) => ({ ...p, semesterLabel: e.target.value }))}
              placeholder="2025 – 2026 Bahar Dönemi"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
            />
          </div>

          {/* Weekly Office Hours Editor */}
          <div className="space-y-2.5 pt-2 border-t border-[#e6e2d6] dark:border-white/10">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-700 dark:text-white/85">
                Haftalık Ofis Saatleri ({rawOffice.hours.length}/5)
              </label>
              <button
                type="button"
                onClick={handleAddHourSlot}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Saat Ekle</span>
              </button>
            </div>

            <div className="space-y-2">
              {rawOffice.hours.map((slot) => (
                <div
                  key={slot.id}
                  className="p-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 space-y-2"
                >
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={slot.day}
                      onChange={(e) =>
                        handleUpdateSlot(slot.id, { day: e.target.value as OfficeWeekday })
                      }
                      className="col-span-5 px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs font-semibold text-stone-800 dark:text-white outline-none"
                    >
                      {OFFICE_WEEKDAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      value={slot.startTime}
                      onChange={(e) => handleUpdateSlot(slot.id, { startTime: e.target.value })}
                      className="col-span-3 px-2 py-1.5 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs font-semibold text-stone-800 dark:text-white outline-none"
                    />
                    <input
                      type="time"
                      value={slot.endTime}
                      onChange={(e) => handleUpdateSlot(slot.id, { endTime: e.target.value })}
                      className="col-span-3 px-2 py-1.5 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/15 text-xs font-semibold text-stone-800 dark:text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(slot.id)}
                      className="col-span-1 flex justify-center p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                      aria-label="Görüşme saatini sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={slot.note}
                    onChange={(e) => handleUpdateSlot(slot.id, { note: e.target.value })}
                    placeholder="Kısa açıklama (örn. Öğrenci görüşmeleri, Tez danışmanlığı)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 text-xs text-stone-700 dark:text-white/85 outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
              Kapı Afişi Alt Notu
            </label>
            <textarea
              rows={2}
              value={rawOffice.officeNote}
              onChange={(e) => updateOffice((p) => ({ ...p, officeNote: e.target.value }))}
              placeholder="Örn. Ofis saatleri dışındaki görüşmeler için lütfen e-posta ile randevu alınız."
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none resize-none"
            />
          </div>
        </div>

        {/* Right: Live Visual Preview & Export Controls */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-20">
          {/* Preview Mode Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10">
            <button
              type="button"
              onClick={() => setPreviewMode('poster')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
                previewMode === 'poster'
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                  : 'text-stone-600 dark:text-white/70 hover:text-stone-900 dark:hover:text-white'
              )}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>A4 Kapı Afişi</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('card')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
                previewMode === 'card'
                  ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-xs'
                  : 'text-stone-600 dark:text-white/70 hover:text-stone-900 dark:hover:text-white'
              )}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Dijital Kartvizit</span>
            </button>
          </div>

          {/* Live Preview Surface */}
          {previewMode === 'poster' ? (
            <div
              className="rounded-2xl bg-[#fcfbf9] text-stone-900 border-2 shadow-md overflow-hidden p-4 sm:p-5 space-y-4"
              style={{ borderColor: palette.border }}
            >
              {/* Poster Header */}
              <div
                className="rounded-xl p-4 sm:p-5 text-white space-y-2"
                style={{
                  background: `linear-gradient(135deg, ${palette.primaryDark}, ${palette.primary})`,
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-wider uppercase text-white/80">
                  <span>Ofis Saatleri ve İletişim</span>
                  {profile.semesterLabel && <span>{profile.semesterLabel}</span>}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold text-white/85">
                      {profile.title || 'Öğretim Elemanı'}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-display font-extrabold leading-tight">
                      {profile.fullName || 'Adınız Soyadınız'}
                    </h3>
                    {profile.adminRole && (
                      <p className="text-xs font-bold text-amber-200">{profile.adminRole}</p>
                    )}
                    <p className="text-xs text-white/80 leading-snug pt-0.5">
                      {[profile.faculty, profile.department].filter(Boolean).join(' · ') || 'Akademik Birim'}
                    </p>
                  </div>

                  {profile.showPhotoOnPoster && profile.photoDataUrl && (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-white/40 shrink-0 shadow-sm">
                      <img
                        src={profile.photoDataUrl}
                        alt={profile.fullName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Location Banner */}
              <div
                className="rounded-xl p-3 border flex items-center gap-3"
                style={{ backgroundColor: palette.softBg, borderColor: palette.border }}
              >
                <MapPin className="w-4 h-4 shrink-0" style={{ color: palette.primary }} />
                <div className="min-w-0">
                  <div
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: palette.primary }}
                  >
                    Ofis Konumu
                  </div>
                  <div className="text-xs sm:text-sm font-display font-bold text-stone-900 truncate">
                    {[profile.building, profile.roomNo].filter(Boolean).join(' · ') || 'Belirtilmedi'}
                  </div>
                </div>
              </div>

              {/* Weekly Hours */}
              <div className="space-y-2">
                <h4 className="text-xs font-display font-extrabold text-stone-900 flex items-center gap-2">
                  <span
                    className="w-1.5 h-4 rounded-full inline-block"
                    style={{ backgroundColor: palette.primary }}
                  />
                  Haftalık Öğrenci Görüşme Saatleri
                </h4>

                {profile.hours.length === 0 ? (
                  <p className="text-xs text-stone-500 p-3 rounded-xl bg-white border border-stone-200">
                    Randevu ile görüşme yapılmaktadır.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {profile.hours.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border text-xs"
                        style={{ borderColor: palette.border }}
                      >
                        <span
                          className="px-2.5 py-1 rounded-lg text-white font-bold text-[11px] shrink-0 min-w-[82px] text-center"
                          style={{ backgroundColor: palette.primary }}
                        >
                          {slot.day}
                        </span>
                        <span className="font-display font-bold text-stone-900 tabular-nums">
                          {slot.startTime} – {slot.endTime}
                        </span>
                        <span className="text-[11px] text-stone-500 truncate text-right flex-1">
                          {slot.note}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Note & Contact Footer */}
              {profile.officeNote && (
                <div
                  className="rounded-xl p-3 border text-xs text-stone-700 leading-relaxed"
                  style={{ backgroundColor: palette.softBg, borderColor: palette.border }}
                >
                  {profile.officeNote}
                </div>
              )}

              <div className="pt-2 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-700">
                {profile.email && (
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Mail className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                    {profile.email}
                  </span>
                )}
                {phoneDisplay && (
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Phone className="w-3.5 h-3.5" style={{ color: palette.primary }} />
                    {phoneDisplay}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#fcfbf9] text-stone-900 border border-[#e6e2d6] shadow-md overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-12">
                {/* Left Identity Strip */}
                <div
                  className="sm:col-span-5 p-5 text-white flex flex-col justify-between gap-4 border-b-4 sm:border-b-0 sm:border-r-4"
                  style={{
                    background: `linear-gradient(155deg, ${palette.primaryDark}, ${palette.primary})`,
                    borderColor: palette.accent,
                  }}
                >
                  <div className="space-y-3">
                    {profile.showPhotoOnCard && profile.photoDataUrl ? (
                      <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/40 shadow-xs">
                        <img
                          src={profile.photoDataUrl}
                          alt={profile.fullName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center font-display font-extrabold text-lg">
                        {getInitials(profile.fullName)}
                      </div>
                    )}
                    <div>
                      <p className="text-xs text-white/80 font-medium">
                        {profile.title || 'Öğretim Elemanı'}
                      </p>
                      <h3 className="text-lg font-display font-extrabold leading-tight mt-0.5">
                        {profile.fullName || 'Adınız Soyadınız'}
                      </h3>
                      {profile.adminRole && (
                        <p className="text-[11px] font-bold text-amber-200 mt-0.5">
                          {profile.adminRole}
                        </p>
                      )}
                    </div>
                    <div className="text-[11px] text-white/75 space-y-0.5 leading-snug">
                      {profile.faculty && <p className="font-semibold text-white/90">{profile.faculty}</p>}
                      {profile.department && <p>{profile.department}</p>}
                    </div>
                  </div>
                  <p className="text-[9px] font-bold tracking-widest uppercase text-white/55">
                    K7AÜ AKADEMİ · DİJİTAL KARTVİZİT
                  </p>
                </div>

                {/* Right Contact + Hours */}
                <div className="sm:col-span-7 p-4 sm:p-5 space-y-3 bg-[#fcfbf9]">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-stone-800">
                      <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: palette.primary }} />
                      <span className="font-semibold truncate">
                        {[profile.building, profile.roomNo].filter(Boolean).join(' · ') || '—'}
                      </span>
                    </div>
                    {phoneDisplay && (
                      <div className="flex items-center gap-2 text-stone-800">
                        <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: palette.primary }} />
                        <span className="font-semibold truncate">{phoneDisplay}</span>
                      </div>
                    )}
                    {profile.email && (
                      <div className="flex items-center gap-2 text-stone-800">
                        <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: palette.primary }} />
                        <span className="font-semibold truncate">{profile.email}</span>
                      </div>
                    )}
                    {profile.websiteOrOrcid && (
                      <div className="flex items-center gap-2 text-stone-800">
                        <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: palette.primary }} />
                        <span className="font-semibold truncate">{profile.websiteOrOrcid}</span>
                      </div>
                    )}
                  </div>

                  <div
                    className="rounded-xl p-3 border space-y-1.5"
                    style={{ backgroundColor: palette.softBg, borderColor: palette.border }}
                  >
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
                      style={{ color: palette.primary }}
                    >
                      <Clock className="w-3 h-3" />
                      <span>Ofis Saatleri</span>
                    </div>
                    {profile.hours.length === 0 ? (
                      <p className="text-[11px] text-stone-500">Randevu ile görüşme</p>
                    ) : (
                      <div className="space-y-1">
                        {profile.hours.slice(0, 3).map((slot) => (
                          <div key={slot.id} className="flex items-center justify-between text-[11px] gap-2">
                            <span className="font-bold" style={{ color: palette.primary }}>
                              {slot.day}
                            </span>
                            <span className="font-bold text-stone-800 tabular-nums">
                              {slot.startTime} – {slot.endTime}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Export Buttons */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleDownloadPdf}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs sm:text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                <span>{exporting === 'pdf' ? 'Hazırlanıyor...' : 'A4 Kapı Afişi İndir (PDF)'}</span>
              </button>

              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleDownloadCard(false)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs sm:text-sm font-bold hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                <ImageDown className="w-4 h-4" />
                <span>{exporting === 'png' ? 'Hazırlanıyor...' : 'Kartvizit İndir (PNG)'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleDownloadCard(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Kartviziti Paylaş</span>
              </button>
              <button
                type="button"
                onClick={handleCopyContactSummary}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Metni Kopyala</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
