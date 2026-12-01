import {
  Announcement,
  MenuItem,
  CalendarEvent,
  BolognaFaculty,
  PhonebookEntry,
  AcademicStaffMember,
  DepartmentNewsItem,
  DepartmentAnnouncementItem,
  CampusEvent,
  CampusForm,
  CampusBuilding,
  DirectoryUnit,
  DirectoryContact,
  LibraryBook
} from './types';
import { getApiUrl, safeFetch } from './config';
import {
  cleanDuplicateTitle,
  parseDateToTimestamp,
  getCurrentAcademicYear,
  getAcademicYearStartYear,
  formatDotDateOffset,
  formatTurkishDateOffset
} from './lib/utils';
import {
  DEFAULT_CALENDAR_SOURCE_URL,
  getActiveCalendarUrl,
  getCustomCalendarUrl,
  getCachedCalendarSourceMeta,
  setCachedCalendarSourceMeta
} from './lib/calendarSourceStorage';

// ================= DYNAMIC FALLBACK HELPERS =================

const ACTIVE_ACADEMIC_YEAR = getCurrentAcademicYear();
const ACTIVE_ACAD_START = getAcademicYearStartYear();
const ACTIVE_ACAD_END = ACTIVE_ACAD_START + 1;

const MENU_MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];
const MENU_WEEKDAY_NAMES_TR = [
  'Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'
];

const MENU_ROTATION_TEMPLATE = [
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

function buildCurrentMonthFallbackMenu(baseDate: Date = new Date()): MenuItem[] {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = MENU_MONTH_NAMES_TR[month];
  const items: MenuItem[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    const tpl = MENU_ROTATION_TEMPLATE[items.length % MENU_ROTATION_TEMPLATE.length];
    items.push({
      id: `menu-fb-${year}-${month + 1}-${day}`,
      date: `${day} ${monthName} ${year} ${MENU_WEEKDAY_NAMES_TR[dow]}`,
      ...tpl
    });
  }
  return items;
}

// ================= FALLBACK DATA =================

let _formsCache: CampusForm[] | null = null;
async function loadFallbackForms(): Promise<CampusForm[]> {
  if (!_formsCache) {
    const mod = await import('./data/formsData');
    _formsCache = mod.AUTHENTIC_FORMS_DATA;
  }
  return _formsCache;
}

let _staffCache: AcademicStaffMember[] | null = null;
async function loadFallbackStaff(): Promise<AcademicStaffMember[]> {
  if (!_staffCache) {
    const mod = await import('./data/staffData');
    _staffCache = mod.ACADEMIC_STAFF_DATA;
  }
  return _staffCache;
}

let _deptNewsCache: DepartmentNewsItem[] | null = null;
let _deptAnnCache: DepartmentAnnouncementItem[] | null = null;
async function loadFallbackDeptData() {
  if (!_deptNewsCache || !_deptAnnCache) {
    const mod = await import('./data/departmentNewsData');
    _deptNewsCache = mod.FALLBACK_DEPARTMENT_NEWS;
    _deptAnnCache = mod.FALLBACK_DEPARTMENT_ANNOUNCEMENTS;
  }
  return { news: _deptNewsCache, announcements: _deptAnnCache };
}

let _phoneDirCache: DirectoryUnit[] | null = null;
async function loadFallbackPhoneDirectory(): Promise<DirectoryUnit[]> {
  if (!_phoneDirCache) {
    const mod = await import('./data/phoneDirectoryData');
    _phoneDirCache = mod.PHONE_DIRECTORY_DATA;
  }
  return _phoneDirCache;
}

export const FALLBACK_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-fb-1',
    title: `${ACTIVE_ACADEMIC_YEAR} Eğitim-Öğretim Yılı Ders Kayıt ve Kayıt Yenileme Duyurusu`,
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
    category: 'Sağlık Kültür Spor (SKS)',
    url: 'https://sks.kilis.edu.tr'
  },
  {
    id: 'ann-fb-6',
    title: 'Mühendislik-Mimarlık Fakültesi Staj Defteri Teslim Tarihleri',
    date: formatDotDateOffset(-2),
    content: 'Yaz stajını tamamlayan Bilgisayar, Elektrik-Elektronik, Makine ve İnşaat Mühendisliği öğrencilerimizin dikkatine.',
    category: 'Mühendislik-Mimarlık Fakültesi',
    url: 'https://mmf.kilis.edu.tr'
  },
  {
    id: 'ann-fb-7',
    title: 'İktisadi ve İdari Bilimler Fakültesi Çift Anadal / Yandal Başvuruları',
    date: formatDotDateOffset(-4),
    content: 'İşletme, İktisat ve Siyaset Bilimi bölümleri arası ÇAP başvuru takvimi yayınlanmıştır.',
    category: 'İktisadi ve İdari Bilimler Fakültesi',
    url: 'https://iibf.kilis.edu.tr'
  },
  {
    id: 'ann-fb-8',
    title: 'İlahiyat Fakültesi Hazırlık Sınıfı Muafiyet Sınav Sonuçları',
    date: formatDotDateOffset(-7),
    content: 'Zorunlu Arapça Hazırlık Sınıfı Yeterlilik ve Muafiyet Sınavı sonuç listesi ilan edilmiştir.',
    category: 'İlahiyat Fakültesi',
    url: 'https://ilahiyat.kilis.edu.tr'
  },
  {
    id: 'ann-fb-9',
    title: 'Sağlık Bilimleri Fakültesi Klinik Uygulama ve Hastane Oryantasyonu',
    date: formatDotDateOffset(-9),
    content: 'Hemşirelik ve Beslenme-Diyetetik 3. ve 4. sınıf öğrencilerimizin hastane staj kuralları.',
    category: 'Sağlık Bilimleri Fakültesi',
    url: 'https://sbf.kilis.edu.tr'
  },
  {
    id: 'ann-fb-10',
    title: 'Fen Edebiyat Fakültesi Laboratuvar Güvenliği Semineri',
    date: formatDotDateOffset(-12),
    content: 'Kimya, Biyoloji ve Fizik laboratuvarlarını kullanacak tüm lisans öğrencileri için zorunlu seminer.',
    category: 'Fen Fakültesi',
    url: 'https://fen.kilis.edu.tr'
  }
];

export const FALLBACK_NEWS: Announcement[] = [
  {
    id: 'news-fb-1',
    title: `Kilis 7 Aralık Üniversitesi ${ACTIVE_ACADEMIC_YEAR} Akademik Yılı Açılış Töreni Coşkuyla Gerçekleşti`,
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
    category: 'Mühendislik-Mimarlık Fakültesi',
    url: 'https://mmf.kilis.edu.tr'
  },
  {
    id: 'news-fb-4',
    title: 'Üniversitemiz ile Kilis Sanayi ve Ticaret Odası Arasında İş Birliği Protokolü İmzalandı',
    date: formatDotDateOffset(-12),
    content: 'Öğrencilerimize staj, istihdam ve AR-GE projelerinde geniş imkanlar sağlayacak protokol imzalandı.',
    category: 'İş Birlikleri',
    url: 'https://www.kilis.edu.tr/tr/haberler'
  },
  {
    id: 'news-fb-5',
    title: 'İİBF Öğrencileri Türkiye Finans Zirvesinde Üniversitemizi Temsil Etti',
    date: formatDotDateOffset(-15),
    content: 'İktisat Kulübü öğrencileri hazırladıkları bölgesel kalkınma raporuyla bildiri sundu.',
    category: 'İktisadi ve İdari Bilimler Fakültesi',
    url: 'https://iibf.kilis.edu.tr'
  },
  {
    id: 'news-fb-6',
    title: 'Sağlık Bilimleri Fakültesinden Toplum Sağlığı ve Farkındalık Projesi',
    date: formatDotDateOffset(-18),
    content: 'Kilis merkez ve kırsal bölgelerde ücretsiz tansiyon, şeker ölçümü ve beslenme danışmanlığı standları kuruldu.',
    category: 'Sağlık Bilimleri Fakültesi',
    url: 'https://sbf.kilis.edu.tr'
  },
  {
    id: 'news-fb-7',
    title: 'TÜBİTAK 2209 Üniversite Öğrencileri Araştırma Projeleri Çağrısı Başladı',
    date: formatDotDateOffset(-21),
    content: 'Lisans ve ön lisans öğrencilerimizin bilimsel araştırma projelerine doğrudan hibe desteği.',
    category: 'Akademik & AR-GE',
    url: 'https://www.kilis.edu.tr'
  }
];

export const FALLBACK_MENU: MenuItem[] = buildCurrentMonthFallbackMenu();

export const FALLBACK_PHONEBOOK: PhonebookEntry[] = [
  { id: 'pb-1', name: 'Rektörlük Santral', title: 'Santral', role: 'Genel İletişim', department: 'Rektörlük', phone: '0348 814 26 66', extension: '1000', email: 'rimer@kilis.edu.tr' },
  { id: 'pb-2', name: 'Öğrenci İşleri Daire Başkanlığı', title: 'Daire Başkanlığı', role: 'Öğrenci Hizmetleri', department: 'Öğrenci İşleri', phone: '0348 814 26 66', extension: '6461', email: 'ogrenciisleri@kilis.edu.tr' },
  { id: 'pb-3', name: 'Sağlık Kültür ve Spor Daire Bşk (SKS)', title: 'Daire Başkanlığı', role: 'Yemekhane & Kulüpler & Spor', department: 'SKS Daire Bşk.', phone: '0348 814 26 66', extension: '5050', email: 'sks@kilis.edu.tr' },
  { id: 'pb-4', name: 'Merkez Kütüphane Danışma', title: 'Kütüphane Şube Md.', role: 'Kitap & Veritabanı Danışma', department: 'Kütüphane Daire Bşk.', phone: '0348 814 26 66', extension: '4160', email: 'kutuphane@kilis.edu.tr' },
  { id: 'pb-5', name: 'Bilgi İşlem Daire Başkanlığı', title: 'Teknik Destek', role: 'Eduroam Wi-Fi & E-Posta Destek', department: 'Bilgi İşlem', phone: '0348 814 26 66', extension: '1313', email: 'bilgiislem@kilis.edu.tr' },
  { id: 'pb-6', name: 'Kampüs Güvenlik Amirliği', title: 'Güvenlik', role: 'Kampüs Güvenlik & Nizamiye', department: 'İdari ve Mali İşler', phone: '0348 814 26 66', extension: '1111', email: 'guvenlik@kilis.edu.tr' },
  { id: 'pb-7', name: 'K7AÜ Uygulama Oteli (Konukevi)', title: 'Resepsiyon', role: 'Oda Rezervasyon & Konaklama', department: 'Sosyal Tesisler', phone: '0348 814 26 66', extension: '7000', email: 'kiyuotel@kilis.edu.tr' },
  { id: 'pb-8', name: 'Mediko-Sosyal Sağlık Merkezi', title: 'Sağlık Merkezi', role: 'Öğrenci & Personel Sağlık', department: 'SKS Sağlık Şb.', phone: '0348 814 26 66', extension: '5064', email: 'mediko@kilis.edu.tr' },
  { id: 'pb-9', name: 'Erasmus & Dış İlişkiler Ofisi', title: 'Koordinatörlük', role: 'Öğrenci Değişim Programları', department: 'Uluslararası İlişkiler', phone: '0348 814 26 66', extension: '1450', email: 'erasmus@kilis.edu.tr' },
  { id: 'pb-10', name: 'Kariyer Planlama Uygulama Merkezi', title: 'KARMER', role: 'Staj ve Kariyer Danışmanlığı', department: 'Kariyer Merkezi', phone: '0348 814 26 66', extension: '1520', email: 'karmer@kilis.edu.tr' }
];

