/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Akademik Özgeçmiş (CV) Çok Sayfalı A4 PDF ve Yüksek Çözünürlüklü PNG Üretici
 *
 * 3 kurumsal şablon (Klasik Akademik, Modern İki Sütunlu, Kurumsal Editoryal),
 * 4 renk paleti, TR/EN başlık desteği, piksel tabanlı satır sarma, yetim başlık koruması
 * ve çok sayfalı A4 sayfalama ile tam WYSIWYG çıktı üretir.
 */

import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveImageBlobToDevice } from './downloadImage';
import {
  AcademicCvData,
  AcademicProfile,
  CvLanguageMode,
  OFFICE_THEME_PALETTES,
  ResolvedCvIdentity,
  resolveEffectiveCvIdentity,
} from './academyStorage';

const A4_W = 1240;
const A4_H = 1754;
const MARGIN = 78;
const FOOTER_Y = A4_H - 76;
const CONTENT_BOTTOM = FOOTER_Y - 28;

const FONT_DISPLAY = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const FONT_BODY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

const INK_DARK = '#1c1917';
const INK_BODY = '#292524';
const INK_MUTED = '#57534e';
const INK_SUBTLE = '#78716c';
const RULE_LIGHT = '#e5e0d5';

interface CvLabels {
  docSubtitle: string;
  summary: string;
  researchAreas: string;
  education: string;
  experience: string;
  publications: string;
  projects: string;
  courses: string;
  languages: string;
  awards: string;
  skills: string;
  links: string;
  contact: string;
  thesisPrefix: string;
  emptyNotice: string;
  pageOf: (page: number, total: number) => string;
}

const LABELS_BY_LANG: Record<CvLanguageMode, CvLabels> = {
  tr: {
    docSubtitle: 'AKADEMİK ÖZGEÇMİŞ',
    summary: 'AKADEMİK ÖZET',
    researchAreas: 'ÇALIŞMA VE ARAŞTIRMA ALANLARI',
    education: 'EĞİTİM BİLGİLERİ',
    experience: 'AKADEMİK VE İDARİ GÖREVLER',
    publications: 'SEÇİLMİŞ YAYINLAR',
    projects: 'ARAŞTIRMA PROJELERİ',
    courses: 'VERİLEN DERSLER',
    languages: 'YABANCI DİLLER',
    awards: 'ÖDÜLLER VE ÜYELİKLER',
    skills: 'TEKNİK YETKİNLİKLER VE ARAÇLAR',
    links: 'AKADEMİK PROFİLLER',
    contact: 'İLETİŞİM',
    thesisPrefix: 'Tez:',
    emptyNotice: 'Özgeçmiş bölümlerini sol panelden doldurdukça A4 önizleme anında güncellenir.',
    pageOf: (p, t) => `Sayfa ${p} / ${t}`,
  },
  en: {
    docSubtitle: 'CURRICULUM VITAE',
    summary: 'ACADEMIC PROFILE',
    researchAreas: 'RESEARCH INTERESTS',
    education: 'EDUCATION',
    experience: 'ACADEMIC & ADMINISTRATIVE APPOINTMENTS',
    publications: 'SELECTED PUBLICATIONS',
    projects: 'RESEARCH PROJECTS',
    courses: 'TEACHING EXPERIENCE',
    languages: 'LANGUAGES',
    awards: 'HONORS, AWARDS & MEMBERSHIPS',
    skills: 'SKILLS & METHODOLOGIES',
    links: 'ACADEMIC PROFILES',
    contact: 'CONTACT',
    thesisPrefix: 'Thesis:',
    emptyNotice: 'Fill in the sections on the left panel to populate your live A4 CV preview.',
    pageOf: (p, t) => `Page ${p} / ${t}`,
  },
};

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
    .slice(0, 44);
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

function drawRoundedSquarePhoto(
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
  ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
  ctx.restore();

  if (borderWidth > 0) {
    ctx.save();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    drawRoundedRect(ctx, x, y, size, size, radius);
    ctx.stroke();
    ctx.restore();
  }
}

function truncateToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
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

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const normalized = text.replace(/\r\n/g, '\n');
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const paragraph = paragraphs[pIdx].trim();
    if (!paragraph) {
      if (pIdx > 0 && pIdx < paragraphs.length - 1) {
        lines.push('');
      }
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // Handle extra-long unbroken tokens (e.g. long URLs or DOIs)
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number
): number {
  let cursor = y;
  for (const line of lines) {
    if (line) {
      ctx.fillText(line, x, cursor);
    }
    cursor += lineHeight;
  }
  return cursor;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AK';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR');
}

function createBlankPage(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D bağlamı oluşturulamadı.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_W, A4_H);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  return { canvas, ctx };
}

