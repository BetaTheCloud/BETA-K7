import { getApiUrl } from '../config';

export type WeatherProvider = 'mgm' | 'openmeteo';

export interface WeatherData {
  temperature: number;
  humidity: number;
  windSpeed: number;
  rainChance: number;
  rainChanceMax: number;
  weathercode: number;
  is_day: number;
  conditionText?: string;
  source?: string;
}

export interface HourlyForecastItem {
  hourOffset: number;
  label: string;
  timeStr: string;
  temp: number;
  apparentTemp: number;
  humidity: number;
  precipitationProb: number;
  windSpeed: number;
  windDirection: number;
  surfacePressure: number;
  uvIndex: number;
  weatherCode: number;
  isDay: number;
}

export interface DetailedWeatherInfo {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  surfacePressure: number;
  rainChance: number;
  rainChanceMax: number;
  weathercode: number;
  is_day: number;
  tempMin: number;
  tempMax: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  hourlyList: HourlyForecastItem[];
  source?: string;
  stationName?: string;
  observationTime?: string;
  conditionText?: string;
  rain24h?: number;
  dailyForecasts?: {
    dayName: string;
    dateStr: string;
    hadise: string;
    conditionText: string;
    weatherCode: number;
    minTemp: number;
    maxTemp: number;
    minHumidity?: number;
    maxHumidity?: number;
    windSpeed?: number;
  }[];
  provider?: 'mgm' | 'openmeteo';
  fallbackNotice?: string;
}

export const WEATHER_CACHE_KEY = 'k7_cached_weather_v2';
export const WEATHER_DETAILED_CACHE_KEY = 'k7_cached_weather_detailed_v2';
export const WEATHER_PROVIDER_KEY = 'k7_weather_provider';

export const KILIS_CLIENT_MONTHLY_NORM: Record<
  number,
  {
    min: number;
    max: number;
    humidity: number;
    rainChance: number;
    code: number;
    conditionText: string;
    sunrise: string;
    sunset: string;
    uvMax: number;
  }
> = {
  0: { min: 2, max: 10, humidity: 74, rainChance: 30, code: 2, conditionText: 'Parçalı Bulutlu', sunrise: '07:45', sunset: '17:35', uvMax: 2.5 },
  1: { min: 3, max: 12, humidity: 70, rainChance: 25, code: 2, conditionText: 'Parçalı Bulutlu', sunrise: '07:20', sunset: '18:05', uvMax: 3.5 },
  2: { min: 6, max: 16, humidity: 64, rainChance: 20, code: 2, conditionText: 'Parçalı Bulutlu', sunrise: '06:40', sunset: '18:35', uvMax: 5.5 },
  3: { min: 10, max: 22, humidity: 58, rainChance: 15, code: 1, conditionText: 'Az Bulutlu', sunrise: '05:55', sunset: '19:05', uvMax: 7.5 },
  4: { min: 15, max: 28, humidity: 50, rainChance: 10, code: 1, conditionText: 'Az Bulutlu', sunrise: '05:25', sunset: '19:30', uvMax: 9.0 },
  5: { min: 20, max: 34, humidity: 42, rainChance: 5, code: 0, conditionText: 'Açık', sunrise: '05:15', sunset: '19:50', uvMax: 10.0 },
  6: { min: 23, max: 38, humidity: 38, rainChance: 5, code: 0, conditionText: 'Açık', sunrise: '05:30', sunset: '19:45', uvMax: 10.0 },
  7: { min: 23, max: 38, humidity: 40, rainChance: 5, code: 0, conditionText: 'Açık', sunrise: '05:55', sunset: '19:15', uvMax: 9.0 },
  8: { min: 19, max: 33, humidity: 45, rainChance: 5, code: 0, conditionText: 'Açık', sunrise: '06:20', sunset: '18:35', uvMax: 7.0 },
  9: { min: 14, max: 26, humidity: 54, rainChance: 15, code: 1, conditionText: 'Az Bulutlu', sunrise: '06:45', sunset: '17:50', uvMax: 5.0 },
  10: { min: 8, max: 18, humidity: 66, rainChance: 25, code: 2, conditionText: 'Parçalı Bulutlu', sunrise: '07:15', sunset: '17:20', uvMax: 3.0 },
  11: { min: 4, max: 12, humidity: 74, rainChance: 30, code: 2, conditionText: 'Parçalı Bulutlu', sunrise: '07:35', sunset: '17:15', uvMax: 2.0 },
};

