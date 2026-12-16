import { Capacitor } from '@capacitor/core';
import { Media } from '@capacitor-community/media';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { getApiUrl } from '../config';

export interface ImageSaveResult {
  success: boolean;
  method?: 'gallery' | 'share' | 'download' | 'cancelled';
  message?: string;
  error?: string;
}

/**
 * Checks and requests Android public storage permissions via Capacitor Filesystem plugin.
 * On Android 10 and below, this triggers the system READ/WRITE_EXTERNAL_STORAGE prompt.
 * On Android 11+, publicStorage is automatically granted for app-created media/documents.
 */
export async function ensureAndroidStoragePermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Filesystem')) {
    return true;
  }

  try {
    const status = await Filesystem.checkPermissions();
    if (status?.publicStorage === 'granted') {
      return true;
    }

    const requested = await Filesystem.requestPermissions();
    return requested?.publicStorage === 'granted';
  } catch (err) {
    console.warn('[Permissions] Filesystem permission check skipped:', err);
    return false;
  }
}

/**
 * Converts a Blob to a base64 Data URL (data:image/...;base64,...)
 */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Görsel verisi base64 formatına dönüştürülemedi'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Dosya okunamadı'));
    reader.readAsDataURL(blob);
  });
}

function isAbortOrCancelError(err: any): boolean {
  const name = String(err?.name || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return name === 'aborterror' || msg.includes('cancel') || msg.includes('abort');
}

function inferImageMimeType(blob: Blob, filename: string): string {
  const existing = (blob.type || '').trim().toLowerCase();
  if (existing.startsWith('image/') && existing !== 'image/*') {
    return existing;
  }
  const lower = filename.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/png';
}

function ensureTypedImageBlob(blob: Blob, filename: string): { blob: Blob; mimeType: string } {
  const mimeType = inferImageMimeType(blob, filename);
  if (blob.type === mimeType) {
    return { blob, mimeType };
  }
  return { blob: new Blob([blob], { type: mimeType }), mimeType };
}

/**
 * Resolves ordered writable Gallery album identifiers ("K7AÜ") via @capacitor-community/media.
 * On Android 11+ Scoped Storage, MediaPlugin writes via FileOutputStream, so paths MUST stay
 * inside Media.getAlbumsPath() (app external media dir, automatically indexed by Android Gallery).
 */
async function resolveWritableMediaAlbumCandidates(): Promise<Array<string | undefined>> {
  const platform = Capacitor.getPlatform();
  let basePath: string | undefined;

  if (platform === 'android') {
    try {
      const pathRes = await Media.getAlbumsPath();
      if (pathRes?.path) {
        basePath = pathRes.path.replace(/\/+$/, '');
      }
    } catch {
      // Optional on non-Android platforms
    }
  }

  // Trigger Media runtime permission check & list existing albums
  let albums: Array<{ identifier: string; name: string }> = [];
  try {
    const albumsRes = await Media.getAlbums();
    if (Array.isArray(albumsRes?.albums)) {
      albums = albumsRes.albums;
    }
  } catch (err: any) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('denied') || msg.includes('permission')) {
      throw err;
    }
  }

  const candidates: Array<string | undefined> = [];
  const pushUnique = (id: string | undefined) => {
    if (id === undefined) {
      if (!candidates.includes(undefined)) candidates.push(undefined);
      return;
    }
    const clean = id.replace(/\/+$/, '');
    if (clean && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };

  if (platform === 'android') {
    // 1. Existing K7AÜ album strictly inside writable basePath
    const existingK7UnderBase = albums.find((a) => {
      const lower = (a.name || '').toLowerCase();
      const isK7Name = lower === 'k7aü' || lower === 'k7au' || lower.includes('k7a') || lower.includes('kilis');
      if (!isK7Name) return false;
      return basePath ? a.identifier.startsWith(basePath) : true;
    });
    if (existingK7UnderBase?.identifier) {
      pushUnique(existingK7UnderBase.identifier);
    }

    // 2. Ensure dedicated K7AÜ album exists under basePath (handles "already exists" cleanly)
    if (basePath) {
      const targetK7Path = `${basePath}/K7AÜ`;
      if (!candidates.includes(targetK7Path)) {
        try {
          await Media.createAlbum({ name: 'K7AÜ' });
          pushUnique(targetK7Path);
        } catch (createErr: any) {
          const createMsg = String(createErr?.message || '').toLowerCase();
          if (createMsg.includes('already exists')) {
            pushUnique(targetK7Path);
          }
        }
      }

      // 3. Guaranteed writable fallback: any subdirectory under basePath, then basePath itself
      const underBase = albums.find((a) => a.identifier.startsWith(basePath!));
      if (underBase?.identifier) {
        pushUnique(underBase.identifier);
      }
      pushUnique(basePath);
    } else {
      const preferredPublic = albums.find((a) =>
        /pictures|dcim|download|camera/i.test(a.name || '')
      );
      if (preferredPublic?.identifier) pushUnique(preferredPublic.identifier);
      if (albums[0]?.identifier) pushUnique(albums[0].identifier);
    }

    return candidates;
  }

  // iOS: prefer K7AÜ album if available, always fall back to undefined (Camera Roll / Photos Library)
  const existingIosAlbum = albums.find((a) => {
    const lower = (a.name || '').toLowerCase();
    return lower === 'k7aü' || lower === 'k7au' || lower.includes('k7a');
  });
  if (existingIosAlbum?.identifier) {
    pushUnique(existingIosAlbum.identifier);
  } else {
    try {
      await Media.createAlbum({ name: 'K7AÜ' });
      const refreshed = await Media.getAlbums();
      const created = refreshed?.albums?.find((a) => (a.name || '').toLowerCase() === 'k7aü');
      if (created?.identifier) pushUnique(created.identifier);
    } catch {
      // Fall back to default Photos Library
    }
  }
  pushUnique(undefined);
  return candidates;
}