export const FALLBACK_EVENTS: CampusEvent[] = [
  {
    id: 'ev-1',
    title: 'Üniversitemizde “Sektör-Üniversite Buluşmaları”nın İlki Gerçekleştirildi',
    date: formatTurkishDateOffset(-2),
    location: '15 Temmuz Kongre ve Kültür Merkezi',
    category: 'Buluşma & Konferans',
    content: 'Üniversitemiz Kariyer Planlama Uygulama ve Araştırma Merkezi koordinasyonunda düzenlenen “Sektör-Üniversite Buluşmaları” etkinliğinde öğrenciler iş dünyası temsilcileriyle bir araya geldi.',
    description: 'Öğrencilerimizi sektör temsilcileriyle buluşturan kariyer ve vizyon panelleri.',
    url: 'https://www.kilis.edu.tr/tr/etkinlikler'
  },
  {
    id: 'ev-2',
    title: `Cumhuriyetimizin ${ACTIVE_ACAD_START - 1923}. Yıl Anısına Cumhuriyet Konseri`,
    date: formatTurkishDateOffset(-4),
    location: 'Rektörlük Konferans Salonu',
    category: 'Konser & Sanat',
    content: '29 Ekim Cumhuriyet Bayramı kutlamaları kapsamında üniversitemiz Müzik Eğitimi Anabilim Dalı öğretim elemanları ve öğrencileri tarafından Cumhuriyet Konseri icra edildi.',
    description: 'Cumhuriyet Bayramı kutlamaları kapsamında icra edilen klasik ve çok sesli Türk müziği konseri.',
    url: 'https://www.kilis.edu.tr/tr/etkinlikler'
  },
  {
    id: 'ev-3',
    title: 'Üniversitemizde “Cumhuriyet’in İlanı ve Kazanımları” Konferansı Gerçekleştirildi',
    date: formatTurkishDateOffset(-6),
    location: 'İnsan ve Toplum Bilimleri Fakültesi Konferans Salonu',
    category: 'Konferans',
    content: 'Tarih Bölümü öğretim üyelerimizin sunumuyla cumhuriyetin kuruluş ilkeleri ve modern Türkiye’nin kazanımları ele alındı.',
    description: 'Tarih perspektifinden Cumhuriyetimizin kuruluşu ve kazanımları üzerine bilimsel konferans.',
    url: 'https://www.kilis.edu.tr/tr/etkinlikler'
  },
  {
    id: 'ev-4',
    title: 'Milli Teknoloji Burs Program Tanıtımları ve TEKNOFEST Genel Bilgilendirmesi',
    date: formatTurkishDateOffset(-9),
    location: 'Mühendislik-Mimarlık Fakültesi Amfi 1',
    category: 'Bilgilendirme',
    content: 'T3 Vakfı ve TEKNOFEST yarışma kategorileri, takım kurma süreçleri ve Milli Teknoloji Hamlesi burs programları hakkında bilgilendirme semineri düzenlendi.',
    description: 'TEKNOFEST yarışmaları ve T3 Vakfı burs programları detaylı öğrenci bilgilendirmesi.',
    url: 'https://www.kilis.edu.tr/tr/etkinlikler'
  },
  {
    id: 'ev-5',
    title: `Türkiye Sibervatan Programı ${ACTIVE_ACAD_END} Dönemi Başlıyor`,
    date: formatTurkishDateOffset(-12),
    location: 'Bilgisayar Mühendisliği Laboratuvarları',
    category: 'Eğitim & Teknoloji',
    content: 'Siber güvenlik alanında uzman genç yetenekler yetiştirmeyi amaçlayan Siber Vatan programı yeni dönem başvuruları ve eğitim takvimi açıklandı.',
    description: 'Siber güvenlik uzmanlığı ve teknik eğitim kampı tanıtımı.',
    url: 'https://www.kilis.edu.tr/tr/etkinlikler'
  }
];

export const FALLBACK_TRANSPORT = {
  cityRoutes: [
    {
      id: 'tr-1',
      name: '1 Nolu Hat: Cumhuriyet Meydanı ⇄ Merkez Kampüs',
      badge: 'En Sık Hat',
      hours: '07:00 – 23:00',
      frequency: 'Her 5–7 dakikada bir',
      route: ['Cumhuriyet Meydanı', 'Eski Valilik', 'Vali Güner Özmen Cad.', 'KYK Yurtları', 'Merkez Kampüs Ana Nizamiye'],
      notes: 'Öğrenci kimliği veya Kilis KentKart ile indirimli biniş geçerlidir.'
    },
    {
      id: 'tr-2',
      name: '2 Nolu Hat: Otogar ⇄ Karataş Kampüsü',
      badge: 'Sağlık & MYO',
      hours: '07:15 – 22:30',
      frequency: 'Her 10–12 dakikada bir',
      route: ['Şehirlerarası Otogar', 'Çevre Yolu', 'Beşevler', 'Sağlık Bilimleri Fakültesi', 'Karataş Kampüsü'],
      notes: 'Sağlık Hizmetleri MYO ve Sosyal Bilimler MYO öğrencileri için doğrudan servis.'
    },
    {
      id: 'tr-3',
      name: '3 Nolu Hat: Devlet Hastanesi ⇄ Kampüs',
      badge: 'Hastane Bağlantısı',
      hours: '07:30 – 21:00',
      frequency: 'Her 15 dakikada bir',
      route: ['Kilis Prof. Dr. Alaeddin Yavaşca Devlet Hastanesi', 'Sanayi', 'Cumhuriyet Meydanı', 'Merkez Kampüs'],
      notes: 'Stajyer ve tıp/sağlık öğrencileri için en hızlı bağlantı.'
    }
  ],
  intercityRoutes: [
    {
      id: 'ic-1',
      title: 'Gaziantep ⇄ Kilis Minibüs Seferleri',
      distance: '~55–65 km (Ortalama 45–50 dk)',
      departure: 'Gaziantep Şehirlerarası Otobüs Terminali (Kilis Peronu)',
      frequency: '06:00 – 22:00 saatleri arasında her 15–20 dakikada bir',
      arrival: 'Kilis Otogarı ve Cumhuriyet Meydanı yolcuları için ara duraklar'
    },
    {
      id: 'ic-2',
      title: 'Gaziantep Havalimanı (GZT) Ulaşımı',
      distance: '~45–50 km',
      options: 'Havalimanından Gaziantep Otogara HAVAŞ veya belediye otobüsü, ardından Kilis minibüsleri. Kampüse toplam yolculuk ~1 saat 15 dk.'
    }
  ]
};

export const FALLBACK_LIBRARY = {
  name: 'Kilis 7 Aralık Üniversitesi Merkez Kütüphanesi',
  status: 'Açık',
  hours: {
    weekday: '08:00 – 22:00',
    weekend: '09:00 – 18:00',
    exams: '7/24 Kesintisiz Açık (Vize ve Final Dönemlerinde Gece Çorba & İkramlar İle)'
  },
  phone: '0348 814 26 66 (Dahili: 4160 / 1338)',
  deskPhone: '0348 814 26 66 (Dahili: 1338 - Ödünç-İade Bankosu)',
  catalogUrl: 'https://yordam.kilis.edu.tr/',
  accountUrl: 'https://yordam.kilis.edu.tr/',
  vetisUrl: 'https://yordam.kilis.edu.tr/vetisbt/',
  officialGuideUrl: 'https://kutuphane.kilis.edu.tr/tr/page/4172',
  
  // Official Borrowing Quotas and Rules (Sayfa 4172)
  borrowingRules: [
    { user: 'Ön Lisans ve Lisans Öğrencileri', bookCount: '5 Kitap', duration: '15 Gün', renewCount: '2 Kez Uzatma' },
    { user: 'Lisansüstü Öğrencileri (Y. Lisans & Doktora)', bookCount: '7 Kitap', duration: '30 Gün', renewCount: '2 Kez Uzatma' },
    { user: 'Akademik Personel', bookCount: '10 Kitap', duration: '30 Gün', renewCount: '2 Kez Uzatma' },
    { user: 'İdari Personel', bookCount: '5 Kitap', duration: '30 Gün', renewCount: '2 Kez Uzatma' }
  ],

  // Step-by-step procedures (Ödünç Alma, İade, Uzatma, Ayırtma)
  procedures: {
    borrow: {
      title: 'Kitap Ödünç Alma İşlemi',
      steps: [
        'Kütüphane binasının giriş katında yer alan Ödünç-İade Bankosu\'ndan veya',
        'Giriş katında yer alan K-Matik (Self-Check Otomasyon Cihazı)\'ndan öğrenci/personel kimlik kartınızla tek dokunuşla gerçekleştirilir.'
      ]
    },
    returnBook: {
      title: 'Kitap İade Etme İşlemi (Nerede ve Nasıl?)',
      steps: [
        'Kütüphane binasının giriş katında yer alan Ödünç-İade Bankosu\'ndan,',
        'Giriş katındaki K-Matik cihazı üzerinden,',
        'Bina girişinde yer alan RFID Akıllı İade Sistemi (Kitap İade Kutusu) ile 7/24 kesintisiz iade edilebilir.'
      ]
    },
    extend: {
      title: 'Ödünç Süresi Uzatma İşlemi (2 Defa)',
      steps: [
        'Ödünç-İade Bankosu\'ndan bizzat müracaat ederek,',
        '0 348 814 26 66 (Dahili: 1338) no\'lu Ödünç-İade Bankosu telefonunu arayarak,',
        'Giriş katında yer alan K-Matik cihazından,',
        'Online Kütüphane Hesabı (yordam.kilis.edu.tr) sayfası üzerinden şifrenizle giriş yaparak.',
        'Not: Başka bir üye tarafından ayırtma (rezerv) talep edilmemişse süre en fazla iki (2) defa uzatılabilir.'
      ]
    },
    reserve: {
      title: 'Ödünçteki Kitap İçin Ayırtma (Rezervasyon)',
      steps: [
        'Ödünç-İade Bankosu\'ndan veya 0348 814 26 66 (Dahili: 1338) telefonundan,',
        'Online Kütüphane Hesabı sayfası üzerinden ayırtma yapılabilir.',
        'Ayırtılan kitap iade edildiğinde, ayırtma talep eden okuyucu için 3 (üç) iş günü süresince ayırtma rafında bekletilir. Teslim alınmazsa genel rafa çıkarılır.'
      ]
    }
  },

  // Floor Placement Plan according to Library of Congress Classification
  floorPlan: [
    {
      floor: '2. Kat Kitap Salonu',
      badge: 'Referans, Felsefe, Tarih & Genel Eserler',
      categories: [
        { code: 'Ref.', name: 'Referans Kitaplar (Ansiklopediler, Sözlükler)' },
        { code: 'A', name: 'Genel Eserler' },
        { code: 'B', name: 'Felsefe, Psikoloji, Din' },
        { code: 'C', name: 'Tarihin Yardımcı Bilimleri (Arkeoloji, Nümizmatik, Şecere, Biyografi)' },
        { code: 'D', name: 'Dünya Tarihi ve Avrupa, Asya, Afrika, Avustralya Tarihleri' },
        { code: 'E - F', name: 'Amerika Tarihi ve Yerel Tarih' }
      ]
    },
    {
      floor: '1. Kat Kitap Salonu',
      badge: 'Edebiyat, Sosyal, Hukuk, Fen, Tıp & Teknoloji',
      categories: [
        { code: 'G', name: 'Coğrafya, Antropoloji, Rekreasyon' },
        { code: 'H', name: 'Sosyal Bilimler (Ekonomi, Ticaret, Finans, Sosyoloji)' },
        { code: 'J', name: 'Siyaset Bilimi' },
        { code: 'K', name: 'Hukuk (İslam Hukuku, Türk Hukuku)' },
        { code: 'L', name: 'Eğitim' },
        { code: 'M - N', name: 'Müzik ve Güzel Sanatlar' },
        { code: 'P', name: 'Dil ve Edebiyat (Romanlar, Hikâyeler, Şiirler)' },
        { code: 'Q', name: 'Fen Bilimleri (Matematik, Fizik, Kimya, Biyoloji, Botanik, Zooloji)' },
        { code: 'R', name: 'Tıp ve Sağlık (Cerrahi, Patoloji, Farmakoloji, Hemşirelik)' },
        { code: 'S', name: 'Tarım, Ormancılık, Hayvancılık, Ziraat' },
        { code: 'T', name: 'Teknoloji (Tüm Mühendislik Alanları)' },
        { code: 'U - V', name: 'Askeri Bilim ve Deniz Bilimi' },
        { code: 'Z', name: 'Bibliyografya, Kütüphane Bilimi & Büyük Boy Kitaplar Rafı' }
      ]
    }
  ],

  // Important Rules & Fines
  rulesAndFines: {
    finePerDay: 'Günlük 1 TL',
    fineDescription: 'Ödünç süresi dolduğu halde iade edilmeyen her gün için günlük 1 TL gecikme cezası tahakkuk eder. Cezasını ödemeyen veya iade yapmayan üyeye yeni kitap verilmez.',
    restrictedMaterials: [
      'Rezerv Kitaplar (Ders için ayrılmış özel kaynaklar)',
      'Yayınlanmamış Yüksek Lisans ve Doktora Tezleri',
      'Yazma ve Nadir Matbu Eserler',
      'Başvuru Eserleri (Ansiklopedi, Sözlük, Dizin, Almanak vb.)'
    ],
    importantNotes: [
      'Bir başka kişi adına kitap ödünç alınamaz.',
      'Ödünç alınan kitap bir başka kişiye devredilemez.',
      '90 günü aşan gecikmelerde resmi uyarı yazısı gönderilir ve yasal/disiplin işlemi uygulanır.'
    ]
  },

  databases: [
    'TÜBİTAK ULAKBİM EKUAL',
    'IEEE Xplore Digital Library',
    'ScienceDirect / Elsevier',
    'Web of Science Core Collection',
    'EBSCOhost Academic Search Ultimate',
    'SpringerLink Journals'
  ]
};

