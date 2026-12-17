import { useState, useEffect, useMemo } from 'react';
import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudRain,
  CloudDrizzle,
  CloudLightning,
  CloudSnow,
  CloudFog,
  Droplets,
  Wind,
  Compass,
  Gauge,
  Sunrise,
  Sunset,
  Umbrella,
  X,
  Thermometer,
  Info,
  RotateCcw,
  RefreshCw,
} from '../icons/AdaptiveIcon';
import CampusWeatherDiorama from './CampusWeatherDiorama';
import {
  detectCurrentSeason,
  resolveTimeOfDay,
  wmoToPreset,
  type DioramaSeason,
} from './dioramaShader';
import type { DetailedWeatherInfo, HourlyForecastItem, WeatherProvider } from '../../lib/weatherClient';

export interface WeatherDetailViewProps {
  weather: DetailedWeatherInfo;
  onRefresh?: () => Promise<void> | void;
  isRefreshing?: boolean;
  provider?: WeatherProvider;
  onProviderChange?: (newProvider: WeatherProvider) => void;
  isProviderSwitching?: boolean;
  onClose?: () => void;
  mode?: 'page' | 'modal';
}

const SEASON_LABELS_TR: Record<DioramaSeason, string> = {
  spring: 'İlkbahar',
  summer: 'Yaz',
  autumn: 'Sonbahar',
  winter: 'Kış',
};

export function getWeatherConditionInfo(code: number, isDay: number) {
  switch (true) {
    case code === 0:
      return isDay
        ? { text: 'Açık & Güneşli', Icon: Sun, color: 'text-amber-300', bg: 'bg-amber-500/15' }
        : { text: 'Açık Gece', Icon: Moon, color: 'text-indigo-200', bg: 'bg-indigo-500/15' };
    case code === 1 || code === 2:
      return isDay
        ? { text: 'Parçalı Bulutlu', Icon: CloudSun, color: 'text-sky-200', bg: 'bg-sky-500/15' }
        : { text: 'Az Bulutlu Gece', Icon: Cloud, color: 'text-slate-200', bg: 'bg-slate-400/15' };
    case code === 3:
      return { text: 'Çok Bulutlu', Icon: Cloud, color: 'text-slate-200', bg: 'bg-slate-400/15' };
    case code === 45 || code === 48:
      return { text: 'Sisli & Puslu', Icon: CloudFog, color: 'text-teal-200', bg: 'bg-teal-400/15' };
    case code >= 51 && code <= 57:
      return { text: 'Hafif Çisenti', Icon: CloudDrizzle, color: 'text-cyan-200', bg: 'bg-cyan-400/15' };
    case (code >= 61 && code <= 67) || (code >= 80 && code <= 82):
      return { text: 'Yağmurlu', Icon: CloudRain, color: 'text-sky-300', bg: 'bg-sky-400/15' };
    case (code >= 71 && code <= 77) || (code >= 85 && code <= 86):
      return { text: 'Karlı', Icon: CloudSnow, color: 'text-cyan-100', bg: 'bg-cyan-300/15' };
    case code >= 95:
      return { text: 'Gök Gürültülü Sağanak', Icon: CloudLightning, color: 'text-amber-300', bg: 'bg-amber-400/15' };
    default:
      return { text: 'Parçalı Bulutlu', Icon: CloudSun, color: 'text-sky-200', bg: 'bg-sky-400/15' };
  }
}

