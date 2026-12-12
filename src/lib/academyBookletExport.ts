/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Akademi Çok Sayfalı A4 PDF ve PNG Üretici
 * 1. Bologna Ders İzlencesi (Syllabus) A4 PDF
 * 2. Haftalık Ders Föyü (Single-Week Handout) A4 PDF
 * 3. Dönemlik Ders Notu Kitapçığı (Kapak + İçindekiler + Haftalık Föyler) A4 PDF
 * 4. Bologna Öğrenme Çıktısı (ÖÇ) – Sınav Sorusu Eşleştirme Matrisi (A4 PDF / PNG)
 *
 * Tüm metinler piksel tabanlı sarma (wrap), üst hizalı koordinat (textBaseline='top'),
 * yetim başlık koruması ve çok sayfalı tablo başlığı tekrarı ile çizilir.
 */

import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveImageBlobToDevice } from './downloadImage';
import {
  AcademicProfile,
  AcademyGroupState,
  BLOOM_LEVEL_META,
  COURSE_GRADE_META,
  DEFAULT_SYLLABUS_META,
  EMPTY_WEEKLY_SHEET,
  OfficeCardProfile,
  OutcomeExamMatrix,
  SectionCourse,
  THESIS_LEVEL_LABELS,
  THESIS_STAGES,
  ThesisAdvisee,
  ThesisStage,
  getPrimaryAcademicLinkDisplay,
  resolveCourseGradeLevel,
} from './academyStorage';

const A4_W = 1240;
const A4_H = 1754;
const MARGIN = 80;
const CONTENT_W = A4_W - MARGIN * 2;
const CONTENT_TOP_FIRST = 72;
const CONTENT_TOP_RUNNING = 132;
const FOOTER_LINE_Y = A4_H - 92;
const CONTENT_BOTTOM = FOOTER_LINE_Y - 26;

const FONT_DISPLAY = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const FONT_BODY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

const BRAND_DARK = '#1d3540';
const BRAND_MID = '#264653';
const BRAND_ACCENT = '#8a2a43';
const BRAND_GOLD = '#c28b46';
const INK_DARK = '#1c1917';
const INK_MUTED = '#57534e';
const INK_SUBTLE = '#78716c';
const BORDER_SOFT = '#e6e2d6';
const PAPER_BG = '#fcfbf9';
const SURFACE_ALT = '#f6f3ec';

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
    .slice(0, 42);
  return cleaned || fallback;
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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawRoundedSquareImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  radius: number,
  borderColor: string
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.clip();
  const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.stroke();
  ctx.restore();
}

/**
 * Truncates text strictly by measured pixel width (never character count guessing).
 */
function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = text.trim();
  if (!clean || maxWidth <= 10) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  const ellipsis = '…';
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${clean.slice(0, mid).trimEnd()}${ellipsis}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? `${clean.slice(0, lo).trimEnd()}${ellipsis}` : ellipsis;
}

/**
 * Splits a single unbroken token (such as a long URL or code) across lines if wider than maxWidth.
 */
function breakLongToken(
  ctx: CanvasRenderingContext2D,
  token: string,
  maxWidth: number
): string[] {
  if (ctx.measureText(token).width <= maxWidth) return [token];
  const parts: string[] = [];
  let rest = token;
  while (rest.length > 0) {
    let lo = 1;
    let hi = rest.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(rest.slice(0, mid)).width <= maxWidth) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    parts.push(rest.slice(0, lo));
    rest = rest.slice(lo);
  }
  return parts;
}

/**
 * Pixel-accurate multi-paragraph wrapper with long-token protection and optional maxLines clamp.
 */
function wrapParagraphs(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const safeMaxW = Math.max(40, maxWidth);
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }
    const rawWords = trimmed.split(/\s+/);
    let current = '';
    for (const word of rawWords) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= safeMaxW) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width <= safeMaxW) {
          current = word;
        } else {
          const chunks = breakLongToken(ctx, word, safeMaxW);
          for (let i = 0; i < chunks.length - 1; i++) {
            lines.push(chunks[i]);
          }
          current = chunks[chunks.length - 1] || '';
        }
      }
    }
    if (current) lines.push(current);
  }

  // Trim trailing empty lines
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  if (maxLines && lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    clipped[maxLines - 1] = truncateToWidth(ctx, `${clipped[maxLines - 1]}…`, safeMaxW);
    return clipped;
  }

  return lines;
}

interface PageMeta {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  isCover: boolean;
}

class A4DocumentEngine {
  pages: PageMeta[] = [];
  ctx!: CanvasRenderingContext2D;
  y = CONTENT_TOP_FIRST;
  headerLeft: string;
  headerRight: string;
  footerLeft: string;

  constructor(headerLeft: string, footerLeft: string, headerRight = '', firstPageIsCover = false) {
    this.headerLeft = headerLeft;
    this.headerRight = headerRight;
    this.footerLeft = footerLeft;
    this.addPage(!firstPageIsCover, firstPageIsCover);
  }

  get currentPageNumber(): number {
    return this.pages.length;
  }

  get isAtPageTop(): boolean {
    const current = this.pages[this.pages.length - 1];
    if (!current) return true;
    const topStart = current.isCover
      ? CONTENT_TOP_FIRST
      : this.pages.length === 1
      ? CONTENT_TOP_FIRST
      : CONTENT_TOP_RUNNING;
    return this.y <= topStart + 4;
  }

  addPage(withRunningHeader = true, isCover = false) {
    const canvas = document.createElement('canvas');
    canvas.width = A4_W;
    canvas.height = A4_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas başlatılamadı');

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    // Page paper
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, A4_W, A4_H);

    // Subtle outer frame on content pages
    if (!isCover) {
      ctx.strokeStyle = BORDER_SOFT;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 34, 34, A4_W - 68, A4_H - 68, 16);
      ctx.stroke();
    }

    this.pages.push({ canvas, ctx, isCover });
    this.ctx = ctx;

    if (withRunningHeader && !isCover) {
      ctx.font = `700 15px ${FONT_BODY}`;
      ctx.fillStyle = INK_SUBTLE;
      const rightText = this.headerRight ? truncateToWidth(ctx, this.headerRight, 260) : '';
      const rightW = rightText ? ctx.measureText(rightText).width : 0;
      const leftMaxW = CONTENT_W - (rightW > 0 ? rightW + 24 : 0);
      ctx.fillText(truncateToWidth(ctx, this.headerLeft, leftMaxW), MARGIN, 62);

      if (rightText) {
        ctx.font = `600 14px ${FONT_BODY}`;
        ctx.fillStyle = '#a8a29e';
        const rw = ctx.measureText(rightText).width;
        ctx.fillText(rightText, A4_W - MARGIN - rw, 63);
      }

      ctx.strokeStyle = BORDER_SOFT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN, 96);
      ctx.lineTo(A4_W - MARGIN, 96);
      ctx.stroke();
      this.y = CONTENT_TOP_RUNNING;
    } else {
      this.y = CONTENT_TOP_FIRST;
    }
  }

  /**
   * Ensures vertical space exists on current page; if not, adds a new page
   * and optionally invokes onNewPage (e.g. to repeat a table header cleanly).
   */
  ensureSpace(heightNeeded: number, onNewPage?: () => void): boolean {
    if (this.y + heightNeeded > CONTENT_BOTTOM) {
      this.addPage(true, false);
      if (onNewPage) onNewPage();
      return true;
    }
    return false;
  }

  /**
   * Draws a cleanly spaced section heading that NEVER gets orphaned at the bottom of a page.
   */
  drawSectionTitle(title: string, minContentHeightBelow = 96) {
    const topSpace = this.isAtPageTop ? 0 : 22;
    const headingBlockH = 44;
    this.ensureSpace(topSpace + headingBlockH + minContentHeightBelow);

    if (!this.isAtPageTop) {
      this.y += topSpace;
    }

    const ctx = this.ctx;
    ctx.textBaseline = 'top';
    ctx.fillStyle = BRAND_ACCENT;
    drawRoundedRect(ctx, MARGIN, this.y + 3, 6, 26, 3);
    ctx.fill();

    ctx.font = `800 24px ${FONT_DISPLAY}`;
    ctx.fillStyle = INK_DARK;
    ctx.fillText(truncateToWidth(ctx, title, CONTENT_W - 22), MARGIN + 18, this.y + 2);

    // Subtle hairline below heading
    ctx.strokeStyle = BORDER_SOFT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN, this.y + 38);
    ctx.lineTo(A4_W - MARGIN, this.y + 38);
    ctx.stroke();

    this.y += 52;
  }

  /**
   * Draws a clean bordered text block; automatically splits cleanly across pages if very long,
   * always preserving crisp typography on every page.
   */
  drawParagraphBox(label: string | null, text: string, bg = '#ffffff') {
    const cleanText = text.trim();
    if (!cleanText) return;

    const padX = 24;
    const padY = 20;
    const lineH = 29;
    const labelH = label ? 28 : 0;

    this.ctx.font = `500 19px ${FONT_BODY}`;
    const allLines = wrapParagraphs(this.ctx, cleanText, CONTENT_W - padX * 2);
    if (allLines.length === 0) return;

    const maxPageContentH = CONTENT_BOTTOM - CONTENT_TOP_RUNNING - 20;
    const fullBoxH = padY * 2 + labelH + allLines.length * lineH;

    // Case 1: Fits completely on a single page -> keep intact
    if (fullBoxH <= maxPageContentH) {
      this.ensureSpace(fullBoxH + 14);
      this.renderBoxChunk(label, allLines, bg, padX, padY, lineH);
      return;
    }

    // Case 2: Multi-page boxed flow (each page chunk gets its own clean card + continued label)
    let cursor = 0;
    let isFirstChunk = true;
    while (cursor < allLines.length) {
      const chunkLabel = label ? (isFirstChunk ? label : `${label} (devam)`) : null;
      const chunkLabelH = chunkLabel ? 28 : 0;
      const minNeeded = padY * 2 + chunkLabelH + lineH * 2;
      this.ensureSpace(minNeeded);

      const availableH = CONTENT_BOTTOM - this.y - 14;
      const linesFit = Math.max(1, Math.floor((availableH - padY * 2 - chunkLabelH) / lineH));
      const slice = allLines.slice(cursor, cursor + linesFit);
      this.renderBoxChunk(chunkLabel, slice, bg, padX, padY, lineH);
      cursor += slice.length;
      isFirstChunk = false;
    }
  }

  private renderBoxChunk(
    label: string | null,
    lines: string[],
    bg: string,
    padX: number,
    padY: number,
    lineH: number
  ) {
    const ctx = this.ctx;
    ctx.textBaseline = 'top';
    const labelH = label ? 28 : 0;
    const totalH = padY * 2 + labelH + lines.length * lineH;

    ctx.fillStyle = bg;
    ctx.strokeStyle = BORDER_SOFT;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, MARGIN, this.y, CONTENT_W, totalH, 14);
    ctx.fill();
    ctx.stroke();

    let curY = this.y + padY;
    if (label) {
      ctx.font = `700 14px ${FONT_BODY}`;
      ctx.fillStyle = BRAND_ACCENT;
      ctx.fillText(truncateToWidth(ctx, label.toLocaleUpperCase('tr-TR'), CONTENT_W - padX * 2), MARGIN + padX, curY);
      curY += labelH;
    }

    ctx.font = `500 19px ${FONT_BODY}`;
    ctx.fillStyle = INK_DARK;
    for (const line of lines) {
      if (line) {
        ctx.fillText(line, MARGIN + padX, curY);
      }
      curY += lineH;
    }

    this.y += totalH + 16;
  }

  finalizeFooters() {
    const contentPages = this.pages.filter((p) => !p.isCover);
    const totalContentPages = contentPages.length;
    let contentIndex = 0;

    this.pages.forEach((page) => {
      if (page.isCover) return;
      contentIndex += 1;
      const ctx = page.ctx;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      ctx.strokeStyle = BORDER_SOFT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(MARGIN, FOOTER_LINE_Y);
      ctx.lineTo(A4_W - MARGIN, FOOTER_LINE_Y);
      ctx.stroke();

      const pageText = `Sayfa ${contentIndex} / ${totalContentPages}`;
      ctx.font = `700 15px ${FONT_BODY}`;
      ctx.fillStyle = INK_SUBTLE;
      const pw = ctx.measureText(pageText).width;
      ctx.fillText(pageText, A4_W - MARGIN - pw, FOOTER_LINE_Y + 18);

      ctx.font = `600 15px ${FONT_BODY}`;
      ctx.fillStyle = INK_SUBTLE;
      ctx.fillText(truncateToWidth(ctx, this.footerLeft, CONTENT_W - pw - 28), MARGIN, FOOTER_LINE_Y + 18);
    });
  }

  toPdf(): jsPDF {
    this.finalizeFooters();
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    this.pages.forEach((page, idx) => {
      if (idx > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(page.canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297, undefined, 'FAST');
    });
    return pdf;
  }
}

