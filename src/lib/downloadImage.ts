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

/**
 * Resolves a writable Android Gallery album identifier ("K7AÜ") via @capacitor-community/media.
 * With `androidGalleryMode: true` in capacitor.config.ts, calling getAlbums/createAlbum/savePhoto
 * natively triggers Android 13+ READ_MEDIA_IMAGES and Android <=12 storage permission prompts.
 */
async function resolveWritableMediaAlbum(): Promise<string | undefined> {
  let basePath: string | undefined;

  try {
    const pathRes = await Media.getAlbumsPath();
    if (pathRes?.path) {
      basePath = pathRes.path;
    }
  } catch {
    // Optional on non-Android platforms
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

  // 1. Prefer an existing K7AÜ album (especially under the app/media albums path)
  const existingK7Album = albums.find((a) => {
    const lower = (a.name || '').toLowerCase();
    const isK7Name = lower === 'k7aü' || lower === 'k7au' || lower.includes('k7a') || lower.includes('kilis');
    if (!isK7Name) return false;
    return basePath ? a.identifier.startsWith(basePath) : true;
  });
  if (existingK7Album?.identifier) {
    return existingK7Album.identifier;
  }

  // 2. Try creating a dedicated K7AÜ album
  try {
    await Media.createAlbum({ name: 'K7AÜ' });
    const refreshed = await Media.getAlbums();
    const created = refreshed?.albums?.find(
      (a) =>
        (a.name || '').toLowerCase() === 'k7aü' &&
        (!basePath || a.identifier.startsWith(basePath))
    );
    if (created?.identifier) {
      return created.identifier;
    }
    if (basePath) {
      return `${basePath}/K7AÜ`;
    }
  } catch {
    // Album may already exist or creation may be restricted on some OEM ROMs
  }

  // 3. Fallback to any album under the writable basePath, or basePath itself
  if (basePath) {
    const underBase = albums.find((a) => a.identifier.startsWith(basePath!));
    return underBase?.identifier || basePath;
  }

  // 4. Last resort: Pictures / Download album if available
  const preferredPublic = albums.find((a) =>
    /pictures|dcim|download|camera/i.test(a.name || '')
  );
  return preferredPublic?.identifier || albums[0]?.identifier;
}

/**
 * Triggers native Share sheet via Capacitor Filesystem (Cache) + Share plugin.
 * Cache directory requires zero storage permissions and lets users save or share anywhere.
 */
async function shareBlobViaCapacitor(
  dataUrl: string,
  filename: string,
  title?: string,
  text?: string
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
    title: title || 'Kilis 7 Aralık Üniversitesi Görseli',
    text: text || title || 'Kilis 7 Aralık Üniversitesi',
    files: [uriRes.uri],
    dialogTitle: 'Görseli Galeriye Kaydet veya Paylaş'
  });

  return {
    success: true,
    method: 'share',
    message: 'Görsel hazırlandı. Açılan menüden galerinize kaydedebilir veya paylaşabilirsiniz.'
  };
}

/**
 * Universal Image Blob Saver & Sharer.
 * Used across announcements, course schedule PNG exports, and academic calendar PNG exports.
 *
 * 1. Android APK (Capacitor Native):
 *    - `preferShare: false`: Requests Android storage/media permissions, saves directly to the device Gallery
 *      ("K7AÜ" album) via `@capacitor-community/media`, and falls back to native Share Sheet if permission is denied.
 *    - `preferShare: true`: Writes to Cache and opens the Android native Share Sheet directly.
 * 2. Android Custom JS Bridge (Non-Capacitor wrappers):
 *    - Invokes `window.Android.saveImageToGallery` / `saveImage`.
 * 3. Mobile / Desktop Browsers & PWA:
 *    - Uses Web Share API Level 2 (when `preferShare` or mobile Web Share is preferred),
 *      falling back to programmatic `<a download>` Blob download.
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
  const { filename, title, text, preferShare = false, useWebShareOnMobile = false } = options;
  const fileNameWithoutExt = filename.replace(/\.[^.]+$/, '');
  const dataUrl = await blobToDataUrl(blob);
  const isNative = Capacitor.isNativePlatform();

  // -------------------------------------------------------------
  // PATH 1: Android APK / Native Capacitor Platform
  // -------------------------------------------------------------
  if (isNative) {
    // 1.A: Explicit Share requested -> open native Android Share Sheet directly
    if (preferShare && Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
      try {
        return await shareBlobViaCapacitor(dataUrl, filename, title, text);
      } catch (shareErr: any) {
        if (isAbortOrCancelError(shareErr)) {
          return { success: true, method: 'cancelled' };
        }
        console.warn('[ImageSave] Native share failed, falling back to gallery save:', shareErr);
      }
    }

    // 1.B: Direct Gallery / MediaStore Save with explicit Android permission request
    if (Capacitor.isPluginAvailable('Media')) {
      try {
        // Request legacy public storage permission (Android <= 10) before media write
        await ensureAndroidStoragePermission();

        // Resolve writable album (triggers Android 13+ READ_MEDIA_IMAGES / legacy storage prompt via Media plugin)
        const albumId = await resolveWritableMediaAlbum();

        const saveOptions: { path: string; fileName: string; albumIdentifier?: string } = {
          path: dataUrl,
          fileName: fileNameWithoutExt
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
      } catch (mediaErr: any) {
        console.warn(
          '[ImageSave] Direct Gallery save failed or permission denied, falling back to Share sheet:',
          mediaErr?.message || mediaErr
        );
      }
    }

    // 1.C: Zero-permission Fallback -> Cache + Android Native Share Sheet
    if (Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
      try {
        return await shareBlobViaCapacitor(dataUrl, filename, title, text);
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
  // PATH 3: Web Share API Level 2 with Files
  // -------------------------------------------------------------
  if (
    (preferShare || useWebShareOnMobile) &&
    typeof navigator !== 'undefined' &&
    typeof (navigator as any).share === 'function'
  ) {
    try {
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      const canShareFiles =
        typeof (navigator as any).canShare === 'function'
          ? (navigator as any).canShare({ files: [file] })
          : true;

      if (canShareFiles) {
        await (navigator as any).share({
          files: [file],
          title: title || 'Kilis 7 Aralık Üniversitesi Görseli',
          text: text || title || 'Kilis 7 Aralık Üniversitesi'
        });
        return {
          success: true,
          method: 'share',
          message: 'Görsel hazırlandı. Açılan menüden galerinize kaydedebilir veya paylaşabilirsiniz.'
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
  // PATH 4: Standard Web Browser Download (<a download>)
  // -------------------------------------------------------------
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = blobUrl;
  link.download = filename;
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
    message: 'Görsel başarıyla cihazınıza indirildi.'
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
      useWebShareOnMobile: true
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
