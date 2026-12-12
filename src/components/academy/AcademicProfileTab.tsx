import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
  Upload,
  User,
  X,
} from '../icons/AdaptiveIcon';
import {
  ACADEMIC_LINK_FIELDS,
  ACADEMIC_TITLES,
  AcademicCustomLink,
  AcademicProfile,
  StandardAcademicLinkKey,
  getAcademicProfile,
  getAllFilledAcademicLinks,
  hasAcademicProfileData,
  normalizeAcademicUrl,
  saveAcademicProfile,
} from '../../lib/academyStorage';
import { openExternalUrl } from '../../lib/openExternal';

interface AcademicProfileTabProps {
  onOpenOfficeCard?: () => void;
  onOpenCv?: () => void;
}

interface PendingCropState {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  zoom: number; // 1..2.5
  offsetX: number; // -50..50 (%)
  offsetY: number; // -50..50 (%)
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AK';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR');
}

function renderCroppedSquareDataUrl(crop: PendingCropState): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const OUTPUT_SIZE = 512;
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Görsel işlenemedi'));
        return;
      }

      const minSide = Math.min(img.naturalWidth, img.naturalHeight);
      const cropSide = minSide / Math.max(1, crop.zoom);
      const maxShiftX = Math.max(0, (img.naturalWidth - cropSide) / 2);
      const maxShiftY = Math.max(0, (img.naturalHeight - cropSide) / 2);

      const centerX = img.naturalWidth / 2 - (crop.offsetX / 50) * maxShiftX;
      const centerY = img.naturalHeight / 2 - (crop.offsetY / 50) * maxShiftY;

      const sx = Math.max(0, Math.min(img.naturalWidth - cropSide, centerX - cropSide / 2));
      const sy = Math.max(0, Math.min(img.naturalHeight - cropSide, centerY - cropSide / 2));

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => reject(new Error('Fotoğraf okunamadı'));
    img.src = crop.src;
  });
}

