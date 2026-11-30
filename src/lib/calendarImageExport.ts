/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Akademik Takvim Sade Görsel (PNG) İhracı
 * Ek açıklamalar olmadan yalnızca tarih + etkinlik adı + renk göstergesi ile temiz görsel kart üretir.
 */

import { CalendarEvent } from '../types';
import { getCurrentAcademicYear } from './utils';

export type CalendarImageFormat = 'story' | 'landscape';

export interface CalendarImageExportOptions {
  format?: CalendarImageFormat;
  scopeLabel?: string;
  academicYearLabel?: string;
}

const STANDARD_TERM_ORDER = ['Güz Yarıyılı', 'Bahar Yarıyılı', 'Yaz Okulu', 'Resmi Tatiller', 'Lisansüstü'];

const TYPE_COLOR_MAP: Record<CalendarEvent['type'], { dot: string; label: string }> = {
  exam: { dot: '#fb7185', label: 'Sınav' },
  registration: { dot: '#818cf8', label: 'Kayıt' },
  holiday: { dot: '#fbbf24', label: 'Resmi Tatil' },
  other: { dot: '#2dd4bf', label: 'Ders / Süreç' }
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 2): string[] {
  const words = (text || '').trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
        if (lines.length === maxLines) {
          // Truncate last line with ellipsis if more words remain
          let last = lines[maxLines - 1];
          while (last.length > 0 && ctx.measureText(`${last}...`).width > maxWidth) {
            last = last.slice(0, -1);
          }
          lines[maxLines - 1] = `${last}...`;
          return lines;
        }
      }
      currentLine = word;
    }
  }
  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }
  return lines;
}

function formatCompactCanvasDate(startStr: string, endStr?: string): string {
  if (!startStr) return 'Tarih Yok';
  const parseIso = (iso: string) => {
    const p = iso.split('-').map(Number);
    if (p.length === 3 && !isNaN(p[0]) && !isNaN(p[1]) && !isNaN(p[2])) {
      return new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
    }
    return null;
  };

  const sDate = parseIso(startStr);
  if (!sDate) return startStr;

  const shortMonth = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

  if (!endStr || endStr === startStr) {
    return `${shortMonth(sDate)} ${sDate.getFullYear()}`;
  }

  const eDate = parseIso(endStr);
  if (!eDate) return `${shortMonth(sDate)} ${sDate.getFullYear()}`;

  if (sDate.getFullYear() === eDate.getFullYear() && sDate.getMonth() === eDate.getMonth()) {
    return `${String(sDate.getDate()).padStart(2, '0')}–${shortMonth(eDate)} ${eDate.getFullYear()}`;
  }

  if (sDate.getFullYear() === eDate.getFullYear()) {
    return `${shortMonth(sDate)} – ${shortMonth(eDate)} ${eDate.getFullYear()}`;
  }

  return `${shortMonth(sDate)} ${sDate.getFullYear()} – ${shortMonth(eDate)} ${eDate.getFullYear()}`;
}

interface TermGroup {
  term: string;
  items: Array<{
    event: CalendarEvent;
    dateLabel: string;
    titleLines: string[];
    rowHeight: number;
  }>;
  totalHeight: number;
}

function groupAndMeasureTerms(
  ctx: CanvasRenderingContext2D,
  events: CalendarEvent[],
  titleMaxWidth: number,
  fontSpec: string,
  lineHeight: number,
  rowBasePad: number,
  termHeaderHeight: number,
  rowGap: number
): TermGroup[] {
  const sorted = [...events].sort((a, b) => {
    const tA = a.date ? new Date(a.date).getTime() : 0;
    const tB = b.date ? new Date(b.date).getTime() : 0;
    return tA - tB;
  });

  const map = new Map<string, CalendarEvent[]>();
  for (const ev of sorted) {
    const term = ev.term || 'Genel';
    if (!map.has(term)) map.set(term, []);
    map.get(term)!.push(ev);
  }

  const present = Array.from(map.keys());
  const ordered = [
    ...STANDARD_TERM_ORDER.filter((t) => map.has(t)),
    ...present.filter((t) => !STANDARD_TERM_ORDER.includes(t))
  ];

  ctx.font = fontSpec;
  const groups: TermGroup[] = [];

  for (const term of ordered) {
    const evs = map.get(term) || [];
    if (evs.length === 0) continue;

    const measuredItems = evs.map((ev) => {
      const dateLabel = formatCompactCanvasDate(ev.date, ev.endDate);
      const titleLines = wrapTextLines(ctx, ev.title, titleMaxWidth, 2);
      const rowHeight = Math.max(40, titleLines.length * lineHeight + rowBasePad);
      return { event: ev, dateLabel, titleLines, rowHeight };
    });

    const itemsSum = measuredItems.reduce((acc, it) => acc + it.rowHeight + rowGap, 0);
    const totalHeight = termHeaderHeight + itemsSum + 14;
    groups.push({ term, items: measuredItems, totalHeight });
  }

  return groups;
}