export const FALLBACK_LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'k7-b1',
    title: 'Kilis Tarihi ve Kültür Varlıkları',
    author: 'Prof. Dr. Hikmet Özdemir',
    category: 'Kilis & Bölge',
    publisher: 'Kilis 7 Aralık Üniversitesi Yayınları',
    year: 2021,
    isbn: '978-605-69214-3-2',
    barcode: 'DEM-79102',
    callNumber: '956.19 K55 2021',
    floorLocation: 'Merkez Kütüphane Zemin Kat - Kilis ve Yerel Tarih Kitaplığı',
    shelfNumber: 'K-01 / Raf B',
    status: 'available',
    totalCopies: 2,
    availableCopies: 2,
    language: 'Türkçe',
    pages: 428,
    description: 'Kilis kentinin antik çağlardan günümüze kadar uzanan tarihi, mimari yapıları, vakıfları ve kültürel zenginliklerini belgeleyen kapsamlı üniversite yayını.'
  },
  {
    id: 'k7-b2',
    title: 'Veri Yapıları ve Algoritmalar (C/C++ ile)',
    author: 'Dr. Rifat Çölkesen',
    category: 'Mühendislik & Bilgisayar',
    publisher: 'Papatya Bilim Yayınevi',
    year: 2022,
    isbn: '978-975-6797-40-5',
    barcode: 'DEM-48201',
    callNumber: '005.133 C65 2022',
    floorLocation: 'Merkez Kütüphane 1. Kat - Fen ve Mühendislik Salonu',
    shelfNumber: 'M-08 / Raf C',
    status: 'available',
    totalCopies: 4,
    availableCopies: 3,
    language: 'Türkçe',
    pages: 560,
    description: 'Bağlı listeler, yığınlar, kuyruklar, ağaçlar, grafik algoritmaları ve karmaşıklık analizlerini içeren mühendislik ders kitabı.'
  },
  {
    id: 'k7-b3',
    title: 'Diferansiyel Denklemler ve Sınır Değer Problemleri',
    author: 'Prof. Dr. Fikri Akdeniz & Doç. Dr. Ahmet Kaya',
    category: 'Temel Bilimler',
    publisher: 'Nobel Akademik Yayıncılık',
    year: 2020,
    isbn: '978-605-320-812-4',
    barcode: 'DEM-33918',
    callNumber: '515.35 A34 2020',
    floorLocation: 'Merkez Kütüphane 1. Kat - Fen ve Mühendislik Salonu',
    shelfNumber: 'F-14 / Raf A',
    status: 'available',
    totalCopies: 3,
    availableCopies: 2,
    language: 'Türkçe',
    pages: 490,
    description: 'Birinci ve yüksek mertebeden diferansiyel denklemler, Laplace dönüşümleri, Fourier serileri ve mühendislik uygulamaları.'
  },
  {
    id: 'k7-b4',
    title: 'Mikroiktisat (Modern Teori ve Uygulamalar)',
    author: 'Prof. Dr. Erdal M. Ünsal',
    category: 'İİBF & İktisat',
    publisher: 'İmaj Yayınevi',
    year: 2023,
    isbn: '978-975-8752-98-1',
    barcode: 'DEM-52119',
    callNumber: '338.5 U57 2023',
    floorLocation: 'Merkez Kütüphane 2. Kat - İİBF ve Sosyal Bilimler Salonu',
    shelfNumber: 'S-06 / Raf D',
    status: 'borrowed',
    returnDate: formatTurkishDateOffset(10),
    totalCopies: 2,
    availableCopies: 0,
    language: 'Türkçe',
    pages: 684,
    description: 'Tüketici dengesi, firma teorisi, piyasa yapıları, genel denge ve refah ekonomisi konularını içeren temel lisans kaynağı.'
  },
  {
    id: 'k7-b5',
    title: 'İslam Hukukuna Giriş',
    author: 'Prof. Dr. Hayreddin Karaman',
    category: 'İlahiyat',
    publisher: 'Ensar Neşriyat',
    year: 2021,
    isbn: '978-975-6782-12-8',
    barcode: 'DEM-61044',
    callNumber: '297.5 K37 2021',
    floorLocation: 'Merkez Kütüphane 2. Kat - İlahiyat ve Din Bilimleri Salonu',
    shelfNumber: 'I-03 / Raf B',
    status: 'available',
    totalCopies: 4,
    availableCopies: 4,
    language: 'Türkçe',
    pages: 376,
    description: 'Fıkıh usulünün doğuşu, mezheplerin teşekkülü, hüküm çıkarma metotları ve klasik kaynaklar üzerine temel başvuru eseri.'
  },
  {
    id: 'k7-b6',
    title: 'Zeytincilik ve Akdeniz Tarımı',
    author: 'Prof. Dr. Nazım Şekeroğlu & Prof. Dr. Muhittin Kulak',
    category: 'Ziraat & Doğa Bilimleri',
    publisher: 'Kilis 7 Aralık Üniversitesi Ziraat Fakültesi Yayınları',
    year: 2022,
    isbn: '978-605-7281-05-9',
    barcode: 'DEM-83011',
    callNumber: '634.63 S45 2022',
    floorLocation: 'Merkez Kütüphane 1. Kat - Ziraat ve Biyoloji Salonu',
    shelfNumber: 'Z-02 / Raf A',
    status: 'available',
    totalCopies: 2,
    availableCopies: 2,
    language: 'Türkçe',
    pages: 312,
    description: 'Kilis yağlık zeytin çeşidinin genetik özellikleri, Akdeniz ikliminde zeytin yetiştiriciliği, budama, gübreleme ve kaliteli zeytinyağı üretimi.'
  },
  {
    id: 'k7-b7',
    title: 'İnsan Anatomisi Atlası ve Fizyolojiye Giriş',
    author: 'Prof. Dr. Kaplan Arıncı & Prof. Dr. Alaittin Elhan',
    category: 'Sağlık & Tıp',
    publisher: 'Güneş Tıp Kitabevleri',
    year: 2021,
    isbn: '978-975-277-512-1',
    barcode: 'DEM-29177',
    callNumber: '611 A75 2021',
    floorLocation: 'Merkez Kütüphane 1. Kat - Tıp ve Sağlık Bilimleri Salonu',
    shelfNumber: 'T-05 / Raf B',
    status: 'borrowed',
    returnDate: formatTurkishDateOffset(5),
    totalCopies: 3,
    availableCopies: 1,
    language: 'Türkçe',
    pages: 720,
    description: 'Hemşirelik ve sağlık bilimleri öğrencileri için sistematik anatomi atlası ve temel fizyolojik mekanizmalar.'
  },
  {
    id: 'k7-b8',
    title: 'Yapay Zeka ve Makine Öğrenmesi',
    author: 'Prof. Dr. Ethem Alpaydın',
    category: 'Mühendislik & Bilgisayar',
    publisher: 'Boğaziçi Üniversitesi Yayınevi / Seçkin',
    year: 2023,
    isbn: '978-975-02-7815-3',
    barcode: 'DEM-91204',
    callNumber: '006.3 A47 2023',
    floorLocation: 'Merkez Kütüphane 1. Kat - Fen ve Mühendislik Salonu',
    shelfNumber: 'M-11 / Raf A',
    status: 'available',
    totalCopies: 2,
    availableCopies: 1,
    language: 'Türkçe',
    pages: 480,
    description: 'Gözetimli ve gözetimsiz öğrenme modelleri, yapay sinir ağları, derin öğrenme ve karar ağaçları.'
  },
  {
    id: 'k7-b9',
    title: 'Türk Dili ve Kompozisyon Bilgileri',
    author: 'Prof. Dr. Muharrem Ergin',
    category: 'Edebiyat',
    publisher: 'Bayrak Basım Yayım',
    year: 2020,
    isbn: '978-975-6541-11-4',
    barcode: 'DEM-15092',
    callNumber: '494.35 E74 2020',
    floorLocation: 'Merkez Kütüphane 2. Kat - Sosyal Bilimler ve Edebiyat Salonu',
    shelfNumber: 'E-02 / Raf C',
    status: 'available',
    totalCopies: 6,
    availableCopies: 5,
    language: 'Türkçe',
    pages: 384,
    description: 'Türkçenin ses ve şekil bilgisi, cümle yapısı, yazım ve noktalama kuralları ile etkili ifade sanatı.'
  },
  {
    id: 'k7-b10',
    title: 'İşletme Yöneticiliği (Yönetim ve Organizasyon)',
    author: 'Prof. Dr. Tamer Koçel',
    category: 'İİBF & İktisat',
    publisher: 'Beta Basım Yayım Dağıtım',
    year: 2022,
    isbn: '978-605-242-709-6',
    barcode: 'DEM-44183',
    callNumber: '658 K63 2022',
    floorLocation: 'Merkez Kütüphane 2. Kat - İİBF ve Sosyal Bilimler Salonu',
    shelfNumber: 'S-10 / Raf A',
    status: 'available',
    totalCopies: 3,
    availableCopies: 2,
    language: 'Türkçe',
    pages: 742,
    description: 'Klasik, neoklasik ve modern yönetim yaklaşımları, stratejik planlama, liderlik ve örgütsel davranış.'
  },
  {
    id: 'k7-b11',
    title: 'Nutuk (Belgelerle Tam Metin)',
    author: 'Gazi Mustafa Kemal Atatürk',
    category: 'Tarih',
    publisher: 'Türk Tarih Kurumu Yayınları',
    year: 2019,
    isbn: '978-975-16-0145-2',
    barcode: 'DEM-10025',
    callNumber: '956.102 A83 2019',
    floorLocation: 'Merkez Kütüphane Zemin Kat - Nadir Eserler ve Referans Salonu',
    shelfNumber: 'R-01 / Özel Raf',
    status: 'available',
    totalCopies: 3,
    availableCopies: 3,
    language: 'Türkçe',
    pages: 896,
    description: 'Milli Mücadele dönemi, TBMM kuruluşu ve Cumhuriyetin ilanını anlatan birincil tarihi kaynak.'
  },
  {
    id: 'k7-b12',
    title: 'Suç ve Ceza',
    author: 'Fyodor Mihayloviç Dostoyevski',
    category: 'Edebiyat',
    publisher: 'Türkiye İş Bankası Kültür Yayınları',
    year: 2021,
    isbn: '978-975-458-902-3',
    barcode: 'DEM-67319',
    callNumber: '891.73 D72 2021',
    floorLocation: 'Merkez Kütüphane 2. Kat - Genel Edebiyat ve Dünya Klasikleri',
    shelfNumber: 'E-18 / Raf B',
    status: 'borrowed',
    returnDate: formatTurkishDateOffset(7),
    totalCopies: 3,
    availableCopies: 0,
    language: 'Türkçe',
    pages: 688,
    description: 'Raskolnikov\'un ahlak, vicdan ve adalet sorgulamasını işleyen dünya edebiyatının başyapıtı.'
  },
  {
    id: 'k7-b13',
    title: 'Organik Kimya',
    author: 'T. W. Graham Solomons & Craig B. Fryhle',
    category: 'Temel Bilimler',
    publisher: 'Literatür Yayıncılık',
    year: 2021,
    isbn: '978-975-04-0518-4',
    barcode: 'DEM-38410',
    callNumber: '547 S65 2021',
    floorLocation: 'Merkez Kütüphane 1. Kat - Fen ve Mühendislik Salonu',
    shelfNumber: 'F-07 / Raf C',
    status: 'available',
    totalCopies: 3,
    availableCopies: 2,
    language: 'Türkçe',
    pages: 1150,
    description: 'Organik bileşiklerin yapıları, reaksiyon mekanizmaları, stereokimya ve spektroskopi ders kitabı.'
  },
  {
    id: 'k7-b14',
    title: 'İslam Felsefesi Tarihi',
    author: 'Prof. Dr. Macit Fahri',
    category: 'İlahiyat',
    publisher: 'İklim Yayınları',
    year: 2018,
    isbn: '978-975-7883-20-6',
    barcode: 'DEM-70321',
    callNumber: '181.07 F14 2018',
    floorLocation: 'Merkez Kütüphane 2. Kat - İlahiyat ve Felsefe Salonu',
    shelfNumber: 'I-09 / Raf D',
    status: 'available',
    totalCopies: 2,
    availableCopies: 1,
    language: 'Türkçe',
    pages: 416,
    description: 'Kindi, Farabi, İbn Sina, Gazali ve İbn Rüşd ekolleri ile İslam düşünce tarihinin sistematik analizi.'
  },
  {
    id: 'k7-b15',
    title: 'Kilis Yöresi Ağızları ve Folklorik Unsurları',
    author: 'Prof. Dr. Bilgehan Atsız Gökdağ',
    category: 'Kilis & Bölge',
    publisher: 'Kilis 7 Aralık Üniversitesi Yayınları',
    year: 2020,
    isbn: '978-605-69214-7-0',
    barcode: 'DEM-79244',
    callNumber: '398.0956 G65 2020',
    floorLocation: 'Merkez Kütüphane Zemin Kat - Kilis ve Yerel Tarih Kitaplığı',
    shelfNumber: 'K-03 / Raf A',
    status: 'available',
    totalCopies: 2,
    availableCopies: 2,
    language: 'Türkçe',
    pages: 294,
    description: 'Kilis ağzının ses ve sözlük özellikleri, yöresel deyimler, masallar, maniler ve halk kültürü derlemeleri.'
  },
  {
    id: 'k7-b16',
    title: 'Bilgisayar Ağları ve İnternet Protokolleri',
    author: 'Andrew S. Tanenbaum & David J. Wetherall',
    category: 'Mühendislik & Bilgisayar',
    publisher: 'Palme Yayınevi',
    year: 2021,
    isbn: '978-605-355-144-2',
    barcode: 'DEM-88192',
    callNumber: '004.6 T36 2021',
    floorLocation: 'Merkez Kütüphane 1. Kat - Fen ve Mühendislik Salonu',
    shelfNumber: 'M-05 / Raf B',
    status: 'borrowed',
    returnDate: formatTurkishDateOffset(13),
    totalCopies: 2,
    availableCopies: 0,
    language: 'Türkçe',
    pages: 820,
    description: 'OSI modeli, TCP/IP mimarisi, yönlendirme algoritmaları, ağ güvenliği ve modern kablosuz ağlar.'
  },
  {
    id: 'k7-b17',
    title: 'Hemşirelik Esasları ve Klinik Uygulama İlkeleri',
    author: 'Prof. Dr. Nuran Akdemir & Prof. Dr. Leman Birol',
    category: 'Sağlık & Tıp',
    publisher: 'Sistem Ofset / Palme',
    year: 2022,
    isbn: '978-975-8663-81-2',
    barcode: 'DEM-31085',
    callNumber: '610.73 A38 2022',
    floorLocation: 'Merkez Kütüphane 1. Kat - Tıp ve Sağlık Bilimleri Salonu',
    shelfNumber: 'T-02 / Raf C',
    status: 'available',
    totalCopies: 4,
    availableCopies: 3,
    language: 'Türkçe',
    pages: 940,
    description: 'Hasta bakımı, vital bulgular, ilaç uygulamaları, asepsi ve hasta güvenliği prensipleri.'
  },
  {
    id: 'k7-b18',
    title: 'Fizik (Fen ve Mühendislik İçin - Cilt 1: Mekanik)',
    author: 'Raymond A. Serway & John W. Jewett',
    category: 'Temel Bilimler',
    publisher: 'Palme Yayınevi',
    year: 2022,
    isbn: '978-605-355-001-8',
    barcode: 'DEM-24109',
    callNumber: '530 S47 2022',
    floorLocation: 'Merkez Kütüphane 1. Kat - Fen ve Mühendislik Salonu',
    shelfNumber: 'F-02 / Raf A',
    status: 'available',
    totalCopies: 5,
    availableCopies: 4,
    language: 'Türkçe',
    pages: 672,
    description: 'Newton mekaniği, energy korunumu, dairesel hareket, titreşimler ve dalga mekaniği.'
  }
];

