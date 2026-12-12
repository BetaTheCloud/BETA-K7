/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Akademi Dışa Aktarım (A4 PDF Kapı Afişi, PNG Dijital Kartvizit, Grup/Sunum PNG)
 * Tüm Türkçe karakterler (ğ, ş, ı, İ, ö, ü, ç) yüksek çözünürlüklü HTML5 Canvas üzerinden
 * tam doğrulukla çizilerek PNG veya A4 PDF formatına dönüştürülür.
 */

import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveImageBlobToDevice } from './downloadImage';
import {
  AcademyGroupState,
  OFFICE_THEME_PALETTES,
  OfficeCardProfile,
  getAcademicProfile,
} from './academyStorage';

function slugifyFileName(text: string, fallback: string): string {
  const cleaned = text
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = text.trim();
  if (!clean || maxWidth <= 0) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  const ellipsis = '…';
  if (ctx.measureText(ellipsis).width > maxWidth) return '';
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(clean.slice(0, mid) + ellipsis).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return clean.slice(0, lo).trimEnd() + ellipsis;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || maxLines <= 0) return [];
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      lines.push(truncateToWidth(ctx, word, maxWidth));
      if (lines.length >= maxLines) return lines;
    } else {
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i)].join(' ');
        lines.push(truncateToWidth(ctx, remaining, maxWidth));
        return lines;
      }
      lines.push(current);
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(truncateToWidth(ctx, current, maxWidth));
  }
  return lines;
}

async function waitForFonts(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading timeout
    }
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedSquareImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  radius: number,
  borderColor: string,
  borderWidth = 3
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.clip();

  const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = x + (size - dw) / 2;
  const dy = y + (size - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.stroke();
  ctx.restore();
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Görsel oluşturulamadı'));
    }, 'image/png');
  });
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
  if (ext) return `Dahili ${ext}`;
  return '';
}

/* ============================================================================
 * 1. A4 OFİS SAATLERİ KAPI AFİŞİ (1240 x 1754 px -> 210 x 297 mm PDF)
 * ========================================================================== */