/**
 * Triggers native Share sheet via Capacitor Filesystem (Cache) + Share plugin.
 * Omits `text` when sharing image files so Android & iOS treat the payload as a pure image
 * (keeping Gallery / Save Image options visible in the system share sheet).
 */
async function shareBlobViaCapacitor(
  dataUrl: string,
  filename: string
): Promise<ImageSaveResult> {
  const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  await Filesystem.writeFile({
    path: filename,
    data: rawBase64,
    directory: Directory.Cache
  });

  const uriRes = await Filesystem.getUri({
    path: filename,
    directory: Directory.Cache
  });

  await Share.share({
    files: [uriRes.uri],
    dialogTitle: 'Görseli Kaydet veya Paylaş'
  });

  return {
    success: true,
    method: 'share',
    message: 'Paylaşım menüsü açıldı.'
  };
}

/**
 * Universal Image Blob Saver & Sharer.
 * Used across announcements, infographics, course schedules, academic calendar, and Academy PNG exports.
 *
 * 1. Native Capacitor App (Android / iOS):
 *    - `preferShare: false`: Saves directly to the device Gallery ("K7AÜ" album) via `@capacitor-community/media`.
 *    - `preferShare: true`: Writes to Cache and opens the native Share Sheet with pure image files.
 * 2. Android Custom JS Bridge (Non-Capacitor wrappers):
 *    - Invokes `window.Android.saveImageToGallery` / `saveImage`.
 * 3. Mobile / Desktop Browsers & PWA:
 *    - `preferShare: true` (or explicit `useWebShareOnMobile: true`): Uses Web Share API Level 2 with pure `{ files: [file] }`
 *      so iOS & Android show "Save Image / Fotoğraflara Kaydet" inside the sheet.
 *    - `preferShare: false`: Triggers direct `<a download>` file download (saves directly to device Downloads/Gallery without hijacking into Share Sheet).
 */
