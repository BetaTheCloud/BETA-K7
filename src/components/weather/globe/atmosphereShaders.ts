import * as THREE from 'three';

/**
 * Photorealistic Roaming Cumulus Cloud Fleet, Atmospheric Sky Aura & Weather Shaders
 * (True Perceptual sRGB)
 *
 * Architecture:
 * - Layer -20 (`SKY_ATMOSPHERE_FRAGMENT_SHADER`): Astronomical sky dome with seasonal & time-of-day
 *   gradients, live Sun, cratered Moon, twinkling stars, silky high cirrus, and soft distant horizon aura.
 * - Layer +2 (`CAMPUS_WEATHER_FX_FRAGMENT_SHADER`): Crepuscular sunbeams + slanted volumetric virga
 *   rain curtains descending directly from the bellies of the active roaming clouds.
 * - Layer +3 (`PHOTOREAL_CLOUD_FRAGMENT_SHADER`): Individual photorealistic cumulus cloud sprites
 *   extracted from pure-black studio cloud photography into un-premultiplied (relief, density, height, alpha)
 *   textures and relit in real time by live Sun/Moon direction, Beer-Lambert self-shadowing, golden hour,
 *   rain/storm darkening, night campus underglow, local internal lightning flashes, and gentle organic curl breathing.
 */

export const MAX_ROAMING_CLOUDS = 10;

const FULLSCREEN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BILLBOARD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PHOTOREAL_CLOUD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vScreenUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vec4 clipPos = projectionMatrix * viewMatrix * wp;
    gl_Position = clipPos;
    vScreenUv = (clipPos.xy / max(0.0001, clipPos.w)) * 0.5 + 0.5;
  }
