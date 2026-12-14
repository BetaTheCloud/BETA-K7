/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Bologna Ders Bilgi Sistemi PDF Dışa Aktarım Servisi
 */

import { jsPDF } from 'jspdf';
import { BolognaCourse } from '../types';
import { registerTurkishFonts, setPdfTypography } from './pdfFonts';
import {
  formatPdfText,
  truncateTextToWidth,
  drawPillBadge,
  deliverPdf
} from './schedulePdfService';
import { FontThemeId } from './fontStorage';
import {
  PDF_PRINT_PALETTE,
  PDF_PAGE_MARGINS,
  setTextRgb,
  setFillRgb,
  setDrawRgb,
  drawEditorialTopRule,
  drawEditorialSectionHeader
} from './pdfPalette';

export interface BolognaCurriculumPdfOptions {
  degreeName?: string;
  facultyName?: string;
  departmentName: string;
  courses: BolognaCourse[];
  searchFilter?: string;
  fontThemeId?: FontThemeId;
}

export interface BolognaCoursePdfOptions {
  degreeName?: string;
  facultyName?: string;
  departmentName?: string;
  course: BolognaCourse;
  semesterTitle?: string;
  fontThemeId?: FontThemeId;
}

function getSemesterPdfTitle(
  semester: number,
  degreeName?: string
): {
  title: string;
  classText: string;
  termText: string;
} {
  if (semester === 0) {
    return {
      title: 'Hazırlık Sınıfı (Yabancı Dil)',
      classText: 'Hazırlık Sınıfı',
      termText: 'Yabancı Dil Eğitimi'
    };
  }
  const termText = semester % 2 === 1 ? 'Güz Dönemi' : 'Bahar Dönemi';
  const normalizedDegree = (degreeName || '').toLocaleLowerCase('tr');
  if (normalizedDegree.includes('doktora')) {
    return {
      title: `${semester}. Yarıyıl (Doktora - ${termText})`,
      classText: 'Doktora',
      termText
    };
  }
  if (normalizedDegree.includes('yüksek lisans') || normalizedDegree.includes('yuksek lisans')) {
    return {
      title: `${semester}. Yarıyıl (Yüksek Lisans - ${termText})`,
      classText: 'Yüksek Lisans',
      termText
    };
  }
  const grade = Math.ceil(semester / 2);
  return {
    title: `${semester}. Yarıyıl (${grade}. Sınıf - ${termText})`,
    classText: `${grade}. Sınıf`,
    termText
  };
}

