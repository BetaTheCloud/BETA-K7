/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs Dijital Rehberi - Kurumsal Defter & Editoryal İnfografik Üretici
 */

import { CAMPUS_DIORAMA_IMAGE_URL } from '../components/weather/globe/campusGlobeTypes';
import { saveImageBlobToDevice, ImageSaveResult } from './downloadImage';

export type InfographicThemeId = 'forest' | 'burgundy';

export type InfographicCategory = 'academic' | 'faculty' | 'campus' | 'tools';

export interface InfographicItem {
  id: string;
  category: InfographicCategory;
  title: string;
  kicker: string;
  description: string;
}

export interface InfographicThemeSpec {
  id: InfographicThemeId;
  label: string;
  shortLabel: string;
  description: string;
  backdropBase: string;
  backdropEdge: string;
  sheetFill: string;
  sheetShadow: string;
  gridColor: string;
  ribbonTop: string;
  ribbonBottom: string;
  ribbonHighlight: string;
  ribbonStitch: string;
  accentInk: string;
  secondaryInk: string;
  titleInk: string;
  bodyInk: string;
  mutedInk: string;
  ruleStrong: string;
  ruleSubtle: string;
  plateMatBorder: string;
}

export const INFOGRAPHIC_THEMES: Record<InfographicThemeId, InfographicThemeSpec> = {
  forest: {
    id: 'forest',
    label: 'Çam Yeşili & Bordo Kurdele',
    shortLabel: 'Çam Yeşili',
    description: 'Koyu çam yeşili zemin, krem arşiv defter sayfası ve bordo ayraç kurdelesi.',
    backdropBase: '#122B23',
    backdropEdge: '#0B1D17',
    sheetFill: '#F4EFE4',
    sheetShadow: 'rgba(3, 10, 8, 0.50)',
    gridColor: 'rgba(154, 138, 112, 0.068)',
    ribbonTop: '#7B1F32',
    ribbonBottom: '#5A1423',
    ribbonHighlight: 'rgba(232, 198, 162, 0.34)',
    ribbonStitch: 'rgba(246, 228, 214, 0.16)',
    accentInk: '#781D30',
    secondaryInk: '#16392D',
    titleInk: '#191E1B',
    bodyInk: '#49453D',
    mutedInk: '#6E685D',
    ruleStrong: '#CBBCA2',
    ruleSubtle: 'rgba(165, 148, 120, 0.34)',
    plateMatBorder: '#D4C7AE',
  },
  burgundy: {
    id: 'burgundy',
    label: 'Kurumsal Bordo & Çam Kurdele',
    shortLabel: 'Kurumsal Bordo',
    description: 'Derin kurumsal bordo zemin, krem arşiv defter sayfası ve çam yeşili ayraç kurdelesi.',
    backdropBase: '#42121F',
    backdropEdge: '#2B0A13',
    sheetFill: '#F5F0E6',
    sheetShadow: 'rgba(18, 4, 8, 0.52)',
    gridColor: 'rgba(154, 134, 114, 0.068)',
    ribbonTop: '#173C2F',
    ribbonBottom: '#0F2920',
    ribbonHighlight: 'rgba(220, 200, 156, 0.32)',
    ribbonStitch: 'rgba(235, 240, 232, 0.16)',
    accentInk: '#173C2F',
    secondaryInk: '#781D30',
    titleInk: '#1D191B',
    bodyInk: '#4B4440',
    mutedInk: '#6E6662',
    ruleStrong: '#CEBEA4',
    ruleSubtle: 'rgba(168, 148, 124, 0.34)',
    plateMatBorder: '#D6C8B0',
  },
};

export const INFOGRAPHIC_SECTIONS: Array<{
  category: InfographicCategory;
  roman: string;
  title: string;
  countLabel: string;
}> = [
  {
    category: 'academic',
    roman: 'I',
    title: 'Akademik ve Öğrenci Araçları',
    countLabel: '6 Modül',
  },
  {
    category: 'faculty',
    roman: 'II',
    title: 'Akademisyen Çalışma Alanı',
    countLabel: '4 Modül',
  },
  {
    category: 'campus',
    roman: 'III',
    title: 'Kampüs Yaşamı ve Tesisler',
    countLabel: '4 Modül',
  },
  {
    category: 'tools',
    roman: 'IV',
    title: 'Kişiselleştirme ve Veri Güvenliği',
    countLabel: '2 Modül',
  },
];

