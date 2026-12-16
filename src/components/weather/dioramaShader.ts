export type DioramaSeason = 'spring' | 'summer' | 'autumn' | 'winter';
export type DioramaTimeOfDay = 'dawn' | 'day' | 'golden' | 'night';

export type DioramaWeatherPreset =
  | 'clear'
  | 'partly_cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm'
  | 'snow';

export interface DioramaRenderParams {
  // 0 = clear, 1 = full overcast/storm
  cloudCoverage: number;
  // 0 = wispy fair cumulus, 1 = dense heavy storm cumulus
  cloudDensity: number;
  // 0 = pure white sunlit cotton, 1 = dark storm belly
  cloudDarkness: number;
  // 0 = none, 1 = dense low valley fog
  fogAmount: number;
  // 0 = dry, 1 = heavy rain
  rainAmount: number;
  // 0 = dry, 1 = heavy snow + roof accumulation
  snowAmount: number;
  // 0 = none, 1 = active thunderstorm
  stormAmount: number;
  // 0 = night, 1 = full bright midday
  daylight: number;
  // 0 = neutral, 1 = peak golden hour / dawn warmth
  goldenHour: number;
  // 0 = dawn (sun right/east), 1 = sunset (sun left/west)
  sunSide: number;
  // Sun elevation 0..1
  sunElevation: number;
  // Season weights [spring, summer, autumn, winter]
  seasonSpring: number;
  seasonSummer: number;
  seasonAutumn: number;
  seasonWinter: number;
  // 0..1 cold-weather / frost intensity driven by winter season, live temperature & damp chill
  winterChill: number;
  // Wind vector (normalized speed in UV/sec)
  windVelX: number;
  windVelY: number;
  // Raw wind speed km/h for particles
  windSpeedKmh: number;
  // 0..1 clear sunlit rays intensity
  sunRayStrength: number;
  // Staggered nocturnal campus lighting stages (0..1)
  staggerStreet: number;
  staggerBuildings: number;
  staggerSports: number;
}