export function getIstanbulTimeStr(): string {
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    const tr = new Date(Date.now() + 3 * 3600 * 1000);
    return `${String(tr.getUTCHours()).padStart(2, '0')}:${String(tr.getUTCMinutes()).padStart(2, '0')}`;
  }
}

export function buildMonthlyDefaultWeather(): WeatherData {
  const trNow = new Date(Date.now() + 3 * 3600 * 1000);
  const norm = KILIS_CLIENT_MONTHLY_NORM[trNow.getUTCMonth()] || KILIS_CLIENT_MONTHLY_NORM[11];
  const curMin = trNow.getUTCHours() * 60 + trNow.getUTCMinutes();
  const [rH, rM] = norm.sunrise.split(':').map(Number);
  const [sH, sM] = norm.sunset.split(':').map(Number);
  const isDay = curMin >= rH * 60 + rM && curMin < sH * 60 + sM ? 1 : 0;
  const avg = (norm.min + norm.max) / 2;
  const amp = Math.max(2, (norm.max - norm.min) / 2);
  const temp = Math.round((avg + Math.sin(((trNow.getUTCHours() - 8.5) / 24) * 2 * Math.PI) * amp) * 10) / 10;
  return {
    temperature: temp,
    humidity: norm.humidity,
    windSpeed: 7,
    rainChance: norm.rainChance,
    rainChanceMax: Math.min(80, norm.rainChance + 10),
    weathercode: norm.code,
    is_day: isDay,
    conditionText: norm.conditionText,
    source: 'MGM Kilis İstasyonu',
  };
}

export function buildMonthlyDetailedFallback(): DetailedWeatherInfo {
  const trNow = new Date(Date.now() + 3 * 3600 * 1000);
  const norm = KILIS_CLIENT_MONTHLY_NORM[trNow.getUTCMonth()] || KILIS_CLIENT_MONTHLY_NORM[11];
  const base = buildMonthlyDefaultWeather();
  return {
    provider: 'openmeteo',
    temperature: base.temperature,
    apparentTemperature: base.temperature,
    humidity: norm.humidity,
    windSpeed: 7,
    windDirection: 130,
    surfacePressure: 1014,
    rainChance: norm.rainChance,
    rainChanceMax: Math.min(80, norm.rainChance + 10),
    weathercode: norm.code,
    conditionText: norm.conditionText,
    is_day: base.is_day,
    tempMin: norm.min,
    tempMax: norm.max,
    sunrise: norm.sunrise,
    sunset: norm.sunset,
    uvIndexMax: norm.uvMax,
    hourlyList: [],
    dailyForecasts: [],
    source: 'Open-Meteo (Yedek Model)',
    stationName: 'Kilis 7 Aralık Kampüsü',
  };
}

export function readSavedWeatherProvider(): WeatherProvider {
  if (typeof window === 'undefined') return 'mgm';
  try {
    const saved = localStorage.getItem(WEATHER_PROVIDER_KEY);
    if (saved === 'openmeteo' || saved === 'mgm') return saved;
  } catch {}
  return 'mgm';
}

export function saveWeatherProvider(provider: WeatherProvider): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WEATHER_PROVIDER_KEY, provider);
  } catch {}
  window.dispatchEvent(new CustomEvent('k7_weather_provider_changed', { detail: provider }));
}

export function readCachedWeather(): WeatherData {
  if (typeof window === 'undefined') return buildMonthlyDefaultWeather();
  try {
    const cached = localStorage.getItem(WEATHER_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed.temperature === 'number') {
        return parsed;
      }
    }
  } catch {}
  return buildMonthlyDefaultWeather();
}

export function readCachedDetailedWeather(): DetailedWeatherInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const cached = localStorage.getItem(WEATHER_DETAILED_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed.temperature === 'number') {
        return parsed;
      }
    }
  } catch {}
  return null;
}