class CvPageWriter {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = 0;
  readonly isSidebar: boolean;
  readonly bodyX: number;
  readonly bodyW: number;
  readonly sidebarW = 368;
  readonly palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES];
  readonly identity: ResolvedCvIdentity;
  readonly labels: CvLabels;

  constructor(
    cv: AcademicCvData,
    identity: ResolvedCvIdentity,
    labels: CvLabels
  ) {
    this.isSidebar = cv.layoutStyle === 'sidebar';
    this.palette = OFFICE_THEME_PALETTES[cv.theme] || OFFICE_THEME_PALETTES.burgundy;
    this.identity = identity;
    this.labels = labels;
    this.bodyX = this.isSidebar ? this.sidebarW + 52 : MARGIN;
    this.bodyW = this.isSidebar ? A4_W - this.bodyX - MARGIN : A4_W - MARGIN * 2;
  }

  startFirstPage(): CanvasRenderingContext2D {
    const { canvas, ctx } = createBlankPage();
    this.pages.push(canvas);
    this.ctx = ctx;
    this.y = MARGIN;
    return ctx;
  }

  addContinuationPage(): CanvasRenderingContext2D {
    const { canvas, ctx } = createBlankPage();
    this.pages.push(canvas);
    this.ctx = ctx;

    if (this.isSidebar) {
      // Subtle matching left architectural column on continuation pages
      ctx.fillStyle = this.palette.softBg;
      ctx.fillRect(0, 0, this.sidebarW, A4_H);
      ctx.fillStyle = this.palette.primary;
      ctx.fillRect(0, 0, this.sidebarW, 10);
      ctx.strokeStyle = this.palette.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.sidebarW, 0);
      ctx.lineTo(this.sidebarW, A4_H);
      ctx.stroke();

      // Quiet identity reminder inside left column top
      ctx.fillStyle = this.palette.primary;
      ctx.font = `700 13px ${FONT_BODY}`;
      ctx.fillText(
        truncateToWidth(ctx, this.labels.docSubtitle, this.sidebarW - 64),
        32,
        46
      );
      ctx.fillStyle = INK_DARK;
      ctx.font = `700 19px ${FONT_DISPLAY}`;
      const nameLines = wrapTextLines(
        ctx,
        `${this.identity.title} ${this.identity.fullName}`.trim(),
        this.sidebarW - 64
      );
      let sy = drawLines(ctx, nameLines, 32, 72, 26);
      if (this.identity.department) {
        ctx.fillStyle = INK_MUTED;
        ctx.font = `500 14px ${FONT_BODY}`;
        const deptLines = wrapTextLines(ctx, this.identity.department, this.sidebarW - 64);
        sy = drawLines(ctx, deptLines, 32, sy + 6, 20);
      }
      if (this.identity.email) {
        ctx.fillStyle = INK_SUBTLE;
        ctx.font = `500 13px ${FONT_BODY}`;
        ctx.fillText(truncateToWidth(ctx, this.identity.email, this.sidebarW - 64), 32, sy + 12);
      }

      // Running top accent bar on right column
      ctx.fillStyle = this.palette.primary;
      ctx.fillRect(this.bodyX, 46, 44, 4);
      ctx.fillStyle = INK_SUBTLE;
      ctx.font = `600 13px ${FONT_BODY}`;
      ctx.fillText(
        truncateToWidth(
          ctx,
          `${this.identity.title} ${this.identity.fullName} · ${this.labels.docSubtitle}`,
          this.bodyW - 60
        ),
        this.bodyX + 56,
        41
      );
      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.bodyX, 74);
      ctx.lineTo(this.bodyX + this.bodyW, 74);
      ctx.stroke();
      this.y = 104;
    } else {
      // Classic / Editorial running header
      ctx.fillStyle = this.palette.primary;
      ctx.fillRect(0, 0, A4_W, 8);

      ctx.fillStyle = this.palette.primary;
      ctx.font = `700 14px ${FONT_DISPLAY}`;
      ctx.fillText(
        truncateToWidth(
          ctx,
          `${this.identity.title} ${this.identity.fullName}`.trim(),
          this.bodyW * 0.62
        ),
        this.bodyX,
        44
      );

      ctx.save();
      ctx.textAlign = 'right';
      ctx.fillStyle = INK_SUBTLE;
      ctx.font = `600 13px ${FONT_BODY}`;
      ctx.fillText(this.labels.docSubtitle, this.bodyX + this.bodyW, 45);
      ctx.restore();

      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.bodyX, 74);
      ctx.lineTo(this.bodyX + this.bodyW, 74);
      ctx.stroke();

      this.y = 104;
    }

    return ctx;
  }

  ensureSpace(requiredHeight: number): void {
    if (this.y + requiredHeight > CONTENT_BOTTOM) {
      this.addContinuationPage();
    }
  }

  /**
   * Draws a crisp section heading with orphan protection (guarantees room for first item below).
   */
  drawSectionHeader(title: string, minFirstBlockHeight = 86): void {
    const headerHeight = 42;
    this.ensureSpace(headerHeight + minFirstBlockHeight);

    const ctx = this.ctx;
    ctx.fillStyle = this.palette.primary;
    ctx.font = `800 16px ${FONT_DISPLAY}`;
    ctx.fillText(title, this.bodyX, this.y);

    // Accent short bar + subtle full hairline rule
    const ruleY = this.y + 26;
    ctx.strokeStyle = RULE_LIGHT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.bodyX, ruleY);
    ctx.lineTo(this.bodyX + this.bodyW, ruleY);
    ctx.stroke();

    ctx.fillStyle = this.palette.accent;
    ctx.fillRect(this.bodyX, ruleY - 1.5, 52, 3);

    this.y += headerHeight;
  }

  stampFooters(): void {
    const total = this.pages.length;
    const dateStr = new Date().toLocaleDateString('tr-TR', {
      month: 'long',
      year: 'numeric',
    });

    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.textBaseline = 'top';

      const lineStartX = this.isSidebar ? this.bodyX : MARGIN;
      const lineEndX = A4_W - MARGIN;

      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(lineStartX, FOOTER_Y);
      ctx.lineTo(lineEndX, FOOTER_Y);
      ctx.stroke();

      ctx.fillStyle = INK_SUBTLE;
      ctx.font = `500 13px ${FONT_BODY}`;
      ctx.textAlign = 'left';
      ctx.fillText(
        truncateToWidth(
          ctx,
          `${this.identity.institution} · ${dateStr}`,
          lineEndX - lineStartX - 150
        ),
        lineStartX,
        FOOTER_Y + 14
      );

      ctx.textAlign = 'right';
      ctx.font = `600 13px ${FONT_BODY}`;
      ctx.fillText(this.labels.pageOf(idx + 1, total), lineEndX, FOOTER_Y + 14);
      ctx.restore();
    });
  }
}

