/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Sınırlı 2 Renkli Baskı & Editoryal PDF Paleti
 *
 * Koyu Mürekkep:   #1c1917 (birincil) / #334155 (ikincil gövde & meta)
 * Kurumsal Bordo:  #8a2a43 (yalnızca ince vurgu çizgileri ve tekil vurgular, < %10 alan)
 * Sıcak Kâğıt:     #f7f5f0 (zemin / satır tonu) / #e2ddd3 (ince çizgi ve kenarlık)
 */

import { jsPDF } from 'jspdf';
import { setPdfTypography } from './pdfFonts';

export type RgbTuple = readonly [number, number, number];

export const PDF_PRINT_PALETTE = {
  /** Primary Dark Ink (#1c1917) — titles, primary headings, strong values */
  inkPrimary: [28, 25, 23] as RgbTuple,
  /** Secondary Dark Ink (#334155) — body copy, table metadata, captions, footers */
  inkSecondary: [51, 65, 85] as RgbTuple,
  /** Institutional Burgundy (#8a2a43) — strictly < 10% page area: thin rules & focal accents */
  burgundy: [138, 42, 67] as RgbTuple,
  /** Warm Paper Gray fill (#f7f5f0) — summary cards, table headers, zebra rows, section bands */
  paperBg: [247, 245, 240] as RgbTuple,
  /** Warm Paper Gray border (#e2ddd3) — crisp hairlines, card borders, dividers */
  paperBorder: [226, 221, 211] as RgbTuple,
  /** Pure Paper White (#ffffff) — primary canvas and alternating table rows */
  white: [255, 255, 255] as RgbTuple
} as const;

/**
 * Real print-safe A4 paper margins (18–20 mm) across all PDF templates:
 * - side: 18 mm left & right (contentWidth = 174 mm on A4 210 mm)
 * - top:  18 mm top margin on page 1 and continuation pages
 * - bottom: 20 mm bottom safety zone above the running footer
 * - footerOffset: 11 mm baseline offset from the physical bottom paper edge
 */
export const PDF_PAGE_MARGINS = {
  side: 18,
  top: 18,
  bottom: 20,
  footerOffset: 11
} as const;

export function setTextRgb(doc: jsPDF, rgb: RgbTuple): void {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

export function setFillRgb(doc: jsPDF, rgb: RgbTuple): void {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}

export function setDrawRgb(doc: jsPDF, rgb: RgbTuple): void {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}

/**
 * Draws the refined, ultra-slim top burgundy hairline rule (< 0.5% area) for page 1 mastheads.
 */
export function drawEditorialTopRule(
  doc: jsPDF,
  marginX: number,
  y: number,
  contentWidth: number
): number {
  const ruleHeight = 0.9;
  setFillRgb(doc, PDF_PRINT_PALETTE.burgundy);
  doc.rect(marginX, y, contentWidth, ruleHeight, 'F');
  return ruleHeight;
}

/**
 * Draws a corporate editorial section/semester/term header band:
 * Institutional Burgundy (#8a2a43) fill with crisp white (#ffffff) typography.
 */
export function drawEditorialSectionHeader(
  doc: jsPDF,
  options: {
    x: number;
    y: number;
    width: number;
    height?: number;
    title: string;
    rightMeta?: string;
    titleFontSize?: number;
  }
): number {
  const {
    x,
    y,
    width,
    height = 8.0,
    title,
    rightMeta,
    titleFontSize = 9.2
  } = options;

  // Institutional burgundy header fill
  setFillRgb(doc, PDF_PRINT_PALETTE.burgundy);
  doc.roundedRect(x, y, width, height, 1.2, 1.2, 'F');

  // Crisp white heading text
  setPdfTypography(doc, 'heading', 'bold');
  doc.setFontSize(titleFontSize);
  setTextRgb(doc, PDF_PRINT_PALETTE.white);
  doc.text(title, x + 3.5, y + height * 0.67);

  // Optional right-aligned metadata in crisp white
  if (rightMeta) {
    setPdfTypography(doc, 'body', 'bold');
    doc.setFontSize(7.8);
    setTextRgb(doc, PDF_PRINT_PALETTE.white);
    doc.text(rightMeta, x + width - 3.5, y + height * 0.67, { align: 'right' });
  }

  return height;
}
