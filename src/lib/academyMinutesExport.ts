/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Bölüm / Komisyon Toplantı Tutanağı Çok Sayfalı A4 PDF, PNG ve EBYS Metin Üretici
 *
 * Resmi Türk üniversite kurul/komisyon tutanak standardına uygun olarak:
 * - Üniversite / Birim üst başlığı ve toplantı künye tablosu
 * - Açılış ve karar yeter sayısı özeti
 * - Katılımcı yoklama tablosu (opsiyonel)
 * - Numaralı gündem maddeleri, görüşme özeti, karar metni ve oy durumu
 * - Bölünmeyen çok sütunlu resmi imza bloğu (Mazeretli/İzinli otomatik notlu)
 * piksel ölçümüne dayalı taşmasız çok sayfalı A4 Canvas ile üretir.
 */

import { jsPDF } from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { saveImageBlobToDevice } from './downloadImage';
import {
  AcademicProfile,
  ATTENDEE_STATUS_LABELS,
  DECISION_VOTE_LABELS,
  MeetingMinuteRecord,
  OFFICE_THEME_PALETTES,
  resolveEffectiveMinuteHeader,
} from './academyStorage';

const A4_W = 1240;
const A4_H = 1754;
const MARGIN = 84;
const CONTENT_W = A4_W - MARGIN * 2;
const FOOTER_Y = A4_H - 76;
const CONTENT_BOTTOM = FOOTER_Y - 26;

const FONT_DISPLAY = '"Outfit", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
const FONT_BODY = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

const INK_DARK = '#1c1917';
const INK_BODY = '#292524';
const INK_MUTED = '#57534e';
const INK_SUBTLE = '#78716c';
const RULE_LIGHT = '#dfd9ce';
const RULE_STRONG = '#c7bfb0';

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