export const INFOGRAPHIC_ITEMS: InfographicItem[] = [
  // I. Akademik ve Öğrenci Araçları (6 Modül)
  {
    id: 'schedule',
    category: 'academic',
    title: 'Ders, Ödev, Sınav ve Notlar',
    kicker: 'DERSLERİM',
    description:
      'Haftalık ders programınızı, ödev teslimlerini, sınav takviminizi ve notlarınızı tek merkezden yönetin; görsel, PDF veya takvim dosyası olarak dışa aktarın.',
  },
  {
    id: 'attendance',
    category: 'academic',
    title: 'Devamsızlık Takibi',
    kicker: 'YOKLAMA',
    description:
      'Her ders için devamsızlık sınırını tanımlayıp haftalık katılımı işaretleyin; kalan hakkınızı ve risk durumunu Günün Programı kartından anında izleyin.',
  },
  {
    id: 'gpa',
    category: 'academic',
    title: 'Not ve GNO Hesaplama',
    kicker: 'ORTALAMAM',
    description:
      'Güncel harf notu ölçeğiyle vize puanınıza göre finalde gereken notu hesaplayın; derslerinizi programdan aktararak dönemlik ve genel ortalamanızı görün.',
  },
  {
    id: 'announcements',
    category: 'academic',
    title: 'Duyuru ve Haber Akışı',
    kicker: 'BİRİM BAZLI',
    description:
      'Rektörlük, fakülte, enstitü ve MYO duyuru ile haberlerini ayrı sekmelerde izleyin; biriminizi sabitleyip eklenen afiş, tablo ve PDF belgelerini açın.',
  },
  {
    id: 'calendar',
    category: 'academic',
    title: 'Akademik Takvim',
    kicker: 'GERİ SAYIM',
    description:
      'Kayıt haftaları, sınav dönemleri ve resmi tatilleri canlı geri sayımlarla takip edin; biriminize özel takvimi bağlayıp PDF veya görsel olarak kaydedin.',
  },
  {
    id: 'bologna',
    category: 'academic',
    title: 'Bologna Bilgi Paketi',
    kicker: 'MÜFREDAT',
    description:
      'Ön lisans, lisans ve lisansüstü bölümlerin dönemlik ders planlarına, AKTS kredilerine ve içeriklerine ulaşın; PDF alın veya Derslerim ve GNO’ya aktarın.',
  },

  // II. Akademisyen Çalışma Alanı (4 Modül)
  {
    id: 'academy-courses',
    category: 'faculty',
    title: 'Sınıf Takibi, İzlence ve ÖÇ Matrisi',
    kicker: 'DERS & MATRİS',
    description:
      '1–4. sınıf ve lisansüstü ders ilerlemesini kaydedin; Bologna bağlantılı A4 PDF ders izlencesi, haftalık ders föyleri ve Bloom düzeyli ÖÇ–Soru matrisi üretin.',
  },
  {
    id: 'academy-advising',
    category: 'faculty',
    title: 'Tez Panosu ve Grup Kurası',
    kicker: 'DANIŞMANLIK',
    description:
      'Lisans bitirme, yüksek lisans ve doktora tez danışmanlığı aşamalarını izleyin; rastgele proje grupları ve zaman dilimli sunum sırası kuraları oluşturun.',
  },
  {
    id: 'academy-office',
    category: 'faculty',
    title: 'Toplantı Tutanağı ve Ofis Afişi',
    kicker: 'KURUL & OFİS',
    description:
      'Bölüm kurulu ve komisyon kararları için imza bloklu A4 PDF tutanak hazırlayın; yazdırılabilir ofis kapı afişi ve paylaşılabilir dijital kartvizit oluşturun.',
  },
  {
    id: 'academy-cv',
    category: 'faculty',
    title: 'Akademik CV ve Teşvik Hesaplayıcı',
    kicker: 'KARİYER & YÖK',
    description:
      'Eğitim, yayın ve projelerinizle çok sayfalı A4 PDF/PNG akademik özgeçmiş oluşturun; YÖK Tablo 1–4 katsayılarıyla yıllık teşvik ön hesabı ve raporu alın.',
  },

  // III. Kampüs Yaşamı ve Tesisler (4 Modül)
  {
    id: 'weather',
    category: 'campus',
    title: 'Canlı 3B Kampüs Hava Dioramı',
    kicker: '3B DİORAMA',
    description:
      'Anlık hava, saatlik ve haftalık tahminleri gerçekçi bulut, yağış, kar, mevsim dokusu, gökkuşağı, ortam sesi ve 24 saatlik ışık döngüsüyle 3B kampüste izleyin.',
  },
  {
    id: 'menu',
    category: 'campus',
    title: 'Yemekhane ve Kalori Takibi',
    kicker: 'BESLENME',
    description:
      'Günlük ve aylık yemek listelerini inceleyin, yediğiniz öğünleri işaretleyerek günlük kalori hedefinizi izleyin; rezervasyon portalına ulaşın ve hatırlatıcı kurun.',
  },
  {
    id: 'library',
    category: 'campus',
    title: 'Merkez Kütüphane ve Ödünç Takibi',
    kicker: 'KÜTÜPHANE',
    description:
      'Katalog taraması ve çalışma saatlerine anında erişin; ödünç aldığınız kitapları kaydederek son teslim tarihlerini ve otomatik iade hatırlatıcılarını izleyin.',
  },
  {
    id: 'map-services',
    category: 'campus',
    title: 'Yerleşke Haritası, Ulaşım ve Rehber',
    kicker: 'HARİTA & REHBER',
    description:
      'Fakülteleri, yurtları ve tesisleri uydu haritasında rota ile bulun; personel ve telefon rehberi, dolmuş hatları, formlar, etkinlikler, spor ve konukevi tek yerde.',
  },

  // IV. Kişiselleştirme ve Veri Güvenliği (2 Modül)
  {
    id: 'appearance',
    category: 'tools',
    title: 'Görünüm, Yazı Tipi ve Menü Düzeni',
    kicker: 'ARAYÜZ',
    description:
      '5 renk paleti, açık veya koyu tema, yazı tipi ve ikon paketleriyle arayüzü uyarlayın; alt menüyü, Hızlı Servisleri ve ana sayfa kartlarını dilediğiniz gibi sıralayın.',
  },
  {
    id: 'backup',
    category: 'tools',
    title: 'Akıllı Hatırlatıcılar ve Yedekleme',
    kicker: 'GİZLİLİK',
    description:
      'Ders, sınav, ödev, yemekhane ve kütüphane iade hatırlatıcılarını yönetin; tüm kişisel verileriniz yalnızca cihazınızda saklanır, dilediğiniz an yedekleyip geri yükleyin.',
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

/**
 * Cleanly extracts the floating circular campus island from its pitch-black studio backdrop
 * using border flood-fill + gentle edge anti-aliasing so it sits naturally on any theme plate.
 */
function extractFloatingIslandCutout(img: HTMLImageElement): HTMLCanvasElement {
  const maxW = 1400;
  const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth || img.width));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return off;

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(img, 0, 0, w, h);

  try {
    const imageData = octx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const total = w * h;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isBackdropPixel = (pIdx: number): boolean => {
      const i = pIdx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      return r <= 18 && g <= 18 && b <= 18 && Math.max(r, g, b) <= 20;
    };

    const enqueue = (x: number, y: number) => {
      const pIdx = y * w + x;
      if (visited[pIdx]) return;
      if (!isBackdropPixel(pIdx)) return;
      visited[pIdx] = 1;
      queue[tail++] = pIdx;
    };

    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (head < tail) {
      const pIdx = queue[head++];
      const x = pIdx % w;
      const y = (pIdx - x) / w;
      data[pIdx * 4 + 3] = 0;

      if (x > 0) enqueue(x - 1, y);
      if (x + 1 < w) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y + 1 < h) enqueue(x, y + 1);
    }

    // Soft 1-pixel edge anti-aliasing where island meets cleared backdrop
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const pIdx = y * w + x;
        if (visited[pIdx]) continue;
        const touchesBg =
          visited[pIdx - 1] || visited[pIdx + 1] || visited[pIdx - w] || visited[pIdx + w];
        if (!touchesBg) continue;
        const i = pIdx * 4;
        const lum = Math.max(data[i], data[i + 1], data[i + 2]);
        if (lum < 48) {
          const factor = Math.max(0, Math.min(1, (lum - 14) / 34));
          data[i + 3] = Math.round(data[i + 3] * factor);
        }
      }
    }

    octx.putImageData(imageData, 0, 0);
  } catch {
    // Keep original image if pixel readout is restricted
  }

  return off;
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

