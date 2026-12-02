/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - K7AÜ Kampüs Dijital Rehberi İnfografik Üretici
 * HTML5 Canvas tabanlı, yüksek çözünürlüklü (1440x2220) tanıtım infografiği oluşturur ve cihaza indirir.
 */

import dioramaPromoUrl from '../assets/images/k7au_diorama_promo_1796173622756.jpg';
import { saveImageBlobToDevice, ImageSaveResult } from './downloadImage';

export interface InfographicItem {
  id: string;
  category: 'academic' | 'campus' | 'tools';
  title: string;
  badge: string;
  description: string;
  accent: string;
  softBg: string;
}

export const INFOGRAPHIC_ITEMS: InfographicItem[] = [
  {
    id: 'schedule',
    category: 'academic',
    title: 'Ders, Ödev, Sınav & Notlar',
    badge: 'Derslerim',
    description:
      'Haftalık ders programınızı, ödev teslim tarihlerinizi, sınavlarınızı ve notlarınızı tek yerden yönetin; görsel veya PDF olarak kaydedin.',
    accent: '#2563eb',
    softBg: 'rgba(37, 99, 235, 0.11)',
  },
  {
    id: 'attendance',
    category: 'academic',
    title: '14 Haftalık Devamsızlık Takibi',
    badge: 'Yoklama',
    description:
      'Her ders için devamsızlık limiti belirleyin, haftalık katılımınızı işaretleyin ve risk durumunuzu ana sayfadan tek dokunuşla izleyin.',
    accent: '#059669',
    softBg: 'rgba(5, 150, 105, 0.11)',
  },
  {
    id: 'gpa',
    category: 'academic',
    title: 'Not & GNO Hesaplama Simülatörü',
    badge: 'Ortalamam',
    description:
      'K7AÜ harf notu sistemine göre vize-final hedef simülatörü ile finalde gereken notu hesaplayın; dönemlik ve genel ortalamanızı görün.',
    accent: '#7c3aed',
    softBg: 'rgba(124, 58, 237, 0.11)',
  },
  {
    id: 'announcements',
    category: 'academic',
    title: 'Üniversite & Bölüm Duyuruları',
    badge: 'Birim Bazlı',
    description:
      'Rektörlük, fakülte, enstitü ve MYO duyuru ile haberlerini ayrı sekmelerde takip edin; kendi biriminizi sabitleyip ekli belgeleri açın.',
    accent: '#be123c',
    softBg: 'rgba(190, 18, 60, 0.11)',
  },
  {
    id: 'calendar',
    category: 'academic',
    title: 'Akademik Takvim & Geri Sayım',
    badge: 'Sınav & Kayıt',
    description:
      'Güz, bahar ve resmi tatil tarihlerini canlı geri sayımlarla izleyin; bölümünüze özel takvimi bağlayıp kişisel takviminize aktarın.',
    accent: '#9333ea',
    softBg: 'rgba(147, 51, 234, 0.11)',
  },
  {
    id: 'bologna',
    category: 'academic',
    title: 'Bologna Bilgi Paketi',
    badge: 'Müfredat',
    description:
      'Ön Lisans, Lisans ve Lisansüstü tüm programların ders planlarına ve AKTS kredilerine ulaşın; dersleri tek dokunuşla programınıza aktarın.',
    accent: '#4f46e5',
    softBg: 'rgba(79, 70, 229, 0.11)',
  },
  {
    id: 'weather',
    category: 'campus',
    title: 'Canlı Kampüs Hava Sahnesi',
    badge: 'Hava Durumu',
    description:
      'Kilis kampüsündeki anlık hava durumunu ve saatlik tahminleri yaşayan kampüs sahnesiyle izleyin; gün içi atmosfer değişimlerini keşfedin.',
    accent: '#0284c7',
    softBg: 'rgba(2, 132, 199, 0.11)',
  },
  {
    id: 'menu',
    category: 'campus',
    title: 'Yemekhane, Kalori & Öğün Bildirimi',
    badge: 'Beslenme',
    description:
      'Günlük ve aylık yemek listelerini inceleyin, yediğiniz öğünlerle günlük kalori hedefinizi izleyin ve istediğiniz saatte hatırlatıcı alın.',
    accent: '#d97706',
    softBg: 'rgba(217, 119, 6, 0.12)',
  },
  {
    id: 'map',
    category: 'campus',
    title: 'Yerleşke Haritası & Yol Tarifi',
    badge: 'Harita',
    description:
      'Fakülte, kütüphane, yemekhane, yurt ve spor alanlarını harita üzerinde kolayca bulun; kampüs içi mesafeleri ve yol tarifini görün.',
    accent: '#0891b2',
    softBg: 'rgba(8, 145, 178, 0.11)',
  },
  {
    id: 'services',
    category: 'campus',
    title: 'Tesisler, Ulaşım & Rehber',
    badge: 'Kampüs Hizmetleri',
    description:
      'Personel ve dahili telefon rehberi, otobüs hatları, kütüphane katalog araması, dilekçe formları, etkinlikler, spor ve konukevi tek yerde.',
    accent: '#57534e',
    softBg: 'rgba(87, 83, 78, 0.11)',
  },
  {
    id: 'appearance',
    category: 'tools',
    title: 'Görünüm, Alt Menü & Ana Sayfa Düzeni',
    badge: 'Tasarım & Düzen',
    description:
      'Renk paletleri, açık/koyu mod, yazı tipi ve ikon seçenekleriyle tasarımı uyarlayın; alt menüyü ve ana sayfa kartlarını dilediğinizce sıralayın.',
    accent: '#8a2a43',
    softBg: 'rgba(138, 42, 67, 0.12)',
  },
  {
    id: 'backup',
    category: 'tools',
    title: 'Hatırlatıcılar & Yedekleme',
    badge: 'Bildirim & Veri',
    description:
      'Ders, sınav, ödev ve yemek bildirimlerini tek ekrandan yönetin. Tüm verileriniz kendi cihazınızda saklanır; tek tıkla yedek alabilirsiniz.',
    accent: '#0d9488',
    softBg: 'rgba(13, 148, 136, 0.11)',
  },
];