function formatDateTR(iso: string): string {
  if (!iso) return '—';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(parts[2])}.${pad(parts[1])}.${parts[0]}`;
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

  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p].trim();
    if (!para) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') lines.push('');
      continue;
    }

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
          // Break unusually long tokens cleanly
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

class MinutesPageWriter {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = MARGIN;
  pageNumber = 0;

  constructor(
    private readonly palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES],
    private readonly header: ReturnType<typeof resolveEffectiveMinuteHeader>,
    private readonly record: MeetingMinuteRecord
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

    // Top institutional accent line
    ctx.fillStyle = this.palette.primary;
    ctx.fillRect(0, 0, A4_W, isFirst ? 10 : 6);

    this.pages.push(canvas);
    this.ctx = ctx;
    this.pageNumber = this.pages.length;

    if (isFirst) {
      this.y = 54;
    } else {
      // Compact running header on continuation pages
      ctx.font = `600 13px ${FONT_BODY}`;
      ctx.fillStyle = INK_MUTED;
      ctx.textAlign = 'left';
      ctx.fillText(
        `${this.header.unitName} · ${this.header.docTitle}`,
        MARGIN,
        36
      );

      ctx.textAlign = 'right';
      ctx.fillText(
        `Toplantı No: ${this.record.meetingNumber || '—'} · ${formatDateTR(this.record.meetingDate)}`,
        A4_W - MARGIN,
        36
      );
      ctx.textAlign = 'left';

      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(MARGIN, 62);
      ctx.lineTo(A4_W - MARGIN, 62);
      ctx.stroke();

      this.y = 84;
    }
  }

  ensureSpace(neededHeight: number): boolean {
    if (this.y + neededHeight > CONTENT_BOTTOM) {
      this.newPage(false);
      return true;
    }
    return false;
  }

  drawSectionTitle(title: string): void {
    this.ensureSpace(74);
    const ctx = this.ctx;

    ctx.font = `700 15.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = this.palette.primary;
    ctx.textAlign = 'left';
    ctx.fillText(title.toLocaleUpperCase('tr-TR'), MARGIN, this.y);

    this.y += 24;
    ctx.strokeStyle = this.palette.primary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(MARGIN, this.y);
    ctx.lineTo(MARGIN + 110, this.y);
    ctx.stroke();

    ctx.strokeStyle = RULE_LIGHT;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN + 110, this.y);
    ctx.lineTo(A4_W - MARGIN, this.y);
    ctx.stroke();

    this.y += 16;
  }

  drawWrappedParagraph(
    text: string,
    opts?: {
      x?: number;
      maxWidth?: number;
      font?: string;
      color?: string;
      lineHeight?: number;
      afterGap?: number;
    }
  ): void {
    const x = opts?.x ?? MARGIN;
    const maxWidth = opts?.maxWidth ?? CONTENT_W;
    const font = opts?.font ?? `400 16.5px ${FONT_BODY}`;
    const color = opts?.color ?? INK_BODY;
    const lineHeight = opts?.lineHeight ?? 26;
    const afterGap = opts?.afterGap ?? 12;

    this.ctx.font = font;
    const lines = wrapLines(this.ctx, text, maxWidth);
    if (lines.length === 0) return;

    for (const line of lines) {
      if (line === '') {
        this.y += Math.round(lineHeight * 0.55);
        continue;
      }
      if (this.y + lineHeight > CONTENT_BOTTOM) {
        this.newPage(false);
      }
      this.ctx.font = font;
      this.ctx.fillStyle = color;
      this.ctx.textAlign = 'left';
      this.ctx.fillText(line, x, this.y);
      this.y += lineHeight;
    }

    this.y += afterGap;
  }

  stampFooters(): void {
    const total = this.pages.length;
    const leftText = [
      this.header.institution,
      this.header.unitName,
      this.record.meetingNumber ? `Sayı: ${this.record.meetingNumber}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN, FOOTER_Y - 12);
      ctx.lineTo(A4_W - MARGIN, FOOTER_Y - 12);
      ctx.stroke();

      ctx.font = `500 13px ${FONT_BODY}`;
      ctx.fillStyle = INK_SUBTLE;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(leftText, MARGIN, FOOTER_Y);

      ctx.textAlign = 'right';
      ctx.fillStyle = INK_MUTED;
      ctx.fillText(`Sayfa ${idx + 1} / ${total}`, A4_W - MARGIN, FOOTER_Y);
      ctx.textAlign = 'left';
    });
  }
}

function drawDocumentHeader(
  writer: MinutesPageWriter,
  record: MeetingMinuteRecord,
  header: ReturnType<typeof resolveEffectiveMinuteHeader>,
  palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES]
): void {
  const ctx = writer.ctx;
  const centerX = A4_W / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  ctx.font = `800 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText(header.institution.toLocaleUpperCase('tr-TR'), centerX, writer.y);
  writer.y += 26;

  if (header.faculty) {
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillStyle = INK_BODY;
    const facLines = wrapLines(ctx, header.faculty.toLocaleUpperCase('tr-TR'), CONTENT_W - 80);
    for (const line of facLines) {
      ctx.fillText(line, centerX, writer.y);
      writer.y += 21;
    }
  }

  ctx.font = `700 16px ${FONT_BODY}`;
  ctx.fillStyle = INK_DARK;
  const unitLines = wrapLines(ctx, header.unitName.toLocaleUpperCase('tr-TR'), CONTENT_W - 80);
  for (const line of unitLines) {
    ctx.fillText(line, centerX, writer.y);
    writer.y += 23;
  }

  writer.y += 8;

  // Document Main Title Banner Line
  drawRoundedRect(ctx, MARGIN, writer.y, CONTENT_W, 44, 8);
  ctx.fillStyle = palette.softBg;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.font = `800 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = palette.primary;
  ctx.fillText(header.docTitle.toLocaleUpperCase('tr-TR'), centerX, writer.y + 12);
  ctx.textAlign = 'left';

  writer.y += 58;

  // Metadata 2x2 Grid
  const chairDisplay = [header.chairTitle, header.chairName].filter(Boolean).join(' ') || '—';
  const timeRange = [record.startTime, record.endTime].filter(Boolean).join(' – ');
  const dateAndTime = timeRange
    ? `${formatDateTR(record.meetingDate)} · ${timeRange}`
    : formatDateTR(record.meetingDate);

  const metaRows: Array<[string, string, string, string]> = [
    ['Toplantı Sayısı', record.meetingNumber || '—', 'Tarih ve Saat', dateAndTime],
    [
      'Toplantı Başkanı',
      `${chairDisplay}${header.chairRole ? ` (${header.chairRole})` : ''}`,
      'Toplantı Yeri',
      record.location || '—',
    ],
  ];

  if (record.rapporteurName.trim()) {
    const presentCount = record.attendees.filter((a) => a.status === 'katildi').length + 1;
    const totalCount = record.attendees.length + 1;
    metaRows.push([
      'Raportör / Yazman',
      record.rapporteurName.trim(),
      'Katılım Durumu',
      `${presentCount} / ${totalCount} Üye Katıldı`,
    ]);
  }

  const colW = CONTENT_W / 2;
  const labelW = 152;

  for (const [l1, v1, l2, v2] of metaRows) {
    ctx.font = `500 14.5px ${FONT_BODY}`;
    const v1Lines = wrapLines(ctx, v1, colW - labelW - 22);
    const v2Lines = wrapLines(ctx, v2, colW - labelW - 22);
    const rowLines = Math.max(1, v1Lines.length, v2Lines.length);
    const rowH = Math.max(36, rowLines * 20 + 16);

    ctx.strokeStyle = RULE_STRONG;
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN, writer.y, CONTENT_W, rowH);

    // Center vertical divider
    ctx.beginPath();
    ctx.moveTo(MARGIN + colW, writer.y);
    ctx.lineTo(MARGIN + colW, writer.y + rowH);
    ctx.stroke();

    // Label cells tinted lightly
    ctx.fillStyle = '#f8f6f2';
    ctx.fillRect(MARGIN + 0.5, writer.y + 0.5, labelW, rowH - 1);
    ctx.fillRect(MARGIN + colW + 0.5, writer.y + 0.5, labelW, rowH - 1);

    ctx.strokeStyle = RULE_LIGHT;
    ctx.beginPath();
    ctx.moveTo(MARGIN + labelW, writer.y);
    ctx.lineTo(MARGIN + labelW, writer.y + rowH);
    ctx.moveTo(MARGIN + colW + labelW, writer.y);
    ctx.lineTo(MARGIN + colW + labelW, writer.y + rowH);
    ctx.stroke();

    ctx.font = `700 13.5px ${FONT_BODY}`;
    ctx.fillStyle = INK_MUTED;
    ctx.fillText(l1, MARGIN + 12, writer.y + 10);
    ctx.fillText(l2, MARGIN + colW + 12, writer.y + 10);

    ctx.font = `500 14.5px ${FONT_BODY}`;
    ctx.fillStyle = INK_DARK;
    v1Lines.forEach((line, idx) => {
      ctx.fillText(line, MARGIN + labelW + 12, writer.y + 9 + idx * 20);
    });
    v2Lines.forEach((line, idx) => {
      ctx.fillText(line, MARGIN + colW + labelW + 12, writer.y + 9 + idx * 20);
    });

    writer.y += rowH;
  }

  writer.y += 24;
}

function drawAttendanceTable(
  writer: MinutesPageWriter,
  record: MeetingMinuteRecord,
  header: ReturnType<typeof resolveEffectiveMinuteHeader>,
  palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES]
): void {
  const rows: Array<{ no: string; person: string; role: string; status: string }> = [
    {
      no: '1',
      person: [header.chairTitle, header.chairName].filter(Boolean).join(' ') || 'Toplantı Başkanı',
      role: header.chairRole || 'Başkan',
      status: 'Katıldı',
    },
    ...record.attendees
      .filter((a) => a.fullName.trim() || a.title.trim())
      .map((a, idx) => ({
        no: String(idx + 2),
        person: [a.title.trim(), a.fullName.trim()].filter(Boolean).join(' '),
        role: a.role.trim() || 'Üye',
        status: ATTENDEE_STATUS_LABELS[a.status],
      })),
  ];

  const colWidths = [54, 410, 412, 200]; // sums to 1076 (CONTENT_W)
  const colX = [
    MARGIN,
    MARGIN + colWidths[0],
    MARGIN + colWidths[0] + colWidths[1],
    MARGIN + colWidths[0] + colWidths[1] + colWidths[2],
  ];

  const drawHeaderRow = () => {
    const ctx = writer.ctx;
    const h = 34;
    ctx.fillStyle = palette.softBg;
    ctx.fillRect(MARGIN, writer.y, CONTENT_W, h);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN, writer.y, CONTENT_W, h);

    ctx.font = `700 13.5px ${FONT_BODY}`;
    ctx.fillStyle = palette.primary;
    ctx.fillText('No', colX[0] + 14, writer.y + 9);
    ctx.fillText('Ünvan / Ad Soyad', colX[1] + 12, writer.y + 9);
    ctx.fillText('Görev', colX[2] + 12, writer.y + 9);
    ctx.fillText('Katılım Durumu', colX[3] + 12, writer.y + 9);
    writer.y += h;
  };

  writer.drawSectionTitle('Katılım Listesi');
  writer.ensureSpace(80);
  drawHeaderRow();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const ctx = writer.ctx;
    ctx.font = `500 14.5px ${FONT_BODY}`;
    const personLines = wrapLines(ctx, row.person, colWidths[1] - 24);
    const roleLines = wrapLines(ctx, row.role, colWidths[2] - 24);
    const maxLines = Math.max(1, personLines.length, roleLines.length);
    const rowH = Math.max(32, maxLines * 20 + 12);

    if (writer.y + rowH > CONTENT_BOTTOM) {
      writer.newPage(false);
      drawHeaderRow();
    }

    const activeCtx = writer.ctx;
    if (i % 2 === 1) {
      activeCtx.fillStyle = '#faf9f6';
      activeCtx.fillRect(MARGIN, writer.y, CONTENT_W, rowH);
    }

    activeCtx.strokeStyle = RULE_LIGHT;
    activeCtx.lineWidth = 1;
    activeCtx.strokeRect(MARGIN, writer.y, CONTENT_W, rowH);

    activeCtx.font = `600 14px ${FONT_BODY}`;
    activeCtx.fillStyle = INK_MUTED;
    activeCtx.fillText(row.no, colX[0] + 16, writer.y + 8);

    activeCtx.font = `600 14.5px ${FONT_BODY}`;
    activeCtx.fillStyle = INK_DARK;
    personLines.forEach((line, lIdx) => {
      activeCtx.fillText(line, colX[1] + 12, writer.y + 8 + lIdx * 20);
    });

    activeCtx.font = `400 14px ${FONT_BODY}`;
    activeCtx.fillStyle = INK_MUTED;
    roleLines.forEach((line, lIdx) => {
      activeCtx.fillText(line, colX[2] + 12, writer.y + 8 + lIdx * 20);
    });

    activeCtx.font = `600 13.5px ${FONT_BODY}`;
    activeCtx.fillStyle = row.status === 'Katıldı' ? '#166534' : '#9a3412';
    activeCtx.fillText(row.status, colX[3] + 12, writer.y + 8);

    writer.y += rowH;
  }

  writer.y += 22;
}

function drawDecisionsSection(
  writer: MinutesPageWriter,
  record: MeetingMinuteRecord,
  palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES]
): void {
  writer.drawSectionTitle('Gündem Maddeleri ve Alınan Kararlar');

  if (record.decisions.length === 0) {
    writer.drawWrappedParagraph(
      'Henüz gündem maddesi ve karar eklenmemiştir. Sol panelden gündem maddelerini girdikçe önizleme güncellenir.',
      { color: INK_MUTED }
    );
    return;
  }

  record.decisions.forEach((item, index) => {
    const ctx = writer.ctx;
    const itemNo = index + 1;
    const decisionNoText = item.decisionNo.trim()
      ? `Karar No: ${item.decisionNo.trim()}`
      : `Karar ${itemNo}`;
    const voteText = DECISION_VOTE_LABELS[item.voteType];
    const titleText = item.agendaTitle.trim() || `Gündem Maddesi ${itemNo}`;

    // Measure header + first lines so heading never orphans at bottom of page
    ctx.font = `700 16.5px ${FONT_DISPLAY}`;
    const titleLines = wrapLines(ctx, `${itemNo}. ${titleText}`, CONTENT_W - 280);
    const headerBlockH = Math.max(40, titleLines.length * 23 + 18);
    writer.ensureSpace(headerBlockH + 78);

    const activeCtx = writer.ctx;

    // Subtle shaded agenda header band
    drawRoundedRect(activeCtx, MARGIN, writer.y, CONTENT_W, headerBlockH, 6);
    activeCtx.fillStyle = palette.softBg;
    activeCtx.fill();
    activeCtx.strokeStyle = palette.border;
    activeCtx.lineWidth = 1;
    activeCtx.stroke();

    activeCtx.font = `700 16.5px ${FONT_DISPLAY}`;
    activeCtx.fillStyle = INK_DARK;
    titleLines.forEach((line, lIdx) => {
      activeCtx.fillText(line, MARGIN + 14, writer.y + 10 + lIdx * 23);
    });

    activeCtx.textAlign = 'right';
    activeCtx.font = `700 13.5px ${FONT_BODY}`;
    activeCtx.fillStyle = palette.primary;
    activeCtx.fillText(decisionNoText, A4_W - MARGIN - 14, writer.y + 10);

    activeCtx.font = `600 12.5px ${FONT_BODY}`;
    activeCtx.fillStyle = INK_MUTED;
    activeCtx.fillText(voteText, A4_W - MARGIN - 14, writer.y + 28);
    activeCtx.textAlign = 'left';

    writer.y += headerBlockH + 12;

    // Discussion Summary (optional)
    if (item.discussionSummary.trim()) {
      writer.drawWrappedParagraph(`Görüşme Özeti: ${item.discussionSummary.trim()}`, {
        x: MARGIN + 10,
        maxWidth: CONTENT_W - 20,
        font: `400 15.5px ${FONT_BODY}`,
        color: INK_MUTED,
        lineHeight: 24,
        afterGap: 10,
      });
    }

    // Decision Text
    const decisionBody =
      item.decisionText.trim() || 'Karar metni henüz girilmemiştir.';
    writer.drawWrappedParagraph(`KARAR: ${decisionBody}`, {
      x: MARGIN + 10,
      maxWidth: CONTENT_W - 20,
      font: `500 16px ${FONT_BODY}`,
      color: INK_DARK,
      lineHeight: 25,
      afterGap: 8,
    });

    // Responsible / Due date metadata line
    const metaParts: string[] = [];
    if (item.responsible.trim()) metaParts.push(`Sorumlu: ${item.responsible.trim()}`);
    if (item.dueDate.trim()) metaParts.push(`Hedef Tarih: ${formatDateTR(item.dueDate.trim())}`);

    if (metaParts.length > 0) {
      writer.drawWrappedParagraph(metaParts.join('  ·  '), {
        x: MARGIN + 10,
        maxWidth: CONTENT_W - 20,
        font: `600 13.5px ${FONT_BODY}`,
        color: palette.primary,
        lineHeight: 20,
        afterGap: 16,
      });
    } else {
      writer.y += 10;
    }
  });
}

function drawSignatureBlock(
  writer: MinutesPageWriter,
  record: MeetingMinuteRecord,
  header: ReturnType<typeof resolveEffectiveMinuteHeader>,
  palette: (typeof OFFICE_THEME_PALETTES)[keyof typeof OFFICE_THEME_PALETTES]
): void {
  const signers: Array<{
    nameLine: string;
    roleLine: string;
    status: MeetingMinuteRecord['attendees'][number]['status'];
  }> = [
    {
      nameLine: [header.chairTitle, header.chairName].filter(Boolean).join(' ') || 'Toplantı Başkanı',
      roleLine: header.chairRole || 'Başkan',
      status: 'katildi',
    },
    ...record.attendees
      .filter((a) => a.fullName.trim() || a.title.trim())
      .map((a) => ({
        nameLine: [a.title.trim(), a.fullName.trim()].filter(Boolean).join(' '),
        roleLine: a.role.trim() || 'Üye',
        status: a.status,
      })),
  ];

  // Ensure heading + at least first signature row stay together
  writer.ensureSpace(210);
  writer.drawSectionTitle('İmzalar');

  const cols = signers.length <= 2 ? signers.length : 3;
  const colGap = 24;
  const boxW = (CONTENT_W - colGap * (cols - 1)) / cols;
  const rowH = 128;

  for (let i = 0; i < signers.length; i += cols) {
    const rowItems = signers.slice(i, i + cols);
    writer.ensureSpace(rowH + 16);

    const ctx = writer.ctx;
    // Center incomplete last row gracefully
    const totalRowW = rowItems.length * boxW + (rowItems.length - 1) * colGap;
    const startX = MARGIN + (CONTENT_W - totalRowW) / 2;

    rowItems.forEach((signer, cIdx) => {
      const x = startX + cIdx * (boxW + colGap);
      const y = writer.y;

      drawRoundedRect(ctx, x, y, boxW, rowH, 6);
      ctx.fillStyle = '#fcfbf9';
      ctx.fill();
      ctx.strokeStyle = RULE_LIGHT;
      ctx.lineWidth = 1;
      ctx.stroke();

      const centerX = x + boxW / 2;
      ctx.textAlign = 'center';

      // Signature area or excused label
      if (signer.status === 'katildi') {
        ctx.font = `500 12px ${FONT_BODY}`;
        ctx.fillStyle = INK_SUBTLE;
        ctx.fillText('İmza', centerX, y + 12);

        ctx.strokeStyle = RULE_STRONG;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x + 28, y + 58);
        ctx.lineTo(x + boxW - 28, y + 58);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.font = `700 13.5px ${FONT_BODY}`;
        ctx.fillStyle = '#9a3412';
        ctx.fillText(`(${ATTENDEE_STATUS_LABELS[signer.status]})`, centerX, y + 34);
      }

      // Signer Name & Title
      ctx.font = `700 14px ${FONT_DISPLAY}`;
      ctx.fillStyle = INK_DARK;
      const nameLines = wrapLines(ctx, signer.nameLine, boxW - 22).slice(0, 2);
      nameLines.forEach((line, lIdx) => {
        ctx.fillText(line, centerX, y + 68 + lIdx * 18);
      });

      // Role
      ctx.font = `500 12.5px ${FONT_BODY}`;
      ctx.fillStyle = cIdx === 0 && i === 0 ? palette.primary : INK_MUTED;
      const roleY = y + 68 + nameLines.length * 18 + 2;
      const roleLines = wrapLines(ctx, signer.roleLine, boxW - 22).slice(0, 1);
      if (roleLines[0]) {
        ctx.fillText(roleLines[0], centerX, roleY);
      }

      ctx.textAlign = 'left';
    });

    writer.y += rowH + 16;
  }
}

/**
 * Renders the meeting minutes into 1 or more crisp A4 Canvas pages (1240×1754).
 */
export async function renderMeetingMinutesPages(
  record: MeetingMinuteRecord,
  academicProfile: AcademicProfile
): Promise<HTMLCanvasElement[]> {
  await waitForFonts();

  const palette = OFFICE_THEME_PALETTES[record.theme] || OFFICE_THEME_PALETTES.burgundy;
  const header = resolveEffectiveMinuteHeader(record, academicProfile);
  const writer = new MinutesPageWriter(palette, header, record);

  drawDocumentHeader(writer, record, header, palette);

  if (record.openingNote.trim()) {
    writer.drawSectionTitle('Açılış ve Gündem');
    writer.drawWrappedParagraph(record.openingNote.trim(), {
      font: `400 16px ${FONT_BODY}`,
      color: INK_BODY,
      lineHeight: 25,
      afterGap: 18,
    });
  }

  if (record.showAttendanceTable) {
    drawAttendanceTable(writer, record, header, palette);
  }

  drawDecisionsSection(writer, record, palette);

  if (record.closingNote.trim()) {
    writer.ensureSpace(74);
    writer.drawWrappedParagraph(record.closingNote.trim(), {
      font: `400 15.5px ${FONT_BODY}`,
      color: INK_BODY,
      lineHeight: 24,
      afterGap: 20,
    });
  }

  if (record.showSignatureBlock) {
    drawSignatureBlock(writer, record, header, palette);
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

export async function downloadMeetingMinutesPdf(
  record: MeetingMinuteRecord,
  academicProfile: AcademicProfile
): Promise<{ filename: string; pageCount: number }> {
  const pages = await renderMeetingMinutesPages(record, academicProfile);
  const header = resolveEffectiveMinuteHeader(record, academicProfile);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage('a4', 'portrait');
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const slug = slugifyFileName(`${header.unitName}-${record.meetingNumber || record.meetingDate}`, 'tutanak');
  const filename = `toplanti-tutanagi-${slug}.pdf`;
  await savePdfDocument(pdf, filename, `${header.unitName} - ${header.docTitle}`);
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

export async function downloadMeetingMinutesPng(
  record: MeetingMinuteRecord,
  academicProfile: AcademicProfile,
  options?: { pageIndex?: number; stitchAll?: boolean }
): Promise<{ filename: string; pageCount: number }> {
  const pages = await renderMeetingMinutesPages(record, academicProfile);
  const header = resolveEffectiveMinuteHeader(record, academicProfile);
  const slug = slugifyFileName(`${header.unitName}-${record.meetingNumber || record.meetingDate}`, 'tutanak');

  let targetCanvas: HTMLCanvasElement;
  let filename = `toplanti-tutanagi-${slug}.png`;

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
    filename = `toplanti-tutanagi-${slug}-tum-sayfalar.png`;
  } else {
    const safeIdx = Math.max(0, Math.min(pages.length - 1, options?.pageIndex ?? 0));
    targetCanvas = pages[safeIdx];
    filename = `toplanti-tutanagi-${slug}-sayfa-${safeIdx + 1}.png`;
  }

  const blob = await canvasToPngBlob(targetCanvas);
  await saveImageBlobToDevice(blob, {
    filename,
    title: `${header.unitName} - ${header.docTitle}`,
  });
  return { filename, pageCount: pages.length };
}

/**
 * Produces clean, official plain text formatted for direct paste into EBYS or Word.
 */
export function formatMeetingMinutesPlainText(
  record: MeetingMinuteRecord,
  academicProfile: AcademicProfile
): string {
  const header = resolveEffectiveMinuteHeader(record, academicProfile);
  const lines: string[] = [];

  lines.push(header.institution.toLocaleUpperCase('tr-TR'));
  if (header.faculty) lines.push(header.faculty.toLocaleUpperCase('tr-TR'));
  lines.push(header.unitName.toLocaleUpperCase('tr-TR'));
  lines.push(header.docTitle.toLocaleUpperCase('tr-TR'));
  lines.push('');

  lines.push(`Toplantı Sayısı : ${record.meetingNumber || '—'}`);
  lines.push(
    `Tarih / Saat    : ${formatDateTR(record.meetingDate)}${
      record.startTime || record.endTime
        ? ` (${[record.startTime, record.endTime].filter(Boolean).join(' – ')})`
        : ''
    }`
  );
  lines.push(`Toplantı Yeri   : ${record.location || '—'}`);
  lines.push(
    `Başkan          : ${[header.chairTitle, header.chairName].filter(Boolean).join(' ') || '—'}${
      header.chairRole ? ` (${header.chairRole})` : ''
    }`
  );
  if (record.rapporteurName.trim()) {
    lines.push(`Raportör        : ${record.rapporteurName.trim()}`);
  }
  lines.push('');

  if (record.openingNote.trim()) {
    lines.push(record.openingNote.trim());
    lines.push('');
  }

  lines.push('GÜNDEM MADDELERİ VE ALINAN KARARLAR');
  lines.push('------------------------------------------------------------');
  record.decisions.forEach((d, idx) => {
    const no = d.decisionNo.trim() ? ` [${d.decisionNo.trim()}]` : '';
    lines.push(`${idx + 1}. ${d.agendaTitle.trim() || `Gündem Maddesi ${idx + 1}`}${no} (${DECISION_VOTE_LABELS[d.voteType]})`);
    if (d.discussionSummary.trim()) {
      lines.push(`   Görüşme: ${d.discussionSummary.trim()}`);
    }
    lines.push(`   KARAR: ${d.decisionText.trim() || '—'}`);
    if (d.responsible.trim() || d.dueDate.trim()) {
      const extras = [
        d.responsible.trim() ? `Sorumlu: ${d.responsible.trim()}` : '',
        d.dueDate.trim() ? `Tarih: ${formatDateTR(d.dueDate.trim())}` : '',
      ].filter(Boolean);
      lines.push(`   ${extras.join(' · ')}`);
    }
    lines.push('');
  });

  if (record.closingNote.trim()) {
    lines.push(record.closingNote.trim());
    lines.push('');
  }

  lines.push('KATILIMCILAR VE İMZALAR');
  lines.push(`- ${[header.chairTitle, header.chairName].filter(Boolean).join(' ') || 'Başkan'} (${header.chairRole}) — Katıldı`);
  record.attendees
    .filter((a) => a.fullName.trim() || a.title.trim())
    .forEach((a) => {
      lines.push(
        `- ${[a.title.trim(), a.fullName.trim()].filter(Boolean).join(' ')} (${a.role.trim() || 'Üye'}) — ${ATTENDEE_STATUS_LABELS[a.status]}`
      );
    });

  return lines.join('\n');
}
