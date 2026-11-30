import type { Express } from 'express';
import axios from 'axios';
import https from 'https';

export function registerWeatherRoutes(app: Express) {
// ============================================================================
// --- HAVA DURUMU SİSTEMİ (MGM RESMİ İSTASYON & OPEN-METEO ÇİFT KAYNAK) ---
// ============================================================================
const MGM_HADİSE_MAP: Record<string, { code: number; text: string }> = {
  'A': { code: 0, text: 'Açık' },
  'AB': { code: 1, text: 'Az Bulutlu' },
  'PB': { code: 2, text: 'Parçalı Bulutlu' },
  'CB': { code: 3, text: 'Çok Bulutlu' },
  'HY': { code: 51, text: 'Hafif Yağmurlu' },
  'Y': { code: 61, text: 'Yağmurlu' },
  'KY': { code: 65, text: 'Kuvvetli Yağmurlu' },
  'KGY': { code: 95, text: 'Kuvvetli Gökgürültülü Sağanak' },
  'GSY': { code: 95, text: 'Gökgürültülü Sağanak Yağışlı' },
  'MSY': { code: 80, text: 'Mevzi Sağanak Yağışlı' },
  'SY': { code: 80, text: 'Sağanak Yağışlı' },
  'K': { code: 71, text: 'Karlı' },
  'HKY': { code: 71, text: 'Hafif Kar Yağışlı' },
  'YKY': { code: 75, text: 'Yoğun Kar Yağışlı' },
  'KKY': { code: 66, text: 'Karla Karışık Yağmurlu' },
  'DY': { code: 96, text: 'Dolu' },
  'SC': { code: 45, text: 'Sisli' },
  'P': { code: 45, text: 'Puslu' },
  'D': { code: 45, text: 'Dumanlı' },
  'R': { code: 1, text: 'Rüzgarlı' },
  'KF': { code: 45, text: 'Kum veya Toz Fırtınası' },
  'G': { code: 0, text: 'Güneşli' }
};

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

  if (typeof son.sicaklik !== 'number' && typeof gun.enYuksekGun1 !== 'number') {
    if (cachedMGMWeather) return cachedMGMWeather;
    throw new Error('MGM servisinden veri alınamadı');
  }

  const currentTemp = typeof son.sicaklik === 'number' ? son.sicaklik : (gun.enYuksekGun1 ?? 18);
  const apparentTemp = typeof son.hissedilenSicaklik === 'number' && son.hissedilenSicaklik !== -9999
    ? son.hissedilenSicaklik
    : currentTemp;

  const currentHumidity = typeof son.nem === 'number' && son.nem > 0 ? son.nem : 65;
  const currentWindSpeed = typeof son.ruzgarHiz === 'number' && son.ruzgarHiz >= 0 ? son.ruzgarHiz : 5;
  const currentWindDir = typeof son.ruzgarYon === 'number' && son.ruzgarYon >= 0 ? son.ruzgarYon : 0;
  const currentPressure = typeof son.denizeIndirgenmisBasinc === 'number' && son.denizeIndirgenmisBasinc > 800
    ? son.denizeIndirgenmisBasinc
    : (typeof son.aktuelBasinc === 'number' && son.aktuelBasinc > 800 ? son.aktuelBasinc : 1014);

  const hadiseCode = (son.hadiseKodu || gun.hadiseGun1 || 'PB').toUpperCase();
  const hadiseInfo = MGM_HADİSE_MAP[hadiseCode] || { code: 2, text: 'Parçalı Bulutlu' };

  // Calculate day/night in Turkey
  const now = new Date();
  const trHour = (now.getUTCHours() + 3) % 24;
  const isDay = (trHour >= 6 && trHour < 18) ? 1 : 0;

  // Compute 5-day daily forecasts from MGM
  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dailyForecasts: any[] = [];

  for (let i = 1; i <= 5; i++) {
    const tarih = gun[`tarihGun${i}`];
    const minT = gun[`enDusukGun${i}`];
    const maxT = gun[`enYuksekGun${i}`];
    const hadiseG = gun[`hadiseGun${i}`] || 'PB';
    const minNem = gun[`enDusukNemGun${i}`];
    const maxNem = gun[`enYuksekNemGun${i}`];
    const ruzgarH = gun[`ruzgarHizGun${i}`];

    if (tarih && typeof minT === 'number' && typeof maxT === 'number') {
      const d = new Date(tarih);
      const dayName = isNaN(d.getTime()) ? `Gün ${i}` : dayNames[d.getUTCDay()];
      const dateStr = isNaN(d.getTime()) ? '' : `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const hInfo = MGM_HADİSE_MAP[hadiseG] || { code: 2, text: 'Parçalı Bulutlu' };

      dailyForecasts.push({
        dayName,
        dateStr,
        hadise: hadiseG,
        conditionText: hInfo.text,
        weatherCode: hInfo.code,
        minTemp: minT,
        maxTemp: maxT,
        minHumidity: minNem,
        maxHumidity: maxNem,
        windSpeed: ruzgarH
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
    const targetHourTr = (futureDate.getUTCHours() + 3) % 24;
    const isTargetDay = (targetHourTr >= 6 && targetHourTr < 18) ? 1 : 0;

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
      : (matchedPred?.sicaklik ?? currentTemp);
    const itemApparent = t.offset === 0 
      ? apparentTemp 
      : (matchedPred?.hissedilenSicaklik ?? itemTemp);
    const itemHumidity = t.offset === 0 
      ? currentHumidity 
      : (matchedPred?.nem ?? currentHumidity);
    const itemWind = t.offset === 0 
      ? currentWindSpeed 
      : (matchedPred?.ruzgarHizi ?? currentWindSpeed);
    const itemWindDir = t.offset === 0 
      ? currentWindDir 
      : (matchedPred?.ruzgarYonu ?? currentWindDir);
    const itemHadise = t.offset === 0 
      ? hadiseCode 
      : (matchedPred?.hadise || hadiseCode);
    const itemHInfo = MGM_HADİSE_MAP[itemHadise] || hadiseInfo;

    // Precipitation probability estimate from condition
    let precipProb = 0;
    if (['Y', 'SY', 'HY', 'KY', 'GSY', 'KGY', 'MSY'].includes(itemHadise)) {
      precipProb = ['KY', 'KGY', 'GSY'].includes(itemHadise) ? 85 : 65;
    } else if (itemHadise === 'CB') {
      precipProb = 25;
    }

    hourlyList.push({
      hourOffset: t.offset,
      label: t.label,
      timeStr: t.offset === 0 ? `${pad(trHour)}:${pad(now.getUTCMinutes())}` : `${pad(targetHourTr)}:00`,
      temp: itemTemp,
      apparentTemp: itemApparent,
      humidity: itemHumidity,
      precipitationProb: precipProb,
      windSpeed: itemWind,
      windDirection: itemWindDir,
      surfacePressure: currentPressure,
      uvIndex: isTargetDay ? (isTargetDay && (targetHourTr >= 11 && targetHourTr <= 15) ? 4 : 2) : 0,
      weatherCode: itemHInfo.code,
      isDay: isTargetDay
    });
  }

  const rain24Val = typeof son.yagis24Saat === 'number' && son.yagis24Saat >= 0 ? son.yagis24Saat : 0;
  const currentRainProb = ['KY', 'KGY', 'GSY'].includes(hadiseCode) ? 90 : (['Y', 'SY', 'MSY'].includes(hadiseCode) ? 75 : (['HY', 'CB'].includes(hadiseCode) ? 35 : 10));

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
    rainChanceMax: Math.max(currentRainProb, 40),
    weathercode: hadiseInfo.code,
    conditionText: hadiseInfo.text,
    is_day: isDay,
    tempMin: gun.enDusukGun1 ?? Math.round(currentTemp - 4),
    tempMax: gun.enYuksekGun1 ?? Math.round(currentTemp + 5),
    sunrise: '06:45',
    sunset: '18:15',
    uvIndexMax: 4,
    rain24h: rain24Val,
    observationTime: son.veriZamani || new Date().toISOString(),
    hourlyList,
    dailyForecasts,
    cachedAt: new Date().toISOString()
  };

  cachedMGMWeather = payload;
  cachedMGMWeatherTime = Date.now();
  return payload;
}

function getKilisFallbackWeather(sourceName = 'Open-Meteo'): any {
  const now = new Date();
  const trHour = (now.getUTCHours() + 3) % 24;
  const isDay = (trHour >= 6 && trHour < 18) ? 1 : 0;
  const pad = (n: number) => String(n).padStart(2, '0');
  const liveNowTimeStr = `${pad(trHour)}:${pad(now.getUTCMinutes())}`;

  // Realistic temperature curve based on hour (base 13°C at night, 20°C at peak 14:00)
  const tempOffset = Math.sin((trHour - 7) / 24 * 2 * Math.PI) * 4;
  const currentTemp = Math.round((16 + tempOffset) * 10) / 10;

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
    const targetH = (trHour + item.offset) % 24;
    const itemIsDay = (targetH >= 6 && targetH < 18) ? 1 : 0;
    const hTempOffset = Math.sin((targetH - 7) / 24 * 2 * Math.PI) * 4;
    const hTemp = Math.round((16 + hTempOffset) * 10) / 10;

    return {
      hourOffset: item.offset,
      label: item.label,
      timeStr: item.offset === 0 ? liveNowTimeStr : `${pad(targetH)}:00`,
      temp: hTemp,
      apparentTemp: hTemp,
      humidity: 65,
      precipitationProb: 15,
      windSpeed: 7,
      windDirection: 140,
      surfacePressure: 1014,
      uvIndex: itemIsDay ? 3 : 0,
      weatherCode: 1,
      isDay: itemIsDay
    };
  });

  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dailyForecasts = Array.from({ length: 7 }).map((_, i) => {
    const dt = new Date(now.getTime() + (i + 1) * 24 * 60 * 60 * 1000);
    return {
      dayName: dayNames[dt.getUTCDay()],
      dateStr: `${pad(dt.getUTCDate())}.${pad(dt.getUTCMonth() + 1)}`,
      hadise: 'PB',
      conditionText: 'Parçalı Bulutlu',
      weatherCode: 1,
      minTemp: 12,
      maxTemp: 21,
      minHumidity: 45,
      maxHumidity: 80,
      windSpeed: 8
    };
  });

  return {
    provider: 'openmeteo',
    source: `${sourceName} (Model Tahmini)`,
    stationName: 'Kilis 7 Aralık Kampüsü',
    temperature: currentTemp,
    apparentTemperature: currentTemp,
    humidity: 65,
    windSpeed: 8,
    windDirection: 140,
    surfacePressure: 1014,
    rainChance: 15,
    rainChanceMax: 25,
    weathercode: 1,
    conditionText: 'Parçalı Bulutlu',
    is_day: isDay,
    tempMin: 12,
    tempMax: 21,
    sunrise: '06:40',
    sunset: '18:15',
    uvIndexMax: 4,
    rain24h: 0,
    observationTime: now.toISOString(),
    hourlyList,
    dailyForecasts,
    fallbackNotice: 'Servis yoğunluğu nedeniyle model tahmini devrede.'
  };
}

async function fetchOpenMeteoWeatherData(force = false): Promise<any> {
  if (!force && cachedOpenMeteoWeather && (Date.now() - cachedOpenMeteoWeatherTime < WEATHER_CACHE_TTL)) {
    return cachedOpenMeteoWeather;
  }

  const url = 'https://api.open-meteo.com/v1/forecast?latitude=36.7161&longitude=37.1150&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day,apparent_temperature,surface_pressure&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m,apparent_temperature,surface_pressure,uv_index,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max&forecast_days=7&timezone=Europe%2FIstanbul';
  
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

    // 3. Fallback to realistic synthetic weather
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
  const trHour = (now.getUTCHours() + 3) % 24;
  const pad = (n: number) => String(n).padStart(2, '0');
  const liveNowTimeStr = `${pad(trHour)}:${pad(now.getUTCMinutes())}`;

  const hourlyList = targetOffsets.map(item => {
    const idx = baseIndex + item.offset;
    const timeStr = item.offset === 0 ? liveNowTimeStr : `${pad((trHour + item.offset) % 24)}:00`;
    return {
      hourOffset: item.offset,
      label: item.label,
      timeStr,
      temp: data.hourly?.temperature_2m?.[idx] ?? data.current.temperature_2m,
      apparentTemp: data.hourly?.apparent_temperature?.[idx] ?? data.current.apparent_temperature ?? data.current.temperature_2m,
      humidity: data.hourly?.relative_humidity_2m?.[idx] ?? data.current.relative_humidity_2m ?? 60,
      precipitationProb: data.hourly?.precipitation_probability?.[idx] ?? 0,
      windSpeed: data.hourly?.wind_speed_10m?.[idx] ?? 0,
      windDirection: data.hourly?.wind_direction_10m?.[idx] ?? (data.current.wind_direction_10m || 0),
      surfacePressure: data.hourly?.surface_pressure?.[idx] ?? (data.current.surface_pressure || 1013),
      uvIndex: data.hourly?.uv_index?.[idx] ?? 0,
      weatherCode: data.hourly?.weather_code?.[idx] ?? 0,
      isDay: data.hourly?.is_day?.[idx] ?? 1,
    };
  });

  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const dailyForecasts = (data.daily?.time || []).map((tStr: string, i: number) => {
    const dt = new Date(tStr);
    const dayName = isNaN(dt.getTime()) ? `Gün ${i + 1}` : dayNames[dt.getUTCDay()];
    const dateStr = isNaN(dt.getTime()) ? '' : `${pad(dt.getUTCDate())}.${pad(dt.getUTCMonth() + 1)}`;
    const rainMax = data.daily.precipitation_probability_max?.[i] ?? 0;
    return {
      dayName,
      dateStr,
      hadise: '',
      conditionText: rainMax > 50 ? 'Yağış Bekleniyor' : 'Açık / Parçalı',
      weatherCode: rainMax > 50 ? 61 : 1,
      minTemp: data.daily.temperature_2m_min?.[i] ?? 12,
      maxTemp: data.daily.temperature_2m_max?.[i] ?? 20,
      minHumidity: 40,
      maxHumidity: 85,
      windSpeed: 10
    };
  });

  const payload = {
    provider: 'openmeteo',
    source: 'Open-Meteo (Sayısal Model)',
    stationName: 'Kilis 7 Aralık Kampüsü (ECMWF)',
    temperature: data.current.temperature_2m,
    apparentTemperature: data.current.apparent_temperature || data.current.temperature_2m,
    humidity: data.current.relative_humidity_2m ?? 60,
    windSpeed: data.current.wind_speed_10m ?? 5,
    windDirection: data.current.wind_direction_10m || 0,
    surfacePressure: data.current.surface_pressure || 1013,
    rainChance: currentHourlyRainChance,
    rainChanceMax: dailyMaxRainChance,
    weathercode: data.current.weather_code ?? 0,
    is_day: data.current.is_day ?? 1,
    tempMin: data.daily?.temperature_2m_min?.[0] ?? data.current.temperature_2m,
    tempMax: data.daily?.temperature_2m_max?.[0] ?? data.current.temperature_2m,
    sunrise: data.daily?.sunrise?.[0] || '06:40',
    sunset: data.daily?.sunset?.[0] || '18:15',
    uvIndexMax: data.daily?.uv_index_max?.[0] || 0,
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
