/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Akademik Takvim PDF Dışa Aktarım Servisi
 */

import { jsPDF } from 'jspdf';
import { CalendarEvent } from '../types';
import { analyzeEvent } from '../utils/calendarHelpers';
import { registerTurkishFonts, setPdfTypography } from './pdfFonts';
import {
  formatPdfText,
  truncateTextToWidth,
  drawPillBadge,
  deliverPdf
} from './schedulePdfService';
import { FontThemeId } from './fontStorage';
import { getCurrentAcademicYear } from './utils';
import {
  PDF_PRINT_PALETTE,
  PDF_PAGE_MARGINS,
  setTextRgb,
  setFillRgb,
  setDrawRgb,
  drawEditorialTopRule,
  drawEditorialSectionHeader
} from './pdfPalette';

export interface AcademicCalendarPdfOptions {
  scopeLabel?: string;
  academicYearLabel?: string;
  sourceUrl?: string;
  fontThemeId?: FontThemeId;
}

const STANDARD_TERM_ORDER = ['Güz Yarıyılı', 'Bahar Yarıyılı', 'Yaz Okulu', 'Resmi Tatiller', 'Lisansüstü'];

function getCategoryBadgeConfig(type: CalendarEvent['type']): {
  label: string;
  variant: 'amber' | 'emerald' | 'burgundy' | 'gray' | 'teal';
} {
  switch (type) {
    case 'exam':
      return { label: 'Sınav & Not', variant: 'burgundy' };
    case 'registration':
      return { label: 'Kayıt & Başvuru', variant: 'amber' };
    case 'holiday':
      return { label: 'Resmi Tatil', variant: 'gray' };
    default:
      return { label: 'Ders & Süreç', variant: 'gray' };
  }
}

function formatCompactPdfDate(startStr: string, endStr?: string): string {
  if (!startStr) return 'Tarih Belirtilmedi';
  const formatSingle = (iso: string) => {
    const parts = iso.split('-').map(Number);
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
      return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return iso;
  };

  const s = formatSingle(startStr);
  if (endStr && endStr !== startStr) {
    const e = formatSingle(endStr);
    return `${s} – ${e}`;
  }
  return s;
}

