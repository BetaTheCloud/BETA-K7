import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  SlidersHorizontal,
  RotateCcw,
  Maximize2,
  Smartphone,
  X,
  Umbrella,
  Droplets,
  Wind,
  ChevronRight,
  Volume2,
  VolumeX,
} from '../icons/AdaptiveIcon';
import { generateDioramaSurfaceMap, generateDioramaRoadLightMap } from '../../lib/dioramaSurfaceMap';
import { DioramaAudioEngine } from '../../lib/dioramaAudio';
import {
  DIORAMA_VERTEX_SHADER,
  DIORAMA_FRAGMENT_SHADER,
  DioramaRenderParams,
  DioramaSeason,
  DioramaTimeOfDay,
  DioramaWeatherPreset,
  computeDioramaParams,
  detectCurrentSeason,
  lerpParams,
  presetToWmo,
  wmoToPreset,
} from './dioramaShader';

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

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  depth: number;
  opacity: number;
}

interface SplashRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxRx: number;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  depth: number;
  opacity: number;
}

interface OrganicLeaf {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  rot: number;
  rotSpeed: number;
  wobble: number;
  hueIndex: number;
}

interface LightningBolt {
  points: { x: number; y: number }[];
  branches: { x: number; y: number }[][];
  alpha: number;
}

interface SoaringBird {
  x: number;
  y: number;
  vx: number;
  vy: number;
  span: number;
  depth: number;
  flapPhase: number;
  flapSpeed: number;
  glidePhase: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  length: number;
}

