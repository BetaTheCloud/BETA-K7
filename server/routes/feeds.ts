import type { Express } from 'express';
import * as cheerio from 'cheerio';
import {
  axiosInstance,
  fetchHtmlWithRetry,
  cleanDuplicateTitle,
  parseDateToTimestamp,
  processInChunks,
  FACULTIES,
  CACHE_TTL,
  CALENDAR_CACHE_TTL,
  getCurrentAcademicYear,
  getAcademicYearStartYear,
  formatDotDateOffset
} from '../shared';
import { getImageSignature, areImagesEqual } from '../../src/lib/utils';

let cachedDeptModule: typeof import('../../src/data/departmentNewsData') | null = null;
async function getDepartmentDataModule() {
  if (!cachedDeptModule) {
    cachedDeptModule = await import('../../src/data/departmentNewsData');
  }
  return cachedDeptModule;
}

let hasSuccessfullyScrapedAnnouncements = false;
let hasSuccessfullyScrapedNews = false;
let lastSuccessfulScrapeTimestamp = 0;

let cachedAnnouncements: any[] = [];
let cachedAnnouncementsTime = 0;
let cachedNews: any[] = [];
let cachedNewsTime = 0;
let cachedCalendar: any[] = [];
let cachedCalendarTime = 0;

let scrapingAnnouncementsPromise: Promise<any[]> | null = null;
let scrapingNewsPromise: Promise<any[]> | null = null;

export function getFeedHealthStatus() {
  const isLive =
    (hasSuccessfullyScrapedAnnouncements && cachedAnnouncements.length > 0) ||
    (hasSuccessfullyScrapedNews && cachedNews.length > 0);
  return {
    isLive,
    lastSyncTime: lastSuccessfulScrapeTimestamp || 0,
    announcementsLive: hasSuccessfullyScrapedAnnouncements,
    newsLive: hasSuccessfullyScrapedNews
  };
}

const MENU_MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];
const MENU_WEEKDAY_NAMES_TR = [
  'Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'
];
const SERVER_MENU_TEMPLATE = [
  { mainDish: 'Mantarlı Tavuk Sote', sideDish: 'Domatesli Bulgur Pilavı', soup: 'Yayla Çorbası', dessertOrFruit: 'Armut', calories: 840 },
  { mainDish: 'Ali Paşa Köfte', sideDish: 'Patatesli Börek', soup: 'Ezogelin Çorbası', dessertOrFruit: 'Kazandibi', calories: 890 },
  { mainDish: 'Tavuk Pirzola', sideDish: 'Mısırlı Pirinç Pilavı', soup: 'Mercimek Çorbası', dessertOrFruit: 'Cacık', calories: 820 },
  { mainDish: 'Belen Tava', sideDish: 'Şehriyeli Bulgur Pilavı', soup: 'Kaşarlı Domates Çorbası', dessertOrFruit: 'Şekerpare', calories: 870 },
  { mainDish: 'Püreli Hasan Paşa Köfte', sideDish: 'Peynirli Börek', soup: 'Düğün Çorbası', dessertOrFruit: 'Sütlaç', calories: 860 },
  { mainDish: 'Orman Kebabı', sideDish: 'Soslu Makarna', soup: 'Ezogelin Çorbası', dessertOrFruit: 'Muz', calories: 830 },
  { mainDish: 'Patates Oturtma', sideDish: 'Şehriyeli Pirinç Pilavı', soup: 'Dövme Çorbası', dessertOrFruit: 'Revani', calories: 850 },
  { mainDish: 'Pilav Üstü Piliç Tandır', sideDish: 'Karışık Kızartma', soup: 'Mercimek Çorbası', dessertOrFruit: 'Ayran', calories: 860 },
  { mainDish: 'Et Tantuni + Lavaş', sideDish: 'Mısırlı Pirinç Pilavı', soup: 'Ezogelin Çorbası', dessertOrFruit: 'Elma', calories: 890 },
  { mainDish: 'Tavuk Baget Haşlama', sideDish: 'Bulgur Pilavı', soup: 'Sultan Çorbası', dessertOrFruit: 'Cevizli Kadayıf', calories: 840 },
  { mainDish: 'İzmir Köfte', sideDish: 'Karışık Börek', soup: 'Yayla Çorbası', dessertOrFruit: 'Keşkül', calories: 850 },
  { mainDish: 'Çiftlik Kebabı', sideDish: 'Yoğurtlu Mantı', soup: 'Kaşarlı Domates Çorbası', dessertOrFruit: 'Şam Tatlısı', calories: 880 },
  { mainDish: 'Beşamel Soslu Tavuk', sideDish: 'Mısırlı Pirinç Pilavı', soup: 'Mercimek Çorbası', dessertOrFruit: 'Mandalina', calories: 830 },
  { mainDish: 'Et Haşlama', sideDish: 'Bulgur Pilavı', soup: 'Ezogelin Çorbası', dessertOrFruit: 'Tulumba Tatlısı', calories: 860 },
  { mainDish: 'Etli Dolma', sideDish: 'Tepsi Börek', soup: 'Tutmaç Çorbası', dessertOrFruit: 'Yoğurt', calories: 820 },
  { mainDish: 'Izgara Köfte + Patates Cips', sideDish: 'Bolonez Soslu Makarna', soup: 'Dövme Çorbası', dessertOrFruit: 'Fıstıklı Şöbiyet', calories: 910 },
  { mainDish: 'Çökertme Kebabı', sideDish: 'Zeytinyağlı Dolma', soup: 'Şehriye Çorbası', dessertOrFruit: 'Islak Kek', calories: 890 },
  { mainDish: 'Tavuk Fajita', sideDish: 'Soslu Makarna', soup: 'Süzme Mercimek Çorbası', dessertOrFruit: 'Lokma Tatlısı', calories: 840 },
  { mainDish: 'Elbasan Tava', sideDish: 'Şehriyeli Pirinç Pilavı', soup: 'Ezogelin Çorbası', dessertOrFruit: 'Supangle', calories: 870 },
  { mainDish: 'Etli Kuru Fasulye', sideDish: 'Pirinç Pilavı', soup: 'Yoğurt', dessertOrFruit: 'Cevizli Helva', calories: 860 },
  { mainDish: 'Çanak Köfte', sideDish: 'Pirinç Pilavı', soup: 'Yoğurt', dessertOrFruit: 'Cevizli Helva', calories: 850 }
];

function getDefaultAnnouncements() {
  const academicYear = getCurrentAcademicYear();
  return [
    {
      id: 'ann-fb-1',
      title: `${academicYear} Eğitim-Öğretim Yılı Ders Kayıt ve Kayıt Yenileme Duyurusu`,
      date: formatDotDateOffset(-1),
      content: 'Öğrencilerimizin ders kayıt ve katkı payı işlemlerini akademik takvimde belirtilen tarihler arasında tamamlamaları gerekmektedir.',
      category: 'Ana Duyurular',
      url: 'https://www.kilis.edu.tr/tr/duyurular'
    },
    {
      id: 'ann-fb-2',
      title: 'Mazeret Sınavı Başvuruları ve İlgili Esaslar Hakkında',
      date: formatDotDateOffset(-3),
      content: 'Haklı ve geçerli mazereti sebebiyle vize sınavlarına katılamayan öğrencilerin dekanlık ve müdürlüklere başvuru süreci başlamıştır.',
      category: 'Öğrenci İşleri',
      url: 'https://ogrenciisleri.kilis.edu.tr'
    },
    {
      id: 'ann-fb-3',
      title: 'Erasmus+ Öğrenim ve Staj Hareketliliği Başvuru Takvimi',
      date: formatDotDateOffset(-6),
      content: 'Avrupa üniversitelerinde öğrenim görmek isteyen öğrencilerimiz için yabancı dil sınavı ve başvuru süreci açılmıştır.',
      category: 'Dış İlişkiler (Erasmus)',
      url: 'https://erasmus.kilis.edu.tr'
    },
    {
      id: 'ann-fb-4',
      title: 'Merkez Kütüphane Çalışma Saatleri ve Gece Etüt Salonu Düzenlemesi',
      date: formatDotDateOffset(-10),
      content: 'Öğrencilerimizin yoğun talebi doğrultusunda sınav dönemlerinde kütüphanemiz 7/24 kesintisiz hizmet vermektedir.',
      category: 'Kütüphane',
      url: 'https://kutuphane.kilis.edu.tr'
    },
    {
      id: 'ann-fb-5',
      title: 'Yemekhane Bursu ve Kısmi Zamanlı Öğrenci Başvuruları',
      date: formatDotDateOffset(-14),
      content: 'Sağlık Kültür ve Spor Daire Başkanlığı burs başvuruları online form üzerinden alınmaya başlamıştır.',
      category: 'SKS',
      url: 'https://sks.kilis.edu.tr'
    }
  ];
}

