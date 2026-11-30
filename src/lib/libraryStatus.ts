import type { CalendarEvent } from '../types';
import { FALLBACK_CALENDAR_ITEMS, getCachedOrFallback } from '../mockData';

export interface LibraryHoursConfig {
  weekday?: string;
  weekend?: string;
  exams?: string;
}

export type LibraryStatusMode =
  | 'open'
  | 'closing_soon'
  | 'exam_24_7'
  | 'closed'
  | 'holiday_closed';

export type ActiveScheduleType = 'weekday' | 'weekend' | 'exams';

export interface LibraryStatusResult {
  isOpen: boolean;
  mode: LibraryStatusMode;
  activeScheduleType: ActiveScheduleType;
  shortLabel: string;
  detailLabel: string;
  fullLabel: string;
  subNote?: string;
  istanbulTimeStr: string;
  istanbulDayLabel: string;
  todayHoursText: string;
}

interface TimeRange {
  start: number;
  end: number;
  label: string;
}

interface IstanbulParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dayOfWeek: number; // 0 = Pazar, 1 = Pazartesi, ..., 6 = Cumartesi
  isoDate: string;
  timeStr: string;
}

const TURKISH_DAYS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function formatMinutesAsHHMM(totalMinutes: number): string {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function parseHourRange(
  raw: string | undefined,
  fallbackStart: number,
  fallbackEnd: number
): TimeRange {
  if (raw) {
    const match = raw.match(/(\d{1,2})[:.](\d{2})\s*[–—-]\s*(\d{1,2})[:.](\d{2})/);
    if (match) {
      const sh = Number(match[1]);
      const sm = Number(match[2]);
      const eh = Number(match[3]);
      const em = Number(match[4]);
      if (
        sh >= 0 &&
        sh <= 23 &&
        sm >= 0 &&
        sm <= 59 &&
        eh >= 0 &&
        eh <= 24 &&
        em >= 0 &&
        em <= 59
      ) {
        const start = sh * 60 + sm;
        const end = eh * 60 + em;
        if (end > start) {
          return {
            start,
            end,
            label: `${formatMinutesAsHHMM(start)} – ${formatMinutesAsHHMM(end)}`,
          };
        }
      }
    }
  }
  return {
    start: fallbackStart,
    end: fallbackEnd,
    label: `${formatMinutesAsHHMM(fallbackStart)} – ${formatMinutesAsHHMM(fallbackEnd)}`,
  };
}

export function getIstanbulDateParts(date: Date = new Date()): IstanbulParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = Number(getPart('year'));
  const month = Number(getPart('month'));
  const day = Number(getPart('day'));
  const rawHour = Number(getPart('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(getPart('minute'));
  const weekdayShort = getPart('weekday');
  const dayOfWeek =
    WEEKDAY_MAP[weekdayShort] ?? new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return {
    year,
    month,
    day,
    hour,
    minute,
    dayOfWeek,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    timeStr: `${pad2(hour)}:${pad2(minute)}`,
  };
}

function addDaysToIso(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

function getDayOfWeekFromIso(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function formatTurkishDuration(totalMinutes: number): string {
  const clamped = Math.max(1, Math.round(totalMinutes));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  if (hours > 0 && mins > 0) {
    return `${hours} sa ${mins} dk`;
  }
  if (hours > 0) {
    return `${hours} sa`;
  }
  return `${mins} dk`;
}

/**
 * Returns Turkish locative suffix ('da / 'de / 'ta / 'te) for a 24h HH:MM time string.
 * Examples: 08:00'de, 09:00'da, 08:30'da, 10:00'da, 13:00'te, 18:00'de, 22:00'de.
 */
export function formatTurkishTimeLocative(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const hour = Number(hStr);
  const minute = Number(mStr);
  const target = minute > 0 ? minute : hour;

  const getNumberLocative = (n: number): string => {
    if (n === 0) return "'da"; // sıfırda
    const ones = n % 10;
    const tens = Math.floor(n / 10) * 10;

    if (ones === 0) {
      switch (tens) {
        case 10:
          return "'da"; // onda
        case 20:
          return "'de"; // yirmide
        case 30:
          return "'da"; // otuzda
        case 40:
          return "'ta"; // kırkta
        case 50:
          return "'de"; // ellide
        default:
          return "'da";
      }
    }

    switch (ones) {
      case 1:
        return "'de"; // birde
      case 2:
        return "'de"; // ikide
      case 3:
        return "'te"; // üçte
      case 4:
        return "'te"; // dörtte
      case 5:
        return "'te"; // beşte
      case 6:
        return "'da"; // altıda
      case 7:
        return "'de"; // yedide
      case 8:
        return "'de"; // sekizde
      case 9:
        return "'da"; // dokuzda
      default:
        return "'de";
    }
  };

  return `${hhmm}${getNumberLocative(target)}`;
}

function isIsoWithinEvent(isoDate: string, event: CalendarEvent): boolean {
  const start = event.date?.slice(0, 10);
  if (!start) return false;
  const end = (event.endDate || event.date).slice(0, 10);
  return isoDate >= start && isoDate <= end;
}

function findActiveExamWeek(
  isoDate: string,
  events: CalendarEvent[]
): CalendarEvent | undefined {
  return events.find((ev) => {
    if (ev.type !== 'exam') return false;
    if (!ev.endDate) return false;
    if (!isIsoWithinEvent(isoDate, ev)) return false;
    const title = ev.title || '';
    const isMainExamPeriod = /(ara sınav|vize|yarıyıl sonu|final)/i.test(title);
    const isExcluded = /(bütünleme|muafiyet|yeterlilik|tek ders|ek sınav)/i.test(title);
    return isMainExamPeriod && !isExcluded;
  });
}

function findActiveHoliday(
  isoDate: string,
  events: CalendarEvent[]
): CalendarEvent | undefined {
  return events.find((ev) => ev.type === 'holiday' && isIsoWithinEvent(isoDate, ev));
}

function resolveCalendarEvents(explicitEvents?: CalendarEvent[]): CalendarEvent[] {
  if (explicitEvents && explicitEvents.length > 0) {
    return explicitEvents;
  }
  if (typeof window !== 'undefined') {
    const cached = getCachedOrFallback<CalendarEvent[]>(
      'k7_cached_calendar',
      FALLBACK_CALENDAR_ITEMS
    );
    if (Array.isArray(cached) && cached.length > 0) {
      return cached;
    }
  }
  return FALLBACK_CALENDAR_ITEMS;
}

function findNextOpeningInfo(
  todayIso: string,
  weekdayRange: TimeRange,
  weekendRange: TimeRange,
  events: CalendarEvent[]
): { dayPrefix: string; timeLocative: string; isExam247Start: boolean } {
  for (let offset = 1; offset <= 14; offset++) {
    const candidateIso = addDaysToIso(todayIso, offset);
    const dow = getDayOfWeekFromIso(candidateIso);
    const dayPrefix = offset === 1 ? 'Yarın' : TURKISH_DAYS[dow];

    const examEvent = findActiveExamWeek(candidateIso, events);
    if (examEvent) {
      return {
        dayPrefix,
        timeLocative: formatTurkishTimeLocative('00:00'),
        isExam247Start: true,
      };
    }

    const holiday = findActiveHoliday(candidateIso, events);
    if (holiday) {
      continue;
    }

    const isWeekend = dow === 0 || dow === 6;
    const range = isWeekend ? weekendRange : weekdayRange;
    return {
      dayPrefix,
      timeLocative: formatTurkishTimeLocative(formatMinutesAsHHMM(range.start)),
      isExam247Start: false,
    };
  }

  return {
    dayPrefix: 'Yarın',
    timeLocative: formatTurkishTimeLocative(formatMinutesAsHHMM(weekdayRange.start)),
    isExam247Start: false,
  };
}

export function getLibraryLiveStatus(
  hours?: LibraryHoursConfig,
  now: Date = new Date(),
  calendarEvents?: CalendarEvent[]
): LibraryStatusResult {
  const istanbul = getIstanbulDateParts(now);
  const events = resolveCalendarEvents(calendarEvents);
  const weekdayRange = parseHourRange(hours?.weekday, 8 * 60, 22 * 60);
  const weekendRange = parseHourRange(hours?.weekend, 9 * 60, 18 * 60);

  const isWeekend = istanbul.dayOfWeek === 0 || istanbul.dayOfWeek === 6;
  const todayRange = isWeekend ? weekendRange : weekdayRange;
  const baseScheduleType: ActiveScheduleType = isWeekend ? 'weekend' : 'weekday';
  const istanbulDayLabel = TURKISH_DAYS[istanbul.dayOfWeek];
  const nowMinutes = istanbul.hour * 60 + istanbul.minute;

  // 1. Vize / Final sınav haftaları → 7/24 Kesintisiz Açık
  const activeExam = findActiveExamWeek(istanbul.isoDate, events);
  if (activeExam) {
    return {
      isOpen: true,
      mode: 'exam_24_7',
      activeScheduleType: 'exams',
      shortLabel: '7/24 Açık',
      detailLabel: 'Sınav Haftası',
      fullLabel: '7/24 Açık (Sınav Haftası)',
      subNote: activeExam.title,
      istanbulTimeStr: istanbul.timeStr,
      istanbulDayLabel,
      todayHoursText: '7/24 Kesintisiz',
    };
  }

  // 2. Resmi tatiller → Kapalı
  const activeHoliday = findActiveHoliday(istanbul.isoDate, events);
  if (activeHoliday) {
    const next = findNextOpeningInfo(istanbul.isoDate, weekdayRange, weekendRange, events);
    const detailLabel = next.isExam247Start
      ? `${next.dayPrefix} 7/24 açılır`
      : `${next.dayPrefix} ${next.timeLocative} açılır`;

    return {
      isOpen: false,
      mode: 'holiday_closed',
      activeScheduleType: baseScheduleType,
      shortLabel: 'Kapalı',
      detailLabel,
      fullLabel: `Kapalı (${detailLabel})`,
      subNote: `Resmi Tatil (${activeHoliday.title})`,
      istanbulTimeStr: istanbul.timeStr,
      istanbulDayLabel,
      todayHoursText: 'Resmi Tatil',
    };
  }

  // 3. Bugün açık saat aralığında
  if (nowMinutes >= todayRange.start && nowMinutes < todayRange.end) {
    const remaining = todayRange.end - nowMinutes;
    const durationText = formatTurkishDuration(remaining);
    const isClosingSoon = remaining <= 60;

    return {
      isOpen: true,
      mode: isClosingSoon ? 'closing_soon' : 'open',
      activeScheduleType: baseScheduleType,
      shortLabel: isClosingSoon ? 'Kapanmak Üzere' : 'Açık',
      detailLabel: `Kapanışa ${durationText}`,
      fullLabel: isClosingSoon
        ? `Kapanmak Üzere (Kapanışa ${durationText})`
        : `Açık (Kapanışa ${durationText})`,
      istanbulTimeStr: istanbul.timeStr,
      istanbulDayLabel,
      todayHoursText: todayRange.label,
    };
  }

  // 4. Bugün henüz açılmadı (gece yarısı – açılış saati arası)
  if (nowMinutes < todayRange.start) {
    const untilOpen = todayRange.start - nowMinutes;
    const openTimeLoc = formatTurkishTimeLocative(formatMinutesAsHHMM(todayRange.start));
    const detailLabel = `Bugün ${openTimeLoc} açılır`;

    return {
      isOpen: false,
      mode: 'closed',
      activeScheduleType: baseScheduleType,
      shortLabel: 'Kapalı',
      detailLabel,
      fullLabel: `Kapalı (${detailLabel})`,
      subNote: `Açılışa ${formatTurkishDuration(untilOpen)}`,
      istanbulTimeStr: istanbul.timeStr,
      istanbulDayLabel,
      todayHoursText: todayRange.label,
    };
  }

  // 5. Bugünkü mesai sona erdi → bir sonraki açık güne bak
  const next = findNextOpeningInfo(istanbul.isoDate, weekdayRange, weekendRange, events);
  const detailLabel = next.isExam247Start
    ? `${next.dayPrefix} 7/24 açılır`
    : `${next.dayPrefix} ${next.timeLocative} açılır`;

  return {
    isOpen: false,
    mode: 'closed',
    activeScheduleType: baseScheduleType,
    shortLabel: 'Kapalı',
    detailLabel,
    fullLabel: `Kapalı (${detailLabel})`,
    istanbulTimeStr: istanbul.timeStr,
    istanbulDayLabel,
    todayHoursText: todayRange.label,
  };
}