export function buildAcademicCalendarPdfDoc(
  events: CalendarEvent[],
  options: AcademicCalendarPdfOptions = {}
): { doc: jsPDF; filename: string } | null {
  if (!events || events.length === 0) {
    return null;
  }

  const academicYearLabel = options.academicYearLabel || getCurrentAcademicYear();
  const scopeLabel = options.scopeLabel || 'Tüm Akademik Takvim';

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  registerTurkishFonts(doc, options.fontThemeId);

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = PDF_PAGE_MARGINS.side; // 18mm
  const marginTop = PDF_PAGE_MARGINS.top; // 18mm
  const contentWidth = pageWidth - marginX * 2; // 174mm
  const bottomMargin = PDF_PAGE_MARGINS.bottom; // 20mm

  let currentY = marginTop;

  const generatedDate = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const drawPageHeader = (isFirstPage: boolean) => {
    if (isFirstPage) {
      const ruleHeight = drawEditorialTopRule(doc, marginX, currentY, contentWidth);
      currentY += ruleHeight + 6.4;

      setPdfTypography(doc, 'heading', 'bold');
      doc.setFontSize(12);
      setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.text('K7AÜ KAMPÜS DİJİTAL', marginX, currentY);

      drawPillBadge(doc, `Oluşturma: ${generatedDate}`, pageWidth - marginX, currentY - 4.2, 'gray', true);

      currentY += 6.2;

      setPdfTypography(doc, 'heading', 'bold');
      doc.setFontSize(16);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      doc.text(formatPdfText(`${academicYearLabel} Akademik Takvimi`), marginX, currentY);

      currentY += 5.4;

      setPdfTypography(doc, 'body', 'normal');
      doc.setFontSize(8.6);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      const subText = `Kilis 7 Aralık Üniversitesi • Kapsam: ${scopeLabel}`;
      doc.text(truncateTextToWidth(doc, formatPdfText(subText), contentWidth), marginX, currentY);

      currentY += 4.5;
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.35);
      doc.line(marginX, currentY, pageWidth - marginX, currentY);
      currentY += 5.5;
    } else {
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.2);
      setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.text('K7AÜ KAMPÜS DİJİTAL', marginX, currentY);

      setPdfTypography(doc, 'body', 'normal');
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text(
        truncateTextToWidth(
          doc,
          formatPdfText(`${academicYearLabel} Akademik Takvim • ${scopeLabel}`),
          contentWidth - 48
        ),
        pageWidth - marginX,
        currentY,
        { align: 'right' }
      );

      currentY += 3.5;
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.3);
      doc.line(marginX, currentY, pageWidth - marginX, currentY);
      currentY += 5.5;
    }
  };

  const drawPageFooter = (pageNum: number, totalPages: number) => {
    const footerY = pageHeight - PDF_PAGE_MARGINS.footerOffset;
    setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
    doc.setLineWidth(0.3);
    doc.line(marginX, footerY - 2.5, pageWidth - marginX, footerY - 2.5);

    setPdfTypography(doc, 'body', 'normal');
    doc.setFontSize(7.5);
    setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
    const sourceLabel = options.sourceUrl
      ? `K7AÜ Kampüs Dijital • Kaynak: ${options.sourceUrl.replace(/^https?:\/\//, '')}`
      : 'K7AÜ Kampüs Dijital • Resmi Akademik Takvim';
    doc.text(truncateTextToWidth(doc, formatPdfText(sourceLabel), contentWidth - 30), marginX, footerY);
    doc.text(`Sayfa ${pageNum} / ${totalPages}`, pageWidth - marginX, footerY, { align: 'right' });
  };

  const ensureSpace = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - bottomMargin) {
      doc.addPage();
      currentY = marginTop;
      drawPageHeader(false);
    }
  };

  // Sort events chronologically
  const sortedEvents = [...events].sort((a, b) => {
    const tA = a.date ? new Date(a.date).getTime() : 0;
    const tB = b.date ? new Date(b.date).getTime() : 0;
    return tA - tB;
  });

  // Group events by term
  const termGroupsMap = new Map<string, CalendarEvent[]>();
  for (const ev of sortedEvents) {
    const term = ev.term || 'Genel';
    if (!termGroupsMap.has(term)) termGroupsMap.set(term, []);
    termGroupsMap.get(term)!.push(ev);
  }

  const presentTerms = Array.from(termGroupsMap.keys());
  const orderedTerms = [
    ...STANDARD_TERM_ORDER.filter((t) => presentTerms.includes(t)),
    ...presentTerms.filter((t) => !STANDARD_TERM_ORDER.includes(t))
  ];

  // Category counts
  const examCount = sortedEvents.filter((e) => e.type === 'exam').length;
  const regCount = sortedEvents.filter((e) => e.type === 'registration').length;
  const holidayCount = sortedEvents.filter((e) => e.type === 'holiday').length;

  // 1. First Page Header & Summary Card
  drawPageHeader(true);

  ensureSpace(20);
  setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
  setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
  doc.setLineWidth(0.32);
  doc.roundedRect(marginX, currentY, contentWidth, 15.5, 1.6, 1.6, 'FD');

  setPdfTypography(doc, 'heading', 'bold');
  doc.setFontSize(9.2);
  setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
  doc.text('TAKVİM ÖZETİ', marginX + 4.5, currentY + 5.8);

  setPdfTypography(doc, 'body', 'normal');
  doc.setFontSize(8.2);
  setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
  doc.text(
    truncateTextToWidth(
      doc,
      formatPdfText(
        `Toplam Etkinlik: ${sortedEvents.length}  |  Dönem: ${orderedTerms.length}  |  Sınav: ${examCount}  |  Kayıt & Başvuru: ${regCount}  |  Resmi Tatil: ${holidayCount}`
      ),
      contentWidth - 9
    ),
    marginX + 4.5,
    currentY + 11.8
  );

  currentY += 20.5;

  // 2. Render Term Sections (174mm contentWidth with 18mm side margins)
  const dateColWidth = 46;
  const badgeColReserve = 34;
  const titleColX = marginX + dateColWidth + 4;
  const titleMaxWidth = contentWidth - dateColWidth - badgeColReserve - 8;

  for (const term of orderedTerms) {
    const termEvents = termGroupsMap.get(term) || [];
    if (termEvents.length === 0) continue;

    // Ensure banner + at least 1 row stay together
    ensureSpace(26);

    const bannerH = drawEditorialSectionHeader(doc, {
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 8.0,
      title: formatPdfText(term.toUpperCase()),
      rightMeta: `${termEvents.length} Etkinlik`,
      titleFontSize: 9.2
    });

    currentY += bannerH + 2.2;

    for (let idx = 0; idx < termEvents.length; idx++) {
      const ev = termEvents[idx];
      const info = analyzeEvent(ev);
      const dateDisplay = formatCompactPdfDate(ev.date, ev.endDate);
      const durationDisplay = info.isRange
        ? info.durationWeeks && info.durationWeeks >= 2
          ? `${info.durationDays} gün (~${info.durationWeeks} hafta)`
          : `${info.durationDays} gün`
        : info.startFormatted.dayName || '';

      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.5);
      const wrappedTitle = doc.splitTextToSize(formatPdfText(ev.title), titleMaxWidth);

      const titleLineH = 4.3;
      const titleBlockH = wrappedTitle.length * titleLineH;
      const dateBlockH = durationDisplay ? 9.2 : 5.2;
      const rowHeight = Math.max(12.2, Math.max(titleBlockH, dateBlockH) + 5.2);

      ensureSpace(rowHeight + 1.5);

      // Clean alternating paper surface
      if (idx % 2 === 0) {
        setFillRgb(doc, PDF_PRINT_PALETTE.white);
      } else {
        setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
      }
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.22);
      doc.rect(marginX, currentY, contentWidth, rowHeight, 'FD');

      // Subtle thin burgundy edge marker solely for exam rows
      if (ev.type === 'exam') {
        setFillRgb(doc, PDF_PRINT_PALETTE.burgundy);
        doc.rect(marginX, currentY, 0.9, rowHeight, 'F');
      }

      // Left Date Column
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(7.9);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      doc.text(truncateTextToWidth(doc, formatPdfText(dateDisplay), dateColWidth - 2), marginX + 3.2, currentY + 5.0);

      if (durationDisplay) {
        setPdfTypography(doc, 'body', 'normal');
        doc.setFontSize(7.2);
        setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
        doc.text(truncateTextToWidth(doc, formatPdfText(durationDisplay), dateColWidth - 2), marginX + 3.2, currentY + 9.2);
      }

      // Middle Title Column
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.5);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      let lineY = currentY + 5.1;
      for (const line of wrappedTitle) {
        doc.text(line, titleColX, lineY);
        lineY += titleLineH;
      }

      // Right Category Pill
      const badgeCfg = getCategoryBadgeConfig(ev.type);
      drawPillBadge(doc, badgeCfg.label, pageWidth - marginX - 3, currentY + 2.4, badgeCfg.variant, true);

      currentY += rowHeight + 1.4;
    }

    currentY += 4.2;
  }

  // Footers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageFooter(p, totalPages);
  }

  const safeSlug = scopeLabel
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const filename = `K7AU_Akademik_Takvim_${safeSlug || 'Tumu'}.pdf`;
  return { doc, filename };
}

export async function generateAcademicCalendarPdf(
  events: CalendarEvent[],
  options: AcademicCalendarPdfOptions = {}
): Promise<{ success: boolean; message: string }> {
  const built = buildAcademicCalendarPdfDoc(events, options);
  if (!built) {
    return { success: false, message: 'Dışa aktarılacak akademik takvim etkinliği bulunamadı.' };
  }
  const delivery = await deliverPdf(built.doc, built.filename, {
    text: 'K7AÜ Kampüs Dijital Akademik Takvim PDF Raporu',
    dialogTitle: 'Akademik Takvim PDF Dosyasını Kaydet / Paylaş'
  });
  return {
    success: delivery.success,
    message: delivery.message
  };
}