async function savePdfToDevice(
  pdf: jsPDF,
  filename: string,
  shareTitle: string,
  shareText: string
): Promise<{ success: boolean; message: string }> {
  if (
    Capacitor.isNativePlatform() &&
    Capacitor.isPluginAvailable('Filesystem') &&
    Capacitor.isPluginAvailable('Share')
  ) {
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
      title: shareTitle,
      text: shareText,
      files: [uriRes.uri],
      dialogTitle: 'PDF Belgesini Kaydet veya Paylaş',
    });
    return {
      success: true,
      message: 'PDF belgesi hazırlandı. Paylaşım menüsünden kaydedebilir veya gönderebilirsiniz.',
    };
  }

  pdf.save(filename);
  return {
    success: true,
    message: 'PDF belgesi cihazınıza indirildi.',
  };
}

function formatInstructorName(academic: AcademicProfile): string {
  const full = `${academic.title.trim()} ${academic.fullName.trim()}`.trim();
  return full || 'Öğretim Elemanı';
}

/* ============================================================================
 * 1. DERS İZLENCESİ (SYLLABUS) A4 PDF
 * ========================================================================== */

export async function downloadCourseSyllabusPdf(
  course: SectionCourse,
  academic: AcademicProfile,
  office: OfficeCardProfile
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();
  const avatarImg = academic.photoDataUrl ? await loadImage(academic.photoDataUrl) : null;
  const syllabus = course.syllabus || DEFAULT_SYLLABUS_META;
  const gradeLabel = COURSE_GRADE_META[resolveCourseGradeLevel(course)].label;
  const courseHeaderLabel = [course.code, course.title].filter(Boolean).join(' · ');

  const book = new A4DocumentEngine(
    `Ders İzlencesi · ${courseHeaderLabel}`,
    `K7AÜ Kampüs · Akademi · ${course.term || 'Ders İzlencesi'}`,
    course.term || '',
    false
  );
  // First page starts with a full banner, so skip running header on page 1
  book.pages[0].ctx.fillStyle = PAPER_BG;
  book.pages[0].ctx.fillRect(36, 36, A4_W - 72, 110);
  book.y = CONTENT_TOP_FIRST;

  const ctx = book.ctx;
  ctx.textBaseline = 'top';

  // ---- Dynamic Editorial Banner ----
  const padX = 36;
  const padTop = 30;
  const padBottom = 28;
  const photoSize = 124;
  const titleMaxW = avatarImg ? CONTENT_W - padX * 2 - photoSize - 28 : CONTENT_W - padX * 2;

  ctx.font = `800 34px ${FONT_DISPLAY}`;
  const titleLines = wrapParagraphs(ctx, course.title || 'Ders İzlencesi', titleMaxW, 3);
  const titleLineH = 42;

  const metaParts = [
    gradeLabel,
    course.code ? `Kod: ${course.code}` : '',
    course.ects ? `${course.ects} AKTS` : '',
    course.credit ? `${course.credit} Kredi` : '',
    course.courseType || '',
    course.language || 'Türkçe',
  ].filter(Boolean);
  ctx.font = `600 17px ${FONT_BODY}`;
  const metaLines = wrapParagraphs(ctx, metaParts.join('  ·  '), titleMaxW, 2);
  const metaLineH = 25;

  const textBlockH = 38 + titleLines.length * titleLineH + 14 + metaLines.length * metaLineH;
  const innerH = Math.max(textBlockH, avatarImg ? photoSize + 36 : 0);
  const bannerH = padTop + innerH + padBottom;

  const grad = ctx.createLinearGradient(MARGIN, book.y, A4_W - MARGIN, book.y + bannerH);
  grad.addColorStop(0, BRAND_DARK);
  grad.addColorStop(1, BRAND_MID);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, MARGIN, book.y, CONTENT_W, bannerH, 20);
  ctx.fill();

  // Top kicker row inside banner
  const kickerY = book.y + padTop;
  ctx.fillStyle = BRAND_GOLD;
  drawRoundedRect(ctx, MARGIN + padX, kickerY + 7, 36, 5, 2.5);
  ctx.fill();

  ctx.font = `700 15px ${FONT_BODY}`;
  const termText = course.term ? truncateToWidth(ctx, course.term, 260) : '';
  const termW = termText ? ctx.measureText(termText).width : 0;
  const kickerMaxW = CONTENT_W - padX * 2 - 48 - (termW > 0 ? termW + 20 : 0);
  ctx.fillStyle = '#f8e1a9';
  ctx.fillText(
    truncateToWidth(ctx, 'DERS İZLENCESİ (SYLLABUS) VE BİLGİ PAKETİ', kickerMaxW),
    MARGIN + padX + 48,
    kickerY
  );
  if (termText) {
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText(termText, A4_W - MARGIN - padX - termW, kickerY);
  }

  // Course Title
  let bCursorY = kickerY + 38;
  ctx.font = `800 34px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  titleLines.forEach((line) => {
    ctx.fillText(line, MARGIN + padX, bCursorY);
    bCursorY += titleLineH;
  });

  // Meta Line
  bCursorY += 12;
  ctx.font = `600 17px ${FONT_BODY}`;
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  metaLines.forEach((line) => {
    ctx.fillText(line, MARGIN + padX, bCursorY);
    bCursorY += metaLineH;
  });

  // Optional 1:1 Photo cleanly aligned on right
  if (avatarImg) {
    const photoY = book.y + padTop + 34 + Math.max(0, (innerH - 34 - photoSize) / 2);
    drawRoundedSquareImage(
      ctx,
      avatarImg,
      A4_W - MARGIN - padX - photoSize,
      photoY,
      photoSize,
      20,
      'rgba(255,255,255,0.45)'
    );
  }

  book.y += bannerH + 22;

  // ---- Dynamic Instructor & Office Hours Card ----
  const cardPad = 24;
  const rightColW = 340;
  const colGap = 36;
  const leftColW = CONTENT_W - cardPad * 2 - rightColW - colGap;
  const leftX = MARGIN + cardPad;
  const rightX = MARGIN + CONTENT_W - cardPad - rightColW;

  const instrName = formatInstructorName(academic);
  const unitInfo = [
    academic.department.trim() || course.departmentName || '',
    academic.adminRole.trim(),
  ]
    .filter(Boolean)
    .join(' · ');
  const contactStr = [
    academic.email.trim(),
    academic.internalPhone.trim() ? `Dahili: ${academic.internalPhone.trim()}` : '',
    [academic.building.trim(), academic.roomNo.trim()].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(' · ');

  ctx.font = `800 22px ${FONT_DISPLAY}`;
  const nameLines = wrapParagraphs(ctx, instrName, leftColW, 2);
  ctx.font = `500 16px ${FONT_BODY}`;
  const unitLines = unitInfo ? wrapParagraphs(ctx, unitInfo, leftColW, 2) : [];
  ctx.font = `600 15px ${FONT_BODY}`;
  const contactLines = contactStr ? wrapParagraphs(ctx, contactStr, leftColW, 2) : [];

  const leftH =
    26 +
    nameLines.length * 29 +
    (unitLines.length > 0 ? 6 + unitLines.length * 23 : 0) +
    (contactLines.length > 0 ? 8 + contactLines.length * 22 : 0);

  const visibleSlots = office.hours.slice(0, 4);
  const rightH = 26 + (visibleSlots.length > 0 ? visibleSlots.length * 28 : 26);
  const instrCardH = Math.max(leftH, rightH) + cardPad * 2;

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = BORDER_SOFT;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, MARGIN, book.y, CONTENT_W, instrCardH, 16);
  ctx.fill();
  ctx.stroke();

  // Left side
  let ly = book.y + cardPad;
  ctx.font = `700 13px ${FONT_BODY}`;
  ctx.fillStyle = BRAND_ACCENT;
  ctx.fillText('DERSİN SORUMLUSU VE İLETİŞİM', leftX, ly);
  ly += 26;

  ctx.font = `800 22px ${FONT_DISPLAY}`;
  ctx.fillStyle = INK_DARK;
  nameLines.forEach((line) => {
    ctx.fillText(line, leftX, ly);
    ly += 29;
  });

  if (unitLines.length > 0) {
    ly += 6;
    ctx.font = `500 16px ${FONT_BODY}`;
    ctx.fillStyle = INK_MUTED;
    unitLines.forEach((line) => {
      ctx.fillText(line, leftX, ly);
      ly += 23;
    });
  }

  if (contactLines.length > 0) {
    ly += 8;
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillStyle = INK_DARK;
    contactLines.forEach((line) => {
      ctx.fillText(line, leftX, ly);
      ly += 22;
    });
  }

  // Divider
  ctx.strokeStyle = BORDER_SOFT;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rightX - colGap / 2, book.y + cardPad);
  ctx.lineTo(rightX - colGap / 2, book.y + instrCardH - cardPad);
  ctx.stroke();

  // Right side: Office Hours
  let ry = book.y + cardPad;
  ctx.font = `700 13px ${FONT_BODY}`;
  ctx.fillStyle = BRAND_MID;
  ctx.fillText('OFİS SAATLERİ', rightX, ry);
  ry += 26;

  if (visibleSlots.length === 0) {
    ctx.font = `500 16px ${FONT_BODY}`;
    ctx.fillStyle = INK_MUTED;
    ctx.fillText('Randevu ile görüşme', rightX, ry);
  } else {
    visibleSlots.forEach((slot) => {
      ctx.font = `700 16px ${FONT_BODY}`;
      ctx.fillStyle = INK_DARK;
      const slotStr = `${slot.day}: ${slot.startTime} – ${slot.endTime}`;
      ctx.fillText(truncateToWidth(ctx, slotStr, rightColW), rightX, ry);
      ry += 28;
    });
  }

  book.y += instrCardH + 14;

  // ---- Course Description ----
  if (course.description?.trim()) {
    book.drawSectionTitle('Dersin Amacı ve Kapsamı', 90);
    book.drawParagraphBox(null, course.description.trim());
  }

  // ---- Bologna Learning Outcomes ----
  const outcomes = (course.outcomes || []).filter((o) => o.trim());
  if (outcomes.length > 0) {
    book.drawSectionTitle('Bologna Öğrenme Çıktıları (ÖÇ)', 70);
    outcomes.forEach((outcome, idx) => {
      book.ctx.font = `500 18px ${FONT_BODY}`;
      const lines = wrapParagraphs(book.ctx, outcome, CONTENT_W - 104);
      const rowH = Math.max(50, lines.length * 26 + 24);
      book.ensureSpace(rowH + 10);

      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = '#ffffff';
      c.strokeStyle = BORDER_SOFT;
      c.lineWidth = 1.5;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, rowH, 12);
      c.fill();
      c.stroke();

      c.fillStyle = BRAND_MID;
      drawRoundedRect(c, MARGIN + 14, book.y + 12, 58, 28, 8);
      c.fill();
      c.font = `700 14px ${FONT_DISPLAY}`;
      c.fillStyle = '#ffffff';
      const badge = `ÖÇ${idx + 1}`;
      const bw = c.measureText(badge).width;
      c.fillText(badge, MARGIN + 14 + (58 - bw) / 2, book.y + 18);

      c.font = `500 18px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      lines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + 86, book.y + 13 + lIdx * 26);
      });
      book.y += rowH + 10;
    });
  }

  // ---- Assessment Weights Table ----
  if (syllabus.assessmentWeights.length > 0) {
    const totalPct = syllabus.assessmentWeights.reduce((acc, w) => acc + (Number(w.percent) || 0), 0);
    const drawWeightHeader = (continued = false) => {
      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = BRAND_DARK;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, 42, 10);
      c.fill();
      c.font = `700 16px ${FONT_BODY}`;
      c.fillStyle = '#ffffff';
      c.fillText(continued ? 'Değerlendirme Bileşeni (devam)' : 'Değerlendirme Bileşeni', MARGIN + 20, book.y + 13);
      const wLabel = 'Katkı Oranı';
      c.fillText(wLabel, A4_W - MARGIN - 20 - c.measureText(wLabel).width, book.y + 13);
      book.y += 42;
    };

    book.drawSectionTitle('Değerlendirme Sistemi ve Ağırlıklar', 130);
    drawWeightHeader(false);

    syllabus.assessmentWeights.forEach((item, idx) => {
      const rowH = 44;
      book.ensureSpace(rowH + 6, () => drawWeightHeader(true));
      const c = book.ctx;
      c.textBaseline = 'top';

      c.fillStyle = idx % 2 === 0 ? '#ffffff' : SURFACE_ALT;
      c.fillRect(MARGIN, book.y, CONTENT_W, rowH);
      c.strokeStyle = BORDER_SOFT;
      c.lineWidth = 1;
      c.strokeRect(MARGIN, book.y, CONTENT_W, rowH);

      c.font = `600 18px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      c.fillText(truncateToWidth(c, item.label, CONTENT_W - 160), MARGIN + 20, book.y + 12);

      const pctText = `%${item.percent}`;
      c.font = `800 18px ${FONT_DISPLAY}`;
      c.fillStyle = BRAND_ACCENT;
      c.fillText(pctText, A4_W - MARGIN - 20 - c.measureText(pctText).width, book.y + 12);
      book.y += rowH;
    });

    book.ensureSpace(48, () => drawWeightHeader(true));
    const c = book.ctx;
    c.textBaseline = 'top';
    c.fillStyle = '#fdf4f6';
    c.fillRect(MARGIN, book.y, CONTENT_W, 46);
    c.strokeStyle = BORDER_SOFT;
    c.lineWidth = 1.5;
    c.strokeRect(MARGIN, book.y, CONTENT_W, 46);

    c.font = `800 18px ${FONT_BODY}`;
    c.fillStyle = INK_DARK;
    c.fillText('TOPLAM', MARGIN + 20, book.y + 13);
    const totalStr = `%${totalPct}`;
    c.fillStyle = totalPct === 100 ? '#047857' : '#be123c';
    c.fillText(totalStr, A4_W - MARGIN - 20 - c.measureText(totalStr).width, book.y + 13);
    book.y += 58;
  }

  // ---- Weekly Syllabus Plan Table (with automatic repeated header across page breaks) ----
  const weekColW = 140;
  const drawWeeklyPlanHeader = (continued = false) => {
    const c = book.ctx;
    c.textBaseline = 'top';
    c.fillStyle = BRAND_DARK;
    drawRoundedRect(c, MARGIN, book.y, CONTENT_W, 42, 10);
    c.fill();
    c.font = `700 15px ${FONT_BODY}`;
    c.fillStyle = '#ffffff';
    c.fillText('Hafta', MARGIN + 18, book.y + 13);
    c.fillText(
      continued ? 'İşlenecek Konular (devam)' : 'İşlenecek Konular',
      MARGIN + weekColW + 18,
      book.y + 13
    );
    book.y += 42;
  };

  book.drawSectionTitle('Haftalık Ders Planı', 110);
  drawWeeklyPlanHeader(false);

  for (let w = 1; w <= course.weekCount; w++) {
    const topicText = course.topics[w]?.trim() || '—';
    book.ctx.font = `500 17px ${FONT_BODY}`;
    const lines = wrapParagraphs(book.ctx, topicText, CONTENT_W - weekColW - 36);
    const rowH = Math.max(42, lines.length * 24 + 18);
    book.ensureSpace(rowH + 4, () => drawWeeklyPlanHeader(true));

    const c = book.ctx;
    c.textBaseline = 'top';
    c.fillStyle = w % 2 === 1 ? '#ffffff' : SURFACE_ALT;
    c.fillRect(MARGIN, book.y, CONTENT_W, rowH);
    c.strokeStyle = BORDER_SOFT;
    c.lineWidth = 1;
    c.strokeRect(MARGIN, book.y, CONTENT_W, rowH);

    // Column divider
    c.beginPath();
    c.moveTo(MARGIN + weekColW, book.y);
    c.lineTo(MARGIN + weekColW, book.y + rowH);
    c.stroke();

    c.font = `700 16px ${FONT_DISPLAY}`;
    c.fillStyle = BRAND_MID;
    c.fillText(`${w}. Hafta`, MARGIN + 18, book.y + 12);

    c.font = `500 17px ${FONT_BODY}`;
    c.fillStyle = INK_DARK;
    lines.forEach((line, idx) => {
      c.fillText(line, MARGIN + weekColW + 18, book.y + 11 + idx * 24);
    });
    book.y += rowH;
  }
  book.y += 16;

  // ---- Resources & Policies ----
  if (syllabus.resources.trim()) {
    book.drawSectionTitle('Temel ve Yardımcı Kaynaklar', 90);
    book.drawParagraphBox(null, syllabus.resources.trim());
  }

  if (syllabus.attendancePolicy.trim() || syllabus.classroomNotes.trim()) {
    book.drawSectionTitle('Devam ve Ders Kuralları', 90);
    const combined = [syllabus.attendancePolicy.trim(), syllabus.classroomNotes.trim()]
      .filter(Boolean)
      .join('\n\n');
    book.drawParagraphBox(null, combined, SURFACE_ALT);
  }

  const pdf = book.toPdf();
  const safeName = slugifyFileName(`${course.code}-${course.title}`, 'ders-izlencesi');
  return savePdfToDevice(
    pdf,
    `izlence-${safeName}.pdf`,
    `${course.title} - Ders İzlencesi`,
    `${courseHeaderLabel} · Ders İzlencesi (Syllabus)`
  );
}

/* ============================================================================
 * 2. TEK HAFTALIK DERS FÖYÜ (A4 PDF)
 * ========================================================================== */

export async function downloadWeeklySheetPdf(
  course: SectionCourse,
  weekNumber: number,
  academic: AcademicProfile
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();
  const sheet = course.weeklySheets?.[weekNumber] || EMPTY_WEEKLY_SHEET;
  const topic = course.topics[weekNumber]?.trim() || `${weekNumber}. Hafta Ders Konusu`;
  const courseHeaderLabel = [course.code, course.title].filter(Boolean).join(' · ');

  const book = new A4DocumentEngine(
    `${courseHeaderLabel} · ${weekNumber}. Hafta Ders Föyü`,
    `${formatInstructorName(academic)} · K7AÜ Akademi`,
    course.term || '',
    false
  );
  // First page starts with a full header banner
  book.pages[0].ctx.fillStyle = PAPER_BG;
  book.pages[0].ctx.fillRect(36, 36, A4_W - 72, 110);
  book.y = CONTENT_TOP_FIRST;

  const ctx = book.ctx;
  ctx.textBaseline = 'top';

  // ---- Dynamic Compact Header ----
  const padX = 32;
  const padY = 28;
  ctx.font = `800 32px ${FONT_DISPLAY}`;
  const topicLines = wrapParagraphs(ctx, topic, CONTENT_W - padX * 2, 3);
  const sub = [course.title, formatInstructorName(academic), course.term].filter(Boolean).join(' · ');
  ctx.font = `600 16px ${FONT_BODY}`;
  const subLines = wrapParagraphs(ctx, sub, CONTENT_W - padX * 2, 2);

  const headerH = padY * 2 + 34 + topicLines.length * 40 + 12 + subLines.length * 22;

  const grad = ctx.createLinearGradient(MARGIN, book.y, A4_W - MARGIN, book.y + headerH);
  grad.addColorStop(0, BRAND_DARK);
  grad.addColorStop(1, BRAND_MID);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, MARGIN, book.y, CONTENT_W, headerH, 18);
  ctx.fill();

  let hy = book.y + padY;
  ctx.fillStyle = BRAND_GOLD;
  drawRoundedRect(ctx, MARGIN + padX, hy + 6, 34, 5, 2.5);
  ctx.fill();
  ctx.font = `700 15px ${FONT_BODY}`;
  ctx.fillStyle = '#f8e1a9';
  ctx.fillText(
    truncateToWidth(ctx, `${weekNumber}. HAFTA DERS FÖYÜ · ${course.code || 'AKADEMİ'}`, CONTENT_W - padX * 2 - 48),
    MARGIN + padX + 46,
    hy
  );
  hy += 34;

  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  topicLines.forEach((line) => {
    ctx.fillText(line, MARGIN + padX, hy);
    hy += 40;
  });

  hy += 10;
  ctx.font = `600 16px ${FONT_BODY}`;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  subLines.forEach((line) => {
    ctx.fillText(line, MARGIN + padX, hy);
    hy += 22;
  });

  book.y += headerH + 26;

  let hasAnyContent = false;
  if (sheet.summary.trim()) {
    hasAnyContent = true;
    book.drawParagraphBox('Konu Özeti ve Ders İçeriği', sheet.summary.trim());
  }
  if (sheet.keyConcepts.trim()) {
    hasAnyContent = true;
    book.drawParagraphBox('Temel Kavramlar ve Anahtar Terimler', sheet.keyConcepts.trim(), SURFACE_ALT);
  }
  if (sheet.classExamples.trim()) {
    hasAnyContent = true;
    book.drawParagraphBox('Sınıf İçi Örnekler ve Uygulama Soruları', sheet.classExamples.trim());
  }
  if (sheet.readings.trim()) {
    hasAnyContent = true;
    book.drawParagraphBox('Okuma Listesi ve Kaynaklar', sheet.readings.trim(), SURFACE_ALT);
  }
  if (sheet.homework.trim()) {
    hasAnyContent = true;
    book.drawParagraphBox('Haftalık Ödev ve Sonraki Derse Hazırlık', sheet.homework.trim(), '#fdf4f6');
  }

  if (!hasAnyContent) {
    book.drawParagraphBox(
      'Not',
      'Bu hafta için henüz föy içeriği girilmedi. İzlence ve Föy Kitapçığı ekranından özet, kavram, örnek veya kaynak eklediğinizde bu sayfada yer alır.'
    );
  }

  const pdf = book.toPdf();
  const safeName = slugifyFileName(`${course.code}-hafta-${weekNumber}`, `ders-foyu-${weekNumber}`);
  return savePdfToDevice(
    pdf,
    `ders-foyu-${safeName}.pdf`,
    `${course.title} - ${weekNumber}. Hafta Ders Föyü`,
    `${courseHeaderLabel} · ${weekNumber}. Hafta: ${topic}`
  );
}

/* ============================================================================
 * 3. DÖNEMLİK DERS NOTU KİTAPÇIĞI (KAPAK + İÇİNDEKİLER + FÖYLER) A4 PDF
 * ========================================================================== */

export async function downloadCourseBookletPdf(
  course: SectionCourse,
  academic: AcademicProfile
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();
  const avatarImg = academic.photoDataUrl ? await loadImage(academic.photoDataUrl) : null;
  const gradeLabel = COURSE_GRADE_META[resolveCourseGradeLevel(course)].label;
  const courseHeaderLabel = [course.code, course.title].filter(Boolean).join(' · ');

  const book = new A4DocumentEngine(
    `Ders Notu Kitapçığı · ${courseHeaderLabel}`,
    `${courseHeaderLabel} · ${formatInstructorName(academic)}`,
    course.term || '',
    true
  );

  // ---- COVER PAGE (Clean Full-Frame Editorial Cover, No Page Footer) ----
  const coverCtx = book.ctx;
  coverCtx.textBaseline = 'top';
  const coverPad = 40;
  const coverW = A4_W - coverPad * 2;
  const coverH = A4_H - coverPad * 2;

  const coverGrad = coverCtx.createLinearGradient(coverPad, coverPad, A4_W - coverPad, A4_H - coverPad);
  coverGrad.addColorStop(0, '#14262f');
  coverGrad.addColorStop(0.55, BRAND_DARK);
  coverGrad.addColorStop(1, '#2b4f5e');
  coverCtx.fillStyle = coverGrad;
  drawRoundedRect(coverCtx, coverPad, coverPad, coverW, coverH, 24);
  coverCtx.fill();

  // Subtle decorative geometry on top-right
  coverCtx.save();
  coverCtx.beginPath();
  drawRoundedRect(coverCtx, coverPad, coverPad, coverW, coverH, 24);
  coverCtx.clip();
  coverCtx.globalAlpha = 0.07;
  coverCtx.strokeStyle = '#ffffff';
  coverCtx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    coverCtx.beginPath();
    coverCtx.arc(A4_W - 130, 220, 120 + i * 74, 0, Math.PI * 2);
    coverCtx.stroke();
  }
  coverCtx.restore();

  const cx = 112;
  const cMaxW = A4_W - cx * 2;
  let cy = 146;

  // Top label
  coverCtx.fillStyle = BRAND_GOLD;
  drawRoundedRect(coverCtx, cx, cy + 8, 66, 6, 3);
  coverCtx.fill();
  coverCtx.font = `700 20px ${FONT_BODY}`;
  coverCtx.fillStyle = '#f8e1a9';
  coverCtx.fillText('DÖNEMLİK DERS NOTU KİTAPÇIĞI', cx + 84, cy);
  cy += 68;

  // Dynamic-width code + grade badges
  if (course.code) {
    coverCtx.font = `800 22px ${FONT_DISPLAY}`;
    const codeW = coverCtx.measureText(course.code).width + 44;
    coverCtx.fillStyle = 'rgba(255,255,255,0.14)';
    drawRoundedRect(coverCtx, cx, cy, Math.min(cMaxW, codeW), 48, 12);
    coverCtx.fill();
    coverCtx.fillStyle = '#ffffff';
    coverCtx.fillText(course.code, cx + 22, cy + 12);
    cy += 72;
  }

  // Title (auto-wrapped up to 4 lines, dynamic Y flow)
  coverCtx.font = `800 54px ${FONT_DISPLAY}`;
  coverCtx.fillStyle = '#ffffff';
  const coverTitleLines = wrapParagraphs(coverCtx, course.title, cMaxW, 4);
  coverTitleLines.forEach((line) => {
    coverCtx.fillText(line, cx, cy);
    cy += 68;
  });

  // Meta Line
  cy += 16;
  const metaLine = [
    gradeLabel,
    course.term || '',
    course.ects ? `${course.ects} AKTS` : '',
    course.credit ? `${course.credit} Kredi` : '',
    course.language || 'Türkçe',
  ]
    .filter(Boolean)
    .join('  ·  ');
  coverCtx.font = `600 21px ${FONT_BODY}`;
  coverCtx.fillStyle = 'rgba(255,255,255,0.82)';
  const metaCoverLines = wrapParagraphs(coverCtx, metaLine, cMaxW, 2);
  metaCoverLines.forEach((line) => {
    coverCtx.fillText(line, cx, cy);
    cy += 32;
  });

  // Subtle gold divider
  cy += 26;
  coverCtx.fillStyle = 'rgba(255,255,255,0.22)';
  coverCtx.fillRect(cx, cy, 120, 3);
  cy += 34;

  // Description (clamped safely above bottom instructor card)
  const boxY = 1280;
  if (course.description?.trim()) {
    const availDescH = boxY - cy - 48;
    const maxDescLines = Math.max(1, Math.min(6, Math.floor(availDescH / 34)));
    coverCtx.font = `500 21px ${FONT_BODY}`;
    coverCtx.fillStyle = 'rgba(255,255,255,0.75)';
    const descLines = wrapParagraphs(coverCtx, course.description.trim(), cMaxW, maxDescLines);
    descLines.forEach((line) => {
      coverCtx.fillText(line, cx, cy);
      cy += 34;
    });
  }

  // Bottom Instructor Card on Cover
  const boxH = 236;
  coverCtx.fillStyle = 'rgba(255,255,255,0.10)';
  coverCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  coverCtx.lineWidth = 2;
  drawRoundedRect(coverCtx, cx, boxY, cMaxW, boxH, 22);
  coverCtx.fill();
  coverCtx.stroke();

  let infoX = cx + 34;
  if (avatarImg) {
    drawRoundedSquareImage(coverCtx, avatarImg, cx + 34, boxY + 42, 152, 24, 'rgba(255,255,255,0.45)');
    infoX = cx + 216;
  }
  const infoMaxW = cx + cMaxW - infoX - 30;

  coverCtx.font = `700 15px ${FONT_BODY}`;
  coverCtx.fillStyle = '#f8e1a9';
  coverCtx.fillText('HAZIRLAYAN ÖĞRETİM ELEMANI', infoX, boxY + 44);

  coverCtx.font = `800 32px ${FONT_DISPLAY}`;
  coverCtx.fillStyle = '#ffffff';
  coverCtx.fillText(truncateToWidth(coverCtx, formatInstructorName(academic), infoMaxW), infoX, boxY + 78);

  const deptLine = [
    academic.faculty.trim(),
    academic.department.trim() || course.departmentName || '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (deptLine) {
    coverCtx.font = `500 19px ${FONT_BODY}`;
    coverCtx.fillStyle = 'rgba(255,255,255,0.82)';
    coverCtx.fillText(truncateToWidth(coverCtx, deptLine, infoMaxW), infoX, boxY + 126);
  }

  const linkLine = [academic.email.trim(), getPrimaryAcademicLinkDisplay(academic)]
    .filter(Boolean)
    .join(' · ');
  if (linkLine) {
    coverCtx.font = `600 17px ${FONT_BODY}`;
    coverCtx.fillStyle = 'rgba(255,255,255,0.72)';
    coverCtx.fillText(truncateToWidth(coverCtx, linkLine, infoMaxW), infoX, boxY + 164);
  }

  // Quiet institutional signature at bottom of cover
  coverCtx.font = `600 16px ${FONT_BODY}`;
  coverCtx.fillStyle = 'rgba(255,255,255,0.52)';
  coverCtx.fillText('K7AÜ Kampüs · Akademi', cx, A4_H - 94);

  // ---- PAGE 2: TABLE OF CONTENTS ----
  book.addPage(true, false);
  book.drawSectionTitle('İçindekiler ve Haftalık Akış', 90);

  const authoredWeeks: number[] = [];
  const tocPlaceholders: Array<{ week: number; pageMeta: PageMeta; y: number; rowH: number }> = [];

  for (let w = 1; w <= course.weekCount; w++) {
    const topic = course.topics[w]?.trim();
    const sheet = course.weeklySheets?.[w];
    const hasSheetContent = Boolean(
      sheet &&
        (sheet.summary.trim() ||
          sheet.keyConcepts.trim() ||
          sheet.classExamples.trim() ||
          sheet.readings.trim() ||
          sheet.homework.trim())
    );
    if (hasSheetContent) authoredWeeks.push(w);

    if (topic || hasSheetContent) {
      const tagColW = 154;
      const weekLabelW = 122;
      const topicMaxW = CONTENT_W - weekLabelW - tagColW - 32;

      book.ctx.font = `600 17px ${FONT_BODY}`;
      const topicLines = wrapParagraphs(book.ctx, topic || 'Ders Föyü', topicMaxW, 2);
      const rowH = Math.max(42, topicLines.length * 24 + 18);
      book.ensureSpace(rowH + 8);

      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = w % 2 === 1 ? '#ffffff' : SURFACE_ALT;
      c.strokeStyle = BORDER_SOFT;
      c.lineWidth = 1.2;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, rowH, 10);
      c.fill();
      c.stroke();

      c.font = `700 16px ${FONT_DISPLAY}`;
      c.fillStyle = BRAND_MID;
      c.fillText(`${w}. Hafta`, MARGIN + 16, book.y + 12);

      c.font = `600 17px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      topicLines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + weekLabelW, book.y + 11 + lIdx * 24);
      });

      if (hasSheetContent) {
        tocPlaceholders.push({
          week: w,
          pageMeta: book.pages[book.pages.length - 1],
          y: book.y,
          rowH,
        });
      } else {
        const tag = 'Plan';
        c.font = `600 14px ${FONT_BODY}`;
        c.fillStyle = '#a8a29e';
        const tw = c.measureText(tag).width;
        c.fillText(tag, A4_W - MARGIN - 16 - tw, book.y + 13);
      }

      book.y += rowH + 8;
    }
  }

  // ---- WEEKLY SHEETS PAGES ----
  const weekToContentPage = new Map<number, number>();
  if (authoredWeeks.length === 0) {
    book.y += 16;
    book.drawParagraphBox(
      'Bilgi',
      'Henüz haftalık ders föyü içeriği doldurulmadı. Haftalık Ders Föyleri alanından özet, kavram ve örnekleri eklediğinizde kitapçığa otomatik olarak dahil edilir.'
    );
  } else {
    for (const w of authoredWeeks) {
      const sheet = course.weeklySheets![w];
      const topic = course.topics[w]?.trim() || `${w}. Hafta`;
      book.addPage(true, false);
      // Record real interior page number (excluding cover)
      const interiorPageNo = book.pages.filter((p) => !p.isCover).length;
      weekToContentPage.set(w, interiorPageNo);

      const c = book.ctx;
      c.textBaseline = 'top';
      c.font = `800 26px ${FONT_DISPLAY}`;
      const bannerTopicLines = wrapParagraphs(c, topic, CONTENT_W - 56, 3);
      const bannerH = 22 + 28 + bannerTopicLines.length * 34 + 22;

      c.fillStyle = BRAND_MID;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, bannerH, 16);
      c.fill();

      c.font = `700 14px ${FONT_BODY}`;
      c.fillStyle = '#f8e1a9';
      c.fillText(`${w}. HAFTA DERS FÖYÜ`, MARGIN + 26, book.y + 22);

      c.font = `800 26px ${FONT_DISPLAY}`;
      c.fillStyle = '#ffffff';
      bannerTopicLines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + 26, book.y + 50 + lIdx * 34);
      });
      book.y += bannerH + 22;

      if (sheet.summary.trim()) {
        book.drawParagraphBox('Konu Özeti', sheet.summary.trim());
      }
      if (sheet.keyConcepts.trim()) {
        book.drawParagraphBox('Temel Kavramlar', sheet.keyConcepts.trim(), SURFACE_ALT);
      }
      if (sheet.classExamples.trim()) {
        book.drawParagraphBox('Sınıf İçi Örnekler ve Uygulama', sheet.classExamples.trim());
      }
      if (sheet.readings.trim()) {
        book.drawParagraphBox('Okuma ve Kaynaklar', sheet.readings.trim(), SURFACE_ALT);
      }
      if (sheet.homework.trim()) {
        book.drawParagraphBox('Ödev / Hazırlık', sheet.homework.trim(), '#fdf4f6');
      }
    }
  }

  // Stamp real page numbers onto Table of Contents entries
  tocPlaceholders.forEach((entry) => {
    const pageNo = weekToContentPage.get(entry.week);
    if (!pageNo) return;
    const c = entry.pageMeta.ctx;
    c.textBaseline = 'top';
    const label = `Föy · s. ${pageNo}`;
    c.font = `700 14px ${FONT_BODY}`;
    c.fillStyle = '#047857';
    const tw = c.measureText(label).width;
    c.fillText(label, A4_W - MARGIN - 16 - tw, entry.y + 13);
  });

  const pdf = book.toPdf();
  const safeName = slugifyFileName(`${course.code}-${course.title}`, 'ders-kitapcigi');
  return savePdfToDevice(
    pdf,
    `ders-kitapcigi-${safeName}.pdf`,
    `${course.title} - Dönemlik Ders Kitapçığı`,
    `${courseHeaderLabel} · Dönemlik Ders Notu Kitapçığı`
  );
}

