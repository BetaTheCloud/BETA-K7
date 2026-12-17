import type { Express } from 'express';
import axios from 'axios';
import https from 'https';

export function registerWeatherRoutes(app: Express) {
// ============================================================================
// --- HAVA DURUMU SİSTEMİ (MGM RESMİ İSTASYON & OPEN-METEO ÇİFT KAYNAK) ---
// ============================================================================
const MGM_HADISE_MAP: Record<string, { code: number; text: string }> = {
  'A': { code: 0, text: 'Açık' },
  'ACIK': { code: 0, text: 'Açık' },
  'AÇIK': { code: 0, text: 'Açık' },
  'G': { code: 0, text: 'Güneşli' },
  'SCK': { code: 0, text: 'Sıcak' },
  'AB': { code: 1, text: 'Az Bulutlu' },
  'AZB': { code: 1, text: 'Az Bulutlu' },
  'SGK': { code: 1, text: 'Soğuk' },
  'R': { code: 1, text: 'Rüzgarlı' },
  'RZG': { code: 1, text: 'Rüzgarlı' },
  'KR': { code: 1, text: 'Kuvvetli Rüzgarlı' },
  'KRF': { code: 1, text: 'Kuvvetli Rüzgarlı' },
  'PB': { code: 2, text: 'Parçalı Bulutlu' },
  'PRCB': { code: 2, text: 'Parçalı Bulutlu' },
  'CB': { code: 3, text: 'Çok Bulutlu' },
  'CKB': { code: 3, text: 'Çok Bulutlu' },
  'KPL': { code: 3, text: 'Kapalı' },
  'P': { code: 45, text: 'Puslu' },
  'PUS': { code: 45, text: 'Puslu' },
  'SC': { code: 45, text: 'Sisli' },
  'SIS': { code: 45, text: 'Sisli' },
  'SİS': { code: 45, text: 'Sisli' },
  'D': { code: 45, text: 'Dumanlı' },
  'DMN': { code: 45, text: 'Dumanlı' },
  'KF': { code: 45, text: 'Kum veya Toz Fırtınası' },
  'TOZ': { code: 45, text: 'Toz Taşınımı' },
  'HY': { code: 51, text: 'Hafif Yağmurlu' },
  'HYG': { code: 51, text: 'Hafif Yağmurlu' },
  'Y': { code: 61, text: 'Yağmurlu' },
  'YGR': { code: 61, text: 'Yağmurlu' },
  'KY': { code: 65, text: 'Kuvvetli Yağmurlu' },
  'KYG': { code: 65, text: 'Kuvvetli Yağmurlu' },
  'KKY': { code: 66, text: 'Karla Karışık Yağmurlu' },
  'K': { code: 71, text: 'Karlı' },
  'KAR': { code: 71, text: 'Karlı' },
  'HKY': { code: 71, text: 'Hafif Kar Yağışlı' },
  'YKY': { code: 75, text: 'Yoğun Kar Yağışlı' },
  'MSY': { code: 80, text: 'Mevzi Sağanak Yağışlı' },
  'HSY': { code: 80, text: 'Hafif Sağanak Yağışlı' },
  'SY': { code: 80, text: 'Sağanak Yağışlı' },
  'SGN': { code: 80, text: 'Sağanak Yağışlı' },
  'KSY': { code: 82, text: 'Kuvvetli Sağanak Yağışlı' },
  'GSY': { code: 95, text: 'Gökgürültülü Sağanak Yağışlı' },
  'KGY': { code: 95, text: 'Kuvvetli Gökgürültülü Sağanak' },
  'F': { code: 95, text: 'Fırtınalı' },
  'FRT': { code: 95, text: 'Fırtınalı' },
  'DY': { code: 96, text: 'Dolu' },
  'DLU': { code: 96, text: 'Dolu' }
};

// Kilis 7 Aralık Kampüsü koordinatları (36.7161° N, 37.1150° E, UTC+3)
const KILIS_LAT = 36.7161;
const KILIS_LON = 37.1150;
const TURKEY_TZ_OFFSET_HOURS = 3;

// Kilis aylık iklim ortalamaları (yalnızca tüm canlı API'ler ulaşılamaz olduğunda yedek model olarak kullanılır)
const KILIS_MONTHLY_CLIMATE: Record<number, { min: number; max: number; humidity: number; rainProb: number; code: number; hadise: string; conditionText: string }> = {
  0:  { min: 2,  max: 10, humidity: 74, rainProb: 30, code: 2, hadise: 'PB', conditionText: 'Parçalı Bulutlu' },
  1:  { min: 3,  max: 12, humidity: 70, rainProb: 25, code: 2, hadise: 'PB', conditionText: 'Parçalı Bulutlu' },
  2:  { min: 6,  max: 16, humidity: 64, rainProb: 20, code: 2, hadise: 'PB', conditionText: 'Parçalı Bulutlu' },
  3:  { min: 10, max: 22, humidity: 58, rainProb: 15, code: 1, hadise: 'AB', conditionText: 'Az Bulutlu' },
  4:  { min: 15, max: 28, humidity: 50, rainProb: 10, code: 1, hadise: 'AB', conditionText: 'Az Bulutlu' },
  5:  { min: 20, max: 34, humidity: 42, rainProb: 5,  code: 0, hadise: 'A',  conditionText: 'Açık' },
  6:  { min: 23, max: 38, humidity: 38, rainProb: 5,  code: 0, hadise: 'A',  conditionText: 'Açık' },
  7:  { min: 23, max: 38, humidity: 40, rainProb: 5,  code: 0, hadise: 'A',  conditionText: 'Açık' },
  8:  { min: 19, max: 33, humidity: 45, rainProb: 5,  code: 0, hadise: 'A',  conditionText: 'Açık' },
  9:  { min: 14, max: 26, humidity: 54, rainProb: 15, code: 1, hadise: 'AB', conditionText: 'Az Bulutlu' },
  10: { min: 8,  max: 18, humidity: 66, rainProb: 25, code: 2, hadise: 'PB', conditionText: 'Parçalı Bulutlu' },
  11: { min: 4,  max: 12, humidity: 74, rainProb: 30, code: 2, hadise: 'PB', conditionText: 'Parçalı Bulutlu' }
};

function getKilisSolarInfo(date: Date = new Date()) {
  // Compute Turkey local calendar day-of-year (UTC+3)
  const trDate = new Date(date.getTime() + TURKEY_TZ_OFFSET_HOURS * 3600 * 1000);
  const year = trDate.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const currentDayUtc = Date.UTC(year, trDate.getUTCMonth(), trDate.getUTCDate());
  const dayOfYear = Math.floor((currentDayUtc - startOfYear) / 86400000) + 1;

  const deg2rad = Math.PI / 180;
  const rad2deg = 180 / Math.PI;
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = KILIS_LAT * deg2rad;
  const cosHaRaw =
    Math.cos(90.833 * deg2rad) / (Math.cos(latRad) * Math.cos(decl)) -
    Math.tan(latRad) * Math.tan(decl);
  const cosHa = Math.max(-1, Math.min(1, cosHaRaw));
  const haDeg = Math.acos(cosHa) * rad2deg;

  const solarNoonMin = 720 - 4 * KILIS_LON - eqTime + TURKEY_TZ_OFFSET_HOURS * 60;
  const sunriseMin = Math.round(solarNoonMin - 4 * haDeg);
  const sunsetMin = Math.round(solarNoonMin + 4 * haDeg);

  const fmtMin = (totalMin: number) => {
    const normalized = ((totalMin % 1440) + 1440) % 1440;
    const h = Math.floor(normalized / 60);
    const m = normalized % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  // Clear-sky solar noon UV index for Kilis latitude
  const declDeg = decl * rad2deg;
  const maxElevDeg = Math.max(5, 90 - Math.abs(KILIS_LAT - declDeg));
  const clearSkyPeakUv = Math.max(
    1.5,
    Math.round(11.2 * Math.pow(Math.sin(maxElevDeg * deg2rad), 2.2) * 10) / 10
  );

  return {
    sunrise: fmtMin(sunriseMin),
    sunset: fmtMin(sunsetMin),
    sunriseMin,
    sunsetMin,
    clearSkyPeakUv,
    trYear: year,
    trMonth: trDate.getUTCMonth(),
    trDay: trDate.getUTCDate(),
    trHour: trDate.getUTCHours(),
    trMinute: trDate.getUTCMinutes(),
    trMinutesOfDay: trDate.getUTCHours() * 60 + trDate.getUTCMinutes()
  };
}

function estimateUvForWeatherCode(
  clearSkyPeakUv: number,
  minutesOfDay: number,
  sunriseMin: number,
  sunsetMin: number,
  weatherCode: number
): number {
  if (minutesOfDay <= sunriseMin || minutesOfDay >= sunsetMin) return 0;
  const dayProgress = (minutesOfDay - sunriseMin) / Math.max(1, sunsetMin - sunriseMin);
  const solarCurve = Math.pow(Math.max(0, Math.sin(dayProgress * Math.PI)), 1.3);
  let cloudFactor = 1.0;
  if (weatherCode === 1) cloudFactor = 0.9;
  else if (weatherCode === 2) cloudFactor = 0.78;
  else if (weatherCode === 3 || weatherCode === 45 || weatherCode === 48) cloudFactor = 0.52;
  else if (weatherCode >= 51) cloudFactor = 0.35;
  return Math.round(clearSkyPeakUv * solarCurve * cloudFactor * 10) / 10;
}

function estimatePrecipProbFromHadise(hadise: string): number {
  const code = (hadise || '').trim().toUpperCase();
  if (['KY', 'KYG', 'KSY', 'KGY', 'GSY', 'YKY', 'F', 'FRT', 'DY', 'DLU'].includes(code)) return 85;
  if (['Y', 'YGR', 'SY', 'SGN', 'MSY', 'HSY', 'K', 'KAR', 'KKY', 'HKY'].includes(code)) return 65;
  if (['HY', 'HYG'].includes(code)) return 45;
  if (['CB', 'CKB', 'KPL'].includes(code)) return 25;
  if (['P', 'PUS', 'SC', 'SIS', 'SİS'].includes(code)) return 15;
  if (['PB', 'PRCB'].includes(code)) return 10;
  return 5;
}

function describeOpenMeteoWmoCode(code: number, rainMax: number): string {
  if (code === 0) return 'Açık & Güneşli';
  if (code === 1) return 'Az Bulutlu';
  if (code === 2) return 'Parçalı Bulutlu';
  if (code === 3) return 'Çok Bulutlu';
  if (code === 45 || code === 48) return 'Sisli / Puslu';
  if (code >= 51 && code <= 57) return 'Hafif Çisenti';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Yağışlı';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'Kar Yağışlı';
  if (code >= 95) return 'Gök Gürültülü Sağanak';
  return rainMax > 50 ? 'Yağış Bekleniyor' : 'Parçalı Bulutlu';
}

function normalizeMgmHadiseCode(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned || cleaned === '-9999' || cleaned === 'NULL') return '';
  return cleaned;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatClockHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const part = raw.includes('T') ? raw.split('T')[1] : raw;
  const match = part?.match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  return `${String(Number(match[1])).padStart(2, '0')}:${match[2]}`;
}

let cachedMGMWeather: any = null;
let cachedMGMWeatherTime = 0;
let cachedOpenMeteoWeather: any = null;
let cachedOpenMeteoWeatherTime = 0;
const WEATHER_CACHE_TTL = 10 * 60 * 1000; // 10 minutes cache

const mgmAxiosHeaders = {
  'Origin': 'https://www.mgm.gov.tr',
  'Referer': 'https://www.mgm.gov.tr/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*'
};

async function fetchMGMWeatherData(force = false): Promise<any> {
  if (!force && cachedMGMWeather && (Date.now() - cachedMGMWeatherTime < WEATHER_CACHE_TTL)) {
    return cachedMGMWeather;
  }

  const [sonRes, saatRes, gunRes] = await Promise.all([
    axios.get('https://servis.mgm.gov.tr/web/sondurumlar?istno=17262', { headers: mgmAxiosHeaders, timeout: 8000 })
      .catch(() => axios.get('https://servis.mgm.gov.tr/web/sondurumlar?istno=17260', { headers: mgmAxiosHeaders, timeout: 8000 }))
      .catch(() => ({ data: [] })),
    axios.get('https://servis.mgm.gov.tr/web/tahminler/saatlik?istno=17262', { headers: mgmAxiosHeaders, timeout: 8000 })
      .catch(() => ({ data: [] })),
    axios.get('https://servis.mgm.gov.tr/web/tahminler/gunluk?istno=97901', { headers: mgmAxiosHeaders, timeout: 8000 })
      .catch(() => axios.get('https://servis.mgm.gov.tr/web/tahminler/gunluk?istno=17260', { headers: mgmAxiosHeaders, timeout: 8000 }))
      .catch(() => ({ data: [] }))
  ]);

  const son = sonRes.data?.[0] || {};
  const gun = gunRes.data?.[0] || {};
  const saatObj = saatRes.data?.[0] || {};
  const saatTahminler: any[] = Array.isArray(saatObj.tahmin) ? saatObj.tahmin : [];

  if (typeof son.sicaklik !== 'number' && typeof gun.enYuksekGun0 !== 'number' && typeof gun.enYuksekGun1 !== 'number') {
    if (cachedMGMWeather) return cachedMGMWeather;
    throw new Error('MGM servisinden veri alınamadı');
  }

  const now = new Date();
  const solar = getKilisSolarInfo(now);
  const trHour = solar.trHour;
  const isDay = (solar.trMinutesOfDay >= solar.sunriseMin && solar.trMinutesOfDay < solar.sunsetMin) ? 1 : 0;

  // Determine whether MGM's Gun0 corresponds to today in Turkey local time (or is available)
  const todayIsoTr = `${solar.trYear}-${String(solar.trMonth + 1).padStart(2, '0')}-${String(solar.trDay).padStart(2, '0')}`;
  const hasTodayGun0 =
    typeof gun.enDusukGun0 === 'number' &&
    typeof gun.enYuksekGun0 === 'number' &&
    (!gun.tarihGun0 || String(gun.tarihGun0).slice(0, 10) === todayIsoTr);

  const todayMinTemp = hasTodayGun0 ? gun.enDusukGun0 : gun.enDusukGun1;
  const todayMaxTemp = hasTodayGun0 ? gun.enYuksekGun0 : gun.enYuksekGun1;
  const todayHadise = normalizeMgmHadiseCode(hasTodayGun0 ? gun.hadiseGun0 : gun.hadiseGun1);

  const currentTemp = round1(
    typeof son.sicaklik === 'number' && son.sicaklik !== -9999
      ? son.sicaklik
      : (todayMaxTemp ?? KILIS_MONTHLY_CLIMATE[solar.trMonth].max)
  );
  const apparentTemp = round1(
    typeof son.hissedilenSicaklik === 'number' && son.hissedilenSicaklik !== -9999
      ? son.hissedilenSicaklik
      : currentTemp
  );

  const currentHumidity = Math.round(
    typeof son.nem === 'number' && son.nem > 0 && son.nem <= 100 ? son.nem : 65
  );
  const currentWindSpeed = round1(
    typeof son.ruzgarHiz === 'number' && son.ruzgarHiz >= 0 ? son.ruzgarHiz : 5
  );
  const currentWindDir = Math.round(
    typeof son.ruzgarYon === 'number' && son.ruzgarYon >= 0 ? son.ruzgarYon : 0
  );
  const currentPressure = round1(
    typeof son.denizeIndirgenmisBasinc === 'number' && son.denizeIndirgenmisBasinc > 800
      ? son.denizeIndirgenmisBasinc
      : (typeof son.aktuelBasinc === 'number' && son.aktuelBasinc > 800 ? son.aktuelBasinc : 1014)
  );

  const hadiseCode = normalizeMgmHadiseCode(son.hadiseKodu) || todayHadise || 'PB';
  const hadiseInfo = MGM_HADISE_MAP[hadiseCode] || { code: 2, text: 'Parçalı Bulutlu' };

  // Compute 5 unique daily forecasts from MGM across Gun0..Gun5 (deduplicating when Gun0 and Gun1 share today's date)
  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dailyForecasts: any[] = [];
  const seenDailyDates = new Set<string>();

  for (let i = 0; i <= 5 && dailyForecasts.length < 5; i++) {
    const tarih = gun[`tarihGun${i}`];
    const minT = gun[`enDusukGun${i}`];
    const maxT = gun[`enYuksekGun${i}`];
    const hadiseG = normalizeMgmHadiseCode(gun[`hadiseGun${i}`]) || 'PB';
    const minNem = gun[`enDusukNemGun${i}`];
    const maxNem = gun[`enYuksekNemGun${i}`];
    const ruzgarH = gun[`ruzgarHizGun${i}`];

    if (tarih && typeof minT === 'number' && typeof maxT === 'number') {
      const d = new Date(tarih);
      if (isNaN(d.getTime())) continue;
      // If timestamp is e.g. 21:00Z (midnight UTC+3), shift to Turkey local day; if 00:00Z date-only, keep UTC day
      const effectiveDate =
        d.getUTCHours() >= 18
          ? new Date(d.getTime() + TURKEY_TZ_OFFSET_HOURS * 3600 * 1000)
          : d;
      const isoDayKey = `${effectiveDate.getUTCFullYear()}-${String(effectiveDate.getUTCMonth() + 1).padStart(2, '0')}-${String(effectiveDate.getUTCDate()).padStart(2, '0')}`;
      if (seenDailyDates.has(isoDayKey)) continue;
      seenDailyDates.add(isoDayKey);

      const dayName = dayNames[effectiveDate.getUTCDay()];
      const dateStr = `${String(effectiveDate.getUTCDate()).padStart(2, '0')}.${String(effectiveDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const hInfo = MGM_HADISE_MAP[hadiseG] || { code: 2, text: 'Parçalı Bulutlu' };

      dailyForecasts.push({
        dayName,
        dateStr,
        hadise: hadiseG,
        conditionText: hInfo.text,
        weatherCode: hInfo.code,
        minTemp: round1(minT),
        maxTemp: round1(maxT),
        minHumidity: typeof minNem === 'number' ? Math.round(minNem) : undefined,
        maxHumidity: typeof maxNem === 'number' ? Math.round(maxNem) : undefined,
        windSpeed: typeof ruzgarH === 'number' ? round1(ruzgarH) : undefined
      });
    }
  }

  // Construct target offsets hourly items (+0, +1, +2, +3, +4, +6, +8, +12, +24)
  const targetOffsets = [
    { offset: 0, label: 'Şu An' },
    { offset: 1, label: '+1 Saat' },
    { offset: 2, label: '+2 Saat' },
    { offset: 3, label: '+3 Saat' },
    { offset: 4, label: '+4 Saat' },
    { offset: 6, label: '+6 Saat' },
    { offset: 8, label: '+8 Saat' },
    { offset: 12, label: '+12 Saat' },
    { offset: 24, label: '+24 Saat' }
  ];

  const hourlyList: any[] = [];
  const pad = (n: number) => String(n).padStart(2, '0');

  for (const t of targetOffsets) {
    const futureDate = new Date(now.getTime() + t.offset * 60 * 60 * 1000);
    const futureSolar = getKilisSolarInfo(futureDate);
    const targetHourTr = futureSolar.trHour;
    const targetMinutes = t.offset === 0 ? solar.trMinutesOfDay : targetHourTr * 60;
    const isTargetDay = (targetMinutes >= futureSolar.sunriseMin && targetMinutes < futureSolar.sunsetMin) ? 1 : 0;

    // Find best match in MGM 3-hourly predictions
    let matchedPred = saatTahminler.find((p: any) => {
      if (!p.tarih) return false;
      const pDate = new Date(p.tarih);
      return Math.abs(pDate.getTime() - futureDate.getTime()) <= 90 * 60 * 1000;
    });

    if (!matchedPred && saatTahminler.length > 0) {
      matchedPred = saatTahminler.reduce((prev: any, curr: any) => {
        const prevDiff = Math.abs(new Date(prev.tarih).getTime() - futureDate.getTime());
        const currDiff = Math.abs(new Date(curr.tarih).getTime() - futureDate.getTime());
        return currDiff < prevDiff ? curr : prev;
      }, saatTahminler[0]);
    }

    const itemTemp = t.offset === 0
      ? currentTemp
      : (typeof matchedPred?.sicaklik === 'number' ? matchedPred.sicaklik : currentTemp);
    const itemApparent = t.offset === 0
      ? apparentTemp
      : (typeof matchedPred?.hissedilenSicaklik === 'number' && matchedPred.hissedilenSicaklik !== -9999 ? matchedPred.hissedilenSicaklik : itemTemp);
    const itemHumidity = t.offset === 0
      ? currentHumidity
      : (typeof matchedPred?.nem === 'number' ? matchedPred.nem : currentHumidity);
    const itemWind = t.offset === 0
      ? currentWindSpeed
      : (typeof matchedPred?.ruzgarHizi === 'number' ? matchedPred.ruzgarHizi : currentWindSpeed);
    const itemWindDir = t.offset === 0
      ? currentWindDir
      : (typeof matchedPred?.ruzgarYonu === 'number' ? matchedPred.ruzgarYonu : currentWindDir);
    const itemHadise = t.offset === 0
      ? hadiseCode
      : (normalizeMgmHadiseCode(matchedPred?.hadise) || hadiseCode);
    const itemHInfo = MGM_HADISE_MAP[itemHadise] || hadiseInfo;

    const precipProb = estimatePrecipProbFromHadise(itemHadise);
    const itemUv = estimateUvForWeatherCode(
      futureSolar.clearSkyPeakUv,
      targetMinutes,
      futureSolar.sunriseMin,
      futureSolar.sunsetMin,
      itemHInfo.code
    );

    hourlyList.push({
      hourOffset: t.offset,
      label: t.label,
      timeStr: t.offset === 0 ? `${pad(trHour)}:${pad(solar.trMinute)}` : `${pad(targetHourTr)}:00`,
      temp: round1(itemTemp),
      apparentTemp: round1(itemApparent),
      humidity: Math.round(itemHumidity),
      precipitationProb: Math.round(precipProb),
      windSpeed: round1(itemWind),
      windDirection: Math.round(itemWindDir),
      surfacePressure: round1(currentPressure),
      uvIndex: round1(itemUv),
      weatherCode: itemHInfo.code,
      isDay: isTargetDay
    });
  }

  const rain24Val = typeof son.yagis24Saat === 'number' && son.yagis24Saat >= 0 ? son.yagis24Saat : 0;
  const recentRain1h = typeof son.yagis1Saat === 'number' && son.yagis1Saat > 0;
  const currentRainProb = Math.max(
    estimatePrecipProbFromHadise(hadiseCode),
    recentRain1h ? 70 : 0
  );
  const maxHourlyRainProb = hourlyList.reduce((max, item) => Math.max(max, item.precipitationProb || 0), currentRainProb);
  const dailyRainProb = todayHadise ? estimatePrecipProbFromHadise(todayHadise) : currentRainProb;
  const rainChanceMax = Math.max(currentRainProb, maxHourlyRainProb, dailyRainProb);

  const todayWeatherCode = (MGM_HADISE_MAP[todayHadise] || hadiseInfo).code;
  const solarNoonMidMin = Math.round((solar.sunriseMin + solar.sunsetMin) / 2);
  const uvIndexMax = estimateUvForWeatherCode(
    solar.clearSkyPeakUv,
    solarNoonMidMin,
    solar.sunriseMin,
    solar.sunsetMin,
    todayWeatherCode
  );

  const payload = {
    provider: 'mgm',
    source: 'MGM (Resmi İstasyon)',
    stationName: 'Kilis Merkez İstasyonu (17262)',
    temperature: currentTemp,
    apparentTemperature: apparentTemp,
    humidity: currentHumidity,
    windSpeed: currentWindSpeed,
    windDirection: currentWindDir,
    surfacePressure: currentPressure,
    rainChance: currentRainProb,
    rainChanceMax,
    weathercode: hadiseInfo.code,
    conditionText: hadiseInfo.text,
    is_day: isDay,
    tempMin: typeof todayMinTemp === 'number' ? todayMinTemp : Math.round(currentTemp - 4),
    tempMax: typeof todayMaxTemp === 'number' ? todayMaxTemp : Math.round(currentTemp + 5),
    sunrise: solar.sunrise,
    sunset: solar.sunset,
    uvIndexMax,
    rain24h: rain24Val,
    observationTime: son.veriZamani || now.toISOString(),
    hourlyList,
    dailyForecasts,
    cachedAt: now.toISOString()
  };

  cachedMGMWeather = payload;
  cachedMGMWeatherTime = Date.now();
  return payload;
}

function getKilisFallbackWeather(sourceName = 'Open-Meteo'): any {
  const now = new Date();
  const solar = getKilisSolarInfo(now);
  const trHour = solar.trHour;
  const isDay = (solar.trMinutesOfDay >= solar.sunriseMin && solar.trMinutesOfDay < solar.sunsetMin) ? 1 : 0;
  const pad = (n: number) => String(n).padStart(2, '0');
  const liveNowTimeStr = `${pad(trHour)}:${pad(solar.trMinute)}`;

  // Use Kilis's monthly climate averages instead of static spring temperatures
  const climate = KILIS_MONTHLY_CLIMATE[solar.trMonth] || KILIS_MONTHLY_CLIMATE[11];
  const avgTemp = (climate.min + climate.max) / 2;
  const halfAmp = Math.max(2, (climate.max - climate.min) / 2);

  // Realistic diurnal curve (minimum around 06:00, peak around 14:30)
  const tempAtHour = (hour: number) =>
    Math.round((avgTemp + Math.sin(((hour - 8.5) / 24) * 2 * Math.PI) * halfAmp) * 10) / 10;

  const currentTemp = tempAtHour(trHour + solar.trMinute / 60);

  const targetOffsets = [
    { offset: 0, label: 'Şu An' },
    { offset: 1, label: '+1 Saat' },
    { offset: 2, label: '+2 Saat' },
    { offset: 3, label: '+3 Saat' },
    { offset: 4, label: '+4 Saat' },
    { offset: 6, label: '+6 Saat' },
    { offset: 8, label: '+8 Saat' },
    { offset: 12, label: '+12 Saat' },
    { offset: 24, label: '+24 Saat' }
  ];

  const hourlyList = targetOffsets.map(item => {
    const futureDate = new Date(now.getTime() + item.offset * 60 * 60 * 1000);
    const fSolar = getKilisSolarInfo(futureDate);
    const targetH = fSolar.trHour;
    const targetMinutes = item.offset === 0 ? solar.trMinutesOfDay : targetH * 60;
    const itemIsDay = (targetMinutes >= fSolar.sunriseMin && targetMinutes < fSolar.sunsetMin) ? 1 : 0;
    const hTemp = item.offset === 0 ? currentTemp : tempAtHour(targetH);

    return {
      hourOffset: item.offset,
      label: item.label,
      timeStr: item.offset === 0 ? liveNowTimeStr : `${pad(targetH)}:00`,
      temp: hTemp,
      apparentTemp: hTemp,
      humidity: climate.humidity,
      precipitationProb: climate.rainProb,
      windSpeed: 7,
      windDirection: 140,
      surfacePressure: 1014,
      uvIndex: estimateUvForWeatherCode(fSolar.clearSkyPeakUv, targetMinutes, fSolar.sunriseMin, fSolar.sunsetMin, climate.code),
      weatherCode: climate.code,
      isDay: itemIsDay
    };
  });

  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dailyForecasts = Array.from({ length: 5 }).map((_, i) => {
    const dt = new Date(now.getTime() + i * 24 * 60 * 60 * 1000 + TURKEY_TZ_OFFSET_HOURS * 3600 * 1000);
    return {
      dayName: dayNames[dt.getUTCDay()],
      dateStr: `${pad(dt.getUTCDate())}.${pad(dt.getUTCMonth() + 1)}`,
      hadise: climate.hadise,
      conditionText: climate.conditionText,
      weatherCode: climate.code,
      minTemp: climate.min,
      maxTemp: climate.max,
      minHumidity: Math.max(25, climate.humidity - 18),
      maxHumidity: Math.min(95, climate.humidity + 15),
      windSpeed: 8
    };
  });

  const solarNoonMidMin = Math.round((solar.sunriseMin + solar.sunsetMin) / 2);
  const uvIndexMax = estimateUvForWeatherCode(
    solar.clearSkyPeakUv,
    solarNoonMidMin,
    solar.sunriseMin,
    solar.sunsetMin,
    climate.code
  );

  return {
    provider: 'openmeteo',
    source: `${sourceName} (Model Tahmini)`,
    stationName: 'Kilis 7 Aralık Kampüsü',
    temperature: currentTemp,
    apparentTemperature: currentTemp,
    humidity: climate.humidity,
    windSpeed: 8,
    windDirection: 140,
    surfacePressure: 1014,
    rainChance: climate.rainProb,
    rainChanceMax: Math.min(80, climate.rainProb + 10),
    weathercode: climate.code,
    conditionText: climate.conditionText,
    is_day: isDay,
    tempMin: climate.min,
    tempMax: climate.max,
    sunrise: solar.sunrise,
    sunset: solar.sunset,
    uvIndexMax,
    rain24h: 0,
    observationTime: now.toISOString(),
    hourlyList,
    dailyForecasts,
    fallbackNotice: 'Servis yoğunluğu nedeniyle mevsim normallerine göre tahmin devrede.'
  };
}

async function fetchOpenMeteoWeatherData(force = false): Promise<any> {
  if (!force && cachedOpenMeteoWeather && (Date.now() - cachedOpenMeteoWeatherTime < WEATHER_CACHE_TTL)) {
    return cachedOpenMeteoWeather;
  }

  const url = 'https://api.open-meteo.com/v1/forecast?latitude=36.7161&longitude=37.1150&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day,apparent_temperature,pressure_msl,surface_pressure&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,apparent_temperature,pressure_msl,surface_pressure,uv_index,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset,uv_index_max&forecast_days=7&timezone=Europe%2FIstanbul';
  
  let data: any = null;
  try {
    const res = await axios.get(url, {
      timeout: 8000,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    data = res.data;
  } catch (fetchErr: any) {
    const status = fetchErr?.response?.status;
    console.warn(`Open-Meteo API notice (${status || fetchErr.message}), activating fallback.`);

    // 1. Return stale cache if available
    if (cachedOpenMeteoWeather) {
      return {
        ...cachedOpenMeteoWeather,
        fallbackNotice: 'Open-Meteo yoğunluğu nedeniyle son güncel tahmin sunuluyor.'
      };
    }

    // 2. Fallback to MGM live station data
    try {
      const mgmData = await fetchMGMWeatherData(false);
      if (mgmData && typeof mgmData.temperature === 'number') {
        return {
          ...mgmData,
          source: 'MGM (Open-Meteo Yedeği)',
          fallbackNotice: 'Open-Meteo geçici olarak meşgul olduğu için resmi MGM verisi gösteriliyor.'
        };
      }
    } catch {}

    // 3. Fallback to realistic monthly climate weather
    return getKilisFallbackWeather('Open-Meteo');
  }

  if (!data?.current || typeof data.current.temperature_2m !== 'number') {
    if (cachedOpenMeteoWeather) return cachedOpenMeteoWeather;
    return getKilisFallbackWeather('Open-Meteo');
  }

  const times: string[] = data.hourly?.time || [];
  const currentTimeIso = data.current?.time || '';
  const currentHourPrefix = currentTimeIso ? currentTimeIso.slice(0, 13) : '';
  let baseIndex = currentHourPrefix ? times.findIndex((t: string) => t.startsWith(currentHourPrefix)) : -1;
  if (baseIndex === -1 && currentTimeIso) {
    const nextIndex = times.findIndex((t: string) => t >= currentTimeIso);
    baseIndex = nextIndex > 0 ? nextIndex - 1 : 0;
  }
  if (baseIndex === -1) baseIndex = 0;

  const currentHourlyRainChance = data.hourly?.precipitation_probability?.[baseIndex] ?? 0;
  const dailyMaxRainChance = data.daily?.precipitation_probability_max?.[0] ?? currentHourlyRainChance;

  const targetOffsets = [
    { offset: 0, label: 'Şu An' },
    { offset: 1, label: '+1 Saat' },
    { offset: 2, label: '+2 Saat' },
    { offset: 3, label: '+3 Saat' },
    { offset: 4, label: '+4 Saat' },
    { offset: 6, label: '+6 Saat' },
    { offset: 8, label: '+8 Saat' },
    { offset: 12, label: '+12 Saat' },
    { offset: 24, label: '+24 Saat' }
  ];

  const now = new Date();
  const solar = getKilisSolarInfo(now);
  const trHour = solar.trHour;
  const pad = (n: number) => String(n).padStart(2, '0');
  const liveNowTimeStr = `${pad(trHour)}:${pad(solar.trMinute)}`;

  const currentPressureMsl = round1(
    typeof data.current.pressure_msl === 'number' && data.current.pressure_msl > 800
      ? data.current.pressure_msl
      : (typeof data.current.surface_pressure === 'number' && data.current.surface_pressure > 800
        ? data.current.surface_pressure
        : 1013)
  );
  const currentTempOm = round1(data.current.temperature_2m);
  const currentApparentOm = round1(data.current.apparent_temperature ?? data.current.temperature_2m);
  const currentHumidityOm = Math.round(data.current.relative_humidity_2m ?? 60);
  const currentWindOm = round1(data.current.wind_speed_10m ?? 5);
  const currentWindDirOm = Math.round(data.current.wind_direction_10m ?? 0);
  const currentWeatherCodeOm = data.current.weather_code ?? 0;
  const currentIsDayOm = data.current.is_day ?? 1;

  const hourlyList = targetOffsets.map(item => {
    const idx = baseIndex + item.offset;
    const isNow = item.offset === 0;
    const timeStr = isNow ? liveNowTimeStr : `${pad((trHour + item.offset) % 24)}:00`;
    const hourlyPressure = data.hourly?.pressure_msl?.[idx] ?? data.hourly?.surface_pressure?.[idx] ?? currentPressureMsl;
    return {
      hourOffset: item.offset,
      label: item.label,
      timeStr,
      temp: isNow ? currentTempOm : round1(data.hourly?.temperature_2m?.[idx] ?? currentTempOm),
      apparentTemp: isNow ? currentApparentOm : round1(data.hourly?.apparent_temperature?.[idx] ?? currentApparentOm),
      humidity: isNow ? currentHumidityOm : Math.round(data.hourly?.relative_humidity_2m?.[idx] ?? currentHumidityOm),
      precipitationProb: Math.round(data.hourly?.precipitation_probability?.[idx] ?? (isNow ? currentHourlyRainChance : 0)),
      windSpeed: isNow ? currentWindOm : round1(data.hourly?.wind_speed_10m?.[idx] ?? currentWindOm),
      windDirection: isNow ? currentWindDirOm : Math.round(data.hourly?.wind_direction_10m?.[idx] ?? currentWindDirOm),
      surfacePressure: isNow ? currentPressureMsl : round1(hourlyPressure),
      uvIndex: round1(data.hourly?.uv_index?.[idx] ?? 0),
      weatherCode: isNow ? currentWeatherCodeOm : (data.hourly?.weather_code?.[idx] ?? currentWeatherCodeOm),
      isDay: isNow ? currentIsDayOm : (data.hourly?.is_day?.[idx] ?? 1),
    };
  });

  // Group hourly humidity per calendar day (YYYY-MM-DD) for real daily min/max humidity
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
    const dayName = isNaN(dt.getTime()) ? `Gün ${i + 1}` : dayNames[dt.getUTCDay()];
    const dateStr = isNaN(dt.getTime()) ? '' : `${pad(dt.getUTCDate())}.${pad(dt.getUTCMonth() + 1)}`;
    const rainMax = Math.round(data.daily.precipitation_probability_max?.[i] ?? 0);
    const dailyCode = typeof data.daily.weather_code?.[i] === 'number'
      ? data.daily.weather_code[i]
      : (rainMax > 50 ? 61 : 1);
    const dayKey = typeof tStr === 'string' ? tStr.slice(0, 10) : '';
    const humBounds = dailyHumidityBounds.get(dayKey);
    const dailyWind = data.daily.wind_speed_10m_max?.[i];

    return {
      dayName,
      dateStr,
      hadise: '',
      conditionText: describeOpenMeteoWmoCode(dailyCode, rainMax),
      weatherCode: dailyCode,
      minTemp: round1(data.daily.temperature_2m_min?.[i] ?? currentTempOm),
      maxTemp: round1(data.daily.temperature_2m_max?.[i] ?? currentTempOm),
      minHumidity: humBounds ? Math.round(humBounds.min) : Math.max(25, currentHumidityOm - 15),
      maxHumidity: humBounds ? Math.round(humBounds.max) : Math.min(95, currentHumidityOm + 15),
      windSpeed: typeof dailyWind === 'number' ? round1(dailyWind) : currentWindOm
    };
  });

  const payload = {
    provider: 'openmeteo',
    source: 'Open-Meteo (Sayısal Model)',
    stationName: 'Kilis 7 Aralık Kampüsü (ECMWF)',
    temperature: currentTempOm,
    apparentTemperature: currentApparentOm,
    humidity: currentHumidityOm,
    windSpeed: currentWindOm,
    windDirection: currentWindDirOm,
    surfacePressure: currentPressureMsl,
    rainChance: Math.round(currentHourlyRainChance),
    rainChanceMax: Math.round(dailyMaxRainChance),
    weathercode: currentWeatherCodeOm,
    conditionText: describeOpenMeteoWmoCode(currentWeatherCodeOm, currentHourlyRainChance),
    is_day: currentIsDayOm,
    tempMin: round1(data.daily?.temperature_2m_min?.[0] ?? currentTempOm),
    tempMax: round1(data.daily?.temperature_2m_max?.[0] ?? currentTempOm),
    sunrise: formatClockHHMM(data.daily?.sunrise?.[0], solar.sunrise),
    sunset: formatClockHHMM(data.daily?.sunset?.[0], solar.sunset),
    uvIndexMax: round1(data.daily?.uv_index_max?.[0] ?? 0),
    hourlyList,
    dailyForecasts,
    cachedAt: new Date().toISOString()
  };

  cachedOpenMeteoWeather = payload;
  cachedOpenMeteoWeatherTime = Date.now();
  return payload;
}

app.get('/api/weather/mgm', async (req, res) => {
  try {
    const force = req.query.force === 'true';
    const data = await fetchMGMWeatherData(force);
    res.json(data);
  } catch (err: any) {
    console.warn('MGM API route fallback notice:', err.message);
    if (cachedMGMWeather) {
      return res.json(cachedMGMWeather);
    }
    try {
      const fallbackData = await fetchOpenMeteoWeatherData(false);
      res.json({ ...fallbackData, fallbackNotice: 'MGM yerine Open-Meteo sunuldu' });
    } catch {
      res.json(getKilisFallbackWeather('MGM'));
    }
  }
});

app.get('/api/weather/openmeteo', async (req, res) => {
  try {
    const force = req.query.force === 'true';
    const data = await fetchOpenMeteoWeatherData(force);
    res.json(data);
  } catch (err: any) {
    console.warn('Open-Meteo API route fallback notice:', err.message);
    if (cachedOpenMeteoWeather) {
      return res.json(cachedOpenMeteoWeather);
    }
    try {
      const mgmData = await fetchMGMWeatherData(false);
      return res.json({ ...mgmData, fallbackNotice: 'Open-Meteo yerine MGM sunuldu' });
    } catch {
      res.json(getKilisFallbackWeather('Open-Meteo'));
    }
  }
});

app.get('/api/weather', async (req, res) => {
  const source = ((req.query.source || 'mgm') as string).toLowerCase();
  const force = req.query.force === 'true';
  try {
    if (source === 'openmeteo' || source === 'open-meteo') {
      const data = await fetchOpenMeteoWeatherData(force);
      return res.json(data);
    }
    const data = await fetchMGMWeatherData(force);
    return res.json(data);
  } catch (err: any) {
    console.warn('Weather route fallback notice:', err.message);
    if (cachedMGMWeather) return res.json(cachedMGMWeather);
    if (cachedOpenMeteoWeather) return res.json(cachedOpenMeteoWeather);
    return res.json(getKilisFallbackWeather(source === 'openmeteo' ? 'Open-Meteo' : 'MGM'));
  }
});
}