export function toCompactWeatherData(detailed: DetailedWeatherInfo, fallbackSource: string): WeatherData {
  return {
    temperature: detailed.temperature,
    humidity: detailed.humidity ?? 60,
    windSpeed: detailed.windSpeed ?? 5,
    rainChance: detailed.rainChance ?? 0,
    rainChanceMax: detailed.rainChanceMax ?? 0,
    weathercode: detailed.weathercode ?? 0,
    is_day: detailed.is_day ?? 1,
    conditionText: detailed.conditionText,
    source: detailed.source || fallbackSource,
  };
}

function persistWeatherCache(compact: WeatherData, detailed: DetailedWeatherInfo) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(compact));
    localStorage.setItem(WEATHER_DETAILED_CACHE_KEY, JSON.stringify(detailed));
  } catch {}
}

export async function fetchOpenMeteoDirect(): Promise<DetailedWeatherInfo> {
  const url =
    'https://api.open-meteo.com/v1/forecast?latitude=36.7161&longitude=37.1150&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day,apparent_temperature,pressure_msl,surface_pressure&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,apparent_temperature,pressure_msl,surface_pressure,uv_index,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset,uv_index_max&forecast_days=7&timezone=Europe%2FIstanbul';
  let data: any = null;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      data = await res.json();
    }
  } catch {
    clearTimeout(timeoutId);
  }

  if (!data?.current || typeof data.current.temperature_2m !== 'number') {
    const cached = readCachedDetailedWeather();
    if (cached) {
      return {
        ...cached,
        fallbackNotice: 'Hava durumu servisi meşgul olduğu için son güncel veriler gösteriliyor.',
      };
    }
    return {
      ...buildMonthlyDetailedFallback(),
      fallbackNotice: 'Open-Meteo servisi yoğun olduğu için mevsim normallerine göre tahmin sunuldu.',
    };
  }

  const round1 = (v: number) => Math.round(v * 10) / 10;
  const formatClockHHMM = (raw: unknown, fallback: string) => {
    if (typeof raw !== 'string' || !raw.trim()) return fallback;
    const part = raw.includes('T') ? raw.split('T')[1] : raw;
    const match = part?.match(/(\d{1,2}):(\d{2})/);
    if (!match) return fallback;
    return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
  };
  const describeWmo = (code: number, rainMax: number) =>
    code === 0
      ? 'Açık & Güneşli'
      : code === 1
        ? 'Az Bulutlu'
        : code === 2
          ? 'Parçalı Bulutlu'
          : code === 3
            ? 'Çok Bulutlu'
            : code === 45 || code === 48
              ? 'Sisli / Puslu'
              : code >= 51 && code <= 57
                ? 'Hafif Çisenti'
                : (code >= 61 && code <= 67) || (code >= 80 && code <= 82)
                  ? 'Yağışlı'
                  : (code >= 71 && code <= 77) || (code >= 85 && code <= 86)
                    ? 'Kar Yağışlı'
                    : code >= 95
                      ? 'Gök Gürültülü Sağanak'
                      : rainMax > 50
                        ? 'Yağış Bekleniyor'
                        : 'Parçalı Bulutlu';

  const times: string[] = data.hourly?.time || [];
  const currentTimeIso = data.current?.time || '';
  const currentHourPrefix = currentTimeIso ? currentTimeIso.slice(0, 13) : '';
  let baseIndex = currentHourPrefix ? times.findIndex((t: string) => t.startsWith(currentHourPrefix)) : -1;
  if (baseIndex === -1 && currentTimeIso) {
    const nextIndex = times.findIndex((t: string) => t >= currentTimeIso);
    baseIndex = nextIndex > 0 ? nextIndex - 1 : 0;
  }
  if (baseIndex === -1) baseIndex = 0;

  const currentHourlyRainChance = Math.round(data.hourly?.precipitation_probability?.[baseIndex] ?? 0);
  const dailyMaxRainChance = Math.round(data.daily?.precipitation_probability_max?.[0] ?? currentHourlyRainChance);

  const targetOffsets = [
    { offset: 0, label: 'Şu An' },
    { offset: 1, label: '+1 Saat' },
    { offset: 2, label: '+2 Saat' },
    { offset: 3, label: '+3 Saat' },
    { offset: 4, label: '+4 Saat' },
    { offset: 6, label: '+6 Saat' },
    { offset: 8, label: '+8 Saat' },
    { offset: 12, label: '+12 Saat' },
    { offset: 24, label: '+24 Saat' },
  ];

  const now = new Date();
  const trHour = (now.getUTCHours() + 3) % 24;
  const pad = (n: number) => String(n).padStart(2, '0');
  const liveNowTimeStr = `${pad(trHour)}:${pad(now.getUTCMinutes())}`;

  const currentTemp = round1(data.current.temperature_2m);
  const currentApparent = round1(data.current.apparent_temperature ?? data.current.temperature_2m);
  const currentHumidity = Math.round(data.current.relative_humidity_2m ?? 60);
  const currentWind = round1(data.current.wind_speed_10m ?? 5);
  const currentWindDir = Math.round(data.current.wind_direction_10m ?? 0);
  const currentPressure = round1(
    typeof data.current.pressure_msl === 'number' && data.current.pressure_msl > 800
      ? data.current.pressure_msl
      : (typeof data.current.surface_pressure === 'number' && data.current.surface_pressure > 800
        ? data.current.surface_pressure
        : 1013)
  );
  const currentWeatherCode = data.current.weather_code ?? 0;
  const currentIsDay = data.current.is_day ?? 1;

  const hourlyList: HourlyForecastItem[] = targetOffsets.map((item) => {
    const idx = baseIndex + item.offset;
    const isNow = item.offset === 0;
    const timeStr = isNow ? liveNowTimeStr : `${pad((trHour + item.offset) % 24)}:00`;
    const hourlyPressure = data.hourly?.pressure_msl?.[idx] ?? data.hourly?.surface_pressure?.[idx] ?? currentPressure;
    return {
      hourOffset: item.offset,
      label: item.label,
      timeStr,
      temp: isNow ? currentTemp : round1(data.hourly?.temperature_2m?.[idx] ?? currentTemp),
      apparentTemp: isNow ? currentApparent : round1(data.hourly?.apparent_temperature?.[idx] ?? currentApparent),
      humidity: isNow ? currentHumidity : Math.round(data.hourly?.relative_humidity_2m?.[idx] ?? currentHumidity),
      precipitationProb: Math.round(data.hourly?.precipitation_probability?.[idx] ?? (isNow ? currentHourlyRainChance : 0)),
      windSpeed: isNow ? currentWind : round1(data.hourly?.wind_speed_10m?.[idx] ?? currentWind),
      windDirection: isNow ? currentWindDir : Math.round(data.hourly?.wind_direction_10m?.[idx] ?? currentWindDir),
      surfacePressure: isNow ? currentPressure : round1(hourlyPressure),
      uvIndex: round1(data.hourly?.uv_index?.[idx] ?? 0),
      weatherCode: isNow ? currentWeatherCode : (data.hourly?.weather_code?.[idx] ?? currentWeatherCode),
      isDay: isNow ? currentIsDay : (data.hourly?.is_day?.[idx] ?? 1),
    };
  });

  const dailyHumidityBounds = new Map<string, { min: number; max: number }>();
  const hourlyHumidityArr: number[] = data.hourly?.relative_humidity_2m || [];
  for (let hIdx = 0; hIdx < times.length; hIdx++) {
    const dayKey = typeof times[hIdx] === 'string' ? times[hIdx].slice(0, 10) : '';
    const humVal = hourlyHumidityArr[hIdx];
    if (!dayKey || typeof humVal !== 'number' || isNaN(humVal)) continue;
    const prev = dailyHumidityBounds.get(dayKey);
    if (!prev) {
      dailyHumidityBounds.set(dayKey, { min: humVal, max: humVal });
    } else {
      if (humVal < prev.min) prev.min = humVal;
      if (humVal > prev.max) prev.max = humVal;
    }
  }

  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dailyForecasts = (data.daily?.time || []).map((tStr: string, i: number) => {
    const dt = new Date(tStr);
    const rainMax = Math.round(data.daily.precipitation_probability_max?.[i] ?? 0);
    const dailyCode =
      typeof data.daily.weather_code?.[i] === 'number'
        ? data.daily.weather_code[i]
        : rainMax > 50
          ? 61
          : 1;
    const dayKey = typeof tStr === 'string' ? tStr.slice(0, 10) : '';
    const humBounds = dailyHumidityBounds.get(dayKey);
    const dailyWind = data.daily.wind_speed_10m_max?.[i];

    return {
      dayName: dayNames[dt.getUTCDay()] || 'Gün',
      dateStr: `${pad(dt.getUTCDate())}.${pad(dt.getUTCMonth() + 1)}`,
      hadise: '',
      conditionText: describeWmo(dailyCode, rainMax),
      weatherCode: dailyCode,
      minTemp: round1(data.daily.temperature_2m_min?.[i] ?? currentTemp),
      maxTemp: round1(data.daily.temperature_2m_max?.[i] ?? currentTemp),
      minHumidity: humBounds ? Math.round(humBounds.min) : Math.max(25, currentHumidity - 15),
      maxHumidity: humBounds ? Math.round(humBounds.max) : Math.min(95, currentHumidity + 15),
      windSpeed: typeof dailyWind === 'number' ? round1(dailyWind) : currentWind,
    };
  });

  const trFallbackNorm =
    KILIS_CLIENT_MONTHLY_NORM[new Date(Date.now() + 3 * 3600 * 1000).getUTCMonth()] ||
    KILIS_CLIENT_MONTHLY_NORM[11];

  return {
    provider: 'openmeteo',
    temperature: currentTemp,
    apparentTemperature: currentApparent,
    humidity: currentHumidity,
    windSpeed: currentWind,
    windDirection: currentWindDir,
    surfacePressure: currentPressure,
    rainChance: currentHourlyRainChance,
    rainChanceMax: dailyMaxRainChance,
    weathercode: currentWeatherCode,
    conditionText: describeWmo(currentWeatherCode, currentHourlyRainChance),
    is_day: currentIsDay,
    tempMin: round1(data.daily?.temperature_2m_min?.[0] ?? currentTemp),
    tempMax: round1(data.daily?.temperature_2m_max?.[0] ?? currentTemp),
    sunrise: formatClockHHMM(data.daily?.sunrise?.[0], trFallbackNorm.sunrise),
    sunset: formatClockHHMM(data.daily?.sunset?.[0], trFallbackNorm.sunset),
    uvIndexMax: round1(data.daily?.uv_index_max?.[0] ?? 0),
    hourlyList,
    dailyForecasts,
    source: 'Open-Meteo (Sayısal Model)',
    stationName: 'Kilis 7 Aralık Kampüsü',
  };
}