export async function renderAcademicCalendarToCanvas(
  events: CalendarEvent[],
  options: CalendarImageExportOptions = {}
): Promise<HTMLCanvasElement> {
  const format: CalendarImageFormat = options.format || 'story';
  const isStory = format === 'story';
  const academicYearLabel = options.academicYearLabel || getCurrentAcademicYear();
  const scopeLabel = options.scopeLabel || 'Tüm Akademik Takvim';

  const width = isStory ? 1080 : 1920;
  const marginX = isStory ? 48 : 72;
  const headerY = isStory ? 64 : 52;
  const contentTop = headerY + (isStory ? 156 : 138);
  const footerHeight = isStory ? 72 : 60;
  const contentWidth = width - marginX * 2;

  // Measure layout using an offscreen context first so we calculate exact dynamic height (never clips!)
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Canvas 2D context could not be initialized.');

  const colGap = 32;
  const colWidth = isStory ? contentWidth : (contentWidth - colGap) / 2;
  const dateColW = isStory ? 235 : 220;
  const titleFont = isStory
    ? '600 18px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif'
    : '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const lineH = isStory ? 23 : 20;
  const rowBasePad = isStory ? 20 : 18;
  const termHeaderH = isStory ? 50 : 44;
  const rowGap = isStory ? 8 : 7;
  const titleMaxWidth = colWidth - dateColW - 56;

  const groups = groupAndMeasureTerms(
    mCtx,
    events,
    titleMaxWidth,
    titleFont,
    lineH,
    rowBasePad,
    termHeaderH,
    rowGap
  );

  // Distribute groups across 1 column (story) or 2 balanced columns (landscape)
  const columns: TermGroup[][] = isStory ? [groups] : [[], []];
  const colHeights: number[] = isStory ? [0] : [0, 0];

  if (!isStory) {
    for (const grp of groups) {
      const targetIdx = colHeights[0] <= colHeights[1] ? 0 : 1;
      columns[targetIdx].push(grp);
      colHeights[targetIdx] += grp.totalHeight + 18;
    }
  } else {
    colHeights[0] = groups.reduce((acc, g) => acc + g.totalHeight + 20, 0);
  }

  const maxColHeight = Math.max(...colHeights, 400);
  const minHeight = isStory ? 1920 : 1080;
  const height = Math.max(minHeight, contentTop + maxColHeight + footerHeight);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context could not be initialized.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, '#192f39');
  bgGradient.addColorStop(0.5, '#1e3845');
  bgGradient.addColorStop(1, '#15262f');
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  const auraGradient = ctx.createRadialGradient(width / 2, 180, 40, width / 2, 320, 750);
  auraGradient.addColorStop(0, 'rgba(138, 42, 67, 0.34)');
  auraGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGradient;
  ctx.fillRect(0, 0, width, height);

  // 2. Header
  ctx.fillStyle = '#8a2a43';
  roundRect(ctx, marginX, headerY, 8, isStory ? 74 : 66, 4);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${isStory ? 34 : 32}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  ctx.fillText('KİLİS 7 ARALIK ÜNİVERSİTESİ', marginX + 24, headerY + 32);

  ctx.fillStyle = '#ff577f';
  ctx.font = `bold ${isStory ? 20 : 18}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  ctx.fillText(
    `${academicYearLabel} AKADEMİK TAKVİMİ • ${scopeLabel}`.toUpperCase(),
    marginX + 24,
    headerY + 64
  );

  // Top-right event count pill
  const countLabel = `${events.length} Etkinlik`;
  ctx.font = 'bold 17px "Plus Jakarta Sans", system-ui, sans-serif';
  const countW = ctx.measureText(countLabel).width + 34;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  roundRect(ctx, width - marginX - countW, headerY + 12, countW, 40, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(countLabel, width - marginX - countW + 17, headerY + 38);

  // Compact Color Legend Bar (replaces per-row descriptions!)
  const legendY = headerY + (isStory ? 100 : 88);
  const legendItems = [
    TYPE_COLOR_MAP.exam,
    TYPE_COLOR_MAP.registration,
    TYPE_COLOR_MAP.holiday,
    TYPE_COLOR_MAP.other
  ];
  let legendX = marginX;
  ctx.font = 'bold 15px "Plus Jakarta Sans", system-ui, sans-serif';
  for (const item of legendItems) {
    ctx.fillStyle = item.dot;
    ctx.beginPath();
    ctx.arc(legendX + 6, legendY + 11, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(item.label, legendX + 18, legendY + 16);
    legendX += ctx.measureText(item.label).width + 44;
  }

  // 3. Render Columns & Term Groups
  columns.forEach((colGroups, colIdx) => {
    const colX = marginX + colIdx * (colWidth + colGap);
    let cursorY = contentTop;

    for (const grp of colGroups) {
      // Group outer card
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      roundRect(ctx, colX, cursorY, colWidth, grp.totalHeight, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Term Header Banner inside card
      ctx.fillStyle = '#8a2a43';
      roundRect(ctx, colX + 14, cursorY + 12, colWidth - 28, termHeaderH - 14, 12);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${isStory ? 18 : 16}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(grp.term, colX + 28, cursorY + (isStory ? 36 : 33));

      const grpCountText = `${grp.items.length}`;
      ctx.font = `bold ${isStory ? 15 : 14}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const gcw = ctx.measureText(grpCountText).width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillText(grpCountText, colX + colWidth - 28 - gcw, cursorY + (isStory ? 35 : 32));

      let rowY = cursorY + termHeaderH + 4;

      for (const item of grp.items) {
        const typeColor = TYPE_COLOR_MAP[item.event.type]?.dot || '#2dd4bf';

        // Compact row surface
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        roundRect(ctx, colX + 14, rowY, colWidth - 28, item.rowHeight, 12);
        ctx.fill();

        // Left category color indicator strip
        ctx.fillStyle = typeColor;
        roundRect(ctx, colX + 14, rowY + 6, 5, item.rowHeight - 12, 2.5);
        ctx.fill();

        // Date string (bold, clean)
        ctx.fillStyle = '#f8fafc';
        ctx.font = `bold ${isStory ? 15 : 14}px "Plus Jakarta Sans", system-ui, monospace`;
        ctx.fillText(item.dateLabel, colX + 30, rowY + (isStory ? 26 : 24));

        // Event Title (clean, no extra descriptions)
        ctx.fillStyle = '#e2e8f0';
        ctx.font = titleFont;
        let lineY = rowY + (isStory ? 26 : 24);
        for (const line of item.titleLines) {
          ctx.fillText(line, colX + 30 + dateColW, lineY);
          lineY += lineH;
        }

        rowY += item.rowHeight + rowGap;
      }

      cursorY += grp.totalHeight + (isStory ? 20 : 18);
    }
  });

  // 4. Footer
  const footerY = height - (isStory ? 32 : 26);
  ctx.fillStyle = '#64748b';
  ctx.font = '14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital • Akademik Takvim', marginX, footerY);

  const rightText = 'kilis.edu.tr';
  const rW = ctx.measureText(rightText).width;
  ctx.fillText(rightText, width - marginX - rW, footerY);

  return canvas;
}

export async function downloadCalendarImage(
  events: CalendarEvent[],
  options: CalendarImageExportOptions = {}
): Promise<void> {
  const format = options.format || 'story';
  const canvas = await renderAcademicCalendarToCanvas(events, options);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `K7AU_Akademik_Takvim_${format === 'story' ? 'Dikey' : 'Yatay'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      resolve();
    }, 'image/png');
  });
}

export async function shareCalendarImage(
  events: CalendarEvent[],
  options: CalendarImageExportOptions = {}
): Promise<boolean> {
  const format = options.format || 'story';
  const canvas = await renderAcademicCalendarToCanvas(events, options);

  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return resolve(false);

      const filename = `K7AU_Akademik_Takvim_${format === 'story' ? 'Dikey' : 'Yatay'}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: 'K7AÜ Akademik Takvim',
            text: 'Kilis 7 Aralık Üniversitesi Akademik Takvimi',
            files: [file]
          });
          resolve(true);
        } catch {
          resolve(false);
        }
      } else {
        await downloadCalendarImage(events, options);
        resolve(true);
      }
    }, 'image/png');
  });
}