export async function saveImageBlobToDevice(
  blob: Blob,
  options: {
    filename: string;
    title?: string;
    text?: string;
    preferShare?: boolean;
    useWebShareOnMobile?: boolean;
  }
): Promise<ImageSaveResult> {
  const { filename, title, preferShare = false, useWebShareOnMobile = false } = options;
  const { blob: typedBlob, mimeType } = ensureTypedImageBlob(blob, filename);
  const baseFileName = filename.replace(/\.[^.]+$/, '');
  const uniqueSuffix = /\d{5,}$/.test(baseFileName) ? '' : `-${Date.now().toString().slice(-5)}`;
  const galleryFileName = `${baseFileName}${uniqueSuffix}`;
  const dataUrl = await blobToDataUrl(typedBlob);
  const isNative = Capacitor.isNativePlatform();

  // -------------------------------------------------------------
  // PATH 1: Native Capacitor Platform (Android APK / iOS App)
  // -------------------------------------------------------------
  if (isNative) {
    // 1.A: Explicit Share requested -> open native Share Sheet directly with pure image file
    if (preferShare && Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
      try {
        return await shareBlobViaCapacitor(dataUrl, filename);
      } catch (shareErr: any) {
        if (isAbortOrCancelError(shareErr)) {
          return { success: true, method: 'cancelled' };
        }
        console.warn('[ImageSave] Native share failed, falling back to gallery save:', shareErr);
      }
    }

    // 1.B: Direct Gallery / MediaStore Save with resilient album fallback
    if (Capacitor.isPluginAvailable('Media')) {
      try {
        await ensureAndroidStoragePermission();
        const albumCandidates = await resolveWritableMediaAlbumCandidates();
        let lastMediaErr: any = null;

        for (const albumId of albumCandidates) {
          try {
            const saveOptions: { path: string; fileName: string; albumIdentifier?: string } = {
              path: dataUrl,
              fileName: galleryFileName
            };
            if (albumId) {
              saveOptions.albumIdentifier = albumId;
            }
            await Media.savePhoto(saveOptions);
            return {
              success: true,
              method: 'gallery',
              message: 'Görsel cihazınızın galerisine (K7AÜ albümü) kaydedildi.'
            };
          } catch (attemptErr: any) {
            lastMediaErr = attemptErr;
          }
        }

        if (lastMediaErr) {
          throw lastMediaErr;
        }
      } catch (mediaErr: any) {
        console.warn(
          '[ImageSave] Direct Gallery save failed or permission denied, trying fallback:',
          mediaErr?.message || mediaErr
        );
      }
    }

    // 1.C: Native Fallback -> Cache + Pure-Image Native Share Sheet
    if (Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
      try {
        return await shareBlobViaCapacitor(dataUrl, filename);
      } catch (shareErr: any) {
        if (isAbortOrCancelError(shareErr)) {
          return { success: true, method: 'cancelled' };
        }
        console.warn('[ImageSave] Filesystem + Share fallback notice:', shareErr?.message || shareErr);
      }
    }
  }

  // -------------------------------------------------------------
  // PATH 2: Android Custom JS Bridge (for non-Capacitor APK wrappers)
  // -------------------------------------------------------------
  const androidBridge =
    (window as any).Android || (window as any).AndroidBridge || (window as any).JSBridge;
  if (androidBridge && !preferShare) {
    try {
      if (typeof androidBridge.saveImageToGallery === 'function') {
        androidBridge.saveImageToGallery(dataUrl, filename);
        return { success: true, method: 'gallery', message: 'Görsel galerinize kaydedildi.' };
      }
      if (typeof androidBridge.saveImage === 'function') {
        androidBridge.saveImage(dataUrl, filename);
        return { success: true, method: 'gallery', message: 'Görsel galerinize kaydedildi.' };
      }
    } catch (bridgeErr) {
      console.warn('[ImageSave] Android Bridge call error:', bridgeErr);
    }
  }

  // -------------------------------------------------------------
  // PATH 3: Web Share API Level 2 (ONLY when share is explicitly requested)
  // -------------------------------------------------------------
  if (
    (preferShare || useWebShareOnMobile) &&
    typeof navigator !== 'undefined' &&
    typeof (navigator as any).share === 'function'
  ) {
    try {
      const file = new File([typedBlob], filename, { type: mimeType });
      const canShareFiles =
        typeof (navigator as any).canShare === 'function'
          ? (navigator as any).canShare({ files: [file] })
          : true;

      if (canShareFiles) {
        // Share ONLY `{ files: [file] }` (without `text`) so iOS Safari and Android
        // treat the payload as a pure image and display "Save Image / Galeriye Kaydet".
        try {
          await (navigator as any).share({ files: [file] });
        } catch (pureShareErr: any) {
          if (isAbortOrCancelError(pureShareErr)) {
            return { success: true, method: 'cancelled' };
          }
          await (navigator as any).share({
            files: [file],
            title: title || 'Kilis 7 Aralık Üniversitesi Görseli'
          });
        }
        return {
          success: true,
          method: 'share',
          message: 'Paylaşım menüsü açıldı.'
        };
      }
    } catch (shareErr: any) {
      if (isAbortOrCancelError(shareErr)) {
        return { success: true, method: 'cancelled' };
      }
      console.warn('[ImageSave] Web Share API error:', shareErr);
    }
  }

  // -------------------------------------------------------------
  // PATH 4: Direct Browser / PWA Download (<a download>)
  // Directly saves the image to device Downloads / Gallery without Share Sheet hijacking.
  // -------------------------------------------------------------
  const blobUrl = window.URL.createObjectURL(typedBlob);
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    try {
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch {}
  }, 20000);

  return {
    success: true,
    method: 'download',
    message: 'Görsel cihazınıza indirildi.'
  };
}