function getDefaultNews() {
  const academicYear = getCurrentAcademicYear();
  return [
    {
      id: 'news-fb-1',
      title: `Kilis 7 Aralık Üniversitesi ${academicYear} Akademik Yılı Açılış Töreni Coşkuyla Gerçekleşti`,
      date: formatDotDateOffset(-1),
      content: 'Üniversitemiz Konferans Salonunda gerçekleştirilen açılış törenine çok sayıda akademisyen, protokol ve öğrenci katıldı.',
      category: 'Üniversite Haberleri',
      url: 'https://www.kilis.edu.tr/tr/haberler'
    },
    {
      id: 'news-fb-2',
      title: '1. Kilis Kitap Fuarı ve Yazar Buluşmaları Kapılarını Ziyaretçilere Açtı',
      date: formatDotDateOffset(-4),
      content: 'Yüzlerce yayınevi ve seçkin yazarların katılımıyla düzenlenen kitap fuarı kampüste büyük ilgi görüyor.',
      category: 'Kültür & Sanat',
      url: 'https://www.kilis.edu.tr/tr/etkinlikler'
    },
    {
      id: 'news-fb-3',
      title: 'Mühendislik Fakültesi Öğrencilerimizden TEKNOFEST Başarısı',
      date: formatDotDateOffset(-8),
      content: 'Elektrik ve Bilgisayar Mühendisliği öğrencilerimizin geliştirdiği insansız hava aracı projesi finallere kaldı.',
      category: 'Başarılar',
      url: 'https://mmf.kilis.edu.tr'
    },
    {
      id: 'news-fb-4',
      title: 'Üniversitemiz ile Kilis Sanayi ve Ticaret Odası Arasında İş Birliği Protokolü İmzalandı',
      date: formatDotDateOffset(-12),
      content: 'Öğrencilerimize staj, istihdam ve AR-GE projelerinde geniş imkanlar sağlayacak protokol imzalandı.',
      category: 'İş Birlikleri',
      url: 'https://www.kilis.edu.tr/tr/haberler'
    }
  ];
}

function getDefaultMenu(baseDate: Date = new Date()) {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = MENU_MONTH_NAMES_TR[month];
  const items: any[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    const tpl = SERVER_MENU_TEMPLATE[items.length % SERVER_MENU_TEMPLATE.length];
    items.push({
      id: `menu-fb-${year}-${month + 1}-${day}`,
      date: `${day} ${monthName} ${year} ${MENU_WEEKDAY_NAMES_TR[dow]}`,
      ...tpl
    });
  }
  return items;
}

const LUNAR_HOLIDAYS_BY_ACAD_START: Record<number, { ramazan: string; kurban: string }> = {
  2026: { ramazan: '2027-03-10', kurban: '2027-05-17' },
  2027: { ramazan: '2028-02-27', kurban: '2028-05-05' },
  2028: { ramazan: '2029-02-15', kurban: '2029-04-24' },
  2029: { ramazan: '2030-02-04', kurban: '2030-04-13' },
  2030: { ramazan: '2031-01-24', kurban: '2031-04-02' },
};

function getDefaultAcademicCalendar() {
  const start = getAcademicYearStartYear();
  const end = start + 1;
  const lunar = LUNAR_HOLIDAYS_BY_ACAD_START[start];
  return [
    { id: 't1', title: 'Güz Yarıyılı Ders Kayıtları', date: `${start}-09-15`, term: 'Güz Yarıyılı', type: 'registration' },
    { id: 't2', title: 'Güz Yarıyılı Ders Başlangıcı', date: `${start}-09-22`, term: 'Güz Yarıyılı', type: 'other' },
    { id: 't3', title: 'Danışman Onayları ve Ekle-Bırak', date: `${start}-09-29`, term: 'Güz Yarıyılı', type: 'registration' },
    { id: 't4', title: 'Güz Yarıyılı Ara Sınavları (Vizeler)', date: `${start}-11-10`, term: 'Güz Yarıyılı', type: 'exam' },
    { id: 't5', title: 'Güz Yarıyılı Ders Bitişi', date: `${end}-01-02`, term: 'Güz Yarıyılı', type: 'other' },
    { id: 't6', title: 'Güz Yarıyılı Yarıyıl Sonu Sınavları (Finaller)', date: `${end}-01-05`, term: 'Güz Yarıyılı', type: 'exam' },
    { id: 't7', title: 'Güz Bütünleme Sınavları', date: `${end}-01-20`, term: 'Güz Yarıyılı', type: 'exam' },
    { id: 't8', title: 'Bahar Yarıyılı Ders Kayıtları', date: `${end}-02-09`, term: 'Bahar Yarıyılı', type: 'registration' },
    { id: 't9', title: 'Bahar Yarıyılı Ders Başlangıcı', date: `${end}-02-16`, term: 'Bahar Yarıyılı', type: 'other' },
    { id: 't10', title: 'Bahar Yarıyılı Ara Sınavları', date: `${end}-04-06`, term: 'Bahar Yarıyılı', type: 'exam' },
    { id: 't11', title: 'Bahar Yarıyılı Final Sınavları', date: `${end}-06-01`, term: 'Bahar Yarıyılı', type: 'exam' },
    { id: 't12', title: 'Bahar Yarıyılı Bütünleme Sınavları', date: `${end}-06-15`, term: 'Bahar Yarıyılı', type: 'exam' },
    { id: 't13', title: 'Cumhuriyet Bayramı', date: `${start}-10-29`, term: 'Resmi Tatiller', type: 'holiday' },
    { id: 't14', title: 'Yılbaşı Tatili', date: `${end}-01-01`, term: 'Resmi Tatiller', type: 'holiday' },
    ...(lunar ? [{ id: 't15', title: 'Ramazan Bayramı', date: lunar.ramazan, term: 'Resmi Tatiller', type: 'holiday' }] : []),
    { id: 't16', title: '23 Nisan Ulusal Egemenlik ve Çocuk Bayramı', date: `${end}-04-23`, term: 'Resmi Tatiller', type: 'holiday' },
    { id: 't17', title: '1 Mayıs Emek ve Dayanışma Günü', date: `${end}-05-01`, term: 'Resmi Tatiller', type: 'holiday' },
    { id: 't18', title: '19 Mayıs Atatürk\'ü Anma, Gençlik ve Spor Bayramı', date: `${end}-05-19`, term: 'Resmi Tatiller', type: 'holiday' },
    ...(lunar ? [{ id: 't19', title: 'Kurban Bayramı', date: lunar.kurban, term: 'Resmi Tatiller', type: 'holiday' }] : []),
    { id: 't20', title: '15 Temmuz Demokrasi ve Milli Birlik Günü', date: `${end}-07-15`, term: 'Resmi Tatiller', type: 'holiday' },
    { id: 't21', title: '30 Ağustos Zafer Bayramı', date: `${end}-08-30`, term: 'Resmi Tatiller', type: 'holiday' }
  ];
}

// Pre-seed cache so initial responses are instant (< 5ms)
cachedAnnouncements = getDefaultAnnouncements();
cachedNews = getDefaultNews();

let announcementsRetryTimer: ReturnType<typeof setTimeout> | null = null;
let newsRetryTimer: ReturnType<typeof setTimeout> | null = null;

function extractDateFromText(text: string): string {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  const dotMatch = cleaned.match(/\b(\d{1,2}[./-]\d{1,2}[./-]\d{4})\b/);
  if (dotMatch) return dotMatch[1];
  const trMatch = cleaned.match(/\b(\d{1,2}\s+[A-Za-zÇĞİÖŞÜçğıöşü]+\s+\d{4})\b/);
  if (trMatch) return trMatch[1];
  return '';
}

function parseKilisListPage(
  html: string,
  category: string,
  idPrefix: string
): any[] {
  const items: any[] = [];
  const $ = cheerio.load(html);
  $('a.full-link-item').each((i, el) => {
    const titleEl = $(el).find('.title-wrapper .text, .title, h3, h4').first();
    const title = cleanDuplicateTitle(titleEl.length ? titleEl.text() : $(el).text());
    const dateStr = $(el).find('.link-footer .date .text').text().replace(/\s+/g, ' ').trim() || extractDateFromText($(el).text());
    let href = $(el).attr('href') || '';
    if (href && !href.startsWith('http')) {
      href = `https://www.kilis.edu.tr${href.startsWith('/') ? '' : '/'}${href}`;
    }

    if (title && !items.some((a) => a.title === title || (href && a.url === href))) {
      items.push({
        id: `${idPrefix}-${i}`,
        title,
        date: dateStr || new Date().toISOString(),
        content: '',
        category,
        url: href
      });
    }
  });
  return items;
}

function parseKilisHomepageFallback(
  html: string,
  pathSegment: 'duyuru' | 'haber',
  category: string,
  idPrefix: string
): any[] {
  const items: any[] = [];
  const $ = cheerio.load(html);
  $(`a[href*="/tr/${pathSegment}/"]`).each((i, el) => {
    const titleEl = $(el).find('.text-box, .title-wrapper .text, .title, h3, h4').first();
    const imgAlt = $(el).find('img').attr('alt') || '';
    const rawTitle = titleEl.length ? titleEl.text() : (imgAlt || $(el).text());
    const title = cleanDuplicateTitle(rawTitle);
    const dateStr =
      $(el).find('.date, .link-footer .date .text').first().text().replace(/\s+/g, ' ').trim() ||
      extractDateFromText($(el).text());
    let href = $(el).attr('href') || '';
    if (href && !href.startsWith('http')) {
      href = `https://www.kilis.edu.tr${href.startsWith('/') ? '' : '/'}${href}`;
    }

    if (title && title.length >= 5 && !items.some((a) => a.title === title || (href && a.url === href))) {
      items.push({
        id: `${idPrefix}-home-${i}`,
        title,
        date: dateStr || new Date().toISOString(),
        content: '',
        category,
        url: href
      });
    }
  });
  return items;
}