function slugifyFilename(input: string): string {
  return (input || 'Bologna')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

/**
 * Generates an A4 multi-page PDF document for an entire Bologna department curriculum (grouped by semester).
 */
export function buildBolognaCurriculumPdfDoc(
  options: BolognaCurriculumPdfOptions
): { doc: jsPDF; filename: string } | null {
  const { degreeName, facultyName, departmentName, courses, searchFilter, fontThemeId } = options;
  if (!courses || courses.length === 0) {
    return null;
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  registerTurkishFonts(doc, fontThemeId);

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

      const reportBadge = drawPillBadge(
        doc,
        `Rapor: ${generatedDate}`,
        pageWidth - marginX,
        currentY - 4.2,
        'gray',
        true
      );

      setPdfTypography(doc, 'heading', 'bold');
      doc.setFontSize(12);
      setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.text(
        truncateTextToWidth(
          doc,
          'K7AÜ KAMPÜS DİJİTAL • BOLOGNA',
          contentWidth - reportBadge.width - 4
        ),
        marginX,
        currentY
      );
      currentY += 9.4;

      setPdfTypography(doc, 'heading', 'bold');
      doc.setFontSize(15.5);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      const wrappedDeptTitle = doc.splitTextToSize(
        formatPdfText(`${departmentName} Ders Planı`),
        contentWidth
      );
      for (let i = 0; i < wrappedDeptTitle.length; i++) {
        doc.text(wrappedDeptTitle[i], marginX, currentY);
        if (i < wrappedDeptTitle.length - 1) {
          currentY += 6.8;
        }
      }
      currentY += 5.8;

      const metaLine = [degreeName, facultyName].filter(Boolean).join(' • ') || 'Kilis 7 Aralık Üniversitesi';
      setPdfTypography(doc, 'body', 'normal');
      doc.setFontSize(8.6);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text(truncateTextToWidth(doc, formatPdfText(metaLine), contentWidth), marginX, currentY);

      currentY += 4.5;
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.35);
      doc.line(marginX, currentY, pageWidth - marginX, currentY);
      currentY += 5.5;
    } else {
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.2);
      setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.text('K7AÜ BOLOGNA BİLGİ SİSTEMİ', marginX, currentY);

      setPdfTypography(doc, 'body', 'normal');
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text(
        truncateTextToWidth(doc, formatPdfText(`${departmentName} Müfredatı`), contentWidth - 65),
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
    doc.text(
      truncateTextToWidth(doc, formatPdfText(`K7AÜ Kampüs Dijital • ${departmentName} Bologna Müfredatı`), contentWidth - 30),
      marginX,
      footerY
    );
    doc.text(`Sayfa ${pageNum} / ${totalPages}`, pageWidth - marginX, footerY, { align: 'right' });
  };

  const ensureSpace = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - bottomMargin) {
      doc.addPage();
      currentY = marginTop;
      drawPageHeader(false);
    }
  };

  // Group courses by semester
  const semesterNums = Array.from(new Set<number>(courses.map((c) => c.semester))).sort((a, b) => a - b);
  const totalEctsAll = courses.reduce((sum, c) => sum + (Number(c.ects) || 0), 0);
  const compulsoryCount = courses.filter((c) => (c.type || '').toLowerCase().includes('zorunlu')).length;
  const electiveCount = courses.length - compulsoryCount;

  // 1. Header & Overview Box
  drawPageHeader(true);

  ensureSpace(20);
  setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
  setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
  doc.setLineWidth(0.32);
  doc.roundedRect(marginX, currentY, contentWidth, searchFilter?.trim() ? 20 : 15.5, 1.6, 1.6, 'FD');

  setPdfTypography(doc, 'heading', 'bold');
  doc.setFontSize(9.2);
  setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
  doc.text('MÜFREDAT ÖZETİ', marginX + 4.5, currentY + 5.8);

  setPdfTypography(doc, 'body', 'normal');
  doc.setFontSize(8.2);
  setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
  doc.text(
    truncateTextToWidth(
      doc,
      formatPdfText(
        `Toplam Ders: ${courses.length}  |  Yarıyıl: ${semesterNums.length}  |  Zorunlu: ${compulsoryCount}  |  Seçmeli: ${electiveCount}  |  Toplam AKTS: ${totalEctsAll}`
      ),
      contentWidth - 9
    ),
    marginX + 4.5,
    currentY + 11.8
  );

  if (searchFilter?.trim()) {
    setPdfTypography(doc, 'body', 'bold');
    doc.setFontSize(7.6);
    setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
    doc.text(
      truncateTextToWidth(doc, formatPdfText(`Uygulanan Arama Filtresi: "${searchFilter.trim()}"`), contentWidth - 9),
      marginX + 4.5,
      currentY + 16.8
    );
    currentY += 25;
  } else {
    currentY += 20.5;
  }

  // Column geometry dynamically fitted inside 174mm contentWidth (18mm side margins)
  const codeColX = marginX + 3;
  const nameColX = marginX + 26;
  const ectsColX = marginX + contentWidth - 7;
  const creditColX = marginX + contentWidth - 23;
  const typeColX = marginX + contentWidth - 49;
  const nameMaxWidth = typeColX - nameColX - 4;

  // 2. Render each Semester
  for (const sem of semesterNums) {
    const semCourses = courses.filter((c) => c.semester === sem);
    if (semCourses.length === 0) continue;

    const semInfo = getSemesterPdfTitle(sem, degreeName);
    const semEcts = semCourses.reduce((sum, c) => sum + (Number(c.ects) || 0), 0);

    // Ensure banner + column header + at least 1 row stay together
    ensureSpace(28);

    const bannerH = drawEditorialSectionHeader(doc, {
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 8.2,
      title: formatPdfText(semInfo.title),
      rightMeta: formatPdfText(`${semCourses.length} Ders • ${semEcts} AKTS`),
      titleFontSize: 9.2
    });

    currentY += bannerH + 1.5;

    const drawCurriculumTableHeader = () => {
      setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.25);
      doc.rect(marginX, currentY, contentWidth, 6.2, 'FD');
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(7.2);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text('KODU', codeColX, currentY + 4.3);
      doc.text('DERS ADI', nameColX, currentY + 4.3);
      doc.text('TÜRÜ', typeColX, currentY + 4.3);
      doc.text('KREDİ', creditColX, currentY + 4.3, { align: 'center' });
      doc.text('AKTS', ectsColX, currentY + 4.3, { align: 'center' });
      currentY += 6.4;
    };

    // Table Sub-header
    drawCurriculumTableHeader();

    for (let i = 0; i < semCourses.length; i++) {
      const course = semCourses[i];
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.2);
      const wrappedName = doc.splitTextToSize(formatPdfText(course.name || 'Ders'), nameMaxWidth);
      const lineH = 4.2;
      const rowH = Math.max(9.2, wrappedName.length * lineH + 4.2);

      const prevPages = doc.getNumberOfPages();
      ensureSpace(rowH + 1);
      if (doc.getNumberOfPages() > prevPages) {
        drawCurriculumTableHeader();
      }

      if (i % 2 === 0) {
        setFillRgb(doc, PDF_PRINT_PALETTE.white);
      } else {
        setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
      }
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.2);
      doc.rect(marginX, currentY, contentWidth, rowH, 'FD');

      // Code
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(7.9);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      doc.text(truncateTextToWidth(doc, formatPdfText(course.code || '-'), 22), codeColX, currentY + 5.2);

      // Name (wrapped)
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.2);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      let ny = currentY + 5.0;
      for (const line of wrappedName) {
        doc.text(line, nameColX, ny);
        ny += lineH;
      }

      // Type text (sparse burgundy highlight for Zorunlu, quiet ink for Seçmeli)
      const isZorunlu = (course.type || '').toLowerCase().includes('zorunlu');
      setPdfTypography(doc, 'body', isZorunlu ? 'bold' : 'normal');
      doc.setFontSize(7.4);
      setTextRgb(doc, isZorunlu ? PDF_PRINT_PALETTE.burgundy : PDF_PRINT_PALETTE.inkSecondary);
      doc.text(formatPdfText(course.type || 'Zorunlu'), typeColX, currentY + 5.2);

      // Credit
      setPdfTypography(doc, 'body', 'normal');
      doc.setFontSize(8.0);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text(formatPdfText(String(course.credit ?? '-')), creditColX, currentY + 5.2, { align: 'center' });

      // AKTS
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.2);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      doc.text(formatPdfText(String(course.ects ?? '-')), ectsColX, currentY + 5.2, { align: 'center' });

      currentY += rowH;
    }

    currentY += 5.0;
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageFooter(p, totalPages);
  }

  const filename = `K7AU_Bologna_${slugifyFilename(departmentName)}_Mufredat.pdf`;
  return { doc, filename };
}