function getWindCompassDirection(deg?: number): string {
  if (typeof deg !== 'number' || isNaN(deg)) return '—';
  const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

function parseClockMinutes(str?: string): number | null {
  if (!str) return null;
  const part = str.includes('T') ? str.split('T')[1] : str;
  const match = part.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function formatClock(isoOrClock?: string): string {
  if (!isoOrClock) return '--:--';
  const part = isoOrClock.includes('T') ? isoOrClock.split('T')[1] : isoOrClock;
  return part ? part.slice(0, 5) : isoOrClock;
}

export function getAtmosphericPalette(
  weatherCode: number,
  isDay: number,
  timeStr?: string,
  sunrise?: string,
  sunset?: string
) {
  const timeInfo = resolveTimeOfDay(isDay, timeStr, sunrise, sunset);
  const preset = wmoToPreset(weatherCode);

  if (timeInfo.mode === 'night') {
    return {
      surfaceHex: '#0a1220',
      gradient: 'linear-gradient(180deg, #0a1220 0%, #0e192c 52%, #0a1322 100%)',
      accentRing: 'border-sky-300/20',
    };
  }
  if (timeInfo.mode === 'golden' || timeInfo.mode === 'dawn') {
    return {
      surfaceHex: '#181625',
      gradient: 'linear-gradient(180deg, #181625 0%, #211c2d 48%, #151422 100%)',
      accentRing: 'border-amber-200/20',
    };
  }
  if (preset === 'storm' || preset === 'rain' || preset === 'drizzle' || preset === 'overcast' || preset === 'fog') {
    return {
      surfaceHex: '#101b27',
      gradient: 'linear-gradient(180deg, #101b27 0%, #162433 50%, #0e1824 100%)',
      accentRing: 'border-slate-300/20',
    };
  }
  return {
    surfaceHex: '#0e2238',
    gradient: 'linear-gradient(180deg, #0e2238 0%, #132d49 48%, #0c1d30 100%)',
    accentRing: 'border-sky-200/20',
  };
}

export default function WeatherDetailView({
  weather,
  onRefresh,
  isRefreshing = false,
  provider,
  onProviderChange,
  isProviderSwitching = false,
  onClose,
  mode = 'page',
}: WeatherDetailViewProps) {
  const [selectedHourOffset, setSelectedHourOffset] = useState<number>(0);

  const activeSourceProvider: WeatherProvider =
    provider || (weather?.provider === 'openmeteo' ? 'openmeteo' : 'mgm');

  const currentSeasonLabel = useMemo(() => SEASON_LABELS_TR[detectCurrentSeason()], []);

  useEffect(() => {
    setSelectedHourOffset(0);
  }, [activeSourceProvider]);

  const TARGET_OFFSETS = [
    { offset: 0, label: 'Şu An' },
    { offset: 1, label: '+1 sa' },
    { offset: 2, label: '+2 sa' },
    { offset: 3, label: '+3 sa' },
    { offset: 4, label: '+4 sa' },
    { offset: 6, label: '+6 sa' },
    { offset: 8, label: '+8 sa' },
    { offset: 12, label: '+12 sa' },
    { offset: 24, label: '+24 sa' },
  ];

  // Exact Turkey local time (Europe/Istanbul UTC+3)
  const now = new Date();
  let trHour = (now.getUTCHours() + 3) % 24;
  let trMinute = now.getUTCMinutes();
  try {
    const trStr = now.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Europe/Istanbul',
    });
    const parts = trStr.split(':').map(Number);
    if (!isNaN(parts[0]) && !isNaN(parts[1])) {
      trHour = parts[0];
      trMinute = parts[1];
    }
  } catch {}
  const pad = (n: number) => String(n).padStart(2, '0');
  const liveNowTimeStr = `${pad(trHour)}:${pad(trMinute)}`;

  const fallbackRiseMin = parseClockMinutes(weather.sunrise) ?? 420;
  const fallbackSetMin = parseClockMinutes(weather.sunset) ?? 1050;
  const rawHourly = Array.isArray(weather.hourlyList) ? weather.hourlyList : [];
  const hourlyList: HourlyForecastItem[] = TARGET_OFFSETS.map((t) => {
    const existing = rawHourly.find((item) => item.hourOffset === t.offset);
    const targetHour = (trHour + t.offset) % 24;
    const targetMin = t.offset === 0 ? trHour * 60 + trMinute : targetHour * 60;
    const fallbackIsDay = targetMin >= fallbackRiseMin && targetMin < fallbackSetMin ? 1 : 0;

    const baseItem =
      existing ||
      rawHourly.reduce(
        (prev, curr) =>
          Math.abs(curr.hourOffset - t.offset) < Math.abs(prev.hourOffset - t.offset) ? curr : prev,
        rawHourly[0] ||
          ({
            hourOffset: t.offset,
            label: t.label,
            timeStr: '',
            temp: weather.temperature,
            apparentTemp: weather.apparentTemperature,
            humidity: weather.humidity,
            precipitationProb: weather.rainChance,
            windSpeed: weather.windSpeed,
            windDirection: weather.windDirection,
            surfacePressure: weather.surfacePressure,
            uvIndex: fallbackIsDay ? weather.uvIndexMax : 0,
            weatherCode: weather.weathercode,
            isDay: fallbackIsDay,
          } as HourlyForecastItem)
      );

    const computedTimeStr =
      t.offset === 0 ? liveNowTimeStr : `${pad(targetHour)}:00`;

    return {
      ...baseItem,
      hourOffset: t.offset,
      label: t.label,
      timeStr: computedTimeStr,
    };
  });

  const selectedItem =
    hourlyList.find((item) => item.hourOffset === selectedHourOffset) || hourlyList[0];

  const activeTemp = selectedItem ? selectedItem.temp : weather.temperature;
  const activeApparentTemp = selectedItem ? selectedItem.apparentTemp : weather.apparentTemperature;
  const activeHumidity = selectedItem ? selectedItem.humidity : weather.humidity;
  const activeRainChance = selectedItem ? selectedItem.precipitationProb : weather.rainChance;
  const activeWindSpeed = selectedItem ? selectedItem.windSpeed : weather.windSpeed;
  const activeWindDirection = selectedItem ? selectedItem.windDirection : weather.windDirection;
  const activePressure = selectedItem ? selectedItem.surfacePressure : weather.surfacePressure;
  const activeUv = selectedItem ? selectedItem.uvIndex : weather.uvIndexMax;
  const activeWeatherCode = selectedItem ? selectedItem.weatherCode : weather.weathercode;
  const activeIsDay = selectedItem ? selectedItem.isDay : weather.is_day;
  const activeLabel = selectedItem ? selectedItem.label : 'Şu An';
  const activeTimeStr = selectedItem ? selectedItem.timeStr : liveNowTimeStr;
  const isCurrentTime = selectedHourOffset === 0;

  const currentCondition = getWeatherConditionInfo(activeWeatherCode, activeIsDay);
  const activeConditionLabel =
    isCurrentTime && weather.conditionText ? weather.conditionText : currentCondition.text;

  const palette = getAtmosphericPalette(
    activeWeatherCode,
    activeIsDay,
    activeTimeStr,
    weather.sunrise,
    weather.sunset
  );

  const formatObsTime = (isoStr?: string) => {
    if (!isoStr) return null;
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return null;
      return d.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Istanbul',
      });
    } catch {
      return null;
    }
  };
  const obsTimeDisplay = formatObsTime(weather.observationTime);

  const getUvLevel = (uv?: number | null) => {
    const val = typeof uv === 'number' && !isNaN(uv) ? uv : 0;
    if (val <= 2) return { text: 'Düşük', color: 'text-emerald-300' };
    if (val <= 5) return { text: 'Orta', color: 'text-amber-300' };
    if (val <= 7) return { text: 'Yüksek', color: 'text-orange-300' };
    return { text: 'Çok Yüksek', color: 'text-rose-300' };
  };
  const uvLevel = getUvLevel(activeUv);

  // Solar arc progress
  const riseMin = parseClockMinutes(weather.sunrise) ?? 420;
  const setMin = parseClockMinutes(weather.sunset) ?? 1050;
  const activeClockMin = parseClockMinutes(activeTimeStr) ?? trHour * 60 + trMinute;
  const daylightTotalMin = Math.max(60, setMin - riseMin);
  const daylightHours = Math.floor(daylightTotalMin / 60);
  const daylightRemMin = daylightTotalMin % 60;
  const sunProgress = Math.max(0, Math.min(1, (activeClockMin - riseMin) / daylightTotalMin));
  const isSunAboveHorizon = activeClockMin >= riseMin && activeClockMin <= setMin;
  const sunArcX =
    (1 - sunProgress) * (1 - sunProgress) * 16 +
    2 * (1 - sunProgress) * sunProgress * 120 +
    sunProgress * sunProgress * 224;
  const sunArcY =
    (1 - sunProgress) * (1 - sunProgress) * 46 +
    2 * (1 - sunProgress) * sunProgress * -6 +
    sunProgress * sunProgress * 46;

  // 5-day global bounds for thermal range bars
  const visibleDaily = (weather.dailyForecasts || []).slice(0, 5);
  const globalDailyMin = visibleDaily.reduce((m, d) => Math.min(m, d.minTemp), Infinity);
  const globalDailyMax = visibleDaily.reduce((m, d) => Math.max(m, d.maxTemp), -Infinity);
  const dailyTempSpan = Math.max(1, globalDailyMax - globalDailyMin);

  const getCampusTip = () => {
    if (activeRainChance > 40 || activeWeatherCode >= 60) {
      return `${activeLabel} (${activeTimeStr}) için yağış ihtimali %${activeRainChance}. Kampüse çıkarken şemsiyenizi yanınıza almanız veya kapalı alanları tercih etmeniz iyi olur.`;
    }
    if (activeTemp >= 26) {
      return `${activeLabel} saatinde sıcak bir hava bekleniyor (${Math.round(activeTemp)}°). Açık alanda çalışacaksanız gölgelik alanları tercih edip su tüketimine dikkat edebilirsiniz.`;
    }
    if (activeTemp <= 10) {
      return `${activeLabel} saatinde serin bir hava hakim (${Math.round(activeTemp)}°). SKS kafeteryası veya kütüphane etüt salonlarında sıcak bir mola verebilirsiniz.`;
    }
    return `${activeLabel} saatinde kampüste yürüyüş ve açık hava etkinlikleri için dengeli ve ferah bir hava var.`;
  };

  return (
    <div
      className={`w-full rounded-3xl border ${palette.accentRing} text-white shadow-[0_20px_60px_rgba(0,0,0,0.28)] overflow-hidden`}
      style={{ background: palette.gradient }}
    >
      {/* ============ 1. FULL-BLEED LIVE CAMPUS DIORAMA STAGE ============ */}
      <CampusWeatherDiorama
        variant="stage"
        weatherCode={activeWeatherCode}
        isDay={activeIsDay}
        windSpeed={activeWindSpeed}
        windDirection={activeWindDirection}
        rainChance={activeRainChance}
        temperature={activeTemp}
        humidity={activeHumidity}
        timeStr={activeTimeStr}
        sunrise={weather.sunrise}
        sunset={weather.sunset}
        activeLabel={activeLabel}
        conditionLabel={activeConditionLabel}
        stageFadeColor={palette.surfaceHex}
        stageTopLeft={
          <h1
            id="weather-modal-title"
            className="text-base sm:text-xl font-display font-bold text-white tracking-tight truncate drop-shadow-[0_1px_6px_rgba(0,0,0,0.55)]"
          >
            Kilis 7 Aralık Üniversitesi
          </h1>
        }
        stageTopRightExtra={
          <>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="h-9 w-9 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border border-white/15 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                aria-label="Hava durumunu yenile"
                title="Canlı veriyi yenile"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            )}
            {mode === 'modal' && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="h-9 w-9 rounded-xl bg-slate-950/70 hover:bg-slate-950/90 text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Kapat"
                title="Kapat (ESC)"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </>
        }
        stageBottomContent={
          <div className="flex items-end justify-between gap-3">
            <div className="flex items-end gap-3 min-w-0">
              <span className="text-5xl sm:text-6xl font-display font-bold tracking-tight text-white leading-none tabular-nums drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
                {Math.round(activeTemp ?? weather.temperature ?? 0)}°
              </span>
              <div className="min-w-0 pb-1">
                <div className="text-sm sm:text-base font-semibold text-white tracking-tight truncate leading-tight">
                  {activeConditionLabel}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-white/75 font-medium truncate mt-0.5 tabular-nums">
                  <span>Hissedilen {Math.round(activeApparentTemp ?? activeTemp ?? 0)}°</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {Math.round(weather.tempMin ?? activeTemp ?? 0)}° /{' '}
                    {Math.round(weather.tempMax ?? activeTemp ?? 0)}°
                  </span>
                  <span className="hidden xs:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden xs:inline">{currentSeasonLabel}</span>
                </div>
              </div>
            </div>

            {!isCurrentTime && (
              <button
                type="button"
                onClick={() => setSelectedHourOffset(0)}
                className="h-9 px-3 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white border border-white/20 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Şu anki zamana dön"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Şu An</span>
              </button>
            )}
          </div>
        }
      />

      {/* ============ 2. ATMOSPHERIC BODY CONTENT ============ */}
      <div
        className={`px-4 sm:px-6 pt-3 space-y-5 ${
          mode === 'modal'
            ? 'pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]'
            : 'pb-6'
        }`}
      >
        {/* Clean Source Switcher Segmented Control */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="Hava durumu veri kaynağı"
            className="inline-flex items-center p-1 rounded-xl bg-white/[0.06] border border-white/[0.09] w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSourceProvider === 'mgm'}
              onClick={() => onProviderChange?.('mgm')}
              disabled={isProviderSwitching}
              className={`flex-1 sm:flex-initial min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeSourceProvider === 'mgm'
                  ? 'bg-white/16 text-white shadow-sm'
                  : 'text-white/60 hover:text-white/90'
              }`}
            >
              <span>MGM Resmi</span>
              {isProviderSwitching && activeSourceProvider === 'mgm' && (
                <RefreshCw className="w-3 h-3 animate-spin" />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSourceProvider === 'openmeteo'}
              onClick={() => onProviderChange?.('openmeteo')}
              disabled={isProviderSwitching}
              className={`flex-1 sm:flex-initial min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeSourceProvider === 'openmeteo'
                  ? 'bg-white/16 text-white shadow-sm'
                  : 'text-white/60 hover:text-white/90'
              }`}
            >
              <span>Open-Meteo</span>
              {isProviderSwitching && activeSourceProvider === 'openmeteo' && (
                <RefreshCw className="w-3 h-3 animate-spin" />
              )}
            </button>
          </div>

          <div className="text-xs text-white/60 flex items-center gap-1.5 tabular-nums truncate">
            <span>
              {isCurrentTime
                ? obsTimeDisplay
                  ? `Son ölçüm ${obsTimeDisplay}`
                  : `Canlı · ${activeTimeStr}`
                : `${activeLabel} tahmini · ${activeTimeStr}`}
            </span>
            {weather.rain24h != null && weather.rain24h > 0 && isCurrentTime && (
              <>
                <span aria-hidden="true">·</span>
                <span>24s yağış {weather.rain24h.toFixed(1)} mm</span>
              </>
            )}
          </div>
        </div>

        {/* Quiet Fallback Notice when active */}
        {weather.fallbackNotice && (
          <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-amber-200/90 flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>{weather.fallbackNotice}</span>
          </div>
        )}

        {/* ============ 3. SAATLİK AKIŞ (INTERACTIVE TIMELINE) ============ */}
        {hourlyList.length > 0 && (
          <section aria-label="Saatlik tahmin" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white/95 tracking-tight">
                Saatlik tahmin
              </h2>
              <span className="text-xs text-white/50">
                Dioramı değiştirmek için saate dokunun
              </span>
            </div>

            <div
              className="flex items-stretch gap-2 overflow-x-auto overscroll-x-contain pb-1 scrollbar-none select-none -mx-1 px-1"
              style={{
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-x',
              }}
            >
              {hourlyList.map((item, idx) => {
                const cond = getWeatherConditionInfo(item.weatherCode, item.isDay);
                const IconComponent = cond.Icon;
                const isSelected = item.hourOffset === selectedHourOffset;

                return (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setSelectedHourOffset(item.hourOffset)}
                    aria-pressed={isSelected}
                    className={`shrink-0 min-w-[70px] sm:min-w-[76px] py-3 px-2 rounded-2xl border transition-all duration-150 flex flex-col items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/70 ${
                      isSelected
                        ? 'bg-white/[0.16] border-white/30 shadow-[0_6px_20px_rgba(0,0,0,0.22)]'
                        : 'bg-white/[0.045] border-white/[0.08] hover:bg-white/[0.09] hover:border-white/15'
                    }`}
                  >
                    <div className="text-center leading-tight">
                      <div
                        className={`text-[11px] font-semibold tabular-nums ${
                          isSelected ? 'text-white' : 'text-white/75'
                        }`}
                      >
                        {item.hourOffset === 0 ? 'Şu An' : item.timeStr}
                      </div>
                      <div className="text-[10px] text-white/45 tabular-nums mt-0.5">
                        {item.hourOffset === 0 ? item.timeStr : item.label}
                      </div>
                    </div>

                    <IconComponent className={`w-5 h-5 ${cond.color}`} strokeWidth={1.85} />

                    <div className="text-center leading-tight">
                      <div className="text-sm font-bold text-white tabular-nums">
                        {Math.round(item.temp)}°
                      </div>
                      <div className="text-[10px] text-sky-300/85 tabular-nums mt-0.5 min-h-[14px]">
                        {item.precipitationProb > 0 ? `%${item.precipitationProb}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ============ 4. 5 GÜNLÜK TAHMİN (THERMAL RANGE LIST) ============ */}
        {visibleDaily.length > 0 && (
          <section aria-label="5 günlük tahmin" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white/95 tracking-tight">
                {visibleDaily.length} günlük tahmin
              </h2>
              <span className="text-xs text-white/50">
                {activeSourceProvider === 'mgm' ? 'MGM Resmi' : 'ECMWF Model'}
              </span>
            </div>

            <div className="rounded-2xl bg-white/[0.05] border border-white/[0.09] divide-y divide-white/[0.07] overflow-hidden">
              {visibleDaily.map((d, dIdx) => {
                const dCond = getWeatherConditionInfo(d.weatherCode, 1);
                const DIcon = dCond.Icon;
                const leftPct = Math.max(
                  0,
                  Math.min(100, ((d.minTemp - globalDailyMin) / dailyTempSpan) * 100)
                );
                const widthPct = Math.max(
                  12,
                  Math.min(100 - leftPct, ((d.maxTemp - d.minTemp) / dailyTempSpan) * 100)
                );

                return (
                  <div
                    key={dIdx}
                    className="px-4 py-3 flex items-center justify-between gap-3 min-h-[50px]"
                  >
                    <div className="w-[88px] sm:w-[108px] shrink-0">
                      <div className="text-xs sm:text-sm font-semibold text-white leading-tight truncate">
                        {dIdx === 0 ? 'Bugün' : d.dayName}
                      </div>
                      <div className="text-[11px] text-white/45 tabular-nums">{d.dateStr}</div>
                    </div>

                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <DIcon
                        className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${dCond.color}`}
                        strokeWidth={1.85}
                      />
                      <span className="text-xs text-white/75 truncate">{d.conditionText}</span>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                      <span className="text-xs font-medium text-white/55 tabular-nums w-6 text-right">
                        {Math.round(d.minTemp)}°
                      </span>
                      <div className="w-16 sm:w-24 h-1.5 rounded-full bg-white/10 relative overflow-hidden">
                        <div
                          className="absolute inset-y-0 rounded-full"
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            background:
                              'linear-gradient(90deg, #60a5fa 0%, #38bdf8 45%, #fbbf24 100%)',
                          }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-white tabular-nums w-6 text-right">
                        {Math.round(d.maxTemp)}°
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ============ 5. ATMOSFERİK AYRINTILAR & GÜNEŞ DÖNGÜSÜ ============ */}
        <section aria-label="Atmosferik ayrıntılar" className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-white/95 tracking-tight">
              Atmosferik ayrıntılar
            </h2>
            <span className="text-xs text-white/50 tabular-nums">
              {isCurrentTime ? 'Anlık ölçüm' : `${activeLabel} (${activeTimeStr})`}
            </span>
          </div>

          <div className="rounded-2xl bg-white/[0.05] border border-white/[0.09] overflow-hidden divide-y divide-white/[0.07]">
            {/* Solar Daylight Horizon Arc */}
            <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-5">
                <div className="flex items-center gap-2">
                  <Sunrise className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={1.8} />
                  <div>
                    <div className="text-[11px] text-white/50">Gün doğumu</div>
                    <div className="text-sm font-semibold text-white tabular-nums">
                      {formatClock(weather.sunrise)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Sunset className="w-4 h-4 text-indigo-300 shrink-0" strokeWidth={1.8} />
                  <div>
                    <div className="text-[11px] text-white/50">Gün batımı</div>
                    <div className="text-sm font-semibold text-white tabular-nums">
                      {formatClock(weather.sunset)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3">
                <svg
                  viewBox="0 0 240 54"
                  className="w-36 sm:w-44 h-11 shrink-0 overflow-visible"
                  aria-hidden="true"
                >
                  <line
                    x1="8"
                    y1="46"
                    x2="232"
                    y2="46"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <path
                    d="M 16 46 Q 120 -6 224 46"
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="1.75"
                  />
                  <circle cx="16" cy="46" r="2.5" fill="rgba(252,211,77,0.65)" />
                  <circle cx="224" cy="46" r="2.5" fill="rgba(165,180,252,0.65)" />
                  {isSunAboveHorizon ? (
                    <>
                      <circle cx={sunArcX} cy={sunArcY} r="7.5" fill="rgba(251,191,36,0.25)" />
                      <circle cx={sunArcX} cy={sunArcY} r="3.8" fill="#fcd34d" />
                    </>
                  ) : (
                    <circle
                      cx={activeClockMin < riseMin ? 16 : 224}
                      cy={46}
                      r="3.2"
                      fill="#93c5fd"
                    />
                  )}
                </svg>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-white/50">Gün süresi</div>
                  <div className="text-xs font-semibold text-white/90 tabular-nums">
                    {daylightHours} sa {daylightRemMin} dk
                  </div>
                </div>
              </div>
            </div>

            {/* 6 Clean Hairline Metric Cells */}
            <div className="grid grid-cols-2 sm:grid-cols-3">
              <div className="p-3.5 sm:p-4 border-r border-b border-white/[0.07]">
                <div className="flex items-center gap-1.5 text-xs text-white/55">
                  <Thermometer className="w-3.5 h-3.5 text-rose-300/90 shrink-0" strokeWidth={1.8} />
                  <span>Hissedilen</span>
                </div>
                <div className="text-xl font-bold text-white tabular-nums mt-1.5">
                  {Math.round(activeApparentTemp)}°
                </div>
              </div>

              <div className="p-3.5 sm:p-4 border-b sm:border-r border-white/[0.07]">
                <div className="flex items-center gap-1.5 text-xs text-white/55">
                  <Umbrella className="w-3.5 h-3.5 text-sky-300 shrink-0" strokeWidth={1.8} />
                  <span>Yağış ihtimali</span>
                </div>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-xl font-bold text-sky-200 tabular-nums">
                    %{Math.round(activeRainChance)}
                  </span>
                  {isCurrentTime && weather.rainChanceMax !== undefined && (
                    <span className="text-[11px] text-white/45 tabular-nums truncate">
                      En çok %{Math.round(weather.rainChanceMax)}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 sm:p-4 border-r sm:border-r-0 border-b border-white/[0.07]">
                <div className="flex items-center gap-1.5 text-xs text-white/55">
                  <Droplets className="w-3.5 h-3.5 text-blue-300 shrink-0" strokeWidth={1.8} />
                  <span>Bağıl nem</span>
                </div>
                <div className="text-xl font-bold text-white tabular-nums mt-1.5">
                  %{Math.round(activeHumidity)}
                </div>
              </div>

              <div className="p-3.5 sm:p-4 border-b sm:border-b-0 sm:border-r border-white/[0.07]">
                <div className="flex items-center gap-1.5 text-xs text-white/55">
                  <Wind className="w-3.5 h-3.5 text-teal-300 shrink-0" strokeWidth={1.8} />
                  <span>Rüzgâr</span>
                </div>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-xl font-bold text-white tabular-nums">
                    {Math.round(activeWindSpeed)}
                    <span className="text-xs font-medium text-white/60 ml-1">km/s</span>
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-white/50 tabular-nums">
                    <Compass className="w-3 h-3 text-teal-300/80" />
                    {getWindCompassDirection(activeWindDirection)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 sm:p-4 border-r border-white/[0.07]">
                <div className="flex items-center gap-1.5 text-xs text-white/55">
                  <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" strokeWidth={1.8} />
                  <span>UV indeksi</span>
                </div>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-xl font-bold text-white tabular-nums">
                    {activeUv != null && !isNaN(activeUv) ? Number(activeUv).toFixed(1) : '0.0'}
                  </span>
                  <span className={`text-xs font-semibold ${uvLevel.color}`}>{uvLevel.text}</span>
                </div>
              </div>

              <div className="p-3.5 sm:p-4">
                <div className="flex items-center gap-1.5 text-xs text-white/55">
                  <Gauge className="w-3.5 h-3.5 text-cyan-300 shrink-0" strokeWidth={1.8} />
                  <span>Hava basıncı</span>
                </div>
                <div className="text-xl font-bold text-white tabular-nums mt-1.5">
                  {Math.round(activePressure ?? 1013)}
                  <span className="text-xs font-medium text-white/60 ml-1">hPa</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ 6. KAMPÜS REHBERİ NOTU ============ */}
        <div className="rounded-2xl bg-white/[0.045] border border-white/[0.08] px-4 py-3.5 flex items-start gap-3">
          <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" strokeWidth={1.8} />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white/90">Kampüs rehberi notu</div>
            <p className="text-xs text-white/70 mt-1 leading-relaxed">{getCampusTip()}</p>
          </div>
        </div>

        {/* Quiet Coordinate Footnote */}
        <div className="pt-1 flex items-center justify-between text-[11px] text-white/40 tabular-nums">
          <span>Kilis 7 Aralık Üniversitesi · 36.72°K, 37.12°D</span>
          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-white/70 hover:text-white transition-colors py-1 px-2 -mr-2 cursor-pointer"
            >
              Kapat
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