export default function AcademicProfileTab({
  onOpenOfficeCard,
  onOpenCv,
}: AcademicProfileTabProps) {
  const [profile, setProfile] = useState<AcademicProfile>(() => getAcademicProfile());
  const [customTitleMode, setCustomTitleMode] = useState<boolean>(
    () => !ACADEMIC_TITLES.includes(getAcademicProfile().title as any)
  );
  const [pendingCrop, setPendingCrop] = useState<PendingCropState | null>(null);
  const [showCustomLinkForm, setShowCustomLinkForm] = useState<boolean>(
    () => getAcademicProfile().links.customLinks.length > 0
  );
  const [newCustomLabel, setNewCustomLabel] = useState('');
  const [newCustomUrl, setNewCustomUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateProfile = (updater: (prev: AcademicProfile) => AcademicProfile) => {
    const next = updater(profile);
    setProfile(next);
    saveAcademicProfile(next);
  };

  const handleLinkChange = (key: StandardAcademicLinkKey, value: string) => {
    updateProfile((p) => ({
      ...p,
      links: {
        ...p.links,
        [key]: value,
      },
    }));
  };

  const handleAddCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newCustomLabel.trim();
    const url = newCustomUrl.trim();
    if (!label || !url) {
      toast.error('Platform adı ve bağlantı adresi girin.');
      return;
    }
    const item: AcademicCustomLink = {
      id: `link-${Date.now()}`,
      label,
      url,
    };
    updateProfile((p) => ({
      ...p,
      links: {
        ...p.links,
        customLinks: [...p.links.customLinks, item],
      },
    }));
    setNewCustomLabel('');
    setNewCustomUrl('');
    toast.success(`${label} bağlantısı eklendi.`);
  };

  const handleRemoveCustomLink = (id: string) => {
    updateProfile((p) => ({
      ...p,
      links: {
        ...p.links,
        customLinks: p.links.customLinks.filter((l) => l.id !== id),
      },
    }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Lütfen geçerli bir görsel dosyası seçin.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      toast.error('Görsel boyutu 12 MB altında olmalıdır.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) return;
      const img = new window.Image();
      img.onload = () => {
        setPendingCrop({
          src,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
        });
      };
      img.onerror = () => toast.error('Görsel açılamadı.');
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmCrop = async () => {
    if (!pendingCrop) return;
    try {
      const dataUrl = await renderCroppedSquareDataUrl(pendingCrop);
      updateProfile((p) => ({ ...p, photoDataUrl: dataUrl }));
      setPendingCrop(null);
      toast.success('1:1 profil fotoğrafı kaydedildi.');
    } catch (err: any) {
      toast.error(err?.message || 'Fotoğraf kırpılamadı.');
    }
  };

  const handleRemovePhoto = () => {
    updateProfile((p) => ({ ...p, photoDataUrl: '' }));
    toast.success('Profil fotoğrafı kaldırıldı.');
  };

  const filledLinks = getAllFilledAcademicLinks(profile);
  const profileReady = hasAcademicProfileData(profile);

  const handleCopyFullProfile = async () => {
    const lines = [
      `${profile.title} ${profile.fullName}`.trim(),
      [profile.faculty, profile.department].filter(Boolean).join(' · '),
      profile.adminRole ? `İdari Görev: ${profile.adminRole}` : '',
      [profile.building, profile.roomNo].filter(Boolean).join(' · '),
      profile.email ? `E-posta: ${profile.email}` : '',
      profile.secondaryEmail ? `İkincil E-posta: ${profile.secondaryEmail}` : '',
      profile.phone || profile.internalPhone
        ? `Telefon: ${[profile.phone, profile.internalPhone ? `Dahili ${profile.internalPhone}` : '']
            .filter(Boolean)
            .join(' · ')}`
        : '',
      filledLinks.length > 0
        ? `\nAkademik Bağlantılar:\n${filledLinks.map((l) => `• ${l.label}: ${l.url}`).join('\n')}`
        : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('Akademik profil bilgileri panoya kopyalandı.');
    } catch {
      toast.error('Panoya kopyalanamadı.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
          Akademik Profilim
        </h2>
        <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
          Kimlik, iletişim, idari görev, yayın bağlantıları ve 1:1 profil fotoğrafınızı bir kez tanımlayın; kapı afişi, dijital kartvizit ve dışa aktarımlar buradan otomatik beslensin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Photo + Identity + Contact + Academic Links */}
        <div className="lg:col-span-7 space-y-4">
          {/* 1:1 Square Photo Card */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                  Profil Fotoğrafı (1:1 Kare)
                </h3>
                <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
                  Yüklediğiniz fotoğraf 1:1 kare oranına kırpılır; dijital kartvizit, kapı afişi ve Akademi başlığında otomatik kullanılır.
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />

            {pendingCrop ? (
              <div className="rounded-xl bg-stone-50 dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4 items-center">
                  {/* Live 1:1 Square Crop Preview */}
                  <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl overflow-hidden border-2 border-[var(--brand-fg)] bg-stone-200 dark:bg-black/30 relative shrink-0 shadow-sm">
                    <img
                      src={pendingCrop.src}
                      alt="1:1 kırpma önizlemesi"
                      className="w-full h-full object-cover select-none pointer-events-none"
                      style={{
                        transform: `scale(${pendingCrop.zoom}) translate(${pendingCrop.offsetX * 0.4}%, ${pendingCrop.offsetY * 0.4}%)`,
                        transformOrigin: 'center center',
                      }}
                    />
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold">
                      1:1
                    </span>
                  </div>

                  {/* Sliders */}
                  <div className="flex-1 w-full space-y-3">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        <span>Yakınlaştırma</span>
                        <span className="tabular-nums">{pendingCrop.zoom.toFixed(1)}×</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={2.4}
                        step={0.05}
                        value={pendingCrop.zoom}
                        onChange={(e) =>
                          setPendingCrop((p) => (p ? { ...p, zoom: Number(e.target.value) } : null))
                        }
                        className="w-full accent-[var(--brand-active-bg)] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        <span>Yatay Konum</span>
                      </div>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={1}
                        value={pendingCrop.offsetX}
                        onChange={(e) =>
                          setPendingCrop((p) =>
                            p ? { ...p, offsetX: Number(e.target.value) } : null
                          )
                        }
                        className="w-full accent-[var(--brand-active-bg)] cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                        <span>Dikey Konum</span>
                      </div>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={1}
                        value={pendingCrop.offsetY}
                        onChange={(e) =>
                          setPendingCrop((p) =>
                            p ? { ...p, offsetY: Number(e.target.value) } : null
                          )
                        }
                        className="w-full accent-[var(--brand-active-bg)] cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleConfirmCrop}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>1:1 Olarak Kaydet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingCrop(null)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-white/70 hover:bg-stone-200/70 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>İptal</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4 flex-wrap">
                <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[#e6e2d6] dark:border-white/15 bg-stone-100 dark:bg-[#1d3540] flex items-center justify-center shrink-0">
                  {profile.photoDataUrl ? (
                    <img
                      src={profile.photoDataUrl}
                      alt={profile.fullName || 'Akademik profil fotoğrafı'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-7 h-7 text-stone-400 dark:text-white/40" />
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-xs hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{profile.photoDataUrl ? 'Fotoğrafı Değiştir' : '1:1 Fotoğraf Yükle'}</span>
                  </button>

                  {profile.photoDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Kaldır</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Core Identity & Unit */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>Kimlik, Birim ve İdari Görev</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Akademik Ünvan
                </label>
                {customTitleMode ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={profile.title}
                      onChange={(e) => updateProfile((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Ünvan yazın..."
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCustomTitleMode(false);
                        updateProfile((p) => ({ ...p, title: 'Dr. Öğr. Üyesi' }));
                      }}
                      className="px-2.5 rounded-xl border border-[#e6e2d6] dark:border-white/15 text-xs text-stone-500 dark:text-white/70 hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
                      title="Hazır listeye dön"
                    >
                      Liste
                    </button>
                  </div>
                ) : (
                  <select
                    value={ACADEMIC_TITLES.includes(profile.title as any) ? profile.title : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setCustomTitleMode(true);
                      } else {
                        updateProfile((p) => ({ ...p, title: e.target.value }));
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                  >
                    {ACADEMIC_TITLES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    <option value="__custom__">Diğer (Serbest Yazım)</option>
                  </select>
                )}
              </div>

              <div className="sm:col-span-7">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Ad Soyad
                </label>
                <input
                  type="text"
                  value={profile.fullName}
                  onChange={(e) => updateProfile((p) => ({ ...p, fullName: e.target.value }))}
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
                  value={profile.faculty}
                  onChange={(e) => updateProfile((p) => ({ ...p, faculty: e.target.value }))}
                  placeholder="Örn. Mühendislik-Mimarlık Fakültesi"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Bölüm / Anabilim Dalı
                </label>
                <input
                  type="text"
                  value={profile.department}
                  onChange={(e) => updateProfile((p) => ({ ...p, department: e.target.value }))}
                  placeholder="Örn. Bilgisayar Mühendisliği Bölümü"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  İdari Görev
                </label>
                <input
                  type="text"
                  value={profile.adminRole}
                  onChange={(e) => updateProfile((p) => ({ ...p, adminRole: e.target.value }))}
                  placeholder="Örn. Bölüm Başkan Yardımcısı, Koordinatör"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Çalışma / Uzmanlık Alanları
                </label>
                <input
                  type="text"
                  value={profile.researchAreas}
                  onChange={(e) => updateProfile((p) => ({ ...p, researchAreas: e.target.value }))}
                  placeholder="Örn. Veri Bilimi, Eğitim Teknolojileri"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
            </div>
          </div>

          {/* Contact & Office Info */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white flex items-center gap-2">
              <Phone className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>İletişim ve Ofis Konumu</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Kurumsal E-Posta
                </label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => updateProfile((p) => ({ ...p, email: e.target.value }))}
                  placeholder="adsoyad@kilis.edu.tr"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  İkincil E-Posta (İsteğe bağlı)
                </label>
                <input
                  type="email"
                  value={profile.secondaryEmail}
                  onChange={(e) => updateProfile((p) => ({ ...p, secondaryEmail: e.target.value }))}
                  placeholder="adsoyad@gmail.com"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-7">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Telefon / Santral
                </label>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => updateProfile((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Örn. 0348 814 26 66"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Dahili Telefon
                </label>
                <input
                  type="text"
                  value={profile.internalPhone}
                  onChange={(e) => updateProfile((p) => ({ ...p, internalPhone: e.target.value }))}
                  placeholder="Örn. 2400"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                  Yerleşke / Bina
                </label>
                <input
                  type="text"
                  value={profile.building}
                  onChange={(e) => updateProfile((p) => ({ ...p, building: e.target.value }))}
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
                  value={profile.roomNo}
                  onChange={(e) => updateProfile((p) => ({ ...p, roomNo: e.target.value }))}
                  placeholder="Örn. Kat 2 · Oda 214"
                  className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                />
              </div>
            </div>
          </div>

          {/* Popular Academic Profile Links */}
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[var(--brand-fg)]" />
                  <span>Akademik Profil Bağlantıları</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
                  En yaygın kullanılan akademik profil adreslerinizi ekleyin; özgeçmiş (CV) ve kartvizitte otomatik görünür.
                </p>
              </div>
              {!showCustomLinkForm && (
                <button
                  type="button"
                  onClick={() => setShowCustomLinkForm(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white/85 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
                  <span>Özel Bağlantı</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACADEMIC_LINK_FIELDS.map((field) => {
                const value = profile.links[field.key] || '';
                const hasVal = Boolean(value.trim());
                return (
                  <div key={field.key}>
                    <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                      {field.label}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => handleLinkChange(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                      {hasVal && (
                        <button
                          type="button"
                          onClick={(ev) => openExternalUrl(normalizeAcademicUrl(field.key, value), ev)}
                          className="p-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/80 hover:bg-stone-200 dark:hover:bg-white/15 cursor-pointer shrink-0"
                          title={`${field.label} bağlantısını aç`}
                          aria-label={`${field.label} bağlantısını aç`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optional Custom Academic Platform Links */}
            {(showCustomLinkForm || profile.links.customLinks.length > 0) && (
              <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-stone-700 dark:text-white/85">
                    Özel Bağlantılar (İsteğe Bağlı)
                  </p>
                  {profile.links.customLinks.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCustomLinkForm(false)}
                      className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-white/80 cursor-pointer"
                    >
                      Gizle
                    </button>
                  )}
                </div>

                {profile.links.customLinks.length > 0 && (
                  <div className="space-y-1.5">
                    {profile.links.customLinks.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/10 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-stone-900 dark:text-white">{item.label}</span>
                          <span className="text-stone-400 dark:text-white/50 ml-2 truncate block sm:inline">
                            {item.url}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(ev) => openExternalUrl(normalizeAcademicUrl('custom', item.url), ev)}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:text-white/70 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Bağlantıyı aç"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomLink(item.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
                            aria-label="Bağlantıyı sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddCustomLink} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newCustomLabel}
                    onChange={(e) => setNewCustomLabel(e.target.value)}
                    placeholder="Platform adı (örn. Web Sitem)"
                    className="sm:col-span-4 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs text-stone-900 dark:text-white outline-none"
                  />
                  <input
                    type="text"
                    value={newCustomUrl}
                    onChange={(e) => setNewCustomUrl(e.target.value)}
                    placeholder="https://..."
                    className="sm:col-span-6 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs text-stone-900 dark:text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ekle</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Profile Summary Card & Auto-Sync Status */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 overflow-hidden shadow-sm">
            {/* Top Identity Header */}
            <div className="p-5 bg-gradient-to-br from-[#1d3540] to-[#264653] text-white flex items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                {profile.photoDataUrl ? (
                  <img
                    src={profile.photoDataUrl}
                    alt={profile.fullName || 'Akademisyen fotoğrafı'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display font-extrabold text-xl text-white">
                    {getInitials(profile.fullName)}
                  </span>
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-amber-200/90">
                  {profile.title || 'Öğretim Elemanı'}
                </p>
                <h3 className="font-display font-extrabold text-lg sm:text-xl leading-tight truncate">
                  {profile.fullName.trim() || 'Adınız Soyadınız'}
                </h3>
                {profile.adminRole.trim() && (
                  <p className="text-xs text-white/85 font-medium truncate">
                    {profile.adminRole.trim()}
                  </p>
                )}
              </div>
            </div>

            {/* Body Summary */}
            <div className="p-5 space-y-4">
              <div className="space-y-2 text-xs text-stone-700 dark:text-white/85">
                {(profile.faculty || profile.department) && (
                  <div className="flex items-start gap-2.5">
                    <Building2 className="w-4 h-4 text-[var(--brand-fg)] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      {profile.faculty && <p className="font-bold">{profile.faculty}</p>}
                      {profile.department && (
                        <p className="text-stone-500 dark:text-white/65">{profile.department}</p>
                      )}
                    </div>
                  </div>
                )}

                {(profile.building || profile.roomNo) && (
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-[var(--brand-fg)] shrink-0" />
                    <span className="font-medium">
                      {[profile.building, profile.roomNo].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                )}

                {profile.email && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-[var(--brand-fg)] shrink-0" />
                    <span className="font-medium truncate">{profile.email}</span>
                  </div>
                )}

                {(profile.phone || profile.internalPhone) && (
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-[var(--brand-fg)] shrink-0" />
                    <span className="font-medium">
                      {[
                        profile.phone.trim(),
                        profile.internalPhone.trim()
                          ? `Dahili: ${profile.internalPhone.trim()}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                )}

                {!profileReady && (
                  <p className="text-xs text-stone-400 dark:text-white/50">
                    Bilgilerinizi sol taraftaki alanlara girdikçe özet kartınız ve diğer Akademi araçları anında güncellenir.
                  </p>
                )}
              </div>

              {profile.researchAreas.trim() && (
                <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10">
                  <p className="text-[11px] font-bold text-stone-400 dark:text-white/50 uppercase tracking-wider mb-1">
                    Çalışma Alanları
                  </p>
                  <p className="text-xs text-stone-700 dark:text-white/80 leading-relaxed">
                    {profile.researchAreas}
                  </p>
                </div>
              )}

              {/* Clickable Academic Publication Links */}
              {filledLinks.length > 0 && (
                <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10 space-y-2">
                  <p className="text-[11px] font-bold text-stone-400 dark:text-white/50 uppercase tracking-wider">
                    Akademik Profiller ({filledLinks.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {filledLinks.map((link) => (
                      <button
                        key={link.id}
                        type="button"
                        onClick={(ev) => openExternalUrl(link.url, ev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-[#1d3540] hover:bg-stone-200 dark:hover:bg-white/10 border border-[#e6e2d6] dark:border-white/10 text-xs font-semibold text-stone-800 dark:text-white cursor-pointer transition-colors"
                      >
                        <span>{link.label}</span>
                        <ExternalLink className="w-3 h-3 text-[var(--brand-fg)]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Actions */}
              <div className="pt-3 border-t border-[#e6e2d6] dark:border-white/10 space-y-2">
                {onOpenCv && (
                  <button
                    type="button"
                    onClick={onOpenCv}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold shadow-xs hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>Akademik Özgeçmiş (CV) Oluştur</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                {onOpenOfficeCard && (
                  <button
                    type="button"
                    onClick={onOpenOfficeCard}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:brightness-95 dark:hover:brightness-110 transition-all cursor-pointer"
                  >
                    <span>Ofis Afişi ve Kartvizitte Kullan</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyFullProfile}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Profil Metnini Kopyala</span>
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] p-4 text-xs text-stone-700 dark:text-white/85 leading-relaxed">
            <p className="font-bold text-[var(--brand-fg)] mb-1">Otomatik Veri Kullanımı</p>
            <p>
              Burada kaydettiğiniz ad-soyad, ünvan, bölüm, idari görev, iletişim bilgileri, popüler akademik bağlantılar ve 1:1 profil fotoğrafı; <strong>Akademik Özgeçmiş (CV)</strong>, <strong>Ofis Afişi ve Kartvizit</strong> ve PDF çıktılarında otomatik olarak kullanılır.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