/**
 * Generates a subtle deterministic archival paper / bookcloth grain tile
 * so matte surfaces feel tactile rather than flat digital fills.
 */
function createPaperGrainPattern(
  ctx: CanvasRenderingContext2D,
  alphaScale: number,
  isDarkSurface: boolean
): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  const imgData = tctx.createImageData(128, 128);
  const data = imgData.data;
  let seed = isDarkSurface ? 41927 : 79313;

  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const rand = (seed >>> 24) / 255;
    const bright = rand > 0.5 ? 255 : 0;
    const strength = Math.abs(rand - 0.5) * 2 * alphaScale;
    data[i] = bright;
    data[i + 1] = bright;
    data[i + 2] = isDarkSurface ? bright : Math.max(0, bright - 14);
    data[i + 3] = Math.round(strength * 255);
  }

  tctx.putImageData(imgData, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: 'left' | 'right' | 'center' = 'left'
) {
  const chars = Array.from(text);
  if (chars.length === 0) return;

  const totalW =
    chars.reduce((acc, ch) => acc + ctx.measureText(ch).width, 0) +
    letterSpacing * Math.max(0, chars.length - 1);

  let cursorX = x;
  if (align === 'right') cursorX = x - totalW;
  else if (align === 'center') cursorX = x - totalW / 2;

  for (const ch of chars) {
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + letterSpacing;
  }
}

function drawBookmarkRibbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  width: number,
  height: number,
  notchDepth: number,
  theme: InfographicThemeSpec
) {
  const bottomY = topY + height;
  const centerX = x + width / 2;

  const traceRibbonPath = () => {
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x + width, topY);
    ctx.lineTo(x + width, bottomY);
    ctx.lineTo(centerX, bottomY - notchDepth);
    ctx.lineTo(x, bottomY);
    ctx.closePath();
  };

  // Realistic soft cast shadow onto the warm archival sheet
  ctx.save();
  ctx.shadowColor = 'rgba(14, 12, 10, 0.34)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 12;

  const ribGrad = ctx.createLinearGradient(x, topY, x + width, bottomY);
  ribGrad.addColorStop(0, theme.ribbonTop);
  ribGrad.addColorStop(0.55, theme.ribbonTop);
  ribGrad.addColorStop(1, theme.ribbonBottom);
  ctx.fillStyle = ribGrad;
  traceRibbonPath();
  ctx.fill();
  ctx.restore();

  // Subtle silk/grosgrain fabric vertical shading & top edge fold highlight
  ctx.save();
  traceRibbonPath();
  ctx.clip();

  const sheen = ctx.createLinearGradient(x, topY, x + width, topY);
  sheen.addColorStop(0, 'rgba(0, 0, 0, 0.16)');
  sheen.addColorStop(0.2, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, topY, width, height);

  // Top edge subtle thickness highlight
  ctx.fillStyle = theme.ribbonHighlight;
  ctx.fillRect(x, topY, width, 2.5);

  // Delicate vertical weave edge stitch lines
  ctx.strokeStyle = theme.ribbonStitch;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x + 7, topY + 6);
  ctx.lineTo(x + 7, bottomY - 6);
  ctx.moveTo(x + width - 7, topY + 6);
  ctx.lineTo(x + width - 7, bottomY - 6);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawChapterHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  roman: string,
  title: string,
  countLabel: string,
  theme: InfographicThemeSpec
) {
  ctx.save();

  // Roman index in crisp Outfit Bold
  ctx.fillStyle = theme.accentInk;
  ctx.font = '700 22px "Outfit", system-ui, sans-serif';
  const romanLabel = `${roman}.`;
  ctx.fillText(romanLabel, x, y + 24);
  const romanW = ctx.measureText(romanLabel).width;

  // Chapter Title
  ctx.fillStyle = theme.titleInk;
  ctx.font = '700 23px "Outfit", system-ui, sans-serif';
  ctx.fillText(title, x + romanW + 10, y + 24);

  // Quiet right-aligned module count (plain typography — zero pills)
  ctx.fillStyle = theme.mutedInk;
  ctx.font = '600 13.5px "Outfit", system-ui, sans-serif';
  drawTrackedText(ctx, countLabel.toLocaleUpperCase('tr-TR'), x + w, y + 22, 1.5, 'right');

  // Double-hairline editorial rule
  ctx.strokeStyle = theme.ruleStrong;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y + 36);
  ctx.lineTo(x + w, y + 36);
  ctx.stroke();

  ctx.strokeStyle = theme.ruleSubtle;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 40);
  ctx.lineTo(x + w, y + 40);
  ctx.stroke();

  ctx.restore();
}