async function scrapeAnnouncementsCore(includeFaculties = false): Promise<any[]> {
  const announcements: any[] = [];
  try {
    const response = await fetchHtmlWithRetry('https://www.kilis.edu.tr/tr/duyurular', {
      retries: 2,
      timeouts: [15000, 22000, 25000]
    });
    announcements.push(...parseKilisListPage(response.data, 'Ana Duyurular', 'ann-main'));
  } catch {
    // Primary announcements list endpoint timed out or reset; fall back to homepage below
  }

  if (announcements.length === 0) {
    try {
      const homeRes = await fetchHtmlWithRetry('https://www.kilis.edu.tr/tr', {
        retries: 1,
        timeouts: [15000, 20000]
      });
      announcements.push(...parseKilisHomepageFallback(homeRes.data, 'duyuru', 'Ana Duyurular', 'ann-main'));
    } catch {
      // Silently serve cached/default announcements and schedule a quiet background retry if not yet live
      if (!hasSuccessfullyScrapedAnnouncements && !announcementsRetryTimer) {
        announcementsRetryTimer = setTimeout(() => {
          announcementsRetryTimer = null;
          triggerAnnouncementsScrape(false).catch(() => {});
        }, 30000);
      }
    }
  }

  // Save main announcements immediately so they become instantly available!
  if (announcements.length > 0) {
    cachedAnnouncements = [...announcements];
    cachedAnnouncementsTime = Date.now();
    hasSuccessfullyScrapedAnnouncements = true;
    lastSuccessfulScrapeTimestamp = Date.now();
    if (announcementsRetryTimer) {
      clearTimeout(announcementsRetryTimer);
      announcementsRetryTimer = null;
    }
  }

  if (includeFaculties) {
    const activeFaculties = FACULTIES.slice(0, 10);
    await processInChunks(activeFaculties, 5, async (fac, index) => {
      try {
        const facRes = await axiosInstance.get(`${fac.url}/tr`, { timeout: 5000 });
        const $ = cheerio.load(facRes.data);
        $('.announcement-item').each((i, el) => {
          let titleEl = $(el).find('.announcement-title, .title, h3, h4').first();
          let title = cleanDuplicateTitle(titleEl.length ? titleEl.text() : $(el).text());
          let dateStr = $(el).find('.announcement-date').text().trim();
          let url = $(el).attr('href');
          let fullUrl = url?.startsWith('http') ? url : `${fac.url}${url?.startsWith('/') ? '' : '/'}${url}`;
          if (title && !announcements.some(a => a.title === title || (fullUrl && a.url === fullUrl))) {
            announcements.push({
              id: `ann-fac-${index}-${i}`,
              title: title,
              date: dateStr || new Date().toISOString(),
              content: '',
              category: fac.name,
              url: fullUrl
            });
          }
        });
      } catch (e) {
        // Silently handle
      }
    });

    if (announcements.length > 0) {
      cachedAnnouncements = announcements;
      cachedAnnouncementsTime = Date.now();
    }
  }

  return cachedAnnouncements.length > 0 ? cachedAnnouncements : getDefaultAnnouncements();
}

export function triggerAnnouncementsScrape(includeFaculties = false): Promise<any[]> {
  if (scrapingAnnouncementsPromise) return scrapingAnnouncementsPromise;
  scrapingAnnouncementsPromise = scrapeAnnouncementsCore(includeFaculties).finally(() => {
    scrapingAnnouncementsPromise = null;
  });
  return scrapingAnnouncementsPromise;
}

async function scrapeNewsCore(includeFaculties = false): Promise<any[]> {
  const news: any[] = [];
  try {
    const response = await fetchHtmlWithRetry('https://www.kilis.edu.tr/tr/haberler', {
      retries: 2,
      timeouts: [15000, 22000, 25000]
    });
    news.push(...parseKilisListPage(response.data, 'Üniversite Haberleri', 'news-main'));
  } catch {
    // Primary news list endpoint timed out or reset; fall back to homepage below
  }

  if (news.length === 0) {
    try {
      const homeRes = await fetchHtmlWithRetry('https://www.kilis.edu.tr/tr', {
        retries: 1,
        timeouts: [15000, 20000]
      });
      news.push(...parseKilisHomepageFallback(homeRes.data, 'haber', 'Üniversite Haberleri', 'news-main'));
    } catch {
      // Silently serve cached/default news and schedule a quiet background retry if not yet live
      if (!hasSuccessfullyScrapedNews && !newsRetryTimer) {
        newsRetryTimer = setTimeout(() => {
          newsRetryTimer = null;
          triggerNewsScrape(false).catch(() => {});
        }, 30000);
      }
    }
  }

  // Save main news immediately so they become instantly available!
  if (news.length > 0) {
    cachedNews = [...news];
    cachedNewsTime = Date.now();
    hasSuccessfullyScrapedNews = true;
    lastSuccessfulScrapeTimestamp = Date.now();
    if (newsRetryTimer) {
      clearTimeout(newsRetryTimer);
      newsRetryTimer = null;
    }
  }

  if (includeFaculties) {
    const activeFaculties = FACULTIES.slice(0, 10);
    await processInChunks(activeFaculties, 5, async (fac, index) => {
      try {
        const facRes = await axiosInstance.get(`${fac.url}/tr`, { timeout: 5000 });
        const $ = cheerio.load(facRes.data);
        $('.news-item').each((i, el) => {
          let titleEl = $(el).find('.news-title, .title, h3, h4').first();
          let title = cleanDuplicateTitle(titleEl.length ? titleEl.text() : $(el).text());
          let dateStr = $(el).find('.news-date').text().trim();
          let url = $(el).attr('href');
          let fullUrl = url?.startsWith('http') ? url : `${fac.url}${url?.startsWith('/') ? '' : '/'}${url}`;
          if (title && !news.some(n => n.title === title || (fullUrl && n.url === fullUrl))) {
            news.push({
              id: `news-fac-${index}-${i}`,
              title: title,
              date: dateStr || new Date().toISOString(),
              content: '',
              category: fac.name,
              url: fullUrl
            });
          }
        });
      } catch (e) {
        // Silently handle
      }
    });

    if (news.length > 0) {
      cachedNews = news;
      cachedNewsTime = Date.now();
    }
  }

  return cachedNews.length > 0 ? cachedNews : getDefaultNews();
}

export function triggerNewsScrape(includeFaculties = false): Promise<any[]> {
  if (scrapingNewsPromise) return scrapingNewsPromise;
  scrapingNewsPromise = scrapeNewsCore(includeFaculties).finally(() => {
    scrapingNewsPromise = null;
  });
  return scrapingNewsPromise;
}

// Cache for department specific news
const cachedDepartmentNewsMap = new Map<string, { data: any[]; time: number }>();

// Cache for department specific announcements
const cachedDepartmentAnnouncementsMap = new Map<string, { data: any[]; time: number }>();

let cachedMenu: any[] = [];
let cachedMenuTime = 0;
const MENU_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours

const MONTH_MAP: Record<string, string> = {
  'ocak': '01', 'şubat': '02', 'subat': '02', 'mart': '03', 'nisan': '04',
  'mayıs': '05', 'mayis': '05', 'haziran': '06', 'temmuz': '07', 'ağustos': '08', 'agustos': '08',
  'eylül': '09', 'eylul': '09', 'ekim': '10', 'kasım': '11', 'kasim': '11', 'aralık': '12', 'aralik': '12'
};

function parseTrDate(str: string): string {
  if (!str) return '';
  const cleaned = str.replace(/\s+/g, ' ').trim();

  // ISO YYYY-MM-DD
  const isoMatch = cleaned.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // Numeric DD.MM.YYYY or DD/MM/YYYY
  const dmyMatch = cleaned.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }

  // Turkish month format: "14 Ağustos 2026" or "14 Ağustos"
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 3 && /^\d{4}$/.test(parts[2])) {
    const day = parts[0].padStart(2, '0');
    const month = MONTH_MAP[parts[1].toLowerCase()] || '01';
    const year = parts[2];
    return `${year}-${month}-${day}`;
  }
  if (parts.length >= 2) {
    const dayNum = parseInt(parts[0], 10);
    const monthStr = MONTH_MAP[parts[1].toLowerCase()];
    if (!isNaN(dayNum) && monthStr) {
      const startYear = getAcademicYearStartYear();
      const monthNum = parseInt(monthStr, 10);
      const inferredYear = monthNum >= 8 ? startYear : startYear + 1;
      return `${inferredYear}-${monthStr}-${String(dayNum).padStart(2, '0')}`;
    }
  }
  return cleaned;
}

const DEFAULT_CALENDAR_URL = 'https://ogrenciisleri.kilis.edu.tr/tr/page/6461';
const customCalendarCache = new Map<string, { data: any[]; time: number }>();

function isAllowedKilisUrl(rawUrl: string): { url?: string; error?: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { error: 'Lütfen geçerli bir URL girin.' };
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { error: 'Yalnızca http veya https adresleri desteklenmektedir.' };
    }
    if (parsed.username || parsed.password) {
      return { error: 'Geçersiz URL formatı.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'kilis.edu.tr' && !host.endsWith('.kilis.edu.tr')) {
      return { error: 'Güvenlik gereği yalnızca resmi kilis.edu.tr alan adına ait adresler kullanılabilir.' };
    }
    return { url: parsed.toString() };
  } catch {
    return { error: 'Geçersiz web sayfası adresi.' };
  }
}