function drawClassicHeader(
  writer: CvPageWriter,
  cv: AcademicCvData,
  photoImg: HTMLImageElement | null
): void {
  const ctx = writer.ctx;
  const { palette, identity, labels } = writer;

  // Top crisp institutional bar
  ctx.fillStyle = palette.primary;
  ctx.fillRect(0, 0, A4_W, 12);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 12, A4_W, 3);

  const hasPhoto = Boolean(cv.showPhoto && photoImg);
  const photoSize = 154;
  const textW = hasPhoto ? writer.bodyW - photoSize - 32 : writer.bodyW;
  let y = 52;

  // Institution & CV subtitle kicker
  ctx.fillStyle = palette.primary;
  ctx.font = `700 13px ${FONT_BODY}`;
  ctx.fillText(
    truncateToWidth(
      ctx,
      `${identity.institution.toLocaleUpperCase('tr-TR')}  ·  ${labels.docSubtitle}`,
      textW
    ),
    writer.bodyX,
    y
  );
  y += 26;

  // Title + Full Name
  ctx.fillStyle = INK_DARK;
  ctx.font = `800 38px ${FONT_DISPLAY}`;
  const fullNameLine = `${identity.title} ${identity.fullName}`.trim();
  const nameLines = wrapTextLines(ctx, fullNameLine, textW);
  y = drawLines(ctx, nameLines, writer.bodyX, y, 46);

  // Faculty & Department
  const unitLine = [identity.faculty, identity.department].filter(Boolean).join(' · ');
  if (unitLine) {
    ctx.fillStyle = INK_MUTED;
    ctx.font = `600 17px ${FONT_BODY}`;
    const unitLines = wrapTextLines(ctx, unitLine, textW);
    y = drawLines(ctx, unitLines, writer.bodyX, y + 6, 25);
  }

  // Admin Role
  if (identity.adminRole) {
    ctx.fillStyle = palette.primary;
    ctx.font = `600 15px ${FONT_BODY}`;
    const roleLines = wrapTextLines(ctx, identity.adminRole, textW);
    y = drawLines(ctx, roleLines, writer.bodyX, y + 4, 22);
  }

  // Contact items inline
  const contactParts = [identity.email, identity.phone, identity.officeLocation].filter(Boolean);
  if (contactParts.length > 0) {
    ctx.fillStyle = INK_SUBTLE;
    ctx.font = `500 14px ${FONT_BODY}`;
    const contactLines = wrapTextLines(ctx, contactParts.join('   ·   '), textW);
    y = drawLines(ctx, contactLines, writer.bodyX, y + 10, 22);
  }

  // Academic Links inline
  if (identity.links.length > 0) {
    const linkText = identity.links.map((l) => `${l.label}: ${l.display}`).join('   ·   ');
    ctx.fillStyle = palette.primary;
    ctx.font = `500 13px ${FONT_BODY}`;
    const linkLines = wrapTextLines(ctx, linkText, textW);
    y = drawLines(ctx, linkLines, writer.bodyX, y + 6, 20);
  }

  // Portrait on top-right
  if (hasPhoto && photoImg) {
    const photoX = writer.bodyX + writer.bodyW - photoSize;
    const photoY = 52;
    drawRoundedSquarePhoto(ctx, photoImg, photoX, photoY, photoSize, 18, palette.border, 3);
    y = Math.max(y, photoY + photoSize + 6);
  }

  // Clean bottom divider rule
  const ruleY = y + 18;
  ctx.strokeStyle = palette.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(writer.bodyX, ruleY);
  ctx.lineTo(writer.bodyX + writer.bodyW, ruleY);
  ctx.stroke();

  writer.y = ruleY + 30;
}