/* ============================================================================
 * 4. BOLOGNA ÖĞRENME ÇIKTISI (ÖÇ) – SINAV SORUSU MATRİSİ (A4 PDF / PNG)
 * ========================================================================== */

function renderOutcomeMatrixDocument(
  course: SectionCourse,
  matrix: OutcomeExamMatrix,
  academic: AcademicProfile
): A4DocumentEngine {
  const outcomes = (course.outcomes || []).filter((o) => o.trim());
  const courseHeaderLabel = [course.code, course.title].filter(Boolean).join(' · ');

  const book = new A4DocumentEngine(
    `ÖÇ–Soru Matrisi · ${courseHeaderLabel}`,
    `${formatInstructorName(academic)} · K7AÜ Akademi Akreditasyon Raporu`,
    matrix.examName || '',
    false
  );
  // First page starts with banner
  book.pages[0].ctx.fillStyle = PAPER_BG;
  book.pages[0].ctx.fillRect(36, 36, A4_W - 72, 110);
  book.y = CONTENT_TOP_FIRST;

  const ctx = book.ctx;
  ctx.textBaseline = 'top';

  // ---- Dynamic Header Banner ----
  const padX = 32;
  const padY = 26;
  ctx.font = `800 32px ${FONT_DISPLAY}`;
  const titleLines = wrapParagraphs(ctx, courseHeaderLabel || 'Ders', CONTENT_W - padX * 2, 2);

  const sub1 = [
    `Ölçme Aracı: ${matrix.examName || 'Sınav'}`,
    matrix.examDate ? `Tarih: ${matrix.examDate}` : '',
    course.ects ? `${course.ects} AKTS` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const sub2 = [
    formatInstructorName(academic),
    academic.department.trim() || course.departmentName || '',
    course.term || '',
  ]
    .filter(Boolean)
    .join(' · ');

  const headerH = padY * 2 + 32 + titleLines.length * 40 + 14 + 26 + 24;
  const grad = ctx.createLinearGradient(MARGIN, book.y, A4_W - MARGIN, book.y + headerH);
  grad.addColorStop(0, BRAND_DARK);
  grad.addColorStop(1, BRAND_MID);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, MARGIN, book.y, CONTENT_W, headerH, 18);
  ctx.fill();

  let hy = book.y + padY;
  ctx.fillStyle = BRAND_GOLD;
  drawRoundedRect(ctx, MARGIN + padX, hy + 6, 34, 5, 2.5);
  ctx.fill();
  ctx.font = `700 14px ${FONT_BODY}`;
  ctx.fillStyle = '#f8e1a9';
  ctx.fillText('BOLOGNA ÖĞRENME ÇIKTISI – SINAV SORUSU MATRİSİ', MARGIN + padX + 46, hy);
  hy += 32;

  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  titleLines.forEach((line) => {
    ctx.fillText(line, MARGIN + padX, hy);
    hy += 40;
  });

  hy += 10;
  ctx.font = `600 17px ${FONT_BODY}`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(truncateToWidth(ctx, sub1, CONTENT_W - padX * 2), MARGIN + padX, hy);
  hy += 26;

  ctx.font = `500 15px ${FONT_BODY}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(truncateToWidth(ctx, sub2, CONTENT_W - padX * 2), MARGIN + padX, hy);

  book.y += headerH + 14;

  // ---- Matrix Table Geometry ----
  const ocCount = Math.min(10, Math.max(1, outcomes.length));
  const pointsColW = 78;
  const bloomColW = 112;
  const maxOcAreaW = ocCount <= 6 ? ocCount * 68 : Math.min(460, ocCount * 54);
  const ocColW = Math.floor(maxOcAreaW / ocCount);
  const qColW = CONTENT_W - pointsColW - bloomColW - ocColW * ocCount;

  const drawMatrixHeader = (continued = false) => {
    const c = book.ctx;
    c.textBaseline = 'top';
    c.fillStyle = BRAND_DARK;
    drawRoundedRect(c, MARGIN, book.y, CONTENT_W, 44, 10);
    c.fill();

    c.font = `700 14px ${FONT_BODY}`;
    c.fillStyle = '#ffffff';
    c.fillText(continued ? 'Soru / Değerlendirme (devam)' : 'Soru / Değerlendirme', MARGIN + 14, book.y + 14);

    const pLbl = 'Puan';
    c.fillText(pLbl, MARGIN + qColW + (pointsColW - c.measureText(pLbl).width) / 2, book.y + 14);

    const dLbl = 'Düzey';
    c.fillText(
      dLbl,
      MARGIN + qColW + pointsColW + (bloomColW - c.measureText(dLbl).width) / 2,
      book.y + 14
    );

    for (let i = 0; i < ocCount; i++) {
      const cx = MARGIN + qColW + pointsColW + bloomColW + i * ocColW;
      const lbl = `ÖÇ${i + 1}`;
      const lw = c.measureText(lbl).width;
      c.fillText(lbl, cx + (ocColW - lw) / 2, book.y + 14);
    }
    book.y += 44;
  };

  book.drawSectionTitle('Soru – Öğrenme Çıktısı Eşleştirme Tablosu', 120);
  drawMatrixHeader(false);

  const ocPointTotals = new Array<number>(ocCount).fill(0);
  const ocQuestionCounts = new Array<number>(ocCount).fill(0);
  let totalPoints = 0;

  matrix.questions.forEach((q, idx) => {
    totalPoints += Number(q.points) || 0;

    // Measure wrapped label & topic strictly within qColW
    const qInnerW = qColW - 24;
    book.ctx.font = `700 16px ${FONT_BODY}`;
    const labelText = truncateToWidth(book.ctx, q.label || `Soru ${idx + 1}`, qInnerW);
    book.ctx.font = `500 14px ${FONT_BODY}`;
    const topicLines = q.topic.trim() ? wrapParagraphs(book.ctx, q.topic.trim(), qInnerW, 2) : [];

    const rowH = Math.max(46, 12 + 22 + (topicLines.length > 0 ? 4 + topicLines.length * 19 : 0) + 12);
    book.ensureSpace(rowH + 4, () => drawMatrixHeader(true));

    const c = book.ctx;
    c.textBaseline = 'top';
    c.fillStyle = idx % 2 === 0 ? '#ffffff' : SURFACE_ALT;
    c.fillRect(MARGIN, book.y, CONTENT_W, rowH);
    c.strokeStyle = BORDER_SOFT;
    c.lineWidth = 1;
    c.strokeRect(MARGIN, book.y, CONTENT_W, rowH);

    // Vertical gridlines
    const colXs = [
      MARGIN + qColW,
      MARGIN + qColW + pointsColW,
      ...Array.from({ length: ocCount }, (_, i) => MARGIN + qColW + pointsColW + bloomColW + i * ocColW),
    ];
    colXs.forEach((x) => {
      c.beginPath();
      c.moveTo(x, book.y);
      c.lineTo(x, book.y + rowH);
      c.stroke();
    });

    // Question label + wrapped topic
    c.font = `700 16px ${FONT_BODY}`;
    c.fillStyle = INK_DARK;
    c.fillText(labelText, MARGIN + 12, book.y + 12);
    if (topicLines.length > 0) {
      c.font = `500 14px ${FONT_BODY}`;
      c.fillStyle = INK_MUTED;
      topicLines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + 12, book.y + 36 + lIdx * 19);
      });
    }

    // Points centered
    const ptsText = `${q.points}`;
    c.font = `800 17px ${FONT_DISPLAY}`;
    c.fillStyle = BRAND_ACCENT;
    const pw = c.measureText(ptsText).width;
    c.fillText(ptsText, MARGIN + qColW + (pointsColW - pw) / 2, book.y + (rowH - 18) / 2);

    // Bloom centered
    const bloomText = truncateToWidth(c, BLOOM_LEVEL_META[q.bloom]?.short || '—', bloomColW - 12);
    c.font = `600 14px ${FONT_BODY}`;
    c.fillStyle = INK_MUTED;
    const bw = c.measureText(bloomText).width;
    c.fillText(bloomText, MARGIN + qColW + pointsColW + (bloomColW - bw) / 2, book.y + (rowH - 15) / 2);

    // Outcome marks
    for (let i = 0; i < ocCount; i++) {
      const cx = MARGIN + qColW + pointsColW + bloomColW + i * ocColW;
      if (q.outcomeIndexes.includes(i)) {
        ocPointTotals[i] += Number(q.points) || 0;
        ocQuestionCounts[i] += 1;

        const markSize = Math.min(28, ocColW - 14);
        c.fillStyle = '#047857';
        drawRoundedRect(
          c,
          cx + (ocColW - markSize) / 2,
          book.y + (rowH - markSize) / 2,
          markSize,
          markSize,
          7
        );
        c.fill();

        c.font = `800 16px ${FONT_BODY}`;
        c.fillStyle = '#ffffff';
        const cw = c.measureText('✓').width;
        c.fillText('✓', cx + (ocColW - cw) / 2, book.y + (rowH - 17) / 2);
      }
    }

    book.y += rowH;
  });

  // Totals Footer Row
  book.ensureSpace(50, () => drawMatrixHeader(true));
  const tc = book.ctx;
  tc.textBaseline = 'top';
  tc.fillStyle = '#fdf4f6';
  tc.fillRect(MARGIN, book.y, CONTENT_W, 46);
  tc.strokeStyle = BORDER_SOFT;
  tc.lineWidth = 1.5;
  tc.strokeRect(MARGIN, book.y, CONTENT_W, 46);

  tc.font = `800 15px ${FONT_BODY}`;
  tc.fillStyle = INK_DARK;
  tc.fillText(truncateToWidth(tc, 'TOPLAM PUAN / KAPSAM', qColW - 20), MARGIN + 12, book.y + 15);

  const totText = `${totalPoints}`;
  tc.font = `800 17px ${FONT_DISPLAY}`;
  tc.fillStyle = totalPoints === 100 ? '#047857' : '#be123c';
  const tpw = tc.measureText(totText).width;
  tc.fillText(totText, MARGIN + qColW + (pointsColW - tpw) / 2, book.y + 14);

  for (let i = 0; i < ocCount; i++) {
    const cx = MARGIN + qColW + pointsColW + bloomColW + i * ocColW;
    const val = `${ocPointTotals[i]}p`;
    tc.font = `700 13px ${FONT_DISPLAY}`;
    tc.fillStyle = ocQuestionCounts[i] > 0 ? BRAND_MID : '#be123c';
    const vw = tc.measureText(val).width;
    tc.fillText(val, cx + (ocColW - vw) / 2, book.y + 16);
  }
  book.y += 58;

  // ---- Outcome Legend & Coverage Diagnostics ----
  if (outcomes.length > 0) {
    book.drawSectionTitle('Öğrenme Çıktıları ve Kapsam Durumu', 80);
    outcomes.slice(0, ocCount).forEach((text, i) => {
      const covered = ocQuestionCounts[i] > 0;
      const statusText = covered ? `${ocQuestionCounts[i]} soru · ${ocPointTotals[i]}p` : 'Ölçülmedi';

      book.ctx.font = `700 14px ${FONT_BODY}`;
      const statusW = Math.max(120, book.ctx.measureText(statusText).width + 18);
      const descMaxW = CONTENT_W - 86 - statusW - 24;

      book.ctx.font = `500 17px ${FONT_BODY}`;
      const lines = wrapParagraphs(book.ctx, text, descMaxW);
      const rowH = Math.max(48, lines.length * 24 + 22);
      book.ensureSpace(rowH + 10);

      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = covered ? '#ffffff' : '#fff5f5';
      c.strokeStyle = covered ? BORDER_SOFT : '#fecdd3';
      c.lineWidth = 1.5;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, rowH, 12);
      c.fill();
      c.stroke();

      c.fillStyle = covered ? BRAND_MID : '#be123c';
      drawRoundedRect(c, MARGIN + 14, book.y + 10, 56, 28, 8);
      c.fill();
      c.font = `700 14px ${FONT_DISPLAY}`;
      c.fillStyle = '#ffffff';
      const ocLbl = `ÖÇ${i + 1}`;
      c.fillText(ocLbl, MARGIN + 14 + (56 - c.measureText(ocLbl).width) / 2, book.y + 16);

      c.font = `500 17px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      lines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + 84, book.y + 12 + lIdx * 24);
      });

      c.font = `700 14px ${FONT_BODY}`;
      c.fillStyle = covered ? '#047857' : '#be123c';
      const sw = c.measureText(statusText).width;
      c.fillText(statusText, A4_W - MARGIN - 16 - sw, book.y + 15);

      book.y += rowH + 10;
    });
  }

  return book;
}

