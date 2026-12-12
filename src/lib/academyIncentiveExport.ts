/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Akademik Teşvik Puanı Ön Değerlendirme Raporu (Çok Sayfalı A4 PDF & PNG)
 */

import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveImageBlobToDevice } from './downloadImage';
import {
  AcademicProfile,
  hasAcademicProfileData,
  OFFICE_THEME_PALETTES,
} from './academyStorage';
import {
  calculateIncentiveReport,
  IncentiveCalculatorState,
  TITLE_INCENTIVE_RATIOS,
} from './academyIncentiveStorage';

const A4_W = 1240;
const A4_H = 1754;
const MARGIN = 82;
const CONTENT_W = A4_W - MARGIN * 2;
const FOOTER_Y = A4_H - 76;
const CONTENT_BOTTOM = FOOTER_Y - 26;

const FONT_DISPLAY = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const FONT_BODY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

const INK_DARK = '#1c1917';
const INK_BODY = '#292524';
const INK_MUTED = '#57534e';
const INK_SUBTLE = '#78716c';
const RULE_LIGHT = '#e2dcd2';
const RULE_STRONG = '#c8c0b2';

function formatScore(n: number): string {
  return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTl(n: number): string {
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
}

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
      // ignore
    }
  }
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

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const cleaned = text.replace(/\r/g, '').trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split('\n');
  const lines: string[] = [];

  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (!para) continue;
    const words = para.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

class ReportPageWriter {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = MARGIN;

  constructor(
    private readonly palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES],
    private readonly headerLabel: string,
    private readonly yearLabel: string
  ) {
    this.newPage(true);
  }

  newPage(isFirst = false): void {
    const canvas = document.createElement('canvas');
    canvas.width = A4_W;
    canvas.height = A4_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, A4_W, A4_H);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    ctx.fillStyle = this.palette.primary;
    ctx.fillRect(0, 0, A4_W, isFirst ? 10 : 6);

    this.pages.push(canvas);
    this.ctx = ctx;

    if (isFirst) {
      this.y = 52;
    } else {
      ctx.font = `600 13px ${FONT_BODY}`;
      ctx.fillStyle = INK_MUTED;
      ctx.fillText(this.headerLabel, MARGIN, 34);
      ctx.textAlign = 'right';
      ctx.fillText(`Değerlendirme Yılı: ${this.yearLabel}`, A4_W - MARGIN, 34);
      ctx.textAlign = 'left';

      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(MARGIN, 60);
      ctx.lineTo(A4_W - MARGIN, 60);
      ctx.stroke();

      this.y = 82;
    }
  }

  ensureSpace(needed: number): boolean {
    if (this.y + needed > CONTENT_BOTTOM) {
      this.newPage(false);
      return true;
    }
    return false;
  }

  drawSectionTitle(title: string): void {
    this.ensureSpace(70);
    const ctx = this.ctx;
    ctx.font = `700 15px ${FONT_DISPLAY}`;
    ctx.fillStyle = this.palette.primary;
    ctx.fillText(title.toLocaleUpperCase('tr-TR'), MARGIN, this.y);
    this.y += 23;

    ctx.strokeStyle = this.palette.primary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(MARGIN, this.y);
    ctx.lineTo(MARGIN + 115, this.y);
    ctx.stroke();

    ctx.strokeStyle = RULE_LIGHT;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN + 115, this.y);
    ctx.lineTo(A4_W - MARGIN, this.y);
    ctx.stroke();

    this.y += 16;
  }

  stampFooters(ownerName: string): void {
    const total = this.pages.length;
    const todayStr = new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());

    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN, FOOTER_Y - 12);
      ctx.lineTo(A4_W - MARGIN, FOOTER_Y - 12);
      ctx.stroke();

      ctx.font = `500 12.5px ${FONT_BODY}`;
      ctx.fillStyle = INK_SUBTLE;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(
        `Kilis 7 Aralık Üniversitesi · ${ownerName} · Oluşturma: ${todayStr}`,
        MARGIN,
        FOOTER_Y
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = INK_MUTED;
      ctx.fillText(`Sayfa ${idx + 1} / ${total}`, A4_W - MARGIN, FOOTER_Y);
      ctx.textAlign = 'left';
    });
  }
}