`;

// ============================================================================
// 1. TRUE 3D PERSPECTIVE VOLUMETRIC SKY AURA DOME (renderOrder -20)
// ============================================================================
const SKY_ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uParallax;
  uniform vec2 uWindOffset;
  uniform float uStepCount;

  uniform float uDaylight;
  uniform float uGoldenHour;
  uniform float uSunSide;
  uniform float uSunElevation;
  uniform float uCloudCoverage;
  uniform float uCloudDarkness;
  uniform float uRainAmount;
  uniform float uSnowAmount;
  uniform float uFogAmount;
  uniform float uStormAmount;
  uniform float uLightning;
  uniform vec2 uLightningPos;
  uniform vec4 uSeason; // x=spring, y=summer, z=autumn, w=winter
  uniform float uWinterChill;
  uniform float uRainbowStrength;

  const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm4(vec2 p) {
    float v = 0.52 * vnoise(p);
    p = ROT * p * 2.04 + vec2(17.13, 9.71);
    v += 0.26 * vnoise(p);
    p = ROT * p * 2.04 + vec2(11.41, 19.27);
    v += 0.14 * vnoise(p);
    p = ROT * p * 2.03 + vec2(5.83, 13.19);
    v += 0.08 * vnoise(p);
    return v;
  }

  float fbm3(vec2 p) {
    float v = 0.56 * vnoise(p);
    p = ROT * p * 2.03 + vec2(17.13, 9.71);
    v += 0.29 * vnoise(p);
    p = ROT * p * 2.03 + vec2(11.41, 19.27);
    v += 0.15 * vnoise(p);
    return v;
  }

  float starLayer(vec2 uv, vec2 gridScale, float densityThresh, float t) {
    vec2 p = uv * gridScale;
    vec2 g = floor(p);
    vec2 f = fract(p) - 0.5;
    float rnd = hash21(g);
    if (rnd < densityThresh) return 0.0;
    vec2 jitter = (vec2(hash21(g + 19.3), hash21(g + 47.1)) - 0.5) * 0.58;
    float dist = length(f - jitter);
    float twinkle = 0.68 + 0.32 * sin(t * (1.4 + rnd * 3.8) + rnd * 62.0);
    float core = smoothstep(0.15, 0.015, dist) * twinkle;
    return core * smoothstep(densityThresh, 1.0, rnd);
  }

  float rayShellDist(float rdY, float altitude) {
    const float EARTH_R = 64.0;
    float b = EARTH_R * rdY;
    float c = -(altitude * altitude + 2.0 * EARTH_R * altitude);
    return -b + sqrt(max(0.0, b * b - c));
  }

  float hgPhase(float cosTheta, float g) {
    float g2 = g * g;
    float denom = max(0.05, 1.0 + g2 - 2.0 * g * cosTheta);
    return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
  }

  float evalCloudDensity(vec3 p, float hNorm, float cov, bool highDetail) {
    vec2 q = p.xz * 0.34 - uWindOffset * 0.95 + vec2(hNorm * 0.18, -hNorm * 0.10);
    float macro = fbm3(q * 0.46 + vec2(3.17, 7.43));
    vec2 warp = vec2(
      vnoise(q * 0.85 + vec2(1.7, 5.2) + uTime * 0.006),
      vnoise(q * 0.85 + vec2(6.3, 2.8) - uTime * 0.005)
    ) - 0.5;

    float detail = highDetail
      ? fbm4(q * 1.28 + warp * 0.42 + vec2(hNorm * 0.35, uTime * 0.008))
      : fbm3(q * 1.22 + warp * 0.38 + vec2(hNorm * 0.35, uTime * 0.008));

    float billow = 1.0 - abs(detail * 2.0 - 1.0);
    float fineShape = mix(detail, billow, 0.24);
    float shape = macro * 0.62 + fineShape * 0.38;

    float baseGrad = smoothstep(0.0, 0.22, hNorm);
    float peakHeight = mix(0.44, 0.98, smoothstep(0.28, 0.78, macro + cov * 0.16));
    float topGrad = 1.0 - smoothstep(peakHeight * 0.42, peakHeight, hNorm);
    float heightProfile = baseGrad * topGrad;

    float thresh = mix(0.75, 0.24, smoothstep(0.08, 0.96, cov));
    thresh += hNorm * 0.08;

    float density = smoothstep(thresh, thresh + 0.32, shape) * heightProfile;
    return density * mix(0.75, 1.38, cov);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 aspectVec = vec2(aspect, 1.0);
    float skyY = clamp(uv.y, 0.0, 1.0);

    vec2 ndc = (uv - 0.5) * aspectVec;
    vec3 rd = normalize(vec3(
      ndc.x * 1.15 + uParallax.x * 0.07,
      ndc.y * 1.15 + 0.08 + uParallax.y * 0.04,
      1.0
    ));

    // 1. SEASONAL & TIME-OF-DAY ATMOSPHERIC SKY GRADIENT
    vec3 dayZenith      = vec3(0.11, 0.39, 0.78);
    vec3 dayMid         = vec3(0.29, 0.59, 0.89);
    vec3 dayHorizon     = vec3(0.62, 0.80, 0.94);
    vec3 dayLower       = vec3(0.07, 0.16, 0.30);

    float winterSkyW = clamp(uSeason.w * mix(0.20, 1.0, clamp(uWinterChill, 0.0, 1.0)), 0.0, 1.0);
    dayZenith  = mix(dayZenith,  vec3(0.08, 0.35, 0.80), uSeason.y * 0.55);
    dayHorizon = mix(dayHorizon, vec3(0.72, 0.82, 0.89), uSeason.y * 0.50);
    dayHorizon = mix(dayHorizon, vec3(0.74, 0.76, 0.80), uSeason.z * 0.45);
    dayZenith  = mix(dayZenith,  vec3(0.14, 0.33, 0.60), winterSkyW * 0.74);
    dayMid     = mix(dayMid,     vec3(0.36, 0.56, 0.78), winterSkyW * 0.62);
    dayHorizon = mix(dayHorizon, vec3(0.74, 0.84, 0.94), winterSkyW * 0.72);
    dayLower   = mix(dayLower,   vec3(0.11, 0.21, 0.36), winterSkyW * 0.58);

    vec3 twilightZenith  = mix(vec3(0.05, 0.11, 0.27), vec3(0.04, 0.10, 0.25), winterSkyW);
    vec3 twilightHorizon = mix(vec3(0.32, 0.24, 0.43), vec3(0.36, 0.34, 0.54), winterSkyW * 0.75);

    vec3 goldZenith      = mix(vec3(0.13, 0.22, 0.46), vec3(0.11, 0.21, 0.44), winterSkyW);
    vec3 goldMid         = mix(vec3(0.64, 0.40, 0.42), vec3(0.56, 0.44, 0.56), winterSkyW * 0.68);
    vec3 goldHorizon     = mix(vec3(0.96, 0.61, 0.35), vec3(0.92, 0.68, 0.58), winterSkyW * 0.62);

    vec3 nightZenith     = mix(vec3(0.015, 0.032, 0.084), vec3(0.012, 0.030, 0.095), winterSkyW);
    vec3 nightHorizon    = mix(vec3(0.048, 0.094, 0.190), vec3(0.056, 0.118, 0.245), winterSkyW);
    vec3 nightLower      = vec3(0.012, 0.024, 0.054);

    vec3 overcastZenith  = mix(vec3(0.25, 0.31, 0.40), vec3(0.22, 0.29, 0.41), winterSkyW);
    vec3 overcastHorizon = mix(vec3(0.48, 0.55, 0.63), vec3(0.56, 0.64, 0.74), winterSkyW);
    vec3 stormZenith     = vec3(0.09, 0.12, 0.19);
    vec3 stormHorizon    = vec3(0.20, 0.25, 0.33);

    float horizonBlend = smoothstep(0.0, 0.38, skyY);
    float upperBlend = smoothstep(0.32, 0.96, skyY);

    vec3 daySky = mix(dayLower, dayHorizon, horizonBlend);
    daySky = mix(daySky, mix(dayMid, dayZenith, smoothstep(0.45, 1.0, skyY)), upperBlend);

    vec3 twilightSky = mix(nightLower, twilightHorizon, horizonBlend);
    twilightSky = mix(twilightSky, twilightZenith, upperBlend);

    vec3 goldSky = mix(vec3(0.10, 0.09, 0.15), goldHorizon, horizonBlend);
    goldSky = mix(goldSky, mix(goldMid, goldZenith, smoothstep(0.42, 0.98, skyY)), upperBlend);

    vec3 nightSky = mix(nightLower, nightHorizon, horizonBlend);
    nightSky = mix(nightSky, nightZenith, upperBlend);

    float blueHour = smoothstep(0.02, 0.28, uDaylight) * (1.0 - smoothstep(0.28, 0.72, uDaylight));
    vec3 clearSky = mix(nightSky, daySky, smoothstep(0.08, 0.92, uDaylight));
    clearSky = mix(clearSky, twilightSky, blueHour * 0.72);
    clearSky = mix(clearSky, goldSky, uGoldenHour * (0.42 + 0.48 * smoothstep(0.06, 0.58, uDaylight)));

    vec3 gloomSky = mix(overcastHorizon * 0.45, overcastHorizon, horizonBlend);
    gloomSky = mix(gloomSky, overcastZenith, upperBlend);
    vec3 stormSky = mix(stormHorizon * 0.45, stormHorizon, horizonBlend);
    stormSky = mix(stormSky, stormZenith, upperBlend);
    gloomSky = mix(gloomSky, stormSky, uStormAmount);
    gloomSky *= mix(0.25, 1.0, smoothstep(0.0, 0.85, uDaylight));

    float skyGloomMix = clamp(uCloudDarkness * 0.85 + uFogAmount * 0.24, 0.0, 0.84);
    vec3 skyCol = mix(clearSky, gloomSky, skyGloomMix);

    vec3 clearHorizon = mix(nightHorizon, dayHorizon, smoothstep(0.08, 0.92, uDaylight));
    clearHorizon = mix(clearHorizon, twilightHorizon, blueHour * 0.72);
    clearHorizon = mix(clearHorizon, goldHorizon, uGoldenHour * (0.42 + 0.48 * smoothstep(0.06, 0.58, uDaylight)));
    vec3 gloomHorizonCol = mix(overcastHorizon, stormHorizon, uStormAmount) * mix(0.25, 1.0, smoothstep(0.0, 0.85, uDaylight));
    vec3 horizonHazeCol = mix(clearHorizon, gloomHorizonCol, skyGloomMix);

    // Soft grounding shadow beneath the floating island cliff
    vec2 underDelta = (uv - vec2(0.50 + uParallax.x * 0.01, 0.18 + uParallax.y * 0.008)) * vec2(1.42, 6.4);
    float floatShadow = exp(-dot(underDelta, underDelta) * 2.1) * (0.24 + 0.12 * uDaylight);
    skyCol *= (1.0 - floatShadow);

    // 2. SUN & MOON POSITIONS
    vec2 sunPos = vec2(
      clamp(uSunSide + uParallax.x * 0.025, 0.12, 0.88),
      0.72 + clamp(uSunElevation, -0.15, 0.95) * 0.16 + uParallax.y * 0.015
    );
    vec2 sunNdc = (sunPos - 0.5) * aspectVec;
    vec3 sunDir3D = normalize(vec3(
      sunNdc.x * 1.15 + uParallax.x * 0.07,
      sunNdc.y * 1.15 + 0.08 + uParallax.y * 0.04,
      1.0
    ));

    float nightWeight = 1.0 - smoothstep(0.04, 0.70, uDaylight);
    vec2 moonPos = vec2(
      clamp(0.82 - (uSunSide - 0.5) * 0.35 + uParallax.x * 0.022, 0.14, 0.86),
      0.76 + smoothstep(0.15, 0.95, nightWeight) * 0.08 + uParallax.y * 0.012
    );
    vec2 moonNdc = (moonPos - 0.5) * aspectVec;
    vec3 moonDir3D = normalize(vec3(
      moonNdc.x * 1.15 + uParallax.x * 0.07,
      moonNdc.y * 1.15 + 0.08 + uParallax.y * 0.04,
      1.0
    ));

    if (nightWeight > 0.01) {
      float starFade = smoothstep(0.24, 0.84, nightWeight) * (1.0 - uFogAmount * 0.55);
      vec2 starUv = vec2(uv.x + uParallax.x * 0.012, uv.y + uParallax.y * 0.008);
      float skyMask = smoothstep(0.32, 0.64, uv.y);

      float s1 = starLayer(starUv, vec2(118.0, 70.0), 0.982, uTime);
      float s2 = starLayer(starUv + vec2(0.37, 0.19), vec2(178.0, 106.0), 0.988, uTime * 0.85) * 0.62;
      skyCol += vec3(0.86, 0.92, 1.0) * (s1 + s2) * skyMask * starFade;

      vec2 moonRel = (uv - moonPos) * aspectVec;
      float moonDist = length(moonRel);
      float moonVis = smoothstep(0.16, 0.76, nightWeight) * (1.0 - uFogAmount * 0.55);

      float moonHalo = exp(-moonDist * 5.8) * 0.15 + exp(-moonDist * 16.5) * 0.22;
      // Subtle icy 22-degree lunar frost ring on freezing clear winter nights
      float lunarIceRing = exp(-pow((moonDist - 0.125) * 24.0, 2.0)) * winterSkyW * uWinterChill * (1.0 - uCloudDarkness * 0.8) * 0.11;
      skyCol += vec3(0.74, 0.85, 1.0) * (moonHalo + lunarIceRing) * moonVis;

      float moonRadius = 0.032;
      float moonMask = smoothstep(moonRadius + 0.004, moonRadius - 0.002, moonDist);
      if (moonMask > 0.001 && moonVis > 0.01) {
        vec2 mLocal = moonRel / moonRadius;
        float z = sqrt(max(0.0, 1.0 - dot(mLocal, mLocal)));
        vec3 mNorm = normalize(vec3(mLocal, z));
        float phaseLit = smoothstep(-0.28, 0.45, dot(mNorm, normalize(vec3(0.55, 0.22, 0.80))));
        float maria = fbm3(mLocal * 2.6 + vec2(3.4, 1.9));
        vec3 lunarAlbedo = mix(vec3(0.68, 0.74, 0.84), vec3(0.95, 0.97, 1.0), smoothstep(0.32, 0.74, maria));
        vec3 lunarCol = lunarAlbedo * mix(0.24, 1.0, phaseLit);
        skyCol = mix(skyCol, lunarCol, moonMask * moonVis * 0.96);
      }
    }

    if (uDaylight > 0.02) {
      float sunDist = length((uv - sunPos) * aspectVec);
      float horizonFade = smoothstep(-0.14, 0.12, uSunElevation);
      float sunVis = smoothstep(0.03, 0.40, uDaylight) * horizonFade * (1.0 - uFogAmount * 0.48);
      vec3 sunCoreCol = mix(vec3(1.0, 0.98, 0.91), vec3(1.0, 0.76, 0.42), uGoldenHour);
      vec3 sunGlowCol = mix(vec3(1.0, 0.92, 0.76), vec3(1.0, 0.56, 0.24), uGoldenHour);
      // Paler crystalline winter sun glare on cold winter days
      sunCoreCol = mix(sunCoreCol, vec3(0.97, 0.99, 1.0), winterSkyW * (1.0 - uGoldenHour) * 0.55);
      sunGlowCol = mix(sunGlowCol, vec3(0.86, 0.93, 1.0), winterSkyW * (1.0 - uGoldenHour) * 0.52);

      float wideGlow = exp(-sunDist * 2.8) * (0.24 + uGoldenHour * 0.26);
      float innerCorona = exp(-sunDist * 11.5) * 0.42;
      float sunDisc = smoothstep(0.036, 0.020, sunDist) * 0.96 * smoothstep(-0.04, 0.08, uSunElevation);

      // Delicate atmospheric winter ice-crystal solar halo on cold crisp days
      float solarIceHalo = exp(-pow((sunDist - 0.155) * 18.0, 2.0)) * winterSkyW * uWinterChill * (1.0 - uCloudDarkness * 0.85) * 0.10;

      skyCol += sunGlowCol * wideGlow * sunVis;
      skyCol += vec3(0.84, 0.92, 1.0) * solarIceHalo * sunVis;
      skyCol += sunCoreCol * (innerCorona + sunDisc) * sunVis;
    }

    // 3. SUBTLE HIGH-ALTITUDE SILKY CIRRUS WISPS
    if (rd.y > 0.02) {
      float tCirrus = rayShellDist(rd.y, 4.4);
      vec2 cPos = rd.xz * tCirrus * 0.12 - uWindOffset * 0.32;
      float cWarp = fbm3(cPos * 0.75 + uTime * 0.004);
      float cirrusRaw = fbm3(cPos * vec2(1.4, 2.2) + vec2(cWarp * 0.75, 0.0));
      float cirrusFade = smoothstep(0.02, 0.22, rd.y) * exp(-tCirrus * 0.035);
      float cirrusAlpha = smoothstep(0.58, 0.88, cirrusRaw) * cirrusFade * mix(0.14, 0.22, uCloudCoverage) * (1.0 - uStormAmount * 0.75);
      vec3 cirrusCol = mix(vec3(0.22, 0.30, 0.46), vec3(0.97, 0.985, 1.0), uDaylight);
      cirrusCol = mix(cirrusCol, vec3(1.0, 0.78, 0.56), uGoldenHour * (0.45 + 0.50 * uDaylight));
      skyCol = mix(skyCol, cirrusCol, cirrusAlpha);
    }

    // 4. DISTANT HORIZON VOLUMETRIC CLOUD AURA (Soft atmospheric depth behind the hero island)
    float effCov = max(uCloudCoverage, max(uRainAmount * 0.86, max(uSnowAmount * 0.84, uStormAmount * 0.96)));
    if (rd.y > 0.005 && effCov > 0.06) {
      const float CLOUD_BASE_H = 1.65;
      const float CLOUD_TOP_H = 3.15;

      float tStart = min(rayShellDist(rd.y, CLOUD_BASE_H), 22.0);
      float tEnd = min(rayShellDist(rd.y, CLOUD_TOP_H), 24.5);

      float steps = clamp(uStepCount, 10.0, 16.0);
      float dt = max(0.05, (tEnd - tStart) / steps);
      float jitter = hash21(gl_FragCoord.xy + fract(uTime * 0.13) * 19.0);

      vec3 lightDir = uDaylight > 0.12 ? sunDir3D : moonDir3D;
      float cosTheta = dot(rd, lightDir);
      float phase = hgPhase(cosTheta, 0.56) * 0.62 + hgPhase(cosTheta, -0.22) * 0.38;
      float silverBoost = clamp(phase * 2.1, 0.35, 2.25);

      vec3 daySunCol     = vec3(1.00, 0.995, 0.985);
      vec3 dayAmbTop     = vec3(0.82, 0.89, 0.97);
      vec3 dayAmbBase    = vec3(0.56, 0.67, 0.82);

      vec3 goldSunCol    = vec3(1.00, 0.78, 0.48);
      vec3 goldAmbTop    = vec3(0.88, 0.60, 0.54);
      vec3 goldAmbBase   = vec3(0.38, 0.29, 0.44);

      vec3 nightSunCol   = vec3(0.42, 0.54, 0.76);
      vec3 nightAmbTop   = vec3(0.16, 0.23, 0.36);
      vec3 nightAmbBase  = vec3(0.06, 0.09, 0.17);

      vec3 directCol  = mix(nightSunCol,  daySunCol,  uDaylight);
      vec3 ambTopCol  = mix(nightAmbTop,  dayAmbTop,  uDaylight);
      vec3 ambBaseCol = mix(nightAmbBase, dayAmbBase, uDaylight);

      float goldW = uGoldenHour * (0.35 + 0.62 * uDaylight);
      directCol  = mix(directCol,  goldSunCol,  goldW);
      ambTopCol  = mix(ambTopCol,  goldAmbTop,  goldW);
      ambBaseCol = mix(ambBaseCol, goldAmbBase, goldW);

      float wetGloom = clamp(uCloudDarkness * 0.92 + uRainAmount * 0.30, 0.0, 1.0);
      vec3 rainDirect = mix(vec3(0.76, 0.81, 0.87), vec3(0.42, 0.48, 0.58), uStormAmount) * mix(0.32, 1.0, uDaylight);
      vec3 rainAmbTop = mix(vec3(0.54, 0.60, 0.68), vec3(0.24, 0.29, 0.38), uStormAmount) * mix(0.30, 1.0, uDaylight);
      vec3 rainAmbBot = mix(vec3(0.28, 0.34, 0.43), vec3(0.11, 0.15, 0.23), uStormAmount) * mix(0.28, 1.0, uDaylight);

      directCol  = mix(directCol,  rainDirect, wetGloom * 0.86);
      ambTopCol  = mix(ambTopCol,  rainAmbTop, wetGloom * 0.88);
      ambBaseCol = mix(ambBaseCol, rainAmbBot, clamp(wetGloom * 0.96, 0.0, 0.94));

      float boltProximity = uLightning > 0.005
        ? exp(-length((uv - uLightningPos) * aspectVec) * 2.8) * uLightning
        : 0.0;

      vec3 accumLight = vec3(0.0);
      float transmittance = 1.0;

      for (int i = 0; i < 16; i++) {
        if (float(i) >= steps || transmittance < 0.025) break;

        float t = tStart + (float(i) + jitter) * dt;
        vec3 pos = rd * t;
        float hNorm = clamp((float(i) + jitter) / steps, 0.0, 1.0);

        float dens = evalCloudDensity(pos, hNorm, effCov, true);
        if (dens > 0.006) {
          float s1 = evalCloudDensity(pos + lightDir * 0.48, clamp(hNorm + 0.18, 0.0, 1.0), effCov, false);
          float s2 = evalCloudDensity(pos + lightDir * 1.15, clamp(hNorm + 0.42, 0.0, 1.0), effCov, false);
          float sunOptDepth = (s1 * 0.60 + s2 * 0.40) * mix(1.40, 2.20, wetGloom);

          float beerDirect = exp(-sunOptDepth * 1.45);
          float beerMulti  = exp(-sunOptDepth * 0.36);
          float lightEnergy = mix(beerDirect, beerMulti, 0.48);

          vec3 ambient = mix(ambBaseCol, ambTopCol, smoothstep(0.05, 0.88, hNorm));
          float directWeight = mix(0.32, 0.82, uDaylight) * (1.0 - uStormAmount * 0.55);
          vec3 sampleCol = ambient * (0.68 + 0.32 * beerMulti) + directCol * lightEnergy * silverBoost * directWeight;

          if (boltProximity > 0.005) {
            float innerGlow = boltProximity * (0.45 + 0.75 * exp(-hNorm * 1.8));
            sampleCol += vec3(0.76, 0.89, 1.0) * innerGlow * 0.95;
          }

          float aerial = 1.0 - exp(-max(0.0, t - 2.6) * 0.068);
          sampleCol = mix(sampleCol, horizonHazeCol, aerial * 0.82);

          float stepAlpha = 1.0 - exp(-dens * dt * 1.35);
          accumLight += transmittance * sampleCol * stepAlpha;
          transmittance *= (1.0 - stepAlpha);
        }
      }

      float horizonFade = smoothstep(0.005, 0.14, rd.y);
      float cloudAlpha = clamp((1.0 - transmittance) * horizonFade * 0.44, 0.0, 0.48);
      vec3 cloudFinal = accumLight / max(0.001, 1.0 - transmittance);
      skyCol = mix(skyCol, cloudFinal, cloudAlpha);
    }

    // 4B. REALISTIC POST-RAIN & SUN-SHOWER ATMOSPHERIC RAINBOW (Opposite live Sun)
    if (uRainbowStrength > 0.01 && uDaylight > 0.16) {
      vec2 bowCenter = vec2(
        mix(0.66, 0.34, clamp(uSunSide, 0.0, 1.0)) + uParallax.x * 0.018,
        0.13 + uParallax.y * 0.010
      );
      vec2 bowRel = (uv - bowCenter) * aspectVec;
      float bowR = length(bowRel);

      // Primary rainbow arc (r ~ 0.56, violet inside -> red outside)
      float primT = (bowR - 0.505) / 0.068;
      float primEnv = smoothstep(0.0, 0.16, primT) * (1.0 - smoothstep(0.84, 1.0, primT));
      vec3 spectrum = vec3(0.0);
      if (primEnv > 0.001) {
        float rBand = exp(-pow((primT - 0.86) / 0.16, 2.0));
        float oBand = exp(-pow((primT - 0.72) / 0.14, 2.0));
        float yBand = exp(-pow((primT - 0.58) / 0.14, 2.0));
        float gBand = exp(-pow((primT - 0.44) / 0.15, 2.0));
        float cBand = exp(-pow((primT - 0.30) / 0.14, 2.0));
        float bBand = exp(-pow((primT - 0.18) / 0.14, 2.0));
        float vBand = exp(-pow((primT - 0.09) / 0.12, 2.0));
        spectrum = vec3(1.00, 0.22, 0.18) * rBand
                 + vec3(1.00, 0.56, 0.14) * oBand
                 + vec3(0.98, 0.90, 0.24) * yBand
                 + vec3(0.28, 0.86, 0.42) * gBand
                 + vec3(0.20, 0.76, 0.92) * cBand
                 + vec3(0.32, 0.44, 0.96) * bBand
                 + vec3(0.56, 0.28, 0.88) * vBand;
      }

      // Ultra-faint reversed secondary outer arc (r ~ 0.685, red inside -> violet outside)
      float secT = (bowR - 0.650) / 0.072;
      float secEnv = smoothstep(0.0, 0.18, secT) * (1.0 - smoothstep(0.82, 1.0, secT));
      vec3 secSpectrum = vec3(0.0);
      if (secEnv > 0.001) {
        float sr = 1.0 - secT;
        secSpectrum = vec3(1.00, 0.28, 0.20) * exp(-pow((sr - 0.82) / 0.22, 2.0))
                    + vec3(0.96, 0.86, 0.28) * exp(-pow((sr - 0.56) / 0.22, 2.0))
                    + vec3(0.26, 0.80, 0.56) * exp(-pow((sr - 0.38) / 0.22, 2.0))
                    + vec3(0.38, 0.46, 0.94) * exp(-pow((sr - 0.18) / 0.22, 2.0));
      }

      // Soft horizon fade + organic sky height mask so rainbow arches gracefully behind the campus island
      float arcHorizonFade = smoothstep(0.22, 0.48, uv.y) * smoothstep(0.98, 0.72, uv.y);
      float bowVis = uRainbowStrength * smoothstep(0.16, 0.52, uDaylight) * arcHorizonFade * (1.0 - uFogAmount * 0.58);

      // Subtle brighter atmospheric water-droplet scatter inside the primary bow
      float innerGlow = smoothstep(0.54, 0.44, bowR) * smoothstep(0.24, 0.48, uv.y) * bowVis * 0.045;
      skyCol += vec3(0.94, 0.96, 1.0) * innerGlow;
      skyCol += spectrum * primEnv * bowVis * 0.27;
      skyCol += secSpectrum * secEnv * bowVis * 0.065;
    }

    // 5. LOCALIZED SKY LIGHTNING GLOW
    if (uLightning > 0.005) {
      float boltArea = exp(-length((uv - uLightningPos) * aspectVec) * 2.4);
      skyCol += vec3(0.58, 0.76, 1.0) * uLightning * boltArea * 0.38;
    }

    gl_FragColor = vec4(clamp(skyCol, 0.0, 1.0), 1.0);
  }
`;