export async function fetchWeatherBundle(
  provider: WeatherProvider,
  force = false
): Promise<{ compact: WeatherData; detailed: DetailedWeatherInfo }> {
  const queryParam = force ? '?force=true' : '';
  const endpoint = provider === 'mgm' ? `/api/weather/mgm${queryParam}` : `/api/weather/openmeteo${queryParam}`;
  const defaultSourceLabel = provider === 'mgm' ? 'MGM Kilis İstasyonu' : 'Open-Meteo Model';

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9500);
    const apiRes = await fetch(getApiUrl(endpoint), { signal: controller.signal });
    clearTimeout(timeoutId);

    if (apiRes.ok) {
      const payload = (await apiRes.json()) as DetailedWeatherInfo;
      if (payload && typeof payload.temperature === 'number') {
        const compact = toCompactWeatherData(payload, defaultSourceLabel);
        persistWeatherCache(compact, payload);
        return { compact, detailed: payload };
      }
    }
  } catch (err) {
    console.warn(`Backend ${endpoint} unavailable, falling back to direct Open-Meteo:`, err);
  }

  const direct = await fetchOpenMeteoDirect();
  if (provider === 'mgm') {
    direct.fallbackNotice = 'MGM servisi yanıt vermediği için Open-Meteo verisi gösteriliyor';
  }
  const compact = toCompactWeatherData(
    direct,
    provider === 'mgm' ? 'Open-Meteo (MGM Yedeği)' : 'Open-Meteo (Sayısal Model)'
  );
  persistWeatherCache(compact, direct);
  return { compact, detailed: direct };
}
