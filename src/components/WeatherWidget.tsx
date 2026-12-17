import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  Droplets,
  Wind,
  Umbrella,
  RefreshCw,
  Info,
} from './icons/AdaptiveIcon';
import CampusWeatherDiorama from './weather/CampusWeatherDiorama';
import {
  fetchWeatherBundle,
  getIstanbulTimeStr,
  readCachedDetailedWeather,
  readCachedWeather,
  readSavedWeatherProvider,
  type DetailedWeatherInfo,
  type WeatherData,
  type WeatherProvider,
} from '../lib/weatherClient';

export type { WeatherProvider };

interface WeatherWidgetProps {
  onWeatherChange?: (code: number, isDay: number) => void;
  variant?: 'compact' | 'hero';
}

export default function WeatherWidget({ onWeatherChange, variant = 'compact' }: WeatherWidgetProps) {
  const navigate = useNavigate();
  const [liveTimeStr, setLiveTimeStr] = useState<string>(() => getIstanbulTimeStr());

  useEffect(() => {
    const tick = () => setLiveTimeStr(getIstanbulTimeStr());
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, []);

  const [provider, setProvider] = useState<WeatherProvider>(() => readSavedWeatherProvider());
  const providerRef = useRef<WeatherProvider>(provider);

  const [weather, setWeather] = useState<WeatherData | null>(() => readCachedWeather());
  const [detailedWeather, setDetailedWeather] = useState<DetailedWeatherInfo | null>(() =>
    readCachedDetailedWeather()
  );

  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onWeatherChangeRef = useRef(onWeatherChange);
  useEffect(() => {
    onWeatherChangeRef.current = onWeatherChange;
  }, [onWeatherChange]);

  // Initial notify if cached weather is present
  useEffect(() => {
    if (weather) {
      onWeatherChangeRef.current?.(weather.weathercode, weather.is_day);
    }
  }, []);

  const isFetchingRef = useRef(false);
  const requestSeqRef = useRef(0);

  const fetchWeather = useCallback(async (force = false, targetProvider?: WeatherProvider) => {
    if (isFetchingRef.current && !force) return;
    isFetchingRef.current = true;
    const seq = ++requestSeqRef.current;
    if (force) {
      setIsRefreshing(true);
    }

    const activeProvider = targetProvider || providerRef.current;

    try {
      const { compact, detailed } = await fetchWeatherBundle(activeProvider, force);
      if (seq !== requestSeqRef.current) return;
      setWeather(compact);
      setDetailedWeather(detailed);
      onWeatherChangeRef.current?.(compact.weathercode, compact.is_day);
    } catch (err) {
      console.warn('Weather fetch error:', err);
    } finally {
      if (seq === requestSeqRef.current) {
        isFetchingRef.current = false;
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchWeather(false);

    // Otomatik arka plan güncellemesi: Her 10 dakikada bir sessizce yenile
    const intervalId = setInterval(() => {
      fetchWeather(false);
    }, 10 * 60 * 1000);

    const handleGlobalRefresh = () => {
      fetchWeather(true);
    };

    const handleGlobalProviderChange = (e: Event) => {
      const p = (e as CustomEvent<WeatherProvider>).detail;
      if ((p === 'mgm' || p === 'openmeteo') && p !== providerRef.current) {
        providerRef.current = p;
        setProvider(p);
        fetchWeather(true, p);
      }
    };

    window.addEventListener('k7_force_refreshed', handleGlobalRefresh);
    window.addEventListener('k7_weather_provider_changed', handleGlobalProviderChange);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('k7_force_refreshed', handleGlobalRefresh);
      window.removeEventListener('k7_weather_provider_changed', handleGlobalProviderChange);
    };
  }, [fetchWeather]);

  if (loading && !weather) {
    return (
      <div className="flex items-center gap-3 w-full sm:w-auto bg-white/5 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 shadow-sm animate-pulse">
        <div className="relative">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
            <CloudLightning className="w-5 h-5 animate-pulse" />
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="w-20 h-4 bg-white/20 rounded-md"></div>
          <div className="w-28 h-3 bg-white/10 rounded-md"></div>
        </div>
      </div>
    );
  }

  if (!weather) {
    return (
      <button
        type="button"
        onClick={() => fetchWeather(true)}
        className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 py-2 rounded-xl text-xs text-white cursor-pointer active:scale-95 transition-all"
        title="Hava durumunu yeniden yüklemek için dokunun"
      >
        <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
        <span>Hava Durumunu Yükle</span>
      </button>
    );
  }

  const getWeatherTheme = (code: number, isDay: number) => {
    switch (true) {
      case code === 0:
        return isDay
          ? {
              text: 'Açık & Güneşli',
              Icon: Sun,
              color: 'text-amber-400',
              bgColor: 'bg-amber-500/15 border-amber-500/30',
              glowAura: 'bg-amber-400/20',
              badge: 'bg-amber-500/20 text-amber-200 border-amber-500/30',
            }
          : {
              text: 'Açık Gece',
              Icon: Moon,
              color: 'text-indigo-300',
              bgColor: 'bg-indigo-500/15 border-indigo-500/30',
              glowAura: 'bg-indigo-500/20',
              badge: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/30',
            };
      case code === 1 || code === 2:
        return {
          text: 'Parçalı Bulutlu',
          Icon: CloudSun,
          color: 'text-sky-300',
          bgColor: 'bg-sky-500/15 border-sky-500/30',
          glowAura: 'bg-sky-400/20',
          badge: 'bg-sky-500/20 text-sky-200 border-sky-500/30',
        };
      case code === 3:
        return {
          text: 'Çok Bulutlu',
          Icon: Cloud,
          color: 'text-stone-200',
          bgColor: 'bg-stone-500/15 border-stone-400/30',
          glowAura: 'bg-stone-400/20',
          badge: 'bg-stone-500/20 text-stone-200 border-stone-400/30',
        };
      case code === 45 || code === 48:
        return {
          text: 'Puslu / Sisli',
          Icon: CloudFog,
          color: 'text-teal-200',
          bgColor: 'bg-teal-500/15 border-teal-400/30',
          glowAura: 'bg-teal-400/20',
          badge: 'bg-teal-500/20 text-teal-200 border-teal-400/30',
        };
      case code >= 51 && code <= 57:
        return {
          text: 'Hafif Çisenti',
          Icon: CloudDrizzle,
          color: 'text-cyan-300',
          bgColor: 'bg-cyan-500/15 border-cyan-400/30',
          glowAura: 'bg-cyan-400/20',
          badge: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30',
        };
      case (code >= 61 && code <= 67) || (code >= 80 && code <= 82):
        return {
          text: code === 66 || code === 67 ? 'Karla Karışık Yağmur' : 'Sağanak Yağışlı',
          Icon: CloudRain,
          color: 'text-blue-300',
          bgColor: 'bg-blue-500/15 border-blue-400/30',
          glowAura: 'bg-blue-500/20',
          badge: 'bg-blue-500/20 text-blue-200 border-blue-400/30',
        };
      case (code >= 71 && code <= 77) || (code >= 85 && code <= 86):
        return {
          text: 'Kar Yağışlı',
          Icon: CloudSnow,
          color: 'text-cyan-200',
          bgColor: 'bg-cyan-400/15 border-cyan-300/30',
          glowAura: 'bg-cyan-300/20',
          badge: 'bg-cyan-500/20 text-cyan-100 border-cyan-300/30',
        };
      case code >= 95:
        return {
          text: 'Gök Gürültülü Fırtına',
          Icon: CloudLightning,
          color: 'text-amber-300',
          bgColor: 'bg-amber-500/20 border-amber-500/40',
          glowAura: 'bg-purple-500/30',
          badge: 'bg-purple-500/25 text-amber-200 border-purple-500/40',
        };
      default:
        return {
          text: 'Kilis',
          Icon: isDay ? Sun : Moon,
          color: 'text-amber-400',
          bgColor: 'bg-amber-500/15 border-amber-500/30',
          glowAura: 'bg-amber-400/20',
          badge: 'bg-amber-500/20 text-amber-200 border-amber-500/30',
        };
    }
  };

  const theme = getWeatherTheme(weather.weathercode, weather.is_day);
  const Icon = theme.Icon;
  const providerDisplay = isRefreshing
    ? 'Tazeleniyor...'
    : provider === 'mgm'
      ? 'MGM Kilis'
      : 'Open-Meteo';

  const openWeatherPage = () => navigate('/weather');

  if (variant === 'hero') {
    return (
      <CampusWeatherDiorama
        variant="hero"
        paused={false}
        weatherCode={weather.weathercode}
        isDay={weather.is_day}
        windSpeed={weather.windSpeed}
        windDirection={detailedWeather?.windDirection ?? 245}
        rainChance={weather.rainChance}
        temperature={weather.temperature}
        humidity={weather.humidity}
        timeStr={liveTimeStr}
        sunrise={detailedWeather?.sunrise}
        sunset={detailedWeather?.sunset}
        activeLabel="Şu An"
        conditionLabel={weather.conditionText || theme.text}
        onOpenDetails={openWeatherPage}
      />
    );
  }

  return (
    <motion.button
      type="button"
      onClick={openWeatherPage}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      aria-label="Detaylı hava durumu sayfasını aç"
      title="Detaylı hava durumu tahmini ve saatlik veriler için dokunun"
      className="group relative flex items-center w-full sm:w-auto gap-3.5 bg-white/[0.08] hover:bg-white/[0.14] transition-all backdrop-blur-md px-4 py-3 rounded-2xl border border-white/15 hover:border-amber-400/40 shadow-lg overflow-hidden text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50"
    >
      <div
        className={`absolute -inset-1 rounded-2xl ${theme.glowAura} blur-xl opacity-60 pointer-events-none transition-all group-hover:opacity-100`}
      />

      <div className="relative shrink-0">
        <motion.div
          animate={{ y: [0, -2, 0] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          className={`relative w-11 h-11 rounded-2xl ${theme.bgColor} flex items-center justify-center border shadow-inner`}
        >
          <Icon className={`w-6 h-6 ${theme.color}`} strokeWidth={1.75} />
        </motion.div>
      </div>

      <div className="flex flex-col justify-center min-w-0 z-10 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold font-display tracking-tight text-white leading-none drop-shadow-sm">
            {Math.round(weather.temperature)}°
          </span>
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${theme.badge} truncate tracking-wide`}
          >
            {weather.conditionText || theme.text}
          </span>
          <span
            className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-semibold text-sky-200 bg-sky-500/15 px-2 py-0.5 rounded-md border border-sky-400/20"
            title="Hava Durumu Kaynağı"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${isRefreshing ? 'bg-amber-400' : 'bg-sky-400'}`}
            />
            <span>{providerDisplay}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 mt-1.5 text-[11px] font-medium text-white/85 flex-wrap">
          <div
            className="flex items-center gap-1 bg-white/10 px-1.5 py-0.5 rounded-md border border-white/10"
            title={`Anlık Yağış İhtimali: %${weather.rainChance} (Günün En Yüksek Beklentisi: %${weather.rainChanceMax})`}
          >
            <Umbrella className="w-3.5 h-3.5 text-sky-300" strokeWidth={1.75} />
            <span className="font-bold text-sky-200">Yağış %{weather.rainChance}</span>
          </div>
          <div
            className="flex items-center gap-1 bg-white/5 px-1.5 py-0.5 rounded-md border border-white/5"
            title={`Bağıl Nem (Havadaki Nem Oranı): %${weather.humidity}`}
          >
            <Droplets className="w-3.5 h-3.5 text-blue-300" strokeWidth={1.75} />
            <span>Nem %{weather.humidity}</span>
          </div>
          <div
            className="hidden xs:flex items-center gap-1 bg-white/5 px-1.5 py-0.5 rounded-md border border-white/5"
            title={`Rüzgar Hızı: ${Math.round(weather.windSpeed)} km/s`}
          >
            <Wind className="w-3.5 h-3.5 text-stone-300" strokeWidth={1.75} />
            <span>{Math.round(weather.windSpeed)} km/s</span>
          </div>
        </div>
      </div>

      <div
        className="shrink-0 flex items-center justify-center w-8 h-8 rounded-full bg-white/[0.08] group-hover:bg-amber-400/20 border border-white/15 group-hover:border-amber-400/40 text-white/60 group-hover:text-amber-200 transition-all z-10 shadow-sm"
        title="Detaylı hava durumu sayfasını aç"
      >
        <Info className="w-4 h-4 transition-transform group-hover:scale-110" strokeWidth={2} />
      </div>
    </motion.button>
  );
}