/**
 * Universal Image Downloader & Gallery Saver for URLs and Data URLs.
 */
export async function downloadImageToDevice(
  imageUrl: string,
  title?: string
): Promise<ImageSaveResult> {
  if (!imageUrl || (!imageUrl.startsWith('http') && !imageUrl.startsWith('data:'))) {
    return { success: false, error: 'Geçersiz görsel adresi' };
  }

  const safeTitle = (title || 'k7au-duyuru-gorsel')
    .toLowerCase()
    .replace(/[^a-z0-9çğıöşü]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  let ext = 'jpg';
  const extMatch = imageUrl.match(/\.(jpg|jpeg|png|webp|gif|avif)/i);
  if (extMatch && extMatch[1]) {
    ext = extMatch[1].toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
  }

  const timestamp = Date.now().toString().slice(-6);
  const filename = `${safeTitle || 'k7au-gorsel'}-${timestamp}.${ext}`;
  const proxyUrl = getApiUrl(
    `/api/download-image?url=${encodeURIComponent(imageUrl)}&filename=${encodeURIComponent(filename)}`
  );

  try {
    let blob: Blob;
    if (imageUrl.startsWith('data:')) {
      const parts = imageUrl.split(',');
      const mime = parts[0].match(/:(.*?);/)?.[1] || `image/${ext}`;
      const byteCharacters = atob(parts[1]);
      const byteArrays = new Uint8Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteArrays[i] = byteCharacters.charCodeAt(i);
      }
      blob = new Blob([byteArrays], { type: mime });
    } else {
      try {
        const response = await fetch(proxyUrl, {
          headers: { Accept: 'image/*' }
        });
        if (response.ok) {
          blob = await response.blob();
        } else {
          throw new Error(`Proxy error ${response.status}`);
        }
      } catch (proxyErr) {
        console.warn('Proxy fetch failed, attempting direct fetch:', proxyErr);
        const directRes = await fetch(imageUrl);
        if (!directRes.ok) throw new Error('Görsel indirilemedi');
        blob = await directRes.blob();
      }
    }

    return await saveImageBlobToDevice(blob, {
      filename,
      title: title || 'Kilis 7 Aralık Üniversitesi Görseli',
      preferShare: false,
      useWebShareOnMobile: false
    });
  } catch (err: any) {
    console.error('Download image error:', err);

    // Final fallback: trigger browser download via proxy attachment URL
    try {
      const a = document.createElement('a');
      a.href = proxyUrl;
      a.target = '_blank';
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try {
          document.body.removeChild(a);
        } catch {}
      }, 5000);
      return {
        success: true,
        method: 'download',
        message: 'Görsel indirme işlemi başlatıldı.'
      };
    } catch {
      return {
        success: false,
        error: err?.message || 'Görsel kaydedilirken bir sorun oluştu'
      };
    }
  }
}
