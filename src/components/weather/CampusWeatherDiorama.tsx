import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Droplets,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Thermometer,
  Umbrella,
  Volume2,
  VolumeX,
  Wind,
  X,
} from '../icons/AdaptiveIcon';
import { DioramaAudioEngine } from '../../lib/dioramaAudio';
import {
  computeDioramaParams,
  detectCurrentSeason,
  type DioramaRenderParams,
  type DioramaSeason,
  type DioramaTimeOfDay,
  type DioramaWeatherPreset,
  presetToWmo,
  wmoToPreset,
} from './dioramaShader';
import {
  CAMPUS_DIORAMA_ALT,
  CAMPUS_DIORAMA_IMAGE_URL,
  CAMPUS_DIORAMA_TITLE,
} from './globe/campusGlobeTypes';
import { CampusGlassGlobeEngine } from './globe/CampusGlassGlobeEngine';

export interface CampusWeatherDioramaProps {
  weatherCode: number;
  isDay: number;
  windSpeed: number;
  windDirection: number;
  rainChance: number;
  temperature?: number;
  humidity?: number;
  timeStr?: string;
  sunrise?: string;
  sunset?: string;
  activeLabel?: string;
  conditionLabel?: string;
  variant?: 'modal' | 'hero' | 'stage';
  paused?: boolean;
  onOpenDetails?: () => void;
  stageTopLeft?: React.ReactNode;
  stageTopRightExtra?: React.ReactNode;
  stageBottomContent?: React.ReactNode;
  stageFadeColor?: string;
}

const SEASON_LABELS: Record<DioramaSeason, string> = {
  spring: 'İlkbahar',
  summer: 'Yaz',
  autumn: 'Sonbahar',
  winter: 'Kış',
};

const WEATHER_OPTIONS: { id: DioramaWeatherPreset; label: string }[] = [
  { id: 'clear', label: 'Güneşli' },
  { id: 'partly_cloudy', label: 'Parçalı' },
  { id: 'overcast', label: 'Bulutlu' },
  { id: 'rain', label: 'Yağmur' },
  { id: 'storm', label: 'Fırtına' },
  { id: 'fog', label: 'Sisli' },
  { id: 'snow', label: 'Karlı' },
];

const TIME_OPTIONS: { id: DioramaTimeOfDay; label: string }[] = [
  { id: 'day', label: 'Gündüz' },
  { id: 'golden', label: 'Gün Batımı' },
  { id: 'night', label: 'Gece' },
];

const SEASON_OPTIONS: { id: DioramaSeason; label: string }[] = [
  { id: 'spring', label: 'İlkbahar' },
  { id: 'summer', label: 'Yaz' },
  { id: 'autumn', label: 'Sonbahar' },
  { id: 'winter', label: 'Kış' },
];

