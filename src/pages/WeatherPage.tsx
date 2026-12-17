import { useState, useEffect, useCallback, useRef } from 'react';
import WeatherDetailView from '../components/weather/WeatherDetailView';
import {
  buildMonthlyDetailedFallback,
  fetchWeatherBundle,
  readCachedDetailedWeather,
  readSavedWeatherProvider,
  saveWeatherProvider,
  type DetailedWeatherInfo,
  type WeatherProvider,
} from '../lib/weatherClient';

export default function WeatherPage() {
  const [provider, setProvider] = useState<WeatherProvider>(() => readSavedWeatherProvider());
  const [detailedWeather, setDetailedWeather] = useState<DetailedWeatherInfo>(
    () => readCachedDetailedWeather() || buildMonthlyDetailedFallback()
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isProviderSwitching, setIsProviderSwitching] = useState(false);
  const isFetchingRef = useRef(false);
  const requestSeqRef = useRef(0);
  const providerRef = useRef<WeatherProvider>(provider);

  const loadWeather = useCallback(
    async (force = false, targetProvider?: WeatherProvider) => {
      if (isFetchingRef.current && !force) return;
      isFetchingRef.current = true;
      const seq = ++requestSeqRef.current;
      if (force) setIsRefreshing(true);

      const activeProvider = targetProvider || providerRef.current;
      try {
        const { detailed } = await fetchWeatherBundle(activeProvider, force);
        if (seq !== requestSeqRef.current) return;
        setDetailedWeather(detailed);
      } finally {
        if (seq === requestSeqRef.current) {
          isFetchingRef.current = false;
          setIsRefreshing(false);
          setIsProviderSwitching(false);
        }
      }
    },
    []
  );

  const handleProviderChange = useCallback(
    async (newProvider: WeatherProvider) => {
      if (newProvider === providerRef.current && !isRefreshing) return;
      providerRef.current = newProvider;
      setProvider(newProvider);
      setIsProviderSwitching(true);
      saveWeatherProvider(newProvider);
      await loadWeather(true, newProvider);
    },
    [isRefreshing, loadWeather]
  );

  useEffect(() => {
    loadWeather(false);

    const intervalId = setInterval(() => {
      loadWeather(false);
    }, 10 * 60 * 1000);

    const handleGlobalRefresh = () => {
      loadWeather(true);
    };

    const handleGlobalProviderChange = (e: Event) => {
      const p = (e as CustomEvent<WeatherProvider>).detail;
      if ((p === 'mgm' || p === 'openmeteo') && p !== providerRef.current) {
        providerRef.current = p;
        setProvider(p);
        loadWeather(true, p);
      }
    };

    window.addEventListener('k7_force_refreshed', handleGlobalRefresh);
    window.addEventListener('k7_weather_provider_changed', handleGlobalProviderChange);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('k7_force_refreshed', handleGlobalRefresh);
      window.removeEventListener('k7_weather_provider_changed', handleGlobalProviderChange);
    };
  }, [loadWeather]);

  return (
    <div className="pb-2">
      <WeatherDetailView
        mode="page"
        weather={detailedWeather}
        onRefresh={() => loadWeather(true)}
        isRefreshing={isRefreshing}
        provider={provider}
        onProviderChange={handleProviderChange}
        isProviderSwitching={isProviderSwitching}
      />
    </div>
  );
}