function isAllowedKilisCalendarUrl(rawUrl: string): { url?: string; error?: string } {
  const baseCheck = isAllowedKilisUrl(rawUrl);
  if (!baseCheck.url) return baseCheck;
  try {
    const parsed = new URL(baseCheck.url);
    if (parsed.pathname.toLowerCase().endsWith('.pdf')) {
      return { error: 'Bu adres doğrudan PDF dosyası içeriyor. Lütfen takvim tablosunun bulunduğu web sayfası linkini girin.' };
    }
    return { url: parsed.toString() };
  } catch {
    return { error: 'Geçersiz web sayfası adresi.' };
  }
}

function splitInlineDateRange(dateText: string): { rawStart: string; rawEnd?: string; date: string; endDate?: string } {
  const normalized = (dateText || '').replace(/\s+/g, ' ').trim();
  const rangeParts = normalized.split(/\s*[-–—]\s*/);

  if (rangeParts.length === 2 && rangeParts[0] && rangeParts[1]) {
    const left = rangeParts[0].trim();
    const right = rangeParts[1].trim();
    // Case: "14 - 18 Eylül 2027" -> left has day only, right has day + month + year
    if (/^\d{1,2}$/.test(left)) {
      const rightParts = right.split(/\s+/);
      if (rightParts.length >= 2) {
        const reconstructedLeft = `${left} ${rightParts.slice(1).join(' ')}`;
        const parsedLeft = parseTrDate(reconstructedLeft);
        const parsedRight = parseTrDate(right);
        if (/^\d{4}-\d{2}-\d{2}$/.test(parsedLeft) && /^\d{4}-\d{2}-\d{2}$/.test(parsedRight)) {
          return { rawStart: reconstructedLeft, rawEnd: right, date: parsedLeft, endDate: parsedRight };
        }
      }
    }
    // Case: "14 Eylül - 18 Eylül 2027" or "14.09.2027 - 18.09.2027"
    const parsedLeft = parseTrDate(left);
    const parsedRight = parseTrDate(right);
    if (/^\d{4}-\d{2}-\d{2}$/.test(parsedRight)) {
      let finalLeft = parsedLeft;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(finalLeft) && /^\d{1,2}\s+[a-zA-ZçğıöşüÇĞİÖŞÜ]+$/.test(left)) {
        const rightYearMatch = right.match(/(\d{4})/);
        if (rightYearMatch) {
          finalLeft = parseTrDate(`${left} ${rightYearMatch[1]}`);
        }
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(finalLeft)) {
        return { rawStart: left, rawEnd: right, date: finalLeft, endDate: parsedRight };
      }
    }
  }

  return { rawStart: normalized, date: parseTrDate(normalized) };
}

async function scrapeCalendarFromUrl(targetUrl: string): Promise<any[]> {
  const response = await axiosInstance.get(targetUrl, { timeout: 12000 });
  const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
  if (contentType.includes('application/pdf')) {
    const pdfErr: any = new Error('Bu sayfa doğrudan bir PDF dosyası döndürüyor. Lütfen HTML takvim tablosu içeren sayfa adresini girin.');
    pdfErr.code = 'PDF_SOURCE';
    throw pdfErr;
  }

  const $ = cheerio.load(response.data);
  const events: any[] = [];
  let currentTerm = 'Güz Yarıyılı';

  $('table tr').each((i, el) => {
    const text = $(el).text().replace(/\s+/g, ' ').trim().toUpperCase();
    if (text.includes('RESMİ TATİLLER') || text.includes('RESMI TATILLER')) {
      currentTerm = 'Resmi Tatiller';
    } else if (text.includes('YAZ OKULU') || text.includes('YAZ ÖĞRETİMİ')) {
      currentTerm = 'Yaz Okulu';
    } else if (text.includes('LİSANSÜSTÜ') || text.includes('LISANSUSTU')) {
      currentTerm = 'Lisansüstü';
    } else if (text.includes('BAHAR YARIYILI') || text.includes('BAHAR DÖNEMİ')) {
      currentTerm = 'Bahar Yarıyılı';
    } else if (text.includes('GÜZ YARIYILI') || text.includes('GÜZ DÖNEMİ') || text.includes('DERS YILI')) {
      currentTerm = 'Güz Yarıyılı';
    }

    const tds = $(el).find('td');
    if (tds.length === 3) {
      const startText = $(tds[0]).text().replace(/\s+/g, ' ').trim();
      const endText = $(tds[1]).text().replace(/\s+/g, ' ').trim();
      const title = $(tds[2]).text().replace(/\s+/g, ' ').trim();

      if (
        title &&
        startText &&
        !title.toUpperCase().includes('YARIYILI') &&
        !title.toUpperCase().includes('RESMİ TATİLLER') &&
        !startText.toUpperCase().includes('BAŞLANGIÇ')
      ) {
        const parsedStart = parseTrDate(startText);
        const parsedEnd = endText ? parseTrDate(endText) : undefined;
        if (/^\d{4}-\d{2}-\d{2}$/.test(parsedStart)) {
          events.push({
            id: `cal-live-${events.length + 1}`,
            title,
            date: parsedStart,
            endDate: parsedEnd && /^\d{4}-\d{2}-\d{2}$/.test(parsedEnd) ? parsedEnd : undefined,
            term: currentTerm,
            type: detectCalendarEventType(title, currentTerm),
            rawStart: startText,
            rawEnd: endText || undefined
          });
        }
      }
    } else if (tds.length === 2) {
      const dateText = $(tds[0]).text().replace(/\s+/g, ' ').trim();
      const title = $(tds[1]).text().replace(/\s+/g, ' ').trim();
      if (
        title &&
        dateText &&
        !title.toUpperCase().includes('YARIYILI') &&
        !title.toUpperCase().includes('RESMİ TATİLLER') &&
        !dateText.toUpperCase().includes('BAŞLANGIÇ') &&
        !dateText.toUpperCase().includes('TARİH')
      ) {
        const split = splitInlineDateRange(dateText);
        if (/^\d{4}-\d{2}-\d{2}$/.test(split.date)) {
          events.push({
            id: `cal-live-${events.length + 1}`,
            title,
            date: split.date,
            endDate: split.endDate,
            term: currentTerm,
            type: detectCalendarEventType(title, currentTerm),
            rawStart: split.rawStart,
            rawEnd: split.rawEnd
          });
        }
      }
    }
  });

  return events;
}

function detectCalendarEventType(title: string, term?: string): 'exam' | 'registration' | 'holiday' | 'other' {
  const t = title.toLowerCase();
  
  // 1. Resmi Tatiller / Bayramlar / Özel Günler
  if (term === 'Resmi Tatiller' || 
      t.includes('tatil') || 
      t.includes('bayram') || 
      t.includes('yılbaşı') || 
      t.includes('yilbasi') ||
      t.includes('günü') || 
      t.includes('gunu') ||
      t.includes('arefe') ||
      t.includes('1 mayıs') ||
      t.includes('23 nisan') ||
      t.includes('19 mayıs') ||
      t.includes('15 temmuz') ||
      t.includes('30 ağustos') ||
      t.includes('29 ekim')) {
    return 'holiday';
  }

  // 2. Kayıt ve Başvuru Süreçleri
  if (t.includes('başvuru') || 
      t.includes('basvuru') || 
      t.includes('kayıt') || 
      t.includes('kayit') || 
      t.includes('katkı payı') || 
      t.includes('öğrenim ücreti') || 
      t.includes('ücret') || 
      t.includes('ekle-bırak') || 
      t.includes('ekle bırak') || 
      t.includes('danışman') || 
      t.includes('kabul listesi')) {
    return 'registration';
  }

  // 3. Sınavlar ve Not Süreçleri
  if (t.includes('sınav') || 
      t.includes('sinav') || 
      t.includes('vize') || 
      t.includes('final') || 
      t.includes('bütünleme') || 
      t.includes('mülakat') || 
      t.includes('muafiyet sınavı') || 
      t.includes('yeterlilik') || 
      t.includes('öbs’ne girişi') || 
      t.includes('notları')) {
    return 'exam';
  }

  // 4. Genel Eğitim / Ders Başlangıç-Bitiş / Staj
  return 'other';
}