export async function renderIncentiveReportPages(
  state: IncentiveCalculatorState,
  academicProfile: AcademicProfile
): Promise<HTMLCanvasElement[]> {
  await waitForFonts();

  const palette = OFFICE_THEME_PALETTES[state.theme] || OFFICE_THEME_PALETTES.burgundy;
  const report = calculateIncentiveReport(state, academicProfile);
  const hasProf = state.syncFromProfile && hasAcademicProfileData(academicProfile);

  const fullName = hasProf
    ? [academicProfile.title.trim(), academicProfile.fullName.trim()].filter(Boolean).join(' ')
    : 'Öğretim Elemanı';
  const unitLine = hasProf
    ? [academicProfile.faculty.trim(), academicProfile.department.trim()].filter(Boolean).join(' · ')
    : 'Kilis 7 Aralık Üniversitesi';
  const titleRatioLabel =
    TITLE_INCENTIVE_RATIOS.find((r) => r.ratioPercent === report.titleRatioPercent)?.label ||
    'Öğretim Elemanı';

  const writer = new ReportPageWriter(
    palette,
    `${fullName} · Akademik Teşvik Ön Değerlendirme`,
    String(state.year)
  );
  const ctx = writer.ctx;
  const centerX = A4_W / 2;

  // Institutional Title Block
  ctx.textAlign = 'center';
  ctx.font = `700 14.5px ${FONT_DISPLAY}`;
  ctx.fillStyle = INK_DARK;
  ctx.fillText('KİLİS 7 ARALIK ÜNİVERSİTESİ', centerX, writer.y);
  writer.y += 24;

  ctx.font = `800 22px ${FONT_DISPLAY}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText('AKADEMİK TEŞVİK PUANI ÖN DEĞERLENDİRME RAPORU', centerX, writer.y);
  writer.y += 32;

  ctx.font = `500 14px ${FONT_BODY}`;
  ctx.fillStyle = INK_MUTED;
  ctx.fillText(
    `${state.year} Takvim Yılı Faaliyetleri · YÖK Yönetmeliği (Tablo 1 & Tablo 4) Ön Hesabı`,
    centerX,
    writer.y
  );
  ctx.textAlign = 'left';
  writer.y += 32;

  // Identity + KPI Executive Banner
  const cardH = 114;
  drawRoundedRect(ctx, MARGIN, writer.y, CONTENT_W, cardH, 10);
  ctx.fillStyle = palette.softBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Left: Academic Info
  ctx.font = `700 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = INK_DARK;
  ctx.fillText(fullName, MARGIN + 22, writer.y + 18);

  ctx.font = `500 14px ${FONT_BODY}`;
  ctx.fillStyle = INK_MUTED;
  const unitWrapped = wrapLines(ctx, unitLine, 560).slice(0, 1);
  if (unitWrapped[0]) {
    ctx.fillText(unitWrapped[0], MARGIN + 22, writer.y + 46);
  }

  ctx.font = `600 13.5px ${FONT_BODY}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText(
    `Ünvan Katsayısı: ${titleRatioLabel} (%${report.titleRatioPercent})  ·  Değerlendirme Yılı: ${state.year}`,
    MARGIN + 22,
    writer.y + 74
  );

  // Right: Score Box
  const scoreBoxW = 340;
  const scoreBoxX = A4_W - MARGIN - scoreBoxW - 14;
  drawRoundedRect(ctx, scoreBoxX, writer.y + 14, scoreBoxW, cardH - 28, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.font = `600 12.5px ${FONT_BODY}`;
  ctx.fillStyle = INK_MUTED;
  ctx.fillText('TOPLAM TEŞVİK PUANI', scoreBoxX + scoreBoxW - 18, writer.y + 24);

  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.fillStyle = report.isEligible ? '#15803d' : '#b45309';
  ctx.fillText(`${formatScore(report.cappedTotal)} / 100`, scoreBoxX + scoreBoxW - 18, writer.y + 42);

  ctx.font = `600 12.5px ${FONT_BODY}`;
  ctx.fillStyle = report.isEligible ? '#166534' : '#9a3412';
  const statusText = report.isEligible
    ? '30 Puan Alt Barajı Aşıldı (Hak Kazanır)'
    : `Baraj Altı (${formatScore(report.pointsNeededForThreshold)} puan eksik)`;
  ctx.fillText(statusText, scoreBoxX + scoreBoxW - 18, writer.y + 78);
  ctx.textAlign = 'left';

  writer.y += cardH + 22;

  // Optional Salary Estimate Line
  if (report.estimatedMonthlyTl !== null) {
    drawRoundedRect(ctx, MARGIN, writer.y, CONTENT_W, 42, 8);
    ctx.fillStyle = '#f7f5f0';
    ctx.fill();
    ctx.strokeStyle = RULE_LIGHT;
    ctx.stroke();

    ctx.font = `600 13.5px ${FONT_BODY}`;
    ctx.fillStyle = INK_DARK;
    ctx.fillText(
      `Girilen Brüt Referans Üzerinden Tahmini Ödenek:  Aylık ${formatTl(report.estimatedMonthlyTl)}  ·  12 Aylık ${formatTl(report.estimatedAnnualTl || 0)}`,
      MARGIN + 18,
      writer.y + 13
    );
    writer.y += 58;
  }

  // SECTION 1: 9-Category Summary Table
  writer.drawSectionTitle('Faaliyet Türü Bazlı Puan Özeti (Tablo 4)');

  const colWidths = [416, 130, 175, 175, 180]; // 1076
  const colX = [
    MARGIN,
    MARGIN + colWidths[0],
    MARGIN + colWidths[0] + colWidths[1],
    MARGIN + colWidths[0] + colWidths[1] + colWidths[2],
    MARGIN + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3],
  ];

  // Table header
  const headH = 36;
  ctx.fillStyle = palette.softBg;
  ctx.fillRect(MARGIN, writer.y, CONTENT_W, headH);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(MARGIN, writer.y, CONTENT_W, headH);

  ctx.font = `700 13.5px ${FONT_BODY}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText('Faaliyet Türü', colX[0] + 14, writer.y + 10);
  ctx.textAlign = 'right';
  ctx.fillText('Kayıt', colX[1] + colWidths[1] - 14, writer.y + 10);
  ctx.fillText('Ham Puan', colX[2] + colWidths[2] - 14, writer.y + 10);
  ctx.fillText('Tür Tavanı', colX[3] + colWidths[3] - 14, writer.y + 10);
  ctx.fillText('Net Puan', colX[4] + colWidths[4] - 14, writer.y + 10);
  ctx.textAlign = 'left';
  writer.y += headH;

  report.categories.forEach((cat, idx) => {
    const rowH = 34;
    if (idx % 2 === 1) {
      ctx.fillStyle = '#faf9f6';
      ctx.fillRect(MARGIN, writer.y, CONTENT_W, rowH);
    }
    ctx.strokeStyle = RULE_LIGHT;
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN, writer.y, CONTENT_W, rowH);

    ctx.font = `600 14px ${FONT_BODY}`;
    ctx.fillStyle = cat.includedCount > 0 ? INK_DARK : INK_SUBTLE;
    ctx.fillText(`${idx + 1}. ${cat.meta.label}`, colX[0] + 14, writer.y + 9);

    ctx.textAlign = 'right';
    ctx.font = `500 14px ${FONT_BODY}`;
    ctx.fillStyle = INK_MUTED;
    ctx.fillText(String(cat.includedCount), colX[1] + colWidths[1] - 14, writer.y + 9);
    ctx.fillText(formatScore(cat.rawPoints), colX[2] + colWidths[2] - 14, writer.y + 9);
    ctx.fillText(`${cat.meta.maxCap},00`, colX[3] + colWidths[3] - 14, writer.y + 9);

    ctx.font = `700 14px ${FONT_BODY}`;
    ctx.fillStyle = cat.cappedPoints > 0 ? palette.primary : INK_SUBTLE;
    ctx.fillText(
      `${formatScore(cat.cappedPoints)}${cat.isCapped ? ' (Tavan)' : ''}`,
      colX[4] + colWidths[4] - 14,
      writer.y + 9
    );
    ctx.textAlign = 'left';

    writer.y += rowH;
  });

  // Total Row
  const totH = 40;
  ctx.fillStyle = palette.primary;
  ctx.fillRect(MARGIN, writer.y, CONTENT_W, totH);
  ctx.font = `700 14.5px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GENEL TOPLAM (Üst Tavan: 100,00 · Alt Baraj: 30,00)', colX[0] + 14, writer.y + 11);
  ctx.textAlign = 'right';
  ctx.fillText(
    `${formatScore(report.cappedTotal)} Puan`,
    colX[4] + colWidths[4] - 14,
    writer.y + 11
  );
  ctx.textAlign = 'left';
  writer.y += totH + 26;

  // SECTION 2: Detailed Activities List
  const includedEntries = report.entries.filter((e) => e.entry.included);
  writer.drawSectionTitle(`Hesaba Dahil Edilen Faaliyet Detayları (${includedEntries.length} Kayıt)`);

  if (includedEntries.length === 0) {
    writer.ensureSpace(46);
    writer.ctx.font = `400 15px ${FONT_BODY}`;
    writer.ctx.fillStyle = INK_MUTED;
    writer.ctx.fillText('Henüz hesaba dahil edilen bir akademik faaliyet kaydı bulunmamaktadır.', MARGIN, writer.y);
    writer.y += 32;
  } else {
    const dCols = [48, 130, 628, 150, 120]; // 1076
    const dX = [
      MARGIN,
      MARGIN + dCols[0],
      MARGIN + dCols[0] + dCols[1],
      MARGIN + dCols[0] + dCols[1] + dCols[2],
      MARGIN + dCols[0] + dCols[1] + dCols[2] + dCols[3],
    ];

    const drawDetailHeader = () => {
      const c = writer.ctx;
      const h = 34;
      c.fillStyle = palette.softBg;
      c.fillRect(MARGIN, writer.y, CONTENT_W, h);
      c.strokeStyle = palette.border;
      c.lineWidth = 1;
      c.strokeRect(MARGIN, writer.y, CONTENT_W, h);

      c.font = `700 13px ${FONT_BODY}`;
      c.fillStyle = palette.primary;
      c.fillText('#', dX[0] + 14, writer.y + 9);
      c.fillText('Kategori', dX[1] + 10, writer.y + 9);
      c.fillText('Faaliyet / Eser Adı ve Katsayı Detayı', dX[2] + 10, writer.y + 9);
      c.fillText('Alt Tür Oranı', dX[3] + 10, writer.y + 9);
      c.textAlign = 'right';
      c.fillText('Puan', dX[4] + dCols[4] - 12, writer.y + 9);
      c.textAlign = 'left';
      writer.y += h;
    };

    writer.ensureSpace(90);
    drawDetailHeader();

    includedEntries.forEach((item, idx) => {
      const cMeasure = writer.ctx;
      cMeasure.font = `600 14px ${FONT_BODY}`;
      const titleLines = wrapLines(cMeasure, item.entry.title || item.subType.label, dCols[2] - 20);
      cMeasure.font = `400 12.5px ${FONT_BODY}`;
      const subLines = wrapLines(cMeasure, item.formulaText, dCols[2] - 20);
      const textH = titleLines.length * 19 + subLines.length * 17 + 18;
      const rowH = Math.max(44, textH);

      if (writer.y + rowH > CONTENT_BOTTOM) {
        writer.newPage(false);
        drawDetailHeader();
      }

      const c = writer.ctx;
      if (idx % 2 === 1) {
        c.fillStyle = '#faf9f6';
        c.fillRect(MARGIN, writer.y, CONTENT_W, rowH);
      }
      c.strokeStyle = RULE_LIGHT;
      c.lineWidth = 1;
      c.strokeRect(MARGIN, writer.y, CONTENT_W, rowH);

      c.font = `600 13.5px ${FONT_BODY}`;
      c.fillStyle = INK_MUTED;
      c.fillText(String(idx + 1), dX[0] + 14, writer.y + 10);

      c.font = `700 13px ${FONT_BODY}`;
      c.fillStyle = palette.primary;
      c.fillText(item.categoryMeta.shortLabel, dX[1] + 10, writer.y + 10);

      c.font = `600 14px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      titleLines.forEach((line, lIdx) => {
        c.fillText(line, dX[2] + 10, writer.y + 9 + lIdx * 19);
      });

      const subStartY = writer.y + 9 + titleLines.length * 19 + 2;
      c.font = `400 12.5px ${FONT_BODY}`;
      c.fillStyle = INK_MUTED;
      subLines.forEach((line, lIdx) => {
        c.fillText(line, dX[2] + 10, subStartY + lIdx * 17);
      });

      c.font = `500 13px ${FONT_BODY}`;
      c.fillStyle = INK_MUTED;
      c.fillText(`%${item.subType.ratePercent} (Baz ${formatScore(item.basePoints)})`, dX[3] + 10, writer.y + 10);

      c.textAlign = 'right';
      c.font = `700 14.5px ${FONT_BODY}`;
      c.fillStyle = INK_DARK;
      c.fillText(formatScore(item.effectivePoints), dX[4] + dCols[4] - 12, writer.y + 10);
      c.textAlign = 'left';

      writer.y += rowH;
    });

    writer.y += 20;
  }

  // Official Disclaimer Box
  writer.ensureSpace(78);
  const discCtx = writer.ctx;
  const discText =
    'Bilgilendirme Notu: Bu rapor, YÖK Akademik Teşvik Ödeneği Yönetmeliği (Tablo 1 kişi sayısı katsayısı ve Tablo 4 faaliyet oranları) esas alınarak kişisel ön hazırlık amacıyla üretilmiştir. Kesin puanlama ve ödenek değerlendirmesi Birim Akademik Teşvik Başvuru ve İnceleme Komisyonu ile Akademik Teşvik Düzenleme, Denetleme ve İtiraz Komisyonu kararlarına tabidir.';
  discCtx.font = `400 12.5px ${FONT_BODY}`;
  const discLines = wrapLines(discCtx, discText, CONTENT_W - 28);
  const discH = discLines.length * 18 + 20;

  drawRoundedRect(discCtx, MARGIN, writer.y, CONTENT_W, discH, 6);
  discCtx.fillStyle = '#faf8f4';
  discCtx.fill();
  discCtx.strokeStyle = RULE_STRONG;
  discCtx.lineWidth = 1;
  discCtx.stroke();

  discCtx.fillStyle = INK_MUTED;
  discLines.forEach((line, idx) => {
    discCtx.fillText(line, MARGIN + 14, writer.y + 10 + idx * 18);
  });

  writer.stampFooters(fullName);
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

