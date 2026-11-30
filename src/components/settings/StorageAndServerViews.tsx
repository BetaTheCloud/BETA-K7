/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from '../icons/AdaptiveIcon';
import {
  StorageQuotaInfo,
  forceSyncAllToIndexedDb,
} from '../../lib/indexedDbStorage';
import {
  ParseBackupResult,
  exportLocalBackupFile,
  formatBackupDateTR,
  getLastBackupTimestamp,
  parseAndValidateBackupFile,
  restoreLocalBackup,
} from '../../lib/localBackupService';
import {
  DEFAULT_REMOTE_API_BASE,
  getEffectiveApiBase,
  isMobileAppEnvironment,
  setCustomApiBase,
} from '../../config';
import { SettingsRow, SettingsSection } from './SettingsPrimitives';
import { cn } from '../../lib/utils';

const VALID_PASSWORDS = ['Lynkas.339', 'lynkas.339'];

interface StorageViewProps {
  quotaInfo: StorageQuotaInfo | null;
  onRefreshQuota: () => Promise<void>;
  onDataRestored?: () => void;
}

export function StorageView({
  quotaInfo,
  onRefreshQuota,
  onDataRestored,
}: StorageViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);

  // Local Backup & Restore state
  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    getLastBackupTimestamp()
  );
  const [lastSavedLocation, setLastSavedLocation] = useState<string | null>(null);
  const [parsedBackup, setParsedBackup] = useState<
    Extract<ParseBackupResult, { valid: true }> | null
  >(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [restoreAcademic, setRestoreAcademic] = useState(true);
  const [restoreSettings, setRestoreSettings] = useState(true);

  const isNative = Capacitor.isNativePlatform();

  const handleExportBackup = async (shareOnNative = false) => {
    setIsExporting(true);
    try {
      const res = await exportLocalBackupFile({ shareOnNative });
      setLastBackupAt(res.payload.createdAt);
      setLastSavedLocation(res.locationLabel);
      toast.success(
        isNative
          ? `Yedek kaydedildi: ${res.filename}`
          : `Yedek indirildi: ${res.filename}`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Yedek dosyası oluşturulamadı.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so the user can re-pick the same file if needed
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    const result = await parseAndValidateBackupFile(file);
    if (!result.valid) {
      setParsedBackup(null);
      setImportError(result.error);
      toast.error(result.error);
      return;
    }

    setParsedBackup(result);
    setRestoreAcademic(result.hasAcademicData);
    setRestoreSettings(result.hasSettingsData);
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup) return;
    if (!restoreAcademic && !restoreSettings) {
      toast.error('Lütfen geri yüklenecek en az bir kategori seçin.');
      return;
    }

    setIsRestoring(true);
    try {
      const res = await restoreLocalBackup(parsedBackup.payload, {
        restoreAcademic,
        restoreSettings,
      });
      await onRefreshQuota();
      onDataRestored?.();
      setParsedBackup(null);
      setImportError(null);
      toast.success(
        `Yedek geri yüklendi (${res.summary.courses} ders, ${res.summary.notes} not, ${res.summary.settingsCount} ayar).`
      );
    } catch {
      toast.error('Yedek geri yüklenirken bir hata oluştu.');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await forceSyncAllToIndexedDb();
      await onRefreshQuota();
      toast.success(
        `Veriler eşitlendi (${res.courses} ders, ${res.exams} sınav, ${res.notes} not).`
      );
    } catch {
      toast.error('Veri eşitleme sırasında bir hata oluştu.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearRemoteCache = () => {
    setIsClearingCache(true);
    try {
      let removed = 0;
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('k7_cached_')) {
          keysToDelete.push(key);
        }
      }
      keysToDelete.forEach((k) => {
        localStorage.removeItem(k);
        removed += 1;
      });
      toast.success(
        removed > 0
          ? `${removed} önbellek kaydı temizlendi. Sayfalar güncel veriyi çekecek.`
          : 'Temizlenecek geçici önbellek bulunmuyor.'
      );
    } catch {
      toast.error('Önbellek temizlenemedi.');
    } finally {
      setIsClearingCache(false);
    }
  };

  const stats = [
    { label: 'Ders', value: quotaInfo?.courseCount ?? 0 },
    { label: 'Sınav', value: quotaInfo?.examCount ?? 0 },
    { label: 'Not', value: quotaInfo?.noteCount ?? 0 },
    { label: 'Devamsızlık', value: quotaInfo?.attendanceCount ?? 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Local Data Summary */}
      <SettingsSection
        title="Cihazınızdaki Kayıtlar"
        footer="Ders programınız, notlarınız ve devamsızlık kayıtlarınız yalnızca cihazınızda saklanır."
      >
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            {stats.map((item) => (
              <div key={item.label} className="py-1.5">
                <div className="text-lg font-bold text-stone-900 dark:text-white tabular-nums">
                  {item.value}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-3 border-t border-stone-100 dark:border-white/[0.06]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" />
                Kullanılan alan
              </span>
              <span className="font-semibold text-stone-800 dark:text-stone-200 tabular-nums">
                {quotaInfo
                  ? `${quotaInfo.usageFormatted} / ${quotaInfo.quotaFormatted}`
                  : 'Hesaplanıyor...'}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[var(--brand-active-bg)] rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(2, quotaInfo?.usagePercentage || 2))}%`,
                }}
              />
            </div>
          </div>
        </div>
      </SettingsSection>

      {/* Offline Local Backup & Restore */}
      <SettingsSection
        title="Yerel Yedekleme ve Geri Yükleme"
        footer={
          isNative
            ? 'Bulut kullanılmaz. Yedekler telefonunuzdaki Belgeler/K7AU-Yedekler klasörüne kaydedilir; uygulamayı silseniz de dosyanızdan tüm verilerinizi ve ayarlarınızı geri yükleyebilirsiniz.'
            : 'Tamamen cihazınızda çalışır, bulut sistemi kullanılmaz. İndirdiğiniz .json yedek dosyasını saklayarak uygulamayı silip tekrar kurduğunuzda tüm verilerinizi ve ayarlarınızı geri getirebilirsiniz.'
        }
      >
        <div className="p-4 space-y-3.5">
          {/* Hidden File Picker for JSON Backup Import */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Quiet Last Backup Timestamp */}
          <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span className="inline-flex items-center gap-1.5 shrink-0">
              <Clock className="w-3.5 h-3.5" />
              <span>Son yedek</span>
            </span>
            <span className="font-medium text-stone-800 dark:text-stone-200 truncate tabular-nums">
              {formatBackupDateTR(lastBackupAt)}
            </span>
          </div>

          {lastSavedLocation && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50/90 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="break-all leading-snug">{lastSavedLocation}</span>
            </div>
          )}

          {/* Export / Import Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleExportBackup(false)}
              disabled={isExporting || isRestoring}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] font-semibold text-xs flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{isExporting ? 'Yedekleniyor...' : 'Yedek Dosyası Oluştur'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isExporting || isRestoring}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200/90 dark:hover:bg-white/15 text-stone-900 dark:text-white border border-stone-200/80 dark:border-white/10 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Yedekten Geri Yükle</span>
            </button>
          </div>

          {/* Native Android Share / Save Copy Shortcut */}
          {isNative && (
            <button
              type="button"
              onClick={() => handleExportBackup(true)}
              disabled={isExporting || isRestoring}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-transparent hover:bg-stone-100 dark:hover:bg-white/[0.06] text-stone-700 dark:text-stone-300 border border-dashed border-stone-300 dark:border-white/15 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>Yedeği Başka Klasöre / Uygulamaya Paylaş</span>
            </button>
          )}

          {/* Validation Error Banner */}
          {importError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{importError}</span>
            </div>
          )}

          {/* Parsed Backup File Preview & Selective Restore Confirmation */}
          {parsedBackup && (
            <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/[0.04] border border-stone-200/90 dark:border-white/15 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[var(--brand-fg)] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                      {parsedBackup.filename}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                      {formatBackupDateTR(parsedBackup.payload.createdAt)}
                      {parsedBackup.checksumVerified ? ' · Doğrulandı' : ''}
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean Unboxed Record Breakdown */}
              <div className="grid grid-cols-4 gap-1.5 py-2 px-2 rounded-xl bg-white dark:bg-black/25 border border-stone-200/70 dark:border-white/[0.06] text-center">
                <div>
                  <div className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                    {parsedBackup.summary.courses}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">Ders</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                    {parsedBackup.summary.exams}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">Sınav</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                    {parsedBackup.summary.notes}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">Not</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                    {parsedBackup.summary.settingsCount}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">Ayar</div>
                </div>
              </div>

              {(parsedBackup.summary.assignments > 0 ||
                parsedBackup.summary.attendance > 0 ||
                parsedBackup.summary.gpaCourses > 0) && (
                <div className="text-[11px] text-stone-600 dark:text-stone-300 text-center tabular-nums">
                  {[
                    parsedBackup.summary.assignments > 0
                      ? `${parsedBackup.summary.assignments} ödev`
                      : null,
                    parsedBackup.summary.attendance > 0
                      ? `${parsedBackup.summary.attendance} devamsızlık`
                      : null,
                    parsedBackup.summary.gpaCourses > 0
                      ? `${parsedBackup.summary.gpaCourses} AGNO dersi`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}

              {/* Selective Category Toggles */}
              <div className="space-y-2 pt-1">
                <label className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-stone-100/80 dark:hover:bg-white/[0.04] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restoreAcademic}
                    disabled={!parsedBackup.hasAcademicData}
                    onChange={(e) => setRestoreAcademic(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[var(--brand-active-bg)] rounded cursor-pointer"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-900 dark:text-white">
                      Ders Programı, Sınavlar ve Notlar
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      Dersler, sınavlar, notlar, ödevler, devamsızlık ve AGNO kayıtları
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-stone-100/80 dark:hover:bg-white/[0.04] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restoreSettings}
                    disabled={!parsedBackup.hasSettingsData}
                    onChange={(e) => setRestoreSettings(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[var(--brand-active-bg)] rounded cursor-pointer"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-900 dark:text-white">
                      Uygulama Ayarları ve Görünüm
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      Tema, renk paleti, yazı tipi, ikon paketi, ana sayfa düzeni ve bildirimler
                    </div>
                  </div>
                </label>
              </div>

              <p className="text-[11px] text-amber-700 dark:text-amber-300/90 leading-snug">
                Seçili kategorilerdeki mevcut kayıtlar bu yedekteki verilerle değiştirilecektir.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setParsedBackup(null);
                    setImportError(null);
                  }}
                  disabled={isRestoring}
                  className="min-h-[42px] rounded-xl bg-stone-200/80 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-stone-200 font-semibold text-xs transition-colors cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  disabled={isRestoring || (!restoreAcademic && !restoreSettings)}
                  className="min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>{isRestoring ? 'Yükleniyor...' : 'Geri Yükle'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </SettingsSection>

      {/* Maintenance Actions */}
      <SettingsSection title="Bakım İşlemleri">
        <SettingsRow
          icon={<RefreshCw className={cn('w-4 h-4', isSyncing && 'animate-spin')} />}
          title={isSyncing ? 'Veriler Eşitleniyor...' : 'Yerel Verileri Eşitle'}
          subtitle="Ders, sınav ve not kayıtlarını çevrimdışı depolamayla doğrula"
          onClick={isSyncing ? undefined : handleSync}
        />
        <SettingsRow
          icon={<Trash2 className="w-4 h-4" />}
          title={isClearingCache ? 'Temizleniyor...' : 'Geçici Önbelleği Temizle'}
          subtitle="Yalnızca duyuru, haber ve menü önbelleğini sıfırlar; kayıtlarınız silinmez"
          onClick={isClearingCache ? undefined : handleClearRemoteCache}
        />
      </SettingsSection>
    </div>
  );
}

interface ServerViewProps {
  isUnlocked: boolean;
  setIsUnlocked: (unlocked: boolean) => void;
}

export function ServerView({ isUnlocked, setIsUnlocked }: ServerViewProps) {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordText, setShowPasswordText] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const [urlInput, setUrlInput] = useState(
    () => getEffectiveApiBase() || DEFAULT_REMOTE_API_BASE
  );
  const [testing, setTesting] = useState(false);
  const [testSeconds, setTestSeconds] = useState(0);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const isAndroid = isMobileAppEnvironment();

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (VALID_PASSWORDS.includes(passwordInput.trim())) {
      setIsUnlocked(true);
      setPasswordError('');
      toast.success('Gelişmiş ayarların kilidi açıldı');
    } else {
      setPasswordError('Hatalı parola. Lütfen tekrar deneyin.');
      toast.error('Hatalı parola');
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setPasswordInput('');
    setPasswordError('');
    toast('Gelişmiş ayarlar kilitlendi');
  };

  const handleSave = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setCustomApiBase('');
      toast.success('Varsayılan yerel sunucuya dönüldü');
      return;
    }
    try {
      new URL(trimmed);
      setCustomApiBase(trimmed);
      toast.success('Sunucu adresi kaydedildi');
    } catch {
      toast.error('Geçerli bir adres girin (örn. https://beta-k7.onrender.com)');
    }
  };

  const handleReset = () => {
    setUrlInput('');
    setCustomApiBase('');
    toast.success('Sunucu adresi varsayılana sıfırlandı');
  };

  const handleTest = async () => {
    setTesting(true);
    setTestSeconds(0);
    setTestResult(null);

    const cleanUrl = urlInput.trim().replace(/\/+$/, '');
    const pingUrl = cleanUrl ? `${cleanUrl}/api/health` : '/api/health';

    const timer = setInterval(() => {
      setTestSeconds((s) => s + 1);
    }, 1000);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 65000);
      const res = await fetch(pingUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        setTestResult({
          success: true,
          message: 'Sunucuya başarıyla bağlanıldı.',
        });
        toast.success('Sunucu yanıt verdi');
      } else {
        setTestResult({
          success: false,
          message: `Sunucu HTTP ${res.status} yanıtı döndürdü.`,
        });
        toast.error(`Sunucu hatası: HTTP ${res.status}`);
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message:
          err?.name === 'AbortError'
            ? 'Bağlantı zaman aşımına uğradı (65 sn).'
            : `Bağlantı başarısız: ${err?.message || 'Ağ hatası'}`,
      });
      toast.error('Sunucuya ulaşılamadı');
    } finally {
      clearInterval(timer);
      setTesting(false);
    }
  };

  if (!isUnlocked) {
    return (
      <div className="py-6 flex flex-col items-center text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-xs">
          <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
            Yönetici Erişimi
          </h4>
          <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            Sunucu adresini değiştirmek için yönetici parolasını girin.
          </p>
        </div>

        <form onSubmit={handleUnlock} className="w-full max-w-xs space-y-3 pt-1">
          <div className="relative">
            <input
              type={showPasswordText ? 'text' : 'password'}
              value={passwordInput}
              onChange={(e) => {
                setPasswordInput(e.target.value);
                setPasswordError('');
              }}
              placeholder="Yönetici parolası"
              className="w-full min-h-[44px] px-3.5 py-2.5 pr-10 rounded-xl bg-white dark:bg-[#161f33] border border-stone-200 dark:border-white/15 focus:outline-none focus:ring-2 focus:ring-[var(--brand-fg)] text-sm text-stone-900 dark:text-white placeholder:text-stone-400"
            />
            <button
              type="button"
              onClick={() => setShowPasswordText(!showPasswordText)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-white cursor-pointer"
              tabIndex={-1}
              aria-label={showPasswordText ? 'Parolayı gizle' : 'Parolayı göster'}
            >
              {showPasswordText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {passwordError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center justify-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              {passwordError}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>Kilidi Aç</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-xs">
        <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Erişim Açık{isAndroid ? ' · Android APK' : ''}</span>
        </span>
        <button
          type="button"
          onClick={handleLock}
          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-900 dark:text-emerald-200 font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Kilitle</span>
        </button>
      </div>

      <SettingsSection
        title="API Sunucu Adresi"
        action={
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-[var(--brand-fg)] flex items-center gap-1 cursor-pointer py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Varsayılana Dön</span>
          </button>
        }
      >
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-mono">
              {getEffectiveApiBase() || DEFAULT_REMOTE_API_BASE}
            </span>
          </div>

          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://beta-k7.onrender.com"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-black/25 border border-stone-200 dark:border-white/15 focus:outline-none focus:ring-2 focus:ring-[var(--brand-fg)] text-sm font-mono text-stone-900 dark:text-white"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setUrlInput(DEFAULT_REMOTE_API_BASE)}
              className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/[0.07] hover:bg-stone-200 dark:hover:bg-white/15 text-xs font-medium text-stone-700 dark:text-stone-200 cursor-pointer"
            >
              beta-k7.onrender.com
            </button>
            <button
              type="button"
              onClick={() => setUrlInput('')}
              className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/[0.07] hover:bg-stone-200 dark:hover:bg-white/15 text-xs font-medium text-stone-700 dark:text-stone-200 cursor-pointer"
            >
              Yerel Proxy
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="min-h-[44px] rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', testing && 'animate-spin')} />
              <span className="tabular-nums">
                {testing ? `Test (${testSeconds}s)` : 'Test Et'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="min-h-[44px] rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] font-semibold text-xs flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Kaydet</span>
            </button>
          </div>

          {testResult && !testing && (
            <div
              className={cn(
                'p-3 rounded-xl text-xs flex items-center gap-2 border',
                testResult.success
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300'
              )}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <span className="font-medium">{testResult.message}</span>
            </div>
          )}
        </div>
      </SettingsSection>
    </div>
  );
}
