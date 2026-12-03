/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs Dijital Rehberi - Yüksek Çözünürlüklü Tanıtım İnfografiği Üretici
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
    title: 'Ders, Ödev, Sınav ve Notlar',
    badge: 'Derslerim',
    description:
      'Haftalık ders programınızı, ödev teslim tarihlerinizi, sınav takviminizi ve ders notlarınızı tek ekrandan yönetin. Programınızı görsel, PDF veya takvim dosyası olarak kaydedin.',
    accent: '#2563eb',
    softBg: 'rgba(37, 99, 235, 0.11)',
  },
  {
    id: 'attendance',
    category: 'academic',
    title: 'Devamsızlık Takibi',
    badge: 'Yoklama',
    description:
      'Her ders için devamsızlık sınırınızı belirleyin ve haftalık katılım durumunuzu işaretleyin. Kalan hakkınızı ve risk durumunuzu ana sayfadaki Günün Programı kartından anında izleyin.',
    accent: '#059669',
    softBg: 'rgba(5, 150, 105, 0.11)',
  },
  {
    id: 'gpa',
    category: 'academic',
    title: 'Not ve GNO Hesaplama',
    badge: 'Ortalamam',
    description:
      'Güncel harf notu sistemine göre vize notunuzu girip finalde kaç almanız gerektiğini hesaplayın. Derslerinizi programdan aktararak dönemlik ve genel ortalamanızı anlık görün.',
    accent: '#7c3aed',
    softBg: 'rgba(124, 58, 237, 0.11)',
  },
  {
    id: 'announcements',
    category: 'academic',
    title: 'Duyuru ve Haber Akışı',
    badge: 'Birim Bazlı',
    description:
      'Rektörlük, fakülte, enstitü ve meslek yüksekokulu duyuru ile haberlerini ayrı sekmelerde takip edin. Biriminizi sabitleyin; eklenen afiş, tablo ve PDF belgelerini doğrudan açın.',
    accent: '#be123c',
    softBg: 'rgba(190, 18, 60, 0.11)',
  },
  {
    id: 'calendar',
    category: 'academic',
    title: 'Akademik Takvim',
    badge: 'Geri Sayım',
    description:
      'Güz ve bahar dönemleri, kayıt haftaları, sınav tarihleri ve resmi tatilleri canlı geri sayımlarla izleyin. Dilerseniz kendi biriminize özel takvimi bağlayıp takviminize aktarın.',
    accent: '#9333ea',
    softBg: 'rgba(147, 51, 234, 0.11)',
  },
  {
    id: 'bologna',
    category: 'academic',
    title: 'Bologna Bilgi Paketi',
    badge: 'Müfredat',
    description:
      'Ön lisans, lisans ve lisansüstü tüm bölümlerin dönemlik ders planlarına, AKTS kredilerine ve ders içeriklerine ulaşın. Dersleri tek dokunuşla Derslerim ve GNO ekranına aktarın.',
    accent: '#4f46e5',
    softBg: 'rgba(79, 70, 229, 0.11)',
  },
  {
    id: 'weather',
    category: 'campus',
    title: 'Canlı Kampüs Hava Dioramı',
    badge: 'Hava Durumu',
    description:
      'Kampüsteki anlık hava durumunu, saatlik ve haftalık tahminleri etkileşimli kampüs dioramı üzerinde izleyin. Günün 24 saatlik ışık döngüsünü kaydırarak gün ve gece geçişlerini keşfedin.',
    accent: '#0284c7',
    softBg: 'rgba(2, 132, 199, 0.11)',
  },
  {
    id: 'menu',
    category: 'campus',
    title: 'Yemekhane ve Kalori Takibi',
    badge: 'Beslenme',
    description:
      'Günlük ve aylık yemek listelerini inceleyin; yediğiniz yemekleri işaretleyerek günlük kalori hedefinizi takip edin. Rezervasyon portalına ulaşın ve hafta içi öğün hatırlatıcısı alın.',
    accent: '#d97706',
    softBg: 'rgba(217, 119, 6, 0.12)',
  },
  {
    id: 'map',
    category: 'campus',
    title: 'Yerleşke Haritası ve Rota',
    badge: 'Harita',
    description:
      'Fakülteleri, kütüphaneyi, yemekhaneyi, yurtları ve spor alanlarını sokak veya uydu görünümünde kolayca bulun. Konumunuza göre kampüs içi mesafeleri ve yol tarifini görüntüleyin.',
    accent: '#0891b2',
    softBg: 'rgba(8, 145, 178, 0.11)',
  },
  {
    id: 'services',
    category: 'campus',
    title: 'Tesisler, Ulaşım ve Rehber',
    badge: 'Hizmetler',
    description:
      'Akademik ve idari personel rehberi, dahili telefon hatları, otobüs güzergâhları, kütüphane katalog araması, dilekçe formları, etkinlikler, spor tesisleri ve konukevi tek merkezde.',
    accent: '#57534e',
    softBg: 'rgba(87, 83, 78, 0.11)',
  },
  {
    id: 'appearance',
    category: 'tools',
    title: 'Görünüm ve Menü Düzeni',
    badge: 'Tasarım',
    description:
      'Farklı renk paletleri, açık veya koyu tema, yazı tipi ve ikon seçenekleriyle arayüzü zevkinize göre uyarlayın. Alt menüyü, Hızlı Servisleri ve ana sayfa kartlarını dilediğiniz gibi sıralayın.',
    accent: '#8a2a43',
    softBg: 'rgba(138, 42, 67, 0.12)',
  },
  {
    id: 'backup',
    category: 'tools',
    title: 'Hatırlatıcılar ve Yedekleme',
    badge: 'Veri Güvenliği',
    description:
      'Ders, sınav, ödev ve yemekhane hatırlatıcılarını tek ekrandan yönetin. Tüm kişisel verileriniz yalnızca kendi cihazınızda saklanır; dilediğiniz zaman yedek alıp geri yükleyebilirsiniz.',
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
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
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
  // Ensure web fonts (Turkish glyphs) are fully loaded before measuring/drawing
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback system fonts if needed
    }
  }

  const width = 1440;
  const height = 2400;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Görsel tuvali başlatılamadı.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const dioramaImg = await loadImage(dioramaPromoUrl);

  // 1. Base Warm Cream Poster Surface (#fcfbf9 matching app theme)
  ctx.fillStyle = '#fcfbf9';
  ctx.fillRect(0, 0, width, height);

  // 2. Hero Gradient Header Backdrop (#2a3040 -> #363d50 -> #8a2a43)
  const heroBgHeight = 680;
  const headerGrad = ctx.createLinearGradient(0, 0, width, heroBgHeight);
  headerGrad.addColorStop(0, '#2a3040');
  headerGrad.addColorStop(0.52, '#363d50');
  headerGrad.addColorStop(1, '#8a2a43');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, width, heroBgHeight);

  // Subtle decorative warm glow behind header
  const glow = ctx.createRadialGradient(width * 0.5, 130, 40, width * 0.5, 200, 700);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, heroBgHeight);

  // 3. Clean Centered Header (Title Only — No University Logo or University Name)
  const padX = 64;
  const contentW = width - padX * 2; // 1312

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 50px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital Rehberi', width / 2, 102);

  const subtitleText =
    'Ders ve sınav yönetiminden canlı kampüs dioramına, yemekhane takibinden yerleşke haritasına kadar tüm kampüs araçları tek uygulamada.';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const subLines = wrapTextLines(ctx, subtitleText, contentW - 140);
  subLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, width / 2, 148 + idx * 30);
  });
  ctx.restore();

  // 4. Diorama Showcase Frame (y = 216..806 -> 590px height, 1312px width)
  const frameY = 216;
  const frameH = 590;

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

  // Subtle bottom dark edge vignette inside diorama frame for crisp readability of highlight strip
  const frameVignette = ctx.createLinearGradient(0, frameY + frameH - 115, 0, frameY + frameH);
  frameVignette.addColorStop(0, 'rgba(15, 23, 42, 0)');
  frameVignette.addColorStop(1, 'rgba(15, 23, 42, 0.76)');
  ctx.fillStyle = frameVignette;
  ctx.fillRect(padX, frameY + frameH - 115, contentW, 115);

  // Highlight chips centered along bottom of diorama frame
  const highlights = [
    'Ders ve Sınav Yönetimi',
    'Canlı Kampüs Dioramı',
    'Yerleşke Haritası',
    'Hatırlatıcı ve Yedekleme',
  ];
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  const chipWidths = highlights.map((h) => ctx.measureText(h).width + 36);
  const chipGap = 12;
  const totalChipsW =
    chipWidths.reduce((acc, w) => acc + w, 0) + chipGap * (highlights.length - 1);
  let chipX = padX + (contentW - totalChipsW) / 2;
  const chipY = frameY + frameH - 52;

  highlights.forEach((h, idx) => {
    const cw = chipWidths[idx];
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    roundRect(ctx, chipX, chipY, cw, 34, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(chipX + 15, chipY + 17, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(h, chipX + 26, chipY + 22);
    chipX += cw + chipGap;
  });

  ctx.restore();

  // Outer crisp border around diorama frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2;
  roundRect(ctx, padX, frameY, contentW, frameH, 28);
  ctx.stroke();

  // 5. Feature Cards Grid (3 Sections, 12 Cards — Generous height so zero text is ever clipped)
  const cardGapX = 24;
  const cardGapY = 18;
  const cardW = (contentW - cardGapX) / 2; // 644
  const cardH = 192;

  const drawCardsSection = (
    items: InfographicItem[],
    startY: number,
    sectionTitle: string,
    dotColor: string,
    countLabel: string
  ): number => {
    drawSectionHeader(ctx, padX, startY, contentW, sectionTitle, dotColor, countLabel);
    const y = startY + 44;

    items.forEach((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const cx = padX + col * (cardW + cardGapX);
      const cy = y + row * (cardH + cardGapY);

      // Card Surface
      ctx.save();
      ctx.shadowColor = 'rgba(28, 25, 23, 0.045)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, cx, cy, cardW, cardH, 22);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#e6e2d6';
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx, cy, cardW, cardH, 22);
      ctx.stroke();

      // Icon Container
      roundRect(ctx, cx + 20, cy + 20, 42, 42, 12);
      ctx.fillStyle = item.softBg;
      ctx.fill();
      ctx.strokeStyle = item.accent + '33';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawCardSymbol(ctx, item.id, cx + 41, cy + 41, item.accent);

      // Badge on top right
      ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      const badgeW = ctx.measureText(item.badge).width + 22;
      const badgeX = cx + cardW - 20 - badgeW;
      ctx.fillStyle = '#f5f3ee';
      roundRect(ctx, badgeX, cy + 22, badgeW, 26, 8);
      ctx.fill();
      ctx.strokeStyle = '#e6e2d6';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#57534e';
      ctx.fillText(item.badge, badgeX + 11, cy + 39);

      // Card Title
      ctx.fillStyle = '#1c1917';
      ctx.font = '800 19.5px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(item.title, cx + 76, cy + 47);

      // Card Description (complete, never truncated)
      ctx.fillStyle = '#57534e';
      ctx.font = '500 15.5px "Plus Jakarta Sans", system-ui, sans-serif';
      const lines = wrapTextLines(ctx, item.description, cardW - 44);
      lines.forEach((line, lIdx) => {
        ctx.fillText(line, cx + 22, cy + 88 + lIdx * 24);
      });
    });

    const totalRows = Math.ceil(items.length / 2);
    return y + totalRows * cardH + Math.max(0, totalRows - 1) * cardGapY;
  };

  let cursorY = 842;
  const academicItems = INFOGRAPHIC_ITEMS.filter((i) => i.category === 'academic');
  const campusItems = INFOGRAPHIC_ITEMS.filter((i) => i.category === 'campus');
  const toolItems = INFOGRAPHIC_ITEMS.filter((i) => i.category === 'tools');

  cursorY = drawCardsSection(academicItems, cursorY, 'Akademik Araçlar', '#8a2a43', '6 Modül');
  cursorY += 32;
  cursorY = drawCardsSection(campusItems, cursorY, 'Kampüs Yaşamı', '#0284c7', '4 Modül');
  cursorY += 32;
  cursorY = drawCardsSection(toolItems, cursorY, 'Kişiselleştirme ve Güvenlik', '#0d9488', '2 Modül');

  // 6. Footer Strip (Clean — No University Name)
  const footerY = Math.max(cursorY + 34, height - 112);
  const footerGrad = ctx.createLinearGradient(0, footerY, width, height);
  footerGrad.addColorStop(0, '#363d50');
  footerGrad.addColorStop(1, '#8a2a43');
  ctx.fillStyle = footerGrad;
  ctx.fillRect(0, footerY, width, height - footerY);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital Rehberi', padX, footerY + 48);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.font = '500 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Öğrenciler ve akademisyenler için geliştirildi · Verileriniz yalnızca kendi cihazınızda saklanır',
    padX,
    footerY + 78
  );

  const devBadge = 'BETA · ŞAHİN MÜHENDİSLİK';
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  const devW = ctx.measureText(devBadge).width + 30;
  const devX = width - padX - devW;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  roundRect(ctx, devX, footerY + 36, devW, 38, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.fillText(devBadge, devX + 15, footerY + 61);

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

  const filename = 'k7au-kampus-dijital-rehberi-infografik.png';
  return saveImageBlobToDevice(blob, {
    filename,
    title: 'K7AÜ Kampüs Dijital Rehberi',
    text: 'K7AÜ Kampüs Dijital Rehberi — Tanıtım İnfografiği',
    preferShare,
    useWebShareOnMobile: true,
  });
}