// ============================================================================
// 1B. CREPUSCULAR SUNBEAMS & CLOUD-ANCHORED VIRGA RAIN CURTAINS (renderOrder +2)
// Renders behind the photorealistic roaming clouds so rain curtains pour seamlessly
// from beneath each active rain cloud's dark underside down to the campus!
// ============================================================================
const CAMPUS_WEATHER_FX_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uParallax;
  uniform vec2 uWindOffset;

  uniform vec3 uCamPos;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamForward;
  uniform float uTanHalfFov;

  uniform vec4 uCloudPosRad[${MAX_ROAMING_CLOUDS}];
  uniform vec4 uCloudShape[${MAX_ROAMING_CLOUDS}];

  uniform float uDaylight;
  uniform float uGoldenHour;
  uniform float uSunSide;
  uniform float uSunElevation;
  uniform float uSunRayStrength;
  uniform float uRainAmount;
  uniform float uFogAmount;
  uniform float uStormAmount;
  uniform float uWindTilt;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 aspectVec = vec2(aspect, 1.0);

    // Accumulate in premultiplied RGB so layered sunbeams & virga rain curtains NEVER produce dark shadow bands
    vec3 accumRgb = vec3(0.0);
    float accumA = 0.0;

    // 1. REAL CLOUD-GAP CREPUSCULAR SUNBEAMS (GOD RAYS)
    // Analytically projects the 10 live roaming photorealistic clouds into screen space
    // so warm angled shafts of sunlight pour through the real moving gaps between clouds!
    float rayVis = (uSunRayStrength * 0.85 + uGoldenHour * 0.42 * (1.0 - uStormAmount))
                 * smoothstep(0.14, 0.58, uDaylight)
                 * (1.0 - uRainAmount * 0.78) * (1.0 - uFogAmount * 0.68) * (1.0 - uStormAmount);
    if (rayVis > 0.015) {
      vec2 sunPos = vec2(
        clamp(uSunSide + uParallax.x * 0.025, 0.12, 0.88),
        0.72 + clamp(uSunElevation, -0.15, 0.95) * 0.16 + uParallax.y * 0.015
      );
      vec2 rayVec = sunPos - uv;
      float rayLenSq = max(0.0004, dot(rayVec, rayVec));
      vec2 toSunAspect = (uv - sunPos) * aspectVec;
      float sunDist = length(toSunAspect);
      float angle = atan(toSunAspect.y, toSunAspect.x);

      // Compute exact analytical sun-ray transmittance through the 10 live moving roaming clouds
      float gapTransmittance = 1.0;
      float rimScatter = 0.0;
      float activeCloudSum = 0.0;

      for (int i = 0; i < ${MAX_ROAMING_CLOUDS}; i++) {
        vec4 shape = uCloudShape[i];
        if (shape.z <= 0.04) continue;
        vec4 pr = uCloudPosRad[i];

        vec3 relC = pr.xyz - uCamPos;
        float depthC = dot(relC, uCamForward);
        if (depthC <= 0.6) continue;

        float invSpanY = 1.0 / max(0.05, depthC * uTanHalfFov);
        vec2 cloudUv = vec2(
          dot(relC, uCamRight) * (invSpanY / aspect) * 0.5 + 0.5,
          dot(relC, uCamUp) * invSpanY * 0.5 + 0.5
        );
        vec2 cloudRadUv = vec2(
          max(0.04, pr.w * 1.15 * (invSpanY / aspect) * 0.5),
          max(0.03, shape.x * 1.02 * invSpanY * 0.5)
        );
        activeCloudSum += shape.z;

        // Smoothly gate occlusion strictly for clouds between the pixel and the Sun (zero hard perpendicular line!)
        float projT = dot(cloudUv - uv, rayVec) / rayLenSq;
        float projMask = smoothstep(-0.08, 0.16, projT) * (1.0 - smoothstep(0.84, 1.06, projT));
        if (projMask > 0.001) {
          vec2 closest = uv + rayVec * clamp(projT, 0.0, 1.0);
          vec2 eDelta = (closest - cloudUv) / cloudRadUv;
          float eDist = length(eDelta);

          // Solid cloud core blocks sunlight; wispy outer edge creates crisp sunlit beam border
          float coreBlock = smoothstep(0.96, 0.24, eDist) * shape.z * projMask;
          gapTransmittance *= (1.0 - coreBlock * 0.78);

          // Forward-scattered rim halo where sunlight skims right past a cloud's bright edge
          float edgeSkim = exp(-pow((eDist - 1.04) * 3.2, 2.0)) * shape.z * projMask;
          rimScatter = max(rimScatter, edgeSkim);
        }
      }

      // Blend fine organic atmospheric micro-shafts with real moving cloud-gap corridors
      float microA = sin(angle * 13.0 + uWindOffset.x * 0.85 + uTime * 0.05) * 0.5 + 0.5;
      float microB = sin(angle * 23.0 - uWindOffset.x * 1.25 - uTime * 0.04) * 0.5 + 0.5;
      float microShafts = pow(microA * 0.58 + microB * 0.42, 1.9);

      float cloudPresence = smoothstep(0.18, 1.4, activeCloudSum);
      float realShafts = mix(
        microShafts * 0.65,
        gapTransmittance * (0.42 + 0.58 * microShafts) + rimScatter * 0.62,
        cloudPresence
      );

      // Soft angled downward volumetric fade over the floating campus plateau
      float belowSun = smoothstep(sunPos.y + 0.08, sunPos.y - 0.18, uv.y);
      float vertFade = smoothstep(0.14, 0.58, uv.y) * smoothstep(1.38, 0.06, sunDist);
      float islandSpan = smoothstep(0.98, 0.22, abs(uv.x - 0.5) * 2.0);
      float beamAlpha = clamp(
        realShafts * belowSun * vertFade * islandSpan * rayVis * (0.11 + uGoldenHour * 0.11 + cloudPresence * 0.05),
        0.0,
        0.30
      );

      vec3 beamCol = mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.74, 0.40), uGoldenHour);
      accumRgb += beamCol * beamAlpha;
      accumA = clamp(accumA + beamAlpha * (1.0 - accumA), 0.0, 0.92);
    }

    // 2. VOLUMETRIC VIRGA RAIN CURTAINS DESCENDING DIRECTLY FROM ROAMING RAIN CLOUDS
    // Uses wide smooth spatial envelopes & proper premultiplied compositing (zero straight-line edges!)
    if (uRainAmount > 0.04) {
      vec2 ndc = uv * 2.0 - 1.0;
      vec3 ro = uCamPos;
      vec3 rd = normalize(
        uCamForward
        + uCamRight * (ndc.x * aspect * uTanHalfFov)
        + uCamUp * (ndc.y * uTanHalfFov)
      );
      if (rd.z < -0.05) {
        float tPlane = (0.08 - ro.z) / rd.z;
        if (tPlane > 0.5) {
          vec3 pRain = ro + rd * tPlane;
          float xBoundFade = smoothstep(4.35, 2.30, abs(pRain.x));
          float yTopFade = smoothstep(2.65, 1.85, pRain.y);
          float yBotFade = smoothstep(-1.12, -0.20, pRain.y);
          float domainFade = xBoundFade * yTopFade * yBotFade;

          if (domainFade > 0.001) {
            float shaftAccum = 0.0;
            for (int i = 0; i < ${MAX_ROAMING_CLOUDS}; i++) {
              vec4 shape = uCloudShape[i];
              if (shape.z <= 0.04) continue;
              vec4 pr = uCloudPosRad[i];

              float cloudBottom = pr.y - shape.x * 0.18;
              float dropDist = cloudBottom - pRain.y;
              float vertTop = smoothstep(-0.18, 0.42, dropDist);
              float vertDrop = smoothstep(3.25, 2.15, dropDist);
              float vertEnv = vertTop * vertDrop;
              if (vertEnv <= 0.001) continue;

              float xOffset = pRain.x - (pr.x + max(0.0, dropDist) * uWindTilt * 0.42);
              float horiz = exp(-pow(xOffset / max(0.32, pr.w * 0.78), 2.0));
              shaftAccum += horiz * vertEnv * shape.z;
            }

            float smoothShaft = smoothstep(0.0, 0.08, shaftAccum) * min(shaftAccum, 1.35);
            if (smoothShaft > 0.001) {
              float streakNoise = vnoise2(vec2(
                (pRain.x - pRain.y * uWindTilt * 0.42) * 8.5,
                pRain.y * 1.9 + uTime * 4.0
              ));
              float virgaAlpha = clamp(
                smoothShaft * (0.48 + 0.52 * streakNoise) * domainFade * uRainAmount * 0.19,
                0.0,
                0.22
              );
              vec3 virgaCol = mix(vec3(0.24, 0.32, 0.45), vec3(0.72, 0.79, 0.88), uDaylight);
              virgaCol = mix(virgaCol, vec3(0.45, 0.52, 0.62), uStormAmount * 0.62);
              accumRgb = accumRgb * (1.0 - virgaAlpha) + virgaCol * virgaAlpha;
              accumA = virgaAlpha + accumA * (1.0 - virgaAlpha);
            }
          }
        }
      }
    }

    if (accumA <= 0.003) discard;
    vec3 finalRgb = clamp(accumRgb / max(0.001, accumA), 0.0, 1.0);
    gl_FragColor = vec4(finalRgb, clamp(accumA, 0.0, 0.92));
  }