/**
 * Generates an A4 PDF document for a single Bologna course syllabus (description, outcomes, weekly topics).
 */
export function buildBolognaCoursePdfDoc(
  options: BolognaCoursePdfOptions
): { doc: jsPDF; filename: string } | null {
  const { degreeName, facultyName, departmentName, course, semesterTitle, fontThemeId } = options;
  if (!course) return null;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  registerTurkishFonts(doc, fontThemeId);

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
  const semInfo = getSemesterPdfTitle(course.semester, degreeName);
  const resolvedSemesterTitle = semesterTitle || semInfo.title;

  const drawPageHeader = (isFirstPage: boolean) => {
    if (isFirstPage) {
      const ruleHeight = drawEditorialTopRule(doc, marginX, currentY, contentWidth);
      currentY += ruleHeight + 6.4;

      const reportBadge = drawPillBadge(
        doc,
        `Rapor: ${generatedDate}`,
        pageWidth - marginX,
        currentY - 4.2,
        'gray',
        true
      );

      setPdfTypography(doc, 'heading', 'bold');
      doc.setFontSize(11.8);
      setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.text(
        truncateTextToWidth(
          doc,
          'K7AÜ KAMPÜS DİJİTAL • BOLOGNA DERS BİLGİ FORMU',
          contentWidth - reportBadge.width - 4
        ),
        marginX,
        currentY
      );
      currentY += 5.2;

      // Badges row: Code + Type + Semester (wraps cleanly if row exceeds content width)
      const badgeItems: Array<{ text: string; variant: 'amber' | 'burgundy' | 'teal' | 'gray' }> = [
        { text: course.code || 'DERS', variant: 'amber' },
        {
          text: course.type || 'Zorunlu',
          variant: (course.type || '').toLowerCase().includes('zorunlu') ? 'burgundy' : 'gray'
        },
        { text: resolvedSemesterTitle, variant: 'gray' }
      ];

      let bx = marginX;
      let badgeY = currentY;
      const badgeGapX = 2.5;
      const badgeRowStep = 6.6;
      for (const badge of badgeItems) {
        const cleanBadgeText = formatPdfText(badge.text);
        setPdfTypography(doc, 'body', 'bold');
        doc.setFontSize(7.5);
        const estimatedWidth = doc.getTextWidth(cleanBadgeText) + 6.5;
        if (bx > marginX && bx + estimatedWidth > pageWidth - marginX) {
          bx = marginX;
          badgeY += badgeRowStep;
        }
        const drawn = drawPillBadge(doc, badge.text, bx, badgeY, badge.variant, false);
        bx += drawn.width + badgeGapX;
      }

      // Badge pill bottom is at badgeY + 5.2; 16pt uppercase Turkish ascenders rise ~5.6mm above baseline.
      // Placing the title baseline at badgeY + 14.8 preserves ~4.0mm of clear breathing room below badges.
      currentY = badgeY + 14.8;

      // Course Title (wrapped)
      setPdfTypography(doc, 'heading', 'bold');
      doc.setFontSize(16);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      const wrappedTitle = doc.splitTextToSize(formatPdfText(course.name), contentWidth);
      for (let i = 0; i < wrappedTitle.length; i++) {
        doc.text(wrappedTitle[i], marginX, currentY);
        if (i < wrappedTitle.length - 1) {
          currentY += 7.2;
        }
      }

      // Breadcrumb context
      const contextStr = [degreeName, facultyName, departmentName].filter(Boolean).join(' • ');
      if (contextStr) {
        currentY += 6.0;
        setPdfTypography(doc, 'body', 'normal');
        doc.setFontSize(8.4);
        setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
        doc.text(truncateTextToWidth(doc, formatPdfText(contextStr), contentWidth), marginX, currentY);
        currentY += 4.6;
      } else {
        currentY += 4.6;
      }

      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.35);
      doc.line(marginX, currentY, pageWidth - marginX, currentY);
      currentY += 6;
    } else {
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.2);
      setTextRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.text(
        truncateTextToWidth(doc, formatPdfText(`${course.code} • ${course.name}`), contentWidth - 52),
        marginX,
        currentY
      );

      setPdfTypography(doc, 'body', 'normal');
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text('Bologna Ders Bilgi Paketi', pageWidth - marginX, currentY, { align: 'right' });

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
    doc.text(
      truncateTextToWidth(doc, formatPdfText(`K7AÜ Kampüs Dijital • ${course.code} ${course.name}`), contentWidth - 30),
      marginX,
      footerY
    );
    doc.text(`Sayfa ${pageNum} / ${totalPages}`, pageWidth - marginX, footerY, { align: 'right' });
  };

  const ensureSpace = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - bottomMargin) {
      doc.addPage();
      currentY = marginTop;
      drawPageHeader(false);
    }
  };

  drawPageHeader(true);

  // 1. Metrics Grid (4 cards)
  ensureSpace(22);
  const metricGap = 3.5;
  const metricW = (contentWidth - metricGap * 3) / 4;
  const metricH = 16;
  const metrics = [
    { label: 'AKTS KREDİSİ', value: String(course.ects ?? '-') },
    { label: 'YEREL KREDİ', value: String(course.credit ?? '-') },
    { label: 'DÖNEM / SINIF', value: course.semester === 0 ? 'Hazırlık' : `${course.semester}. Yarıyıl` },
    { label: 'EĞİTİM DİLİ', value: course.language || 'Türkçe' }
  ];

  metrics.forEach((m, idx) => {
    const x = marginX + idx * (metricW + metricGap);
    setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
    setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, currentY, metricW, metricH, 1.4, 1.4, 'FD');

    // Single focal burgundy hairline on the primary AKTS metric card
    if (idx === 0) {
      setFillRgb(doc, PDF_PRINT_PALETTE.burgundy);
      doc.rect(x + 0.5, currentY, metricW - 1.0, 0.7, 'F');
    }

    setPdfTypography(doc, 'body', 'bold');
    doc.setFontSize(6.8);
    setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
    doc.text(formatPdfText(m.label), x + metricW / 2, currentY + 5.4, { align: 'center' });

    setPdfTypography(doc, 'heading', 'bold');
    doc.setFontSize(11);
    setTextRgb(doc, idx === 0 ? PDF_PRINT_PALETTE.burgundy : PDF_PRINT_PALETTE.inkPrimary);
    doc.text(truncateTextToWidth(doc, formatPdfText(m.value), metricW - 4), x + metricW / 2, currentY + 12.2, {
      align: 'center'
    });
  });

  currentY += metricH + 7;

  // Helper section banner (restrained 2-color editorial band)
  const drawSectionBanner = (title: string, followedBy: 'text' | 'box' = 'text') => {
    ensureSpace(18);
    const bannerH = drawEditorialSectionHeader(doc, {
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 7.6,
      title: formatPdfText(title),
      titleFontSize: 9.0
    });
    // For text sections, add bannerH + ~3.2mm gap + ~2.8mm ascender height so line 1 never touches the bar.
    // For box/table sections, rects draw downward from currentY so bannerH + 2.2mm gives clean spacing.
    currentY += followedBy === 'box' ? bannerH + 2.2 : bannerH + 6.0;
  };

  // 2. Dersin Amacı ve Kapsamı
  drawSectionBanner('DERSİN AMACI VE KAPSAMI', 'text');
  setPdfTypography(doc, 'body', 'normal');
  doc.setFontSize(8.8);
  setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
  const descText = formatPdfText(
    course.description || 'Ders içeriği üniversite Bologna Bilgi Paketi sisteminden alınmıştır.'
  );
  const descLines = doc.splitTextToSize(descText, contentWidth - 4);
  for (const line of descLines) {
    ensureSpace(5.5);
    doc.text(line, marginX + 2, currentY);
    currentY += 4.9;
  }
  currentY += 4.5;

  // 3. Öğrenme Çıktıları ve Kazanımlar
  drawSectionBanner('ÖĞRENME ÇIKTILARI VE KAZANIMLAR', 'text');
  if (course.outcomes && course.outcomes.length > 0) {
    for (let idx = 0; idx < course.outcomes.length; idx++) {
      const outcomeText = formatPdfText(`${idx + 1}. ${course.outcomes[idx]}`);
      setPdfTypography(doc, 'body', 'normal');
      doc.setFontSize(8.6);
      const outLines = doc.splitTextToSize(outcomeText, contentWidth - 6);
      for (const line of outLines) {
        ensureSpace(5.4);
        setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
        doc.text(line, marginX + 2.5, currentY);
        currentY += 4.8;
      }
      currentY += 1.2;
    }
  } else {
    ensureSpace(8);
    setPdfTypography(doc, 'body', 'normal');
    doc.setFontSize(8.4);
    setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
    doc.text(formatPdfText('Bu ders için tanımlanmış temel öğrenme çıktıları mevcuttur.'), marginX + 2, currentY);
    currentY += 6;
  }
  currentY += 3.5;

  // 4. Haftalık Ders Konu Planı (if available)
  if (course.weeklyTopics && course.weeklyTopics.length > 0) {
    drawSectionBanner('HAFTALIK DERS KONU PLANI', 'box');

    const weekColW = 24;
    const topicColX = marginX + weekColW + 3;
    const topicMaxW = contentWidth - weekColW - 6;

    const drawWeeklyTableHeader = () => {
      setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.25);
      doc.rect(marginX, currentY, contentWidth, 6.2, 'FD');
      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(7.4);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      doc.text('HAFTA', marginX + 3, currentY + 4.3);
      doc.text('KONU BAŞLIĞI', topicColX, currentY + 4.3);
      currentY += 6.4;
    };

    // Header bar
    ensureSpace(14);
    drawWeeklyTableHeader();

    for (let wIdx = 0; wIdx < course.weeklyTopics.length; wIdx++) {
      const topic = course.weeklyTopics[wIdx];
      setPdfTypography(doc, 'body', 'normal');
      doc.setFontSize(8.3);
      const wrappedTopic = doc.splitTextToSize(formatPdfText(topic.topic || '-'), topicMaxW);
      const rowH = Math.max(8.2, wrappedTopic.length * 4.3 + 3.6);

      const prevPages = doc.getNumberOfPages();
      ensureSpace(rowH + 1);
      if (doc.getNumberOfPages() > prevPages) {
        drawWeeklyTableHeader();
      }

      if (wIdx % 2 === 0) {
        setFillRgb(doc, PDF_PRINT_PALETTE.white);
      } else {
        setFillRgb(doc, PDF_PRINT_PALETTE.paperBg);
      }
      setDrawRgb(doc, PDF_PRINT_PALETTE.paperBorder);
      doc.setLineWidth(0.2);
      doc.rect(marginX, currentY, contentWidth, rowH, 'FD');

      setPdfTypography(doc, 'body', 'bold');
      doc.setFontSize(8.0);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkPrimary);
      doc.text(formatPdfText(`${topic.week}. Hafta`), marginX + 3, currentY + 4.9);

      setPdfTypography(doc, 'body', 'normal');
      doc.setFontSize(8.3);
      setTextRgb(doc, PDF_PRINT_PALETTE.inkSecondary);
      let ty = currentY + 4.9;
      for (const line of wrappedTopic) {
        doc.text(line, topicColX, ty);
        ty += 4.3;
      }

      currentY += rowH;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageFooter(p, totalPages);
  }

  const filename = `K7AU_Bologna_${slugifyFilename(course.code || 'Ders')}_${slugifyFilename(course.name)}.pdf`;
  return { doc, filename };
}