export const FALLBACK_SPORTS = {
  facilities: [
    {
      id: 'sp-1',
      name: 'Sentetik Çim Halı Saha',
      specs: 'Standart ölçülerde, gece aydınlatmalı, tribünlü',
      hours: '10:00 – 23:00 (Haftanın 7 günü)',
      bookingUrl: 'https://rezervasyon.kilis.edu.tr/SporRezervasyon/Rezervasyon',
      info: 'Öğrenci ve personele uygun seans ücreti ile randevulu hizmet verir.'
    },
    {
      id: 'sp-2',
      name: 'Kapalı Spor Salonu',
      specs: 'FİBA standartlarında parke zemin, 1.000 seyirci kapasitesi',
      hours: '08:30 – 21:00',
      branches: ['Basketbol', 'Voleybol', 'Futsal', 'Hentbol', 'Badminton'],
      info: 'Öğrenci toplulukları ve fakülte turnuvaları için tahsis edilebilir.'
    },
    {
      id: 'sp-3',
      name: 'Fitness & Ağırlık Merkezi',
      specs: 'Profesyonel kardiyo ve ağırlık istasyonları, soyunma odaları',
      hours: 'Hafta içi: 09:00 – 20:00 (Kadın/Erkek seans saatleri mevcuttur)',
      info: 'Dönemlik veya aylık öğrenci aboneliği SKS üzerinden yapılır.'
    }
  ],
  reservationSteps: [
    '1. rezervasyon.kilis.edu.tr adresine gidin.',
    '2. Spor Alanı seçeneğinden Sentetik Halı Saha veya Salonu belirleyin.',
    '3. Uygun seans saatini ve müşteri grubunuzu (Öğrenci/Personel) seçin.',
    '4. İletişim bilgilerinizi girip SMS/E-posta onayını tamamlayın.'
  ],
  contactPhone: '0348 814 26 66 (Dahili: 5053)'
};

export const FALLBACK_HOTEL = {
  name: 'K7AÜ Uygulama Oteli (Sosyal Tesisler)',
  location: 'Merkez Kampüs Girişi, Kilis',
  phone: '0348 814 26 66',
  extension: '7000',
  website: 'https://kiyuotel.kilis.edu.tr',
  roomTypes: [
    { type: 'Standart Tek Kişilik Oda', features: 'Ortopedik yatak, 24 saat sıcak su, TV, Wi-Fi, klima, minibar, çalışma masası' },
    { type: 'Standart Çift Kişilik Oda (Twin/Double)', features: '2 ayrı tek kişilik veya 1 çift kişilik yatak, lüks banyo, gardırop' },
    { type: 'Süit Oda', features: 'Oturma grubu, geniş ferah salon, manzaralı balkon, özel çalışma köşesi' }
  ],
  services: [
    { name: 'Kahvaltı Servisi', hours: '07:30 – 10:00 (Açık büfe & zengin yöresel lezzetler)' },
    { name: 'Restoran & Kafeterya', hours: '12:00 – 21:30 (Öğle ve akşam alakart menü)' },
    { name: 'Toplantı ve Seminer Salonu', hours: 'Özel akademik ve kurumsal toplantılar için ses sistemli salon' }
  ],
  pricingNotes: 'Öğrenci velilerine ve kamu personeline indirimli tarife uygulanmaktadır.'
};

export const FALLBACK_IT_HELP = {
  eduroam: {
    title: 'Eduroam Wi-Fi Kurulum Kılavuzu',
    description: 'Dünya çapında binlerce üniversitede geçerli olan yüksek hızlı ücretsiz akademik internet ağı.',
    androidSteps: [
      '1. Ayarlar > Wi-Fi bölümünden "eduroam" ağını seçin.',
      '2. EAP Yöntemi: PEAP seçin.',
      '3. Aşama 2 Kimlik Doğrulaması: MSCHAPV2 seçin.',
      '4. CA Sertifikası: "Doğrulama Yapma" veya "Sistem Sertifikalarını Kullan" seçin.',
      '5. Çevrimiçi Sertifika Durumu: "Doğrulama Yapma".',
      '6. Alan Adı: "kilis.edu.tr" yazın.',
      '7. Kimlik (Kullanıcı Adı): "ogrencino@kilis.edu.tr" (Örn: 230101001@kilis.edu.tr).',
      '8. Şifre: Öğrenci e-posta / OBS parolanız.',
      '9. "Bağlan" butonuna dokunun.'
    ],
    iosSteps: [
      '1. Ayarlar > Wi-Fi menüsünden "eduroam" ağına dokunun.',
      '2. Kullanıcı Adı kısmına: "ogrencino@kilis.edu.tr" yazın.',
      '3. Parola kısmına: Öğrenci şifrenizi yazın.',
      '4. Sağ üstteki "Katıl"a basın.',
      '5. Ekrana gelen üniversite güvenlik sertifikası penceresinde sağ üstteki "Güven" butonuna dokunun.'
    ],
    windowsSteps: [
      'eduroam CAT (cat.eduroam.org) aracını indirip Kilis 7 Aralık Üniversitesi profilini kurarak otomatik bağlanabilirsiniz.'
    ]
  },
  emailPassword: {
    title: 'Öğrenci E-Posta & Parola İşlemleri',
    url: 'https://bilgiislem.kilis.edu.tr/tr/page/6470',
    steps: [
      'Üniversiteye yeni kayıt yaptıran her öğrenci için otomatik "@kilis.edu.tr" uzantılı e-posta adresi açılır.',
      'İlk parola genellikle T.C. Kimlik numaranızın ilk 6 hanesi veya OBS şifrenizle eşleşir.',
      'Parolanızı unuttuysanız bilgiislem.kilis.edu.tr üzerindeki "Parola Sıfırlama" portalından SMS doğrulaması ile yenileyebilirsiniz.'
    ]
  },
  softwareLicenses: [
    { name: 'Microsoft Office 365', info: 'Öğrenci e-postanızla Word, Excel, PowerPoint ve 1 TB OneDrive ücretsiz.' },
    { name: 'MATLAB & Simulink', info: 'Mühendislik ve fen öğrencileri için tam paket kampüs lisansı.' },
    { name: 'Autodesk Education', info: 'AutoCAD, Revit, 3ds Max öğrenci lisansları.' }
  ],
  supportPhone: '0348 814 26 66 (Dahili: 1313 - Bilgi İşlem Destek)'
};