`;

// ============================================================================
// 1C. PHOTOREALISTIC ROAMING CUMULUS CLOUD SPRITE SHADER (renderOrder +3)
// Samples our un-premultiplied photographic cloud density/relief textures:
//   R = un-premultiplied photographic cumulus relief shading (0..1, zero dark edge fringe)
//   G = raw optical thickness / density (0..1)
//   B = smooth vertical height profile within cloud (0 = belly, 1 = crown)
//   A = feathery optical opacity (0 = void, 1 = dense core)
// Relights every real cumulus cloud dynamically by live Sun/Moon, Golden Hour,
// Rain/Storm darkening, Snow, Night Campus Underglow & Local Lightning Flash!
// ============================================================================
const PHOTOREAL_CLOUD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec2 vScreenUv;
  varying vec3 vWorldPos;

  uniform sampler2D uTex;
  uniform float uTexLoaded;
  uniform float uTime;
  uniform float uSeed;
  uniform float uFlipX;
  uniform float uOpacity;
  uniform vec2 uResolution;
  uniform vec2 uParallax;

  uniform float uDaylight;
  uniform float uGoldenHour;
  uniform float uSunSide;
  uniform float uSunElevation;
  uniform float uCloudDarkness;
  uniform float uRainAmount;
  uniform float uSnowAmount;
  uniform float uStormAmount;
  uniform float uWinterChill;
  uniform float uLocalLightning;
  uniform float uGlobalLightning;

  void main() {
    if (uTexLoaded < 0.5 || uOpacity <= 0.005) discard;

    vec2 baseUv = vec2(uFlipX > 0.5 ? (1.0 - vUv.x) : vUv.x, vUv.y);

    // Subtle organic slow breathing curl along wispy edges (keeps core photographic detail crisp!)
    vec2 centered = baseUv - 0.5;
    float edgeMask = smoothstep(0.10, 0.45, length(centered * vec2(1.4, 2.0)));
    vec2 breathOffset = vec2(
      sin(baseUv.y * 7.5 + uTime * 0.24 + uSeed) * 0.0055 + cos(baseUv.x * 5.2 - uTime * 0.18 + uSeed * 1.7) * 0.0035,
      cos(baseUv.x * 6.8 + uTime * 0.20 + uSeed * 1.3) * 0.0045
    ) * edgeMask;
    vec2 uvW = clamp(baseUv + breathOffset, 0.002, 0.998);

    vec4 s = texture2D(uTex, uvW);
    float alpha = s.a * uOpacity;
    if (alpha <= 0.004) discard;

    float relief = s.r;  // Un-premultiplied photographic cauliflower shading
    float thick  = s.g;  // Optical thickness
    float hNorm  = s.b;  // Cloud vertical profile (0 = flat condensation base, 1 = sunlit crown)

    // Real-time directional Sun / Moon self-shadowing across the photographic cumulus volume
    float sunSignX = (uSunSide - 0.5) * 2.0;
    vec2 sunDir2D = normalize(vec2(
      (uFlipX > 0.5 ? -sunSignX : sunSignX) * 0.85,
      0.52 + clamp(uSunElevation, 0.0, 1.0) * 0.55
    ));

    float occNear = texture2D(uTex, clamp(uvW + sunDir2D * 0.026, 0.002, 0.998)).g;
    float occFar  = texture2D(uTex, clamp(uvW + sunDir2D * 0.068, 0.002, 0.998)).g;
    float occOpp  = texture2D(uTex, clamp(uvW - sunDir2D * 0.024, 0.002, 0.998)).g;

    float sunOptDepth = (occNear * 0.62 + occFar * 0.38) * mix(1.05, 1.75, uCloudDarkness);
    float beerLight = mix(exp(-sunOptDepth * 1.25), exp(-sunOptDepth * 0.35), 0.52);
    // Crisp photographic micro-ridge catch facing the live sun
    float microCatch = clamp((thick - occNear) * 1.45 + (occOpp - thick) * 0.35, -0.22, 0.28);

    // Combine real photographic internal relief with live sun transmittance & vertical dome gradient
    float litFactor = clamp(
      relief * 0.68 + beerLight * 0.26 + hNorm * 0.14 + microCatch * 0.45 - 0.05,
      0.0,
      1.0
    );

    // Time-of-day photographic cloud palettes (true perceptual sRGB)
    float dayBlend = smoothstep(0.02, 0.88, uDaylight);
    float nightWeight = 1.0 - smoothstep(0.04, 0.72, uDaylight);

    vec3 dayBright   = vec3(1.00, 0.996, 0.988);
    vec3 dayMid      = vec3(0.86, 0.91, 0.97);
    vec3 dayShadow   = vec3(0.56, 0.67, 0.81);

    vec3 goldBright  = vec3(1.00, 0.82, 0.56);
    vec3 goldMid     = vec3(0.92, 0.63, 0.55);
    vec3 goldShadow  = vec3(0.39, 0.30, 0.47);

    vec3 nightBright = vec3(0.38, 0.50, 0.70);
    vec3 nightMid    = vec3(0.18, 0.26, 0.41);
    vec3 nightShadow = vec3(0.055, 0.088, 0.165);

    vec3 brightCol = mix(nightBright, dayBright, dayBlend);
    vec3 midCol    = mix(nightMid,    dayMid,    dayBlend);
    vec3 shadowCol = mix(nightShadow, dayShadow, dayBlend);

    float goldW = uGoldenHour * (0.38 + 0.58 * uDaylight);
    brightCol = mix(brightCol, goldBright, goldW);
    midCol    = mix(midCol,    goldMid,    goldW);
    shadowCol = mix(shadowCol, goldShadow, goldW);

    // Overcast, rain & storm darkening (deep moody slate-blue bellies, soft photographic highlights)
    float wetGloom = clamp(uCloudDarkness * 0.92 + uRainAmount * 0.32, 0.0, 1.0);
    vec3 rainBright = mix(vec3(0.82, 0.86, 0.91), vec3(0.46, 0.52, 0.62), uStormAmount) * mix(0.34, 1.0, dayBlend);
    vec3 rainMid    = mix(vec3(0.56, 0.62, 0.70), vec3(0.25, 0.31, 0.40), uStormAmount) * mix(0.32, 1.0, dayBlend);
    vec3 rainShadow = mix(vec3(0.27, 0.33, 0.42), vec3(0.10, 0.14, 0.22), uStormAmount) * mix(0.28, 1.0, dayBlend);

    brightCol = mix(brightCol, rainBright, wetGloom * 0.88);
    midCol    = mix(midCol,    rainMid,    wetGloom * 0.90);
    shadowCol = mix(shadowCol, rainShadow, clamp(wetGloom * 0.96, 0.0, 0.95));

    // Crisp cool winter alabaster & steel-blue clouds on chilly winter days (untouched during snowfall)
    if (uWinterChill > 0.05 && uSnowAmount < 0.95) {
      float chillCloudW = uWinterChill * (1.0 - uSnowAmount * 0.70) * (1.0 - uGoldenHour * 0.45);
      vec3 chillBright = vec3(0.95, 0.975, 1.00) * mix(0.38, 1.0, dayBlend);
      vec3 chillMid    = vec3(0.76, 0.83, 0.92) * mix(0.34, 1.0, dayBlend);
      vec3 chillShadow = vec3(0.46, 0.56, 0.72) * mix(0.30, 1.0, dayBlend);
      brightCol = mix(brightCol, chillBright, chillCloudW * 0.36);
      midCol    = mix(midCol,    chillMid,    chillCloudW * 0.34);
      shadowCol = mix(shadowCol, chillShadow, chillCloudW * 0.38);
    }

    // Luminous pale-silver winter snow clouds
    if (uSnowAmount > 0.04) {
      vec3 snowBright = vec3(0.96, 0.98, 1.00) * mix(0.42, 1.0, dayBlend);
      vec3 snowShadow = vec3(0.60, 0.68, 0.80) * mix(0.34, 1.0, dayBlend);
      brightCol = mix(brightCol, snowBright, uSnowAmount * 0.55);
      shadowCol = mix(shadowCol, snowShadow, uSnowAmount * 0.45);
    }

    // 3-stop photographic tone ramp (deep shaded belly -> soft ambient midtone -> bright sunlit cauliflower peak)
    vec3 col = litFactor < 0.52
      ? mix(shadowCol, midCol, smoothstep(0.06, 0.52, litFactor))
      : mix(midCol, brightCol, smoothstep(0.48, 0.94, litFactor));

    // Subtle rain-heavy flat belly darkening underneath rain & storm clouds
    float bellyMask = (1.0 - smoothstep(0.08, 0.54, hNorm)) * smoothstep(0.18, 0.75, thick);
    col *= (1.0 - bellyMask * (uRainAmount * 0.18 + uStormAmount * 0.22));

    // Sunlit silver-lining backlit glow along feathery translucent edges near the Sun
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 sunPos = vec2(
      clamp(uSunSide + uParallax.x * 0.025, 0.12, 0.88),
      0.72 + clamp(uSunElevation, -0.15, 0.95) * 0.16 + uParallax.y * 0.015
    );
    float sunDist = length((vScreenUv - sunPos) * vec2(aspect, 1.0));
    float wispRim = smoothstep(0.85, 0.12, thick) * smoothstep(0.03, 0.35, s.a);
    float silverLining = exp(-sunDist * 3.0) * (0.28 + 0.72 * wispRim) * dayBlend * (1.0 - uStormAmount * 0.75);
    col += mix(vec3(1.0, 0.98, 0.92), vec3(1.0, 0.76, 0.44), uGoldenHour) * silverLining * 0.34;

    // Subtle warm tungsten campus bounce light softly illuminating cloud undersides at night
    if (nightWeight > 0.04) {
      float overCampus = exp(-dot(vWorldPos.xy - vec2(0.0, 0.85), vWorldPos.xy - vec2(0.0, 0.85)) * 0.25);
      float underGlow = (1.0 - smoothstep(0.05, 0.60, hNorm)) * smoothstep(0.10, 0.70, s.a);
      col += vec3(0.22, 0.14, 0.06) * overCampus * underGlow * nightWeight * (1.0 - uStormAmount * 0.45);
    }

    // Internal thunderstorm sheet-lightning scattering (brightest inside the exact striking storm cloud!)
    float boltEnergy = max(uLocalLightning, uGlobalLightning * 0.32);
    if (boltEnergy > 0.005) {
      float corePocket = smoothstep(0.15, 0.88, thick) * (1.0 - hNorm * 0.45);
      col += vec3(0.74, 0.89, 1.0) * boltEnergy * (0.35 + 0.95 * corePocket);
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 0.95));
  }
`;