export async function downloadOutcomeMatrixPdf(
  course: SectionCourse,
  matrix: OutcomeExamMatrix,
  academic: AcademicProfile
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();
  const book = renderOutcomeMatrixDocument(course, matrix, academic);
  const pdf = book.toPdf();
  const safeName = slugifyFileName(`${course.code}-${matrix.examName}`, 'oc-matrisi');
  return savePdfToDevice(
    pdf,
    `oc-matrisi-${safeName}.pdf`,
    `${course.title} - ÖÇ Eşleştirme Matrisi`,
    `${course.code} ${course.title} · ${matrix.examName}`
  );
}

export async function downloadOutcomeMatrixPng(
  course: SectionCourse,
  matrix: OutcomeExamMatrix,
  academic: AcademicProfile,
  preferShare = false
) {
  await waitForFonts();
  const book = renderOutcomeMatrixDocument(course, matrix, academic);
  book.finalizeFooters();
  const firstCanvas = book.pages[0].canvas;
  const blob = await new Promise<Blob>((resolve, reject) => {
    firstCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Görsel oluşturulamadı'))), 'image/png');
  });
  const safeName = slugifyFileName(`${course.code}-${matrix.examName}`, 'oc-matrisi');
  return saveImageBlobToDevice(blob, {
    filename: `oc-matrisi-${safeName}.png`,
    title: `${course.title} - ÖÇ Matrisi`,
    text: `${course.code} ${course.title} · ${matrix.examName}`,
    preferShare,
    useWebShareOnMobile: preferShare,
  });
}