export function registerFeedRoutes(app: Express) {
app.get('/api/announcements', async (req, res) => {
  const isForce = req.query.force === 'true';
  const includeFac = req.query.includeFaculties === 'true';
  const isStale = Date.now() - cachedAnnouncementsTime > CACHE_TTL;

  if (isForce) {
    try {
      // Fast race: wait max 1500ms for live scrape; return cached immediately if scrape takes longer
      const liveData = await Promise.race([
        triggerAnnouncementsScrape(includeFac),
        new Promise<any[] | null>((resolve) => setTimeout(() => resolve(null), 1500))
      ]);
      const dataToReturn = (liveData && liveData.length > 0) ? liveData : (cachedAnnouncements.length > 0 ? cachedAnnouncements : getDefaultAnnouncements());
      const isLive = hasSuccessfullyScrapedAnnouncements && ((liveData && liveData.length > 0) || cachedAnnouncements.length > 0);
      res.setHeader('x-data-source', isLive ? 'live' : 'fallback');
      res.setHeader('x-is-live', isLive ? 'true' : 'false');
      return res.json(dataToReturn);
    } catch {
      const isLive = hasSuccessfullyScrapedAnnouncements && cachedAnnouncements.length > 0;
      res.setHeader('x-data-source', isLive ? 'live' : 'fallback');
      res.setHeader('x-is-live', isLive ? 'true' : 'false');
      return res.json(cachedAnnouncements.length > 0 ? cachedAnnouncements : getDefaultAnnouncements());
    }
  }

  if (isStale || cachedAnnouncements.length === 0) {
    triggerAnnouncementsScrape(includeFac).catch(() => {});
  }

  const isLive = hasSuccessfullyScrapedAnnouncements && cachedAnnouncements.length > 0;
  res.setHeader('x-data-source', isLive ? 'live' : 'fallback');
  res.setHeader('x-is-live', isLive ? 'true' : 'false');
  return res.json(isLive ? cachedAnnouncements : getDefaultAnnouncements());
});


app.get('/api/news', async (req, res) => {
  const isForce = req.query.force === 'true';
  const includeFac = req.query.includeFaculties === 'true';
  const isStale = Date.now() - cachedNewsTime > CACHE_TTL;

  if (isForce) {
    try {
      // Fast race: wait max 1500ms for live scrape; return cached immediately if scrape takes longer
      const liveData = await Promise.race([
        triggerNewsScrape(includeFac),
        new Promise<any[] | null>((resolve) => setTimeout(() => resolve(null), 1500))
      ]);
      const dataToReturn = (liveData && liveData.length > 0) ? liveData : (cachedNews.length > 0 ? cachedNews : getDefaultNews());
      const isLive = hasSuccessfullyScrapedNews && ((liveData && liveData.length > 0) || cachedNews.length > 0);
      res.setHeader('x-data-source', isLive ? 'live' : 'fallback');
      res.setHeader('x-is-live', isLive ? 'true' : 'false');
      return res.json(dataToReturn);
    } catch {
      const isLive = hasSuccessfullyScrapedNews && cachedNews.length > 0;
      res.setHeader('x-data-source', isLive ? 'live' : 'fallback');
      res.setHeader('x-is-live', isLive ? 'true' : 'false');
      return res.json(cachedNews.length > 0 ? cachedNews : getDefaultNews());
    }
  }

  if (isStale || cachedNews.length === 0) {
    triggerNewsScrape(includeFac).catch(() => {});
  }

  const isLive = hasSuccessfullyScrapedNews && cachedNews.length > 0;
  res.setHeader('x-data-source', isLive ? 'live' : 'fallback');
  res.setHeader('x-is-live', isLive ? 'true' : 'false');
  return res.json(isLive ? cachedNews : getDefaultNews());
});


app.get('/api/department-news', async (req, res) => {
  try {
    let deptUrl = typeof req.query.deptUrl === 'string' ? req.query.deptUrl.trim() : '';
    const deptId = typeof req.query.deptId === 'string' ? req.query.deptId.trim() : '';
    const facultyId = typeof req.query.facultyId === 'string' ? req.query.facultyId.trim() : '';
    const force = req.query.force === 'true';

    // Lookup academic unit details
    const deptMod = await getDepartmentDataModule();
    const foundGroup = deptMod.ACADEMIC_UNITS_WITH_DEPARTMENTS.find(g => g.facultyId === facultyId) || 
      (deptId ? deptMod.ACADEMIC_UNITS_WITH_DEPARTMENTS.find(g => g.departments.some(d => d.id === deptId || d.slug === deptId)) : undefined);
    const foundDept = foundGroup && deptId && deptId !== 'all' ? foundGroup.departments.find(d => d.id === deptId || d.slug === deptId) : undefined;
    
    const facultyName = foundGroup ? foundGroup.facultyName : '';
    const departmentName = foundDept ? foundDept.name : (deptId && deptId !== 'all' ? deptId : 'Fakülte Geneli');

    if (!deptUrl) {
      if (foundDept) {
        deptUrl = foundDept.newsUrl;
      } else if (foundGroup) {
        deptUrl = foundGroup.facultyNewsUrl;
      }
    }

    // 1. If a specific department live URL is provided (restricted to official kilis.edu.tr hosts)
    const validatedDeptNewsUrl = deptUrl ? isAllowedKilisUrl(deptUrl).url : undefined;
    if (validatedDeptNewsUrl) {
      deptUrl = validatedDeptNewsUrl;
      const cacheKey = `dept_${deptUrl}`;
      if (!force && cachedDepartmentNewsMap.has(cacheKey)) {
        const cached = cachedDepartmentNewsMap.get(cacheKey)!;
        if (Date.now() - cached.time < CACHE_TTL) {
          return res.json(cached.data);
        }
      }

      try {
        const response = await axiosInstance.get(deptUrl, { timeout: 6000 });
        const $ = cheerio.load(response.data);
        const list: any[] = [];
        const base = deptUrl.split('/tr')[0];

        $('.news-item, a.news-item, a[href*="news-detail"], .news-all-item').each((i, el) => {
          let titleEl = $(el).find('.news-item-title, .title, h3, h4').first();
          let title = cleanDuplicateTitle(titleEl.length ? titleEl.text() : $(el).text());
          if (!title || title.length < 5) return;

          let dateEl = $(el).find('.news-item-date, .date, .time, .link-footer .date .text, .link-footer .date').first();
          let rawDate = dateEl.text().trim().replace(/\s+/g, ' ');
          let href = $(el).attr('href') || $(el).find('a').attr('href');
          if (href && !href.startsWith('http')) {
            href = `${base}${href.startsWith('/') ? '' : '/'}${href}`;
          }

          let img = $(el).find('img').attr('src');
          if (img && !img.startsWith('http')) {
            img = `${base}${img.startsWith('/') ? '' : '/'}${img}`;
          }

          if (!list.some(it => it.title === title || (href && it.url === href) || (img && it.imageUrl === img))) {
            list.push({
              id: `dept-live-${deptId || facultyId || 'item'}-${i}-${Date.now()}`,
              title,
              date: rawDate || 'Güncel',
              url: href || deptUrl,
              imageUrl: img || undefined,
              facultyId: facultyId || (foundGroup ? foundGroup.facultyId : ''),
              facultyName,
              departmentId: deptId || 'general',
              departmentName,
              sourceUrl: deptUrl,
              category: `${departmentName || facultyName || 'Bölüm'} Haberleri`
            });
          }
        });

        if (list.length > 0) {
          cachedDepartmentNewsMap.set(cacheKey, { data: list, time: Date.now() });
          return res.json(list);
        }
      } catch (scrapeErr) {
        console.warn('Live department scrape failed for', deptUrl, (scrapeErr as any)?.message);
      }
    }

    // 2. Filter fallback department news
    let result = [...deptMod.FALLBACK_DEPARTMENT_NEWS];
    if (deptId && deptId !== 'all') {
      const match = result.filter(item => item.departmentId === deptId || item.id.includes(deptId));
      if (match.length > 0) result = match;
    } else if (facultyId && facultyId !== 'all') {
      const match = result.filter(item => item.facultyId === facultyId);
      if (match.length > 0) result = match;
    }

    return res.json(result);
  } catch (error) {
    console.error('Department news error:', error);
    const deptMod = await getDepartmentDataModule().catch(() => null);
    res.json(deptMod?.FALLBACK_DEPARTMENT_NEWS || []);
  }
});


app.get('/api/department-announcements', async (req, res) => {
  try {
    let deptUrl = typeof req.query.deptUrl === 'string' ? req.query.deptUrl.trim() : '';
    const deptId = typeof req.query.deptId === 'string' ? req.query.deptId.trim() : '';
    const facultyId = typeof req.query.facultyId === 'string' ? req.query.facultyId.trim() : '';
    const force = req.query.force === 'true';

    // Lookup academic unit details
    const deptMod = await getDepartmentDataModule();
    const foundGroup = deptMod.ACADEMIC_UNITS_WITH_DEPARTMENTS.find(g => g.facultyId === facultyId) || 
      (deptId ? deptMod.ACADEMIC_UNITS_WITH_DEPARTMENTS.find(g => g.departments.some(d => d.id === deptId || d.slug === deptId)) : undefined);
    const foundDept = foundGroup && deptId && deptId !== 'all' ? foundGroup.departments.find(d => d.id === deptId || d.slug === deptId) : undefined;
    
    const facultyName = foundGroup ? foundGroup.facultyName : '';
    const departmentName = foundDept ? foundDept.name : (deptId && deptId !== 'all' ? deptId : 'Fakülte Geneli');

    // Auto-resolve URL if missing
    if (!deptUrl) {
      if (foundDept) {
        deptUrl = foundDept.announcementUrl || foundDept.newsUrl.replace('/news-all', '/announcements-all');
      } else if (foundGroup) {
        deptUrl = foundGroup.facultyAnnouncementUrl || foundGroup.facultyNewsUrl.replace('/news-all', '/announcements-all');
      }
    }

    // Normalize URL: convert singular /announcement-all to plural /announcements-all
    if (deptUrl) {
      deptUrl = deptUrl.replace('/announcement-all', '/announcements-all');
    }

    // 1. Live Scrape (restricted to official kilis.edu.tr hosts)
    const validatedDeptAnnUrl = deptUrl ? isAllowedKilisUrl(deptUrl).url : undefined;
    if (validatedDeptAnnUrl) {
      deptUrl = validatedDeptAnnUrl;
      const cacheKey = `dept_ann_${deptUrl}`;
      if (!force && cachedDepartmentAnnouncementsMap.has(cacheKey)) {
        const cached = cachedDepartmentAnnouncementsMap.get(cacheKey)!;
        if (Date.now() - cached.time < CACHE_TTL) {
          return res.json(cached.data);
        }
      }

      try {
        const response = await axiosInstance.get(deptUrl, { timeout: 6000 });
        const $ = cheerio.load(response.data);
        const list: any[] = [];
        const base = deptUrl.split('/tr')[0];

        $('.news-item, a.news-item, .announcement-item, a.announcement-item, a[href*="announcements-detail"], a[href*="announcement-detail"], .sidebar-news-item, .announcement-all-item, .duyuru-item, a.full-link-item').each((i, el) => {
          let titleEl = $(el).find('.news-item-title, .announcement-item-title, .announcement-title, .sidebar-news-item-title, .title-wrapper .text, .title, h3, h4').first();
          let title = cleanDuplicateTitle(titleEl.length ? titleEl.text() : $(el).text());
          if (!title || title.length < 5) return;

          let dateEl = $(el).find('.news-item-date, .announcement-item-date, .announcement-date, .date, .time, .link-footer .date .text, .link-footer .date').first();
          let rawDate = dateEl.text().trim().replace(/\s+/g, ' ');
          let href = $(el).attr('href') || $(el).find('a').attr('href');
          if (href && !href.startsWith('http')) {
            href = `${base}${href.startsWith('/') ? '' : '/'}${href}`;
          }

          let img = $(el).find('img').attr('src');
          if (img && !img.startsWith('http')) {
            img = `${base}${img.startsWith('/') ? '' : '/'}${img}`;
          }

          if (!list.some(it => it.title === title || (href && it.url === href) || (img && it.imageUrl === img))) {
            list.push({
              id: `dept-ann-live-${deptId || facultyId || 'item'}-${i}-${Date.now()}`,
              title,
              date: rawDate || 'Güncel',
              url: href || deptUrl,
              imageUrl: img || undefined,
              facultyId: facultyId || (foundGroup ? foundGroup.facultyId : ''),
              facultyName,
              departmentId: deptId || 'general',
              departmentName,
              sourceUrl: deptUrl,
              category: `${departmentName || facultyName || 'Üniversite'} Duyuruları`
            });
          }
        });

        if (list.length > 0) {
          cachedDepartmentAnnouncementsMap.set(cacheKey, { data: list, time: Date.now() });
          return res.json(list);
        }
      } catch (scrapeErr) {
        console.warn('Live department announcements scrape failed for', deptUrl, (scrapeErr as any)?.message);
      }
    }

    // 2. Filter fallback department announcements
    let result = [...deptMod.FALLBACK_DEPARTMENT_ANNOUNCEMENTS];
    if (deptId && deptId !== 'all') {
      const match = result.filter(item => (item.departmentId && item.departmentId === deptId) || item.id.includes(deptId));
      if (match.length > 0) result = match;
    } else if (facultyId && facultyId !== 'all') {
      const match = result.filter(item => item.facultyId === facultyId);
      if (match.length > 0) result = match;
    }

    return res.json(result);
  } catch (error) {
    console.error('Department announcements error:', error);
    const deptMod = await getDepartmentDataModule().catch(() => null);
    res.json(deptMod?.FALLBACK_DEPARTMENT_ANNOUNCEMENTS || []);
  }
});


app.get('/api/menu', async (req, res) => {
  try {
    if (req.query.force !== 'true' && Date.now() - cachedMenuTime < MENU_CACHE_TTL && cachedMenu.length > 0) {
      return res.json(cachedMenu);
    }

    const response = await axiosInstance.get('https://sks.kilis.edu.tr/tr/page/5088', { timeout: 7000 });
    const $ = cheerio.load(response.data);
    const menuItems: any[] = [];
    
    const cleanDish = (str: string) => {
      let s = (str || '').replace(/\s+/g, ' ').trim();
      s = s.replace(/MANTARLI TAVUK SOYE/i, 'MANTARLI TAVUK SOTE');
      s = s.replace(/ALİ AŞA KÖFTE/i, 'ALİ PAŞA KÖFTE');
      s = s.replace(/ŞEKERPARRE/i, 'ŞEKERPARE');
      s = s.replace(/TEPSİ BÖRREK/i, 'TEPSİ BÖREK');
      s = s.replace(/IZGARA KÖFTE\+CİPS/i, 'IZGARA KÖFTE + PATATES CİPS');
      s = s.replace(/BOL\.\s*SOS\.\s*MAKARNA/i, 'BOLONEZ SOSLU MAKARNA');
      s = s.replace(/ŞEH\.\s*PİRİNÇ\s*PİLAVI/i, 'ŞEHRİYELİ PİRİNÇ PİLAVI');
      return s;
    };

    $('table tr').each((i, el) => {
      const tds = $(el).find('td');
      if (tds.length >= 5) {
        const dateStr = $(tds[0]).text().replace(/\s+/g, ' ').trim();
        const mainDish = cleanDish($(tds[1]).text());
        const sideDish = cleanDish($(tds[2]).text());
        const soup = cleanDish($(tds[3]).text());
        const dessert = cleanDish($(tds[4]).text());
        
        if (mainDish && !mainDish.includes('1.YEMEK') && !dateStr.toLowerCase().includes('menüsü')) {
          menuItems.push({
            id: `menu-live-${i}`,
            date: dateStr,
            mainDish: mainDish,
            sideDish: sideDish,
            soup: soup,
            dessertOrFruit: dessert,
            calories: 0
          });
        }
      }
    });
    
    if (menuItems.length > 0) {
      cachedMenu = menuItems;
      cachedMenuTime = Date.now();
      return res.json(menuItems);
    }

    res.json(cachedMenu.length > 0 ? cachedMenu : getDefaultMenu());
  } catch (error) {
    console.error('Menu error, returning fallback menu:', error);
    res.json(cachedMenu.length > 0 ? cachedMenu : getDefaultMenu());
  }
});


app.get('/api/calendar', async (req, res) => {
  const requestedUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const isCustomUrl = Boolean(requestedUrl && requestedUrl !== DEFAULT_CALENDAR_URL);

  if (isCustomUrl) {
    const validation = isAllowedKilisCalendarUrl(requestedUrl);
    if (!validation.url) {
      return res.status(400).json({ error: validation.error });
    }
    const targetUrl = validation.url;
    const cachedCustom = customCalendarCache.get(targetUrl);
    if (req.query.force !== 'true' && cachedCustom && Date.now() - cachedCustom.time < CALENDAR_CACHE_TTL && cachedCustom.data.length > 0) {
      return res.json(cachedCustom.data);
    }

    try {
      const events = await scrapeCalendarFromUrl(targetUrl);
      if (events.length > 0) {
        customCalendarCache.set(targetUrl, { data: events, time: Date.now() });
        return res.json(events);
      }
      if (cachedCustom && cachedCustom.data.length > 0) {
        return res.json(cachedCustom.data);
      }
      return res.status(422).json({ error: 'Belirtilen sayfada okunabilir bir akademik takvim tablosu bulunamadı.' });
    } catch (error: any) {
      if (cachedCustom && cachedCustom.data.length > 0) {
        return res.json(cachedCustom.data);
      }
      return res.status(error?.code === 'PDF_SOURCE' ? 422 : 502).json({
        error: error?.message || 'Girilen akademik takvim adresine ulaşılamadı.'
      });
    }
  }

  try {
    if (req.query.force !== 'true' && Date.now() - cachedCalendarTime < CALENDAR_CACHE_TTL && cachedCalendar.length > 0) {
      return res.json(cachedCalendar);
    }

    const events = await scrapeCalendarFromUrl(DEFAULT_CALENDAR_URL);
    if (events.length > 0) {
      cachedCalendar = events;
      cachedCalendarTime = Date.now();
      return res.json(events);
    }

    // Fallback to cached or dynamic fallback list
    res.json(cachedCalendar.length > 0 ? cachedCalendar : getDefaultAcademicCalendar());
  } catch (error) {
    console.error('Failed to fetch academic calendar:', error);
    res.json(cachedCalendar.length > 0 ? cachedCalendar : getDefaultAcademicCalendar());
  }
});

app.post('/api/calendar/test', async (req, res) => {
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const validation = isAllowedKilisCalendarUrl(rawUrl);
  if (!validation.url) {
    return res.status(400).json({ success: false, error: validation.error });
  }

  try {
    const targetUrl = validation.url;
    const events = await scrapeCalendarFromUrl(targetUrl);
    if (events.length === 0) {
      return res.status(422).json({
        success: false,
        error: 'Sayfaya ulaşıldı ancak okunabilir bir akademik takvim tablosu bulunamadı. Lütfen tablonun doğrudan yer aldığı sayfayı girin.'
      });
    }

    const terms = Array.from(new Set(events.map((e) => e.term).filter(Boolean)));
    customCalendarCache.set(targetUrl, { data: events, time: Date.now() });

    return res.json({
      success: true,
      url: targetUrl,
      count: events.length,
      terms,
      sample: events.slice(0, 3),
      events
    });
  } catch (error: any) {
    const status = error?.code === 'PDF_SOURCE' ? 422 : 502;
    return res.status(status).json({
      success: false,
      error: error?.code === 'PDF_SOURCE'
        ? error.message
        : 'Belirtilen adrese bağlanılamadı veya sayfa yapısı okunamadı.'
    });
  }
});

app.get('/api/calendar/discover', async (_req, res) => {
  const candidatesMap = new Map<string, { title: string; url: string; isDefault: boolean }>();
  candidatesMap.set(DEFAULT_CALENDAR_URL, {
    title: 'Varsayılan Öğrenci İşleri Akademik Takvimi',
    url: DEFAULT_CALENDAR_URL,
    isDefault: true
  });

  const portals = [
    'https://ogrenciisleri.kilis.edu.tr/tr',
    'https://www.kilis.edu.tr/tr'
  ];

  await Promise.all(
    portals.map(async (portalUrl) => {
      try {
        const resp = await axiosInstance.get(portalUrl, { timeout: 7000 });
        const $ = cheerio.load(resp.data);
        const baseOrigin = new URL(portalUrl).origin;

        $('a[href]').each((_i, el) => {
          const text = $(el).text().replace(/\s+/g, ' ').trim();
          const href = ($(el).attr('href') || '').trim();
          if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;

          const combined = `${text} ${href}`.toLowerCase();
          if (
            combined.includes('akademik takvim') ||
            combined.includes('akademik-takvim') ||
            combined.includes('akademik_takvim')
          ) {
            try {
              const absUrl = href.startsWith('http') ? href : new URL(href, baseOrigin).toString();
              const check = isAllowedKilisCalendarUrl(absUrl);
              if (check.url && !candidatesMap.has(check.url)) {
                candidatesMap.set(check.url, {
                  title: text || 'Akademik Takvim Sayfası',
                  url: check.url,
                  isDefault: check.url === DEFAULT_CALENDAR_URL
                });
              }
            } catch {
              // Ignore malformed link
            }
          }
        });
      } catch {
        // Ignore individual portal timeout
      }
    })
  );

  return res.json({
    success: true,
    candidates: Array.from(candidatesMap.values())
  });
});

// Proxy endpoint to download images with attachment headers and cross-origin bypass
app.get('/api/download-image', async (req, res) => {
  try {
    const rawImageUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const validation = isAllowedKilisUrl(rawImageUrl);
    if (!validation.url) {
      return res.status(400).json({ error: validation.error || 'Geçersiz görsel adresi' });
    }
    const imageUrl = validation.url;

    const requestedFilename = (req.query.filename as string) || '';
    let filename = requestedFilename.replace(/[^a-zA-Z0-9_\-\.]/g, '_').trim();
    if (!filename) {
      filename = `k7au-duyuru-gorsel-${Date.now()}`;
    }
    if (!filename.includes('.')) {
      filename += '.jpg';
    }

    const parsedOrigin = new URL(imageUrl).origin;
    let safeUrl = imageUrl;
    try {
      safeUrl = encodeURI(decodeURI(imageUrl));
    } catch {
      safeUrl = imageUrl;
    }

    const imageRes = await axiosInstance.get(safeUrl, {
      responseType: 'arraybuffer',
      timeout: 25000,
      maxRedirects: 3,
      headers: {
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'Referer': parsedOrigin
      }
    });

    const contentType = String(imageRes.headers['content-type'] || 'image/jpeg').toLowerCase();
    if (!contentType.startsWith('image/') && !contentType.startsWith('application/octet-stream')) {
      return res.status(400).json({ error: 'İstenen dosya geçerli bir görsel değil' });
    }
    const safeAsciiFilename = filename.replace(/[^\x20-\x7E]/g, '_');

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeAsciiFilename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Type');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(Buffer.from(imageRes.data));
  } catch (err: any) {
    console.error('Image download proxy error:', err?.message || err);
    return res.status(500).json({ error: 'Görsel sunucudan indirilemedi' });
  }
});

app.get('/api/detail', async (req, res) => {
  // Prevent any browser, proxy or service worker caching of detail content
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    const rawTargetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const validation = isAllowedKilisUrl(rawTargetUrl);
    if (!validation.url) {
      return res.status(400).json({ error: validation.error || 'Geçersiz URL formatı' });
    }
    const targetUrl = validation.url;

    const response = await axiosInstance.get(targetUrl, { timeout: 25000, maxRedirects: 3 });
    const $ = cheerio.load(response.data);
    
    let title = $('h1.title, .announcement-detail-title, .news-detail-title, .inner-page__title, h1').first().text().trim();
    title = cleanDuplicateTitle(title);
    
    const urlObj = new URL(targetUrl);
    const baseUrl = urlObj.origin;

    // Helper to safely encode URLs
    const ensureSafeUrl = (urlStr?: string | null): string => {
      if (!urlStr) return '';
      const trimmed = urlStr.trim();
      if (!trimmed) return '';
      try {
        const u = new URL(trimmed);
        const safePath = u.pathname
          .split('/')
          .map(seg => encodeURIComponent(decodeURIComponent(seg)))
          .join('/');
        return `${u.origin}${safePath}${u.search ? '?' + u.searchParams.toString() : ''}${u.hash || ''}`;
      } catch {
        try {
          return encodeURI(decodeURI(trimmed));
        } catch {
          return trimmed;
        }
      }
    };

    // Target primary article container to avoid picking up site-wide navigation/footer links
    const contentContainer = $(
      '.announcement-detail-content-box, .announcement-detail-card, .announcement-detail-wrapper, ' +
      '.announcement-detail-layout, .event-detail-content, .event-detail-text, .inner-page__content-description, ' +
      '.announcement-detail-text, .news-detail-text, .inner-page__content, article, .detail-content, .content-block, #main, main'
    ).first();

    const searchScope = contentContainer.length > 0 ? contentContainer : $('body');

    // Extract images (Cover + Gallery)
    let imageUrl = '';
    const images: string[] = [];
    const seenImageSignatures = new Set<string>();

    const addImage = (rawSrc?: string | null) => {
      if (!rawSrc) return;
      let full = rawSrc.trim();
      if (!full) return;
      if (!full.startsWith('http')) {
        full = `${baseUrl}${full.startsWith('/') ? '' : '/'}${full}`;
      }
      const lower = full.toLowerCase();
      const isNoise =
        lower.includes('logo') ||
        lower.includes('icon') ||
        lower.includes('flag') ||
        lower.endsWith('.svg') ||
        lower.includes('firat_logo') ||
        lower.includes('logo%20web') ||
        lower.includes('logo web') ||
        lower.includes('kilis-logo') ||
        lower.includes('avatar');

      if (!isNoise) {
        const safe = ensureSafeUrl(full);
        const sig = getImageSignature(safe);
        const isDuplicate = images.some(img => areImagesEqual(img, safe)) || (sig && seenImageSignatures.has(sig));
        if (safe && !isDuplicate) {
          if (sig) seenImageSignatures.add(sig);
          images.push(safe);
          if (!imageUrl) imageUrl = safe;
        }
      }
    };

    // 1. Check meta tags
    const ogImg = $('meta[property="og:image"]').attr('content') || $('meta[name="twitter:image"]').attr('content');
    if (ogImg) addImage(ogImg);

    // 2. Check prominent image containers & swipers
    const imgSelectors = [
      '.announcement-detail-content-box img',
      '.announcement-detail-text img',
      '.announcement-detail-card img',
      '.news-detail-image img',
      '.detail-image img',
      '.announcement-detail-image img',
      '.inner-page__image img',
      '.swiper-slide img',
      '.full-screen-slider img',
      '.photo-gallery img',
      '.featured-image img',
      'article img',
      '.inner-page__content img'
    ];

    for (const sel of imgSelectors) {
      $(sel).each((_, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-large');
        addImage(src);
      });
    }

    // 3. Fallback to all images with announcement/photos/content path
    searchScope.find('img').each((_, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src');
      if (
        src &&
        (src.includes('/photos/') ||
         src.includes('/announcements/') ||
         src.includes('/contentFiles/') ||
         src.includes('/subdomain_files/') ||
         src.includes('/upload/') ||
         src.includes('/news/') ||
         src.includes('/duyuru/'))
      ) {
        addImage(src);
      }
    });

    // Extract structured attachments (PDF, DOCX, XLSX, etc.)
    interface DetailAttachment {
      name: string;
      url: string;
      extension: string;
      size?: string;
    }

    const attachments: DetailAttachment[] = [];
    const seenAttachmentUrls = new Set<string>();

    const addAttachment = (rawName: string, rawHref: string) => {
      if (!rawHref) return;
      let fullUrl = rawHref.trim();
      if (!fullUrl.startsWith('http')) {
        fullUrl = `${baseUrl}${fullUrl.startsWith('/') ? '' : '/'}${fullUrl}`;
      }

      // Filter out global university footer/navigation docs that appear statically on every page
      const lowerUrl = fullUrl.toLowerCase();
      const lowerName = (rawName || '').toLowerCase().trim();
      
      const isNoiseDoc =
        lowerUrl.includes('oa_yonerge.pdf') ||
        lowerUrl.includes('hizmet%20ici%20egitim') ||
        lowerUrl.includes('hizmet%20i%cc%87%c3%a7i%cc%87%20egi%cc%87ti%cc%87m') ||
        lowerUrl.includes('stratejik%20plan') ||
        lowerUrl.includes('kurumsal%20izleme') ||
        lowerUrl.includes('odul%20yonergesi') ||
        lowerUrl.includes('performans%20degerlendirme') ||
        lowerUrl.includes('proje%20destek%20ofisi') ||
        lowerUrl.includes('tto)%20yonergesi') ||
        lowerUrl.includes('kalite%20el%20kitab') ||
        lowerUrl.includes('ogrenci%20el%20kalite%20el%20kitab') ||
        lowerName === 'eğiticilerin eğitimi' ||
        lowerName === 'izleme ve iyileştirme kanıtları' ||
        lowerName === 'hizmet içi eğitim uygulamalarına ilişkin planlamalar' ||
        lowerName === 'ödül yönergesi' ||
        lowerName === 'idari personel performans değerlendirme yönergesi' ||
        lowerName === 'proje destek ofisi yönergesi' ||
        lowerName === 'teknoloji transfer ofisi yönergesi' ||
        lowerName === 'süreç yönetimi el kitapları' ||
        lowerName === 'öğrenci el kitabı';

      if (isNoiseDoc) return;

      let cleanName = (rawName || '').trim().replace(/\s+/g, ' ');
      if (
        !cleanName ||
        lowerName === 'tıklayınız.' ||
        lowerName === 'tıklayınız' ||
        lowerName === 'tıklayın' ||
        lowerName === 'indir' ||
        lowerName === 'döküman indir' ||
        lowerName === 'doküman indir' ||
        lowerName === 'dosyayı indir' ||
        cleanName === '.'
      ) {
        const parts = fullUrl.split('/');
        try {
          cleanName = decodeURIComponent(parts[parts.length - 1].split('?')[0]) || 'Döküman İndir';
        } catch {
          cleanName = parts[parts.length - 1].split('?')[0] || 'Döküman İndir';
        }
      }

      // Determine extension
      let ext = '';
      const extMatch = fullUrl.match(/\.([a-zA-Z0-9]{2,5})(?:[\?#]|$)/);
      if (extMatch) {
        ext = extMatch[1].toUpperCase();
      } else {
        const nameMatch = cleanName.match(/\.([a-zA-Z0-9]{2,5})$/);
        if (nameMatch) {
          ext = nameMatch[1].toUpperCase();
        } else if (fullUrl.includes('/file/')) {
          ext = 'PDF';
        }
      }

      const safeUrl = ensureSafeUrl(fullUrl);
      const isImgFile = ['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'AVIF'].includes(ext);
      if (isImgFile) {
        const isDuplicateOfGallery = images.some(img => areImagesEqual(img, safeUrl)) || areImagesEqual(imageUrl, safeUrl);
        if (isDuplicateOfGallery) {
          return;
        }
      }

      if (!seenAttachmentUrls.has(safeUrl)) {
        seenAttachmentUrls.add(safeUrl);
        attachments.push({ name: cleanName, url: safeUrl, extension: ext || 'FILE' });
      }
    };

    // 1. Scrape explicitly dedicated file attachment containers (#files, .course-list-table, .courses-list)
    $('#files, .course-list-table, .courses-list, .flat-all-course, .announcement-attached-documents').each((_, containerEl) => {
      $(containerEl).find('tr').each((__, tr) => {
        const row = $(tr);
        const link = row.find('a').first();
        const downloadLink = row.find('a[download]').length ? row.find('a[download]') : link;
        const href = downloadLink.attr('href') || link.attr('href') || row.attr('onclick')?.match(/get_url\(['"]([^'"]+)['"]\)/)?.[1];
        const name = link.text().trim() || downloadLink.attr('download') || row.find('td').first().text().trim();
        if (href) {
          addAttachment(name, href);
        }
      });

      // Also search any free links inside #files
      $(containerEl).find('a').each((__, a) => {
        const href = $(a).attr('href');
        const name = $(a).text().trim() || $(a).attr('download') || '';
        if (href) addAttachment(name, href);
      });
    });

    // 2. Scrape file links directly inside the announcement content container
    searchScope.find('a').each((_, a) => {
      const href = $(a).attr('href');
      if (!href) return;
      const lower = href.toLowerCase();
      if (
        lower.includes('/file/') ||
        lower.includes('/contentfiles/') ||
        lower.includes('/documentfiles/') ||
        lower.includes('/subdomain_files/') ||
        lower.endsWith('.pdf') || lower.includes('.pdf?') ||
        lower.endsWith('.doc') || lower.endsWith('.docx') ||
        lower.endsWith('.xls') || lower.endsWith('.xlsx') ||
        lower.endsWith('.zip') || lower.endsWith('.rar') ||
        lower.includes('drive.google.com/file')
      ) {
        const name = $(a).text().trim() || $(a).attr('download') || '';
        addAttachment(name, href);
      }
    });

    // 3. Extract and Clean Content HTML
    let contentHtml = '';
    const textContainer = contentContainer.find('.announcement-detail-text, .news-detail-text, .inner-page__content-description, .event-detail-content').first();
    if (textContainer.length > 0) {
      contentHtml = textContainer.html() || '';
    } else if (contentContainer.length > 0) {
      contentHtml = contentContainer.html() || '';
    }

    if (!contentHtml) {
      const ps = searchScope.find('p');
      if (ps.length > 0) {
        contentHtml = ps.map((_, p) => `<p>${$(p).html()}</p>`).get().join('');
      }
    }

    if (contentHtml) {
      const $content = cheerio.load(contentHtml, null, false);

      // Remove raw file attachment tables since they are presented in the structured Attachments list
      $content('#files, .course-list-table, .courses-list, .flat-all-course, .announcement-attached-documents').remove();

      $content('table').each((_, tbl) => {
        const tblText = $content(tbl).text().toLowerCase();
        if (
          tblText.includes('döküman ismi') ||
          tblText.includes('doküman ismi') ||
          (tblText.includes('indir') && (tblText.includes('.pdf') || tblText.includes('/file/')))
        ) {
          const parentWrap = $content(tbl).closest('.overflow-x-auto, .course-list-table, .courses-list, #files');
          if (parentWrap.length) {
            parentWrap.remove();
          } else {
            $content(tbl).remove();
          }
        }
      });

      // Remove ONLY duplicate h1/h2 headings matching title, NEVER delete body paragraphs or text
      const normTitle = (title || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (normTitle) {
        $content('h1, h2, .announcement-detail-title, .news-detail-title, .inner-page__content-header').each((_, el) => {
          const hText = cleanDuplicateTitle($content(el).text()).replace(/\s+/g, ' ').trim().toLowerCase();
          if (hText && (hText === normTitle || hText === cleanDuplicateTitle(title).toLowerCase())) {
            $content(el).remove();
          }
        });
      }

      // Remove noise separators and slider controls
      $content('.announcement-icon-separator, .title-list, .photo-gallery-header, .swiper-button-next, .swiper-button-prev, .swiper-pagination').remove();

      // Normalize images in HTML with safe URLs
      $content('img').each((_, el) => {
        let src = $content(el).attr('src') || $content(el).attr('data-src') || '';
        if (src) {
          if (!src.startsWith('http')) {
            src = `${baseUrl}${src.startsWith('/') ? '' : '/'}${src}`;
          }
          const safeSrc = ensureSafeUrl(src);
          const isNoise = !src || src.includes('logo') || src.includes('icon') || src.includes('flag') || src.endsWith('.svg');
          if (isNoise) {
            $content(el).remove();
          } else {
            $content(el).attr('src', safeSrc);
            $content(el).removeAttr('srcset');
            $content(el).addClass('rounded-xl mx-auto my-3 max-h-[500px] object-contain shadow-sm border border-stone-200 dark:border-white/10');
          }
        }
      });

      // Normalize links
      $content('a').each((_, el) => {
        let href = $content(el).attr('href');
        if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('tel:')) {
          href = `${baseUrl}${href.startsWith('/') ? '' : '/'}${href}`;
        }
        if (href) {
          $content(el).attr('href', ensureSafeUrl(href));
        }
        $content(el).attr('target', '_blank');
        $content(el).attr('rel', 'noopener noreferrer');
        const style = $content(el).attr('style') || '';
        if (style) {
          $content(el).attr('style', style.replace(/color:\s*[^;]+;?/gi, ''));
        }
      });

      // Modernize tables
      $content('table').each((_, tbl) => {
        $content(tbl).removeAttr('style');
        $content(tbl).addClass('w-full border-collapse my-3 text-xs sm:text-sm rounded-xl overflow-hidden');
        if (!$content(tbl).parent().hasClass('overflow-x-auto')) {
          $content(tbl).wrap('<div class="overflow-x-auto -mx-1 sm:mx-0 my-3 rounded-xl border border-stone-200 dark:border-white/10 shadow-xs"></div>');
        }
      });
      $content('thead').removeAttr('style').addClass('bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100');
      $content('tbody').removeAttr('style');
      $content('tr').removeAttr('style').addClass('hover:bg-stone-50 dark:hover:bg-white/5 transition-colors border-b border-stone-100 dark:border-white/5');
      $content('th').removeAttr('style').addClass('p-3 bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-white font-bold border-b border-stone-200 dark:border-white/10 text-left text-xs');
      $content('td').removeAttr('style').addClass('p-3 border-b border-stone-100 dark:border-white/5 text-stone-800 dark:text-stone-200 text-xs');

      // Clean empty tags
      $content('div, p, span').each((_, el) => {
        if ($content(el).children().length === 0 && (!$content(el).text() || !$content(el).text().trim() || $content(el).text().trim() === '&nbsp;')) {
          $content(el).remove();
        }
      });

      contentHtml = $content.html() || '';
      const rawText = contentHtml.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
      const hasMediaOrTables = $content('img, table, iframe, a').length > 0;
      if (!rawText && !hasMediaOrTables) {
        contentHtml = '';
      }
    }

    res.json({ title, contentHtml, imageUrl, images, attachments });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch detail content' });
  }
});
}