export async function downloadIncentiveReportPdf(
  state: IncentiveCalculatorState,
  academicProfile: AcademicProfile
): Promise<{ filename: string; pageCount: number }> {
  const pages = await renderIncentiveReportPages(state, academicProfile);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage('a4', 'portrait');
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const slug = slugifyFileName(`${academicProfile.fullName || 'akademisyen'}-${state.year}`, 'tesvik');
  const filename = `akademik-tesvik-on-hesap-${slug}.pdf`;
  await savePdfDocument(pdf, filename, `Akademik Teşvik Ön Değerlendirme (${state.year})`);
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

export async function downloadIncentiveReportPng(
  state: IncentiveCalculatorState,
  academicProfile: AcademicProfile,
  options?: { pageIndex?: number; stitchAll?: boolean }
): Promise<{ filename: string; pageCount: number }> {
  const pages = await renderIncentiveReportPages(state, academicProfile);
  const slug = slugifyFileName(`${academicProfile.fullName || 'akademisyen'}-${state.year}`, 'tesvik');

  let targetCanvas: HTMLCanvasElement;
  let filename = `akademik-tesvik-on-hesap-${slug}.png`;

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
    filename = `akademik-tesvik-on-hesap-${slug}-tum-sayfalar.png`;
  } else {
    const safeIdx = Math.max(0, Math.min(pages.length - 1, options?.pageIndex ?? 0));
    targetCanvas = pages[safeIdx];
    filename = `akademik-tesvik-on-hesap-${slug}-sayfa-${safeIdx + 1}.png`;
  }

  const blob = await canvasToPngBlob(targetCanvas);
  await saveImageBlobToDevice(blob, {
    filename,
    title: `Akademik Teşvik Ön Değerlendirme (${state.year})`,
  });
  return { filename, pageCount: pages.length };
}
