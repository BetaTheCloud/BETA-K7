import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, RotateCcw, Maximize2, Smartphone, X, Umbrella, Droplets, Wind, ChevronRight } from '../icons/AdaptiveIcon';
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
  variant?: 'modal' | 'hero';
  paused?: boolean;
  onOpenDetails?: () => void;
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

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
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

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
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
  const [webglFallback, setWebglFallback] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    pausedRef.current = paused;
    syncLoopRef.current?.();
  }, [paused]);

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

  const isSimulating = simWeather !== null || simTime !== null || simSeason !== null;

  const effectiveSeason: DioramaSeason = simSeason ?? realSeason;
  const effectiveWeatherCode = simWeather ? presetToWmo(simWeather) : weatherCode;
  const effectivePreset = simWeather ?? wmoToPreset(weatherCode);

  const targetParams = useMemo(
    () =>
      computeDioramaParams({
        weatherCode: effectiveWeatherCode,
        isDay: simTime ? (simTime === 'night' ? 0 : 1) : isDay,
        windSpeed: simWeather === 'storm' ? Math.max(windSpeed || 12, 34) : windSpeed,
        windDirection,
        rainChance,
        timeStr: simTime ? undefined : timeStr,
        sunrise,
        sunset,
        season: effectiveSeason,
        overrideTime: simTime,
      }),
    [effectiveWeatherCode, isDay, windSpeed, windDirection, rainChance, timeStr, sunrise, sunset, effectiveSeason, simTime, simWeather]
  );

  const targetParamsRef = useRef<DioramaRenderParams>(targetParams);
  const currentParamsRef = useRef<DioramaRenderParams>(targetParams);
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const currentTiltRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    targetParamsRef.current = targetParams;
  }, [targetParams]);

  // Reset simulation controls back to live data
  const resetSimulation = () => {
    setSimWeather(null);
    setSimTime(null);
    setSimSeason(null);
  };

  // Interactive subtle pointer parallax (automatically maps coordinates when rotated 90deg in landscape mode)
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    let ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    if (isFullscreen && isLandscapeRotated) {
      const rx = ny;
      const ry = -nx;
      nx = rx;
      ny = ry;
    }
    targetTiltRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
  };

  const handlePointerLeave = () => {
    targetTiltRef.current = { x: 0, y: 0 };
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

    // Initialize WebGL context
    const gl =
      (glCanvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'default' }) as WebGLRenderingContext | null) ||
      (glCanvas.getContext('experimental-webgl', { alpha: false, antialias: true }) as WebGLRenderingContext | null);

    let program: WebGLProgram | null = null;
    let islandTexture: WebGLTexture | null = null;
    let texReady = 0;

    let uniforms: Record<string, WebGLUniformLocation | null> = {};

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
          'uResolution',
          'uTime',
          'uWindOffset',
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
      } else {
        setWebglFallback(true);
      }
    } else {
      setWebglFallback(true);
    }

    // Load transparent isometric campus cutout
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/assets/campus-diorama-iso.webp';
    img.onload = () => {
      if (cancelled) return;
      if (gl && islandTexture) {
        gl.bindTexture(gl.TEXTURE_2D, islandTexture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        texReady = 1;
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

    let width = 1;
    let height = 1;
    let dpr = 1;

    const resize = () => {
      // clientWidth / clientHeight always report exact unrotated layout dimensions even under rotate(90deg)
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      width = Math.max(1, Math.floor(cw || container.getBoundingClientRect().width));
      height = Math.max(1, Math.floor(ch || container.getBoundingClientRect().height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      // WebGL capped slightly lower in inline hero card for buttery-smooth mobile scrolling
      const glScale = Math.min(dpr, variant === 'hero' && !isFullscreen ? 1.25 : 1.5);
      glCanvas.width = Math.max(1, Math.floor(width * glScale));
      glCanvas.height = Math.max(1, Math.floor(height * glScale));
      if (gl) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      }

      const fxScale = variant === 'hero' && !isFullscreen ? Math.min(dpr, 1.5) : dpr;
      fxCanvas.width = Math.max(1, Math.floor(width * fxScale));
      fxCanvas.height = Math.max(1, Math.floor(height * fxScale));
      if (fxCtx) {
        fxCtx.setTransform(fxScale, 0, 0, fxScale, 0, 0);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let windOffsetX = 0;
    let windOffsetY = 0;
    let isTabHidden = document.visibilityState === 'hidden';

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

    const renderFrame = (now: number) => {
      rafId = 0;
      if (!shouldRun()) return;
      rafId = requestAnimationFrame(renderFrame);

      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const dt = reducedMotion ? rawDt * 0.15 : rawDt;
      elapsed += dt;

      // Smoothly interpolate render params for cinema-grade transitions between hours/modes
      const lerpAlpha = 1 - Math.exp(-rawDt * 3.8);
      const p = lerpParams(currentParamsRef.current, targetParamsRef.current, lerpAlpha);
      currentParamsRef.current = p;

      const tiltAlpha = 1 - Math.exp(-rawDt * 5.0);
      currentTiltRef.current.x += (targetTiltRef.current.x - currentTiltRef.current.x) * tiltAlpha;
      currentTiltRef.current.y += (targetTiltRef.current.y - currentTiltRef.current.y) * tiltAlpha;

      // Accumulate wind drift smoothly (prevents jumps when wind direction changes)
      windOffsetX += p.windVelX * dt * 1.45;
      windOffsetY += p.windVelY * dt * 1.45;

      // Thunderstorm lightning clock
      if (p.stormAmount > 0.35 && !reducedMotion) {
        nextLightningIn -= rawDt;
        if (nextLightningIn <= 0) {
          activeBolt = createLightningBolt(width, height);
          lightningGlow = 0.92 + Math.random() * 0.25;
          nextLightningIn = 3.2 + Math.random() * 4.4;
        }
      }
      if (lightningGlow > 0.002) {
        lightningGlow *= Math.exp(-rawDt * 9.5);
      } else {
        lightningGlow = 0;
      }

      // ---- 1. RENDER GPU WEBGL VOLUMETRIC SKY + COTTON CLOUDS + ISLAND ----
      if (gl && program) {
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, islandTexture);
        gl.uniform1i(uniforms.uIslandTex, 0);
        gl.uniform1f(uniforms.uTexReady, texReady);
        gl.uniform2f(uniforms.uResolution, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.uTime, elapsed);
        gl.uniform2f(uniforms.uWindOffset, windOffsetX, windOffsetY);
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

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // ---- 2. RENDER HIGH-DPI CANVAS 2D ATMOSPHERIC PARTICLES ----
      if (fxCtx) {
        fxCtx.clearRect(0, 0, width, height);

        // A. Volumetric Crepuscular Sunbeams (God Rays) on clear/partly cloudy daylight
        if (p.sunRayStrength > 0.04 && p.daylight > 0.25 && p.fogAmount < 0.45) {
          const sunX = width * p.sunSide;
          const sunY = height * (1 - (0.64 + p.sunElevation * 0.28));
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

          // Spawn isometric surface splash ripples directly over the campus plateau silhouette
          const spawnRate = p.rainAmount * 22 * dt;
          if (Math.random() < spawnRate && ripples.length < 28) {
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
            if (r.age >= r.maxAge) {
              ripples.splice(i, 1);
              continue;
            }
            const t = r.age / r.maxAge;
            const curRx = 1.5 + t * r.maxRx;
            const curRy = curRx * 0.42; // Isometric elliptical flattening
            const alpha = (1 - t) * 0.42 * p.rainAmount;
            fxCtx.strokeStyle = `rgba(220, 238, 255, ${alpha.toFixed(3)})`;
            fxCtx.lineWidth = 0.9;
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

            const grad = fxCtx.createRadialGradient(px, py, 0, px, py, s.r * 1.6);
            grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
            grad.addColorStop(0.6, `rgba(230, 242, 255, ${(alpha * 0.55).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(230, 242, 255, 0)');
            fxCtx.fillStyle = grad;
            fxCtx.beginPath();
            fxCtx.arc(px, py, s.r * 1.6, 0, Math.PI * 2);
            fxCtx.fill();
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
      }
    };

    startLoop();

    return () => {
      cancelled = true;
      syncLoopRef.current = null;
      stopLoop();
      ro.disconnect();
      if (io) io.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (gl) {
        if (islandTexture) gl.deleteTexture(islandTexture);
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
            const active = simTime === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSimTime(t.id)}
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

  return (
    <div className={isHero ? '' : 'space-y-2'}>
      {/* Inline Stage (yields cleanly to placeholder while Fullscreen Portal owns the live WebGL stage) */}
      {!isFullscreen ? (
        isHero ? (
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
                  className="px-2.5 py-1.5 rounded-xl bg-slate-950/55 hover:bg-slate-950/80 text-white/95 border border-white/20 backdrop-blur-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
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
                    className="px-2.5 py-1.5 rounded-xl bg-slate-950/55 hover:bg-slate-950/80 text-white/95 border border-white/20 backdrop-blur-md text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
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
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="relative w-full aspect-[16/9] min-h-[195px] sm:min-h-[250px] rounded-2xl overflow-hidden border border-white/15 bg-[#0f1d28] shadow-xl select-none"
            aria-label="Kilis 7 Aralık Üniversitesi Merkez Kampüs Canlı Hava Durumu Dioramı"
          >
            {renderCanvasLayers()}

            {/* Top-Right Compact Controls: Canlıya Dön · Önizle · Tam Ekran */}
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
                onClick={() => setShowSimBar((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1.5 backdrop-blur-md border transition-colors cursor-pointer ${
                  showSimBar
                    ? 'bg-white text-slate-900 border-white shadow-md'
                    : 'bg-slate-950/55 hover:bg-slate-950/75 text-white/95 border-white/20'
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
                className="px-2 py-1 rounded-lg bg-slate-950/55 hover:bg-slate-950/80 text-white/95 border border-white/20 backdrop-blur-md text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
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
            isHero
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

      {/* Inline Collapsible Simulation Strip (Modal Variant Only) */}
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
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
              className="relative overflow-hidden bg-[#0a141f]"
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

                {/* Landscape / Portrait Rotation Toggle (ideal for vertical smartphones) */}
                {(isPortraitViewport || isLandscapeRotated) && (
                  <button
                    type="button"
                    onClick={() => setIsLandscapeRotated((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md border transition-colors cursor-pointer whitespace-nowrap ${
                      isLandscapeRotated
                        ? 'bg-sky-400/95 text-slate-950 border-sky-300 shadow-lg'
                        : 'bg-slate-950/60 hover:bg-slate-950/80 text-white border-white/20'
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
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 backdrop-blur-md border transition-colors cursor-pointer whitespace-nowrap ${
                    showSimBar
                      ? 'bg-white text-slate-900 border-white shadow-lg'
                      : 'bg-slate-950/60 hover:bg-slate-950/80 text-white border-white/20'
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
                  className="p-2 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white border border-white/20 backdrop-blur-md transition-colors cursor-pointer flex items-center justify-center shadow-lg"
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