function roundRect(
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
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function drawCardSymbol(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (id) {
    case 'schedule':
    case 'calendar':
      roundRect(ctx, cx - 9, cy - 8, 18, 17, 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 2);
      ctx.lineTo(cx + 9, cy - 2);
      ctx.moveTo(cx - 5, cy - 11);
      ctx.lineTo(cx - 5, cy - 6);
      ctx.moveTo(cx + 5, cy - 11);
      ctx.lineTo(cx + 5, cy - 6);
      ctx.stroke();
      break;
    case 'attendance':
      ctx.beginPath();
      ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 4.5, cy + 0.5);
      ctx.lineTo(cx - 1, cy + 4);
      ctx.lineTo(cx + 5, cy - 3.5);
      ctx.stroke();
      break;
    case 'gpa':
      roundRect(ctx, cx - 8, cy - 10, 16, 20, 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 4);
      ctx.lineTo(cx + 4, cy - 4);
      ctx.moveTo(cx - 4, cy + 2);
      ctx.lineTo(cx - 1, cy + 2);
      ctx.moveTo(cx + 2, cy + 2);
      ctx.lineTo(cx + 4, cy + 2);
      ctx.moveTo(cx - 4, cy + 6);
      ctx.lineTo(cx - 1, cy + 6);
      ctx.moveTo(cx + 2, cy + 6);
      ctx.lineTo(cx + 4, cy + 6);
      ctx.stroke();
      break;
    case 'announcements':
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy + 2);
      ctx.lineTo(cx + 6, cy - 7);
      ctx.lineTo(cx + 6, cy + 8);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 4);
      ctx.lineTo(cx - 5, cy + 9);
      ctx.stroke();
      break;
    case 'bologna':
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 2);
      ctx.lineTo(cx, cy - 8);
      ctx.lineTo(cx + 10, cy - 2);
      ctx.lineTo(cx, cy + 4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 2);
      ctx.lineTo(cx - 6, cy + 7);
      ctx.quadraticCurveTo(cx, cy + 10, cx + 6, cy + 7);
      ctx.lineTo(cx + 6, cy + 2);
      ctx.stroke();
      break;
    case 'weather':
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 3, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, 5.5, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + 8.5, cy + 3);
      ctx.arc(cx + 6.5, cy + 5, 3.5, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(cx - 4, cy + 8.5);
      ctx.arc(cx - 4, cy + 5.5, 3, Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
      break;
    case 'menu':
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'map':
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 7.5, Math.PI * 0.85, Math.PI * 0.15);
      ctx.lineTo(cx, cy + 10);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'services':
      roundRect(ctx, cx - 8, cy - 9, 16, 18, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy - 4);
      ctx.lineTo(cx - 3, cy - 4);
      ctx.moveTo(cx + 3, cy - 4);
      ctx.lineTo(cx + 3, cy - 4);
      ctx.moveTo(cx - 3, cy + 1);
      ctx.lineTo(cx - 3, cy + 1);
      ctx.moveTo(cx + 3, cy + 1);
      ctx.lineTo(cx + 3, cy + 1);
      ctx.moveTo(cx - 2, cy + 9);
      ctx.lineTo(cx - 2, cy + 5);
      ctx.lineTo(cx + 2, cy + 5);
      ctx.lineTo(cx + 2, cy + 9);
      ctx.stroke();
      break;
    case 'appearance':
      ctx.beginPath();
      ctx.arc(cx, cy, 9.5, 0, Math.PI * 1.65);
      ctx.quadraticCurveTo(cx + 5, cy + 2, cx + 2, cy + 5);
      ctx.quadraticCurveTo(cx, cy + 9.5, cx, cy + 9.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 3, 1.4, 0, Math.PI * 2);
      ctx.arc(cx + 3, cy - 3, 1.4, 0, Math.PI * 2);
      ctx.arc(cx - 4, cy + 2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    default:
      ctx.beginPath();
      ctx.ellipse(cx, cy - 5, 8, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 5);
      ctx.lineTo(cx - 8, cy + 5);
      ctx.ellipse(cx, cy + 5, 8, 3, 0, Math.PI, 0, true);
      ctx.lineTo(cx + 8, cy - 5);
      ctx.stroke();
      break;
  }

  ctx.restore();
}

function drawSectionHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  label: string,
  dotColor: string,
  countText: string
) {
  ctx.save();
  ctx.fillStyle = dotColor;
  ctx.beginPath();
  ctx.arc(x + 7, y + 14, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1c1917';
  ctx.font = '800 24px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(label, x + 24, y + 22);

  const labelWidth = ctx.measureText(label).width;
  const lineStart = x + 38 + labelWidth;

  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  const countWidth = ctx.measureText(countText).width;
  const pillW = countWidth + 24;
  const pillX = x + w - pillW;

  ctx.strokeStyle = '#e6e2d6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(lineStart, y + 14);
  ctx.lineTo(pillX - 16, y + 14);
  ctx.stroke();

  ctx.fillStyle = '#f5f2eb';
  roundRect(ctx, pillX, y + 1, pillW, 26, 13);
  ctx.fill();
  ctx.strokeStyle = '#e6e2d6';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#57534e';
  ctx.fillText(countText, pillX + 12, y + 19);
  ctx.restore();
}

export async function renderWelcomeInfographicToCanvas(): Promise<HTMLCanvasElement> {
  const width = 1440;
  const height = 2140;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Görsel tuvali başlatılamadı.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const [dioramaImg, logoImg] = await Promise.all([
    loadImage(dioramaPromoUrl),
    loadImage('/k7_official_logo.png'),
  ]);

  // 1. Base Warm Cream Poster Surface (#fcfbf9 matching WelcomeGuideModal)
  ctx.fillStyle = '#fcfbf9';
  ctx.fillRect(0, 0, width, height);

  // 2. Hero Gradient Header + Diorama Showcase Backdrop (#363d50 -> #8a2a43)
  const heroBgHeight = 760;
  const headerGrad = ctx.createLinearGradient(0, 0, width, heroBgHeight);
  headerGrad.addColorStop(0, '#2a3040');
  headerGrad.addColorStop(0.5, '#363d50');
  headerGrad.addColorStop(1, '#8a2a43');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, heroBgHeight);

  // Subtle decorative warm glow behind header
  const glow = ctx.createRadialGradient(width * 0.5, 160, 40, width * 0.5, 220, 680);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, heroBgHeight);

  // 3. Header Brand Stack
  const padX = 64;
  const contentW = width - padX * 2; // 1312

  // Logo + University Badge
  if (logoImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 16;
    ctx.drawImage(logoImg, padX, 46, 86, 86);
    ctx.restore();
  }

  const titleX = logoImg ? padX + 108 : padX;

  // Institutional Pill
  const uniLabel = 'KİLİS 7 ARALIK ÜNİVERSİTESİ';
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  const uniW = ctx.measureText(uniLabel).width + 32;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRect(ctx, titleX, 46, uniW, 30, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.fillText(uniLabel, titleX + 16, 66);

  // Main Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital Rehberi', titleX, 116);

  // Top-right Highlight Chips (2x2 clean grid or pill row)
  const subtitleText =
    'Ders ve sınav takibinden canlı kampüs hava sahnesine, yemekhane menüsünden yerleşke haritasına kadar tüm araçlar tek yerde.';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const subLines = wrapTextLines(ctx, subtitleText, contentW, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, padX, 166 + idx * 29);
  });

  // 4. Diorama Showcase Frame (y = 228..838 -> 610px height, 1312px width)
  const frameY = 228;
  const frameH = 604;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#1c2433';
  roundRect(ctx, padX, frameY, contentW, frameH, 28);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, padX, frameY, contentW, frameH, 28);
  ctx.clip();

  if (dioramaImg) {
    // Aspect-fill cleanly without distorting the campus island
    const imgRatio = dioramaImg.width / dioramaImg.height;
    const boxRatio = contentW / frameH;
    let drawW = contentW;
    let drawH = frameH;
    let drawX = padX;
    let drawY = frameY;
    if (imgRatio > boxRatio) {
      drawH = frameH;
      drawW = frameH * imgRatio;
      drawX = padX - (drawW - contentW) * 0.5;
    } else {
      drawW = contentW;
      drawH = contentW / imgRatio;
      drawY = frameY - (drawH - frameH) * 0.5;
    }
    ctx.drawImage(dioramaImg, drawX, drawY, drawW, drawH);
  } else {
    const fallbackGrad = ctx.createLinearGradient(padX, frameY, padX + contentW, frameY + frameH);
    fallbackGrad.addColorStop(0, '#363d50');
    fallbackGrad.addColorStop(1, '#8a2a43');
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(padX, frameY, contentW, frameH);
  }

  // Subtle bottom dark edge vignette inside diorama frame for clean contrast with pill strip
  const frameVignette = ctx.createLinearGradient(0, frameY + frameH - 110, 0, frameY + frameH);
  frameVignette.addColorStop(0, 'rgba(15, 23, 42, 0)');
  frameVignette.addColorStop(1, 'rgba(15, 23, 42, 0.72)');
  ctx.fillStyle = frameVignette;
  ctx.fillRect(padX, frameY + frameH - 110, contentW, 110);

  // Subtle bottom caption strip on diorama frame
  const highlights = [
    'Ders & Sınav Takibi',
    'Canlı Hava Sahnesi',
    'Yerleşke Haritası',
    'Hatırlatıcı & Yedekleme',
  ];
  let chipX = padX + 24;
  const chipY = frameY + frameH - 50;
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  for (const h of highlights) {
    const tw = ctx.measureText(h).width;
    const cw = tw + 34;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    roundRect(ctx, chipX, chipY, cw, 32, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(chipX + 14, chipY + 16, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(h, chipX + 24, chipY + 21);
    chipX += cw + 10;
  }

  ctx.restore();

  // Outer crisp border around diorama frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2;
  roundRect(ctx, padX, frameY, contentW, frameH, 28);
  ctx.stroke();

  // 5. Feature Cards Grid (3 Sections, 12 Cards)
  const cardGapX = 24;
  const cardGapY = 16;
  const cardW = (contentW - cardGapX) / 2; // 644
  const cardH = 152;

  const drawCardsSection = (
    items: InfographicItem[],
    startY: number,
    sectionTitle: string,
    dotColor: string,
    countLabel: string
  ): number => {
    drawSectionHeader(ctx, padX, startY, contentW, sectionTitle, dotColor, countLabel);
    let y = startY + 42;

    items.forEach((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const cx = padX + col * (cardW + cardGapX);
      const cy = y + row * (cardH + cardGapY);

      // Card Surface
      ctx.save();
      ctx.shadowColor = 'rgba(28, 25, 23, 0.04)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, cx, cy, cardW, cardH, 20);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#e6e2d6';
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx, cy, cardW, cardH, 20);
      ctx.stroke();

      // Subtle top-left accent bar
      ctx.fillStyle = item.accent;
      roundRect(ctx, cx + 18, cy + 18, 42, 42, 12);
      ctx.fillStyle = item.softBg;
      ctx.fill();
      ctx.strokeStyle = item.accent + '33';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawCardSymbol(ctx, item.id, cx + 39, cy + 39, item.accent);

      // Badge on top right
      ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      const badgeW = ctx.measureText(item.badge).width + 20;
      const badgeX = cx + cardW - 18 - badgeW;
      ctx.fillStyle = '#f5f3ee';
      roundRect(ctx, badgeX, cy + 20, badgeW, 26, 8);
      ctx.fill();
      ctx.strokeStyle = '#e6e2d6';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#57534e';
      ctx.fillText(item.badge, badgeX + 10, cy + 37);

      // Title (clipped safely before badge)
      const maxTitleW = Math.max(120, badgeX - (cx + 74) - 12);
      ctx.fillStyle = '#1c1917';
      ctx.font = '800 18.5px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
      let titleText = item.title;
      if (ctx.measureText(titleText).width > maxTitleW) {
        while (titleText.length > 0 && ctx.measureText(titleText + '…').width > maxTitleW) {
          titleText = titleText.slice(0, -1);
        }
        titleText += '…';
      }
      ctx.fillText(titleText, cx + 74, cy + 45);

      // Description (3 clean wrapped lines)
      ctx.fillStyle = '#57534e';
      ctx.font = '500 15.5px "Plus Jakarta Sans", system-ui, sans-serif';
      const lines = wrapTextLines(ctx, item.description, cardW - 40, 3);
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, cx + 20, cy + 84 + lIdx * 23);
      });
    });

    const totalRows = Math.ceil(items.length / 2);
    return y + totalRows * cardH + Math.max(0, totalRows - 1) * cardGapY;
  };

  let cursorY = 862;
  const academicItems = INFOGRAPHIC_ITEMS.filter((i) => i.category === 'academic');
  const campusItems = INFOGRAPHIC_ITEMS.filter((i) => i.category === 'campus');
  const toolItems = INFOGRAPHIC_ITEMS.filter((i) => i.category === 'tools');

  cursorY = drawCardsSection(academicItems, cursorY, 'Akademik', '#8a2a43', '6 Modül');
  cursorY += 24;
  cursorY = drawCardsSection(campusItems, cursorY, 'Kampüs Yaşamı', '#0284c7', '4 Modül');
  cursorY += 24;
  cursorY = drawCardsSection(toolItems, cursorY, 'Kişiselleştirme & Veri', '#0d9488', '2 Modül');

  // 6. Footer Strip
  const footerY = Math.max(cursorY + 26, height - 106);
  const footerGrad = ctx.createLinearGradient(0, footerY, width, height);
  footerGrad.addColorStop(0, '#363d50');
  footerGrad.addColorStop(1, '#8a2a43');
  ctx.fillStyle = footerGrad;
  ctx.fillRect(0, footerY, width, height - footerY);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital  ·  Kilis 7 Aralık Üniversitesi', padX, footerY + 48);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Öğrenciler ve akademisyenler için geliştirildi · Verileriniz yalnızca kendi cihazınızda saklanır',
    padX,
    footerY + 76
  );

  const devBadge = 'BETA · ŞAHİN MÜHENDİSLİK';
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  const devW = ctx.measureText(devBadge).width + 30;
  const devX = width - padX - devW;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRect(ctx, devX, footerY + 34, devW, 38, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.fillText(devBadge, devX + 15, footerY + 59);

  return canvas;
}

export async function generateWelcomeInfographicDataUrl(): Promise<string> {
  const canvas = await renderWelcomeInfographicToCanvas();
  return canvas.toDataURL('image/png', 1.0);
}

export async function downloadWelcomeInfographic(preferShare = false): Promise<ImageSaveResult> {
  const canvas = await renderWelcomeInfographicToCanvas();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('İnfografik dosyası oluşturulamadı.'));
      },
      'image/png',
      1.0
    );
  });

  const filename = 'k7au-dijital-kampus-rehberi-infografik.png';
  return saveImageBlobToDevice(blob, {
    filename,
    title: 'K7AÜ Kampüs Dijital Rehberi İnfografiği',
    text: 'Kilis 7 Aralık Üniversitesi — K7AÜ Kampüs Dijital Tanıtım Rehberi',
    preferShare,
    useWebShareOnMobile: true,
  });
}