export const FALLBACK_CAMPUS_MAP: CampusBuilding[] = [
  {
    id: 'cmp-1',
    name: 'Mühendislik - Mimarlık Fakültesi',
    campus: 'Merkez Kampüs',
    type: 'Fakülte',
    description: 'Bilgisayar, Elektrik-Elektronik, Makine ve İnşaat Mühendisliği bölümleri ve AR-GE laboratuvarları.',
    mapsUrl: 'https://maps.google.com/?q=36.73222216370497,37.10261165932252',
    coordinates: { lat: 36.73222216370497, lng: 37.10261165932252 }
  },
  {
    id: 'cmp-2',
    name: 'İktisadi ve İdari Bilimler Fakültesi (İİBF)',
    campus: 'Merkez Kampüs',
    type: 'Fakülte',
    description: 'İktisat, İşletme, Siyaset Bilimi ve Kamu Yönetimi, Uluslararası Ticaret ve Lojistik.',
    mapsUrl: 'https://maps.google.com/?q=36.73096822565002,37.102567044723585',
    coordinates: { lat: 36.73096822565002, lng: 37.102567044723585 }
  },
  {
    id: 'cmp-3',
    name: 'İnsan ve Toplum Bilimleri Fakültesi',
    campus: 'Merkez Kampüs',
    type: 'Fakülte',
    description: 'Tarih, Türk Dili ve Edebiyatı, Felsefe, Coğrafya ve Sosyoloji bölümleri.',
    mapsUrl: 'https://maps.google.com/?q=36.73004215012088,37.10122552321277',
    coordinates: { lat: 36.73004215012088, lng: 37.10122552321277 }
  },
  {
    id: 'cmp-4',
    name: 'İlahiyat Fakültesi',
    campus: 'Merkez Kampüs',
    type: 'Fakülte',
    description: 'Temel İslam Bilimleri, İslam Tarihi ve Sanatları, Konferans Salonu.',
    mapsUrl: 'https://maps.google.com/?q=36.731592874279485,37.10415929157923',
    coordinates: { lat: 36.731592874279485, lng: 37.10415929157923 }
  },
  {
    id: 'cmp-5',
    name: 'Fen Fakültesi',
    campus: 'Merkez Kampüs',
    type: 'Fakülte',
    description: 'Moleküler Biyoloji ve Genetik, Matematik, Kimya ve Fizik laboratuvarları.',
    mapsUrl: 'https://maps.google.com/?q=36.73196984054033,37.10232337488254',
    coordinates: { lat: 36.73196984054033, lng: 37.10232337488254 }
  },
  {
    id: 'cmp-6',
    name: 'Kilisli Muallim Rıfat Eğitim Fakültesi',
    campus: 'Merkez Kampüs',
    type: 'Fakülte',
    description: 'Sınıf Öğretmenliği, Türkçe Öğretmenliği, Okul Öncesi ve Rehberlik ve Psikolojik Danışmanlık (PDR).',
    mapsUrl: 'https://maps.google.com/?q=36.73006164302395,37.10032589696749',
    coordinates: { lat: 36.73006164302395, lng: 37.10032589696749 }
  },
  {
    id: 'cmp-7',
    name: 'Kilis Meslek Yüksekokulu (Merkez)',
    campus: 'Merkez Kampüs',
    type: 'Yüksekokul',
    description: 'Teknik ve sosyal ön lisans programları, uygulama atölyeleri ve teknik derslikler.',
    mapsUrl: 'https://maps.google.com/?q=36.729307689899805,37.099859331362495',
    coordinates: { lat: 36.729307689899805, lng: 37.099859331362495 }
  },
  {
    id: 'cmp-8',
    name: 'Kilis 7 Aralık Üniversitesi, Rektörlük Konferans Salonu',
    campus: 'Merkez Kampüs',
    type: 'Sosyal / İdari',
    description: 'Akademik törenler, sempozyumlar, paneller ve kültürel etkinlikler ana salonu.',
    mapsUrl: 'https://maps.google.com/?q=36.73056534712289,37.10319110732779',
    coordinates: { lat: 36.73056534712289, lng: 37.10319110732779 }
  },
  {
    id: 'cmp-9',
    name: 'Beden Eğitimi ve Spor Yüksekokulu',
    campus: 'Merkez Kampüs',
    type: 'Yüksekokul',
    description: 'Beden eğitimi öğretmenliği, antrenörlük ve spor yöneticiliği derslik ve spor alanları.',
    mapsUrl: 'https://maps.google.com/?q=36.732558443372646,37.1029427743028',
    coordinates: { lat: 36.732558443372646, lng: 37.1029427743028 }
  },
  {
    id: 'cmp-10',
    name: 'K7AÜ Alaeddin Yavaşca Devlet Konservatuvarı',
    campus: 'Merkez Kampüs',
    type: 'Sosyal / İdari',
    description: 'Türk Müziği, Müzikoloji, ses stüdyoları ve enstrüman çalışma odaları.',
    mapsUrl: 'https://maps.google.com/?q=36.73228479066196,37.10388348153342',
    coordinates: { lat: 36.73228479066196, lng: 37.10388348153342 }
  },
  {
    id: 'cmp-11',
    name: 'Rektörlük & İdari Bina',
    campus: 'Merkez Kampüs',
    type: 'Sosyal / İdari',
    description: 'Rektörlük Makamı, Genel Sekreterlik, Senato Salonu ve İdari Daire Başkanlıkları.',
    mapsUrl: 'https://maps.google.com/?q=36.730780,37.103724',
    coordinates: { lat: 36.730780, lng: 37.103724 }
  },
  {
    id: 'cmp-12',
    name: 'Öğrenci İşleri Daire Başkanlığı',
    campus: 'Merkez Kampüs',
    type: 'Sosyal / İdari',
    description: 'Kayıt kabul, transkript, öğrenci belgesi, mezuniyet ve harç işlemleri danışma merkezi.',
    mapsUrl: 'https://maps.google.com/?q=36.730705,37.103526',
    coordinates: { lat: 36.730705, lng: 37.103526 }
  },
  {
    id: 'cmp-13',
    name: 'Merkez Kütüphane & 7/24 Çalışma Salonu',
    campus: 'Merkez Kampüs',
    type: 'Kütüphane',
    description: 'Zengin basılı koleksiyon, sessiz çalışma alanları, grup etüt salonları ve kafeterya.',
    mapsUrl: 'https://maps.google.com/?q=36.73253528647811,37.10339306188092',
    coordinates: { lat: 36.73253528647811, lng: 37.10339306188092 }
  },
  {
    id: 'cmp-14',
    name: 'Merkezi Araştırma Laboratuvarı',
    campus: 'Merkez Kampüs',
    type: 'Sosyal / İdari',
    description: 'İleri teknoloji test, analiz, spektroskopi ve bilimsel araştırma cihazları merkezi.',
    mapsUrl: 'https://maps.google.com/?q=36.732935006649534,37.10342397752681',
    coordinates: { lat: 36.732935006649534, lng: 37.10342397752681 }
  },
  {
    id: 'cmp-15',
    name: 'Öğrenci Yemekhanesi & Mediko Sosyal',
    campus: 'Merkez Kampüs',
    type: 'Yemekhane',
    description: 'Ana tabldot yemekhane salonu (11:00–13:00), sağlık merkezi, doktor/hemşire odaları ve kulüp ofisleri.',
    mapsUrl: 'https://maps.google.com/?q=36.73137259795592,37.10212241396509',
    coordinates: { lat: 36.73137259795592, lng: 37.10212241396509 }
  },
  {
    id: 'cmp-16',
    name: 'Kapalı Spor Salonu & Halı Saha',
    campus: 'Merkez Kampüs',
    type: 'Spor & Sağlık',
    description: 'Sentetik çim saha, basketbol/voleybol salonu ve fitness merkezi.',
    mapsUrl: 'https://maps.google.com/?q=36.731726,37.100825',
    coordinates: { lat: 36.731726, lng: 37.100825 }
  },
  {
    id: 'cmp-17',
    name: 'K7AÜ Uygulama Oteli (Konukevi)',
    campus: 'Merkez Kampüs',
    type: 'Sosyal / İdari',
    description: 'Merkez kampüs ana giriş nizamiye yanı, konaklama odaları, restoran ve toplantı salonu.',
    mapsUrl: 'https://maps.google.com/?q=36.73131518920905,37.101994105767226',
    coordinates: { lat: 36.73131518920905, lng: 37.101994105767226 }
  },
  {
    id: 'cmp-18',
    name: 'Karataş Kampüsü (Sağlık & MYO)',
    campus: 'Karataş Kampüsü',
    type: 'Fakülte',
    description: 'Yusuf Şerefoğlu Sağlık Bilimleri Fakültesi, Sağlık Hizmetleri MYO, Sosyal Bilimler MYO.',
    mapsUrl: 'https://maps.google.com/?q=36.717616660986074,37.12284671473918',
    coordinates: { lat: 36.717616660986074, lng: 37.12284671473918 }
  },
  {
    id: 'cmp-21',
    name: 'Karataş Kampüsü Toplu Taşıma Durağı',
    campus: 'Karataş Kampüsü',
    type: 'Durak',
    description: 'Karataş yerleşkesi girişi şehir içi dolmuş ve belediye otobüsü durağı.',
    mapsUrl: 'https://maps.google.com/?q=36.71802,37.12255',
    coordinates: { lat: 36.71802, lng: 37.12255 }
  },
  {
    id: 'cmp-19',
    name: 'Mercidabık Kampüsü',
    campus: 'Mercidabık Kampüsü',
    type: 'Yüksekokul',
    description: 'Uygulamalı Bilimler Fakültesi, Turizm ve Otelcilik MYO derslikleri ve uygulama alanları.',
    mapsUrl: 'https://maps.google.com/?q=36.70652881295623,37.11826924623696',
    coordinates: { lat: 36.70652881295623, lng: 37.11826924623696 }
  },
  {
    id: 'cmp-22',
    name: 'Mercidabık Kampüsü Giriş Durağı',
    campus: 'Mercidabık Kampüsü',
    type: 'Durak',
    description: 'Mercidabık yerleşkesi önü dolmuş ve şehir içi ulaşım durağı.',
    mapsUrl: 'https://maps.google.com/?q=36.70698,37.11808',
    coordinates: { lat: 36.70698, lng: 37.11808 }
  },
  {
    id: 'cmp-23',
    name: 'İnciraltı Kafe',
    campus: 'Merkez Kampüs',
    type: 'Kafe',
    description: 'Merkez kampüs içerisinde öğrenci ve personel dinlenme, sıcak/soğuk içecek ve atıştırmalık kafe alanı.',
    mapsUrl: 'https://maps.google.com/?q=36.730107,37.102128',
    coordinates: { lat: 36.730107, lng: 37.102128 }
  },
  {
    id: 'cmp-24',
    name: 'Kilis 7 Aralık Üniversitesi Cami',
    campus: 'Merkez Kampüs',
    type: 'İbadethane',
    description: 'Merkez kampüs yerleşkesi içerisinde bulunan üniversite camisi ve ibadet alanı.',
    mapsUrl: 'https://maps.google.com/?q=36.732668,37.104920',
    coordinates: { lat: 36.732668, lng: 37.104920 }
  },
  {
    id: 'cmp-25',
    name: 'Kampüs Kafe',
    campus: 'Merkez Kampüs',
    type: 'Kafe',
    description: 'Merkez kampüs sosyal yaşam ve kahve buluşma noktası, oturma ve dinlenme alanları.',
    mapsUrl: 'https://maps.google.com/?q=36.729579,37.099950',
    coordinates: { lat: 36.729579, lng: 37.099950 }
  },
  {
    id: 'cmp-26',
    name: 'Yüzme Havuzu',
    campus: 'Merkez Kampüs',
    type: 'Spor & Sağlık',
    description: 'Üniversite yarı olimpik kapalı yüzme havuzu, öğrenci/personel seansları ve kurs tesisleri.',
    mapsUrl: 'https://maps.google.com/?q=36.732453,37.101098',
    coordinates: { lat: 36.732453, lng: 37.101098 }
  },
  {
    id: 'cmp-27',
    name: 'Kütüphane ve Kongre Merkezi',
    campus: 'Merkez Kampüs',
    type: 'Kütüphane',
    description: 'Merkez kütüphane çalışma salonları, kongre/konferans alanları ve akademik etkinlik merkezi.',
    mapsUrl: 'https://maps.google.com/?q=36.732221,37.103705',
    coordinates: { lat: 36.732221, lng: 37.103705 }
  },
  {
    id: 'cmp-28',
    name: 'Cemiyet Kafe',
    campus: 'Merkez Kampüs',
    type: 'Kafe',
    description: 'Merkez kampüs içerisinde öğrenci ve personel buluşma, kahve, içecek ve dinlenme kafe alanı.',
    mapsUrl: 'https://maps.google.com/?q=36.731328,37.104078',
    coordinates: { lat: 36.731328, lng: 37.104078 }
  }
];

// ================= TTL CACHING STRATEGY (Time-To-Live Önbellekleme) =================
export const CACHE_TTL = {
  ANNOUNCEMENTS: 3 * 60 * 1000,       // 3 dakika -> Anında ekrana basılır, arka planda güncellenir
  NEWS: 3 * 60 * 1000,                // 3 dakika -> Anında ekrana basılır, arka planda güncellenir
  EVENTS: 3 * 60 * 1000,              // 3 dakika -> Anında ekrana basılır, arka planda güncellenir
  DEPT_ANNOUNCEMENTS: 5 * 60 * 1000,  // 5 dakika -> Bölüm/fakülte sınav ve duyuru güncellemeleri
  DEPT_NEWS: 5 * 60 * 1000,           // 5 dakika -> Bölüm/fakülte haberleri önbelleği
  WEATHER: 10 * 60 * 1000,            // 10 dakika -> MGM Kilis İstasyonu hava durumu
  MENU: 24 * 60 * 60 * 1000,          // 24 saat -> Günlük menü önbellekten anında gelir
  CALENDAR: 14 * 24 * 60 * 60 * 1000, // 14 gün -> Akademik takvim
  BOLOGNA: 7 * 24 * 60 * 60 * 1000,   // 7 gün -> Bologna ders planları ve programları
  PHONEBOOK: 7 * 24 * 60 * 60 * 1000, // 7 gün -> Telefon rehberi
  STAFF: 7 * 24 * 60 * 60 * 1000,     // 7 gün -> Akademik personel rehberi
  FORMS: 14 * 24 * 60 * 60 * 1000,    // 14 gün -> Dilekçeler ve matbu formlar
  TRANSPORT: 30 * 24 * 60 * 60 * 1000,// 30 gün -> Ulaşım bilgileri
  LIBRARY: 30 * 24 * 60 * 60 * 1000,  // 30 gün -> Kütüphane rehberi
  SPORTS: 30 * 24 * 60 * 60 * 1000,   // 30 gün -> Spor tesisleri
  HOTEL: 30 * 24 * 60 * 60 * 1000,    // 30 gün -> Uygulama oteli
  MAP: 30 * 24 * 60 * 60 * 1000       // 30 gün -> Kampüs haritası & yerleşkeler
};

interface CacheEnvelope<T> {
  data: T;
  timestamp: number;
}

// Helper: safe local storage read with TTL validation
export function getStoredWithTTL<T>(key: string, ttlMs: number, fallback: T): { data: T; isFresh: boolean } {
  try {
    if (typeof window !== 'undefined') {
      const item = localStorage.getItem(key);
      if (item) {
        const parsed = JSON.parse(item);
        if (parsed && typeof parsed === 'object' && 'data' in parsed && 'timestamp' in parsed) {
          const isFresh = ttlMs === 0 ? false : (Date.now() - parsed.timestamp) < ttlMs;
          if (parsed.data && (Array.isArray(parsed.data) ? parsed.data.length > 0 : Object.keys(parsed.data).length > 0)) {
            return { data: parsed.data, isFresh };
          }
        } else if (parsed && (Array.isArray(parsed) ? parsed.length > 0 : Object.keys(parsed).length > 0)) {
          return { data: parsed, isFresh: false };
        }
      }
    }
  } catch (e) {
    // Ignore parse error
  }
  return { data: fallback, isFresh: false };
}

// Helper: safe direct offline cache retriever (unwraps both envelopes and raw data)
export function getCachedOrFallback<T>(key: string, fallback: T): T {
  try {
    if (typeof window !== 'undefined') {
      const item = localStorage.getItem(key);
      if (item) {
        const parsed = JSON.parse(item);
        const rawVal = parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed;
        if (Array.isArray(rawVal)) {
          const valid = rawVal.filter((entry) => entry && typeof entry === 'object');
          if (valid.length > 0) return valid as unknown as T;
        } else if (rawVal && typeof rawVal === 'object') {
          return rawVal as T;
        }
      }
    }
  } catch {}
  return fallback;
}

// Helper to check if a dataset is only generic static fallback
export function isGenericFallbackList(items: any[]): boolean {
  if (!Array.isArray(items) || items.length === 0) return true;
  return items.every(item => {
    if (!item) return true;
    const id = String(item.id || '');
    return id.startsWith('news-fb-') || id.startsWith('ann-fb-') || id.startsWith('ev-fb-') || id.startsWith('dept-fb-') || id.startsWith('menu-fb-');
  });
}