// ============================================================================
// 2. VOLUMETRIC DRIFTING VALLEY FOG BANKS (CURLS AROUND WOODED SLOPES)
// ============================================================================
const VALLEY_MIST_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uDaylight;
  uniform float uGoldenHour;
  uniform float uWinterChill;
  uniform float uSeed;

  const mat2 ROT = mat2(0.80, -0.60, 0.60, 0.80);

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm3(vec2 p) {
    float v = 0.56 * vnoise(p);
    p = ROT * p * 2.02 + vec2(11.3, 6.7);
    v += 0.29 * vnoise(p);
    p = ROT * p * 2.02 + vec2(11.3, 6.7);
    v += 0.15 * vnoise(p);
    return v;
  }

  void main() {
    if (uOpacity < 0.01) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float radial = smoothstep(1.0, 0.20, length(p * vec2(1.0, 1.28)));
    if (radial < 0.01) discard;

    vec2 q = p * vec2(1.9, 2.7) + vec2(uSeed * 7.3 - uTime * 0.08, uSeed * 2.9);
    float wisp = fbm3(q + vec2(fbm3(q * 0.72 + uTime * 0.03) * 0.52, 0.0));
    float alpha = smoothstep(0.26, 0.78, wisp) * radial * uOpacity * 0.68;
    if (alpha < 0.008) discard;

    vec3 mistCol = mix(vec3(0.20, 0.28, 0.42), vec3(0.90, 0.94, 0.98), uDaylight);
    vec3 coldMist = mix(vec3(0.22, 0.32, 0.49), vec3(0.84, 0.92, 0.99), uDaylight);
    mistCol = mix(mistCol, coldMist, uWinterChill * 0.65);
    mistCol = mix(mistCol, vec3(0.97, 0.80, 0.62), uGoldenHour * (0.45 + 0.45 * uDaylight));
    gl_FragColor = vec4(mistCol, alpha);
  }