async function ensureOutfitFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 15px "Outfit"'),
      document.fonts.load('500 17px "Outfit"'),
      document.fonts.load('600 15px "Outfit"'),
      document.fonts.load('700 24px "Outfit"'),
      document.fonts.load('800 48px "Outfit"'),
      document.fonts.ready,
    ]);
  } catch {
    // Proceed cleanly with system fallback if fonts API is unavailable
  }
}

export async function renderWelcomeInfographicToCanvas(
  themeId: InfographicThemeId = 'forest'
): Promise<HTMLCanvasElement> {
  await ensureOutfitFontsLoaded();

  const theme = INFOGRAPHIC_THEMES[themeId] ?? INFOGRAPHIC_THEMES.forest;
  const width = 1440;
  const height = 2560;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Görsel tuvali başlatılamadı.');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const dioramaImg = await loadImage(CAMPUS_DIORAMA_IMAGE_URL);

  // 1. Deep Matte Heritage Backdrop (Forest Green or Institutional Burgundy)
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.28,
    120,
    width * 0.5,
    height * 0.5,
    height * 0.78
  );
  bgGrad.addColorStop(0, theme.backdropBase);
  bgGrad.addColorStop(1, theme.backdropEdge);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const darkGrain = createPaperGrainPattern(ctx, 0.042, true);
  if (darkGrain) {
    ctx.fillStyle = darkGrain;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Floating Archival Stationery Sheet (Modeled on the Heritage Notebook Reference)
  const sheetX = 76;
  const sheetY = 112;
  const sheetW = width - sheetX * 2; // 1288
  const sheetH = height - sheetY * 2; // 2336
  const sheetRadius = 24;

  ctx.save();
  ctx.shadowColor = theme.sheetShadow;
  ctx.shadowBlur = 52;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = theme.sheetFill;
  roundRect(ctx, sheetX, sheetY, sheetW, sheetH, sheetRadius);
  ctx.fill();
  ctx.restore();

  // Clip interior sheet textures & subtle ledger micro-grid
  ctx.save();
  roundRect(ctx, sheetX, sheetY, sheetW, sheetH, sheetRadius);
  ctx.clip();

  // Ultra-subtle warm light wash from top-left to give paper physical depth
  const sheetWash = ctx.createLinearGradient(sheetX, sheetY, sheetX + sheetW, sheetY + sheetH);
  sheetWash.addColorStop(0, 'rgba(255, 253, 248, 0.42)');
  sheetWash.addColorStop(0.5, 'rgba(244, 239, 228, 0)');
  sheetWash.addColorStop(1, 'rgba(182, 165, 136, 0.10)');
  ctx.fillStyle = sheetWash;
  ctx.fillRect(sheetX, sheetY, sheetW, sheetH);

  // Faint archival notebook micro-grid (visible in reference stationery sheet)
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1;
  const gridStep = 44;
  ctx.beginPath();
  for (let gx = sheetX + gridStep; gx < sheetX + sheetW; gx += gridStep) {
    ctx.moveTo(gx, sheetY);
    ctx.lineTo(gx, sheetY + sheetH);
  }
  for (let gy = sheetY + gridStep; gy < sheetY + sheetH; gy += gridStep) {
    ctx.moveTo(sheetX, gy);
    ctx.lineTo(sheetX + sheetW, gy);
  }
  ctx.stroke();

  // Paper fiber grain on the cream sheet
  const paperGrain = createPaperGrainPattern(ctx, 0.026, false);
  if (paperGrain) {
    ctx.fillStyle = paperGrain;
    ctx.fillRect(sheetX, sheetY, sheetW, sheetH);
  }

  // Hairline inner sheet edge sheen
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, sheetX + 1, sheetY + 1, sheetW - 2, sheetH - 2, sheetRadius - 1);
  ctx.stroke();

  ctx.restore();

  // 3. Signature Hanging Bookmark Ribbon (Top-Right, Protruding Above Sheet Top Edge)
  const ribbonW = 86;
  const ribbonX = sheetX + sheetW - 156;
  const ribbonTopY = sheetY - 18;
  const ribbonH = 196;
  drawBookmarkRibbon(ctx, ribbonX, ribbonTopY, ribbonW, ribbonH, 34, theme);

  // 4. Institutional Editorial Masthead (Outfit Typography, Aligned with Top Horizontal Rule)
  const innerPadX = 68;
  const innerX = sheetX + innerPadX; // 144
  const innerW = sheetW - innerPadX * 2; // 1152
  const mastheadMaxW = ribbonX - innerX - 44; // Stops cleanly before the ribbon

  ctx.save();
  ctx.fillStyle = theme.accentInk;
  ctx.font = '700 14px "Outfit", system-ui, sans-serif';
  drawTrackedText(
    ctx,
    'KAMPÜS REHBERİ  ·  16 MODÜL  ·  ÖĞRENCİ VE AKADEMİSYEN',
    innerX,
    sheetY + 72,
    2.1,
    'left'
  );

  ctx.fillStyle = theme.titleInk;
  ctx.font = '800 48px "Outfit", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital Rehberi', innerX, sheetY + 130);

  ctx.fillStyle = theme.bodyInk;
  ctx.font = '400 18px "Outfit", system-ui, sans-serif';
  const deckText =
    'Ders ve sınav yönetiminden akademisyen çalışma alanına, canlı 3B kampüs dioramından yerleşke haritasına kadar tüm üniversite araçları tek uygulamada.';
  const deckLines = wrapTextLines(ctx, deckText, mastheadMaxW);
  deckLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, innerX, sheetY + 168 + idx * 27);
  });

  // Top horizontal brass rule stopping cleanly left of the ribbon (echoing the reference template)
  const topRuleY = sheetY + 220;
  ctx.strokeStyle = theme.ruleStrong;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, topRuleY);
  ctx.lineTo(ribbonX - 36, topRuleY);
  ctx.stroke();
  ctx.restore();

  // 5. Curated Archival Diorama Plate (New 4K Circular Campus Island on Studio Backdrop)
  const plateY = topRuleY + 28; // 360
  const plateH = 414;
  const matPad = 10;

  ctx.save();
  ctx.fillStyle = '#EFE9DC';
  roundRect(ctx, innerX, plateY, innerW, plateH, 10);
  ctx.fill();
  ctx.strokeStyle = theme.plateMatBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, innerX, plateY, innerW, plateH, 10);
  ctx.stroke();

  const imgX = innerX + matPad;
  const imgY = plateY + matPad;
  const imgW = innerW - matPad * 2;
  const imgH = plateH - matPad * 2;

  ctx.save();
  roundRect(ctx, imgX, imgY, imgW, imgH, 6);
  ctx.clip();

  // Refined studio twilight sky backdrop matched to the chosen institutional theme
  const plateSky = ctx.createRadialGradient(
    imgX + imgW * 0.5,
    imgY + imgH * 0.36,
    40,
    imgX + imgW * 0.5,
    imgY + imgH * 0.54,
    imgW * 0.65
  );
  if (theme.id === 'forest') {
    plateSky.addColorStop(0, '#20483B');
    plateSky.addColorStop(0.55, '#132E25');
    plateSky.addColorStop(1, '#0A1A14');
  } else {
    plateSky.addColorStop(0, '#5D1E2E');
    plateSky.addColorStop(0.55, '#3C111D');
    plateSky.addColorStop(1, '#220810');
  }
  ctx.fillStyle = plateSky;
  ctx.fillRect(imgX, imgY, imgW, imgH);

  // Warm subtle horizon glow behind the floating circular island
  const horizonGlow = ctx.createRadialGradient(
    imgX + imgW * 0.5,
    imgY + imgH * 0.52,
    20,
    imgX + imgW * 0.5,
    imgY + imgH * 0.52,
    imgW * 0.42
  );
  horizonGlow.addColorStop(0, 'rgba(244, 228, 198, 0.16)');
  horizonGlow.addColorStop(0.6, 'rgba(244, 228, 198, 0.04)');
  horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(imgX, imgY, imgW, imgH);

  if (dioramaImg) {
    const cutout = extractFloatingIslandCutout(dioramaImg);
    const imgRatio = cutout.width / cutout.height;
    const padInnerX = 36;
    const padInnerY = 8;
    const availW = imgW - padInnerX * 2;
    const availH = imgH - padInnerY * 2;

    let drawW = availW;
    let drawH = drawW / imgRatio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * imgRatio;
    }
    const drawX = imgX + (imgW - drawW) * 0.5;
    const drawY = imgY + (imgH - drawH) * 0.52;

    // Grounding soft ambient shadow beneath the floating island
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.46)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 16;
    ctx.drawImage(cutout, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // Subtle inner archival hairline inside the plate
  ctx.strokeStyle = 'rgba(244, 236, 220, 0.16)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, imgX, imgY, imgW, imgH, 6);
  ctx.stroke();
  ctx.restore();

  // Clean Outfit figure caption beneath the plate
  ctx.fillStyle = theme.mutedInk;
  ctx.font = '500 14.5px "Outfit", system-ui, sans-serif';
  ctx.fillText(
    'Şekil 01 — Gerçek zamanlı bulutlar, yağış, kar, mevsim dokuları ve 24 saatlik ışık döngüsüne sahip 3B Merkez Kampüs Dioramı.',
    innerX + 2,
    plateY + plateH + 26
  );
  ctx.restore();

  // 6. Four Institutional Chapters (16 Modules — Clean 2-Column Archival Editorial Ledger)
  const colGap = 52;
  const colW = (innerW - colGap) / 2; // 550
  const centerRuleX = innerX + colW + colGap / 2;
  const rowH = 136;

  let cursorY = plateY + plateH + 58; // 832
  let globalIndex = 1;

  INFOGRAPHIC_SECTIONS.forEach((section, secIdx) => {
    const items = INFOGRAPHIC_ITEMS.filter((it) => it.category === section.category);
    if (items.length === 0) return;

    drawChapterHeader(
      ctx,
      innerX,
      cursorY,
      innerW,
      section.roman,
      section.title,
      section.countLabel,
      theme
    );

    const gridStartY = cursorY + 46;
    const totalRows = Math.ceil(items.length / 2);

    // Delicate vertical center hairline spanning the rows of this chapter
    ctx.save();
    ctx.strokeStyle = theme.ruleSubtle;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centerRuleX, gridStartY + 12);
    ctx.lineTo(centerRuleX, gridStartY + totalRows * rowH - 12);
    ctx.stroke();
    ctx.restore();

    items.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = innerX + col * (colW + colGap);
      const cy = gridStartY + row * rowH;
      const numStr = String(globalIndex).padStart(2, '0');
      globalIndex += 1;

      ctx.save();

      // Editorial Index + Unboxed Category Kicker (e.g., "01  ·  DERSLERİM")
      ctx.fillStyle = theme.accentInk;
      ctx.font = '700 12.5px "Outfit", system-ui, sans-serif';
      drawTrackedText(ctx, `${numStr}  ·  ${item.kicker}`, cx, cy + 22, 1.4, 'left');

      // Crisp Module Title
      ctx.fillStyle = theme.titleInk;
      ctx.font = '700 20px "Outfit", system-ui, sans-serif';
      ctx.fillText(item.title, cx, cy + 49);

      // Complete, legible editorial description (up to 3 lines, never clipped)
      ctx.fillStyle = theme.bodyInk;
      ctx.font = '400 15px "Outfit", system-ui, sans-serif';
      const lines = wrapTextLines(ctx, item.description, colW - 6);
      lines.slice(0, 3).forEach((line, lIdx) => {
        ctx.fillText(line, cx, cy + 75 + lIdx * 21.5);
      });

      ctx.restore();

      // Horizontal hairline separator between rows inside a chapter
      if (col === 0 && row < totalRows - 1) {
        ctx.save();
        ctx.strokeStyle = theme.ruleSubtle;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, cy + rowH - 2);
        ctx.lineTo(innerX + innerW, cy + rowH - 2);
        ctx.stroke();
        ctx.restore();
      }
    });

    cursorY = gridStartY + totalRows * rowH + (secIdx < INFOGRAPHIC_SECTIONS.length - 1 ? 26 : 0);
  });

  // 7. Ruled Notebook Colophon Footer (Echoing the Bottom Ruled Lines in the Reference Stationery)
  const footerTopY = Math.max(cursorY + 34, sheetY + sheetH - 188);
  const lineGap = 36;

  ctx.save();
  ctx.strokeStyle = theme.ruleSubtle;
  ctx.lineWidth = 1.1;

  for (let i = 0; i < 4; i++) {
    const ly = footerTopY + i * lineGap;
    ctx.beginPath();
    ctx.moveTo(innerX, ly);
    ctx.lineTo(innerX + innerW, ly);
    ctx.stroke();
  }

  // Row 1 inside notebook lines
  ctx.fillStyle = theme.titleInk;
  ctx.font = '700 19px "Outfit", system-ui, sans-serif';
  ctx.fillText('K7AÜ Kampüs Dijital Rehberi', innerX + 2, footerTopY + 26);

  ctx.fillStyle = theme.accentInk;
  ctx.font = '700 13.5px "Outfit", system-ui, sans-serif';
  drawTrackedText(ctx, 'BETA  ·  ŞAHİN MÜHENDİSLİK', innerX + innerW - 2, footerTopY + 25, 1.8, 'right');

  // Row 2 inside notebook lines
  ctx.fillStyle = theme.bodyInk;
  ctx.font = '400 15px "Outfit", system-ui, sans-serif';
  ctx.fillText(
    'Öğrenciler ve akademisyenler için geliştirildi · Tüm kişisel veriler yalnızca kendi cihazınızda saklanır.',
    innerX + 2,
    footerTopY + lineGap + 25
  );

  ctx.fillStyle = theme.mutedInk;
  ctx.font = '600 13.5px "Outfit", system-ui, sans-serif';
  drawTrackedText(ctx, '16 MODÜL  ·  4 BÖLÜM', innerX + innerW - 2, footerTopY + lineGap + 25, 1.4, 'right');

  // Row 3 quiet archival edition note
  ctx.fillStyle = theme.mutedInk;
  ctx.font = '500 14px "Outfit", system-ui, sans-serif';
  ctx.fillText(
    theme.id === 'forest'
      ? 'Kurumsal Defter Serisi — Çam Yeşili Baskı'
      : 'Kurumsal Defter Serisi — Bordo Baskı',
    innerX + 2,
    footerTopY + lineGap * 2 + 25
  );

  ctx.fillStyle = theme.secondaryInk;
  ctx.font = '700 13.5px "Outfit", system-ui, sans-serif';
  drawTrackedText(ctx, 'K7AÜ', innerX + innerW - 2, footerTopY + lineGap * 2 + 25, 2.6, 'right');

  ctx.restore();

  return canvas;
}

export async function generateWelcomeInfographicDataUrl(
  themeId: InfographicThemeId = 'forest'
): Promise<string> {
  const canvas = await renderWelcomeInfographicToCanvas(themeId);
  return canvas.toDataURL('image/png', 1.0);
}

export async function downloadWelcomeInfographic(
  preferShare = false,
  themeId: InfographicThemeId = 'forest'
): Promise<ImageSaveResult> {
  const canvas = await renderWelcomeInfographicToCanvas(themeId);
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

  const themeSuffix = themeId === 'burgundy' ? 'bordo' : 'cam-yesili';
  const filename = `k7au-kampus-dijital-rehberi-${themeSuffix}.png`;
  return saveImageBlobToDevice(blob, {
    filename,
    title: 'K7AÜ Kampüs Dijital Rehberi',
    text: 'K7AÜ Kampüs Dijital Rehberi — Kurumsal Tanıtım İnfografiği',
    preferShare,
    useWebShareOnMobile: true,
  });
}
