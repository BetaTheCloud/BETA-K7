export type DioramaOccasionId =
  | 'none'
  | 'exam_week'
  | 'kilis_7_aralik'
  | 'national_holiday'
  | 'graduation'
  | 'new_year';

export interface DioramaOccasionInfo {
  id: DioramaOccasionId;
  label: string;
  isExamWeek: boolean;
  hasFireworks: boolean;
  fireworkColors: string[];
}

const DEFAULT_FIREWORK_COLORS = ['#fbbf24', '#f43f5e', '#38bdf8', '#fde68a', '#ffffff'];
const KILIS_FIREWORK_COLORS = ['#e11d48', '#fbbf24', '#fda4af', '#fef08a', '#ffffff'];
const NATIONAL_FIREWORK_COLORS = ['#ef4444', '#ffffff', '#fbbf24', '#fca5a5'];
const GRADUATION_FIREWORK_COLORS = ['#fbbf24', '#fde047', '#e11d48', '#ffffff'];

function getTurkeyDateParts(now: Date = new Date()): { month: number; day: number; year: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      return { year, month, day };
    }
  } catch {}
  const tr = new Date(now.getTime() + 3 * 3600 * 1000);
  return {
    year: tr.getUTCFullYear(),
    month: tr.getUTCMonth() + 1,
    day: tr.getUTCDate(),
  };
}

function parseTurkishDateRange(str: string): { start: Date; end: Date } | null {
  // Matches DD.MM.YYYY or YYYY-MM-DD inside calendar items
  const dmy = str.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/g);
  if (dmy && dmy.length > 0) {
    const toDate = (s: string) => {
      const [d, m, y] = s.split('.').map(Number);
      return new Date(Date.UTC(y, m - 1, d));
    };
    const start = toDate(dmy[0]);
    const end = dmy.length > 1 ? toDate(dmy[1]) : new Date(start.getTime() + 86400000);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      return { start, end };
    }
  }
  const iso = str.match(/(\d{4})-(\d{2})-(\d{2})/g);
  if (iso && iso.length > 0) {
    const start = new Date(`${iso[0]}T00:00:00Z`);
    const end = iso.length > 1 ? new Date(`${iso[1]}T23:59:59Z`) : new Date(start.getTime() + 86400000);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
      return { start, end };
    }
  }
  return null;
}

function detectExamWeekFromCalendar(todayUtcMs: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem('k7_cached_calendar');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : [];
    const examKeyword = /(ara\s*s[ıi]nav|vize|y[ıi]l\s*sonu|yar[ıi]y[ıi]l\s*sonu|final|b[üu]t[üu]nleme|s[ıi]nav\s*haftas[ıi])/i;

    for (const item of list) {
      const title = String(item?.title || item?.event || item?.name || '');
      if (!examKeyword.test(title)) continue;
      const dateField = String(item?.date || item?.dateRange || item?.startDate || '');
      const range = parseTurkishDateRange(dateField);
      if (range && todayUtcMs >= range.start.getTime() - 86400000 && todayUtcMs <= range.end.getTime() + 86400000) {
        return true;
      }
    }
  } catch {}
  return false;
}

export function getOccasionById(id: DioramaOccasionId): DioramaOccasionInfo {
  switch (id) {
    case 'kilis_7_aralik':
      return {
        id,
        label: '7 Aralık Kutlaması',
        isExamWeek: false,
        hasFireworks: true,
        fireworkColors: KILIS_FIREWORK_COLORS,
      };
    case 'national_holiday':
      return {
        id,
        label: 'Bayram Kutlaması',
        isExamWeek: false,
        hasFireworks: true,
        fireworkColors: NATIONAL_FIREWORK_COLORS,
      };
    case 'graduation':
      return {
        id,
        label: 'Mezuniyet Dönemi',
        isExamWeek: false,
        hasFireworks: true,
        fireworkColors: GRADUATION_FIREWORK_COLORS,
      };
    case 'new_year':
      return {
        id,
        label: 'Yeni Yıl Işıkları',
        isExamWeek: false,
        hasFireworks: true,
        fireworkColors: DEFAULT_FIREWORK_COLORS,
      };
    case 'exam_week':
      return {
        id,
        label: 'Sınav Haftası',
        isExamWeek: true,
        hasFireworks: false,
        fireworkColors: DEFAULT_FIREWORK_COLORS,
      };
    default:
      return {
        id: 'none',
        label: 'Normal',
        isExamWeek: false,
        hasFireworks: false,
        fireworkColors: DEFAULT_FIREWORK_COLORS,
      };
  }
}

export function detectActiveOccasion(now: Date = new Date()): DioramaOccasionInfo {
  const { year, month, day } = getTurkeyDateParts(now);

  // 1. Kilis'in Kurtuluşu & 7 Aralık (Dec 6-7)
  if (month === 12 && (day === 7 || day === 6)) {
    return getOccasionById('kilis_7_aralik');
  }

  // 2. Resmî Millî Bayramlar (29 Ekim, 19 Mayıs, 23 Nisan, 30 Ağustos)
  if (
    (month === 10 && (day === 29 || day === 28)) ||
    (month === 5 && day === 19) ||
    (month === 4 && day === 23) ||
    (month === 8 && day === 30)
  ) {
    return getOccasionById('national_holiday');
  }

  // 3. Yılbaşı gecesi / 1 Ocak
  if ((month === 12 && day === 31) || (month === 1 && day === 1)) {
    return getOccasionById('new_year');
  }

  // 4. Mezuniyet dönemi (Haziran son haftası)
  if (month === 6 && day >= 20 && day <= 30) {
    return getOccasionById('graduation');
  }

  // 5. Akademik Takvim Sınav Haftası (Gerçek takvim verisi veya standart vize/final aralıkları)
  const todayUtcMs = Date.UTC(year, month - 1, day);
  if (detectExamWeekFromCalendar(todayUtcMs)) {
    return getOccasionById('exam_week');
  }

  // Standart K7AÜ vize/final dönemleri (Kasım 10-22, Ocak 5-22, Nisan 10-22, Haziran 1-16)
  if (
    (month === 11 && day >= 10 && day <= 22) ||
    (month === 1 && day >= 5 && day <= 22) ||
    (month === 4 && day >= 10 && day <= 22) ||
    (month === 6 && day >= 1 && day <= 16)
  ) {
    return getOccasionById('exam_week');
  }

  return getOccasionById('none');
}