`;

// ============================================================================
// 3. GLOWING VOLUMETRIC FORKED LIGHTNING RIBBON SHADER (Core + Electric Halo)
// ============================================================================
const LIGHTNING_RIBBON_VERTEX_SHADER = /* glsl */ `
  attribute float aEdge;
  attribute float aBranch;
  varying float vEdge;
  varying float vBranch;

  void main() {
    vEdge = aEdge;
    vBranch = aBranch;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LIGHTNING_RIBBON_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uIntensity;
  varying float vEdge;
  varying float vBranch;

  void main() {
    if (uIntensity <= 0.005) discard;
    float d = abs(vEdge * 2.0 - 1.0);
    float core = exp(-d * d * 18.0);
    float halo = exp(-d * d * 3.2) * 0.65;
    vec3 col = mix(vec3(0.55, 0.82, 1.0), vec3(1.0, 0.99, 1.0), core);
    float alpha = (core + halo) * uIntensity * vBranch;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(col * (1.0 + core * 0.6), clamp(alpha, 0.0, 1.0));
  }
`;

// ---- SOFT BOKEH CRYSTALLINE SNOWFLAKE SHADER ----
const SNOW_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;
  uniform float uPixelRatio;

  void main() {
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (19.5 / max(1.0, -mvPos.z)), 2.2, 14.0);
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;
    float soft = smoothstep(0.5, 0.06, r);
    float core = smoothstep(0.22, 0.0, r) * 0.42;
    float a = (soft * 0.86 + core) * vAlpha * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

// ---- CRISP TAPERED RAIN STREAK SHADER ----
const RAIN_VERTEX_SHADER = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAIN_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;
    gl_FragColor = vec4(uColor, clamp(vAlpha * uOpacity, 0.0, 0.92));
  }
`;

// ---- WET SURFACE RAINDROP SPLASH RIPPLE SHADER ----
const SPLASH_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aProgress;
  varying float vProgress;
  uniform float uPixelRatio;

  void main() {
    vProgress = aProgress;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * (0.50 + aProgress * 1.25) * uPixelRatio * (17.5 / max(1.0, -mvPos.z)), 3.5, 20.0);
  }