function parseClockMinutes(str?: string): number {
  if (str) {
    const timePart = str.includes('T') ? str.split('T')[1] : str;
    const match = timePart.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (!isNaN(h) && !isNaN(m)) {
        return ((h * 60 + m) % 1440 + 1440) % 1440;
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

type AnyWebGLContext = WebGLRenderingContext | WebGL2RenderingContext;

function compileShader(gl: AnyWebGLContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[Diorama] Shader compile warning:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: AnyWebGLContext): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, DIORAMA_VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, DIORAMA_FRAGMENT_SHADER);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[Diorama] Program link warning:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

function createLightningBolt(w: number, h: number): LightningBolt {
  const startX = w * (0.18 + Math.random() * 0.64);
  const startY = h * (0.04 + Math.random() * 0.14);
  const endY = h * (0.48 + Math.random() * 0.24);
  const segments = 9;
  const points: { x: number; y: number }[] = [{ x: startX, y: startY }];
  const branches: { x: number; y: number }[][] = [];

  let curX = startX;
  let curY = startY;
  const stepY = (endY - startY) / segments;

  for (let i = 1; i <= segments; i++) {
    curX += (Math.random() - 0.5) * w * 0.065;
    curY += stepY * (0.8 + Math.random() * 0.4);
    points.push({ x: curX, y: curY });

    if (i > 1 && i < segments - 1 && Math.random() > 0.52) {
      const bPts: { x: number; y: number }[] = [{ x: curX, y: curY }];
      let bx = curX;
      let by = curY;
      const bDir = Math.random() > 0.5 ? 1 : -1;
      for (let b = 0; b < 3; b++) {
        bx += bDir * (w * 0.015 + Math.random() * w * 0.025);
        by += stepY * (0.55 + Math.random() * 0.45);
        bPts.push({ x: bx, y: by });
      }
      branches.push(bPts);
    }
  }

  return { points, branches, alpha: 1.0 };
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
  const containerRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const inViewRef = useRef(true);
  const syncLoopRef = useRef<(() => void) | null>(null);

  const realSeason = useMemo(() => detectCurrentSeason(), []);
  const [showSimBar, setShowSimBar] = useState(false);
  const [simWeather, setSimWeather] = useState<DioramaWeatherPreset | null>(null);
  const [simTime, setSimTime] = useState<DioramaTimeOfDay | null>(null);
  const [simSeason, setSimSeason] = useState<DioramaSeason | null>(null);
  const [scrubMinutes, setScrubMinutes] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const audioRef = useRef<DioramaAudioEngine | null>(null);
  const fogClearRef = useRef({ x: 0.5, y: 0.5, strength: 0 });
  const pendingRipplesRef = useRef<{ x: number; y: number }[]>([]);
  const isScrubbingRef = useRef(false);
  const gyroBaseRef = useRef<{ beta: number; gamma: number } | null>(null);
  const gyroPermRequestedRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startMinutes: number;
    mode: 'pending' | 'scrub' | 'scroll';
  } | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    syncLoopRef.current?.();
    if (paused && audioRef.current) {
      audioRef.current.setEnabled(false);
    } else if (!paused && soundEnabled && audioRef.current) {
      audioRef.current.setEnabled(true);
    }
  }, [paused, soundEnabled]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  // Fullscreen & mobile landscape rotation states
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLandscapeRotated, setIsLandscapeRotated] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth * 1.05 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth * 1.05;
      setIsPortraitViewport(portrait);
      // If user physically rotated their phone to landscape, disable CSS 90deg rotation automatically
      if (!portrait) {
        setIsLandscapeRotated(false);
      }
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const openFullscreen = useCallback((preferLandscape?: boolean) => {
    const portraitNow =
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.05;
    setIsPortraitViewport(portraitNow);
    setIsLandscapeRotated(preferLandscape !== undefined ? preferLandscape : portraitNow);
    setIsFullscreen(true);
  }, []);

  const closeFullscreen = useCallback(() => {
    setIsFullscreen(false);
    setIsLandscapeRotated(false);
    targetTiltRef.current = { x: 0, y: 0 };
  }, []);

  // Intercept Escape & back navigation in capture phase so only Fullscreen closes (keeping WeatherDetailModal open)
  useEffect(() => {
    if (!isFullscreen || typeof window === 'undefined') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeFullscreen();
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

  const isSimulating =
    simWeather !== null || simTime !== null || simSeason !== null || scrubMinutes !== null;

  const effectiveSeason: DioramaSeason = simSeason ?? realSeason;
  const effectiveWeatherCode = simWeather ? presetToWmo(simWeather) : weatherCode;
  const effectivePreset = simWeather ?? wmoToPreset(weatherCode);
  const scrubbedClockStr = scrubMinutes !== null ? formatClockFromMinutes(scrubMinutes) : undefined;
  const effectiveTimeStr = scrubMinutes !== null ? scrubbedClockStr : simTime ? undefined : timeStr;

  const targetParams = useMemo(
    () =>
      computeDioramaParams({
        weatherCode: effectiveWeatherCode,
        isDay: simTime ? (simTime === 'night' ? 0 : 1) : isDay,
        windSpeed: simWeather === 'storm' ? Math.max(windSpeed || 12, 34) : windSpeed,
        windDirection,
        rainChance,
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
  const currentParamsRef = useRef<DioramaRenderParams>(targetParams);
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const currentTiltRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    targetParamsRef.current = targetParams;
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

  // Reset simulation controls & scrubbed sky time back to live data
  const resetSimulation = () => {
    setSimWeather(null);
    setSimTime(null);
    setSimSeason(null);
    setScrubMinutes(null);
    setIsScrubbing(false);
    isScrubbingRef.current = false;
  };

  // Smooth mobile gyroscope 2.5D parallax (calibrates naturally to user's holding angle)
  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
    const isTouch =
      window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (!isTouch) return;

    gyroBaseRef.current = null;
    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (pausedRef.current || (!isFullscreen && !inViewRef.current)) return;
      if (ev.beta === null || ev.gamma === null) return;
      const beta = ev.beta;
      const gamma = ev.gamma;

      if (!gyroBaseRef.current) {
        gyroBaseRef.current = { beta, gamma };
        return;
      }

      // Guard against Euler gimbal wrap-around jumps when phone rotates steeply
      const dBeta = beta - gyroBaseRef.current.beta;
      const dGamma = gamma - gyroBaseRef.current.gamma;
      if (Math.abs(dBeta) > 65 || Math.abs(dGamma) > 65) {
        gyroBaseRef.current = { beta, gamma };
        return;
      }

      // Gently adapt neutral resting pose over time so tilt never feels stuck
      gyroBaseRef.current.beta += dBeta * 0.018;
      gyroBaseRef.current.gamma += dGamma * 0.018;

      let gx = (gamma - gyroBaseRef.current.gamma) / 32;
      let gy = (beta - gyroBaseRef.current.beta) / 28;
      if (isFullscreen && isLandscapeRotated) {
        const rx = gy;
        const ry = -gx;
        gx = rx;
        gy = ry;
      }
      targetTiltRef.current = {
        x: Math.max(-1, Math.min(1, gx)),
        y: Math.max(-1, Math.min(1, gy)),
      };
    };

    window.addEventListener('deviceorientation', onOrientation, true);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
  }, [isFullscreen, isLandscapeRotated]);

  const ensureGyroPermission = useCallback(() => {
    if (gyroPermRequestedRef.current || typeof window === 'undefined') return;
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      gyroPermRequestedRef.current = true;
      DOE.requestPermission().catch(() => {});
    }
  }, []);

  // Compute diorama-local normalized coordinates (u: 0..1 left-to-right, vTop: 0..1 top-to-bottom)
  const clientToDioramaUv = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return { u: 0.5, vTop: 0.5, visualW: 320 };
      const rect = el.getBoundingClientRect();
      const rawU = (clientX - rect.left) / Math.max(1, rect.width);
      const rawV = (clientY - rect.top) / Math.max(1, rect.height);
      if (isFullscreen && isLandscapeRotated) {
        // Container is rotated +90deg clockwise around center
        return {
          u: Math.max(0, Math.min(1, rawV)),
          vTop: Math.max(0, Math.min(1, 1 - rawU)),
          visualW: Math.max(220, rect.height),
        };
      }
      return {
        u: Math.max(0, Math.min(1, rawU)),
        vTop: Math.max(0, Math.min(1, rawV)),
        visualW: Math.max(220, rect.width),
      };
    },
    [isFullscreen, isLandscapeRotated]
  );

  const canScrubStage = isFullscreen || variant !== 'hero';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canScrubStage) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, input, a, [data-diorama-ui="true"]')) return;

    ensureGyroPermission();

    const startMinutes =
      scrubMinutes !== null ? scrubMinutes : parseClockMinutes(timeStr);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startMinutes,
      mode: 'pending',
    };
  };

  // Interactive 2.5D pointer parallax, fog parting & horizontal 24h sun scrubbing (never hijacks vertical page scroll)
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const isDraggingThis = !!(drag && drag.pointerId === e.pointerId);

    // Avoid unnecessary layout reads during passive finger scrolling
    if (e.pointerType !== 'mouse' && !isDraggingThis) return;

    const { u, vTop, visualW } = clientToDioramaUv(e.clientX, e.clientY);

    if (e.pointerType === 'mouse' && !isDraggingThis) {
      targetTiltRef.current = {
        x: Math.max(-1, Math.min(1, (u - 0.5) * 2)),
        y: Math.max(-1, Math.min(1, (vTop - 0.5) * 2)),
      };
    }

    // Foggy weather: gently part low-altitude mist around pointer/finger
    if (targetParamsRef.current.fogAmount > 0.1) {
      fogClearRef.current = { x: u, y: 1 - vTop, strength: 1.0 };
    }

    if (!isDraggingThis || !drag || !canScrubStage) return;

    const rawDx = e.clientX - drag.startX;
    const rawDy = e.clientY - drag.startY;
    const visualDx = isFullscreen && isLandscapeRotated ? rawDy : rawDx;
    const visualDy = isFullscreen && isLandscapeRotated ? -rawDx : rawDy;

    if (drag.mode === 'pending') {
      const absH = Math.abs(visualDx);
      const absV = Math.abs(visualDy);
      if (!isFullscreen && absV > 9 && absV > absH * 1.1) {
        drag.mode = 'scroll';
        return;
      }
      if (absH > 10 && absH > absV * 1.35) {
        drag.mode = 'scrub';
        isScrubbingRef.current = true;
        setIsScrubbing(true);
        setSimTime(null);
      } else {
        return;
      }
    }

    if (drag.mode === 'scrub') {
      const deltaMinutes = (visualDx / visualW) * 540;
      const nextMin = (((drag.startMinutes + deltaMinutes) % 1440) + 1440) % 1440;
      setScrubMinutes(nextMin);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (drag.mode === 'pending' && canScrubStage) {
      const { u, vTop } = clientToDioramaUv(e.clientX, e.clientY);
      // Rainy weather: tap spawns concentric isometric water splash ripples right at the touch point
      if (targetParamsRef.current.rainAmount > 0.03) {
        pendingRipplesRef.current.push({ x: u, y: vTop });
      }
      // Foggy weather: tap gently parts the mist at the touch point
      if (targetParamsRef.current.fogAmount > 0.1) {
        fogClearRef.current = { x: u, y: 1 - vTop, strength: 1.0 };
      }
    }

    dragRef.current = null;
    if (isScrubbingRef.current) {
      isScrubbingRef.current = false;
      setIsScrubbing(false);
    }
  };

  const handlePointerLeave = () => {
    targetTiltRef.current = { x: 0, y: 0 };
    if (dragRef.current && dragRef.current.mode === 'scrub') {
      dragRef.current = null;
      isScrubbingRef.current = false;
      setIsScrubbing(false);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!container || !glCanvas || !fxCanvas) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isTouchDevice =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches;

    // Initialize WebGL context (fullscreen quad needs no MSAA/depth/stencil — huge mobile GPU win)
    const glOpts: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'default',
    };
    // Prefer WebGL2 for native NPOT trilinear mipmaps (eliminates widget downscale aliasing/blur)
    const gl2 = glCanvas.getContext('webgl2', glOpts) as WebGL2RenderingContext | null;
    const isWebGL2 = !!gl2;
    const gl: AnyWebGLContext | null =
      gl2 ||
      (glCanvas.getContext('webgl', glOpts) as WebGLRenderingContext | null) ||
      (glCanvas.getContext('experimental-webgl', glOpts) as WebGLRenderingContext | null);

    let program: WebGLProgram | null = null;
    let islandTexture: WebGLTexture | null = null;
    let surfaceTexture: WebGLTexture | null = null;
    let roadLightTexture: WebGLTexture | null = null;
    let texReady = 0;
    let surfaceReady = 0;
    let roadLightReady = 0;
    let lastDrawTs = 0;

    let uniforms: Record<string, WebGLUniformLocation | null> = {};

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    glCanvas.addEventListener('webglcontextlost', onContextLost, false);

    if (gl) {
      program = createProgram(gl);
      if (program) {
        gl.useProgram(program);

        // Fullscreen quad
        const quadBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        const aPos = gl.getAttribLocation(program, 'aPosition');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const names = [
          'uIslandTex',
          'uTexReady',
          'uSurfaceMap',
          'uSurfaceReady',
          'uRoadLightMap',
          'uRoadLightReady',
          'uResolution',
          'uTime',
          'uWindOffset',
          'uWindStrength',
          'uTilt',
          'uCloudCoverage',
          'uCloudDensity',
          'uCloudDarkness',
          'uFogAmount',
          'uRainAmount',
          'uSnowAmount',
          'uStormAmount',
          'uDaylight',
          'uGoldenHour',
          'uSunSide',
          'uSunElevation',
          'uLightning',
          'uSeason',
          'uNightStagger',
          'uFogClear',
        ];
        names.forEach((n) => {
          uniforms[n] = gl.getUniformLocation(program!, n);
        });

        islandTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, islandTexture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        // 1x1 transparent placeholder while image loads
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

        // 2.5D Surface Map texture (R: normalX, G: normalY, B: smooth elevation, A: foliage wind mask)
        surfaceTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, surfaceTexture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 115, 0]));

        // Pre-baked miniature campus road streetlight map (R: pool, G: upward beam, B: bulb core)
        roadLightTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, roadLightTexture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        const roadLightCanvas = generateDioramaRoadLightMap();
        if (roadLightCanvas) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, roadLightCanvas);
          roadLightReady = 1;
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
        }
      } else {
        setWebglFallback(true);
      }
    } else {
      setWebglFallback(true);
    }

    // Load transparent isometric campus cutout with trilinear mipmaps & anisotropic filtering for razor-sharp widget clarity
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/assets/campus-diorama-iso.webp';
    img.onload = () => {
      if (cancelled) return;
      if (gl && islandTexture) {
        gl.bindTexture(gl.TEXTURE_2D, islandTexture);
        // Premultiplied alpha prevents dark halos across trilinear mipmap levels (unpremultiplied cleanly in shader)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);

        let uploadSource: TexImageSource = img;
        if (!isWebGL2 && typeof document !== 'undefined') {
          // WebGL1 requires Power-Of-Two dimensions for mipmap generation
          const potCanvas = document.createElement('canvas');
          potCanvas.width = 2048;
          potCanvas.height = 1024;
          const pCtx = potCanvas.getContext('2d');
          if (pCtx) {
            pCtx.imageSmoothingEnabled = true;
            pCtx.imageSmoothingQuality = 'high';
            pCtx.drawImage(img, 0, 0, potCanvas.width, potCanvas.height);
            uploadSource = potCanvas;
          }
        }

        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        // Enable anisotropic filtering for crisp oblique isometric roofs & roads
        const anisoExt =
          gl.getExtension('EXT_texture_filter_anisotropic') ||
          gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
          gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
        if (anisoExt) {
          const maxAniso = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4;
          gl.texParameterf(
            gl.TEXTURE_2D,
            anisoExt.TEXTURE_MAX_ANISOTROPY_EXT,
            Math.min(8, maxAniso)
          );
        }

        // Generate & upload session-cached 2.5D architectural surface map (non-premultiplied RGBA)
        if (surfaceTexture) {
          const surfCanvas = generateDioramaSurfaceMap(img);
          if (surfCanvas) {
            gl.bindTexture(gl.TEXTURE_2D, surfaceTexture);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, surfCanvas);
            surfaceReady = 1;
          }
        }

        texReady = 1;
        lastDrawTs = 0;
      }
      setImageLoaded(true);
    };

    const fxCtx = fxCanvas.getContext('2d');

    // Particle pools
    const rainDrops: RainDrop[] = Array.from({ length: 135 }, () => {
      const depth = 0.4 + Math.random() * 0.85;
      return {
        x: Math.random(),
        y: Math.random(),
        speed: (0.75 + Math.random() * 0.55) * depth,
        len: (10 + Math.random() * 14) * depth,
        depth,
        opacity: 0.22 + depth * 0.34,
      };
    });

    const ripples: SplashRipple[] = [];

    const snowFlakes: SnowFlake[] = Array.from({ length: 110 }, () => {
      const depth = 0.35 + Math.random() * 0.85;
      return {
        x: Math.random(),
        y: Math.random(),
        r: (1.1 + Math.random() * 2.1) * depth,
        speedY: (0.05 + Math.random() * 0.08) * depth,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.012 + Math.random() * 0.022,
        depth,
        opacity: 0.35 + depth * 0.55,
      };
    });

    const organicLeaves: OrganicLeaf[] = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: 2.2 + Math.random() * 2.8,
      speedX: 0.025 + Math.random() * 0.035,
      speedY: 0.022 + Math.random() * 0.032,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.8,
      wobble: Math.random() * Math.PI * 2,
      hueIndex: Math.floor(Math.random() * 4),
    }));

    let activeBolt: LightningBolt | null = null;
    let lightningGlow = 0;
    let nextLightningIn = 1.8 + Math.random() * 2.4;

    // Distant soaring birds (3 tiny photorealistic aerial-perspective silhouettes drifting in clear daylight sky)
    const birds: SoaringBird[] = [
      { x: 0.16, y: 0.18, vx: 0.017, vy: -0.0018, span: 4.1, depth: 0.95, flapPhase: 0.4, flapSpeed: 4.2, glidePhase: 0.0 },
      { x: 0.21, y: 0.22, vx: 0.015, vy: -0.0012, span: 3.3, depth: 0.72, flapPhase: 2.1, flapSpeed: 4.6, glidePhase: 2.1 },
      { x: 0.68, y: 0.14, vx: 0.013, vy: 0.0009, span: 2.9, depth: 0.58, flapPhase: 4.0, flapSpeed: 5.0, glidePhase: 4.2 },
    ];

    // Rare hairline shooting star for clear starry nights
    let activeMeteor: ShootingStar | null = null;
    let nextMeteorIn = 7.5 + Math.random() * 8.5;

    let width = 1;
    let height = 1;
    let dpr = 1;

    // Pre-rendered soft bokeh snowflake sprite (avoids 110+ createRadialGradient allocations per frame)
    let snowSprite: HTMLCanvasElement | null = null;
    if (typeof document !== 'undefined') {
      snowSprite = document.createElement('canvas');
      snowSprite.width = 24;
      snowSprite.height = 24;
      const sCtx = snowSprite.getContext('2d');
      if (sCtx) {
        const g = sCtx.createRadialGradient(12, 12, 0, 12, 12, 12);
        g.addColorStop(0, 'rgba(255, 255, 255, 1)');
        g.addColorStop(0.55, 'rgba(230, 242, 255, 0.55)');
        g.addColorStop(1, 'rgba(230, 242, 255, 0)');
        sCtx.fillStyle = g;
        sCtx.fillRect(0, 0, 24, 24);
      }
    }

    const resize = () => {
      // clientWidth / clientHeight always report exact unrotated layout dimensions even under rotate(90deg)
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const nextW = Math.max(1, Math.floor(cw || container.getBoundingClientRect().width));
      const nextH = Math.max(1, Math.floor(ch || container.getBoundingClientRect().height));
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      // Full native Retina sharpness even in widget/stage mode (shader is optimized + scroll pauses GPU)
      const maxGlScale = isFullscreen ? 2.0 : 2.25;
      const glScale = Math.min(dpr, maxGlScale);
      const nextGlW = Math.max(1, Math.floor(nextW * glScale));
      const nextGlH = Math.max(1, Math.floor(nextH * glScale));

      const fxScale = Math.min(dpr, 2.0);
      const nextFxW = Math.max(1, Math.floor(nextW * fxScale));
      const nextFxH = Math.max(1, Math.floor(nextH * fxScale));

      width = nextW;
      height = nextH;

      // Only reallocate canvas backing buffers when pixel dimensions actually changed!
      if (glCanvas.width !== nextGlW || glCanvas.height !== nextGlH) {
        glCanvas.width = nextGlW;
        glCanvas.height = nextGlH;
        if (gl) {
          gl.viewport(0, 0, nextGlW, nextGlH);
        }
        lastDrawTs = 0;
      }

      if (fxCanvas.width !== nextFxW || fxCanvas.height !== nextFxH) {
        fxCanvas.width = nextFxW;
        fxCanvas.height = nextFxH;
      }
      if (fxCtx) {
        fxCtx.setTransform(fxScale, 0, 0, fxScale, 0, 0);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let windOffsetX = 0;
    let windOffsetY = 0;
    let isTabHidden = document.visibilityState === 'hidden';
    let scrollingUntil = 0;
    let fxHasPixels = true;

    const shouldRun = () =>
      !isTabHidden && !pausedRef.current && (isFullscreen || inViewRef.current);

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (!rafId && shouldRun()) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const syncLoop = () => {
      if (shouldRun()) {
        startLoop();
      } else {
        stopLoop();
      }
    };
    syncLoopRef.current = syncLoop;

    // Yield GPU compositor during active page scrolling so scrolling stays locked at 60/120fps
    const onScrollActivity = () => {
      if (isFullscreen || isScrubbingRef.current) return;
      scrollingUntil = performance.now() + 140;
    };
    if (!isFullscreen) {
      window.addEventListener('scroll', onScrollActivity, { passive: true, capture: true });
      window.addEventListener('touchmove', onScrollActivity, { passive: true });
    }

    // Auto-sleep GPU/CPU when inline diorama scrolls out of viewport
    let io: IntersectionObserver | null = null;
    if (!isFullscreen && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          inViewRef.current = entry.isIntersecting;
          syncLoop();
        },
        { threshold: 0.05 }
      );
      io.observe(container);
    } else {
      inViewRef.current = true;
    }

    const onVisibility = () => {
      isTabHidden = document.visibilityState === 'hidden';
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const AUTUMN_COLORS = ['#d97706', '#ea580c', '#b45309', '#f59e0b'];
    const SPRING_PETALS = ['rgba(255, 241, 242, 0.82)', 'rgba(254, 226, 226, 0.78)', 'rgba(255, 251, 235, 0.75)', 'rgba(252, 231, 243, 0.8)'];

    // Inline mobile frame pacing (~30fps ambient, 60fps in fullscreen/desktop) keeps compositor silky-smooth
    const minFrameMs = isFullscreen ? 0 : isTouchDevice ? 32 : 20;

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!shouldRun()) return;
      rafId = requestAnimationFrame(renderFrame);

      // Pause GPU draws briefly while user is actively scrolling (last rendered WebGL frame stays displayed!)
      if (!isFullscreen && !isScrubbingRef.current && now < scrollingUntil && lastDrawTs > 0) {
        lastTs = now;
        return;
      }

      if (minFrameMs > 0 && !isScrubbingRef.current && lastDrawTs > 0 && now - lastDrawTs < minFrameMs) {
        return;
      }
      lastDrawTs = now;

      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const dt = reducedMotion ? rawDt * 0.15 : rawDt;
      elapsed += dt;

      // Smoothly interpolate render params for cinematic day/twilight/night transitions
      const lerpSpeed = isScrubbingRef.current ? 7.5 : 2.1;
      const lerpAlpha = 1 - Math.exp(-rawDt * lerpSpeed);
      const p = lerpParams(currentParamsRef.current, targetParamsRef.current, lerpAlpha);
      currentParamsRef.current = p;

      const tiltAlpha = 1 - Math.exp(-rawDt * 5.0);
      currentTiltRef.current.x += (targetTiltRef.current.x - currentTiltRef.current.x) * tiltAlpha;
      currentTiltRef.current.y += (targetTiltRef.current.y - currentTiltRef.current.y) * tiltAlpha;

      // Smoothly let parted fog drift back over ~3.5 seconds
      if (fogClearRef.current.strength > 0.003) {
        fogClearRef.current.strength *= Math.exp(-rawDt * 0.62);
      } else {
        fogClearRef.current.strength = 0;
      }

      // Accumulate wind drift smoothly (prevents jumps when wind direction changes)
      windOffsetX += p.windVelX * dt * 1.45;
      windOffsetY += p.windVelY * dt * 1.45;

      // Thunderstorm lightning clock + synchronized distant thunder audio
      if (p.stormAmount > 0.35 && !reducedMotion) {
        nextLightningIn -= rawDt;
        if (nextLightningIn <= 0) {
          activeBolt = createLightningBolt(width, height);
          lightningGlow = 0.92 + Math.random() * 0.25;
          audioRef.current?.triggerThunder(lightningGlow);
          nextLightningIn = 3.2 + Math.random() * 4.4;
        }
      }
      if (lightningGlow > 0.002) {
        lightningGlow *= Math.exp(-rawDt * 9.5);
      } else {
        lightningGlow = 0;
      }

      // Clear starry night rare shooting star clock
      const canShowMeteor =
        p.daylight < 0.15 && p.cloudCoverage < 0.55 && p.fogAmount < 0.4 && !reducedMotion;
      if (canShowMeteor && !activeMeteor) {
        nextMeteorIn -= rawDt;
        if (nextMeteorIn <= 0) {
          const goRight = Math.random() > 0.35;
          activeMeteor = {
            x: goRight ? 0.14 + Math.random() * 0.45 : 0.42 + Math.random() * 0.44,
            y: 0.06 + Math.random() * 0.16,
            vx: (goRight ? 1 : -1) * (0.28 + Math.random() * 0.16),
            vy: 0.14 + Math.random() * 0.09,
            age: 0,
            maxAge: 0.48 + Math.random() * 0.18,
            length: 26 + Math.random() * 22,
          };
          nextMeteorIn = 9.0 + Math.random() * 8.5;
        }
      }

      // ---- 1. RENDER GPU WEBGL VOLUMETRIC SKY + COTTON CLOUDS + 2.5D ISLAND ----
      if (gl && program) {
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, islandTexture);
        gl.uniform1i(uniforms.uIslandTex, 0);
        gl.uniform1f(uniforms.uTexReady, texReady);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, surfaceTexture);
        gl.uniform1i(uniforms.uSurfaceMap, 1);
        gl.uniform1f(uniforms.uSurfaceReady, surfaceReady);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, roadLightTexture);
        gl.uniform1i(uniforms.uRoadLightMap, 2);
        gl.uniform1f(uniforms.uRoadLightReady, roadLightReady);

        gl.uniform2f(uniforms.uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.uTime, elapsed);
        gl.uniform2f(uniforms.uWindOffset, windOffsetX, windOffsetY);
        gl.uniform1f(
          uniforms.uWindStrength,
          Math.min(1, Math.max(0, (p.windSpeedKmh - 4) / 45))
        );
        gl.uniform2f(uniforms.uTilt, currentTiltRef.current.x, currentTiltRef.current.y);

        gl.uniform1f(uniforms.uCloudCoverage, p.cloudCoverage);
        gl.uniform1f(uniforms.uCloudDensity, p.cloudDensity);
        gl.uniform1f(uniforms.uCloudDarkness, p.cloudDarkness);
        gl.uniform1f(uniforms.uFogAmount, p.fogAmount);
        gl.uniform1f(uniforms.uRainAmount, p.rainAmount);
        gl.uniform1f(uniforms.uSnowAmount, p.snowAmount);
        gl.uniform1f(uniforms.uStormAmount, p.stormAmount);

        gl.uniform1f(uniforms.uDaylight, p.daylight);
        gl.uniform1f(uniforms.uGoldenHour, p.goldenHour);
        gl.uniform1f(uniforms.uSunSide, p.sunSide);
        gl.uniform1f(uniforms.uSunElevation, p.sunElevation);
        gl.uniform1f(uniforms.uLightning, lightningGlow);

        gl.uniform4f(
          uniforms.uSeason,
          p.seasonSpring,
          p.seasonSummer,
          p.seasonAutumn,
          p.seasonWinter
        );
        gl.uniform3f(
          uniforms.uNightStagger,
          p.staggerStreet,
          p.staggerBuildings,
          p.staggerSports
        );
        gl.uniform3f(
          uniforms.uFogClear,
          fogClearRef.current.x,
          fogClearRef.current.y,
          fogClearRef.current.strength
        );

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // ---- 2. RENDER HIGH-DPI CANVAS 2D ATMOSPHERIC PARTICLES & SKY MICRO-LIFE ----
      if (fxCtx) {
        const hasSunRays = p.sunRayStrength > 0.04 && p.daylight > 0.25 && p.fogAmount < 0.45;
        const hasRain = p.rainAmount > 0.03;
        const hasBolt = !!(activeBolt && activeBolt.alpha > 0.02);
        const hasSnow = p.snowAmount > 0.03;
        const hasBirds =
          p.daylight > 0.35 && p.rainAmount < 0.25 && p.snowAmount < 0.2 && p.fogAmount < 0.5 && !reducedMotion;
        const hasMeteor = !!(activeMeteor && activeMeteor.age < activeMeteor.maxAge);
        const autumnVisCheck = p.seasonAutumn * (1 - Math.max(p.rainAmount, p.snowAmount) * 0.85);
        const springVisCheck = p.seasonSpring * (1 - Math.max(p.rainAmount, p.snowAmount) * 0.85) * Math.max(0.25, p.daylight);
        const hasLeaves = autumnVisCheck > 0.08 || springVisCheck > 0.08;
        const anyFxActive =
          hasSunRays || hasRain || hasBolt || hasSnow || hasLeaves || hasBirds || hasMeteor;

        if (anyFxActive || fxHasPixels) {
          fxCtx.clearRect(0, 0, width, height);
          fxHasPixels = anyFxActive;
        }

        // A. Volumetric Crepuscular Sunbeams (God Rays) on clear/partly cloudy daylight
        if (hasSunRays) {
          const sunX = width * p.sunSide;
          const sunY = height * (1 - (0.50 + Math.max(-0.25, Math.min(0.95, p.sunElevation)) * 0.42));
          const rayAlpha = p.sunRayStrength * p.daylight * (1 - p.cloudDarkness * 0.85) * 0.14;

          fxCtx.save();
          fxCtx.globalCompositeOperation = 'screen';
          for (let i = 0; i < 4; i++) {
            const sway = Math.sin(elapsed * 0.35 + i * 1.7) * 0.05;
            const spread = -0.35 + i * 0.24 + sway;
            const targetX = width * (0.28 + i * 0.18 + spread * 0.2);
            const targetY = height * 0.92;
            const beamWidth = width * (0.065 + (i % 2) * 0.035);

            const grad = fxCtx.createLinearGradient(sunX, sunY, targetX, targetY);
            const r = 255;
            const g = Math.round(245 - p.goldenHour * 48);
            const b = Math.round(215 - p.goldenHour * 95);
            grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(rayAlpha * 1.35).toFixed(4)})`);
            grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(rayAlpha * 0.45).toFixed(4)})`);
            grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

            fxCtx.fillStyle = grad;
            fxCtx.beginPath();
            fxCtx.moveTo(sunX - beamWidth * 0.16, sunY);
            fxCtx.lineTo(sunX + beamWidth * 0.16, sunY);
            fxCtx.lineTo(targetX + beamWidth, targetY);
            fxCtx.lineTo(targetX - beamWidth, targetY);
            fxCtx.closePath();
            fxCtx.fill();
          }
          fxCtx.restore();
        }

        // B. Slanted Rain Streaks + Isometric Campus Surface Water Splash Ripples
        if (p.rainAmount > 0.03) {
          const activeCount = Math.floor(rainDrops.length * Math.min(1, p.rainAmount * 1.15));
          const windTiltPx = (p.windVelX >= 0 ? 1 : -1) * (4 + (p.windSpeedKmh / 55) * 18);
          const rainColorR = Math.round(188 + p.daylight * 38);
          const rainColorG = Math.round(210 + p.daylight * 30);
          const rainColorB = 248;

          fxCtx.save();
          fxCtx.lineCap = 'round';
          for (let i = 0; i < activeCount; i++) {
            const d = rainDrops[i];
            d.y += d.speed * dt * (1.25 + p.rainAmount * 0.6);
            d.x += (windTiltPx / Math.max(120, width)) * d.speed * dt * 1.9;

            if (d.y > 1.05) {
              d.y = -0.05 - Math.random() * 0.12;
              d.x = Math.random();
            }
            if (d.x > 1.08) d.x -= 1.16;
            if (d.x < -0.08) d.x += 1.16;

            const px = d.x * width;
            const py = d.y * height;
            const dx = (windTiltPx * d.len) / 26;
            const dy = d.len;

            fxCtx.strokeStyle = `rgba(${rainColorR}, ${rainColorG}, ${rainColorB}, ${(d.opacity * Math.min(1, p.rainAmount * 1.2)).toFixed(3)})`;
            fxCtx.lineWidth = d.depth > 0.9 ? 1.25 : 0.85;
            fxCtx.beginPath();
            fxCtx.moveTo(px, py);
            fxCtx.lineTo(px + dx, py + dy);
            fxCtx.stroke();
          }

          // Drain interactive tap-to-ripple coordinates (concentric isometric water rings)
          while (pendingRipplesRef.current.length > 0) {
            const tap = pendingRipplesRef.current.shift()!;
            ripples.push({
              x: tap.x * width,
              y: tap.y * height,
              age: 0,
              maxAge: 0.62,
              maxRx: 14,
            });
            ripples.push({
              x: tap.x * width,
              y: tap.y * height,
              age: -0.1,
              maxAge: 0.72,
              maxRx: 21,
            });
          }

          // Spawn isometric surface splash ripples directly over the campus plateau silhouette
          const spawnRate = p.rainAmount * 22 * dt;
          if (Math.random() < spawnRate && ripples.length < 32) {
            // Elliptical campus plateau approximation matching ISO3 top surface
            const angle = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(Math.random());
            const rx = 0.50 + Math.cos(angle) * rad * 0.34;
            const ry = 0.44 + Math.sin(angle) * rad * 0.22;
            ripples.push({
              x: rx * width,
              y: ry * height,
              age: 0,
              maxAge: 0.42 + Math.random() * 0.25,
              maxRx: 5 + Math.random() * 6,
            });
          }

          for (let i = ripples.length - 1; i >= 0; i--) {
            const r = ripples[i];
            r.age += dt;
            if (r.age < 0) continue;
            if (r.age >= r.maxAge) {
              ripples.splice(i, 1);
              continue;
            }
            const t = r.age / r.maxAge;
            const curRx = 1.5 + t * r.maxRx;
            const curRy = curRx * 0.42; // Isometric elliptical flattening
            const alpha = (1 - t) * 0.48 * Math.max(0.45, p.rainAmount);
            fxCtx.strokeStyle = `rgba(220, 238, 255, ${alpha.toFixed(3)})`;
            fxCtx.lineWidth = r.maxRx > 12 ? 1.05 : 0.9;
            fxCtx.beginPath();
            fxCtx.ellipse(r.x, r.y, curRx, curRy, 0, 0, Math.PI * 2);
            fxCtx.stroke();
          }
          fxCtx.restore();
        }

        // C. Branching Atmospheric Lightning Bolts
        if (activeBolt && activeBolt.alpha > 0.02) {
          fxCtx.save();
          fxCtx.globalCompositeOperation = 'screen';

          const drawPath = (pts: { x: number; y: number }[], coreW: number, glowW: number, alphaMul: number) => {
            if (pts.length < 2) return;
            fxCtx.beginPath();
            fxCtx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) {
              fxCtx.lineTo(pts[i].x, pts[i].y);
            }
            fxCtx.strokeStyle = `rgba(147, 197, 253, ${(activeBolt!.alpha * 0.55 * alphaMul).toFixed(3)})`;
            fxCtx.lineWidth = glowW;
            fxCtx.stroke();

            fxCtx.strokeStyle = `rgba(248, 252, 255, ${(activeBolt!.alpha * 0.95 * alphaMul).toFixed(3)})`;
            fxCtx.lineWidth = coreW;
            fxCtx.stroke();
          };

          drawPath(activeBolt.points, 1.8, 7.5, 1.0);
          for (const branch of activeBolt.branches) {
            drawPath(branch, 1.0, 4.0, 0.72);
          }

          activeBolt.alpha *= Math.exp(-rawDt * 11.5);
          if (activeBolt.alpha <= 0.02) activeBolt = null;
          fxCtx.restore();
        }

        // D. Soft Multi-Depth Bokeh Snowflakes
        if (p.snowAmount > 0.03) {
          const activeSnow = Math.floor(snowFlakes.length * Math.min(1, p.snowAmount * 1.15));
          const windPush = p.windVelX * 1.6;
          fxCtx.save();
          for (let i = 0; i < activeSnow; i++) {
            const s = snowFlakes[i];
            s.y += s.speedY * dt * (1.0 + p.snowAmount * 0.45);
            s.x += (windPush + Math.sin(elapsed * 1.3 + s.driftPhase) * s.driftAmp) * dt;

            if (s.y > 1.05) {
              s.y = -0.04;
              s.x = Math.random();
            }
            if (s.x > 1.06) s.x -= 1.12;
            if (s.x < -0.06) s.x += 1.12;

            const px = s.x * width;
            const py = s.y * height;
            const alpha = s.opacity * Math.min(1, p.snowAmount * 1.2);
            const size = s.r * 3.2;

            if (snowSprite) {
              fxCtx.globalAlpha = alpha;
              fxCtx.drawImage(snowSprite, px - size * 0.5, py - size * 0.5, size, size);
            } else {
              fxCtx.fillStyle = `rgba(245, 250, 255, ${alpha.toFixed(3)})`;
              fxCtx.beginPath();
              fxCtx.arc(px, py, s.r, 0, Math.PI * 2);
              fxCtx.fill();
            }
          }
          fxCtx.restore();
        }

        // E. Seasonal Organic Micro-Particles (Autumn Leaves / Spring Blossom Petals)
        const autumnVis = p.seasonAutumn * (1 - Math.max(p.rainAmount, p.snowAmount) * 0.85);
        const springVis = p.seasonSpring * (1 - Math.max(p.rainAmount, p.snowAmount) * 0.85) * Math.max(0.25, p.daylight);

        if (autumnVis > 0.08 || springVis > 0.08) {
          const isAutumn = autumnVis >= springVis;
          const vis = Math.max(autumnVis, springVis);
          const count = isAutumn ? 18 : 14;
          const windSign = p.windVelX >= 0 ? 1 : -1;

          fxCtx.save();
          for (let i = 0; i < count; i++) {
            const lf = organicLeaves[i];
            lf.x += (lf.speedX * windSign + Math.sin(elapsed * 1.1 + lf.wobble) * 0.014) * dt;
            lf.y += lf.speedY * dt;
            lf.rot += lf.rotSpeed * dt;

            if (lf.y > 1.05) {
              lf.y = -0.05;
              lf.x = Math.random();
            }
            if (lf.x > 1.06) lf.x -= 1.12;
            if (lf.x < -0.06) lf.x += 1.12;

            fxCtx.save();
            fxCtx.translate(lf.x * width, lf.y * height);
            fxCtx.rotate(lf.rot);
            fxCtx.globalAlpha = vis * (isAutumn ? 0.78 : 0.65);

            if (isAutumn) {
              fxCtx.fillStyle = AUTUMN_COLORS[lf.hueIndex % AUTUMN_COLORS.length];
              fxCtx.beginPath();
              fxCtx.ellipse(0, 0, lf.size * 1.25, lf.size * 0.58, 0, 0, Math.PI * 2);
              fxCtx.fill();
            } else {
              fxCtx.fillStyle = SPRING_PETALS[lf.hueIndex % SPRING_PETALS.length];
              fxCtx.beginPath();
              fxCtx.ellipse(0, 0, lf.size * 0.85, lf.size * 0.48, 0, 0, Math.PI * 2);
              fxCtx.fill();
            }
            fxCtx.restore();
          }
          fxCtx.restore();
        }
        // F. Distant Photorealistic Soaring Birds (subtle curved silhouettes with aerial perspective)
        if (hasBirds) {
          const birdVis =
            Math.min(1, (p.daylight - 0.35) / 0.4) * (1 - p.rainAmount * 3.5) * (1 - p.fogAmount * 1.8);
          if (birdVis > 0.05) {
            fxCtx.save();
            fxCtx.lineCap = 'round';
            for (let i = 0; i < birds.length; i++) {
              const b = birds[i];
              b.x += (b.vx + p.windVelX * 0.25) * dt;
              b.y += (b.vy + Math.sin(elapsed * 0.55 + b.glidePhase) * 0.0028) * dt;
              if (b.x > 1.08) {
                b.x = -0.08;
                b.y = 0.11 + Math.random() * 0.2;
              } else if (b.x < -0.1) {
                b.x = 1.06;
              }
              if (b.y < 0.08) b.y = 0.08;
              if (b.y > 0.34) b.y = 0.34;

              const bx = b.x * width;
              const by = b.y * height;
              // Alternate natural gentle wingbeats with smooth soaring glides
              const glideEnv = Math.max(0, Math.sin(elapsed * 0.52 + b.glidePhase));
              const flap = Math.sin(elapsed * b.flapSpeed + b.flapPhase) * (0.28 + glideEnv * 0.72);
              const tipY = -flap * b.span * 0.46;
              const midY = -b.span * 0.16 - flap * b.span * 0.14;
              const alpha = birdVis * (0.22 + b.depth * 0.26);

              const r = Math.round(34 + p.goldenHour * 26);
              const g = Math.round(46 + p.goldenHour * 10);
              const bl = Math.round(64 - p.goldenHour * 10);
              fxCtx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
              fxCtx.lineWidth = Math.max(0.85, b.depth * 1.15);

              fxCtx.beginPath();
              fxCtx.moveTo(bx - b.span, by + tipY);
              fxCtx.quadraticCurveTo(bx - b.span * 0.42, by + midY, bx, by);
              fxCtx.quadraticCurveTo(bx + b.span * 0.42, by + midY, bx + b.span, by + tipY);
              fxCtx.stroke();
            }
            fxCtx.restore();
          }
        }

        // G. Rare Clear-Night Hairline Shooting Star
        if (activeMeteor) {
          activeMeteor.age += rawDt;
          if (activeMeteor.age >= activeMeteor.maxAge || p.daylight > 0.25) {
            activeMeteor = null;
          } else {
            const t = activeMeteor.age / activeMeteor.maxAge;
            const env = Math.sin(t * Math.PI);
            const headX = (activeMeteor.x + activeMeteor.vx * activeMeteor.age) * width;
            const headY = (activeMeteor.y + activeMeteor.vy * activeMeteor.age) * height;
            const speedLen = Math.hypot(activeMeteor.vx, activeMeteor.vy) || 1;
            const tailLen = activeMeteor.length * (0.45 + 0.55 * env);
            const tailX = headX - (activeMeteor.vx / speedLen) * tailLen;
            const tailY = headY - (activeMeteor.vy / speedLen) * tailLen;

            fxCtx.save();
            fxCtx.globalCompositeOperation = 'screen';
            const grad = fxCtx.createLinearGradient(headX, headY, tailX, tailY);
            grad.addColorStop(0, `rgba(248, 252, 255, ${(0.88 * env).toFixed(3)})`);
            grad.addColorStop(0.35, `rgba(186, 220, 255, ${(0.42 * env).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(186, 220, 255, 0)');
            fxCtx.strokeStyle = grad;
            fxCtx.lineWidth = 1.15;
            fxCtx.lineCap = 'round';
            fxCtx.beginPath();
            fxCtx.moveTo(headX, headY);
            fxCtx.lineTo(tailX, tailY);
            fxCtx.stroke();
            fxCtx.restore();
          }
        }
      }
    };

    startLoop();

    return () => {
      cancelled = true;
      syncLoopRef.current = null;
      stopLoop();
      ro.disconnect();
      if (io) io.disconnect();
      if (!isFullscreen) {
        window.removeEventListener('scroll', onScrollActivity, true);
        window.removeEventListener('touchmove', onScrollActivity);
      }
      document.removeEventListener('visibilitychange', onVisibility);
      glCanvas.removeEventListener('webglcontextlost', onContextLost, false);
      if (gl) {
        if (islandTexture) gl.deleteTexture(islandTexture);
        if (surfaceTexture) gl.deleteTexture(surfaceTexture);
        if (roadLightTexture) gl.deleteTexture(roadLightTexture);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [isFullscreen, isLandscapeRotated, variant]);

  const activeWeatherLabel =
    simWeather
      ? WEATHER_OPTIONS.find((w) => w.id === simWeather)?.label || 'Canlı'
      : conditionLabel || WEATHER_OPTIONS.find((w) => w.id === effectivePreset)?.label || 'Canlı';

  const renderSimBar = (overlayMode: boolean) => (
    <div
      className={
        overlayMode
          ? 'rounded-xl bg-slate-950/75 backdrop-blur-md border border-white/15 p-2.5 space-y-2 shadow-2xl'
          : variant === 'stage'
            ? 'mx-4 sm:mx-6 mt-3 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/[0.1] p-3 space-y-2'
            : 'rounded-xl bg-[#14232d] border border-white/10 p-2.5 space-y-2'
      }
    >
      {/* Weather Preset Buttons */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
        <span className="text-[10px] font-semibold text-stone-400 shrink-0 mr-1">Hava</span>
        {WEATHER_OPTIONS.map((opt) => {
          const active = (simWeather ?? effectivePreset) === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSimWeather(opt.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-400 text-stone-950'
                  : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Time of Day & Season Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
        <div className="flex items-center gap-1">
          <span className="text-[10px] font-semibold text-stone-400 mr-1">Saat</span>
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
                className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[10px] font-semibold text-stone-400 mr-1">Mevsim</span>
          {SEASON_OPTIONS.map((s) => {
            const active = effectiveSeason === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSimSeason(s.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-white/5 text-stone-300 hover:bg-white/10 hover:text-white'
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

  const renderCanvasLayers = () => (
    <>
      {/* Primary GPU WebGL Canvas (Sky + Volumetric Cotton Clouds + Ground Shadows + Shaded Island) */}
      {!webglFallback ? (
        <canvas
          ref={glCanvasRef}
          className="absolute inset-0 w-full h-full block"
        />
      ) : (
        /* Graceful Fallback for software/non-WebGL environments */
        <div
          className="absolute inset-0 flex items-center justify-center p-3 transition-colors duration-700"
          style={{
            background:
              targetParams.daylight < 0.3
                ? 'linear-gradient(180deg, #0b1426 0%, #172740 100%)'
                : targetParams.goldenHour > 0.5
                  ? 'linear-gradient(180deg, #2d3d6e 0%, #c96f55 60%, #f5a962 100%)'
                  : 'linear-gradient(180deg, #2d73c4 0%, #9fd0f2 100%)',
          }}
        >
          <img
            src="/assets/campus-diorama-iso.webp"
            alt="Kilis 7 Aralık Üniversitesi Merkez Kampüs İzometrik Görünüm"
            referrerPolicy="no-referrer"
            className="w-[92%] h-auto object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.45)]"
          />
        </div>
      )}

      {/* Secondary High-DPI Particle Overlay Canvas */}
      <canvas
        ref={fxCanvasRef}
        className="absolute inset-0 w-full h-full block pointer-events-none"
      />

      {/* Subtle Initial Shimmer while WebP texture decodes */}
      {!imageLoaded && (
        <div className="absolute inset-0 bg-[#12222d]/60 flex items-center justify-center pointer-events-none">
          <span className="text-[11px] font-medium text-white/75 tracking-wide">
            Kampüs sahnesi yükleniyor...
          </span>
        </div>
      )}
    </>
  );

  const isHero = variant === 'hero';
  const isStage = variant === 'stage';

  return (
    <div className={isHero || isStage ? '' : 'space-y-2'}>
      {/* Inline Stage (yields cleanly to placeholder while Fullscreen Portal owns the live WebGL stage) */}
      {!isFullscreen ? (
        isStage ? (
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            className={`relative w-full h-[284px] sm:h-[328px] overflow-hidden bg-[#0a1421] select-none touch-pan-y ${
              isScrubbing ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{ contain: 'layout paint' }}
            aria-label="Kilis 7 Aralık Üniversitesi Merkez Kampüs Canlı Hava Durumu Dioramı"
          >
            {renderCanvasLayers()}

            {/* Floating Sky Scrub Indicator (only shown while dragging time or holding a scrubbed hour) */}
            {scrubMinutes !== null && (
              <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950/75 border border-white/15 text-[11px] font-semibold text-white/95 shadow-md tabular-nums">
                <span>{scrubbedClockStr}</span>
                <span className="text-white/40" aria-hidden="true">·</span>
                <span className="text-amber-300">{describePhaseFromMinutes(scrubMinutes)}</span>
              </div>
            )}

            {/* Subtle top sky contrast scrim */}
            <div
              className="absolute inset-x-0 top-0 z-10 px-4 sm:px-6 pt-3.5 pb-10 pointer-events-none flex items-center justify-between gap-2"
              style={{
                background: 'linear-gradient(to bottom, rgba(6, 12, 22, 0.68) 0%, rgba(6, 12, 22, 0.25) 60%, transparent 100%)',
              }}
            >
              <div className="min-w-0 pointer-events-auto">{stageTopLeft}</div>

              <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
                {isSimulating && (
                  <button
                    type="button"
                    onClick={resetSimulation}
                    className="h-9 px-2.5 rounded-xl bg-amber-400/95 hover:bg-amber-300 text-slate-950 text-[11px] font-semibold flex items-center gap-1 shadow-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                      ? 'bg-sky-400/95 text-slate-950 border-sky-300 shadow-md'
                      : 'bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border-white/15'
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
                      ? 'bg-white text-slate-900 border-white shadow-md'
                      : 'bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border-white/15'
                  }`}
                  aria-expanded={showSimBar}
                  title="Hava, saat ve mevsim önizleme kontrollerini aç/kapat"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Önizle</span>
                </button>
                <button
                  type="button"
                  onClick={() => openFullscreen()}
                  className="h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border border-white/15 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Dioramı tam ekran veya yatay modda aç"
                  title={isPortraitViewport ? 'Yatay Tam Ekran Modu' : 'Tam Ekran Modu'}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tam Ekran</span>
                </button>
                {stageTopRightExtra}
              </div>
            </div>

            {/* Seamless bottom horizon fade blending diorama into modal canvas */}
            <div
              className="absolute inset-x-0 bottom-0 z-10 px-4 sm:px-6 pt-16 pb-4 pointer-events-none"
              style={{
                background: `linear-gradient(to top, ${stageFadeColor} 0%, ${stageFadeColor}e6 28%, ${stageFadeColor}66 64%, transparent 100%)`,
              }}
            >
              {stageBottomContent ? (
                <div className="pointer-events-auto">{stageBottomContent}</div>
              ) : (
                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-white/85 font-medium truncate">
                      <span>{activeWeatherLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{SEASON_LABELS[effectiveSeason]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {isSimulating ? 'Önizleme' : `${activeLabel}${timeStr ? ` (${timeStr})` : ''}`}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : isHero ? (
          <div
            ref={containerRef}
            role="button"
            tabIndex={0}
            onClick={() => onOpenDetails?.()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenDetails?.();
              }
            }}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="group relative w-full h-[228px] sm:h-[268px] md:h-[290px] rounded-2xl sm:rounded-3xl overflow-hidden border border-stone-300/75 dark:border-white/15 bg-[#0f1d28] shadow-lg select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
            style={{ contain: 'layout paint' }}
            aria-label="Kilis 7 Aralık Üniversitesi canlı hava durumu dioramı, detaylı saatlik tahmin için dokunun"
          >
            {renderCanvasLayers()}

            {/* Top Measured Contrast Scrim: University Title + Compact Fullscreen/Detail Triggers */}
            <div className="absolute inset-x-0 top-0 z-10 pt-3 pb-7 px-3.5 sm:px-5 bg-gradient-to-b from-slate-950/70 via-slate-950/25 to-transparent flex items-center justify-between gap-2.5 pointer-events-none">
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-display font-bold text-white tracking-tight truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]">
                  Kilis 7 Aralık Üniversitesi
                </h2>
              </div>

              <div
                className="flex items-center gap-1.5 shrink-0 pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => openFullscreen()}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-950/90 text-white/95 border border-white/20 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  aria-label="Dioramı tam ekran veya yatay modda aç"
                  title={isPortraitViewport ? 'Yatay Tam Ekran Modu' : 'Tam Ekran Modu'}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tam Ekran</span>
                </button>
                {onOpenDetails && (
                  <button
                    type="button"
                    onClick={onOpenDetails}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-950/90 text-white/95 border border-white/20 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    aria-label="Detaylı saatlik hava durumu tahminini aç"
                    title="Saatlik tahmin ve kaynak seçimi"
                  >
                    <span>Detaylar</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Bottom Measured Contrast Scrim: Live Temperature, Condition & Unboxed Atmospheric Readout */}
            <div className="absolute inset-x-0 bottom-0 z-10 pt-10 pb-3 sm:pb-3.5 px-3.5 sm:px-5 bg-gradient-to-t from-slate-950/88 via-slate-950/45 to-transparent pointer-events-none flex items-end justify-between gap-3">
              <div className="flex items-end gap-2.5 sm:gap-3 min-w-0">
                {typeof temperature === 'number' && !isNaN(temperature) && (
                  <span className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight tabular-nums leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                    {Math.round(temperature)}°
                  </span>
                )}
                <div className="min-w-0 pb-0.5">
                  <div className="text-xs sm:text-sm font-semibold text-white tracking-tight truncate leading-tight">
                    {activeWeatherLabel}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-white/80 font-medium truncate leading-tight mt-0.5">
                    <span>{SEASON_LABELS[effectiveSeason]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{timeStr || activeLabel}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3.5 text-[11px] sm:text-xs font-semibold text-white/90 tabular-nums shrink-0 pb-0.5">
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
                <span className="hidden xs:inline-flex items-center gap-1" title={`Rüzgâr Hızı: ${Math.round(windSpeed || 0)} km/s`}>
                  <Wind className="w-3.5 h-3.5 text-stone-300 shrink-0" strokeWidth={1.9} />
                  <span>{Math.round(windSpeed || 0)} km/s</span>
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            className={`relative w-full aspect-[16/9] min-h-[195px] sm:min-h-[250px] rounded-2xl overflow-hidden border border-white/15 bg-[#0f1d28] shadow-xl select-none touch-pan-y ${
              isScrubbing ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            aria-label="Kilis 7 Aralık Üniversitesi Merkez Kampüs Canlı Hava Durumu Dioramı"
          >
            {renderCanvasLayers()}

            {scrubMinutes !== null && (
              <div className="absolute top-12 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 border border-white/15 text-[10px] font-semibold text-white/95 shadow-md tabular-nums">
                <span>{scrubbedClockStr}</span>
                <span className="text-white/40" aria-hidden="true">·</span>
                <span className="text-amber-300">{describePhaseFromMinutes(scrubMinutes)}</span>
              </div>
            )}

            {/* Top-Right Compact Controls: Canlıya Dön · Ses · Önizle · Tam Ekran */}
            <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
              {isSimulating && (
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-stone-950 text-[10px] font-bold flex items-center gap-1 shadow-md transition-colors cursor-pointer"
                  title="Canlı meteoroloji verisine dön"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Canlıya Dön</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleSound}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-center ${
                  soundEnabled
                    ? 'bg-sky-400/95 text-slate-950 border-sky-300 shadow-md'
                    : 'bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border-white/20'
                }`}
                aria-label={soundEnabled ? 'Atmosfer sesini kapat' : 'Atmosfer sesini aç'}
                aria-pressed={soundEnabled}
                title={soundEnabled ? 'Atmosfer Sesi Açık' : 'Atmosfer Sesi Kapalı'}
              >
                {soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => setShowSimBar((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  showSimBar
                    ? 'bg-white text-slate-900 border-white shadow-md'
                    : 'bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border-white/20'
                }`}
                aria-expanded={showSimBar}
                title="Hava, saat ve mevsim önizleme kontrollerini aç/kapat"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Önizle</span>
              </button>
              <button
                type="button"
                onClick={() => openFullscreen()}
                className="px-2 py-1 rounded-lg bg-slate-950/65 hover:bg-slate-950/85 text-white/95 border border-white/20 text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                aria-label="Dioramı tam ekran veya yatay modda aç"
                title={isPortraitViewport ? 'Yatay Tam Ekran Modu' : 'Tam Ekran Modu'}
              >
                <Maximize2 className="w-3 h-3" />
                <span className="hidden sm:inline">Tam Ekran</span>
              </button>
            </div>

            {/* Measured Bottom Contrast Scrim with Clean Unboxed Typographic Metadata */}
            <div className="absolute inset-x-0 bottom-0 pt-8 pb-2.5 px-3 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent pointer-events-none flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs font-semibold text-white tracking-tight truncate">
                  Merkez Kampüs Dioramı
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-white/80 font-medium truncate">
                  <span>{activeWeatherLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{SEASON_LABELS[effectiveSeason]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {isSimulating ? 'Önizleme' : `${activeLabel}${timeStr ? ` (${timeStr})` : ''}`}
                  </span>
                </div>
              </div>

              <div className="text-[10px] text-white/75 font-mono tabular-nums shrink-0 hidden sm:block">
                {Math.round(windSpeed || 0)} km/s
              </div>
            </div>
          </div>
        )
      ) : (
        <div
          className={`w-full border border-white/10 bg-[#0f1d28] flex flex-col items-center justify-center gap-2 text-center p-4 ${
            isStage
              ? 'h-[284px] sm:h-[328px]'
              : isHero
                ? 'h-[228px] sm:h-[268px] md:h-[290px] rounded-2xl sm:rounded-3xl'
                : 'aspect-[16/9] min-h-[195px] sm:min-h-[250px] rounded-2xl'
          }`}
        >
          <span className="text-xs font-semibold text-white/80">
            Dioram tam ekran modunda görüntüleniyor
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

      {/* Inline Collapsible Simulation Strip (Modal & Stage Variants) */}
      {!isHero && !isFullscreen && showSimBar && renderSimBar(false)}

      {/* Fullscreen & Mobile Landscape Portal Stage */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[140] bg-[#071019] overflow-hidden select-none"
            role="dialog"
            aria-modal="true"
            aria-label="Tam Ekran Kampüs Hava Durumu Dioramı"
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <div
              ref={containerRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              className={`relative overflow-hidden bg-[#0a141f] touch-none ${
                isScrubbing ? 'cursor-grabbing' : 'cursor-grab'
              }`}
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
              {renderCanvasLayers()}

              {/* Fullscreen Floating Sky Scrub Clock */}
              {scrubMinutes !== null && (
                <div
                  className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/75 border border-white/20 text-xs font-semibold text-white shadow-xl tabular-nums"
                  style={{
                    marginTop: isLandscapeRotated ? 0 : 'env(safe-area-inset-top, 0px)',
                  }}
                >
                  <span>{scrubbedClockStr}</span>
                  <span className="text-white/40" aria-hidden="true">·</span>
                  <span className="text-amber-300">{describePhaseFromMinutes(scrubMinutes)}</span>
                </div>
              )}

              {/* Fullscreen Top-Right Action Bar */}
              <div
                className="absolute top-3 right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-1.5 sm:gap-2"
                style={{
                  paddingTop: isLandscapeRotated ? 0 : 'env(safe-area-inset-top, 0px)',
                }}
              >
                {isSimulating && (
                  <button
                    type="button"
                    onClick={resetSimulation}
                    className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-[11px] font-bold flex items-center gap-1.5 shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                    title="Canlı meteoroloji verisine dön"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Canlıya Dön</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleSound}
                  className={`p-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-center shadow-lg ${
                    soundEnabled
                      ? 'bg-sky-400/95 text-slate-950 border-sky-300'
                      : 'bg-slate-950/70 hover:bg-slate-950/85 text-white border-white/20'
                  }`}
                  aria-label={soundEnabled ? 'Atmosfer sesini kapat' : 'Atmosfer sesini aç'}
                  aria-pressed={soundEnabled}
                  title={soundEnabled ? 'Atmosfer Sesi Açık' : 'Atmosfer Sesi Kapalı'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>

                {/* Landscape / Portrait Rotation Toggle (ideal for vertical smartphones) */}
                {(isPortraitViewport || isLandscapeRotated) && (
                  <button
                    type="button"
                    onClick={() => setIsLandscapeRotated((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                      isLandscapeRotated
                        ? 'bg-sky-400/95 text-slate-950 border-sky-300 shadow-lg'
                        : 'bg-slate-950/70 hover:bg-slate-950/85 text-white border-white/20'
                    }`}
                    title={isLandscapeRotated ? 'Dikey görünüme geç' : 'Yatay görünüme geç'}
                  >
                    <Smartphone
                      className={`w-3.5 h-3.5 transition-transform ${
                        isLandscapeRotated ? 'rotate-0' : 'rotate-90'
                      }`}
                    />
                    <span>{isLandscapeRotated ? 'Dikey' : 'Yatay'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowSimBar((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                    showSimBar
                      ? 'bg-white text-slate-900 border-white shadow-lg'
                      : 'bg-slate-950/70 hover:bg-slate-950/85 text-white border-white/20'
                  }`}
                  aria-expanded={showSimBar}
                  title="Hava, saat ve mevsim önizleme kontrolleri"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Önizle</span>
                </button>

                <button
                  type="button"
                  onClick={closeFullscreen}
                  className="p-2 rounded-xl bg-slate-950/70 hover:bg-slate-950/85 text-white border border-white/20 transition-colors cursor-pointer flex items-center justify-center shadow-lg"
                  aria-label="Tam ekrandan çık"
                  title="Tam ekrandan çık (ESC)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Fullscreen Bottom HUD: Optional Simulation Controls + Clean Atmospheric Readout */}
              <div
                className="absolute inset-x-0 bottom-0 z-20 px-4 sm:px-6 pb-4 sm:pb-5 pt-12 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent pointer-events-none flex flex-col gap-3"
                style={{
                  paddingBottom: isLandscapeRotated
                    ? '1rem'
                    : 'max(1rem, env(safe-area-inset-bottom, 0px))',
                }}
              >
                {showSimBar && (
                  <div className="pointer-events-auto max-w-2xl">
                    {renderSimBar(true)}
                  </div>
                )}

                <div className="flex items-end justify-between gap-4">
                  <div className="flex items-baseline gap-3 min-w-0">
                    {typeof temperature === 'number' && !isNaN(temperature) && (
                      <span className="text-2xl sm:text-3xl font-display font-extrabold text-white tracking-tight tabular-nums leading-none">
                        {Math.round(temperature)}°C
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-white tracking-tight truncate">
                        Kilis 7 Aralık Üniversitesi · Merkez Kampüs
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-white/80 font-medium truncate">
                        <span>{activeWeatherLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{SEASON_LABELS[effectiveSeason]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {isSimulating
                            ? 'Önizleme'
                            : `${activeLabel}${timeStr ? ` (${timeStr})` : ''}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-white/80 font-mono tabular-nums shrink-0">
                    Rüzgâr {Math.round(windSpeed || 0)} km/s
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