/* ============================================================================
 * 5. TEZ VE BİTİRME PROJESİ DANIŞMANLIK PANOSU A4 PDF (TÜM LİSTE + TEK ÖĞRENCİ)
 * ========================================================================== */

const THESIS_STAGE_PDF_COLORS: Record<
  ThesisStage,
  { bg: string; border: string; text: string }
> = {
  oneri: { bg: '#f0f9ff', border: '#bae6fd', text: '#0369a1' },
  literatur: { bg: '#eef2ff', border: '#c7d2fe', text: '#4338ca' },
  veri: { bg: '#fffbeb', border: '#fde68a', text: '#b45309' },
  yazim: { bg: '#fff7ed', border: '#fed7aa', text: '#c2410c' },
  savunma: { bg: '#fff1f2', border: '#fecdd3', text: '#be123c' },
  tamamlandi: { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857' },
};

function formatIsoDateTr(iso: string): string {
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

function formatAdvisorLine(academic: AcademicProfile): string {
  const full = academic.fullName.trim()
    ? `${academic.title.trim()} ${academic.fullName.trim()}`.trim()
    : '';
  const unit = [academic.faculty.trim(), academic.department.trim()].filter(Boolean).join(' · ');
  return [full, unit].filter(Boolean).join('  |  ');
}

function drawThesisBanner(
  book: A4DocumentEngine,
  tag: string,
  title: string,
  subtitleLines: string[],
  rightBadge?: string
) {
  const ctx = book.ctx;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const padX = 36;
  const maxTextW = CONTENT_W - padX * 2;

  ctx.font = `800 32px ${FONT_DISPLAY}`;
  const titleLines = wrapParagraphs(ctx, title, maxTextW, 2);

  ctx.font = `500 17px ${FONT_BODY}`;
  const wrappedSub: string[] = [];
  subtitleLines.filter(Boolean).forEach((s) => {
    wrappedSub.push(...wrapParagraphs(ctx, s, maxTextW, 2));
  });

  const bannerH = Math.max(
    158,
    30 + 26 + 12 + titleLines.length * 40 + (wrappedSub.length > 0 ? 10 + wrappedSub.length * 24 : 0) + 28
  );

  const grad = ctx.createLinearGradient(MARGIN, book.y, MARGIN + CONTENT_W, book.y + bannerH);
  grad.addColorStop(0, BRAND_DARK);
  grad.addColorStop(1, BRAND_MID);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, MARGIN, book.y, CONTENT_W, bannerH, 18);
  ctx.fill();

  // Top gold accent + tag
  ctx.fillStyle = BRAND_GOLD;
  ctx.fillRect(MARGIN + padX, book.y + 30, 44, 5);

  let badgeW = 0;
  if (rightBadge) {
    ctx.font = `700 14px ${FONT_BODY}`;
    const cleanBadge = truncateToWidth(ctx, rightBadge, 240);
    badgeW = ctx.measureText(cleanBadge).width + 24;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    drawRoundedRect(ctx, MARGIN + CONTENT_W - padX - badgeW, book.y + 20, badgeW, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#f8e1a9';
    ctx.fillText(cleanBadge, MARGIN + CONTENT_W - padX - badgeW + 12, book.y + 27);
  }

  ctx.font = `700 15px ${FONT_BODY}`;
  ctx.fillStyle = '#f8e1a9';
  const tagMaxW = maxTextW - 58 - (badgeW > 0 ? badgeW + 16 : 0);
  ctx.fillText(truncateToWidth(ctx, tag, tagMaxW), MARGIN + padX + 56, book.y + 24);

  let cy = book.y + 64;
  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  titleLines.forEach((line) => {
    ctx.fillText(line, MARGIN + padX, cy);
    cy += 40;
  });

  if (wrappedSub.length > 0) {
    cy += 8;
    ctx.font = `500 17px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    wrappedSub.forEach((line) => {
      ctx.fillText(line, MARGIN + padX, cy);
      cy += 24;
    });
  }

  book.y += bannerH + 26;
}

export async function downloadThesisBoardPdf(
  advisees: ThesisAdvisee[],
  academic: AcademicProfile,
  options?: { filterSummary?: string }
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();

  const todayStr = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const advisorLine = formatAdvisorLine(academic);
  const footerLeft = advisorLine
    ? `${advisorLine}  ·  ${todayStr}`
    : `K7AÜ Kampüs · Akademi Danışmanlık Raporu · ${todayStr}`;

  const book = new A4DocumentEngine(
    'Tez ve Bitirme Projesi Danışmanlık Raporu',
    footerLeft,
    todayStr,
    false
  );

  // First page starts with a full banner, so clear running header on page 1
  book.pages[0].ctx.fillStyle = PAPER_BG;
  book.pages[0].ctx.fillRect(36, 36, A4_W - 72, 110);
  book.y = CONTENT_TOP_FIRST;
  const subLines: string[] = [];
  if (advisorLine) subLines.push(`Danışman: ${advisorLine}`);
  if (options?.filterSummary) subLines.push(`Aktif Filtre: ${options.filterSummary}`);
  subLines.push(`Rapor Tarihi: ${todayStr}  ·  Listelenen Öğrenci: ${advisees.length}`);

  drawThesisBanner(
    book,
    'AKADEMİ DANIŞMANLIK RAPORU',
    'Tez ve Bitirme Projesi Takip Listesi',
    subLines,
    `${advisees.length} Öğrenci`
  );

  // ---- 6-Stage Summary Strip ----
  const stageCounts: Record<ThesisStage, number> = {
    oneri: 0,
    literatur: 0,
    veri: 0,
    yazim: 0,
    savunma: 0,
    tamamlandi: 0,
  };
  advisees.forEach((a) => {
    if (stageCounts[a.stage] !== undefined) stageCounts[a.stage] += 1;
  });

  const stripGap = 12;
  const stripCardW = (CONTENT_W - stripGap * 5) / 6;
  const stripCardH = 74;
  book.ensureSpace(stripCardH + 20);

  THESIS_STAGES.forEach((stage, idx) => {
    const x = MARGIN + idx * (stripCardW + stripGap);
    const palette = THESIS_STAGE_PDF_COLORS[stage.id];
    const c = book.ctx;
    c.textBaseline = 'top';

    c.fillStyle = stageCounts[stage.id] > 0 ? palette.bg : '#ffffff';
    c.strokeStyle = stageCounts[stage.id] > 0 ? palette.border : BORDER_SOFT;
    c.lineWidth = 1.5;
    drawRoundedRect(c, x, book.y, stripCardW, stripCardH, 12);
    c.fill();
    c.stroke();

    c.font = `800 26px ${FONT_DISPLAY}`;
    c.fillStyle = stageCounts[stage.id] > 0 ? palette.text : INK_SUBTLE;
    c.fillText(String(stageCounts[stage.id]), x + 16, book.y + 12);

    c.font = `700 13px ${FONT_BODY}`;
    c.fillStyle = INK_MUTED;
    c.fillText(truncateToWidth(c, stage.shortLabel, stripCardW - 28), x + 16, book.y + 46);
  });
  book.y += stripCardH + 24;

  // ---- Summary Table ----
  const colStudentW = 240;
  const colTitleW = 430;
  const colStageW = 150;
  const colLastW = 130;
  const colDueW = 130; // sum = 1080 = CONTENT_W

  const drawTableHeader = (continued = false) => {
    const c = book.ctx;
    c.textBaseline = 'top';
    const headerH = 44;
    c.fillStyle = BRAND_DARK;
    drawRoundedRect(c, MARGIN, book.y, CONTENT_W, headerH, 10);
    c.fill();

    c.font = `700 14px ${FONT_BODY}`;
    c.fillStyle = '#ffffff';
    c.fillText(continued ? 'ÖĞRENCİ / DÜZEY (devam)' : 'ÖĞRENCİ / DÜZEY', MARGIN + 14, book.y + 14);
    c.fillText('TEZ / BİTİRME BAŞLIĞI', MARGIN + colStudentW + 14, book.y + 14);
    c.fillText('AŞAMA', MARGIN + colStudentW + colTitleW + 14, book.y + 14);
    c.fillText('SON GÖRÜŞME', MARGIN + colStudentW + colTitleW + colStageW + 10, book.y + 14);
    c.fillText(
      'HEDEF TARİH',
      MARGIN + colStudentW + colTitleW + colStageW + colLastW + 10,
      book.y + 14
    );
    book.y += headerH + 6;
  };

  book.drawSectionTitle('Danışmanlık Durum Özeti', 120);
  drawTableHeader(false);

  if (advisees.length === 0) {
    book.drawParagraphBox(null, 'Bu görünümde kayıtlı danışmanlık öğrencisi bulunmamaktadır.');
  } else {
    advisees.forEach((item, idx) => {
      const stageMeta = THESIS_STAGES.find((s) => s.id === item.stage) || THESIS_STAGES[0];
      const stageColor = THESIS_STAGE_PDF_COLORS[item.stage];

      book.ctx.font = `700 16px ${FONT_BODY}`;
      const nameLines = wrapParagraphs(book.ctx, item.studentName, colStudentW - 24, 2);

      book.ctx.font = `500 15px ${FONT_BODY}`;
      const titleLines = wrapParagraphs(book.ctx, item.thesisTitle, colTitleW - 24, 4);

      const leftH = nameLines.length * 22 + 24;
      const midH = Math.max(1, titleLines.length) * 21;
      const rowH = Math.max(64, Math.max(leftH, midH) + 22);

      book.ensureSpace(rowH + 6, () => drawTableHeader(true));

      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = idx % 2 === 0 ? '#ffffff' : SURFACE_ALT;
      c.strokeStyle = BORDER_SOFT;
      c.lineWidth = 1.2;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, rowH, 10);
      c.fill();
      c.stroke();

      // Subtle vertical column separators
      const dividers = [
        MARGIN + colStudentW,
        MARGIN + colStudentW + colTitleW,
        MARGIN + colStudentW + colTitleW + colStageW,
        MARGIN + colStudentW + colTitleW + colStageW + colLastW,
      ];
      c.strokeStyle = 'rgba(230,226,214,0.8)';
      c.lineWidth = 1;
      dividers.forEach((dx) => {
        c.beginPath();
        c.moveTo(dx, book.y + 8);
        c.lineTo(dx, book.y + rowH - 8);
        c.stroke();
      });

      // Col 1: Student name + level + no
      c.font = `700 16px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      nameLines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + 14, book.y + 12 + lIdx * 22);
      });
      const subMeta = [THESIS_LEVEL_LABELS[item.level], item.studentNo ? `#${item.studentNo}` : '']
        .filter(Boolean)
        .join(' · ');
      c.font = `600 13px ${FONT_BODY}`;
      c.fillStyle = INK_SUBTLE;
      c.fillText(
        truncateToWidth(c, subMeta, colStudentW - 24),
        MARGIN + 14,
        book.y + 14 + nameLines.length * 22
      );

      // Col 2: Thesis title
      c.font = `500 15px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      titleLines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + colStudentW + 14, book.y + 12 + lIdx * 21);
      });

      // Col 3: Stage badge
      const badgeX = MARGIN + colStudentW + colTitleW + 10;
      const badgeW = colStageW - 20;
      const badgeY = book.y + Math.floor((rowH - 30) / 2);
      c.fillStyle = stageColor.bg;
      c.strokeStyle = stageColor.border;
      c.lineWidth = 1.2;
      drawRoundedRect(c, badgeX, badgeY, badgeW, 30, 8);
      c.fill();
      c.stroke();

      c.font = `700 13px ${FONT_BODY}`;
      c.fillStyle = stageColor.text;
      const stageTxt = truncateToWidth(c, stageMeta.shortLabel, badgeW - 12);
      const stW = c.measureText(stageTxt).width;
      c.fillText(stageTxt, badgeX + (badgeW - stW) / 2, badgeY + 7);

      // Col 4: Last meeting
      c.font = `600 14px ${FONT_BODY}`;
      c.fillStyle = INK_MUTED;
      const lastStr = truncateToWidth(c, formatIsoDateTr(item.lastMeetingDate), colLastW - 18);
      c.fillText(
        lastStr,
        MARGIN + colStudentW + colTitleW + colStageW + 10,
        book.y + Math.floor((rowH - 18) / 2)
      );

      // Col 5: Next deadline
      c.font = `700 14px ${FONT_BODY}`;
      c.fillStyle = item.nextDeadline && item.stage !== 'tamamlandi' ? BRAND_ACCENT : INK_MUTED;
      const dueStr = truncateToWidth(c, formatIsoDateTr(item.nextDeadline), colDueW - 18);
      c.fillText(
        dueStr,
        MARGIN + colStudentW + colTitleW + colStageW + colLastW + 10,
        book.y + Math.floor((rowH - 18) / 2)
      );

      book.y += rowH + 6;
    });
  }

  // ---- Detailed Meeting & Revision Notes per Student ----
  const withNotes = advisees.filter((a) => a.notes.length > 0);
  if (withNotes.length > 0) {
    book.drawSectionTitle('Görüşme ve Revizyon Notları', 140);

    withNotes.forEach((student) => {
      const stageMeta = THESIS_STAGES.find((s) => s.id === student.stage) || THESIS_STAGES[0];
      const stageColor = THESIS_STAGE_PDF_COLORS[student.stage];

      // Student sub-header bar (never orphaned from first note)
      book.ctx.font = `500 15px ${FONT_BODY}`;
      const titleLines = wrapParagraphs(book.ctx, student.thesisTitle, CONTENT_W - 44, 2);
      const subHeadH = 44 + titleLines.length * 21 + 14;
      book.ensureSpace(subHeadH + 86);

      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = SURFACE_ALT;
      c.strokeStyle = BORDER_SOFT;
      c.lineWidth = 1.5;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, subHeadH, 12);
      c.fill();
      c.stroke();

      c.fillStyle = BRAND_MID;
      drawRoundedRect(c, MARGIN, book.y, 7, subHeadH, 4);
      c.fill();

      // Right stage pill inside student header
      c.font = `700 13px ${FONT_BODY}`;
      const stLabel = stageMeta.label;
      const stPillW = Math.min(200, c.measureText(stLabel).width + 24);
      c.fillStyle = stageColor.bg;
      c.strokeStyle = stageColor.border;
      c.lineWidth = 1.2;
      drawRoundedRect(c, A4_W - MARGIN - 16 - stPillW, book.y + 12, stPillW, 26, 8);
      c.fill();
      c.stroke();
      c.fillStyle = stageColor.text;
      const stFit = truncateToWidth(c, stLabel, stPillW - 14);
      c.fillText(stFit, A4_W - MARGIN - 16 - stPillW + (stPillW - c.measureText(stFit).width) / 2, book.y + 18);

      const headerTitle = `${student.studentName}${student.studentNo ? ` (#${student.studentNo})` : ''}  ·  ${THESIS_LEVEL_LABELS[student.level]}`;
      c.font = `800 18px ${FONT_DISPLAY}`;
      c.fillStyle = INK_DARK;
      c.fillText(
        truncateToWidth(c, headerTitle, CONTENT_W - stPillW - 56),
        MARGIN + 22,
        book.y + 13
      );

      c.font = `500 15px ${FONT_BODY}`;
      c.fillStyle = INK_MUTED;
      titleLines.forEach((line, lIdx) => {
        c.fillText(line, MARGIN + 22, book.y + 42 + lIdx * 21);
      });

      book.y += subHeadH + 8;

      student.notes.forEach((note) => {
        const noteMaxW = CONTENT_W - 44;
        book.ctx.font = `500 16px ${FONT_BODY}`;
        const sumLines = wrapParagraphs(book.ctx, note.summary, noteMaxW);
        book.ctx.font = `600 15px ${FONT_BODY}`;
        const nextLines = note.nextStep.trim()
          ? wrapParagraphs(book.ctx, `Sonraki adım: ${note.nextStep.trim()}`, noteMaxW)
          : [];

        const noteH =
          14 +
          24 +
          sumLines.length * 23 +
          (nextLines.length > 0 ? 8 + nextLines.length * 21 : 0) +
          14;

        book.ensureSpace(noteH + 8);
        const nc = book.ctx;
        nc.textBaseline = 'top';
        nc.fillStyle = '#ffffff';
        nc.strokeStyle = BORDER_SOFT;
        nc.lineWidth = 1.2;
        drawRoundedRect(nc, MARGIN + 14, book.y, CONTENT_W - 14, noteH, 10);
        nc.fill();
        nc.stroke();

        nc.font = `700 13px ${FONT_BODY}`;
        nc.fillStyle = BRAND_ACCENT;
        nc.fillText(formatIsoDateTr(note.date), MARGIN + 30, book.y + 13);

        let ny = book.y + 37;
        nc.font = `500 16px ${FONT_BODY}`;
        nc.fillStyle = INK_DARK;
        sumLines.forEach((line) => {
          nc.fillText(line, MARGIN + 30, ny);
          ny += 23;
        });

        if (nextLines.length > 0) {
          ny += 6;
          nc.font = `600 15px ${FONT_BODY}`;
          nc.fillStyle = BRAND_MID;
          nextLines.forEach((line) => {
            nc.fillText(line, MARGIN + 30, ny);
            ny += 21;
          });
        }

        book.y += noteH + 8;
      });

      book.y += 10;
    });
  }

  const pdf = book.toPdf();
  const safeFilter = options?.filterSummary
    ? slugifyFileName(options.filterSummary, 'danismanlik-raporu')
    : 'tum-liste';
  return savePdfToDevice(
    pdf,
    `danismanlik-tez-${safeFilter}.pdf`,
    'Tez ve Bitirme Projesi Danışmanlık Raporu',
    `${advisees.length} öğrenci danışmanlık takip raporu`
  );
}

export async function downloadSingleThesisPdf(
  advisee: ThesisAdvisee,
  academic: AcademicProfile
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();

  const todayStr = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const advisorLine = formatAdvisorLine(academic);
  const footerLeft = advisorLine
    ? `${advisorLine}  ·  ${todayStr}`
    : `K7AÜ Kampüs · Tez Danışmanlık Föyü · ${todayStr}`;

  const book = new A4DocumentEngine(
    `${advisee.studentName} · Tez Danışmanlık Föyü`,
    footerLeft,
    THESIS_LEVEL_LABELS[advisee.level],
    false
  );
  book.pages[0].ctx.fillStyle = PAPER_BG;
  book.pages[0].ctx.fillRect(36, 36, A4_W - 72, 110);
  book.y = CONTENT_TOP_FIRST;

  const subLines: string[] = [];
  const studentMeta = [
    THESIS_LEVEL_LABELS[advisee.level],
    advisee.studentNo ? `Öğrenci No: ${advisee.studentNo}` : '',
    advisee.contactInfo ? `İletişim: ${advisee.contactInfo}` : '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  if (studentMeta) subLines.push(studentMeta);
  if (advisorLine) subLines.push(`Danışman: ${advisorLine}`);

  const activeStageMeta = THESIS_STAGES.find((s) => s.id === advisee.stage) || THESIS_STAGES[0];

  drawThesisBanner(
    book,
    'TEZ / BİTİRME PROJESİ DANIŞMANLIK FÖYÜ',
    advisee.studentName,
    subLines,
    activeStageMeta.shortLabel
  );

  // ---- 6-Step Visual Progress Bar ----
  const activeStageIdx = Math.max(
    0,
    THESIS_STAGES.findIndex((s) => s.id === advisee.stage)
  );
  const stepGap = 10;
  const stepW = (CONTENT_W - stepGap * 5) / 6;
  const stepH = 56;
  book.ensureSpace(stepH + 22);

  THESIS_STAGES.forEach((stage, idx) => {
    const x = MARGIN + idx * (stepW + stepGap);
    const isCompleted = idx < activeStageIdx;
    const isCurrent = idx === activeStageIdx;
    const c = book.ctx;
    c.textBaseline = 'top';

    c.fillStyle = isCurrent ? BRAND_DARK : isCompleted ? '#ecfdf5' : '#ffffff';
    c.strokeStyle = isCurrent ? BRAND_DARK : isCompleted ? '#a7f3d0' : BORDER_SOFT;
    c.lineWidth = isCurrent ? 2 : 1.5;
    drawRoundedRect(c, x, book.y, stepW, stepH, 10);
    c.fill();
    c.stroke();

    c.font = `700 12px ${FONT_BODY}`;
    c.fillStyle = isCurrent ? '#f8e1a9' : isCompleted ? '#047857' : INK_SUBTLE;
    c.fillText(`${idx + 1}. AŞAMA`, x + 12, book.y + 10);

    c.font = `700 14px ${FONT_DISPLAY}`;
    c.fillStyle = isCurrent ? '#ffffff' : isCompleted ? '#065f46' : INK_MUTED;
    c.fillText(truncateToWidth(c, stage.shortLabel, stepW - 22), x + 12, book.y + 29);
  });
  book.y += stepH + 22;

  // ---- Thesis Title & Key Dates Card ----
  book.drawParagraphBox('Tez / Bitirme Projesi Başlığı', advisee.thesisTitle, '#ffffff');

  const metaItems: Array<{ label: string; value: string }> = [
    { label: 'MEVCUT AŞAMA', value: activeStageMeta.label },
    { label: 'SON GÖRÜŞME TARİHİ', value: formatIsoDateTr(advisee.lastMeetingDate) },
    { label: 'SONRAKİ HEDEF / TESLİM', value: formatIsoDateTr(advisee.nextDeadline) },
  ];
  const metaGap = 14;
  const metaCardW = (CONTENT_W - metaGap * 2) / 3;
  const metaCardH = 74;
  book.ensureSpace(metaCardH + 20);

  metaItems.forEach((item, idx) => {
    const x = MARGIN + idx * (metaCardW + metaGap);
    const c = book.ctx;
    c.textBaseline = 'top';
    c.fillStyle = SURFACE_ALT;
    c.strokeStyle = BORDER_SOFT;
    c.lineWidth = 1.5;
    drawRoundedRect(c, x, book.y, metaCardW, metaCardH, 12);
    c.fill();
    c.stroke();

    c.font = `700 12px ${FONT_BODY}`;
    c.fillStyle = BRAND_ACCENT;
    c.fillText(truncateToWidth(c, item.label, metaCardW - 28), x + 16, book.y + 14);

    c.font = `700 18px ${FONT_DISPLAY}`;
    c.fillStyle = INK_DARK;
    c.fillText(truncateToWidth(c, item.value, metaCardW - 28), x + 16, book.y + 38);
  });
  book.y += metaCardH + 24;

  // ---- Meeting & Revision Log ----
  book.drawSectionTitle(`Görüşme ve Revizyon Kayıtları (${advisee.notes.length})`, 110);

  if (advisee.notes.length === 0) {
    book.drawParagraphBox(
      null,
      'Henüz sistemde kayıtlı görüşme notu bulunmamaktadır. Aşağıdaki alanı yazılı görüşme notları için kullanabilirsiniz.',
      SURFACE_ALT
    );
  } else {
    advisee.notes.forEach((note, idx) => {
      const noteMaxW = CONTENT_W - 44;
      book.ctx.font = `500 17px ${FONT_BODY}`;
      const sumLines = wrapParagraphs(book.ctx, note.summary, noteMaxW);
      book.ctx.font = `600 16px ${FONT_BODY}`;
      const nextLines = note.nextStep.trim()
        ? wrapParagraphs(book.ctx, `Sonraki adım: ${note.nextStep.trim()}`, noteMaxW)
        : [];

      const noteH =
        16 +
        26 +
        sumLines.length * 25 +
        (nextLines.length > 0 ? 10 + nextLines.length * 23 : 0) +
        16;

      book.ensureSpace(noteH + 12);
      const c = book.ctx;
      c.textBaseline = 'top';
      c.fillStyle = '#ffffff';
      c.strokeStyle = BORDER_SOFT;
      c.lineWidth = 1.5;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, noteH, 12);
      c.fill();
      c.stroke();

      c.font = `700 14px ${FONT_BODY}`;
      c.fillStyle = BRAND_ACCENT;
      c.fillText(
        `#${advisee.notes.length - idx}  ·  ${formatIsoDateTr(note.date)}`,
        MARGIN + 22,
        book.y + 15
      );

      let ny = book.y + 42;
      c.font = `500 17px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      sumLines.forEach((line) => {
        c.fillText(line, MARGIN + 22, ny);
        ny += 25;
      });

      if (nextLines.length > 0) {
        ny += 8;
        c.font = `600 16px ${FONT_BODY}`;
        c.fillStyle = BRAND_MID;
        nextLines.forEach((line) => {
          c.fillText(line, MARGIN + 22, ny);
          ny += 23;
        });
      }

      book.y += noteH + 12;
    });
  }

  // ---- Signature / Follow-up Block (for printed archive use) ----
  const sigBoxH = 112;
  book.ensureSpace(sigBoxH + 16);
  const sc = book.ctx;
  sc.textBaseline = 'top';
  sc.fillStyle = SURFACE_ALT;
  sc.strokeStyle = BORDER_SOFT;
  sc.lineWidth = 1.5;
  drawRoundedRect(sc, MARGIN, book.y + 8, CONTENT_W, sigBoxH, 12);
  sc.fill();
  sc.stroke();

  const halfW = CONTENT_W / 2;
  sc.strokeStyle = BORDER_SOFT;
  sc.lineWidth = 1;
  sc.beginPath();
  sc.moveTo(MARGIN + halfW, book.y + 22);
  sc.lineTo(MARGIN + halfW, book.y + sigBoxH - 6);
  sc.stroke();

  sc.font = `700 13px ${FONT_BODY}`;
  sc.fillStyle = INK_SUBTLE;
  sc.fillText('ÖĞRENCİ İMZA / TARİH', MARGIN + 24, book.y + 22);
  sc.fillText('DANIŞMAN İMZA / TARİH', MARGIN + halfW + 24, book.y + 22);

  sc.font = `600 16px ${FONT_BODY}`;
  sc.fillStyle = INK_DARK;
  sc.fillText(truncateToWidth(sc, advisee.studentName, halfW - 48), MARGIN + 24, book.y + 46);
  const advName = academic.fullName.trim()
    ? `${academic.title.trim()} ${academic.fullName.trim()}`.trim()
    : 'Tez Danışmanı';
  sc.fillText(truncateToWidth(sc, advName, halfW - 48), MARGIN + halfW + 24, book.y + 46);

  const pdf = book.toPdf();
  const safeStudent = slugifyFileName(advisee.studentName, 'tez-foyu');
  return savePdfToDevice(
    pdf,
    `tez-danismanlik-${safeStudent}.pdf`,
    `${advisee.studentName} - Tez Danışmanlık Föyü`,
    `${advisee.studentName} · ${advisee.thesisTitle}`
  );
}

/* ============================================================================
 * 6. PROJE GRUPLARI VE SUNUM SIRASI A4 PDF
 * ========================================================================== */

export async function downloadGroupResultPdf(
  state: AcademyGroupState,
  academic: AcademicProfile
): Promise<{ success: boolean; message: string }> {
  await waitForFonts();

  const isGroups = state.mode === 'groups';
  const titleText = state.title.trim() || (isGroups ? 'Proje Grupları' : 'Sunum Sırası');
  const todayStr = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const totalStudents = isGroups
    ? state.groups.reduce((acc, g) => acc + g.members.length, 0)
    : state.orderList.length;

  const badgeText = isGroups
    ? `${state.groups.length} Grup · ${totalStudents} Öğrenci`
    : `${totalStudents} Öğrenci`;

  const advisorLine = formatAdvisorLine(academic);
  const footerLeft = advisorLine
    ? `${advisorLine}  ·  ${todayStr}`
    : `K7AÜ Kampüs · Akademi · ${todayStr}`;

  const book = new A4DocumentEngine(
    titleText,
    footerLeft,
    isGroups ? 'Proje Grupları' : 'Sunum Sırası',
    false
  );
  book.pages[0].ctx.fillStyle = PAPER_BG;
  book.pages[0].ctx.fillRect(36, 36, A4_W - 72, 110);
  book.y = CONTENT_TOP_FIRST;

  const subLines: string[] = [];
  if (advisorLine) subLines.push(advisorLine);
  if (!isGroups && state.useTimeSlots && state.orderList.some((s) => s.timeLabel)) {
    subLines.push(
      `Başlangıç: ${state.startTime}  ·  Kişi Başı Süre: ${state.slotMinutes} dk  ·  Tarih: ${todayStr}`
    );
  } else {
    subLines.push(`Oluşturulma Tarihi: ${todayStr}`);
  }

  drawThesisBanner(
    book,
    isGroups ? 'RASTGELE PROJE GRUPLARI' : 'SUNUM SIRALAMASI VE TAKVİMİ',
    titleText,
    subLines,
    badgeText
  );

  if (isGroups) {
    if (state.groups.length === 0) {
      book.drawParagraphBox(null, 'Oluşturulmuş proje grubu bulunmamaktadır.');
    } else {
      const gap = 20;
      const cardW = (CONTENT_W - gap) / 2;
      const maxPageCardH = CONTENT_BOTTOM - CONTENT_TOP_RUNNING - 20;

      const measureGroupCard = (group: AcademyGroupState['groups'][number]) => {
        const ctx = book.ctx;
        ctx.font = `600 15px ${FONT_BODY}`;
        const topicLines = group.topic.trim()
          ? wrapParagraphs(ctx, `Konu: ${group.topic.trim()}`, cardW - 40, 3)
          : [];

        ctx.font = `600 17px ${FONT_BODY}`;
        const memberBlocks = group.members.map((m) => wrapParagraphs(ctx, m, cardW - 68, 2));
        const membersH = memberBlocks.reduce((acc, lines) => acc + lines.length * 24 + 10, 0);
        const topicH = topicLines.length > 0 ? topicLines.length * 21 + 22 : 0;
        const totalH = 54 + topicH + Math.max(36, membersH) + 18;
        return { topicLines, memberBlocks, totalH };
      };

      const drawSingleGroupCard = (
        group: AcademyGroupState['groups'][number],
        x: number,
        y: number,
        w: number,
        h: number,
        measured: ReturnType<typeof measureGroupCard>
      ) => {
        const c = book.ctx;
        c.textBaseline = 'top';
        c.fillStyle = '#ffffff';
        c.strokeStyle = BORDER_SOFT;
        c.lineWidth = 1.6;
        drawRoundedRect(c, x, y, w, h, 14);
        c.fill();
        c.stroke();

        // Group header band
        c.fillStyle = SURFACE_ALT;
        drawRoundedRect(c, x + 2, y + 2, w - 4, 48, 12);
        c.fill();

        const countTxt = `${group.members.length} kişi`;
        c.font = `700 14px ${FONT_BODY}`;
        c.fillStyle = BRAND_ACCENT;
        const cw = c.measureText(countTxt).width;
        c.fillText(countTxt, x + w - 18 - cw, y + 17);

        c.font = `800 19px ${FONT_DISPLAY}`;
        c.fillStyle = BRAND_DARK;
        c.fillText(truncateToWidth(c, group.name, w - 36 - cw - 12), x + 18, y + 15);

        let cy = y + 58;

        if (measured.topicLines.length > 0) {
          const tbH = measured.topicLines.length * 21 + 12;
          c.fillStyle = '#fdf8ef';
          c.strokeStyle = '#efe3c6';
          c.lineWidth = 1;
          drawRoundedRect(c, x + 14, cy, w - 28, tbH, 8);
          c.fill();
          c.stroke();

          c.font = `600 15px ${FONT_BODY}`;
          c.fillStyle = '#78350f';
          measured.topicLines.forEach((line, lIdx) => {
            c.fillText(line, x + 22, cy + 7 + lIdx * 21);
          });
          cy += tbH + 10;
        }

        group.members.forEach((_, mIdx) => {
          const lines = measured.memberBlocks[mIdx] || [];
          c.font = `700 14px ${FONT_BODY}`;
          c.fillStyle = INK_SUBTLE;
          c.fillText(`${mIdx + 1}.`, x + 18, cy + 2);

          c.font = `600 17px ${FONT_BODY}`;
          c.fillStyle = INK_DARK;
          lines.forEach((line, lIdx) => {
            c.fillText(line, x + 48, cy + lIdx * 24);
          });
          cy += lines.length * 24 + 10;
        });
      };

      for (let i = 0; i < state.groups.length; i += 2) {
        const leftGroup = state.groups[i];
        const rightGroup = state.groups[i + 1];

        const leftM = measureGroupCard(leftGroup);
        const rightM = rightGroup ? measureGroupCard(rightGroup) : null;
        const pairH = Math.max(leftM.totalH, rightM?.totalH || 0);

        if (pairH <= maxPageCardH) {
          book.ensureSpace(pairH + 18);
          drawSingleGroupCard(leftGroup, MARGIN, book.y, cardW, pairH, leftM);
          if (rightGroup && rightM) {
            drawSingleGroupCard(rightGroup, MARGIN + cardW + gap, book.y, cardW, pairH, rightM);
          }
          book.y += pairH + 18;
        } else {
          // Very large group fallback: paginate cleanly full-width so no member is ever clipped
          const targets = rightGroup ? [leftGroup, rightGroup] : [leftGroup];
          targets.forEach((grp) => {
            book.drawSectionTitle(
              `${grp.name} (${grp.members.length} kişi)${grp.topic.trim() ? ` — ${grp.topic.trim()}` : ''}`,
              80
            );
            grp.members.forEach((member, mIdx) => {
              book.ensureSpace(40);
              const c = book.ctx;
              c.textBaseline = 'top';
              c.fillStyle = mIdx % 2 === 0 ? '#ffffff' : SURFACE_ALT;
              c.strokeStyle = BORDER_SOFT;
              c.lineWidth = 1;
              drawRoundedRect(c, MARGIN, book.y, CONTENT_W, 36, 8);
              c.fill();
              c.stroke();

              c.font = `700 15px ${FONT_BODY}`;
              c.fillStyle = INK_SUBTLE;
              c.fillText(`${mIdx + 1}.`, MARGIN + 16, book.y + 9);

              c.font = `600 17px ${FONT_BODY}`;
              c.fillStyle = INK_DARK;
              c.fillText(truncateToWidth(c, member, CONTENT_W - 76), MARGIN + 52, book.y + 8);
              book.y += 42;
            });
            book.y += 10;
          });
        }
      }
    }
  } else {
    // Presentation Order multi-page table with repeated headers
    const hasTime = state.orderList.some((s) => s.timeLabel.trim().length > 0);
    const colOrderW = 76;
    const colTimeW = hasTime ? 210 : 0;
    const colSignW = hasTime ? 230 : 280;
    const colNameW = CONTENT_W - colOrderW - colTimeW - colSignW; // sum = 1080 = CONTENT_W

    const drawOrderHeader = (continued = false) => {
      const c = book.ctx;
      c.textBaseline = 'top';
      const headerH = 44;
      c.fillStyle = BRAND_DARK;
      drawRoundedRect(c, MARGIN, book.y, CONTENT_W, headerH, 10);
      c.fill();

      c.font = `700 14px ${FONT_BODY}`;
      c.fillStyle = '#ffffff';
      const ordLbl = 'SIRA';
      c.fillText(ordLbl, MARGIN + (colOrderW - c.measureText(ordLbl).width) / 2, book.y + 14);
      c.fillText(
        continued ? 'ÖĞRENCİ ADI SOYADI (devam)' : 'ÖĞRENCİ ADI SOYADI',
        MARGIN + colOrderW + 16,
        book.y + 14
      );
      if (hasTime) {
        c.fillText('SAAT ARALIĞI', MARGIN + colOrderW + colNameW + 16, book.y + 14);
      }
      c.fillText(
        'İMZA / DEĞERLENDİRME',
        MARGIN + colOrderW + colNameW + colTimeW + 16,
        book.y + 14
      );
      book.y += headerH + 6;
    };

    if (state.orderList.length === 0) {
      book.drawParagraphBox(null, 'Oluşturulmuş sunum sırası bulunmamaktadır.');
    } else {
      drawOrderHeader(false);
      state.orderList.forEach((slot, idx) => {
        book.ctx.font = `700 18px ${FONT_BODY}`;
        const nameLines = wrapParagraphs(book.ctx, slot.student, colNameW - 28, 2);
        const rowH = Math.max(50, nameLines.length * 24 + 22);

        book.ensureSpace(rowH + 6, () => drawOrderHeader(true));

        const c = book.ctx;
        c.textBaseline = 'top';
        c.fillStyle = idx % 2 === 0 ? '#ffffff' : SURFACE_ALT;
        c.strokeStyle = BORDER_SOFT;
        c.lineWidth = 1.2;
        drawRoundedRect(c, MARGIN, book.y, CONTENT_W, rowH, 10);
        c.fill();
        c.stroke();

        // Column dividers
        c.strokeStyle = 'rgba(230,226,214,0.85)';
        c.lineWidth = 1;
        const divXs = hasTime
          ? [MARGIN + colOrderW, MARGIN + colOrderW + colNameW, MARGIN + colOrderW + colNameW + colTimeW]
          : [MARGIN + colOrderW, MARGIN + colOrderW + colNameW];
        divXs.forEach((dx) => {
          c.beginPath();
          c.moveTo(dx, book.y + 6);
          c.lineTo(dx, book.y + rowH - 6);
          c.stroke();
        });

        // Order badge
        const badgeSize = 32;
        const bx = MARGIN + (colOrderW - badgeSize) / 2;
        const by = book.y + Math.floor((rowH - badgeSize) / 2);
        c.fillStyle = BRAND_DARK;
        drawRoundedRect(c, bx, by, badgeSize, badgeSize, 8);
        c.fill();
        c.font = `800 15px ${FONT_DISPLAY}`;
        c.fillStyle = '#ffffff';
        const ordStr = String(slot.order);
        c.fillText(ordStr, bx + (badgeSize - c.measureText(ordStr).width) / 2, by + 8);

        // Student name
        c.font = `700 18px ${FONT_BODY}`;
        c.fillStyle = INK_DARK;
        const textBlockH = nameLines.length * 24;
        const startTextY = book.y + Math.floor((rowH - textBlockH) / 2);
        nameLines.forEach((line, lIdx) => {
          c.fillText(line, MARGIN + colOrderW + 16, startTextY + lIdx * 24);
        });

        // Time slot
        if (hasTime && slot.timeLabel) {
          c.font = `700 16px ${FONT_BODY}`;
          c.fillStyle = '#0f766e';
          c.fillText(
            truncateToWidth(c, slot.timeLabel, colTimeW - 24),
            MARGIN + colOrderW + colNameW + 16,
            book.y + Math.floor((rowH - 18) / 2)
          );
        }

        book.y += rowH + 6;
      });
    }
  }

  const pdf = book.toPdf();
  const safeName = slugifyFileName(titleText, isGroups ? 'proje-gruplari' : 'sunum-sirasi');
  return savePdfToDevice(
    pdf,
    `${safeName}.pdf`,
    titleText,
    `${titleText} (${badgeText})`
  );
}