`;

const SPLASH_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vProgress;

  void main() {
    if (vProgress <= 0.001 || vProgress >= 0.999) discard;
    vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, 4.0);
    float r = length(p);
    float ringR = 0.24 + vProgress * 0.66;
    float ring = exp(-pow((r - ringR) * 7.8, 2.0));
    float fade = sin(vProgress * 3.14159265) * (1.0 - vProgress * 0.45);
    float a = ring * fade * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

// ---- SEASONAL DRIFTING AUTUMN LEAVES & SPRING BLOSSOM PETALS SHADER ----
const SEASONAL_MOTE_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  attribute float aAngle;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vAngle;
  uniform float uPixelRatio;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vAngle = aAngle;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (18.5 / max(1.0, -mvPos.z)), 2.5, 11.0);
  }
`;

const SEASONAL_MOTE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  uniform float uWinterMode;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vAngle;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 p = gl_PointCoord - 0.5;
    if (uWinterMode > 0.5) {
      // Delicate soft circular cold-air frost / diamond-dust ice crystal mote
      float r = length(p);
      if (r > 0.5) discard;
      float halo = smoothstep(0.5, 0.08, r) * 0.62;
      float core = smoothstep(0.20, 0.0, r) * 0.58;
      gl_FragColor = vec4(vColor, (halo + core) * vAlpha * uOpacity);
      return;
    }
    float c = cos(vAngle);
    float s = sin(vAngle);
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    float d = length(vec2(rp.x * 2.1, rp.y * 3.6));
    if (d > 1.0) discard;
    float mask = smoothstep(1.0, 0.35, d);
    gl_FragColor = vec4(vColor, mask * vAlpha * uOpacity);
  }