// Helper: safe local storage save with timestamp (preserves authentic live scraped data from being overwritten by static fallback)
export function setStoredWithTTL<T>(key: string, value: T): void {
  try {
    if (typeof window !== 'undefined' && value) {
      // If incoming value is purely a static fallback array, but localStorage already has authentic live scraped data, protect the live data!
      if (Array.isArray(value) && isGenericFallbackList(value)) {
        const existing = localStorage.getItem(key);
        if (existing) {
          try {
            const parsed = JSON.parse(existing);
            const existingData = parsed?.data || parsed;
            if (Array.isArray(existingData) && existingData.length > 0 && !isGenericFallbackList(existingData)) {
              // Retain authentic live scraped data in cache!
              return;
            }
          } catch {}
        }
      }

      const envelope: CacheEnvelope<T> = {
        data: value,
        timestamp: Date.now()
      };
      const serialized = JSON.stringify(envelope);
      // Never let a single oversized remote API cache exhaust localStorage quota needed by user settings
      if (serialized.length > 600_000) {
        return;
      }
      try {
        localStorage.setItem(key, serialized);
      } catch {
        // Evict only other dispensable k7_cached_* keys and retry once
        try {
          const otherCaches: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('k7_cached_') && k !== key) {
              otherCaches.push(k);
            }
          }
          for (const k of otherCaches) {
            localStorage.removeItem(k);
          }
          localStorage.setItem(key, serialized);
        } catch {
          // Skip caching this remote payload rather than filling quota
        }
      }
    }
  } catch (e) {
    // Ignore storage quota
  }
}

// Helper: safe local storage read (legacy fallback)
function getStored<T>(key: string, fallback: T): T {
  return getStoredWithTTL(key, Infinity, fallback).data;
}

// Helper: safe local storage save (legacy fallback)
function setStored(key: string, value: any): void {
  setStoredWithTTL(key, value);
}

function notifySyncSuccess(status: 'live' | 'cached' = 'live') {
  if (typeof window !== 'undefined') {
    const now = Date.now();
    if (status === 'live') {
      try {
        localStorage.setItem('k7_last_live_sync_time', String(now));
        localStorage.setItem('k7_sync_mode', 'live');
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('k7_sync_status_change', {
      detail: { status, time: now }
    }));
  }
}

// ================= API CALLS WITH INSTANT CACHE & RESILIENT FALLBACKS =================

export const getAnnouncements = async (force: boolean = false): Promise<Announcement[]> => {
  const cached = getStoredWithTTL<Announcement[]>('k7_cached_announcements', CACHE_TTL.ANNOUNCEMENTS, FALLBACK_ANNOUNCEMENTS);
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    return cached.data;
  }
  try {
    const response = await safeFetch(getApiUrl(`/api/announcements${force ? '?force=true' : ''}`));
    if (response.ok) {
      const data = await response.json();
      const isLive = response.headers.get('x-data-source') === 'live' || response.headers.get('x-is-live') === 'true';
      if (Array.isArray(data) && data.length > 0) {
        setStoredWithTTL('k7_cached_announcements', data);
        notifySyncSuccess(isLive ? 'live' : 'cached');
        return data;
      }
    }
  } catch (err) {
    console.warn("Duyurular canlı alınamadı, önbellek kullanılıyor:", err);
    notifySyncSuccess('cached');
  }
  return cached.data || FALLBACK_ANNOUNCEMENTS;
};

export const getNews = async (force: boolean = false): Promise<Announcement[]> => {
  const cached = getStoredWithTTL<Announcement[]>('k7_cached_news', CACHE_TTL.NEWS, FALLBACK_NEWS);
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    return cached.data;
  }
  try {
    const response = await safeFetch(getApiUrl(`/api/news${force ? '?force=true' : ''}`));
    if (response.ok) {
      const data = await response.json();
      const isLive = response.headers.get('x-data-source') === 'live' || response.headers.get('x-is-live') === 'true';
      if (Array.isArray(data) && data.length > 0) {
        setStoredWithTTL('k7_cached_news', data);
        notifySyncSuccess(isLive ? 'live' : 'cached');
        return data;
      }
    }
  } catch (err) {
    console.warn("Haberler canlı alınamadı, önbellek kullanılıyor:", err);
    notifySyncSuccess('cached');
  }
  return cached.data || FALLBACK_NEWS;
};

export const getDepartmentNews = async (
  deptUrl?: string,
  deptId?: string,
  facultyId?: string,
  force: boolean = false
): Promise<DepartmentNewsItem[]> => {
  const cacheKey = `k7_cached_dept_news_${deptId || deptUrl || facultyId || 'all'}`;
  const cached = getStoredWithTTL<DepartmentNewsItem[]>(cacheKey, CACHE_TTL.NEWS, []);
  
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    return cached.data;
  }

  try {
    const params = new URLSearchParams();
    if (deptUrl) params.append('deptUrl', deptUrl);
    if (deptId) params.append('deptId', deptId);
    if (facultyId) params.append('facultyId', facultyId);
    if (force) params.append('force', 'true');

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const response = await safeFetch(getApiUrl(`/api/department-news${queryStr}`));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        setStoredWithTTL(cacheKey, data);
        notifySyncSuccess('live');
        return data;
      }
    }
  } catch (err) {
    console.warn("Bölüm haberleri canlı alınamadı, önbellek kullanılıyor:", err);
    notifySyncSuccess('cached');
  }

  // Filter fallback data if specific department or faculty requested
  const { news: fallback } = await loadFallbackDeptData();
  if (deptId && deptId !== 'all') {
    const matched = fallback.filter(i => i.departmentId === deptId || i.id.includes(deptId));
    if (matched.length > 0) return matched;
  } else if (facultyId && facultyId !== 'all') {
    const matched = fallback.filter(i => i.facultyId === facultyId);
    if (matched.length > 0) return matched;
  }

  return (cached.data && cached.data.length > 0) ? cached.data : fallback;
};

export const getDepartmentAnnouncements = async (
  deptUrl?: string,
  deptId?: string,
  facultyId?: string,
  force: boolean = false
): Promise<DepartmentAnnouncementItem[]> => {
  const cacheKey = `k7_cached_dept_ann_${deptId || deptUrl || facultyId || 'all'}`;
  const cached = getStoredWithTTL<DepartmentAnnouncementItem[]>(cacheKey, CACHE_TTL.ANNOUNCEMENTS, []);
  
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    return cached.data;
  }

  const { announcements: fallback } = await loadFallbackDeptData();

  try {
    const params = new URLSearchParams();
    if (deptUrl) params.append('deptUrl', deptUrl);
    if (deptId) params.append('deptId', deptId);
    if (facultyId) params.append('facultyId', facultyId);
    if (force) params.append('force', 'true');

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const response = await safeFetch(getApiUrl(`/api/department-announcements${queryStr}`));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const mergedData = data.map((item: any) => {
          const fallbackMatch = fallback.find(
            f => (f.url && item.url && f.url === item.url) || (f.title && item.title && f.title.trim().toLowerCase() === item.title.trim().toLowerCase())
          );
          if (fallbackMatch && fallbackMatch.attachments && fallbackMatch.attachments.length > 0) {
            return {
              ...item,
              attachments: fallbackMatch.attachments
            };
          }
          return item;
        });
        setStoredWithTTL(cacheKey, mergedData);
        notifySyncSuccess('live');
        return mergedData;
      }
    }
  } catch (err) {
    console.warn("Bölüm duyuruları canlı alınamadı, önbellek kullanılıyor:", err);
    notifySyncSuccess('cached');
  }

  // Filter fallback data if specific department or faculty requested
  if (deptId && deptId !== 'all') {
    const matched = fallback.filter(i => (i.departmentId && i.departmentId === deptId) || i.id.includes(deptId));
    if (matched.length > 0) return matched;
  } else if (facultyId && facultyId !== 'all') {
    const matched = fallback.filter(i => i.facultyId === facultyId);
    if (matched.length > 0) return matched;
  }

  return (cached.data && cached.data.length > 0) ? cached.data : fallback;
};

export const getMenu = async (force: boolean = false): Promise<MenuItem[]> => {
  try {
    localStorage.removeItem('k7_cached_menu');
    localStorage.removeItem('k7_cached_menu_v1');
    localStorage.removeItem('k7_cached_menu_v2');
  } catch {}
  const cached = getStoredWithTTL<MenuItem[]>('k7_cached_menu_v6', CACHE_TTL.MENU, FALLBACK_MENU);
  // Uzun süreli değişmeyen menü sistemi: Önbellek tazeyse doğrudan önbellekten döner (sunucuyu yormaz)
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    return cached.data;
  }
  try {
    const response = await safeFetch(getApiUrl(`/api/menu${force ? '?force=true' : ''}`));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        setStoredWithTTL('k7_cached_menu_v6', data);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('k7_menu_updated', { detail: data }));
        }
        notifySyncSuccess('live');
        return data;
      }
    }
  } catch (err) {
    console.warn("Yemek menüsü canlı alınamadı, önbellek kullanılıyor:", err);
    notifySyncSuccess('cached');
  }
  return cached.data || FALLBACK_MENU;
};

export const getCalendarEvents = async (force: boolean = false): Promise<CalendarEvent[]> => {
  const activeUrl = getActiveCalendarUrl();
  const customUrl = getCustomCalendarUrl();
  const cachedMeta = getCachedCalendarSourceMeta();
  const cacheMatchesSource = !cachedMeta || cachedMeta === activeUrl;

  const cached = getStoredWithTTL<CalendarEvent[]>('k7_cached_calendar', CACHE_TTL.CALENDAR, []);
  if (!force && cached.isFresh && cached.data.length > 0 && cacheMatchesSource) {
    return cached.data;
  }
  try {
    const params = new URLSearchParams();
    if (force) params.set('force', 'true');
    if (customUrl) params.set('url', customUrl);
    const queryStr = params.toString() ? `?${params.toString()}` : '';

    const response = await safeFetch(getApiUrl(`/api/calendar${queryStr}`));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        setStoredWithTTL('k7_cached_calendar', data);
        setCachedCalendarSourceMeta(activeUrl);
        notifySyncSuccess('live');
        return data;
      }
    }
  } catch (err) {
    console.warn("Canlı takvim çekilemedi, yerleşik veriler kullanılıyor:", err);
    notifySyncSuccess('cached');
  }

  if (cached.data && cached.data.length > 0 && cacheMatchesSource) return cached.data;

  // Güvenli Yedek (Fallback)
  return FALLBACK_CALENDAR_ITEMS;
};

export interface CalendarSourceTestResult {
  success: boolean;
  url?: string;
  count?: number;
  terms?: string[];
  sample?: CalendarEvent[];
  events?: CalendarEvent[];
  error?: string;
}

export interface DiscoveredCalendarSource {
  title: string;
  url: string;
  isDefault: boolean;
}

export function applyVerifiedCalendarEvents(sourceUrl: string, events: CalendarEvent[]): void {
  if (!Array.isArray(events) || events.length === 0) return;
  setStoredWithTTL('k7_cached_calendar', events);
  setCachedCalendarSourceMeta(sourceUrl);
  notifySyncSuccess('live');
}

export async function testCalendarSourceUrl(url: string): Promise<CalendarSourceTestResult> {
  try {
    const response = await safeFetch(
      getApiUrl('/api/calendar/test'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      },
      0,
      20000
    );
    const data = await response.json().catch(() => ({}));
    if (response.ok && data?.success) {
      return data as CalendarSourceTestResult;
    }
    return {
      success: false,
      error: data?.error || 'Belirtilen sayfa doğrulanamadı veya takvim tablosu bulunamadı.'
    };
  } catch {
    return {
      success: false,
      error: 'Sunucuya bağlanırken bir hata oluştu. Lütfen bağlantınızı kontrol edip tekrar deneyin.'
    };
  }
}

export async function discoverCalendarSources(): Promise<DiscoveredCalendarSource[]> {
  const fallbackList: DiscoveredCalendarSource[] = [
    {
      title: 'Varsayılan Öğrenci İşleri Akademik Takvimi',
      url: DEFAULT_CALENDAR_SOURCE_URL,
      isDefault: true
    }
  ];
  try {
    const response = await safeFetch(getApiUrl('/api/calendar/discover'), {}, 0, 15000);
    if (response.ok) {
      const data = await response.json().catch(() => null);
      if (data?.success && Array.isArray(data.candidates) && data.candidates.length > 0) {
        return data.candidates as DiscoveredCalendarSource[];
      }
    }
  } catch {
    // Return default candidate on failure
  }
  return fallbackList;
}

const LUNAR_HOLIDAYS_BY_ACAD_START: Record<number, { ramazanStart: string; ramazanEnd: string; kurbanStart: string; kurbanEnd: string }> = {
  2026: { ramazanStart: '2027-03-09', ramazanEnd: '2027-03-11', kurbanStart: '2027-05-16', kurbanEnd: '2027-05-19' },
  2027: { ramazanStart: '2028-02-27', ramazanEnd: '2028-02-29', kurbanStart: '2028-05-05', kurbanEnd: '2028-05-08' },
  2028: { ramazanStart: '2029-02-15', ramazanEnd: '2029-02-17', kurbanStart: '2029-04-24', kurbanEnd: '2029-04-27' },
  2029: { ramazanStart: '2030-02-04', ramazanEnd: '2030-02-06', kurbanStart: '2030-04-13', kurbanEnd: '2030-04-16' },
  2030: { ramazanStart: '2031-01-24', ramazanEnd: '2031-01-26', kurbanStart: '2031-04-02', kurbanEnd: '2031-04-05' },
};

const ACTIVE_LUNAR_HOLIDAYS = LUNAR_HOLIDAYS_BY_ACAD_START[ACTIVE_ACAD_START];