export function detectCurrentSeason(date: Date = new Date()): DioramaSeason {
  const m = date.getMonth() + 1; // 1..12
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

export function wmoToPreset(weatherCode: number): DioramaWeatherPreset {
  if (weatherCode === 0) return 'clear';
  if (weatherCode === 1 || weatherCode === 2) return 'partly_cloudy';
  if (weatherCode === 3) return 'overcast';
  if (weatherCode === 45 || weatherCode === 48) return 'fog';
  if (weatherCode >= 51 && weatherCode <= 57) return 'drizzle';
  if ((weatherCode >= 61 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82)) return 'rain';
  if ((weatherCode >= 71 && weatherCode <= 77) || (weatherCode >= 85 && weatherCode <= 86)) return 'snow';
  if (weatherCode >= 95) return 'storm';
  return 'partly_cloudy';
}

export function presetToWmo(preset: DioramaWeatherPreset): number {
  switch (preset) {
    case 'clear': return 0;
    case 'partly_cloudy': return 2;
    case 'overcast': return 3;
    case 'fog': return 45;
    case 'drizzle': return 53;
    case 'rain': return 63;
    case 'storm': return 95;
    case 'snow': return 73;
  }
}

function parseMinutesFromClock(str?: string): number | null {
  if (!str) return null;
  const timePart = str.includes('T') ? str.split('T')[1] : str;
  const match = timePart.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function smoothstepJS(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function resolveTimeOfDay(
  isDay: number,
  timeStr?: string,
  sunrise?: string,
  sunset?: string
): { mode: DioramaTimeOfDay; daylight: number; goldenHour: number; sunElevation: number; sunSide: number } {
  const curMin = parseMinutesFromClock(timeStr);
  const riseMin = parseMinutesFromClock(sunrise) ?? 390; // 06:30 default
  const setMin = parseMinutesFromClock(sunset) ?? 1095; // 18:15 default

  if (curMin !== null) {
    // 100% C1-continuous astronomical curve across all 1440 minutes (zero hard jumps!)
    // Sunrise twilight starts ~78m before sunrise and completes ~72m after sunrise
    const riseProgress = smoothstepJS(riseMin - 78, riseMin + 72, curMin);
    // Sunset twilight starts ~78m before sunset and settles into full night ~72m after sunset
    const setProgress = 1.0 - smoothstepJS(setMin - 78, setMin + 72, curMin);
    const daylight = Math.max(0, Math.min(1, Math.min(riseProgress, setProgress)));

    // Smooth Gaussian dawn & sunset golden-hour warmth envelopes
    const dawnDist = (curMin - (riseMin + 4)) / 42;
    const duskDist = (curMin - (setMin - 4)) / 46;
    const dawnGlow = Math.exp(-dawnDist * dawnDist) * 0.92;
    const duskGlow = Math.exp(-duskDist * duskDist) * 1.0;
    const goldenHour = Math.max(dawnGlow, duskGlow);

    // Smooth continuous solar arc from east (0.12) across solar noon (0.50) to west (0.88)
    const daySpan = Math.max(240, setMin - riseMin);
    const rawDayProg = (curMin - riseMin) / daySpan;
    const clampedProg = Math.max(-0.18, Math.min(1.18, rawDayProg));
    const sunSide = 0.14 + Math.max(0, Math.min(1, rawDayProg)) * 0.72;
    // Physically rises above horizon at sunrise (0.04), peaks at solar noon (0.88), dips smoothly below horizon at night
    const sunElevation =
      rawDayProg >= -0.15 && rawDayProg <= 1.15
        ? Math.sin(clampedProg * Math.PI) * 0.86 + 0.04
        : -0.22;

    let mode: DioramaTimeOfDay = 'day';
    if (daylight < 0.14) {
      mode = 'night';
    } else if (dawnGlow > 0.35) {
      mode = 'dawn';
    } else if (duskGlow > 0.35) {
      mode = 'golden';
    }

    return {
      mode,
      daylight,
      goldenHour,
      sunElevation,
      sunSide,
    };
  }

  // Fallback purely on isDay
  if (isDay === 0) {
    return { mode: 'night', daylight: 0.0, goldenHour: 0.0, sunElevation: -0.2, sunSide: 0.78 };
  }
  return { mode: 'day', daylight: 1.0, goldenHour: 0.04, sunElevation: 0.72, sunSide: 0.35 };
}

export function computeDioramaParams(opts: {
  weatherCode: number;
  isDay: number;
  windSpeed: number;
  windDirection: number;
  rainChance: number;
  temperature?: number;
  timeStr?: string;
  sunrise?: string;
  sunset?: string;
  season: DioramaSeason;
  overrideTime?: DioramaTimeOfDay | null;
}): DioramaRenderParams {
  const preset = wmoToPreset(opts.weatherCode);

  let timeInfo = resolveTimeOfDay(opts.isDay, opts.timeStr, opts.sunrise, opts.sunset);
  if (opts.overrideTime === 'dawn') {
    timeInfo = { mode: 'dawn', daylight: 0.62, goldenHour: 0.85, sunElevation: 0.20, sunSide: 0.18 };
  } else if (opts.overrideTime === 'day') {
    timeInfo = { mode: 'day', daylight: 1.0, goldenHour: 0.0, sunElevation: 0.78, sunSide: 0.32 };
  } else if (opts.overrideTime === 'golden') {
    timeInfo = { mode: 'golden', daylight: 0.56, goldenHour: 1.0, sunElevation: 0.18, sunSide: 0.84 };
  } else if (opts.overrideTime === 'night') {
    timeInfo = { mode: 'night', daylight: 0.0, goldenHour: 0.0, sunElevation: 0.12, sunSide: 0.78 };
  }

  let cloudCoverage = 0.18;
  let cloudDensity = 0.35;
  let cloudDarkness = 0.05;
  let fogAmount = 0.0;
  let rainAmount = 0.0;
  let snowAmount = 0.0;
  let stormAmount = 0.0;
  let sunRayStrength = 0.0;

  switch (preset) {
    case 'clear':
      cloudCoverage = 0.12; // subtle distant wispy cotton puffs so sky feels alive
      cloudDensity = 0.22;
      cloudDarkness = 0.0;
      sunRayStrength = timeInfo.daylight > 0.35 ? 0.65 : 0.0;
      break;
    case 'partly_cloudy':
      cloudCoverage = 0.48;
      cloudDensity = 0.68;
      cloudDarkness = 0.10;
      sunRayStrength = timeInfo.daylight > 0.35 ? 0.45 : 0.0;
      break;
    case 'overcast':
      cloudCoverage = 0.82;
      cloudDensity = 0.88;
      cloudDarkness = 0.34;
      sunRayStrength = 0.05;
      break;
    case 'fog':
      cloudCoverage = 0.66;
      cloudDensity = 0.52;
      cloudDarkness = 0.22;
      fogAmount = 0.88;
      break;
    case 'drizzle':
      cloudCoverage = 0.78;
      cloudDensity = 0.82;
      cloudDarkness = 0.44;
      rainAmount = 0.38;
      fogAmount = 0.18;
      break;
    case 'rain':
      cloudCoverage = 0.88;
      cloudDensity = 0.94;
      cloudDarkness = 0.62;
      rainAmount = 0.82;
      fogAmount = 0.22;
      break;
    case 'storm':
      cloudCoverage = 0.96;
      cloudDensity = 1.0;
      cloudDarkness = 0.86;
      rainAmount = 1.0;
      stormAmount = 1.0;
      fogAmount = 0.26;
      break;
    case 'snow':
      cloudCoverage = 0.74;
      cloudDensity = 0.78;
      cloudDarkness = 0.24;
      snowAmount = 0.92;
      fogAmount = 0.22;
      break;
  }

  // Slight natural boost if rainChance is high on overcast days
  if (preset === 'overcast' && opts.rainChance > 55) {
    cloudDarkness = Math.min(0.5, cloudDarkness + 0.12);
  }

  // Wind speed & direction -> smooth UV drift vector
  const clampedWind = Math.max(4, Math.min(55, opts.windSpeed || 10));
  const rad = ((opts.windDirection || 245) * Math.PI) / 180;
  // Convert meteorological wind direction into pleasant isometric screen drift (primarily horizontal + slight isometric diagonal)
  const rawX = Math.sin(rad);
  const rawY = Math.cos(rad) * 0.35;
  const normLen = Math.hypot(rawX, rawY) || 1;
  const baseDrift = 0.011 + (clampedWind / 55) * 0.032;

  // Compute staggered campus evening lighting schedule (promenade lamps -> faculty/mosque -> sports floodlights)
  const curMin = parseMinutesFromClock(opts.timeStr);
  const riseMin = parseMinutesFromClock(opts.sunrise) ?? 390;
  const setMin = parseMinutesFromClock(opts.sunset) ?? 1095;

  let staggerStreet = 0;
  let staggerBuildings = 0;
  let staggerSports = 0;

  if (opts.overrideTime === 'night') {
    staggerStreet = 1.0;
    staggerBuildings = 1.0;
    staggerSports = 0.92;
  } else if (opts.overrideTime === 'golden') {
    staggerStreet = 0.72;
    staggerBuildings = 0.42;
    staggerSports = 0.18;
  } else if (opts.overrideTime === 'dawn') {
    staggerStreet = 0.58;
    staggerBuildings = 0.28;
    staggerSports = 0.0;
  } else if (opts.overrideTime === 'day') {
    staggerStreet = 0.0;
    staggerBuildings = 0.0;
    staggerSports = 0.0;
  } else if (curMin !== null) {
    // Evening turn-on smoothly spans dusk & blue hour; dawn turn-off gently fades into morning light
    const duskStreet = smoothstepJS(setMin - 38, setMin + 22, curMin);
    const duskBuildings = smoothstepJS(setMin - 12, setMin + 45, curMin);
    const duskSports = smoothstepJS(setMin + 4, setMin + 52, curMin);

    // Pre-dawn smooth fade out
    const preDawnStreet = 1.0 - smoothstepJS(riseMin - 32, riseMin + 24, curMin);
    const preDawnBuildings = 1.0 - smoothstepJS(riseMin - 48, riseMin + 10, curMin);

    const isPostMidnight = curMin < riseMin + 40;
    if (isPostMidnight) {
      // Late night: street & mosque remain lit, faculty softens gently, sports floodlights off
      staggerStreet = preDawnStreet;
      staggerBuildings = preDawnBuildings * (curMin < 120 ? 0.80 : 0.68);
      staggerSports = 0.0;
    } else {
      // Sports floodlights smoothly dim off after 23:00 (1380 min)
      const sportsCurfew = 1.0 - smoothstepJS(1365, 1410, curMin);
      staggerStreet = duskStreet;
      staggerBuildings = duskBuildings;
      staggerSports = duskSports * sportsCurfew;
    }
  } else {
    const nightFallback = timeInfo.mode === 'night' ? 1.0 : timeInfo.mode === 'golden' ? 0.5 : 0.0;
    staggerStreet = nightFallback;
    staggerBuildings = nightFallback * 0.9;
    staggerSports = nightFallback * 0.85;
  }

  // Compute dynamic winter chill / frost intensity (0..1) driven primarily by ambient temperature:
  // mild winter days (~11-15°C+) stay light & frost-free, cool winter (~5-10°C) adds gentle chill,
  // and very cold / freezing weather (<= 1°C) reaches the full frosted winter look (1.0).
  const tempVal = typeof opts.temperature === 'number' && !isNaN(opts.temperature) ? opts.temperature : null;
  let winterChill = 0;
  if (opts.season === 'winter') {
    const tempCold = tempVal !== null
      ? 1.0 - smoothstepJS(-1, 15, tempVal)
      : 0.48;
    // Dampness & wind chill only reinforce coldness when the air is actually chilly (< ~9°C)
    const coldGate = smoothstepJS(0.18, 0.72, tempCold);
    const dampBoost =
      coldGate * (
        (preset === 'overcast' ? 0.05 : 0) +
        (preset === 'fog' ? 0.10 : 0) +
        (preset === 'drizzle' || preset === 'rain' ? 0.06 : 0) +
        (preset === 'snow' ? 0.14 : 0)
      );
    const windChillBoost = coldGate * (clampedWind > 18 ? ((clampedWind - 18) / 37) * 0.08 : 0);
    winterChill = Math.max(0.0, Math.min(1.0, tempCold + dampBoost + windChillBoost));
  } else if (tempVal !== null && tempVal < 6) {
    // Subtle cold-snap chill response during freezing late autumn / early spring mornings
    winterChill = (1.0 - smoothstepJS(-1, 6, tempVal)) * 0.30;
  }

  return {
    cloudCoverage,
    cloudDensity,
    cloudDarkness,
    fogAmount,
    rainAmount,
    snowAmount,
    stormAmount,
    daylight: timeInfo.daylight,
    goldenHour: timeInfo.goldenHour,
    sunSide: timeInfo.sunSide,
    sunElevation: timeInfo.sunElevation,
    seasonSpring: opts.season === 'spring' ? 1 : 0,
    seasonSummer: opts.season === 'summer' ? 1 : 0,
    seasonAutumn: opts.season === 'autumn' ? 1 : 0,
    seasonWinter: opts.season === 'winter' ? 1 : 0,
    winterChill,
    windVelX: (rawX / normLen) * baseDrift,
    windVelY: (rawY / normLen) * baseDrift,
    windSpeedKmh: clampedWind,
    sunRayStrength,
    staggerStreet,
    staggerBuildings,
    staggerSports,
  };
}

export function lerpParams(
  current: DioramaRenderParams,
  target: DioramaRenderParams,
  alpha: number
): DioramaRenderParams {
  const l = (a: number, b: number) => a + (b - a) * alpha;
  return {
    cloudCoverage: l(current.cloudCoverage, target.cloudCoverage),
    cloudDensity: l(current.cloudDensity, target.cloudDensity),
    cloudDarkness: l(current.cloudDarkness, target.cloudDarkness),
    fogAmount: l(current.fogAmount, target.fogAmount),
    rainAmount: l(current.rainAmount, target.rainAmount),
    snowAmount: l(current.snowAmount, target.snowAmount),
    stormAmount: l(current.stormAmount, target.stormAmount),
    daylight: l(current.daylight, target.daylight),
    goldenHour: l(current.goldenHour, target.goldenHour),
    sunSide: l(current.sunSide, target.sunSide),
    sunElevation: l(current.sunElevation, target.sunElevation),
    seasonSpring: l(current.seasonSpring, target.seasonSpring),
    seasonSummer: l(current.seasonSummer, target.seasonSummer),
    seasonAutumn: l(current.seasonAutumn, target.seasonAutumn),
    seasonWinter: l(current.seasonWinter, target.seasonWinter),
    winterChill: l(current.winterChill, target.winterChill),
    windVelX: l(current.windVelX, target.windVelX),
    windVelY: l(current.windVelY, target.windVelY),
    windSpeedKmh: l(current.windSpeedKmh, target.windSpeedKmh),
    sunRayStrength: l(current.sunRayStrength, target.sunRayStrength),
    staggerStreet: l(current.staggerStreet, target.staggerStreet),
    staggerBuildings: l(current.staggerBuildings, target.staggerBuildings),
    staggerSports: l(current.staggerSports, target.staggerSports),
  };
}

export const DIORAMA_VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

/**
 * Photorealistic 2.5D Isometric Campus Weather Diorama Fragment Shader
 * - Physically-inspired Rayleigh/Mie atmospheric sky dome (dawn, day, golden hour, night + stars + moon)
 * - Volumetric smooth cotton-texture cumulus clouds (6-octave rotated FBM + soft billow lobes + 4-step sun scattering + silver-lining powder effect)
 * - Exact synchronized cloud shadow projection clipped strictly onto the isometric campus surface
 * - Live seasonal foliage hue grading (spring emerald, summer sun, autumn ochre/amber foliage, winter frost + snow roof accumulation)
 * - Nocturnal architectural campus illumination (circular plaza lamps, faculty ring windows, mosque floodlight, campus roads & sports field)
 * - Wet rain specular sheen, low-altitude drifting valley fog, and synchronized storm lightning flash
 */
export const DIORAMA_FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uIslandTex;
uniform float uTexReady;
uniform sampler2D uSurfaceMap; // R: normalX, G: normalY, B: smooth elevation, A: foliage wind mask
uniform float uSurfaceReady;
uniform sampler2D uRoadLightMap; // R: road pool, G: petite light cone, B: pinpoint core
uniform float uRoadLightReady;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uWindOffset;
uniform float uWindStrength;
uniform vec2 uTilt;

uniform float uCloudCoverage;
uniform float uCloudDensity;
uniform float uCloudDarkness;
uniform float uFogAmount;
uniform float uRainAmount;
uniform float uSnowAmount;
uniform float uStormAmount;

uniform float uDaylight;
uniform float uGoldenHour;
uniform float uSunSide;
uniform float uSunElevation;
uniform float uLightning;

uniform vec4 uSeason; // x: spring, y: summer, z: autumn, w: winter
uniform vec3 uNightStagger; // x: street/plaza lamps, y: buildings/mosque, z: sports floodlights
uniform vec3 uFogClear; // xy: touch UV, z: fog parting intensity 0..1

// Smooth high-quality 2D hash & quintic value noise (zero grid artifacts, silky cotton smoothness)
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  // Quintic C2 smooth interpolation for ultra-smooth cotton gradients
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Domain-rotated 4-octave FBM for organic cumulus cotton billows (mobile-GPU friendly)
const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

float fbmCotton(vec2 p) {
  float value = 0.0;
  float amp = 0.54;
  float freq = 1.0;
  for (int i = 0; i < 4; i++) {
    value += amp * vnoise(p * freq);
    p = ROT * p + vec2(17.13, 9.71);
    freq *= 2.02;
    amp *= 0.50;
  }
  return value;
}

// Fast 2-octave FBM for smooth organic warp & soft shadows
float fbmFast2(vec2 p) {
  float v = 0.65 * vnoise(p);
  p = ROT * p + vec2(17.13, 9.71);
  v += 0.35 * vnoise(p * 2.03);
  return v;
}

// Fast 3-octave FBM for soft cloud optical depth, cirrus & ground shadows
float fbmFast3(vec2 p) {
  float v = 0.56 * vnoise(p);
  p = ROT * p + vec2(17.13, 9.71);
  v += 0.29 * vnoise(p * 2.02);
  p = ROT * p + vec2(17.13, 9.71);
  v += 0.15 * vnoise(p * 4.04);
  return v;
}

// Soft rounded cumulus puff density field (cotton wool aesthetic)
float sampleCottonCloud(vec2 p, float coverage, float timeDrift) {
  // Subtle organic domain warp so clouds softly billow and curl as they drift
  vec2 warp = vec2(
    fbmFast2(p * 0.44 + vec2(timeDrift * 0.08, 3.1)),
    fbmFast2(p * 0.44 + vec2(5.7, -timeDrift * 0.06))
  );
  vec2 q = p + (warp - 0.5) * 0.82;

  // Base rounded puffs + fine silky cotton wisps
  float base = fbmCotton(q * 0.92);
  float billow = 1.0 - abs(vnoise(q * 1.95 + vec2(timeDrift * 0.05, 0.0)) * 2.0 - 1.0);

  // Blend into lush puffy cumulus shape
  float shape = base * 0.78 + billow * 0.22;

  // Coverage erosion with silky feathering
  float threshold = mix(0.82, 0.28, clamp(coverage, 0.0, 1.0));
  float d = smoothstep(threshold - 0.08, threshold + 0.30, shape);

  // Soften top puffiness with gentle power curve for smooth cotton look
  return pow(d, 1.15);
}

// Lightweight cloud density sampler for smooth directional sun self-shadowing & ground shadows
float sampleCloudOptical(vec2 p, float coverage, float timeDrift) {
  float shape = fbmFast3(p * 0.92 + vec2(timeDrift * 0.04, -timeDrift * 0.03));
  float threshold = mix(0.80, 0.28, clamp(coverage, 0.0, 1.0));
  return smoothstep(threshold - 0.10, threshold + 0.30, shape);
}

// High-altitude wispy cirrus veil
float sampleCirrus(vec2 p, float timeDrift) {
  vec2 stretched = vec2(p.x * 0.55, p.y * 1.65);
  float n1 = fbmFast3(stretched + vec2(timeDrift * 0.03, 1.2));
  return smoothstep(0.54, 0.85, n1);
}

// Starfield for clear/partly-cloudy nights
float starField(vec2 uv, float t) {
  vec2 grid = floor(uv * vec2(140.0, 82.0));
  vec2 f = fract(uv * vec2(140.0, 82.0)) - 0.5;
  float rnd = hash21(grid);
  if (rnd < 0.985) return 0.0;
  float dist = length(f);
  float twinkle = 0.65 + 0.35 * sin(t * (1.8 + rnd * 4.5) + rnd * 40.0);
  float star = smoothstep(0.24, 0.02, dist) * twinkle;
  return star * smoothstep(0.985, 1.0, rnd);
}

// Photorealistic architectural light fixture:
// returns vec3(groundPool, upwardVolumetricBeam, softLampCore)
vec3 lightFixture(vec2 iuv, vec2 pos, float spread, float beamHeight, float power) {
  vec2 d = iuv - pos;
  // Fast bounding skip when pixel is far away from this lamp's glow & beam
  if (abs(d.x) > 0.16 || d.y > 0.11 || d.y < -(beamHeight * 4.2 + 0.05)) {
    return vec3(0.0);
  }
  vec2 dg = vec2(d.x, d.y * 1.48);
  float r2 = dot(dg, dg);

  // 1. Focused warm pool illuminating ground & adjacent facades
  float groundPool = r2 < 0.025 ? exp(-r2 * spread) : 0.0;

  // 2. Volumetric upward light beam rising gently into crisp night air (iuv.y < pos.y is UP)
  float up = max(0.0, pos.y - iuv.y);
  float upwardBeam = 0.0;
  if (pos.y - iuv.y > -0.008) {
    float coneW = 0.011 + up * 0.42;
    upwardBeam = smoothstep(-0.008, 0.004, pos.y - iuv.y)
      * exp(-(d.x * d.x) / (coneW * coneW))
      * exp(-up / max(0.012, beamHeight))
      * smoothstep(0.0, 0.006, up + 0.004);
  }

  // 3. Soft optical lamp core (smooth pinpoint center, zero noise)
  float lampCore = r2 < 0.0025 ? exp(-r2 * 5200.0) : 0.0;

  return vec3(groundPool, upwardBeam, lampCore) * power;
}

// Compute crisp staggered nocturnal surface illumination + volumetric upward air beams
void computeCampusNightLights(
  vec2 iuv,
  vec3 albedo,
  float islandAlpha,
  vec3 stagger,
  out vec3 surfaceLight,
  out vec3 airBeamLight
) {
  // Keep vertical rocky cliff slab naturally dark
  float cliffCut = smoothstep(0.86, 0.67, iuv.y + (0.5 - iuv.x) * 0.24);

  vec3 streetAcc = vec3(0.0); // Promenade, plaza & rhythmic road streetlights (Stage 1: early dusk)
  vec3 bldgAcc   = vec3(0.0); // Faculty ring, Rectorate, halls (Stage 2: evening)
  vec3 goldAcc   = vec3(0.0); // Mosque & library landmark uplights (Stage 2)
  vec3 coolAcc   = vec3(0.0); // Sports complex floodlights (Stage 3: evening sports hours)

  // 1. Central plaza monument + pre-baked 46 miniature road streetlamps (turn on first at dusk)
  if (stagger.x > 0.01) {
    streetAcc += lightFixture(iuv, vec2(0.575, 0.375), 440.0, 0.082, 1.25);
    if (uRoadLightReady > 0.5) {
      streetAcc += texture2D(uRoadLightMap, iuv).rgb * 1.15;
    }
    streetAcc *= stagger.x;
  }

  // 2. Faculty ring, halls, Rectorate & landmark golden uplights (turn on second)
  if (stagger.y > 0.01) {
    bldgAcc += lightFixture(iuv, vec2(0.560, 0.205), 620.0, 0.068, 0.92); // North faculty corridor
    bldgAcc += lightFixture(iuv, vec2(0.648, 0.222), 620.0, 0.064, 0.88); // North-east faculty gap
    bldgAcc += lightFixture(iuv, vec2(0.715, 0.295), 560.0, 0.066, 0.92); // East curved faculty plaza
    bldgAcc += lightFixture(iuv, vec2(0.735, 0.382), 580.0, 0.062, 0.86); // East terrace & courtyard
    bldgAcc += lightFixture(iuv, vec2(0.675, 0.468), 600.0, 0.064, 0.88); // South-east passage
    bldgAcc += lightFixture(iuv, vec2(0.592, 0.515), 560.0, 0.068, 0.94); // South central faculty courtyard
    bldgAcc += lightFixture(iuv, vec2(0.492, 0.502), 580.0, 0.064, 0.90); // South-west L-block courtyard
    bldgAcc += lightFixture(iuv, vec2(0.432, 0.432), 580.0, 0.062, 0.88); // West-south corridor
    bldgAcc += lightFixture(iuv, vec2(0.415, 0.312), 560.0, 0.066, 0.90); // West curved faculty plaza

    bldgAcc += lightFixture(iuv, vec2(0.325, 0.315), 680.0, 0.056, 0.85); // Mid-left cafe patio
    bldgAcc += lightFixture(iuv, vec2(0.252, 0.175), 480.0, 0.060, 0.78); // Top-left large hall apron
    bldgAcc += lightFixture(iuv, vec2(0.145, 0.145), 720.0, 0.052, 0.74); // Far top-left complex

    bldgAcc += lightFixture(iuv, vec2(0.595, 0.670), 620.0, 0.058, 0.84); // Bottom-center left hall
    bldgAcc += lightFixture(iuv, vec2(0.675, 0.695), 620.0, 0.058, 0.84); // Bottom-center right hall

    bldgAcc += lightFixture(iuv, vec2(0.765, 0.592), 540.0, 0.070, 0.98); // Upper courtyard complex
    bldgAcc += lightFixture(iuv, vec2(0.755, 0.725), 540.0, 0.068, 0.94); // Lower courtyard complex
    bldgAcc += lightFixture(iuv, vec2(0.885, 0.210), 700.0, 0.054, 0.80); // Top-right pavilion
    bldgAcc *= stagger.y;

    // Landmark golden architectural uplight beams (Mosque dome/minaret + Library/Congress arch)
    goldAcc += lightFixture(iuv, vec2(0.395, 0.125), 460.0, 0.115, 1.25); // Mosque dramatic upward beam
    goldAcc += lightFixture(iuv, vec2(0.492, 0.218), 480.0, 0.088, 1.05); // Library / Congress hall
    goldAcc *= max(stagger.y, stagger.x * 0.72);
  }

  // 3. Sports complex crisp cool-white stadium floodlight beams (active evening hours, dims late night)
  if (stagger.z > 0.01) {
    coolAcc += lightFixture(iuv, vec2(0.482, 0.652), 460.0, 0.095, 1.15); // Turf football stadium lights
    coolAcc += lightFixture(iuv, vec2(0.405, 0.630), 560.0, 0.072, 0.88); // Indoor sports hall
    coolAcc += lightFixture(iuv, vec2(0.320, 0.575), 640.0, 0.062, 0.78); // Tennis courts
    coolAcc *= stagger.z;
  }

  vec3 warmAcc = streetAcc + bldgAcc;

  // Smooth soft-knee compression so beams stay crisp and glowing without blowing out to flat white
  vec3 wE = 1.0 - exp(-warmAcc * vec3(1.05, 0.96, 1.35));
  vec3 gE = 1.0 - exp(-goldAcc * vec3(1.00, 0.95, 1.25));
  vec3 cE = 1.0 - exp(-coolAcc * vec3(0.95, 0.95, 1.20));

  // Physically illuminate actual building facades & pavement textures inside each pool
  vec3 warmSurf = vec3(1.70, 1.12, 0.48);
  vec3 goldSurf = vec3(1.70, 1.26, 0.66);
  vec3 coolSurf = vec3(0.92, 1.22, 1.55);

  surfaceLight = albedo * (warmSurf * wE.x + goldSurf * gE.x + coolSurf * cE.x) * cliffCut * islandAlpha;

  // Visible volumetric upward light shafts + subtle living night-air shimmer
  float airBreath = 0.96 + 0.04 * sin(uTime * 1.35 + iuv.x * 11.0 + iuv.y * 7.0);
  vec3 warmBeamCol = vec3(1.00, 0.76, 0.34);
  vec3 goldBeamCol = vec3(1.00, 0.86, 0.52);
  vec3 coolBeamCol = vec3(0.72, 0.90, 1.00);
  vec3 coreIvory   = vec3(1.00, 0.95, 0.80);
  vec3 coreCool    = vec3(0.90, 0.97, 1.00);

  vec3 beams = (
    warmBeamCol * wE.y * 0.48 +
    goldBeamCol * gE.y * 0.54 +
    coolBeamCol * cE.y * 0.44
  ) * airBreath;

  vec3 cores =
    coreIvory * (wE.z * 0.64 + gE.z * 0.68) +
    coreCool  * (cE.z * 0.55);

  // Upward beams softly rise above roofs & mosque minaret while staying anchored to the campus plateau
  float plateauPresence = max(islandAlpha, smoothstep(0.18, 0.02, abs(iuv.x - 0.52) - 0.36) * smoothstep(0.0, 0.25, iuv.y));
  airBeamLight = (beams * plateauPresence + cores * islandAlpha) * cliffCut;
}

void main() {
  vec2 uv = vUv; // (0,0) bottom-left, (1,1) top-right
  float aspect = uResolution.x / max(1.0, uResolution.y);

  // =========================================================
  // 1. PHYSICALLY-INSPIRED ATMOSPHERIC SKY DOME
  // =========================================================
  float skyY = uv.y;

  // Base day sky (clear Mediterranean azure)
  vec3 dayZenith  = vec3(0.16, 0.44, 0.78);
  vec3 dayHorizon = vec3(0.62, 0.82, 0.96);

  // Blue-hour / civil twilight bridge sky (eliminates harsh snap between night & golden/day!)
  vec3 twilightZenith  = vec3(0.055, 0.115, 0.285);
  vec3 twilightHorizon = vec3(0.34, 0.25, 0.44);

  // Golden hour / dawn sky
  vec3 goldZenith  = vec3(0.16, 0.24, 0.48);
  vec3 goldMid     = vec3(0.68, 0.42, 0.44);
  vec3 goldHorizon = vec3(0.98, 0.66, 0.36);

  // Night sky (crisp clear velvet midnight indigo - zero smoky wash)
  vec3 nightZenith  = vec3(0.018, 0.036, 0.095);
  vec3 nightHorizon = vec3(0.055, 0.102, 0.210);

  // Overcast / storm muted sky
  vec3 overcastZenith  = vec3(0.24, 0.30, 0.38);
  vec3 overcastHorizon = vec3(0.48, 0.55, 0.63);
  vec3 stormZenith     = vec3(0.10, 0.13, 0.19);
  vec3 stormHorizon    = vec3(0.22, 0.27, 0.35);

  vec3 daySky = mix(dayHorizon, dayZenith, pow(clamp(skyY, 0.0, 1.0), 0.62));
  vec3 twilightSky = mix(twilightHorizon, twilightZenith, pow(clamp(skyY, 0.0, 1.0), 0.66));
  vec3 goldSky = mix(goldHorizon, mix(goldMid, goldZenith, smoothstep(0.32, 0.95, skyY)), smoothstep(0.0, 0.55, skyY));
  vec3 nightSky = mix(nightHorizon, nightZenith, pow(clamp(skyY, 0.0, 1.0), 0.75));

  // Continuous 4-stage atmospheric transition: Night -> Blue Hour Twilight -> Golden Dawn/Dusk -> Clear Midday
  float blueHourWeight = smoothstep(0.02, 0.26, uDaylight) * (1.0 - smoothstep(0.26, 0.72, uDaylight));
  vec3 clearSky = mix(nightSky, daySky, smoothstep(0.08, 0.92, uDaylight));
  clearSky = mix(clearSky, twilightSky, blueHourWeight * 0.78);
  clearSky = mix(clearSky, goldSky, uGoldenHour * (0.45 + 0.45 * smoothstep(0.05, 0.55, uDaylight)));

  // Blend sky toward overcast/storm gloom based on cloud darkness & daylight
  vec3 gloomSky = mix(overcastHorizon, overcastZenith, pow(skyY, 0.7));
  gloomSky = mix(gloomSky, mix(stormHorizon, stormZenith, pow(skyY, 0.7)), uStormAmount);
  // Darken gloom sky at night
  gloomSky *= mix(0.24, 1.0, smoothstep(0.0, 0.85, uDaylight));
  vec3 skyCol = mix(clearSky, gloomSky, clamp(uCloudDarkness * 1.15 + uFogAmount * 0.45, 0.0, 0.92));

  // Sun celestial body & atmospheric Mie glow (physically rises & sinks smoothly past horizon!)
  vec2 sunPos = vec2(uSunSide, 0.50 + clamp(uSunElevation, -0.25, 0.95) * 0.42);
  vec2 aspectVec = vec2(aspect, 1.0);
  float sunDist = length((uv - sunPos) * aspectVec);

  if (uDaylight > 0.02) {
    float horizonFade = smoothstep(-0.18, 0.14, uSunElevation);
    float sunVis = smoothstep(0.02, 0.42, uDaylight) * horizonFade * (1.0 - clamp(uCloudDarkness * 1.15 + uFogAmount * 0.7, 0.0, 0.92));
    vec3 sunTint = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.64, 0.30), uGoldenHour);
    float mieHalo = exp(-sunDist * 2.4) * 0.44 + exp(-sunDist * 8.5) * 0.45;
    float sunDisc = smoothstep(0.054, 0.022, sunDist) * 0.95 * smoothstep(-0.04, 0.08, uSunElevation);
    skyCol += sunTint * (mieHalo + sunDisc) * sunVis;
  }

  // Smooth night transition (gradual dusk fade rather than sudden snap)
  float nightWeight = 1.0 - smoothstep(0.02, 0.74, uDaylight);
  if (nightWeight > 0.01) {
    float starFade = smoothstep(0.28, 0.88, nightWeight);
    float clearNight = starFade * (1.0 - clamp(uCloudCoverage * 0.95 + uFogAmount * 0.8, 0.0, 0.98));
    // Stars emerge softly as blue hour deepens
    float stars = starField(uv, uTime) * smoothstep(0.20, 0.62, uv.y) * clearNight;
    skyCol += vec3(0.86, 0.92, 1.0) * stars * 1.1;

    // Moon rises gracefully as dusk deepens
    vec2 moonPos = vec2(0.82, 0.68 + smoothstep(0.15, 0.95, nightWeight) * 0.16);
    float moonDist = length((uv - moonPos) * aspectVec);
    float moonHalo = exp(-moonDist * 4.5) * 0.24 + exp(-moonDist * 14.0) * 0.32;
    float moonDisc = smoothstep(0.036, 0.024, moonDist) * 0.85;
    float moonVis = smoothstep(0.18, 0.78, nightWeight) * (1.0 - uCloudDarkness * 0.75);
    skyCol += vec3(0.84, 0.90, 1.0) * (moonHalo + moonDisc) * moonVis;
  }

  // Background subtle high-altitude cirrus clouds behind the floating island
  vec2 skyCloudCoord = vec2((uv.x - 0.5) * aspect * 1.85, uv.y * 1.85);
  float bgCirrus = sampleCirrus(skyCloudCoord - uWindOffset * 0.45, uTime * 0.45);
  float bgCirrusAlpha = bgCirrus * mix(0.18, 0.36, uCloudCoverage) * smoothstep(0.15, 0.78, uv.y);
  vec3 cirrusCol = mix(vec3(0.24, 0.32, 0.46), vec3(0.96, 0.98, 1.0), uDaylight);
  cirrusCol = mix(cirrusCol, vec3(1.0, 0.78, 0.58), uGoldenHour * 0.75);
  skyCol = mix(skyCol, cirrusCol, bgCirrusAlpha * (1.0 - uStormAmount * 0.5));

  // Lightning sky glow during storms
  if (uLightning > 0.005) {
    float boltArea = exp(-length((uv - vec2(0.48, 0.78)) * aspectVec) * 1.4);
    skyCol += vec3(0.68, 0.82, 1.0) * uLightning * (0.35 + boltArea * 0.65);
  }

  vec3 finalCol = skyCol;

  // =========================================================
  // 2. FLOATING ISOMETRIC CAMPUS ISLAND + SURFACE LIGHTING
  // =========================================================
  // Gentle levitation + smooth pointer/gyroscope parallax
  float hoverY = sin(uTime * 0.75) * 0.0045;
  vec2 islandCenter = vec2(0.50, 0.455 + hoverY) + uTilt * vec2(0.015, 0.011);

  // Maintain crisp aspect ratio of 1376x768 (1.7917) inside any viewport width
  float imgAspect = 1376.0 / 768.0;
  float scale = 0.91;
  vec2 rel = uv - islandCenter;
  vec2 islandUv;
  if (aspect > imgAspect) {
    islandUv = vec2(rel.x * (aspect / imgAspect) / scale + 0.5, 0.5 - rel.y / scale);
  } else {
    islandUv = vec2(rel.x / scale + 0.5, 0.5 - rel.y * (imgAspect / aspect) / scale);
  }

  // Unified rigid 3D perspective tilt of the entire floating island (true planar homography - zero building/ground tearing!)
  vec2 centeredIso = islandUv - 0.5;
  float perspDepth = 1.0 + (centeredIso.x * uTilt.x - centeredIso.y * uTilt.y) * 0.07;
  islandUv = centeredIso / perspDepth + 0.5;

  // Soft atmospheric drop-shadow floating gently underneath the rocky island base (shifts slightly opposite tilt for real height depth)
  vec2 shadowCenter = islandCenter - vec2(0.0, 0.365) - uTilt * vec2(0.012, 0.008);
  vec2 shadowDelta = (uv - shadowCenter) * vec2(1.42, 6.2);
  float underShadow = exp(-dot(shadowDelta, shadowDelta) * 2.2) * (0.28 + 0.14 * uDaylight) * (1.0 - uFogAmount * 0.5);
  finalCol *= (1.0 - underShadow);

  // Sample island cutout if inside bounds
  float islandAlpha = 0.0;
  vec3 islandCol = vec3(0.0);

  if (uTexReady > 0.5 && islandUv.x >= 0.0 && islandUv.x <= 1.0 && islandUv.y >= 0.0 && islandUv.y <= 1.0) {
    // --- SURFACE NORMALS & ORGANIC WIND TREE SWAY (Buildings & rocky base stay 100% solidly anchored) ---
    vec2 sampleUv = islandUv;
    vec3 surfNormal = vec3(0.0, 0.0, 1.0);
    float surfHeight = 0.45;
    float foliageWindMask = 0.0;

    if (uSurfaceReady > 0.5) {
      vec4 surfFinal = texture2D(uSurfaceMap, islandUv);
      surfNormal = normalize(vec3((surfFinal.rg * 2.0 - 1.0) * 1.25, 1.0));
      surfHeight = surfFinal.b;
      foliageWindMask = surfFinal.a;

      // Subtle organic wind-driven foliage sway strictly masked to interior olive groves & tree canopies
      float interiorFoliage = foliageWindMask * smoothstep(0.18, 0.42, surfHeight);
      if (interiorFoliage > 0.05) {
        float gustSpeed = 1.65 + uWindStrength * 2.4;
        float wavePhase = islandUv.x * 46.0 + islandUv.y * 34.0 - uTime * gustSpeed;
        float swayX = sin(wavePhase) * 0.65 + sin(wavePhase * 1.85 + 1.4) * 0.35;
        float swayY = cos(wavePhase * 0.92 + 0.7) * 0.55;
        float amp = (0.00042 + uWindStrength * 0.00088) * interiorFoliage;
        sampleUv = clamp(islandUv + vec2(swayX, swayY * 0.55) * amp, 0.0, 1.0);
      }
    }

    vec4 texSample = texture2D(uIslandTex, sampleUv);
    islandAlpha = texSample.a;

    if (islandAlpha > 0.01) {
      // Unpremultiply alpha cleanly (zero dark fringe across trilinear mipmaps)
      vec3 rawAlbedo = clamp(texSample.rgb / max(islandAlpha, 0.001), 0.0, 1.0);

      // Subtle optical micro-clarity sharpening so small isometric buildings stay razor-sharp in widget view
      vec2 texStep = vec2(1.0 / 1376.0, 1.0 / 768.0);
      vec4 sL = texture2D(uIslandTex, clamp(sampleUv - vec2(texStep.x, 0.0), 0.0, 1.0));
      vec4 sR = texture2D(uIslandTex, clamp(sampleUv + vec2(texStep.x, 0.0), 0.0, 1.0));
      vec4 sU = texture2D(uIslandTex, clamp(sampleUv - vec2(0.0, texStep.y), 0.0, 1.0));
      vec4 sD = texture2D(uIslandTex, clamp(sampleUv + vec2(0.0, texStep.y), 0.0, 1.0));
      float neighborAlpha = min(min(sL.a, sR.a), min(sU.a, sD.a));
      vec3 neighborAvg = (
        sL.rgb / max(sL.a, 0.001) +
        sR.rgb / max(sR.a, 0.001) +
        sU.rgb / max(sU.a, 0.001) +
        sD.rgb / max(sD.a, 0.001)
      ) * 0.25;
      float sharpMask = smoothstep(0.6, 0.98, islandAlpha) * smoothstep(0.6, 0.98, neighborAlpha);
      vec3 baseCol = clamp(rawAlbedo + (rawAlbedo - neighborAvg) * (0.20 * sharpMask), 0.0, 1.0);
      rawAlbedo = baseCol;

      // --- A. SEASONAL COLOR GRADING (Selective Foliage & Climate Tone) ---
      // Detect green foliage cleanly (trees, lawns, olive groves)
      float greenDominance = smoothstep(0.015, 0.11, baseCol.g - max(baseCol.r * 0.96, baseCol.b * 1.08));
      float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));
      float maxC = max(baseCol.r, max(baseCol.g, baseCol.b));
      float minC = min(baseCol.r, min(baseCol.g, baseCol.b));
      float sat = maxC > 0.01 ? (maxC - minC) / maxC : 0.0;
      float topPlateauMask = smoothstep(0.84, 0.64, sampleUv.y + (0.5 - sampleUv.x) * 0.24);

      // Spring: lush crisp vibrant greens
      if (uSeason.x > 0.01) {
        vec3 springFoliage = vec3(baseCol.r * 0.94, min(1.0, baseCol.g * 1.11), baseCol.b * 0.95);
        baseCol = mix(baseCol, springFoliage, greenDominance * uSeason.x * 0.85);
      }

      // Summer: warm sunlit Mediterranean warmth & subtle contrast
      if (uSeason.y > 0.01) {
        vec3 summerCol = baseCol * vec3(1.05, 1.02, 0.94);
        baseCol = mix(baseCol, summerCol, uSeason.y * 0.72);
      }

      // Autumn: realistic golden-amber / burnt-russet campus trees & gardens!
      if (uSeason.z > 0.01) {
        float leafVar = vnoise(sampleUv * 38.0);
        vec3 autumnAmber = vec3(luma * 1.48 + 0.06, luma * 0.96 + 0.02, luma * 0.36);
        vec3 autumnRusset = vec3(luma * 1.38 + 0.04, luma * 0.68, luma * 0.28);
        vec3 autumnFoliage = mix(autumnAmber, autumnRusset, smoothstep(0.35, 0.75, leafVar));
        baseCol = mix(baseCol, autumnFoliage, greenDominance * uSeason.z * 0.84);
        // Subtle warm autumn atmosphere
        baseCol = mix(baseCol, baseCol * vec3(1.04, 0.99, 0.91), uSeason.z * 0.45);
      }

      // Winter: crisp desaturated cold foliage + cool climate palette
      if (uSeason.w > 0.01) {
        vec3 winterFoliage = mix(baseCol, vec3(luma * 0.84, luma * 0.90, luma * 0.95), 0.52);
        baseCol = mix(baseCol, winterFoliage, greenDominance * uSeason.w * 0.85);
        baseCol = mix(baseCol, baseCol * vec3(0.92, 0.96, 1.04), uSeason.w * 0.65);
      }

      // --- B. PROCEDURAL SNOW ACCUMULATION (When Snowing) ---
      if (uSnowAmount > 0.01) {
        float snowNoise = fbmCotton(sampleUv * 24.0);
        float roofAndLawn = smoothstep(0.24, 0.62, luma + snowNoise * 0.22);
        float snowBlanket = topPlateauMask * roofAndLawn * uSnowAmount * 0.74;
        vec3 snowTint = mix(vec3(0.82, 0.89, 0.98), vec3(0.95, 0.97, 1.0), uDaylight);
        baseCol = mix(baseCol, snowTint, snowBlanket);
      }

      // --- C. NORMAL-MAPPED DYNAMIC DIRECTIONAL SUNLIGHT & ARCHITECTURAL FACADE SPECULAR ---
      if (uSurfaceReady > 0.5 && uDaylight > 0.06) {
        float clearSun = uDaylight * (1.0 - clamp(uCloudDarkness * 0.95 + uFogAmount * 0.75, 0.0, 0.92));
        vec3 sunDir3D = normalize(vec3((uSunSide - 0.5) * 2.4, -(0.28 + uSunElevation * 0.85), 0.82));
        float ndotl = dot(surfNormal, sunDir3D);
        // Gentle architectural relief shading (warm sunlit facades, cool opposite slopes)
        float reliefShift = clamp(ndotl * 0.55 + 0.52, 0.72, 1.18);
        vec3 sunRelightTint = mix(vec3(0.92, 0.95, 1.04), mix(vec3(1.06, 1.03, 0.98), vec3(1.18, 0.92, 0.68), uGoldenHour), smoothstep(0.80, 1.12, reliefShift));
        baseCol *= mix(vec3(1.0), sunRelightTint * (0.90 + 0.16 * reliefShift), clearSun * 0.68);

        // Subtle Blinn-Phong architectural glass/facade sunlight glint
        vec3 viewDir3D = normalize(vec3(uTilt.x * 0.35, -uTilt.y * 0.35, 1.0));
        vec3 halfVec = normalize(sunDir3D + viewDir3D);
        float spec = pow(max(dot(surfNormal, halfVec), 0.0), 34.0);
        float glassFacadeMask = (1.0 - foliageWindMask) * topPlateauMask * smoothstep(0.32, 0.76, luma) * smoothstep(0.35, 0.72, surfHeight);
        vec3 glintCol = mix(vec3(1.0, 0.97, 0.90), vec3(1.0, 0.74, 0.42), uGoldenHour);
        baseCol += glintCol * spec * glassFacadeMask * clearSun * (0.20 + uGoldenHour * 0.28);
      }

      // --- D. WET SURFACE RAIN SHEEN + SHIMMERING PLAZA SKY REFLECTIONS ---
      float wetFlatMask = 0.0;
      if (uRainAmount > 0.01) {
        // Wet surfaces darken slightly and flat neutral roads/plazas pick up real shimmering sky reflections
        baseCol *= mix(1.0, 0.84, uRainAmount * 0.85);
        wetFlatMask = topPlateauMask * (1.0 - foliageWindMask) * (1.0 - smoothstep(0.16, 0.38, sat)) * (1.0 - smoothstep(0.46, 0.68, surfHeight));
        float rippleShimmer = 0.82 + 0.18 * sin(sampleUv.x * 110.0 + sampleUv.y * 95.0 - uTime * 5.2);
        vec3 wetSkyRefl = mix(vec3(0.28, 0.38, 0.54), skyCol * 1.15, 0.68);
        baseCol = mix(baseCol, wetSkyRefl, wetFlatMask * uRainAmount * 0.26 * rippleShimmer);
        float wetSpec = smoothstep(0.50, 0.82, luma) * uRainAmount * 0.14;
        baseCol += vec3(0.55, 0.68, 0.84) * wetSpec * mix(0.35, 1.0, uDaylight);
      }

      // --- E. TIME-OF-DAY DIRECTIONAL LIGHTING ---
      // Golden hour warm directional rim across the island
      if (uGoldenHour > 0.01) {
        float sunSweep = mix(1.0 - sampleUv.x, sampleUv.x, uSunSide);
        vec3 warmKey = vec3(1.16, 0.88, 0.66);
        vec3 coolShadow = vec3(0.76, 0.72, 0.86);
        vec3 goldenGrade = mix(coolShadow, warmKey, 0.35 + sunSweep * 0.65);
        baseCol = mix(baseCol, baseCol * goldenGrade, uGoldenHour * 0.82);
      }

      // Overcast / storm ambient darkening
      baseCol *= mix(1.0, 0.76, uCloudDarkness * 0.85);

      // --- F. EXACT SYNCHRONIZED PROJECTED CLOUD SHADOWS ON CAMPUS SURFACE (Applied BEFORE electric night lamps!) ---
      if (uCloudCoverage > 0.05 && uDaylight > 0.05) {
        vec2 shadowShift = vec2((uSunSide - 0.5) * 0.16, 0.095);
        vec2 cloudBaseCoord = vec2((uv.x - 0.5) * aspect, uv.y) * 2.15;
        vec2 shadowSampleCoord = cloudBaseCoord + shadowShift * 2.15 - uWindOffset;
        float projectedCloud = sampleCloudOptical(shadowSampleCoord, uCloudCoverage, uTime * 0.35);

        float shadowStrength = projectedCloud * uCloudDensity * (0.04 + 0.46 * uDaylight) * (1.0 - uFogAmount * 0.45);
        baseCol *= mix(vec3(1.0), vec3(0.56, 0.63, 0.74), clamp(shadowStrength, 0.0, 0.62));
      }

      // --- G. TWO-STAGE TWILIGHT -> CRISP MOONLIT NIGHT GRADE ---
      if (nightWeight > 0.005) {
        // Stage 1: Soft civil twilight / blue-hour cooling before full darkness
        float blueHourTint = smoothstep(0.0, 0.62, nightWeight) * (1.0 - smoothstep(0.52, 1.0, nightWeight));
        vec3 twilightGrade = baseCol * vec3(0.58, 0.62, 0.80);
        baseCol = mix(baseCol, twilightGrade, blueHourTint * 0.78);

        // Stage 2: Deep, clean, smoke-free midnight blue moonlit shadows
        float deepNight = smoothstep(0.22, 1.0, nightWeight);
        vec3 crispBase = pow(max(baseCol, vec3(0.001)), vec3(1.14));
        float crispLuma = dot(crispBase, vec3(0.299, 0.587, 0.114));
        vec3 moonlit = mix(vec3(crispLuma), crispBase, 0.52) * vec3(0.18, 0.27, 0.46);
        baseCol = mix(baseCol, moonlit, deepNight * 0.96);
      }

      // Lightning flash illuminating the campus buildings & cliffs
      if (uLightning > 0.005) {
        baseCol += vec3(0.42, 0.54, 0.72) * uLightning * (0.45 + 0.55 * luma);
      }

      islandCol = baseCol;
    }

    // Single unified call to computeCampusNightLights (handles both island surface pools & skyward beams cleanly)
    float anyNightLight = max(uNightStagger.x, max(uNightStagger.y, uNightStagger.z));
    vec3 nightAirBeams = vec3(0.0);
    if (anyNightLight > 0.01) {
      vec3 surfLights = vec3(0.0);
      vec3 litAlbedo = islandAlpha > 0.01 ? clamp(texSample.rgb / max(islandAlpha, 0.001), 0.0, 1.0) : vec3(0.0);
      computeCampusNightLights(sampleUv, litAlbedo, islandAlpha, uNightStagger, surfLights, nightAirBeams);
      float duskVisibility = max(smoothstep(0.06, 0.72, nightWeight), uGoldenHour * 0.65);
      if (islandAlpha > 0.01) {
        islandCol += surfLights * duskVisibility;
        // Wet night plaza & road puddles shimmer warmly under campus streetlights
        if (uRainAmount > 0.05) {
          float wetRoadPuddle = smoothstep(0.84, 0.64, sampleUv.y + (0.5 - sampleUv.x) * 0.24) * (1.0 - foliageWindMask) * (1.0 - smoothstep(0.46, 0.68, surfHeight));
          float puddleSparkle = 0.78 + 0.22 * sin(sampleUv.x * 135.0 - uTime * 4.4 + sampleUv.y * 85.0);
          islandCol += surfLights * wetRoadPuddle * uRainAmount * 0.58 * puddleSparkle * duskVisibility;
        }
        nightAirBeams *= duskVisibility;
      } else {
        nightAirBeams *= duskVisibility * 0.72;
      }
    }

    if (islandAlpha > 0.01) {
      finalCol = mix(finalCol, islandCol, islandAlpha);
    }
    finalCol += nightAirBeams;
  }

  // =========================================================
  // 3. LOW-ALTITUDE VALLEY FOG / MIST HUGGING THE CAMPUS (+ INTERACTIVE FOG PARTING)
  // =========================================================
  if (uFogAmount > 0.01) {
    vec2 fogUv = vec2((uv.x - 0.5) * aspect * 1.4, uv.y * 2.2) - uWindOffset * 0.55;
    float mist1 = fbmFast3(fogUv + vec2(uTime * 0.025, 0.0));
    float mist2 = fbmFast2(fogUv * 1.9 - vec2(uTime * 0.018, 2.3));
    float mistDensity = smoothstep(0.28, 0.82, mist1 * 0.65 + mist2 * 0.35);

    // Interactive touch/pointer fog parting (mist gently swirls open where the user touches/drags)
    float clearFactor = 1.0;
    if (uFogClear.z > 0.01) {
      vec2 fogDelta = (uv - uFogClear.xy) * vec2(aspect, 1.0);
      float fogDist = length(fogDelta) + (mist2 - 0.5) * 0.08;
      float hole = 1.0 - smoothstep(0.07, 0.30, fogDist);
      clearFactor = 1.0 - hole * uFogClear.z * 0.88;
    }

    // Hugs lower & middle campus gracefully while keeping campus silhouette readable
    float mistMask = (0.45 + 0.55 * smoothstep(0.95, 0.12, uv.y)) * uFogAmount * clearFactor;
    vec3 mistColor = mix(vec3(0.26, 0.34, 0.44), vec3(0.84, 0.89, 0.94), uDaylight);
    mistColor = mix(mistColor, vec3(0.94, 0.80, 0.68), uGoldenHour * 0.55);
    finalCol = mix(finalCol, mistColor, clamp(mistDensity * mistMask * 0.72, 0.0, 0.74));
  }

  // =========================================================
  // 4. VOLUMETRIC COTTON CUMULUS CLOUDS DRIFTING ABOVE CAMPUS
  // =========================================================
  // Smooth volumetric cloud layer with 4-step directional sun self-shadowing + powder silver-lining
  if (uCloudCoverage > 0.03) {
    // Parallax offset makes clouds float physically ABOVE the isometric island!
    vec2 cloudUv = vec2((uv.x - 0.5) * aspect, uv.y) * 2.15 - uWindOffset + uTilt * vec2(0.085, 0.055);
    float dCenter = sampleCottonCloud(cloudUv, uCloudCoverage, uTime * 0.35);

    // Shape cloud deck gracefully so clouds float prominently across sky & upper/outer campus
    // while leaving a clear natural window over the center so the campus stays visible & legible!
    float topBand = smoothstep(0.18, 0.82, uv.y);
    float edgeWrap = smoothstep(0.22, 0.68, length((uv - vec2(0.50, 0.44)) * vec2(1.05, 1.35)));
    // On partly cloudy days, fluffy cotton puffs drift cleanly over campus; on heavy overcast/rain, full canopy softens slightly over center
    float framingMask = mix(
      clamp(topBand * 0.78 + edgeWrap * 0.52, 0.0, 1.0),
      mix(0.52, 1.0, clamp(topBand * 0.82 + edgeWrap * 0.55, 0.0, 1.0)),
      uCloudCoverage
    );

    float density = dCenter * uCloudDensity * framingMask;

    if (density > 0.004) {
      // Fast 2-step directional optical depth sampling toward the sun for smooth 3D cotton volume
      vec2 sunDir2D = normalize(vec2(uSunSide - 0.5, 0.78));
      float lightOcc = 0.0;
      lightOcc += sampleCloudOptical(cloudUv + sunDir2D * 0.10, uCloudCoverage, uTime * 0.35) * 0.62;
      lightOcc += sampleCloudOptical(cloudUv + sunDir2D * 0.28, uCloudCoverage, uTime * 0.35) * 0.38;

      // Beer-Lambert transmittance + powder sugar/cotton rim scattering
      float transmittance = exp(-lightOcc * (2.2 + uCloudDarkness * 1.8));
      float powder = 1.0 - exp(-density * 3.8);
      float sunLit = clamp(transmittance * (0.45 + 0.55 * powder) + 0.18, 0.0, 1.0);

      // Photorealistic cotton cloud palettes by time of day & storm state
      vec3 cottonBrightDay = mix(vec3(0.99, 0.995, 1.0), vec3(0.76, 0.80, 0.86), uCloudDarkness * 0.78);
      vec3 cottonShadowDay = mix(vec3(0.68, 0.77, 0.88), vec3(0.28, 0.33, 0.42), uCloudDarkness);

      vec3 cottonBrightGold = vec3(1.0, 0.84, 0.64);
      vec3 cottonShadowGold = vec3(0.46, 0.36, 0.48);

      vec3 cottonBrightNight = vec3(0.25, 0.35, 0.52);
      vec3 cottonShadowNight = vec3(0.045, 0.075, 0.155);

      vec3 brightCol = mix(cottonBrightNight, cottonBrightDay, smoothstep(0.0, 0.85, uDaylight));
      vec3 shadowCol = mix(cottonShadowNight, cottonShadowDay, smoothstep(0.0, 0.85, uDaylight));

      brightCol = mix(brightCol, cottonBrightGold, uGoldenHour * 0.86);
      shadowCol = mix(shadowCol, cottonShadowGold, uGoldenHour * 0.78);

      // Subtle warm city-light underglow on night clouds passing over the illuminated campus
      float cityBounce = exp(-length((uv - vec2(0.55, 0.45)) * vec2(1.4, 1.8)) * 2.4) * nightWeight;
      shadowCol += vec3(0.18, 0.12, 0.05) * cityBounce * (1.0 - uStormAmount * 0.5);

      // Silver lining backlit glow near sun position
      float silverLining = exp(-sunDist * 3.2) * (1.0 - density * 0.55) * uDaylight * (1.0 - uStormAmount * 0.7);
      vec3 cloudCol = mix(shadowCol, brightCol, smoothstep(0.08, 0.92, sunLit));
      cloudCol += mix(vec3(1.0, 0.98, 0.92), vec3(1.0, 0.76, 0.44), uGoldenHour) * silverLining * 0.48;

      // Internal lightning illumination inside storm clouds!
      if (uLightning > 0.005) {
        float flashPocket = smoothstep(0.2, 0.9, dCenter);
        cloudCol += vec3(0.72, 0.86, 1.0) * uLightning * (0.45 + 0.85 * flashPocket);
      }

      // Keep night air crystal clear over the lit campus center (preventing smoky haze over campus lights!)
      float nightCenterClear = mix(1.0, mix(0.28, 0.62, uStormAmount), nightWeight * islandAlpha);
      float cloudAlpha = clamp(density * mix(0.84, 0.78, uCloudCoverage) * nightCenterClear, 0.0, 0.86);
      finalCol = mix(finalCol, cloudCol, cloudAlpha);
    }
  }

  // Subtle cinematic edge vignette for polished diorama framing
  float vig = 1.0 - dot((uv - 0.5) * vec2(1.05, 1.15), (uv - 0.5) * vec2(1.05, 1.15)) * 0.24;
  finalCol *= clamp(vig, 0.76, 1.0);

  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
}
`;