function parseClockMinutes(str?: string): number {
  if (str) {
    const timePart = str.includes('T') ? str.split('T')[1] : str;
    const match = timePart.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (!isNaN(h) && !isNaN(m)) {
        return (((h * 60 + m) % 1440) + 1440) % 1440;
      }
    }
  }
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function formatClockFromMinutes(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function describePhaseFromMinutes(totalMinutes: number): string {
  const h = (((totalMinutes % 1440) + 1440) % 1440) / 60;
  if (h >= 5.2 && h < 7.2) return 'Şafak';
  if (h >= 7.2 && h < 11.5) return 'Sabah';
  if (h >= 11.5 && h < 16.5) return 'Gündüz';
  if (h >= 16.5 && h < 19.6) return 'Gün Batımı';
  if (h >= 19.6 && h < 22.5) return 'Akşam';
  return 'Gece';
}

function describeWinterColdness(tempC: number): string {
  if (tempC <= 1) return 'Dondurucu';
  if (tempC <= 5) return 'Çok Soğuk';
  if (tempC <= 9) return 'Serin';
  return 'Ilık Kış';
}

export default function CampusWeatherDiorama({
  weatherCode,
  isDay,
  windSpeed,
  windDirection,
  rainChance,
  temperature,
  humidity,
  timeStr,
  sunrise,
  sunset,
  activeLabel = 'Şu An',
  conditionLabel,
  variant = 'modal',
  paused = false,
  onOpenDetails,
  stageTopLeft,
  stageTopRightExtra,
  stageBottomContent,
  stageFadeColor = '#0b1422',
}: CampusWeatherDioramaProps) {
  // Dedicated empty mount container for WebGLRenderer canvas (never shares DOM children with React HUD)
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const stageRootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CampusGlassGlobeEngine | null>(null);
  const audioRef = useRef<DioramaAudioEngine | null>(null);
  const inViewRef = useRef(true);
  const pausedRef = useRef(paused);

  const realSeason = useMemo(() => detectCurrentSeason(), []);
  const [showSimBar, setShowSimBar] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [simWeather, setSimWeather] = useState<DioramaWeatherPreset | null>(null);
  const [simTime, setSimTime] = useState<DioramaTimeOfDay | null>(null);
  const [simSeason, setSimSeason] = useState<DioramaSeason | null>(null);
  const [simTemp, setSimTemp] = useState<number | null>(null);
  const [scrubMinutes, setScrubMinutes] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Fullscreen & mobile landscape state
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLandscapeRotated, setIsLandscapeRotated] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth * 1.05 : false
  );

  const isSimulating =
    simWeather !== null ||
    simTime !== null ||
    simSeason !== null ||
    simTemp !== null ||
    scrubMinutes !== null;

  const effectiveSeason: DioramaSeason = simSeason ?? realSeason;
  const effectiveTemperature = simTemp !== null ? simTemp : temperature;
  const effectiveWeatherCode = simWeather ? presetToWmo(simWeather) : weatherCode;
  const effectivePreset = simWeather ?? wmoToPreset(weatherCode);
  const scrubbedClockStr = scrubMinutes !== null ? formatClockFromMinutes(scrubMinutes) : undefined;
  const effectiveTimeStr = scrubMinutes !== null ? scrubbedClockStr : simTime ? undefined : timeStr;

  const activeWeatherLabel = useMemo(() => {
    if (!simWeather && conditionLabel) return conditionLabel;
    const found = WEATHER_OPTIONS.find((w) => w.id === effectivePreset);
    return found ? found.label : 'Parçalı Bulutlu';
  }, [simWeather, conditionLabel, effectivePreset]);

  const targetParams: DioramaRenderParams = useMemo(
    () =>
      computeDioramaParams({
        weatherCode: effectiveWeatherCode,
        isDay: simTime ? (simTime === 'night' ? 0 : 1) : isDay,
        windSpeed: simWeather === 'storm' ? Math.max(windSpeed || 12, 34) : windSpeed,
        windDirection,
        rainChance,
        temperature: effectiveTemperature,
        timeStr: effectiveTimeStr,
        sunrise,
        sunset,
        season: effectiveSeason,
        overrideTime: scrubMinutes !== null ? null : simTime,
      }),
    [
      effectiveWeatherCode,
      isDay,
      windSpeed,
      windDirection,
      rainChance,
      effectiveTemperature,
      effectiveTimeStr,
      sunrise,
      sunset,
      effectiveSeason,
      simTime,
      simWeather,
      scrubMinutes,
    ]
  );

  const targetParamsRef = useRef<DioramaRenderParams>(targetParams);
  targetParamsRef.current = targetParams;

  const syncEnginePause = useCallback(() => {
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const shouldPause = hidden || pausedRef.current || (!isFullscreen && !inViewRef.current);
    engineRef.current?.setPaused(shouldPause);
  }, [isFullscreen]);

  // Orientation watcher
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      setIsPortraitViewport(portrait);
      if (!portrait) setIsLandscapeRotated(false);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Push live weather/time/season changes into Three.js engine & audio engine
  useEffect(() => {
    engineRef.current?.updateParams(targetParams);
    if (audioRef.current) {
      audioRef.current.update({
        windSpeedKmh: targetParams.windSpeedKmh,
        rainAmount: targetParams.rainAmount,
        snowAmount: targetParams.snowAmount,
        stormAmount: targetParams.stormAmount,
        daylight: targetParams.daylight,
      });
    }
  }, [targetParams]);

  // Pause synchronization
  useEffect(() => {
    pausedRef.current = paused;
    syncEnginePause();
    if (paused && audioRef.current) {
      audioRef.current.setEnabled(false);
    } else if (!paused && soundEnabled && audioRef.current) {
      audioRef.current.setEnabled(true);
    }
  }, [paused, soundEnabled, syncEnginePause]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  // Mount / remount Three.js Diorama Engine cleanly when switching between inline stage and fullscreen portal
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let engine: CampusGlassGlobeEngine | null = null;
    try {
      engine = new CampusGlassGlobeEngine(mountEl, targetParamsRef.current, {
        onLoaded: () => setImageLoaded(true),
        onThunder: (intensity) => {
          audioRef.current?.triggerThunder(intensity);
        },
      });
      engineRef.current = engine;
      setWebglFallback(false);
    } catch (err) {
      console.warn('[CampusWeatherDiorama] WebGL init fallback:', err);
      setWebglFallback(true);
      setImageLoaded(true);
    }

    const onVisibility = () => syncEnginePause();
    document.addEventListener('visibilitychange', onVisibility);

    let io: IntersectionObserver | null = null;
    const rootEl = stageRootRef.current;
    if (!isFullscreen && rootEl && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          inViewRef.current = entry.isIntersecting;
          syncEnginePause();
        },
        { threshold: 0.05 }
      );
      io.observe(rootEl);
    } else {
      inViewRef.current = true;
    }

    syncEnginePause();

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      io?.disconnect();
      engine?.dispose();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
    // Re-init only when portal host changes (inline <-> fullscreen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen]);

  // Trigger resize when CSS landscape rotation toggles in fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const t = window.setTimeout(() => {
      engineRef.current?.handleResize();
    }, 60);
    return () => clearTimeout(t);
  }, [isFullscreen, isLandscapeRotated]);

  // Keyboard shortcuts in Fullscreen (Escape closes, H toggles bottom dock)
  const openFullscreen = useCallback((preferLandscape?: boolean) => {
    const portraitNow =
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.05;
    setIsPortraitViewport(portraitNow);
    setIsLandscapeRotated(preferLandscape !== undefined ? preferLandscape : false);
    setDockExpanded(true);
    setIsFullscreen(true);
  }, []);

  const closeFullscreen = useCallback(() => {
    setIsFullscreen(false);
    setIsLandscapeRotated(false);
  }, []);

  useEffect(() => {
    if (!isFullscreen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockExpanded((v) => !v);
      }
    };
    const onHeaderBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeFullscreen();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('k7_header_back', onHeaderBack, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('k7_header_back', onHeaderBack, true);
    };
  }, [isFullscreen, closeFullscreen]);

  // Native non-passive touch gestures in Fullscreen (Android APK / iOS pinch-to-zoom, drag parallax, double-tap reset)
  useEffect(() => {
    if (!isFullscreen) return;
    const el = stageRootRef.current;
    if (!el) return;

    let activeTouchOnCanvas = false;
    let lastPinchDist: number | null = null;
    let lastSingleX = 0;
    let lastSingleY = 0;
    let gestureMoved = false;
    let wasPinching = false;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const isUiTarget = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(target.closest('button, input, a, [data-diorama-ui="true"]'));

    const getPinchDist = (t0: Touch, t1: Touch) =>
      Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (isUiTarget(e.target)) {
        activeTouchOnCanvas = false;
        return;
      }
      activeTouchOnCanvas = true;

      if (e.touches.length >= 2) {
        lastPinchDist = getPinchDist(e.touches[0], e.touches[1]);
        wasPinching = true;
        gestureMoved = true;
      } else if (e.touches.length === 1) {
        lastPinchDist = null;
        wasPinching = false;
        gestureMoved = false;
        lastSingleX = e.touches[0].clientX;
        lastSingleY = e.touches[0].clientY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!activeTouchOnCanvas) return;

      if (e.touches.length >= 2) {
        e.preventDefault();
        const dist = getPinchDist(e.touches[0], e.touches[1]);
        if (lastPinchDist !== null) {
          const deltaDist = dist - lastPinchDist;
          // Uses the exact same adjustZoom clamp as desktop mouse wheel (no extra zoom beyond existing limits)
          engineRef.current?.adjustZoom(-deltaDist * 0.014);
        }
        lastPinchDist = dist;
        wasPinching = true;
        gestureMoved = true;
      } else if (e.touches.length === 1 && !wasPinching) {
        e.preventDefault();
        const touch = e.touches[0];
        const dx = touch.clientX - lastSingleX;
        const dy = touch.clientY - lastSingleY;
        lastSingleX = touch.clientX;
        lastSingleY = touch.clientY;

        if (Math.hypot(dx, dy) > 3) {
          gestureMoved = true;
        }

        const rect = el.getBoundingClientRect();
        const normDx = (dx / Math.max(220, rect.width)) * 2.2;
        const normDy = (-dy / Math.max(220, rect.height)) * 2.2;
        if (isLandscapeRotated) {
          engineRef.current?.addDragParallax(-normDy, normDx);
        } else {
          engineRef.current?.addDragParallax(normDx, normDy);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!activeTouchOnCanvas) return;

      if (e.touches.length === 1) {
        // Finger lifted from 2-finger pinch -> re-anchor single finger without jump
        lastPinchDist = null;
        lastSingleX = e.touches[0].clientX;
        lastSingleY = e.touches[0].clientY;
        return;
      }

      if (e.touches.length === 0) {
        if (!gestureMoved && !wasPinching && e.changedTouches.length === 1) {
          const t = e.changedTouches[0];
          const now = Date.now();
          if (
            now - lastTapTime < 300 &&
            Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) < 36
          ) {
            engineRef.current?.resetCamera();
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            lastTapX = t.clientX;
            lastTapY = t.clientY;
          }
        }
        activeTouchOnCanvas = false;
        lastPinchDist = null;
        wasPinching = false;
        gestureMoved = false;
      }
    };

    const onTouchCancel = () => {
      activeTouchOnCanvas = false;
      lastPinchDist = null;
      wasPinching = false;
      gestureMoved = false;
    };

    const onNativeWheel = (e: WheelEvent) => {
      if (isUiTarget(e.target)) return;
      e.preventDefault();
      engineRef.current?.adjustZoom(e.deltaY * 0.0042);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });
    el.addEventListener('wheel', onNativeWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
      el.removeEventListener('wheel', onNativeWheel);
    };
  }, [isFullscreen, isLandscapeRotated]);

  const toggleSound = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next && !audioRef.current) {
        audioRef.current = new DioramaAudioEngine();
      }
      const p = targetParamsRef.current;
      audioRef.current?.update({
        windSpeedKmh: p.windSpeedKmh,
        rainAmount: p.rainAmount,
        snowAmount: p.snowAmount,
        stormAmount: p.stormAmount,
        daylight: p.daylight,
      });
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const resetSimulation = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSimWeather(null);
    setSimTime(null);
    setSimSeason(null);
    setSimTemp(null);
    setScrubMinutes(null);
  }, []);

  // ---- Subtle 2.5D Stereo Depth Parallax on Pointer Hover & Zoom in Fullscreen ----
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = -(((e.clientY - rect.top) / rect.height - 0.5) * 2);
    if (isFullscreen && isLandscapeRotated) {
      engineRef.current?.setPointerParallax(-ny, nx);
    } else {
      engineRef.current?.setPointerParallax(nx, ny);
    }
  };

  const handlePointerLeave = () => {
    engineRef.current?.resetParallax();
  };

  const handleHeroClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (variant !== 'hero' || isFullscreen) return;
    const targetEl = e.target as HTMLElement | null;
    if (!targetEl?.closest('button, input, a, [data-diorama-ui="true"]')) {
      onOpenDetails?.();
    }
  };

  const currentClockMin = scrubMinutes ?? parseClockMinutes(timeStr);

  // ---- Reusable Weather / Time / Season Simulation Controls ----
  const renderSimControls = (inDock = false) => (
    <div
      data-diorama-ui="true"
      onClick={(e) => e.stopPropagation()}
      className={`${
        inDock
          ? 'space-y-2.5'
          : 'rounded-2xl bg-[#0e1b2a] border border-white/12 p-3 space-y-2.5 text-white'
      }`}
    >
      {/* Weather Conditions Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
        <span className="text-[10px] font-semibold text-white/55 shrink-0 mr-1">Hava</span>
        {WEATHER_OPTIONS.map((w) => {
          const active = effectivePreset === w.id && (simWeather !== null || !isSimulating);
          const isExplicit = simWeather === w.id;
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => setSimWeather(w.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isExplicit
                  ? 'bg-amber-400 text-slate-950'
                  : active
                    ? 'bg-white/20 text-white border border-white/25'
                    : 'bg-white/[0.06] text-white/75 hover:bg-white/12 hover:text-white'
              }`}
            >
              {w.label}
            </button>
          );
        })}
      </div>

      {/* Continuous 24h Solar Arc Scrubber */}
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white/55 shrink-0">
          <Clock className="w-3 h-3 text-amber-300" />
          <span>Saat</span>
        </span>
        <input
          type="range"
          min={0}
          max={1435}
          step={5}
          value={Math.round(currentClockMin)}
          onChange={(e) => {
            setSimTime(null);
            setScrubMinutes(Number(e.target.value));
          }}
          aria-label="Güneş ve ay konumunu 24 saat boyunca ayarla"
          className="flex-1 h-1.5 rounded-full accent-amber-400 bg-white/15 cursor-pointer"
        />
        <span className="text-[11px] font-semibold text-amber-300 tabular-nums shrink-0 min-w-[82px] text-right">
          {formatClockFromMinutes(currentClockMin)} · {describePhaseFromMinutes(currentClockMin)}
        </span>
      </div>

      {/* Winter Dynamic Coldness / Temperature Scrubber */}
      {effectiveSeason === 'winter' && (() => {
        const currentWinterTemp = Math.max(
          -4,
          Math.min(16, Math.round(typeof effectiveTemperature === 'number' && !isNaN(effectiveTemperature) ? effectiveTemperature : 8))
        );
        return (
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-white/55 shrink-0">
              <Thermometer className="w-3 h-3 text-sky-300" />
              <span>Soğuk</span>
            </span>
            <input
              type="range"
              min={-4}
              max={16}
              step={1}
              value={currentWinterTemp}
              onChange={(e) => setSimTemp(Number(e.target.value))}
              aria-label="Kış sıcaklığına göre soğukluk etkisini ayarla"
              className="flex-1 h-1.5 rounded-full accent-sky-400 bg-white/15 cursor-pointer"
            />
            <span className="text-[11px] font-semibold text-sky-300 tabular-nums shrink-0 min-w-[82px] text-right">
              {currentWinterTemp}°C · {describeWinterColdness(currentWinterTemp)}
            </span>
          </div>
        );
      })()}

      {/* Quick Time + 4 Seasons Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
        <div className="flex items-center gap-1">
          {TIME_OPTIONS.map((t) => {
            const active = simTime === t.id && scrubMinutes === null;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setScrubMinutes(null);
                  setSimTime(t.id);
                }}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-white/[0.06] text-white/75 hover:bg-white/12 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[10px] font-semibold text-white/55 mr-1">Mevsim</span>
          {SEASON_OPTIONS.map((s) => {
            const active = effectiveSeason === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSimSeason(s.id);
                  if (s.id !== 'winter') setSimTemp(null);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-white/[0.06] text-white/75 hover:bg-white/12 hover:text-white'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  // ---- Isolated WebGL Canvas Mount + Graceful Fallback ----
  const renderDioramaCanvas = () => (
    <>
      {!webglFallback ? (
        <div
          ref={canvasMountRef}
          className={`absolute inset-0 w-full h-full ${isFullscreen ? 'touch-none' : ''}`}
          aria-hidden="true"
        />
      ) : (
        <div
          className="absolute inset-0 flex items-center justify-center p-4"
          style={{
            background:
              targetParams.daylight < 0.3
                ? 'radial-gradient(circle at 50% 42%, #182b47 0%, #09121e 80%)'
                : 'radial-gradient(circle at 50% 42%, #29598d 0%, #0f2136 80%)',
          }}
        >
          <img
            src={CAMPUS_DIORAMA_IMAGE_URL}
            alt={CAMPUS_DIORAMA_ALT}
            className="w-[86%] max-h-[86%] object-contain"
          />
        </div>
      )}

      {!imageLoaded && (
        <div className="absolute inset-0 bg-[#0c1827]/75 flex items-center justify-center pointer-events-none z-10">
          <span className="text-xs font-medium text-white/80 tracking-wide">
            3B Kampüs Dioramı hazırlanıyor...
          </span>
        </div>
      )}
    </>
  );

  const isHero = variant === 'hero';
  const isStage = variant === 'stage';

  return (
    <div className={isHero || isStage ? '' : 'space-y-2'}>
      {!isFullscreen ? (
        isStage ? (
          <div
            ref={stageRootRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="relative w-full h-[356px] sm:h-[428px] overflow-hidden bg-[#0a1421] select-none"
            style={{ contain: 'layout paint' }}
            aria-label={CAMPUS_DIORAMA_ALT}
          >
            {renderDioramaCanvas()}

            {/* Top Header Scrim */}
            <div
              className="absolute inset-x-0 top-0 z-10 px-4 sm:px-6 pt-3.5 pb-8 pointer-events-none flex items-center justify-between gap-2"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(6, 12, 22, 0.72) 0%, rgba(6, 12, 22, 0.22) 65%, transparent 100%)',
              }}
            >
              <div className="min-w-0 pointer-events-auto">{stageTopLeft}</div>

              <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
                {isSimulating && (
                  <button
                    type="button"
                    onClick={resetSimulation}
                    className="h-9 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-semibold flex items-center gap-1 shadow-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Canlı meteoroloji verisine dön"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline">Canlı</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleSound}
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    soundEnabled
                      ? 'bg-sky-400 text-slate-950 border-sky-300'
                      : 'bg-[#0b1523]/90 hover:bg-[#102033] text-white/90 border-white/15'
                  }`}
                  aria-label={soundEnabled ? 'Atmosfer sesini kapat' : 'Atmosfer sesini aç'}
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? 'Atmosfer Sesi Açık' : 'Atmosfer Sesi Kapalı'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSimBar((v) => !v)}
                  className={`h-9 px-2.5 rounded-xl text-[11px] font-medium flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showSimBar
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-[#0b1523]/90 hover:bg-[#102033] text-white/90 border-white/15'
                  }`}
                  aria-expanded={showSimBar}
                  title="Hava, saat ve mevsim önizleme kontrolleri"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Önizle</span>
                </button>
                <button
                  type="button"
                  onClick={() => openFullscreen()}
                  className="h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl bg-[#0b1523]/90 hover:bg-[#102033] text-white/90 border border-white/15 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Dioramı tam ekran modda aç"
                  title="Tam Ekran Modu"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tam Ekran</span>
                </button>
                {stageTopRightExtra}
              </div>
            </div>

            {/* Bottom Scrim + Stage Weather Readout */}
            <div
              className="absolute inset-x-0 bottom-0 z-10 px-4 sm:px-6 pt-12 pb-3.5 pointer-events-none"
              style={{
                background: `linear-gradient(to top, ${stageFadeColor} 0%, ${stageFadeColor}e6 32%, ${stageFadeColor}55 68%, transparent 100%)`,
              }}
            >
              {stageBottomContent ? (
                <div className="pointer-events-auto">{stageBottomContent}</div>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-white/80 font-medium truncate">
                  <span>{activeWeatherLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{SEASON_LABELS[effectiveSeason]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {isSimulating ? 'Önizleme' : `${activeLabel}${timeStr ? ` (${timeStr})` : ''}`}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : isHero ? (
          <div
            ref={stageRootRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            onClick={handleHeroClick}
            className={`group relative w-full h-[278px] sm:h-[322px] md:h-[348px] rounded-2xl sm:rounded-3xl overflow-hidden border border-stone-300/75 dark:border-white/15 bg-[#0a1421] shadow-lg select-none ${
              onOpenDetails ? 'cursor-pointer' : ''
            }`}
            style={{ contain: 'layout paint' }}
            aria-label={CAMPUS_DIORAMA_ALT}
          >
            {renderDioramaCanvas()}

            {/* Top Bar */}
            <div className="absolute inset-x-0 top-0 z-10 pt-3 pb-7 px-3.5 sm:px-5 bg-gradient-to-b from-slate-950/75 via-slate-950/25 to-transparent flex items-center justify-between gap-2.5 pointer-events-none">
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-display font-bold text-white tracking-tight truncate">
                  {CAMPUS_DIORAMA_TITLE}
                </h2>
              </div>

              <div
                data-diorama-ui="true"
                className="flex items-center gap-1.5 shrink-0 pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => openFullscreen()}
                  className="px-2.5 py-1.5 rounded-xl bg-[#0b1523]/90 hover:bg-[#102033] text-white/95 border border-white/20 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  aria-label="Dioramı tam ekran modda aç"
                  title="Tam Ekran Modu"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tam Ekran</span>
                </button>
                {onOpenDetails && (
                  <button
                    type="button"
                    onClick={onOpenDetails}
                    className="px-2.5 py-1.5 rounded-xl bg-[#0b1523]/90 hover:bg-[#102033] text-white/95 border border-white/20 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    aria-label="Detaylı saatlik hava durumu tahminini aç"
                    title="Saatlik tahmin ve kaynak seçimi"
                  >
                    <span>Detaylar</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Scrim: Live Weather Summary */}
            <div className="absolute inset-x-0 bottom-0 z-10 pt-10 pb-3 sm:pb-3.5 px-3.5 sm:px-5 bg-gradient-to-t from-slate-950/90 via-slate-950/48 to-transparent pointer-events-none flex items-end justify-between gap-2.5 flex-wrap">
              <div className="flex items-end gap-2.5 sm:gap-3 min-w-0">
                {typeof temperature === 'number' && !isNaN(temperature) && (
                  <span className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight tabular-nums leading-none">
                    {Math.round(temperature)}°
                  </span>
                )}
                <div className="min-w-0 pb-0.5">
                  <div className="text-xs sm:text-sm font-semibold text-white tracking-tight truncate leading-tight">
                    {activeWeatherLabel}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-white/80 font-medium truncate leading-tight mt-0.5">
                    <span>{SEASON_LABELS[effectiveSeason]}</span>
                    <span className="hidden xs:inline" aria-hidden="true">·</span>
                    <span className="hidden xs:inline tabular-nums">{timeStr || activeLabel}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs font-semibold text-white/85 tabular-nums shrink-0">
                <span className="inline-flex items-center gap-1" title={`Yağış İhtimali: %${Math.round(rainChance || 0)}`}>
                  <Umbrella className="w-3.5 h-3.5 text-sky-300 shrink-0" strokeWidth={1.9} />
                  <span>%{Math.round(rainChance || 0)}</span>
                </span>
                {typeof humidity === 'number' && !isNaN(humidity) && (
                  <span className="inline-flex items-center gap-1" title={`Bağıl Nem: %${Math.round(humidity)}`}>
                    <Droplets className="w-3.5 h-3.5 text-blue-300 shrink-0" strokeWidth={1.9} />
                    <span>%{Math.round(humidity)}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1" title={`Rüzgâr Hızı: ${Math.round(windSpeed || 0)} km/s`}>
                  <Wind className="w-3.5 h-3.5 text-stone-300 shrink-0" strokeWidth={1.9} />
                  <span>{Math.round(windSpeed || 0)} km/s</span>
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Modal Variant */
          <div
            ref={stageRootRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="relative w-full aspect-[16/10] min-h-[260px] sm:min-h-[320px] rounded-2xl overflow-hidden border border-white/15 bg-[#0a1421] shadow-xl select-none"
            aria-label={CAMPUS_DIORAMA_ALT}
          >
            {renderDioramaCanvas()}

            {/* Top-Right Compact Actions */}
            <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
              {isSimulating && (
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Canlı</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleSound}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-center ${
                  soundEnabled
                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                    : 'bg-[#0b1523]/90 hover:bg-[#102033] text-white/95 border-white/20'
                }`}
                aria-label={soundEnabled ? 'Atmosfer sesini kapat' : 'Atmosfer sesini aç'}
              >
                {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => setShowSimBar((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  showSimBar
                    ? 'bg-white text-slate-950 border-white'
                    : 'bg-[#0b1523]/90 hover:bg-[#102033] text-white/95 border-white/20'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Önizle</span>
              </button>
              <button
                type="button"
                onClick={() => openFullscreen()}
                className="px-2 py-1 rounded-lg bg-[#0b1523]/90 hover:bg-[#102033] text-white/95 border border-white/20 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span className="hidden sm:inline">Tam Ekran</span>
              </button>
            </div>

            {/* Bottom Summary */}
            <div className="absolute inset-x-0 bottom-0 z-10 pt-8 pb-2.5 px-3 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent pointer-events-none flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white tracking-tight truncate">
                  {CAMPUS_DIORAMA_TITLE}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-white/80 font-medium truncate">
                  <span>{activeWeatherLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{SEASON_LABELS[effectiveSeason]}</span>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        <div
          className={`w-full border border-white/10 bg-[#0b1523] flex flex-col items-center justify-center gap-2 text-center p-4 ${
            isStage
              ? 'h-[356px] sm:h-[428px]'
              : isHero
                ? 'h-[278px] sm:h-[322px] md:h-[348px] rounded-2xl sm:rounded-3xl'
                : 'aspect-[16/10] min-h-[260px] rounded-2xl'
          }`}
        >
          <span className="text-xs font-semibold text-white/80">
            3B Kampüs Dioramı tam ekran modunda görüntüleniyor
          </span>
          <button
            type="button"
            onClick={closeFullscreen}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer"
          >
            Normal Görünüme Dön
          </button>
        </div>
      )}

      {/* Inline Collapsible Simulation Strip (Stage & Modal variants) */}
      {!isHero && !isFullscreen && showSimBar && (
        <div className={isStage ? 'px-4 sm:px-6 pt-3' : ''}>{renderSimControls(false)}</div>
      )}

      {/* ============ FULLSCREEN INSPECTION PORTAL (COLLAPSIBLE BOTTOM DOCK) ============ */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[140] bg-[#060d17] overflow-hidden select-none"
            role="dialog"
            aria-modal="true"
            aria-label="Tam Ekran 3B Kampüs Dioramı"
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <div
              ref={stageRootRef}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              className="relative overflow-hidden bg-[#060d17] touch-none"
              style={
                isLandscapeRotated
                  ? {
                      position: 'fixed',
                      top: '50%',
                      left: '50%',
                      width: '100dvh',
                      height: '100dvw',
                      transform: 'translate(-50%, -50%) rotate(90deg)',
                    }
                  : {
                      width: '100%',
                      height: '100%',
                    }
              }
            >
              {renderDioramaCanvas()}

              {/* Responsive Fullscreen Top Bar (prevents left badge / right actions overlap on narrow screens) */}
              <div
                className="absolute inset-x-3 top-3 sm:inset-x-5 sm:top-5 z-20 flex items-start justify-between gap-2 pointer-events-none"
                style={{
                  paddingTop: isLandscapeRotated ? 0 : 'env(safe-area-inset-top, 0px)',
                }}
              >
                <div className="min-w-0 max-w-[58%] sm:max-w-none px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#0a1422]/90 border border-white/15">
                  <div className="text-xs sm:text-sm font-display font-bold text-white tracking-tight truncate">
                    {CAMPUS_DIORAMA_TITLE}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-white/75 tabular-nums mt-0.5 truncate">
                    {typeof effectiveTemperature === 'number' && !isNaN(effectiveTemperature) && (
                      <>
                        <span className="font-bold text-white shrink-0">{Math.round(effectiveTemperature)}°C</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="truncate">{activeWeatherLabel}</span>
                    <span className="hidden xs:inline" aria-hidden="true">·</span>
                    <span className="hidden xs:inline shrink-0">{SEASON_LABELS[effectiveSeason]}</span>
                  </div>
                </div>

                <div
                  data-diorama-ui="true"
                  className="pointer-events-auto shrink-0 flex items-center gap-1.5"
                >
                  {isSimulating && (
                    <button
                      type="button"
                      onClick={resetSimulation}
                      className="h-9 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                      title="Canlı veriye dön"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Canlıya Dön</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                      soundEnabled
                        ? 'bg-sky-400 text-slate-950 border-sky-300'
                        : 'bg-[#0a1422]/90 hover:bg-[#122236] text-white border-white/15'
                    }`}
                    aria-label={soundEnabled ? 'Atmosfer sesini kapat' : 'Atmosfer sesini aç'}
                  >
                    {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                  {(isPortraitViewport || isLandscapeRotated) && (
                    <button
                      type="button"
                      onClick={() => setIsLandscapeRotated((v) => !v)}
                      className={`h-9 px-2 sm:px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isLandscapeRotated
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-[#0a1422]/90 hover:bg-[#122236] text-white border-white/15'
                      }`}
                    >
                      <Smartphone
                        className={`w-3.5 h-3.5 transition-transform ${
                          isLandscapeRotated ? 'rotate-0' : 'rotate-90'
                        }`}
                      />
                      <span className="hidden xs:inline">{isLandscapeRotated ? 'Dikey' : 'Yatay'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeFullscreen}
                    className="h-9 w-9 rounded-xl bg-[#0a1422]/90 hover:bg-[#122236] text-white border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
                    aria-label="Tam ekrandan çık"
                    title="Kapat (ESC)"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
              <div
                data-diorama-ui="true"
                className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(860px,94vw)] flex flex-col items-center pointer-events-none"
                style={{
                  paddingBottom: isLandscapeRotated
                    ? 0
                    : 'env(safe-area-inset-bottom, 0px)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setDockExpanded((v) => !v)}
                  className="pointer-events-auto mb-1.5 px-3 py-1 rounded-t-xl rounded-b-lg bg-[#0a1422]/92 hover:bg-[#112035] border border-white/15 text-[11px] font-semibold text-white/85 flex items-center gap-1.5 cursor-pointer transition-colors"
                  aria-expanded={dockExpanded}
                >
                  {dockExpanded ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Kontrolleri Gizle</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Kontrolleri Göster</span>
                    </>
                  )}
                </button>

                {dockExpanded && (
                  <div className="pointer-events-auto w-full rounded-2xl bg-[#0a1422]/95 border border-white/15 p-3 sm:p-3.5 shadow-2xl text-white">
                    {renderSimControls(true)}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