`;

export function createSkyAtmosphereMaterial(isSoftwareGl = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uTime: { value: 0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uWindOffset: { value: new THREE.Vector2(0, 0) },
      uStepCount: { value: isSoftwareGl ? 10.0 : 16.0 },
      uDaylight: { value: 1 },
      uGoldenHour: { value: 0 },
      uSunSide: { value: 0.35 },
      uSunElevation: { value: 0.72 },
      uCloudCoverage: { value: 0.25 },
      uCloudDarkness: { value: 0.05 },
      uRainAmount: { value: 0 },
      uSnowAmount: { value: 0 },
      uFogAmount: { value: 0 },
      uStormAmount: { value: 0 },
      uLightning: { value: 0 },
      uLightningPos: { value: new THREE.Vector2(0.5, 0.76) },
      uSeason: { value: new THREE.Vector4(0, 1, 0, 0) },
      uWinterChill: { value: 0 },
      uRainbowStrength: { value: 0 },
    },
    vertexShader: FULLSCREEN_VERTEX_SHADER,
    fragmentShader: SKY_ATMOSPHERE_FRAGMENT_SHADER,
    depthWrite: false,
    depthTest: false,
  });
}

export function createCampusWeatherFxMaterial(): THREE.ShaderMaterial {
  const cloudPosRad = Array.from({ length: MAX_ROAMING_CLOUDS }, () => new THREE.Vector4(0, 1.1, 0, 0.6));
  const cloudShape = Array.from({ length: MAX_ROAMING_CLOUDS }, () => new THREE.Vector4(0.3, 0.45, 0, 1));

  return new THREE.ShaderMaterial({
    uniforms: {
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uTime: { value: 0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uWindOffset: { value: new THREE.Vector2(0, 0) },
      uCamPos: { value: new THREE.Vector3(0, 0, 7.25) },
      uCamRight: { value: new THREE.Vector3(1, 0, 0) },
      uCamUp: { value: new THREE.Vector3(0, 1, 0) },
      uCamForward: { value: new THREE.Vector3(0, 0, -1) },
      uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(18)) },
      uCloudPosRad: { value: cloudPosRad },
      uCloudShape: { value: cloudShape },
      uDaylight: { value: 1 },
      uGoldenHour: { value: 0 },
      uSunSide: { value: 0.35 },
      uSunElevation: { value: 0.72 },
      uSunRayStrength: { value: 0.4 },
      uRainAmount: { value: 0 },
      uFogAmount: { value: 0 },
      uStormAmount: { value: 0 },
      uWindTilt: { value: 0.12 },
    },
    vertexShader: FULLSCREEN_VERTEX_SHADER,
    fragmentShader: CAMPUS_WEATHER_FX_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

export function createPhotorealCloudMaterial(
  placeholderTex: THREE.Texture,
  seed: number,
  flipX: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: placeholderTex },
      uTexLoaded: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: seed },
      uFlipX: { value: flipX ? 1.0 : 0.0 },
      uOpacity: { value: 0 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uDaylight: { value: 1 },
      uGoldenHour: { value: 0 },
      uSunSide: { value: 0.35 },
      uSunElevation: { value: 0.72 },
      uCloudDarkness: { value: 0.05 },
      uRainAmount: { value: 0 },
      uSnowAmount: { value: 0 },
      uStormAmount: { value: 0 },
      uWinterChill: { value: 0 },
      uLocalLightning: { value: 0 },
      uGlobalLightning: { value: 0 },
    },
    vertexShader: PHOTOREAL_CLOUD_VERTEX_SHADER,
    fragmentShader: PHOTOREAL_CLOUD_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

export function createLightningRibbonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: 0 },
    },
    vertexShader: LIGHTNING_RIBBON_VERTEX_SHADER,
    fragmentShader: LIGHTNING_RIBBON_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    depthTest: false,
  });
}

export function createValleyMistMaterial(seed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uDaylight: { value: 1 },
      uGoldenHour: { value: 0 },
      uWinterChill: { value: 0 },
      uSeed: { value: seed },
    },
    vertexShader: BILLBOARD_VERTEX_SHADER,
    fragmentShader: VALLEY_MIST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

export function createSnowParticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0.95, 0.97, 1.0) },
      uPixelRatio: { value: 1 },
    },
    vertexShader: SNOW_VERTEX_SHADER,
    fragmentShader: SNOW_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

export function createRainStreakMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0.84, 0.92, 1.0) },
    },
    vertexShader: RAIN_VERTEX_SHADER,
    fragmentShader: RAIN_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

export function createSplashRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0.88, 0.95, 1.0) },
      uPixelRatio: { value: 1 },
    },
    vertexShader: SPLASH_VERTEX_SHADER,
    fragmentShader: SPLASH_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

export function createSeasonalMoteMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uWinterMode: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: SEASONAL_MOTE_VERTEX_SHADER,
    fragmentShader: SEASONAL_MOTE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}

// ---- REALISTIC SOARING SKY BIRD FLOCK SHADER (Wingbeat + Glide Silhouette) ----
const BIRD_FLOCK_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute float aBank;
  varying float vAlpha;
  varying float vPhase;
  varying float vBank;
  uniform float uPixelRatio;

  void main() {
    vAlpha = aAlpha;
    vPhase = aPhase;
    vBank = aBank;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (22.0 / max(1.0, -mvPos.z)), 5.5, 19.0);
  }
`;

const BIRD_FLOCK_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying float vAlpha;
  varying float vPhase;
  varying float vBank;

  void main() {
    if (vAlpha <= 0.005 || uOpacity <= 0.005) discard;
    vec2 p = gl_PointCoord - 0.5;

    // Gentle perspective banking roll
    float c = cos(vBank);
    float s = sin(vBank);
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);

    // Organic cycle: 3-4 smooth wingbeats followed by a calm soaring thermal glide
    float cycle = mod(uTime * 0.65 + vPhase * 1.7, 6.28318);
    float glideWindow = smoothstep(3.4, 4.1, cycle) * (1.0 - smoothstep(5.6, 6.15, cycle));
    float flap = sin(uTime * 5.6 + vPhase * 6.28318);
    float wingBend = mix(flap * 0.24, 0.09, glideWindow);

    float ax = abs(rp.x);
    if (ax > 0.46) discard;

    // Graceful curved gull/swift gull-wing profile (arched inner arm + tapered wingtip)
    float span = ax / 0.45;
    float wingY = -0.02 + sin(span * 1.5707) * wingBend - pow(span, 2.2) * 0.14;
    float thickness = mix(0.056, 0.012, pow(span, 1.15));
    float distWing = abs(rp.y - wingY);
    float wingMask = smoothstep(thickness + 0.024, thickness * 0.42, distWing) * smoothstep(0.46, 0.36, ax);

    // Subtle streamlined body/chest center
    float bodyDist = length(vec2(rp.x * 7.2, (rp.y + 0.015) * 11.5));
    float bodyMask = smoothstep(1.0, 0.25, bodyDist);

    float mask = clamp(max(wingMask, bodyMask), 0.0, 1.0);
    if (mask <= 0.01) discard;
    gl_FragColor = vec4(uColor, mask * vAlpha * uOpacity);
  }
`;

export function createBirdFlockMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0.12, 0.16, 0.24) },
      uPixelRatio: { value: 1 },
    },
    vertexShader: BIRD_FLOCK_VERTEX_SHADER,
    fragmentShader: BIRD_FLOCK_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}