export const FALLBACK_CALENDAR_ITEMS: CalendarEvent[] = [
  // GÜZ YARIYILI
  { id: 'g1', title: 'Özel Öğrenci Giden/Gelen Başvurusu İçin Son Gün', date: `${ACTIVE_ACAD_START}-08-14`, term: 'Güz Yarıyılı', type: 'registration' },
  { id: 'g2', title: 'Ders Muafiyetleri İle İlgili Dekanlık/Müdürlüğe Başvuru İçin Son Gün', date: `${ACTIVE_ACAD_START}-08-28`, term: 'Güz Yarıyılı', type: 'registration' },
  { id: 'g3', title: 'Çift Anadal / Yandal Başvuruları', date: `${ACTIVE_ACAD_START}-08-24`, endDate: `${ACTIVE_ACAD_START}-08-28`, term: 'Güz Yarıyılı', type: 'registration' },
  { id: 'g4', title: 'Katkı Payı ve Öğrenim Ücreti Yatırma / Kayıt Yenileme ve Ders Kayıtları', date: `${ACTIVE_ACAD_START}-09-07`, endDate: `${ACTIVE_ACAD_START}-09-11`, term: 'Güz Yarıyılı', type: 'registration' },
  { id: 'g5', title: 'Ders Ekleme-Bırakma ve Danışman Onayı', date: `${ACTIVE_ACAD_START}-09-07`, endDate: `${ACTIVE_ACAD_START}-09-15`, term: 'Güz Yarıyılı', type: 'registration' },
  { id: 'g6', title: 'İlahiyat Fakültesi Hazırlık Sınıfı Muafiyet Sınavı', date: `${ACTIVE_ACAD_START}-09-14`, term: 'Güz Yarıyılı', type: 'exam' },
  { id: 'g7', title: 'Yabancı Dil Muafiyeti İçin Yeterlilik Sınavı', date: `${ACTIVE_ACAD_START}-09-16`, term: 'Güz Yarıyılı', type: 'exam' },
  { id: 'g8', title: 'Güz Yarıyılı Derslerinin Başlaması ve Sona Ermesi', date: `${ACTIVE_ACAD_START}-09-14`, endDate: `${ACTIVE_ACAD_START}-12-25`, term: 'Güz Yarıyılı', type: 'other' },
  { id: 'g9', title: 'Güz Yarıyılı Ara Sınavları (Vize)', date: `${ACTIVE_ACAD_START}-10-31`, endDate: `${ACTIVE_ACAD_START}-11-08`, term: 'Güz Yarıyılı', type: 'exam' },
  { id: 'g10', title: 'Yarıyıl Sonu Sınavları (Final)', date: `${ACTIVE_ACAD_START}-12-26`, endDate: `${ACTIVE_ACAD_END}-01-03`, term: 'Güz Yarıyılı', type: 'exam' },
  { id: 'g11', title: 'Bütünleme Sınavları', date: `${ACTIVE_ACAD_END}-01-11`, endDate: `${ACTIVE_ACAD_END}-01-15`, term: 'Güz Yarıyılı', type: 'exam' },

  // BAHAR YARIYILI
  { id: 'b1', title: 'Özel Öğrenci Giden/Gelen Başvurusu İçin Son Gün', date: `${ACTIVE_ACAD_END}-01-02`, term: 'Bahar Yarıyılı', type: 'registration' },
  { id: 'b2', title: 'Çift Anadal / Yandal Başvuruları', date: `${ACTIVE_ACAD_END}-01-19`, endDate: `${ACTIVE_ACAD_END}-01-21`, term: 'Bahar Yarıyılı', type: 'registration' },
  { id: 'b3', title: 'Katkı Payı ve Öğrenim Ücreti Yatırma / Kayıt Yenileme ve Ders Kayıtları', date: `${ACTIVE_ACAD_END}-02-08`, endDate: `${ACTIVE_ACAD_END}-02-12`, term: 'Bahar Yarıyılı', type: 'registration' },
  { id: 'b4', title: 'Ders Ekleme-Bırakma ve Danışman Onayı', date: `${ACTIVE_ACAD_END}-02-08`, endDate: `${ACTIVE_ACAD_END}-02-16`, term: 'Bahar Yarıyılı', type: 'registration' },
  { id: 'b5', title: 'Bahar Yarıyılı Derslerinin Başlaması ve Sona Ermesi', date: `${ACTIVE_ACAD_END}-02-15`, endDate: `${ACTIVE_ACAD_END}-06-11`, term: 'Bahar Yarıyılı', type: 'other' },
  { id: 'b6', title: 'Bahar Yarıyılı Ara Sınavları (Vize)', date: `${ACTIVE_ACAD_END}-04-10`, endDate: `${ACTIVE_ACAD_END}-04-18`, term: 'Bahar Yarıyılı', type: 'exam' },
  { id: 'b7', title: 'Yarıyıl Sonu Sınavları (Final)', date: `${ACTIVE_ACAD_END}-06-12`, endDate: `${ACTIVE_ACAD_END}-06-20`, term: 'Bahar Yarıyılı', type: 'exam' },
  { id: 'b8', title: 'Bütünleme Sınavları', date: `${ACTIVE_ACAD_END}-06-24`, endDate: `${ACTIVE_ACAD_END}-06-27`, term: 'Bahar Yarıyılı', type: 'exam' },
  { id: 'b9', title: 'Yaz Stajı', date: `${ACTIVE_ACAD_END}-06-28`, endDate: `${ACTIVE_ACAD_END}-08-27`, term: 'Bahar Yarıyılı', type: 'other' },

  // RESMİ TATİLLER
  { id: 't1', title: 'Cumhuriyet Bayramı', date: `${ACTIVE_ACAD_START}-10-29`, term: 'Resmi Tatiller', type: 'holiday' },
  { id: 't2', title: 'Yılbaşı Tatili', date: `${ACTIVE_ACAD_END}-01-01`, term: 'Resmi Tatiller', type: 'holiday' },
  ...(ACTIVE_LUNAR_HOLIDAYS
    ? [
        { id: 't3', title: 'Ramazan Bayramı', date: ACTIVE_LUNAR_HOLIDAYS.ramazanStart, endDate: ACTIVE_LUNAR_HOLIDAYS.ramazanEnd, term: 'Resmi Tatiller', type: 'holiday' as const },
      ]
    : []),
  { id: 't4', title: 'Ulusal Egemenlik ve Çocuk Bayramı', date: `${ACTIVE_ACAD_END}-04-23`, term: 'Resmi Tatiller', type: 'holiday' },
  { id: 't5', title: 'Emek ve Dayanışma Günü', date: `${ACTIVE_ACAD_END}-05-01`, term: 'Resmi Tatiller', type: 'holiday' },
  { id: 't6', title: 'Atatürk’ü Anma, Gençlik ve Spor Bayramı', date: `${ACTIVE_ACAD_END}-05-19`, term: 'Resmi Tatiller', type: 'holiday' },
  ...(ACTIVE_LUNAR_HOLIDAYS
    ? [
        { id: 't7', title: 'Kurban Bayramı', date: ACTIVE_LUNAR_HOLIDAYS.kurbanStart, endDate: ACTIVE_LUNAR_HOLIDAYS.kurbanEnd, term: 'Resmi Tatiller', type: 'holiday' as const },
      ]
    : []),
  { id: 't8', title: 'Demokrasi ve Milli Birlik Günü', date: `${ACTIVE_ACAD_END}-07-15`, term: 'Resmi Tatiller', type: 'holiday' },
  { id: 't9', title: 'Zafer Bayramı', date: `${ACTIVE_ACAD_END}-08-30`, term: 'Resmi Tatiller', type: 'holiday' },
];

export const getPhonebook = async (query: string = ''): Promise<PhonebookEntry[]> => {
  try {
    const url = getApiUrl(`/api/phonebook${query ? `?search=${encodeURIComponent(query)}` : ''}`);
    const response = await safeFetch(url);
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        if (!query) setStored('k7_cached_phonebook', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Telefon rehberi canlı alınamadı, yerleşik rehber kullanılıyor:", err);
  }
  
  const base = getStored('k7_cached_phonebook', FALLBACK_PHONEBOOK);
  if (!query) return base;
  const q = query.toLowerCase();
  return base.filter(p => p.name.toLowerCase().includes(q) || p.department.toLowerCase().includes(q) || p.extension.includes(q));
};

export const getPhoneDirectory = async (
  query: string = '',
  category: string = 'all',
  unitId: string = ''
): Promise<DirectoryUnit[]> => {
  const cacheKey = 'k7_cached_phone_directory_v2';
  try {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (category && category !== 'all') params.append('category', category);
    if (unitId) params.append('unitId', unitId);

    const url = getApiUrl(`/api/phone-directory${params.toString() ? `?${params.toString()}` : ''}`);
    const res = await safeFetch(url);
    if (res.ok) {
      const json = await res.json();
      if (json && json.success && Array.isArray(json.data) && json.data.length > 0) {
        if (!query && (!category || category === 'all') && !unitId) {
          setStoredWithTTL(cacheKey, json.data);
        }
        return json.data;
      }
    }
  } catch (err) {
    console.warn('Telefon rehberi canlı alınamadı, yerleşik veriler kullanılıyor:', err);
  }

  const cached = getStoredWithTTL<DirectoryUnit[]>(cacheKey, 14 * 24 * 60 * 60 * 1000, []);
  let list = cached.data && cached.data.length > 0 ? cached.data : await loadFallbackPhoneDirectory();

  if (category && category !== 'all') {
    list = list.filter(u => u.category.toLowerCase() === category.toLowerCase());
  }

  if (unitId) {
    list = list.filter(u => u.id === unitId);
  }

  if (query) {
    const q = query.toLowerCase().trim();
    list = list.map(unit => {
      const matchesUnit = unit.name.toLowerCase().includes(q);
      const filteredSections = unit.sections.map(sec => {
        const matchesSec = sec.fullHeader.toLowerCase().includes(q) || sec.title.toLowerCase().includes(q);
        const filteredContacts = sec.contacts.filter(c => {
          return (
            c.name.toLowerCase().includes(q) ||
            (c.title && c.title.toLowerCase().includes(q)) ||
            (c.role && c.role.toLowerCase().includes(q)) ||
            (c.extension && c.extension.includes(q)) ||
            (c.email && c.email.toLowerCase().includes(q)) ||
            (c.phone && c.phone.includes(q))
          );
        });
        if (matchesSec) return sec;
        if (filteredContacts.length > 0) return { ...sec, contacts: filteredContacts };
        return null;
      }).filter(Boolean) as typeof unit.sections;

      if (matchesUnit) return unit;
      if (filteredSections.length > 0) return { ...unit, sections: filteredSections };
      return null;
    }).filter(Boolean) as DirectoryUnit[];
  }

  return list;
};

export const syncPhoneDirectoryUnit = async (unitId: string, force: boolean = false): Promise<{ success: boolean; count?: number; message?: string }> => {
  const lastSyncKey = `k7_unit_last_sync_${unitId}`;
  if (typeof window !== 'undefined' && !force) {
    const lastTime = Number(localStorage.getItem(lastSyncKey) || 0);
    if (Date.now() - lastTime < CACHE_TTL.PHONEBOOK) {
      return { success: true, message: 'Önbellek güncel' };
    }
  }
  try {
    const url = getApiUrl(`/api/phone-directory/sync?unitId=${encodeURIComponent(unitId)}${force ? '&force=true' : ''}`);
    const res = await safeFetch(url);
    if (res.ok) {
      const json = await res.json();
      if (typeof window !== 'undefined') {
        localStorage.setItem(lastSyncKey, Date.now().toString());
      }
      return json;
    }
  } catch (err: any) {
    console.warn('Telefon rehberi senkron hatası:', err);
  }
  return { success: false, message: 'Bağlantı kurulamadı' };
};

export const getStaff = async (
  faculty?: string,
  department?: string,
  query?: string,
  category?: string,
  force: boolean = false
): Promise<AcademicStaffMember[]> => {
  const cacheKey = `k7_cached_staff_${faculty || 'all'}_${department || 'all'}_${category || 'all'}_${query || ''}`;
  const cached = getStoredWithTTL<AcademicStaffMember[]>(cacheKey, CACHE_TTL.STAFF, []);
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    return cached.data;
  }

  try {
    const params = new URLSearchParams();
    if (faculty && faculty !== 'all') params.append('faculty', faculty);
    if (department && department !== 'all' && department !== 'Tümü') params.append('department', department);
    if (category && category !== 'all') params.append('category', category);
    if (query) params.append('q', query);

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const response = await safeFetch(getApiUrl(`/api/staff${queryStr}`));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        setStoredWithTTL(cacheKey, data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Personel listesi canlı alınamadı, yerleşik veri kullanılıyor:", err);
  }

  if (cached.data && cached.data.length > 0) {
    return cached.data;
  }

  let list = await loadFallbackStaff();
  if (category && category !== 'all') {
    list = list.filter(s => s.unitCategory === category);
  }
  if (faculty && faculty !== 'all') {
    list = list.filter(s => s.facultyId.toLowerCase() === faculty.toLowerCase());
  }
  if (department && department !== 'all' && department !== 'Tümü') {
    list = list.filter(s => s.department.toLowerCase().includes(department.toLowerCase()));
  }
  if (query) {
    const qLower = query.toLowerCase().trim();
    list = list.filter(s => 
      s.fullName.toLowerCase().includes(qLower) ||
      s.title.toLowerCase().includes(qLower) ||
      s.role.toLowerCase().includes(qLower) ||
      s.department.toLowerCase().includes(qLower) ||
      s.facultyName.toLowerCase().includes(qLower) ||
      s.email.toLowerCase().includes(qLower)
    );
  }
  return list;
};

export interface StaffSyncResult {
  success: boolean;
  facultyId?: string;
  facultyName?: string;
  count: number;
  lastSyncTime: number;
  data?: AcademicStaffMember[];
}

export const syncStaff = async (facultyId: string = 'all', force: boolean = false): Promise<StaffSyncResult> => {
  const cacheKey = `k7_cached_staff_${facultyId}`;
  const cached = getStoredWithTTL<AcademicStaffMember[]>(cacheKey, CACHE_TTL.STAFF, []);
  
  // If not forcing, and cache is fresh, return cached result immediately (sunucu koruması)
  if (!force && cached.isFresh && cached.data && cached.data.length > 0) {
    const savedSync = typeof window !== 'undefined' ? Number(localStorage.getItem('k7_staff_last_sync_' + facultyId) || Date.now()) : Date.now();
    return {
      success: true,
      facultyId,
      count: cached.data.length,
      lastSyncTime: savedSync,
      data: cached.data
    };
  }

  try {
    const url = getApiUrl(`/api/staff/sync?faculty=${encodeURIComponent(facultyId)}${force ? '&force=true' : ''}`);
    const response = await safeFetch(url);
    if (response.ok) {
      const res = await response.json();
      if (res && res.success) {
        if (typeof window !== 'undefined') {
          const now = res.lastSyncTime || Date.now();
          localStorage.setItem('k7_staff_last_sync_' + facultyId, now.toString());
          localStorage.setItem('k7_staff_last_sync_all', now.toString());
          if (res.data && res.data.length > 0) {
            setStoredWithTTL(cacheKey, res.data);
          }
        }
        notifySyncSuccess('live');
        return res;
      }
    }
  } catch (err) {
    console.warn('Personel senkronizasyon hatası:', err);
  }

  if (cached.data && cached.data.length > 0) {
    return {
      success: true,
      facultyId,
      count: cached.data.length,
      lastSyncTime: Date.now(),
      data: cached.data
    };
  }

  return {
    success: false,
    count: 0,
    lastSyncTime: Date.now()
  };
};

export const formatStaffSyncDate = (timestamp?: number | null): string => {
  if (!timestamp) return 'Bugün, ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const d = new Date(timestamp);
  const now = new Date();
  const isToday = d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  const timeStr = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  if (isToday) {
    return `Bugün, ${timeStr}`;
  }
  const dateStr = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
  return `${dateStr}, ${timeStr}`;
};

export const getEvents = async (force: boolean = false): Promise<CampusEvent[]> => {
  const normalize = (items: CampusEvent[]) => {
    const list = items.map((e) => {
      let rawDate = (e.date || '').replace(/^Duyuru\s*Tarihi\s*:\s*/i, '').trim();
      const dateMatch = rawDate.match(/(\d{1,2}\s+[A-Za-zÇĞİÖŞÜçğıöşü]+\s+\d{4})/i) || rawDate.match(/(\d{1,2}[./-]\d{1,2}[./-]\d{4})/);
      let cleanDate = dateMatch ? dateMatch[1] : (rawDate || '');
      return {
        ...e,
        date: cleanDate,
        location: e.location || 'Konum için bilgi afişini referans alın.'
      };
    });
    // Sort chronologically descending (newest first)
    return list.sort((a, b) => parseDateToTimestamp(b.date) - parseDateToTimestamp(a.date));
  };

  try {
    if (typeof window !== 'undefined') {
      ['k7_cached_events', 'k7_cached_events_v1', 'k7_cached_events_v2', 'k7_cached_events_v3', 'k7_cached_events_v4', 'k7_cached_events_v5'].forEach((k) => {
        try { localStorage.removeItem(k); } catch {}
      });
    }
    const response = await safeFetch(getApiUrl(`/api/events${force ? '?force=true' : ''}`));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const normalized = normalize(data);
        setStored('k7_cached_events_v6', normalized);
        notifySyncSuccess('live');
        return normalized;
      }
    }
  } catch (err) {
    console.warn("Etkinlikler canlı alınamadı, önbellek kullanılıyor:", err);
    notifySyncSuccess('cached');
  }
  return normalize(getStored('k7_cached_events_v6', FALLBACK_EVENTS));
};