export async function generateBolognaCurriculumPdf(
  options: BolognaCurriculumPdfOptions
): Promise<{ success: boolean; message: string }> {
  const built = buildBolognaCurriculumPdfDoc(options);
  if (!built) {
    return { success: false, message: 'Dışa aktarılacak Bologna ders planı bulunamadı.' };
  }
  const delivery = await deliverPdf(built.doc, built.filename, {
    text: `K7AÜ Bologna Ders Planı - ${options.departmentName}`,
    dialogTitle: 'Bologna Müfredat PDF Dosyasını Kaydet / Paylaş'
  });
  return { success: delivery.success, message: delivery.message };
}

export async function generateBolognaCoursePdf(
  options: BolognaCoursePdfOptions
): Promise<{ success: boolean; message: string }> {
  const built = buildBolognaCoursePdfDoc(options);
  if (!built) {
    return { success: false, message: 'Dışa aktarılacak ders bilgisi bulunamadı.' };
  }
  const delivery = await deliverPdf(built.doc, built.filename, {
    text: `K7AÜ Bologna Ders Bilgi Formu - ${options.course.code} ${options.course.name}`,
    dialogTitle: 'Ders Bilgi Formu PDF Dosyasını Kaydet / Paylaş'
  });
  return { success: delivery.success, message: delivery.message };
}