export async function renderOfficePosterCanvas(profile: OfficeCardProfile): Promise<HTMLCanvasElement> {
  await waitForFonts();
  const avatarImg =
    profile.showPhotoOnPoster && profile.photoDataUrl
      ? await loadImage(profile.photoDataUrl)
      : null;

  const W = 1240;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas başlatılamadı');

  const palette = OFFICE_THEME_PALETTES[profile.theme] || OFFICE_THEME_PALETTES.burgundy;
  const fontDisplay = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const fontBody = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

  // Paper background
  ctx.fillStyle = '#fcfbf9';
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural outer border
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 46, 46, W - 92, H - 92, 28);
  ctx.stroke();

  // Header band
  const headerH = 436;
  const grad = ctx.createLinearGradient(46, 46, W - 46, 46 + headerH);
  grad.addColorStop(0, palette.primaryDark);
  grad.addColorStop(1, palette.primary);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, 46, 46, W - 92, headerH, 28);
  ctx.fill();

  // Subtle geometric accent lines on header right
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(W - 140, 140, 90 + i * 54, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Top label inside header (pixel-bounded against semester label)
  ctx.fillStyle = palette.accent;
  ctx.fillRect(108, 108, 56, 6);

  let semW = 0;
  if (profile.semesterLabel.trim()) {
    ctx.font = `600 20px ${fontBody}`;
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    const semText = truncateToWidth(ctx, profile.semesterLabel.trim(), 360);
    semW = ctx.measureText(semText).width;
    ctx.fillText(semText, W - 108 - semW, 118);
  }

  ctx.font = `700 22px ${fontBody}`;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const topLabelMaxW = W - 108 - 180 - (semW > 0 ? semW + 28 : 0);
  ctx.fillText(
    truncateToWidth(ctx, 'OFİS SAATLERİ VE İLETİŞİM BİLGİLERİ', topLabelMaxW),
    180,
    118
  );

  // Optional 1:1 Profile Photo inside header (right side)
  const photoSize = 200;
  const photoX = W - 108 - photoSize;
  const photoY = 176;
  const textMaxW = avatarImg ? W - 216 - photoSize - 36 : W - 216;

  if (avatarImg) {
    drawRoundedSquareImage(
      ctx,
      avatarImg,
      photoX,
      photoY,
      photoSize,
      32,
      'rgba(255,255,255,0.45)',
      4
    );
  }

  // Academic Title
  ctx.font = `600 30px ${fontBody}`;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(truncateToWidth(ctx, profile.title.trim() || 'Öğretim Elemanı', textMaxW), 108, 204);

  // Full Name (auto-fit & pixel-bounded)
  const displayName = profile.fullName.trim() || 'Adınız Soyadınız';
  let nameFontSize = 62;
  ctx.font = `800 ${nameFontSize}px ${fontDisplay}`;
  while (ctx.measureText(displayName).width > textMaxW && nameFontSize > 36) {
    nameFontSize -= 2;
    ctx.font = `800 ${nameFontSize}px ${fontDisplay}`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(truncateToWidth(ctx, displayName, textMaxW), 108, 274);

  // Administrative role (if set)
  let nextInfoY = 324;
  if (profile.adminRole.trim()) {
    ctx.font = `700 24px ${fontBody}`;
    ctx.fillStyle = '#f8e1a9';
    ctx.fillText(truncateToWidth(ctx, profile.adminRole.trim(), textMaxW), 108, nextInfoY);
    nextInfoY += 36;
  }

  // Faculty & Department
  const unitLine = [profile.faculty.trim(), profile.department.trim()].filter(Boolean).join('  ·  ');
  ctx.font = `500 24px ${fontBody}`;
  ctx.fillStyle = 'rgba(255,255,255,0.84)';
  const unitLines = wrapTextLines(ctx, unitLine || 'Akademik Birim', textMaxW, 2);
  unitLines.forEach((line, idx) => {
    const lineY = nextInfoY + idx * 32;
    if (lineY <= 46 + headerH - 22) {
      ctx.fillText(line, 108, lineY);
    }
  });

  // Room & Location Banner Strip
  const locY = 520;
  ctx.fillStyle = palette.softBg;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 104, locY, W - 208, 120, 22);
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 18px ${fontBody}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText('OFİS KONUMU', 142, locY + 44);

  ctx.font = `800 32px ${fontDisplay}`;
  ctx.fillStyle = '#1c1917';
  const locationText =
    [profile.building.trim(), profile.roomNo.trim()].filter(Boolean).join(' · ') ||
    'Oda bilgisi belirtilmedi';
  ctx.fillText(truncateToWidth(ctx, locationText, W - 284), 142, locY + 90);

  // Section Heading: Haftalık Ofis Saatleri
  const scheduleTitleY = 710;
  ctx.fillStyle = palette.primary;
  ctx.fillRect(104, scheduleTitleY - 26, 8, 34);
  ctx.font = `800 34px ${fontDisplay}`;
  ctx.fillStyle = '#1c1917';
  ctx.fillText('Haftalık Öğrenci Görüşme Saatleri', 130, scheduleTitleY);

  // Office hours table rows (supports up to 6 slots safely above note box)
  const tableStartY = 752;
  const slots = profile.hours.length > 0 ? profile.hours.slice(0, 6) : [];
  const compactRows = slots.length > 5;
  const rowH = compactRows ? 86 : 100;
  const rowGap = compactRows ? 14 : 18;

  if (slots.length === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 104, tableStartY, W - 208, 128, 20);
    ctx.fill();
    ctx.stroke();
    ctx.font = `500 26px ${fontBody}`;
    ctx.fillStyle = '#57534e';
    ctx.fillText('Randevu ile görüşme yapılmaktadır.', 144, tableStartY + 72);
  } else {
    slots.forEach((slot, idx) => {
      const y = tableStartY + idx * (rowH + rowGap);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 104, y, W - 208, rowH, 20);
      ctx.fill();
      ctx.stroke();

      // Left day pill block
      const pillPadY = compactRows ? 13 : 16;
      ctx.fillStyle = palette.primary;
      drawRoundedRect(ctx, 122, y + pillPadY, 224, rowH - pillPadY * 2, 14);
      ctx.fill();

      ctx.font = `700 ${compactRows ? 26 : 28}px ${fontDisplay}`;
      ctx.fillStyle = '#ffffff';
      const dayText = truncateToWidth(ctx, slot.day, 204);
      const dayW = ctx.measureText(dayText).width;
      ctx.fillText(dayText, 122 + (224 - dayW) / 2, y + rowH / 2 + 10);

      // Time range
      ctx.font = `800 ${compactRows ? 30 : 34}px ${fontDisplay}`;
      ctx.fillStyle = '#1c1917';
      const timeRange = `${slot.startTime || '09:00'} – ${slot.endTime || '11:00'}`;
      const timeW = ctx.measureText(timeRange).width;
      ctx.fillText(timeRange, 384, y + rowH / 2 + 11);

      // Optional note (strictly pixel-bounded against timeRange)
      if (slot.note.trim()) {
        const availableNoteW = W - 134 - (384 + timeW + 28);
        if (availableNoteW >= 90) {
          ctx.font = `500 ${compactRows ? 21 : 23}px ${fontBody}`;
          ctx.fillStyle = '#57534e';
          const truncated = truncateToWidth(ctx, slot.note.trim(), availableNoteW);
          const noteW = ctx.measureText(truncated).width;
          ctx.fillText(truncated, W - 134 - noteW, y + rowH / 2 + 8);
        }
      }
    });
  }

  // Note Box
  const noteBoxY = 1380;
  if (profile.officeNote.trim()) {
    ctx.fillStyle = palette.softBg;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 104, noteBoxY, W - 208, 122, 20);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 18px ${fontBody}`;
    ctx.fillStyle = palette.primary;
    ctx.fillText('BİLGİLENDİRME NOTU', 140, noteBoxY + 40);

    ctx.font = `500 23px ${fontBody}`;
    ctx.fillStyle = '#292524';
    const noteLines = wrapTextLines(ctx, profile.officeNote.trim(), W - 280, 2);
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, 140, noteBoxY + 76 + idx * 30);
    });
  }

  // Contact Footer Bar (pixel-bounded columns)
  const footerY = 1536;
  ctx.strokeStyle = '#e6e2d6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(104, footerY);
  ctx.lineTo(W - 104, footerY);
  ctx.stroke();

  const contactItems: Array<{ label: string; value: string }> = [];
  if (profile.email.trim()) contactItems.push({ label: 'E-POSTA', value: profile.email.trim() });
  const phoneDisplay = formatPhoneCombo(profile.phone, profile.internalPhone);
  if (phoneDisplay) contactItems.push({ label: 'TELEFON / DAHİLİ', value: phoneDisplay });
  if (profile.websiteOrOrcid.trim()) {
    contactItems.push({ label: 'AKADEMİK PROFİL', value: profile.websiteOrOrcid.trim() });
  }

  const colCount = Math.max(1, contactItems.length);
  const colW = (W - 208) / colCount;
  const colMaxW = colW - 24;
  contactItems.forEach((item, idx) => {
    const x = 104 + idx * colW;
    ctx.font = `700 17px ${fontBody}`;
    ctx.fillStyle = palette.primary;
    ctx.fillText(truncateToWidth(ctx, item.label, colMaxW), x, footerY + 46);

    ctx.font = `700 22px ${fontBody}`;
    ctx.fillStyle = '#1c1917';
    ctx.fillText(truncateToWidth(ctx, item.value, colMaxW), x, footerY + 84);
  });

  // Quiet bottom signature
  ctx.font = `600 17px ${fontBody}`;
  ctx.fillStyle = '#a8a29e';
  const footerBrand = 'K7AÜ Kampüs · Akademi';
  const brandW = ctx.measureText(footerBrand).width;
  ctx.fillText(footerBrand, W - 104 - brandW, H - 72);

  return canvas;
}

export async function downloadOfficePosterPdf(profile: OfficeCardProfile): Promise<{ success: boolean; message: string }> {
  const canvas = await renderOfficePosterCanvas(profile);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  pdf.addImage(imgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');

  const safeName = slugifyFileName(profile.fullName || 'ofis-saatleri', 'ofis-saatleri');
  const filename = `kapi-afisi-${safeName}.pdf`;

  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
    const dataUri = pdf.output('datauristring');
    const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    const uriRes = await Filesystem.getUri({
      path: filename,
      directory: Directory.Cache,
    });
    await Share.share({
      title: 'Ofis Saatleri Kapı Afişi (A4 PDF)',
      text: `${profile.title} ${profile.fullName} - Ofis Saatleri`,
      files: [uriRes.uri],
      dialogTitle: 'A4 PDF Afişi Kaydet veya Yazdır',
    });
    return {
      success: true,
      message: 'A4 kapı afişi hazırlandı. Paylaşım menüsünden kaydedebilir veya yazdırabilirsiniz.',
    };
  }

  pdf.save(filename);
  return {
    success: true,
    message: 'A4 kapı afişi PDF olarak indirildi.',
  };
}

/* ============================================================================
 * 2. DİJİTAL KARTVİZİT PNG (1200 x 680 px)
 * ========================================================================== */

export async function renderBusinessCardCanvas(profile: OfficeCardProfile): Promise<HTMLCanvasElement> {
  await waitForFonts();
  const avatarImg =
    profile.showPhotoOnCard && profile.photoDataUrl
      ? await loadImage(profile.photoDataUrl)
      : null;

  const W = 1200;
  const H = 680;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas başlatılamadı');

  const palette = OFFICE_THEME_PALETTES[profile.theme] || OFFICE_THEME_PALETTES.burgundy;
  const fontDisplay = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const fontBody = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

  // Background card
  ctx.fillStyle = '#fcfbf9';
  ctx.fillRect(0, 0, W, H);

  // Left vertical panel
  const leftW = 418;
  const grad = ctx.createLinearGradient(0, 0, leftW, H);
  grad.addColorStop(0, palette.primaryDark);
  grad.addColorStop(1, palette.primary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, leftW, H);

  // Accent vertical divider
  ctx.fillStyle = palette.accent;
  ctx.fillRect(leftW, 0, 8, H);

  // 1:1 Photo or Monogram emblem inside left panel
  if (avatarImg) {
    drawRoundedSquareImage(
      ctx,
      avatarImg,
      54,
      54,
      128,
      28,
      'rgba(255,255,255,0.45)',
      3
    );
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    drawRoundedRect(ctx, 54, 54, 114, 114, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const initials = getInitials(profile.fullName);
    ctx.font = `800 44px ${fontDisplay}`;
    ctx.fillStyle = '#ffffff';
    const initW = ctx.measureText(initials).width;
    ctx.fillText(initials, 54 + (114 - initW) / 2, 126);
  }

  // Title & Name on left panel (strictly bounded above bottom tag)
  const leftTextMaxW = leftW - 104;
  const leftSafeBottom = H - 74;

  ctx.font = `600 22px ${fontBody}`;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillText(truncateToWidth(ctx, profile.title.trim() || 'Öğretim Elemanı', leftTextMaxW), 54, 234);

  ctx.font = `800 36px ${fontDisplay}`;
  ctx.fillStyle = '#ffffff';
  const nameLines = wrapTextLines(ctx, profile.fullName.trim() || 'Adınız Soyadınız', leftTextMaxW, 3);
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, 54, 282 + idx * 42);
  });

  let leftCursorY = 282 + nameLines.length * 42 + 12;

  // Admin role badge line
  if (profile.adminRole.trim() && leftCursorY <= leftSafeBottom) {
    ctx.font = `700 19px ${fontBody}`;
    ctx.fillStyle = '#f8e1a9';
    const roleLines = wrapTextLines(ctx, profile.adminRole.trim(), leftTextMaxW, 2);
    roleLines.forEach((line) => {
      if (leftCursorY <= leftSafeBottom) {
        ctx.fillText(line, 54, leftCursorY);
        leftCursorY += 24;
      }
    });
    leftCursorY += 10;
  }

  // Faculty & Dept
  if (profile.faculty.trim() && leftCursorY <= leftSafeBottom) {
    ctx.font = `600 18px ${fontBody}`;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    const facLines = wrapTextLines(ctx, profile.faculty.trim(), leftTextMaxW, 2);
    facLines.forEach((line) => {
      if (leftCursorY <= leftSafeBottom) {
        ctx.fillText(line, 54, leftCursorY);
        leftCursorY += 24;
      }
    });
    leftCursorY += 6;
  }

  if (profile.department.trim() && leftCursorY <= leftSafeBottom) {
    ctx.font = `500 17px ${fontBody}`;
    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    const depLines = wrapTextLines(ctx, profile.department.trim(), leftTextMaxW, 2);
    depLines.forEach((line) => {
      if (leftCursorY <= leftSafeBottom) {
        ctx.fillText(line, 54, leftCursorY);
        leftCursorY += 22;
      }
    });
  }

  // Bottom tag on left
  ctx.font = `700 15px ${fontBody}`;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('K7AÜ AKADEMİ · DİJİTAL KARTVİZİT', 54, H - 40);

  // Right panel: Contact details + Office Hours
  const rx = leftW + 56;
  const rw = W - rx - 54;

  ctx.font = `700 16px ${fontBody}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText('İLETİŞİM VE OFİS BİLGİLERİ', rx, 74);

  const infoRows: Array<{ label: string; value: string }> = [
    {
      label: 'Ofis Konumu',
      value: [profile.building.trim(), profile.roomNo.trim()].filter(Boolean).join(' · ') || '—',
    },
    {
      label: 'Telefon / Dahili',
      value: formatPhoneCombo(profile.phone, profile.internalPhone) || '—',
    },
    { label: 'E-Posta', value: profile.email.trim() || '—' },
  ];
  if (profile.websiteOrOrcid.trim()) {
    infoRows.push({ label: 'Akademik Profil', value: profile.websiteOrOrcid.trim() });
  }

  let curY = 98;
  const rowHeight = infoRows.length >= 4 ? 62 : 66;
  const rowStep = infoRows.length >= 4 ? 72 : 78;

  infoRows.forEach((row) => {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, rx, curY, rw, rowHeight, 14);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 13px ${fontBody}`;
    ctx.fillStyle = '#78716c';
    ctx.fillText(row.label.toLocaleUpperCase('tr-TR'), rx + 20, curY + 23);

    ctx.font = `700 20px ${fontBody}`;
    ctx.fillStyle = '#1c1917';
    ctx.fillText(truncateToWidth(ctx, row.value, rw - 40), rx + 20, curY + 48);

    curY += rowStep;
  });

  // Office Hours Strip on right bottom
  const hoursY = Math.max(curY + 10, 404);
  const hoursH = H - hoursY - 40;
  ctx.fillStyle = palette.softBg;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, rx, hoursY, rw, hoursH, 18);
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 15px ${fontBody}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText('OFİS SAATLERİ', rx + 22, hoursY + 34);

  if (profile.semesterLabel.trim()) {
    ctx.font = `600 14px ${fontBody}`;
    ctx.fillStyle = '#78716c';
    const semText = truncateToWidth(ctx, profile.semesterLabel.trim(), rw - 190);
    const semW = ctx.measureText(semText).width;
    ctx.fillText(semText, rx + rw - 22 - semW, hoursY + 34);
  }

  const visibleSlots = profile.hours.slice(0, 3);
  if (visibleSlots.length === 0) {
    ctx.font = `500 20px ${fontBody}`;
    ctx.fillStyle = '#57534e';
    ctx.fillText('Randevu ile görüşme yapılmaktadır.', rx + 22, hoursY + 76);
  } else {
    const usableH = Math.max(110, hoursH - 64);
    const slotStep = Math.min(42, Math.floor(usableH / visibleSlots.length));
    visibleSlots.forEach((slot, idx) => {
      const sy = hoursY + 72 + idx * slotStep;
      ctx.font = `700 19px ${fontDisplay}`;
      ctx.fillStyle = palette.primary;
      ctx.fillText(truncateToWidth(ctx, slot.day, 136), rx + 22, sy);

      ctx.font = `700 20px ${fontBody}`;
      ctx.fillStyle = '#1c1917';
      const timeStr = `${slot.startTime} – ${slot.endTime}`;
      const timeW = ctx.measureText(timeStr).width;
      ctx.fillText(timeStr, rx + 168, sy);

      if (slot.note.trim()) {
        const noteX = Math.max(rx + 348, rx + 168 + timeW + 18);
        const noteMaxW = rx + rw - 22 - noteX;
        if (noteMaxW >= 60) {
          ctx.font = `500 16px ${fontBody}`;
          ctx.fillStyle = '#57534e';
          ctx.fillText(truncateToWidth(ctx, slot.note.trim(), noteMaxW), noteX, sy);
        }
      }
    });
  }

  return canvas;
}

export async function downloadBusinessCardPng(
  profile: OfficeCardProfile,
  preferShare = false
) {
  const canvas = await renderBusinessCardCanvas(profile);
  const blob = await canvasToBlob(canvas);
  const safeName = slugifyFileName(profile.fullName || 'kartvizit', 'kartvizit');
  return saveImageBlobToDevice(blob, {
    filename: `dijital-kartvizit-${safeName}.png`,
    title: `${profile.title} ${profile.fullName}`,
    text: `${profile.title} ${profile.fullName} - Dijital Kartvizit ve Ofis Saatleri`,
    preferShare,
    useWebShareOnMobile: preferShare,
  });
}

/* ============================================================================
 * 3. PROJE GRUPLARI / SUNUM SIRASI PNG PAYLAŞIM GÖRSELİ
 * ========================================================================== */

export async function downloadGroupResultPng(
  state: AcademyGroupState,
  preferShare = false
) {
  await waitForFonts();
  const academic = getAcademicProfile();
  const instructorLine = academic.fullName.trim()
    ? `${academic.title.trim()} ${academic.fullName.trim()}`.trim()
    : '';

  const fontDisplay = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const fontBody = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

  const W = 1200;
  const padding = 56;
  const headerH = 152;
  const footerH = 54;

  const isGroups = state.mode === 'groups';
  const groupCols = 2;
  const groupGap = 22;
  const groupMaxMembers = isGroups
    ? Math.max(3, ...state.groups.map((g) => g.members.length))
    : 3;
  const groupCardH = 84 + groupMaxMembers * 34 + 24;

  let contentH = 300;
  if (isGroups) {
    const rows = Math.ceil(Math.max(1, state.groups.length) / groupCols);
    contentH = rows * groupCardH + Math.max(0, rows - 1) * groupGap + 24;
  } else {
    const rows = Math.max(1, state.orderList.length);
    contentH = rows * 58 + 24;
  }

  const startY = headerH + 38;
  const H = Math.min(4800, Math.max(620, startY + contentH + footerH + 24));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas başlatılamadı');

  // Background
  ctx.fillStyle = '#f8f6f1';
  ctx.fillRect(0, 0, W, H);

  // Header
  const grad = ctx.createLinearGradient(0, 0, W, headerH);
  grad.addColorStop(0, '#1d3540');
  grad.addColorStop(1, '#264653');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, headerH);

  ctx.fillStyle = '#e9c46a';
  ctx.fillRect(padding, 40, 48, 5);
  ctx.font = `700 17px ${fontBody}`;
  ctx.fillStyle = '#f4d58d';
  ctx.fillText(isGroups ? 'RASTGELE PROJE GRUPLARI' : 'SUNUM SIRALAMASI', padding + 62, 48);

  const countLabel = isGroups
    ? `${state.groups.length} Grup · ${state.groups.reduce((acc, g) => acc + g.members.length, 0)} Öğrenci`
    : `${state.orderList.length} Öğrenci`;
  ctx.font = `600 19px ${fontBody}`;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  const countW = ctx.measureText(countLabel).width;
  ctx.fillText(countLabel, W - padding - countW, 100);

  ctx.font = `800 36px ${fontDisplay}`;
  ctx.fillStyle = '#ffffff';
  const titleText = state.title.trim() || (isGroups ? 'Proje Grupları' : 'Sunum Sırası');
  const titleMaxW = W - padding * 2 - countW - 28;
  ctx.fillText(truncateToWidth(ctx, titleText, titleMaxW), padding, 102);

  if (isGroups) {
    const cardW = (W - padding * 2 - groupGap) / groupCols;

    state.groups.forEach((group, idx) => {
      const col = idx % groupCols;
      const row = Math.floor(idx / groupCols);
      const x = padding + col * (cardW + groupGap);
      const y = startY + row * (groupCardH + groupGap);
      if (y + groupCardH > H - footerH) return;

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#e6e2d6';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, x, y, cardW, groupCardH, 18);
      ctx.fill();
      ctx.stroke();

      // Group header strip
      ctx.fillStyle = '#fdf8ef';
      drawRoundedRect(ctx, x + 2, y + 2, cardW - 4, 58, 16);
      ctx.fill();

      const badgeText = `${group.members.length} kişi`;
      ctx.font = `700 15px ${fontBody}`;
      ctx.fillStyle = '#8a2a43';
      const bw = ctx.measureText(badgeText).width;
      ctx.fillText(badgeText, x + cardW - 22 - bw, y + 37);

      ctx.font = `800 22px ${fontDisplay}`;
      ctx.fillStyle = '#1d3540';
      ctx.fillText(truncateToWidth(ctx, group.name, cardW - 44 - bw - 16), x + 22, y + 38);

      group.members.forEach((member, mIdx) => {
        const my = y + 92 + mIdx * 34;
        ctx.font = `700 15px ${fontBody}`;
        ctx.fillStyle = '#a8a29e';
        ctx.fillText(`${mIdx + 1}.`, x + 24, my);

        ctx.font = `600 19px ${fontBody}`;
        ctx.fillStyle = '#1c1917';
        ctx.fillText(truncateToWidth(ctx, member, cardW - 78), x + 56, my);
      });
    });
  } else {
    state.orderList.forEach((slot, idx) => {
      const y = startY + idx * 58;
      if (y + 52 > H - footerH) return;

      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#fcfbf9';
      ctx.strokeStyle = '#e6e2d6';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, padding, y, W - padding * 2, 48, 12);
      ctx.fill();
      ctx.stroke();

      // Order badge
      ctx.fillStyle = '#1d3540';
      drawRoundedRect(ctx, padding + 10, y + 8, 42, 32, 8);
      ctx.fill();
      ctx.font = `800 17px ${fontDisplay}`;
      ctx.fillStyle = '#ffffff';
      const ordText = String(slot.order);
      const ordW = ctx.measureText(ordText).width;
      ctx.fillText(ordText, padding + 10 + (42 - ordW) / 2, y + 30);

      // Time slot (measure first so student name never overlaps it)
      let tw = 0;
      if (slot.timeLabel) {
        ctx.font = `700 18px ${fontBody}`;
        ctx.fillStyle = '#2a9d8f';
        tw = ctx.measureText(slot.timeLabel).width;
        ctx.fillText(slot.timeLabel, W - padding - 20 - tw, y + 31);
      }

      // Student name
      ctx.font = `700 20px ${fontBody}`;
      ctx.fillStyle = '#1c1917';
      const studentMaxW = W - padding - 20 - (tw > 0 ? tw + 20 : 0) - (padding + 70);
      ctx.fillText(truncateToWidth(ctx, slot.student, studentMaxW), padding + 70, y + 31);
    });
  }

  // Footer
  ctx.font = `600 16px ${fontBody}`;
  ctx.fillStyle = '#78716c';
  const brand = 'K7AÜ Kampüs · Akademi';
  const brandW = ctx.measureText(brand).width;
  ctx.fillText(brand, W - padding - brandW, H - 22);

  const dateStr = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const leftFooter = instructorLine ? `${instructorLine} · ${dateStr}` : `Oluşturulma: ${dateStr}`;
  ctx.fillText(
    truncateToWidth(ctx, leftFooter, W - padding * 2 - brandW - 24),
    padding,
    H - 22
  );

  const blob = await canvasToBlob(canvas);
  const safeTitle = slugifyFileName(titleText, isGroups ? 'proje-gruplari' : 'sunum-sirasi');
  return saveImageBlobToDevice(blob, {
    filename: `${safeTitle}.png`,
    title: titleText,
    text: `${titleText} (${countLabel})`,
    preferShare,
    useWebShareOnMobile: preferShare,
  });
}