export const getForms = async (
  source?: string,
  faculty?: string,
  department?: string,
  category?: string,
  q?: string,
  force: boolean = false
): Promise<CampusForm[]> => {
  const REQUIRED_FACULTIES = ['fen', 'gsf', 'iibf', 'ilahiyat', 'iletisim', 'itbf', 'egitim', 'mmf', 'spor', 'ubf', 'sbf', 'ziraat'];
  const isValidFormList = (list: any): list is CampusForm[] => {
    if (!Array.isArray(list) || list.length < 150) return false;
    return REQUIRED_FACULTIES.every(fac => list.some(item => item && item.faculty === fac));
  };

  // Clean old invalid caches
  try {
    ['k7_cached_forms', 'k7_cached_forms_v1', 'k7_cached_forms_v2', 'k7_cached_forms_v3', 'k7_cached_forms_v4'].forEach(k => {
      localStorage.removeItem(k);
    });
  } catch {}

  const isGeneral = !source && !faculty && !category && !q;
  if (isGeneral && !force) {
    const cachedObj = getStoredWithTTL<CampusForm[]>('k7_cached_forms_v5', CACHE_TTL.FORMS, []);
    if (cachedObj.isFresh && isValidFormList(cachedObj.data)) {
      return cachedObj.data;
    }
  }

  try {
    const params = new URLSearchParams();
    if (source && source !== 'all') params.append('source', source);
    if (faculty && faculty !== 'all' && faculty !== 'Tümü') params.append('faculty', faculty);
    if (category && category !== 'all' && category !== 'Tümü') params.append('category', category);
    if (q) params.append('q', q);
    if (force) params.append('force', 'true');

    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const response = await safeFetch(getApiUrl(`/api/forms${queryStr}`));
    if (response.ok) {
      const data = await response.json();
      if (isValidFormList(data)) {
        if (isGeneral) {
          setStoredWithTTL('k7_cached_forms_v5', data);
        }
        return data;
      }
    }
  } catch (err) {
    console.warn("Matbu formlar canlı alınamadı, yerleşik formlar kullanılıyor:", err);
  }
  
  let cached = getStoredWithTTL<CampusForm[]>('k7_cached_forms_v5', CACHE_TTL.FORMS, []).data;
  if (!isValidFormList(cached)) {
    cached = await loadFallbackForms();
  }

  let fallback = cached;
  if (source && source !== 'all') {
    if (source === 'ogrenciisleri') fallback = fallback.filter(f => f.source === 'ogrenciisleri.kilis.edu.tr');
    else if (source === 'kilis') fallback = fallback.filter(f => f.source === 'kilis.edu.tr');
    else if (source === 'faculty') fallback = fallback.filter(f => f.source === 'faculty');
  }
  if (faculty && faculty !== 'all' && faculty !== 'Tümü') {
    fallback = fallback.filter(f => f.faculty && f.faculty.toLowerCase() === faculty.toLowerCase());
  }
  if (category && category !== 'all' && category !== 'Tümü') {
    fallback = fallback.filter(f => f.category && f.category.toLowerCase().includes(category.toLowerCase()));
  }
  if (q) {
    const qLower = q.toLowerCase();
    fallback = fallback.filter(f => 
      f.title.toLowerCase().includes(qLower) || 
      (f.description || '').toLowerCase().includes(qLower) ||
      (f.sourceName || '').toLowerCase().includes(qLower) ||
      (f.category || '').toLowerCase().includes(qLower)
    );
  }
  return fallback;
};

export const getTransportInfo = async (): Promise<any> => {
  try {
    const response = await safeFetch(getApiUrl('/api/transport'));
    if (response.ok) {
      const data = await response.json();
      if (data && data.cityRoutes && data.cityRoutes.length > 0) {
        setStored('k7_cached_transport', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Ulaşım bilgisi canlı alınamadı, yerleşik rehber kullanılıyor:", err);
  }
  return getStored('k7_cached_transport', FALLBACK_TRANSPORT);
};

export const getLibraryInfo = async (): Promise<any> => {
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('k7_cached_library');
    }
    const response = await safeFetch(getApiUrl('/api/library'));
    if (response.ok) {
      const data = await response.json();
      if (data && data.name && data.procedures) {
        setStoredWithTTL('k7_cached_library_v2', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Kütüphane bilgisi canlı alınamadı, yerleşik bilgiler kullanılıyor:", err);
  }
  const cached = getStoredWithTTL<any>('k7_cached_library_v2', CACHE_TTL.LIBRARY, FALLBACK_LIBRARY);
  return (cached.data && cached.data.procedures) ? cached.data : FALLBACK_LIBRARY;
};

export const searchLibraryBooks = async (
  query = '',
  category = 'all',
  status = 'all'
): Promise<{ total: number; books: LibraryBook[] }> => {
  try {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (category && category !== 'all' && category !== 'Tümü') params.append('category', category);
    if (status && status !== 'all') params.append('status', status);

    const response = await safeFetch(getApiUrl(`/api/library/search?${params.toString()}`));
    if (response.ok) {
      const data = await response.json();
      if (data && Array.isArray(data.books)) {
        return { total: data.total ?? data.books.length, books: data.books };
      }
    }
  } catch (err) {
    console.warn("Kütüphane katalog araması canlı API üzerinden alınamadı, yerel arama yapılıyor:", err);
  }

  // Fallback client-side search
  let results = [...FALLBACK_LIBRARY_BOOKS];
  if (category && category !== 'all' && category !== 'Tümü') {
    results = results.filter((b) => b.category.toLowerCase().includes(category.toLowerCase()));
  }
  if (status === 'available') {
    results = results.filter((b) => b.status === 'available');
  } else if (status === 'borrowed') {
    results = results.filter((b) => b.status === 'borrowed');
  }
  if (query.trim()) {
    const q = query.toLowerCase().trim();
    results = results.filter((b) =>
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.callNumber.toLowerCase().includes(q) ||
      b.barcode.toLowerCase().includes(q) ||
      b.isbn.toLowerCase().includes(q) ||
      b.floorLocation.toLowerCase().includes(q) ||
      (b.description && b.description.toLowerCase().includes(q))
    );
  }
  return { total: results.length, books: results };
};

export const getSportsInfo = async (): Promise<any> => {
  try {
    const response = await safeFetch(getApiUrl('/api/sports'));
    if (response.ok) {
      const data = await response.json();
      if (data && data.facilities && data.facilities.length > 0) {
        setStored('k7_cached_sports', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Spor tesisleri bilgisi canlı alınamadı, yerleşik bilgiler kullanılıyor:", err);
  }
  return getStored('k7_cached_sports', FALLBACK_SPORTS);
};

export const getHotelInfo = async (): Promise<any> => {
  try {
    const response = await safeFetch(getApiUrl('/api/hotel'));
    if (response.ok) {
      const data = await response.json();
      if (data && data.name) {
        setStored('k7_cached_hotel', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Uygulama oteli canlı alınamadı, yerleşik bilgiler kullanılıyor:", err);
  }
  return getStored('k7_cached_hotel', FALLBACK_HOTEL);
};

export const getItHelpInfo = async (): Promise<any> => {
  try {
    const response = await safeFetch(getApiUrl('/api/it-help'));
    if (response.ok) {
      const data = await response.json();
      if (data && data.eduroam) {
        setStored('k7_cached_ithelp', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Bilgi işlem rehberi canlı alınamadı, yerleşik rehber kullanılıyor:", err);
  }
  return getStored('k7_cached_ithelp', FALLBACK_IT_HELP);
};

export const getCampusMapLocations = async (): Promise<CampusBuilding[]> => {
  try {
    // Clean old outdated map cache
    if (typeof window !== 'undefined') {
      localStorage.removeItem('k7_cached_campusmap');
      localStorage.removeItem('k7_cached_campusmap_v2');
      localStorage.removeItem('k7_cached_campusmap_v3');
      localStorage.removeItem('k7_cached_campusmap_v4');
      localStorage.removeItem('k7_cached_campusmap_v5');
      localStorage.removeItem('k7_cached_campusmap_v6');
      localStorage.removeItem('k7_cached_campusmap_v7');
    }
    const response = await safeFetch(getApiUrl('/api/campus-map'));
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length >= 27) {
        setStoredWithTTL('k7_cached_campusmap_v8', data);
        return data;
      }
    }
  } catch (err) {
    console.warn("Kampüs haritası canlı alınamadı, yerleşik veriler kullanılıyor:", err);
  }
  const cached = getStoredWithTTL<CampusBuilding[]>('k7_cached_campusmap_v8', CACHE_TTL.MAP, FALLBACK_CAMPUS_MAP);
  return (cached.data && cached.data.length >= 27) ? cached.data : FALLBACK_CAMPUS_MAP;
};