function drawEditorialHeader(
  writer: CvPageWriter,
  cv: AcademicCvData,
  photoImg: HTMLImageElement | null
): void {
  const ctx = writer.ctx;
  const { palette, identity, labels } = writer;

  const hasPhoto = Boolean(cv.showPhoto && photoImg);
  const photoSize = 148;
  const textX = hasPhoto ? MARGIN + photoSize + 34 : MARGIN;
  const textW = A4_W - textX - MARGIN;

  // Pre-measure header height so text NEVER clips inside the colored banner
  ctx.font = `800 38px ${FONT_DISPLAY}`;
  const nameLines = wrapTextLines(ctx, `${identity.title} ${identity.fullName}`.trim(), textW);

  const unitLine = [identity.faculty, identity.department].filter(Boolean).join(' · ');
  ctx.font = `600 17px ${FONT_BODY}`;
  const unitLines = unitLine ? wrapTextLines(ctx, unitLine, textW) : [];

  ctx.font = `500 15px ${FONT_BODY}`;
  const roleLines = identity.adminRole ? wrapTextLines(ctx, identity.adminRole, textW) : [];

  const textBlockH =
    26 +
    nameLines.length * 46 +
    (unitLines.length > 0 ? 8 + unitLines.length * 24 : 0) +
    (roleLines.length > 0 ? 6 + roleLines.length * 22 : 0);

  const bannerH = Math.max(226, Math.max(textBlockH, hasPhoto ? photoSize : 0) + 78);

  const grad = ctx.createLinearGradient(0, 0, A4_W, bannerH);
  grad.addColorStop(0, palette.primaryDark);
  grad.addColorStop(1, palette.primary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, A4_W, bannerH);

  // Subtle accent stripe along banner bottom
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, bannerH, A4_W, 5);

  if (hasPhoto && photoImg) {
    const py = Math.round((bannerH - photoSize) / 2);
    drawRoundedSquarePhoto(ctx, photoImg, MARGIN, py, photoSize, 20, 'rgba(255,255,255,0.45)', 3);
  }

  let ty = Math.max(40, Math.round((bannerH - textBlockH) / 2));
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `700 13px ${FONT_BODY}`;
  ctx.fillText(
    truncateToWidth(
      ctx,
      `${identity.institution.toLocaleUpperCase('tr-TR')}  ·  ${labels.docSubtitle}`,
      textW
    ),
    textX,
    ty
  );
  ty += 26;

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 38px ${FONT_DISPLAY}`;
  ty = drawLines(ctx, nameLines, textX, ty, 46);

  if (unitLines.length > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.90)';
    ctx.font = `600 17px ${FONT_BODY}`;
    ty = drawLines(ctx, unitLines, textX, ty + 8, 24);
  }

  if (roleLines.length > 0) {
    ctx.fillStyle = '#fde68a';
    ctx.font = `500 15px ${FONT_BODY}`;
    drawLines(ctx, roleLines, textX, ty + 6, 22);
  }

  // Contact & links tinted ribbon below banner
  const contactParts = [identity.email, identity.phone, identity.officeLocation].filter(Boolean);
  const linkParts = identity.links.map((l) => `${l.label}: ${l.display}`);

  let stripY = bannerH + 5;
  if (contactParts.length > 0 || linkParts.length > 0) {
    ctx.font = `600 14px ${FONT_BODY}`;
    const cLines = contactParts.length > 0 ? wrapTextLines(ctx, contactParts.join('   ·   '), writer.bodyW) : [];
    ctx.font = `500 13px ${FONT_BODY}`;
    const lLines = linkParts.length > 0 ? wrapTextLines(ctx, linkParts.join('   ·   '), writer.bodyW) : [];

    const stripH =
      28 +
      cLines.length * 22 +
      (cLines.length > 0 && lLines.length > 0 ? 6 : 0) +
      lLines.length * 20;

    ctx.fillStyle = palette.softBg;
    ctx.fillRect(0, stripY, A4_W, stripH);

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, stripY + stripH);
    ctx.lineTo(A4_W, stripY + stripH);
    ctx.stroke();

    let sy = stripY + 14;
    if (cLines.length > 0) {
      ctx.fillStyle = INK_DARK;
      ctx.font = `600 14px ${FONT_BODY}`;
      sy = drawLines(ctx, cLines, MARGIN, sy, 22);
    }
    if (lLines.length > 0) {
      ctx.fillStyle = palette.primary;
      ctx.font = `500 13px ${FONT_BODY}`;
      drawLines(ctx, lLines, MARGIN, sy + (cLines.length > 0 ? 6 : 0), 20);
    }

    stripY += stripH;
  }

  writer.y = stripY + 32;
}

function drawSidebarLayoutFirstPage(
  writer: CvPageWriter,
  cv: AcademicCvData,
  photoImg: HTMLImageElement | null
): { renderedSidebarLanguages: boolean; renderedSidebarSkills: boolean; renderedSidebarAreas: boolean } {
  const ctx = writer.ctx;
  const { palette, identity, labels, sidebarW } = writer;

  // Full-height dark colored left sidebar
  const grad = ctx.createLinearGradient(0, 0, 0, A4_H);
  grad.addColorStop(0, palette.primaryDark);
  grad.addColorStop(1, palette.primary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, sidebarW, A4_H);

  // Thin vertical accent seam along sidebar edge
  ctx.fillStyle = palette.accent;
  ctx.fillRect(sidebarW - 4, 0, 4, A4_H);

  const padX = 34;
  const innerW = sidebarW - padX * 2;
  let sy = 56;

  // Photo or Monogram square centered in sidebar
  if (cv.showPhoto) {
    const pSize = 176;
    const px = Math.round((sidebarW - pSize) / 2);
    if (photoImg) {
      drawRoundedSquarePhoto(ctx, photoImg, px, sy, pSize, 22, 'rgba(255,255,255,0.4)', 3);
    } else {
      ctx.save();
      drawRoundedRect(ctx, px, sy, pSize, pSize, 22);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 54px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(identity.fullName), px + pSize / 2, sy + pSize / 2 + 2);
      ctx.restore();
    }
    sy += pSize + 36;
  }

  const drawSidebarHeading = (heading: string) => {
    ctx.fillStyle = '#fde68a';
    ctx.font = `800 13px ${FONT_DISPLAY}`;
    ctx.fillText(heading, padX, sy);
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.fillRect(padX, sy + 22, innerW, 1.5);
    sy += 34;
  };

  // Contact section
  const contactItems = [
    identity.email,
    identity.phone,
    identity.officeLocation,
  ].filter(Boolean);

  if (contactItems.length > 0 && sy < A4_H - 180) {
    drawSidebarHeading(labels.contact);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `500 14px ${FONT_BODY}`;
    for (const item of contactItems) {
      const lines = wrapTextLines(ctx, item, innerW);
      if (sy + lines.length * 21 > A4_H - 80) break;
      sy = drawLines(ctx, lines, padX, sy, 21) + 8;
    }
    sy += 18;
  }

  // Academic Links
  if (identity.links.length > 0 && sy < A4_H - 180) {
    drawSidebarHeading(labels.links);
    for (const link of identity.links) {
      ctx.font = `700 13px ${FONT_BODY}`;
      const labelH = 18;
      ctx.font = `400 12.5px ${FONT_BODY}`;
      const urlLines = wrapTextLines(ctx, link.display, innerW);
      if (sy + labelH + urlLines.length * 18 > A4_H - 80) break;
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 13px ${FONT_BODY}`;
      ctx.fillText(truncateToWidth(ctx, link.label, innerW), padX, sy);
      sy += labelH;
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = `400 12.5px ${FONT_BODY}`;
      sy = drawLines(ctx, urlLines, padX, sy, 18) + 10;
    }
    sy += 16;
  }

  // Research Areas
  let renderedSidebarAreas = false;
  if (identity.researchAreas.trim() && sy < A4_H - 190) {
    const areas = identity.researchAreas
      .split(/,|;|\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    ctx.font = `500 13.5px ${FONT_BODY}`;
    const estimated = areas.reduce(
      (sum, a) => sum + wrapTextLines(ctx, `• ${a}`, innerW).length * 20 + 6,
      46
    );
    if (sy + estimated < A4_H - 72) {
      drawSidebarHeading(labels.researchAreas);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = `500 13.5px ${FONT_BODY}`;
      for (const area of areas) {
        const lines = wrapTextLines(ctx, `• ${area}`, innerW);
        sy = drawLines(ctx, lines, padX, sy, 20) + 6;
      }
      sy += 16;
      renderedSidebarAreas = true;
    }
  }

  // Languages
  let renderedSidebarLanguages = false;
  if (cv.languages.length > 0 && sy < A4_H - 170) {
    const estimated = 42 + cv.languages.length * 46;
    if (sy + estimated < A4_H - 72) {
      drawSidebarHeading(labels.languages);
      for (const lang of cv.languages) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 14px ${FONT_BODY}`;
        ctx.fillText(truncateToWidth(ctx, lang.language, innerW), padX, sy);
        sy += 20;
        const sub = [lang.level, lang.examScore].filter(Boolean).join(' · ');
        if (sub) {
          ctx.fillStyle = 'rgba(255,255,255,0.78)';
          ctx.font = `400 13px ${FONT_BODY}`;
          const subLines = wrapTextLines(ctx, sub, innerW);
          sy = drawLines(ctx, subLines, padX, sy, 18);
        }
        sy += 10;
      }
      sy += 14;
      renderedSidebarLanguages = true;
    }
  }

  // Skills
  let renderedSidebarSkills = false;
  if (cv.skills.trim() && sy < A4_H - 150) {
    ctx.font = `500 13.5px ${FONT_BODY}`;
    const skillLines = wrapTextLines(ctx, cv.skills.trim(), innerW);
    if (sy + 42 + skillLines.length * 21 < A4_H - 64) {
      drawSidebarHeading(labels.skills);
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = `500 13.5px ${FONT_BODY}`;
      drawLines(ctx, skillLines, padX, sy, 21);
      renderedSidebarSkills = true;
    }
  }

  // Right column top identity block
  let ry = 56;
  ctx.fillStyle = palette.primary;
  ctx.font = `700 13px ${FONT_BODY}`;
  ctx.fillText(
    truncateToWidth(
      ctx,
      `${identity.institution.toLocaleUpperCase('tr-TR')}  ·  ${labels.docSubtitle}`,
      writer.bodyW
    ),
    writer.bodyX,
    ry
  );
  ry += 26;

  ctx.fillStyle = INK_DARK;
  ctx.font = `800 36px ${FONT_DISPLAY}`;
  const nameLines = wrapTextLines(
    ctx,
    `${identity.title} ${identity.fullName}`.trim(),
    writer.bodyW
  );
  ry = drawLines(ctx, nameLines, writer.bodyX, ry, 44);

  const unitLine = [identity.faculty, identity.department].filter(Boolean).join(' · ');
  if (unitLine) {
    ctx.fillStyle = INK_MUTED;
    ctx.font = `600 16px ${FONT_BODY}`;
    const unitLines = wrapTextLines(ctx, unitLine, writer.bodyW);
    ry = drawLines(ctx, unitLines, writer.bodyX, ry + 6, 23);
  }

  if (identity.adminRole) {
    ctx.fillStyle = palette.primary;
    ctx.font = `600 14.5px ${FONT_BODY}`;
    const roleLines = wrapTextLines(ctx, identity.adminRole, writer.bodyW);
    ry = drawLines(ctx, roleLines, writer.bodyX, ry + 4, 21);
  }

  // Crisp divider before sections
  const ruleY = ry + 18;
  ctx.strokeStyle = palette.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(writer.bodyX, ruleY);
  ctx.lineTo(writer.bodyX + writer.bodyW, ruleY);
  ctx.stroke();

  writer.y = ruleY + 28;

  return {
    renderedSidebarLanguages,
    renderedSidebarSkills,
    renderedSidebarAreas,
  };
}

/**
 * Renders the complete Academic CV into one or more crisp A4 (1240×1754) canvases.
 * Used both for WYSIWYG live preview and for pixel-identical PDF/PNG export.
 */
export async function renderAcademicCvPages(
  cv: AcademicCvData,
  academicProfile: AcademicProfile
): Promise<HTMLCanvasElement[]> {
  await waitForFonts();

  const identity = resolveEffectiveCvIdentity(cv, academicProfile);
  const labels = LABELS_BY_LANG[cv.languageMode] || LABELS_BY_LANG.tr;
  const photoImg = cv.showPhoto && identity.photoDataUrl ? await loadImage(identity.photoDataUrl) : null;

  const writer = new CvPageWriter(cv, identity, labels);
  writer.startFirstPage();

  let renderedSidebarLanguages = false;
  let renderedSidebarSkills = false;
  let renderedSidebarAreas = false;

  if (cv.layoutStyle === 'sidebar') {
    const res = drawSidebarLayoutFirstPage(writer, cv, photoImg);
    renderedSidebarLanguages = res.renderedSidebarLanguages;
    renderedSidebarSkills = res.renderedSidebarSkills;
    renderedSidebarAreas = res.renderedSidebarAreas;
  } else if (cv.layoutStyle === 'editorial') {
    drawEditorialHeader(writer, cv, photoImg);
  } else {
    drawClassicHeader(writer, cv, photoImg);
  }

  const hasAnySection =
    Boolean(cv.summary.trim()) ||
    Boolean(!renderedSidebarAreas && identity.researchAreas.trim()) ||
    cv.education.length > 0 ||
    cv.experience.length > 0 ||
    cv.publications.length > 0 ||
    cv.projects.length > 0 ||
    cv.coursesTaught.length > 0 ||
    (!renderedSidebarLanguages && cv.languages.length > 0) ||
    cv.awards.length > 0 ||
    Boolean(!renderedSidebarSkills && cv.skills.trim());

  if (!hasAnySection) {
    const ctx = writer.ctx;
    ctx.fillStyle = writer.palette.softBg;
    drawRoundedRect(ctx, writer.bodyX, writer.y + 8, writer.bodyW, 92, 16);
    ctx.fill();
    ctx.strokeStyle = writer.palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = INK_MUTED;
    ctx.font = `500 15px ${FONT_BODY}`;
    const emptyLines = wrapTextLines(ctx, labels.emptyNotice, writer.bodyW - 48);
    drawLines(ctx, emptyLines, writer.bodyX + 24, writer.y + 34, 24);
    writer.stampFooters();
    return writer.pages;
  }

  const dateColW = writer.isSidebar ? 128 : 158;
  const detailX = writer.bodyX + dateColW + 18;
  const detailW = writer.bodyW - dateColW - 18;

  // 1. Academic Summary
  if (cv.summary.trim()) {
    writer.ctx.font = `400 15.5px ${FONT_BODY}`;
    const summaryLines = wrapTextLines(writer.ctx, cv.summary.trim(), writer.bodyW);
    writer.drawSectionHeader(labels.summary, Math.min(summaryLines.length * 24 + 16, 120));

    for (const line of summaryLines) {
      writer.ensureSpace(26);
      writer.ctx.fillStyle = INK_BODY;
      writer.ctx.font = `400 15.5px ${FONT_BODY}`;
      if (line) {
        writer.ctx.fillText(line, writer.bodyX, writer.y);
      }
      writer.y += 24;
    }
    writer.y += 20;
  }

  // 2. Research Areas (when not already placed inside Sidebar)
  if (!renderedSidebarAreas && identity.researchAreas.trim()) {
    writer.ctx.font = `500 15px ${FONT_BODY}`;
    const areaLines = wrapTextLines(writer.ctx, identity.researchAreas.trim(), writer.bodyW - 32);
    const boxH = areaLines.length * 23 + 26;
    writer.drawSectionHeader(labels.researchAreas, boxH + 10);

    const ctx = writer.ctx;
    ctx.fillStyle = writer.palette.softBg;
    drawRoundedRect(ctx, writer.bodyX, writer.y, writer.bodyW, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = writer.palette.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = INK_DARK;
    ctx.font = `500 15px ${FONT_BODY}`;
    drawLines(ctx, areaLines, writer.bodyX + 16, writer.y + 13, 23);
    writer.y += boxH + 24;
  }

  // 3. Education
  if (cv.education.length > 0) {
    writer.drawSectionHeader(labels.education, 90);
    for (const edu of cv.education) {
      const ctx = writer.ctx;
      const headText = [edu.degree, edu.institution].filter(Boolean).join(' · ');
      ctx.font = `700 16px ${FONT_DISPLAY}`;
      const headLines = wrapTextLines(ctx, headText || edu.institution, detailW);

      ctx.font = `500 14.5px ${FONT_BODY}`;
      const deptLines = edu.department.trim()
        ? wrapTextLines(ctx, edu.department.trim(), detailW)
        : [];

      ctx.font = `italic 14px ${FONT_BODY}`;
      const thesisLines = edu.thesisTitle.trim()
        ? wrapTextLines(ctx, `${labels.thesisPrefix} ${edu.thesisTitle.trim()}`, detailW)
        : [];

      const blockH =
        headLines.length * 23 +
        (deptLines.length > 0 ? 4 + deptLines.length * 21 : 0) +
        (thesisLines.length > 0 ? 5 + thesisLines.length * 20 : 0) +
        18;

      writer.ensureSpace(blockH);
      const c = writer.ctx;

      // Left date column
      c.fillStyle = writer.palette.primary;
      c.font = `700 14px ${FONT_BODY}`;
      const yrLines = wrapTextLines(c, edu.yearRange.trim() || '—', dateColW);
      drawLines(c, yrLines, writer.bodyX, writer.y + 2, 20);

      // Right detail column
      let cy = writer.y;
      c.fillStyle = INK_DARK;
      c.font = `700 16px ${FONT_DISPLAY}`;
      cy = drawLines(c, headLines, detailX, cy, 23);

      if (deptLines.length > 0) {
        c.fillStyle = INK_MUTED;
        c.font = `500 14.5px ${FONT_BODY}`;
        cy = drawLines(c, deptLines, detailX, cy + 4, 21);
      }

      if (thesisLines.length > 0) {
        c.fillStyle = INK_SUBTLE;
        c.font = `italic 14px ${FONT_BODY}`;
        cy = drawLines(c, thesisLines, detailX, cy + 5, 20);
      }

      writer.y = Math.max(cy, writer.y + yrLines.length * 20) + 16;
    }
    writer.y += 10;
  }

  // 4. Academic & Administrative Experience
  if (cv.experience.length > 0) {
    writer.drawSectionHeader(labels.experience, 90);
    for (const exp of cv.experience) {
      const ctx = writer.ctx;
      const headText = [exp.role, exp.institution].filter(Boolean).join(' · ');
      ctx.font = `700 16px ${FONT_DISPLAY}`;
      const headLines = wrapTextLines(ctx, headText || exp.role, detailW);

      ctx.font = `500 14.5px ${FONT_BODY}`;
      const deptLines = exp.department.trim()
        ? wrapTextLines(ctx, exp.department.trim(), detailW)
        : [];

      ctx.font = `400 14px ${FONT_BODY}`;
      const descLines = exp.description.trim()
        ? wrapTextLines(ctx, exp.description.trim(), detailW)
        : [];

      const blockH =
        headLines.length * 23 +
        (deptLines.length > 0 ? 4 + deptLines.length * 21 : 0) +
        (descLines.length > 0 ? 5 + descLines.length * 21 : 0) +
        18;

      writer.ensureSpace(blockH);
      const c = writer.ctx;

      c.fillStyle = writer.palette.primary;
      c.font = `700 14px ${FONT_BODY}`;
      const yrLines = wrapTextLines(c, exp.yearRange.trim() || '—', dateColW);
      drawLines(c, yrLines, writer.bodyX, writer.y + 2, 20);

      let cy = writer.y;
      c.fillStyle = INK_DARK;
      c.font = `700 16px ${FONT_DISPLAY}`;
      cy = drawLines(c, headLines, detailX, cy, 23);

      if (deptLines.length > 0) {
        c.fillStyle = INK_MUTED;
        c.font = `500 14.5px ${FONT_BODY}`;
        cy = drawLines(c, deptLines, detailX, cy + 4, 21);
      }

      if (descLines.length > 0) {
        c.fillStyle = INK_BODY;
        c.font = `400 14px ${FONT_BODY}`;
        cy = drawLines(c, descLines, detailX, cy + 5, 21);
      }

      writer.y = Math.max(cy, writer.y + yrLines.length * 20) + 16;
    }
    writer.y += 10;
  }

  // 5. Selected Publications
  if (cv.publications.length > 0) {
    writer.drawSectionHeader(labels.publications, 86);
    cv.publications.forEach((pub, idx) => {
      const numColW = 42;
      const pubX = writer.bodyX + numColW;
      const pubW = writer.bodyW - numColW;

      const meta = [pub.category, pub.indexTag.trim(), pub.year.trim()].filter(Boolean).join(' · ');
      writer.ctx.font = `400 14.5px ${FONT_BODY}`;
      const citeLines = wrapTextLines(writer.ctx, pub.citation.trim() || '—', pubW);
      const blockH = (meta ? 20 : 0) + citeLines.length * 22 + 16;

      writer.ensureSpace(blockH);
      const c = writer.ctx;

      c.fillStyle = writer.palette.primary;
      c.font = `700 14px ${FONT_BODY}`;
      c.fillText(`[${idx + 1}]`, writer.bodyX, writer.y + (meta ? 1 : 0));

      let cy = writer.y;
      if (meta) {
        c.fillStyle = writer.palette.primary;
        c.font = `700 12.5px ${FONT_BODY}`;
        c.fillText(truncateToWidth(c, meta, pubW), pubX, cy);
        cy += 20;
      }

      c.fillStyle = INK_BODY;
      c.font = `400 14.5px ${FONT_BODY}`;
      cy = drawLines(c, citeLines, pubX, cy, 22);

      writer.y = cy + 14;
    });
    writer.y += 10;
  }

  // 6. Research Projects
  if (cv.projects.length > 0) {
    writer.drawSectionHeader(labels.projects, 86);
    for (const prj of cv.projects) {
      const ctx = writer.ctx;
      ctx.font = `700 15.5px ${FONT_DISPLAY}`;
      const titleLines = wrapTextLines(ctx, prj.title.trim() || '—', detailW);

      const metaLine = [prj.funder.trim(), prj.role.trim()].filter(Boolean).join(' · ');
      ctx.font = `600 14px ${FONT_BODY}`;
      const metaLines = metaLine ? wrapTextLines(ctx, metaLine, detailW) : [];

      ctx.font = `400 14px ${FONT_BODY}`;
      const sumLines = prj.summary.trim()
        ? wrapTextLines(ctx, prj.summary.trim(), detailW)
        : [];

      const blockH =
        titleLines.length * 22 +
        (metaLines.length > 0 ? 4 + metaLines.length * 20 : 0) +
        (sumLines.length > 0 ? 5 + sumLines.length * 21 : 0) +
        16;

      writer.ensureSpace(blockH);
      const c = writer.ctx;

      c.fillStyle = writer.palette.primary;
      c.font = `700 14px ${FONT_BODY}`;
      const yrLines = wrapTextLines(c, prj.yearRange.trim() || '—', dateColW);
      drawLines(c, yrLines, writer.bodyX, writer.y + 1, 20);

      let cy = writer.y;
      c.fillStyle = INK_DARK;
      c.font = `700 15.5px ${FONT_DISPLAY}`;
      cy = drawLines(c, titleLines, detailX, cy, 22);

      if (metaLines.length > 0) {
        c.fillStyle = writer.palette.primary;
        c.font = `600 14px ${FONT_BODY}`;
        cy = drawLines(c, metaLines, detailX, cy + 4, 20);
      }

      if (sumLines.length > 0) {
        c.fillStyle = INK_MUTED;
        c.font = `400 14px ${FONT_BODY}`;
        cy = drawLines(c, sumLines, detailX, cy + 5, 21);
      }

      writer.y = Math.max(cy, writer.y + yrLines.length * 20) + 15;
    }
    writer.y += 10;
  }

  // 7. Courses Taught (2-column compact academic grid)
  if (cv.coursesTaught.length > 0) {
    writer.drawSectionHeader(labels.courses, 70);
    const colGap = 24;
    const colW = Math.floor((writer.bodyW - colGap) / 2);

    for (let i = 0; i < cv.coursesTaught.length; i += 2) {
      const leftItem = cv.coursesTaught[i];
      const rightItem = cv.coursesTaught[i + 1];

      const measureItem = (item?: (typeof cv.coursesTaught)[number]) => {
        if (!item) return { nameLines: [] as string[], meta: '', h: 0 };
        writer.ctx.font = `600 14.5px ${FONT_BODY}`;
        const nameLines = wrapTextLines(writer.ctx, item.name.trim() || '—', colW - 14);
        const meta = [item.level, item.termOrYears.trim()].filter(Boolean).join(' · ');
        return { nameLines, meta, h: nameLines.length * 21 + (meta ? 20 : 0) + 12 };
      };

      const lm = measureItem(leftItem);
      const rm = measureItem(rightItem);
      const rowH = Math.max(lm.h, rm.h);

      writer.ensureSpace(rowH);
      const c = writer.ctx;

      const drawCourseCell = (
        x: number,
        data: { nameLines: string[]; meta: string }
      ) => {
        c.fillStyle = writer.palette.accent;
        c.fillRect(x, writer.y + 6, 6, 6);

        c.fillStyle = INK_DARK;
        c.font = `600 14.5px ${FONT_BODY}`;
        const ny = drawLines(c, data.nameLines, x + 14, writer.y, 21);
        if (data.meta) {
          c.fillStyle = INK_SUBTLE;
          c.font = `500 13px ${FONT_BODY}`;
          c.fillText(truncateToWidth(c, data.meta, colW - 14), x + 14, ny + 2);
        }
      };

      drawCourseCell(writer.bodyX, lm);
      if (rightItem) {
        drawCourseCell(writer.bodyX + colW + colGap, rm);
      }

      writer.y += rowH;
    }
    writer.y += 14;
  }

  // 8. Languages (if not already rendered in Sidebar)
  if (!renderedSidebarLanguages && cv.languages.length > 0) {
    writer.drawSectionHeader(labels.languages, 58);
    for (const lang of cv.languages) {
      const detailText = [lang.level.trim(), lang.examScore.trim()].filter(Boolean).join(' · ');
      writer.ensureSpace(32);
      const c = writer.ctx;
      c.fillStyle = INK_DARK;
      c.font = `700 15px ${FONT_DISPLAY}`;
      c.fillText(truncateToWidth(c, lang.language.trim() || '—', dateColW), writer.bodyX, writer.y);

      c.fillStyle = INK_MUTED;
      c.font = `500 14.5px ${FONT_BODY}`;
      const dLines = wrapTextLines(c, detailText || '—', detailW);
      const nextY = drawLines(c, dLines, detailX, writer.y, 21);
      writer.y = nextY + 10;
    }
    writer.y += 12;
  }

  // 9. Awards & Memberships
  if (cv.awards.length > 0) {
    writer.drawSectionHeader(labels.awards, 64);
    for (const awd of cv.awards) {
      writer.ctx.font = `600 15px ${FONT_BODY}`;
      const tLines = wrapTextLines(writer.ctx, awd.title.trim() || '—', detailW);
      writer.ctx.font = `400 14px ${FONT_BODY}`;
      const oLines = awd.organization.trim()
        ? wrapTextLines(writer.ctx, awd.organization.trim(), detailW)
        : [];
      const blockH = tLines.length * 22 + (oLines.length > 0 ? 3 + oLines.length * 20 : 0) + 12;

      writer.ensureSpace(blockH);
      const c = writer.ctx;
      c.fillStyle = writer.palette.primary;
      c.font = `700 14px ${FONT_BODY}`;
      c.fillText(truncateToWidth(c, awd.year.trim() || '—', dateColW), writer.bodyX, writer.y + 1);

      let cy = writer.y;
      c.fillStyle = INK_DARK;
      c.font = `600 15px ${FONT_BODY}`;
      cy = drawLines(c, tLines, detailX, cy, 22);
      if (oLines.length > 0) {
        c.fillStyle = INK_MUTED;
        c.font = `400 14px ${FONT_BODY}`;
        cy = drawLines(c, oLines, detailX, cy + 3, 20);
      }
      writer.y = cy + 12;
    }
    writer.y += 10;
  }

  // 10. Skills & Tools (if not already rendered in Sidebar)
  if (!renderedSidebarSkills && cv.skills.trim()) {
    writer.ctx.font = `500 14.5px ${FONT_BODY}`;
    const skillLines = wrapTextLines(writer.ctx, cv.skills.trim(), writer.bodyW);
    writer.drawSectionHeader(labels.skills, Math.min(skillLines.length * 23 + 12, 90));

    for (const line of skillLines) {
      writer.ensureSpace(25);
      writer.ctx.fillStyle = INK_BODY;
      writer.ctx.font = `500 14.5px ${FONT_BODY}`;
      if (line) {
        writer.ctx.fillText(line, writer.bodyX, writer.y);
      }
      writer.y += 23;
    }
  }

  writer.stampFooters();
  return writer.pages;
}

async function savePdfDocument(pdf: jsPDF, filename: string, shareTitle: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const dataUri = pdf.output('datauristring');
    const base64Data = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    try {
      const saved = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
      });
      await Share.share({
        title: shareTitle,
        text: shareTitle,
        url: saved.uri,
        dialogTitle: shareTitle,
      });
      return;
    } catch (err) {
      console.warn('Native PDF share fallback:', err);
    }
  }

  const blob = pdf.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {
      // ignore
    }
    URL.revokeObjectURL(url);
  }, 1200);
}

/**
 * Exports the Academic CV as a multi-page A4 PDF document.
 */
export async function downloadAcademicCvPdf(
  cv: AcademicCvData,
  academicProfile: AcademicProfile
): Promise<{ filename: string; pageCount: number }> {
  const pages = await renderAcademicCvPages(cv, academicProfile);
  const identity = resolveEffectiveCvIdentity(cv, academicProfile);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage('a4', 'portrait');
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const slug = slugifyFileName(identity.fullName, 'akademisyen');
  const filename = `akademik-ozgecmis-${slug}.pdf`;
  await savePdfDocument(pdf, filename, `${identity.title} ${identity.fullName} - Akademik Özgeçmiş`);
  return { filename, pageCount: pages.length };
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG görseli oluşturulamadı.'));
      },
      'image/png',
      1
    );
  });
}

/**
 * Exports the Academic CV as a high-resolution PNG image.
 * - Single page: downloads crisp 1240×1754 A4 PNG.
 * - Multi-page with stitchAll=true: composites all A4 pages vertically into one clean shareable PNG.
 * - Multi-page with pageIndex: downloads the exact selected A4 page as PNG.
 */
export async function downloadAcademicCvPng(
  cv: AcademicCvData,
  academicProfile: AcademicProfile,
  options?: { pageIndex?: number; stitchAll?: boolean }
): Promise<{ filename: string; pageCount: number }> {
  const pages = await renderAcademicCvPages(cv, academicProfile);
  const identity = resolveEffectiveCvIdentity(cv, academicProfile);
  const slug = slugifyFileName(identity.fullName, 'akademisyen');

  let targetCanvas: HTMLCanvasElement;
  let filename = `akademik-ozgecmis-${slug}.png`;

  if (pages.length === 1) {
    targetCanvas = pages[0];
  } else if (options?.stitchAll) {
    const gap = 28;
    const stitched = document.createElement('canvas');
    stitched.width = A4_W;
    stitched.height = pages.length * A4_H + (pages.length - 1) * gap;
    const sCtx = stitched.getContext('2d');
    if (!sCtx) throw new Error('Birleşik görsel oluşturulamadı.');
    sCtx.fillStyle = '#e7e5e4';
    sCtx.fillRect(0, 0, stitched.width, stitched.height);
    pages.forEach((p, idx) => {
      sCtx.drawImage(p, 0, idx * (A4_H + gap));
    });
    targetCanvas = stitched;
    filename = `akademik-ozgecmis-${slug}-tum-sayfalar.png`;
  } else {
    const safeIdx = Math.max(0, Math.min(pages.length - 1, options?.pageIndex ?? 0));
    targetCanvas = pages[safeIdx];
    filename = `akademik-ozgecmis-${slug}-sayfa-${safeIdx + 1}.png`;
  }

  const blob = await canvasToPngBlob(targetCanvas);
  await saveImageBlobToDevice(blob, {
    filename,
    title: `${identity.title} ${identity.fullName} - Akademik Özgeçmiş`,
  });
  return { filename, pageCount: pages.length };
}
