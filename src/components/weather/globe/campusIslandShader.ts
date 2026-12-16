import * as THREE from 'three';
import { MAX_ROAMING_CLOUDS } from './atmosphereShaders';

/**
 * Custom GLSL ShaderMaterial for the 4K Floating Circular Kilis 7 Aralık Üniversitesi Campus Island.
 *
 * Works in true perceptual sRGB space using pre-extracted exterior-BFS flood-fill RGBA texture
 * (zero alpha holes in dark tree shadows/cliffs, zero gamma crush, zero dark halo).
 */

export const CAMPUS_ISLAND_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec2 vScreenUv;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vec4 clipPos = projectionMatrix * viewMatrix * worldPosition;
    gl_Position = clipPos;
    vScreenUv = (clipPos.xy / max(0.0001, clipPos.w)) * 0.5 + 0.5;
  }
`;

export const CAMPUS_ISLAND_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform float uTexLoaded;
  uniform float uTime;

  // Atmospheric & astronomical uniforms
  uniform float uDaylight;       // 0 = night, 1 = midday
  uniform float uGoldenHour;     // 0..1 dawn/sunset warmth
  uniform vec3 uSunDir;          // normalized sun direction in world space
  uniform vec3 uSkyTint;         // ambient sky tint for subtle far-horizon integration
  uniform vec2 uWindOffset;
  uniform float uWindStrength;   // 0..1 normalized wind speed for organic tree canopy sway
  uniform float uCloudCoverage;
  uniform float uCloudDensity;
  uniform float uCloudDarkness;
  uniform float uSunSide;
  uniform float uAspect;
  uniform vec2 uParallax;
  uniform float uRainAmount;
  uniform float uSnowAmount;
  uniform float uFogAmount;
  uniform float uLightning;
  uniform vec2 uLightningUv;
  uniform vec4 uSeason;          // x=spring, y=summer, z=autumn, w=winter
  uniform float uWinterChill;    // 0..1 cold-weather frost & crisp winter intensity
  uniform vec4 uCloudPosRad[${MAX_ROAMING_CLOUDS}];
  uniform vec4 uCloudShape[${MAX_ROAMING_CLOUDS}];

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec2 vScreenUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p = rot * p * 2.04 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  // Accurate RGB -> HSV for selective foliage/building/meadow segmentation
  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-5;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
  }

  float softPool(vec2 uv, vec2 center, vec2 radii) {
    vec2 d = (uv - center) / radii;
    return exp(-dot(d, d));
  }

  const mat2 CLOUD_ROT = mat2(0.80, -0.60, 0.60, 0.80);

  float vnoiseQuintic(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmCloud3(vec2 p) {
    float v = 0.56 * vnoiseQuintic(p);
    p = CLOUD_ROT * p + vec2(17.13, 9.71);
    v += 0.29 * vnoiseQuintic(p * 2.02);
    p = CLOUD_ROT * p + vec2(17.13, 9.71);
    v += 0.15 * vnoiseQuintic(p * 4.04);
    return v;
  }

  float sampleCloudOptical(vec2 p, float coverage, float timeDrift) {
    float shape = fbmCloud3(p * 0.92 + vec2(timeDrift * 0.04, -timeDrift * 0.03));
    float threshold = mix(0.80, 0.28, clamp(coverage, 0.0, 1.0));
    return smoothstep(threshold - 0.10, threshold + 0.30, shape);
  }

  // Fast vegetation check for strict interior tree-sway masking (never bleeds into buildings or cliffs)
  float foliageConfidence(vec3 c) {
    vec3 h = rgb2hsv(c);
    float greenH = smoothstep(0.140, 0.195, h.x) * (1.0 - smoothstep(0.39, 0.46, h.x));
    return greenH * smoothstep(0.14, 0.28, h.y) * smoothstep(0.06, 0.16, h.z);
  }

  void main() {
    if (uTexLoaded < 0.5) {
      discard;
    }

    vec4 baseProbe = texture2D(uTex, vUv);
    float alpha = baseProbe.a;
    if (alpha < 0.015) {
      discard;
    }

    vec2 plateauRel = (vUv - vec2(0.50, 0.545)) / vec2(0.455, 0.315);
    float plateauDist = length(plateauRel);
    float cliffZone = smoothstep(0.32, 0.16, vUv.y) * smoothstep(0.58, 0.98, plateauDist);
    float topSurfaceMask = 1.0 - cliffZone;

    // -------------------------------------------------------------------------
    // 0. WIND-RESPONSIVE LIVING TREE CANOPY SWAY (Buildings & cliffs stay 100% locked!)
    // Erodes inward from building edges by requiring center + diagonal neighbors to be foliage.
    // -------------------------------------------------------------------------
    vec2 sampleUv = vUv;
    float swayWave = 0.0;
    float strictTreeMask = 0.0;
    float cGreen = foliageConfidence(clamp(baseProbe.rgb, 0.0, 1.0));
    if (cGreen > 0.08 && alpha > 0.90 && topSurfaceMask > 0.55) {
      vec3 nA = texture2D(uTex, clamp(vUv + vec2(0.0036, 0.0036), 0.001, 0.999)).rgb;
      vec3 nB = texture2D(uTex, clamp(vUv - vec2(0.0036, 0.0036), 0.001, 0.999)).rgb;
      strictTreeMask = cGreen * min(foliageConfidence(nA), foliageConfidence(nB))
                     * smoothstep(0.55, 0.92, topSurfaceMask)
                     * smoothstep(0.90, 0.99, alpha);
      if (strictTreeMask > 0.02) {
        float windAmt = clamp(uWindStrength, 0.0, 1.0);
        float gustSpeed = 1.45 + windAmt * 2.85;
        // Traveling gust envelope sweeping across the campus olive groves
        float gustEnvelope = 0.65 + 0.35 * sin(vUv.x * 9.5 + vUv.y * 6.5 - uTime * (0.75 + windAmt * 1.1));
        float phase = vUv.x * 62.0 + vUv.y * 46.0 - uTime * gustSpeed;
        float swayX = sin(phase) * 0.68 + sin(phase * 1.82 + 1.4) * 0.32;
        float swayY = cos(phase * 0.91 + 0.8) * 0.52;
        float amp = (0.00048 + windAmt * 0.00118) * strictTreeMask * gustEnvelope;
        sampleUv = clamp(vUv + vec2(swayX, swayY * 0.58) * amp, 0.001, 0.999);
        swayWave = swayX * gustEnvelope * strictTreeMask;
      }
    }

    vec3 baseCol = clamp(texture2D(uTex, sampleUv).rgb, 0.0, 1.0);

    // Subtle crisp relief normal from luminance gradient
    vec2 texel = vec2(0.0018, 0.0032);
    float lR = dot(texture2D(uTex, clamp(sampleUv + vec2(texel.x, 0.0), 0.001, 0.999)).rgb, vec3(0.299, 0.587, 0.114));
    float lL = dot(texture2D(uTex, clamp(sampleUv - vec2(texel.x, 0.0), 0.001, 0.999)).rgb, vec3(0.299, 0.587, 0.114));
    float lU = dot(texture2D(uTex, clamp(sampleUv + vec2(0.0, texel.y), 0.001, 0.999)).rgb, vec3(0.299, 0.587, 0.114));
    float lD = dot(texture2D(uTex, clamp(sampleUv - vec2(0.0, texel.y), 0.001, 0.999)).rgb, vec3(0.299, 0.587, 0.114));
    vec3 reliefN = normalize(vec3((lL - lR) * 1.45, 1.0, (lD - lU) * 1.45));

    // Perceptual HSV material classification
    vec3 hsv = rgb2hsv(baseCol);
    float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));

    // Clean vegetation segmentation: green hues [0.14..0.46], preserves buildings & red entrance arch
    float isGreenHue = smoothstep(0.135, 0.195, hsv.x) * (1.0 - smoothstep(0.40, 0.48, hsv.x));
    float vegMask = isGreenHue * smoothstep(0.12, 0.28, hsv.y) * smoothstep(0.06, 0.18, hsv.z) * topSurfaceMask;

    float meadowMask = vegMask * smoothstep(0.24, 0.48, luma) * (1.0 - smoothstep(0.24, 0.34, hsv.x));
    float canopyMask = clamp(vegMask - meadowMask * 0.55, 0.0, 1.0);

    float plazaDist = length((vUv - vec2(0.565, 0.625)) * vec2(2.3, 3.2));
    float irrigatedCore = exp(-plazaDist * plazaDist * 0.72);
    float outerHillsMask = 1.0 - irrigatedCore * 0.78;

    float builtMask = (1.0 - vegMask * 0.94) * topSurfaceMask;
    float flatRoadMask = builtMask * (1.0 - smoothstep(0.12, 0.28, hsv.y)) * smoothstep(0.22, 0.76, luma);

    // =========================================================================
    // 1. PHOTOGRAPHIC FOUR-SEASON BOTANICAL & MICROCLIMATE TRANSFORMATION
    // =========================================================================
    vec3 col = baseCol;

    // SPRING: Lush fresh emerald foliage + delicate blooming almond/cherry tree crowns
    if (uSeason.x > 0.01) {
      vec3 springGreen = vec3(col.r * 0.88, min(1.0, col.g * 1.15 + 0.022), col.b * 0.87);
      vec3 springCol = mix(col, springGreen, vegMask * 0.62);

      float bloomField = fbm(vUv * 26.0 + vec2(3.7, 8.1));
      float bloomSub = valueNoise(vUv * 54.0 + vec2(1.2, 4.9));
      float blossomCrown = smoothstep(0.61, 0.77, bloomField * 0.74 + bloomSub * 0.26)
                         * canopyMask * smoothstep(0.14, 0.42, luma) * outerHillsMask;
      vec3 blossomTint = mix(vec3(0.97, 0.92, 0.94), vec3(0.96, 0.78, 0.85), smoothstep(0.42, 0.75, bloomSub));
      vec3 blossomLit = blossomTint * (0.66 + 0.50 * smoothstep(0.12, 0.48, luma));
      springCol = mix(springCol, blossomLit, blossomCrown * 0.58);

      springCol *= vec3(0.99, 1.01, 1.01);
      col = mix(col, springCol, uSeason.x);
    }

    // SUMMER: Sun-drenched Mediterranean golden hillside grasses & warm olive canopies
    if (uSeason.y > 0.01) {
      float dryField = smoothstep(0.32, 0.72, fbm(vUv * 12.0 + vec2(2.4, 5.8)));
      vec3 strawGold = vec3(min(1.0, luma * 1.30 + 0.045), luma * 1.07 + 0.01, luma * 0.52);
      vec3 deepOlive = vec3(min(1.0, col.r * 1.09 + 0.01), col.g * 0.98, col.b * 0.79);

      vec3 summerCol = mix(col, deepOlive, canopyMask * 0.52);
      summerCol = mix(summerCol, strawGold, meadowMask * outerHillsMask * (0.48 + 0.52 * dryField) * 0.70);
      summerCol *= vec3(1.04, 1.02, 0.94);
      col = mix(col, summerCol, uSeason.y);
    }

    // AUTUMN: Rich honey-gold, burnt-amber, copper & crimson deciduous trees + preserved evergreens
    if (uSeason.z > 0.01) {
      float zoneA = fbm(vUv * 11.0 + vec2(4.1, 2.3));
      float zoneB = fbm(vUv * 22.0 + vec2(9.6, 7.2));
      float treeVar = clamp(zoneA * 0.65 + zoneB * 0.35, 0.0, 1.0);

      vec3 honeyGold  = vec3(min(1.0, luma * 1.46 + 0.050), luma * 1.01 + 0.01, luma * 0.24);
      vec3 burntAmber = vec3(min(1.0, luma * 1.40 + 0.045), luma * 0.74, luma * 0.20);
      vec3 crimsonMap = vec3(min(1.0, luma * 1.22 + 0.040), luma * 0.42, luma * 0.20);
      vec3 evergreen  = vec3(col.r * 0.86, col.g * 0.88, col.b * 0.78);

      vec3 decidCol = mix(honeyGold, burntAmber, smoothstep(0.30, 0.62, treeVar));
      decidCol = mix(decidCol, crimsonMap, smoothstep(0.62, 0.84, zoneB) * 0.70);

      float isDeciduous = smoothstep(0.24, 0.48, zoneA * 0.8 + zoneB * 0.2);
      vec3 canopyAutumn = mix(evergreen, decidCol, isDeciduous);
      vec3 autumnGrass = vec3(min(1.0, luma * 1.22 + 0.025), luma * 0.94, luma * 0.46);

      vec3 autumnCol = mix(col, canopyAutumn, canopyMask * 0.86);
      autumnCol = mix(autumnCol, autumnGrass, meadowMask * 0.66);
      autumnCol *= vec3(1.04, 0.98, 0.90);
      col = mix(col, autumnCol, uSeason.z);
    }

    // WINTER: Realistic cold-season dormant landscape, crisp morning hoarfrost (kırağı),
    // sheltered hillside frost patches & frosty alpine air (intensifies with cold weather;
    // gracefully yields to Section 2 when actively snowing so snowfall visuals stay untouched).
    if (uSeason.w > 0.01 || uWinterChill > 0.04) {
      float winterWeight = clamp(max(uSeason.w, uWinterChill * 0.65), 0.0, 1.0);
      // Dynamic cold intensity: 0 = mild winter day, 1 = freezing/coldest winter (preserves peak look)
      float chill = clamp(uWinterChill, 0.0, 1.0);
      float dormancyW = mix(0.28, 1.0, smoothstep(0.0, 0.92, chill));
      float frostGate = smoothstep(0.32, 0.96, chill);
      float nonSnowYield = 1.0 - smoothstep(0.05, 0.52, uSnowAmount) * 0.82;

      // Multi-scale normalized frost & dormant vegetation variation
      vec2 frostUv = CLOUD_ROT * (vUv * vec2(1.0, 1.30));
      float winterPatch = clamp((fbm(vUv * 13.0 + vec2(6.2, 3.1)) - 0.28) / 0.36, 0.0, 1.0);
      float frostMacro  = clamp((fbm(frostUv * 11.0 + vec2(1.9, 7.4)) - 0.28) / 0.36, 0.0, 1.0);
      float frostFine   = clamp((fbm(vUv * 36.0 + vec2(4.3, 8.2)) - 0.28) / 0.36, 0.0, 1.0);
      float rimeCrystal = valueNoise(vUv * 175.0 + vec2(2.6, 5.1));

      // 1) Dormant winter trees: mild winter keeps muted cool evergreens; deep cold shifts to weathered silver-taupe crowns
      vec3 dormantBranch  = vec3(luma * 0.78 + 0.032, luma * 0.76 + 0.030, luma * 0.77 + 0.042);
      vec3 coldPine       = vec3(col.r * 0.68, col.g * 0.78, col.b * 0.87);
      vec3 mildWinterTree = vec3(col.r * 0.84, col.g * 0.88, col.b * 0.91);
      vec3 peakWinterTree = mix(coldPine, dormantBranch, smoothstep(0.24, 0.68, winterPatch));
      vec3 winterTree     = mix(mildWinterTree, peakWinterTree, smoothstep(0.08, 0.88, chill));

      // 2) Dormant winter lawns & hillside grass: softly muted winter sage on mild days -> frosty pale dormant grass when freezing
      vec3 mildWinterGrass = vec3(col.r * 0.88, col.g * 0.89, col.b * 0.87);
      vec3 winterGrass     = vec3(luma * 0.82 + 0.028, luma * 0.85 + 0.028, luma * 0.87 + 0.042);
      vec3 outerDormant    = vec3(luma * 0.80 + 0.036, luma * 0.79 + 0.034, luma * 0.78 + 0.046);
      vec3 peakWinterLawn  = mix(winterGrass, outerDormant, outerHillsMask * 0.55);
      vec3 winterLawnCol   = mix(mildWinterGrass, peakWinterLawn, smoothstep(0.08, 0.88, chill));

      vec3 winterCol = mix(col, winterTree, canopyMask * mix(0.38, 0.90, dormancyW));
      winterCol = mix(winterCol, winterLawnCol, meadowMask * mix(0.32, 0.84, dormancyW));

      // Protect vivid red/terracotta landmark accents (campus entrance arch) from washing out
      float redLandmark = clamp(
        (1.0 - smoothstep(0.05, 0.11, hsv.x) + smoothstep(0.88, 0.95, hsv.x))
        * smoothstep(0.22, 0.46, hsv.y),
        0.0,
        1.0
      );

      // 3) Crisp photographic hoarfrost / rime (kırağı): absent on mild winter days,
      // emerging progressively in cold air and peaking at freezing temperatures
      float upwardCatch = smoothstep(0.74, 0.94, reliefN.y);
      float coldField   = clamp(frostMacro * 0.58 + frostFine * 0.28 + rimeCrystal * 0.14, 0.0, 1.0);
      float wetSuppress = 1.0 - smoothstep(0.10, 0.75, uRainAmount) * 0.68;

      // Frosty silver-white rime on open winter grass & outer hillsides
      float lawnFrost = clamp(meadowMask * 1.10 + vegMask * smoothstep(0.15, 0.40, luma) * 0.55, 0.0, 1.0)
                      * smoothstep(0.32 - chill * 0.14, 0.80, coldField + outerHillsMask * 0.20)
                      * (0.24 + 0.26 * chill) * frostGate;

      // Delicate frosted crown tips on cold winter trees (dark icy evergreen shadows preserved)
      float crownFrost = canopyMask
                       * smoothstep(0.13, 0.38, luma)
                       * smoothstep(0.38 - chill * 0.12, 0.84, frostFine * 0.62 + rimeCrystal * 0.38)
                       * (0.18 + 0.22 * chill) * frostGate;

      // Thin frosty rime along upward-facing pale roofs, ledges & domes on genuinely cold/freezing days
      float roofRime = builtMask * upwardCatch
                     * smoothstep(0.42, 0.74, luma)
                     * (1.0 - redLandmark * 0.90)
                     * smoothstep(0.44 - chill * 0.14, 0.86, coldField)
                     * (0.14 + 0.22 * chill) * smoothstep(0.46, 0.96, chill);

      // Sheltered cold-weather residual frost patches clinging to high outer wooded hills when very cold
      float shelteredFrost = outerHillsMask * topSurfaceMask
                           * smoothstep(0.56 - chill * 0.16, 0.88, frostMacro * 0.72 + frostFine * 0.28)
                           * smoothstep(0.50, 0.95, chill) * 0.34;

      // Subtle frosty rim crust on the upper rocky island cliff ledge in cold weather
      float cliffFrost = cliffZone * smoothstep(0.19, 0.31, vUv.y)
                       * smoothstep(0.42 - chill * 0.10, 0.84, coldField)
                       * (0.14 + 0.22 * chill) * smoothstep(0.42, 0.96, chill);

      float totalFrost = clamp(
        max(max(lawnFrost, crownFrost), max(max(roofRime, shelteredFrost), cliffFrost))
        * wetSuppress * nonSnowYield,
        0.0,
        0.54
      );

      // Crystalline icy hoarfrost tint: pale glacier-blue in shadows, crisp frosty silver-white in sun
      float frostSun = clamp(dot(reliefN, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
      vec3 frostShadowCol = vec3(0.74, 0.83, 0.94);
      vec3 frostBrightCol = vec3(0.94, 0.97, 1.0);
      vec3 frostCol = mix(frostShadowCol, frostBrightCol, frostSun) * (0.88 + 0.14 * luma + (rimeCrystal - 0.5) * 0.08);
      // Crisp micro-glint on sunlit frozen grass/frost crystals
      frostCol += vec3(smoothstep(0.85, 0.98, rimeCrystal) * frostSun * uDaylight * 0.08 * chill);

      winterCol = mix(winterCol, clamp(frostCol, 0.0, 1.0), totalFrost);

      // Subtle chilled stone/asphalt cool winter sheen on damp roads & plaza
      float chilledStone = flatRoadMask * (1.0 - totalFrost * 1.4) * chill;
      winterCol = mix(winterCol, winterCol * vec3(0.90, 0.94, 1.01), chilledStone * 0.36);

      // Overall crisp winter air color grade (gently cool on mild days -> full alpine blue chill when freezing)
      float winterLuma = dot(winterCol, vec3(0.299, 0.587, 0.114));
      winterCol = mix(vec3(winterLuma), winterCol, mix(1.0, 0.86, chill * 0.65));
      winterCol *= mix(vec3(0.98, 0.992, 1.015), vec3(0.91, 0.96, 1.06), chill);

      col = mix(col, winterCol, winterWeight);
    }

    // =========================================================================
    // 2. REALISTIC PHOTOGRAPHIC SNOW ACCUMULATION & WIND-DRIFTED TEXTURES
    // Clearly visible, natural winter snow across hills, lawns, tree crowns,
    // rooftops & cliff ledges while keeping vertical facades, red entrance
    // arch, dark tree undersides & damp winter road tracks crisp and legible.
    // =========================================================================
    if (uSnowAmount > 0.02) {
      float snowIntensity = smoothstep(0.02, 0.82, uSnowAmount);

      // Wind-swept multi-scale snow drift fields (remapped from FBM [0.28..0.64] -> [0..1])
      vec2 windUv = CLOUD_ROT * (vUv * vec2(1.0, 1.35));
      float driftBroad  = clamp((fbm(windUv * 9.5 + vec2(2.8, 1.4)) - 0.28) / 0.36, 0.0, 1.0);
      float driftRidges = clamp((fbm(windUv * vec2(18.0, 32.0) + vec2(5.1, 3.2)) - 0.28) / 0.36, 0.0, 1.0);
      float clumpNoise  = clamp((fbm(vUv * 42.0 + vec2(7.3, 4.9)) - 0.28) / 0.36, 0.0, 1.0);
      float snowField   = clamp(driftBroad * 0.46 + driftRidges * 0.34 + clumpNoise * 0.20, 0.0, 1.0);

      // Fine granular crystalline powder texture for authentic photographic snow surface
      float grainFine = valueNoise(vUv * 145.0 + vec2(1.7, 3.3));
      float grainMicro = valueNoise(vUv * 275.0 + vec2(9.1, 4.7));
      float powderGrain = grainFine * 0.62 + grainMicro * 0.38;

      // Subtle 3D drift micro-normal for realistic sunlit snow crests vs cool blue drift hollows
      float dE = fbm((windUv + vec2(0.008, 0.0)) * vec2(18.0, 32.0) + vec2(5.1, 3.2));
      float dN = fbm((windUv + vec2(0.0, 0.008)) * vec2(18.0, 32.0) + vec2(5.1, 3.2));
      vec3 driftSlope = vec3((driftRidges * 0.36 + 0.28 - dE) * 2.2, 0.0, (driftRidges * 0.36 + 0.28 - dN) * 2.2);
      vec3 snowN = normalize(reliefN + driftSlope * 0.55);

      // Protect vivid red/terracotta accents (main campus entrance arch & warm brick trim)
      float isRedAccent = clamp(
        (1.0 - smoothstep(0.05, 0.11, hsv.x) + smoothstep(0.88, 0.95, hsv.x))
        * smoothstep(0.22, 0.46, hsv.y),
        0.0,
        1.0
      );

      // Distinguish upward-facing horizontal surfaces vs vertical building facades & shadows
      float upwardFlat = smoothstep(0.72, 0.93, reliefN.y);
      float crownHighlight = clamp(
        smoothstep(0.09, 0.32, luma) * 0.62 + smoothstep(-0.025, 0.060, luma - lD) * 0.52,
        0.0,
        1.0
      );

      // Distinguish damp medium-dark winter roads/plaza from bright pale rooftops & domes
      float winterRoadMask = builtMask
                           * (1.0 - smoothstep(0.09, 0.23, hsv.y))
                           * smoothstep(0.13, 0.27, luma)
                           * (1.0 - smoothstep(0.40, 0.54, luma));

      // 1) Open hillsides, grassy meadows & campus gardens: natural drifted snow blanket with organic peeks
      float lawnOpen = clamp(meadowMask * 1.15 + vegMask * smoothstep(0.14, 0.36, luma) * 0.72, 0.0, 1.0);
      float meadowSnow = lawnOpen
                       * smoothstep(0.14, 0.74, snowField * 0.78 + outerHillsMask * 0.26 + powderGrain * 0.12)
                       * mix(0.66, 0.80, outerHillsMask);

      // 2) Olive & pine tree canopies: crisp snow caps on upper sunlit crowns, deep evergreen undersides preserved
      float canopySnow = canopyMask
                       * crownHighlight
                       * smoothstep(0.18, 0.76, clumpNoise * 0.58 + driftBroad * 0.42)
                       * 0.68;

      // 3) Building rooftops & mosque domes: realistic drifted roof snow (vertical walls & red arch stay crisp)
      float roofCandidate = builtMask
                          * (1.0 - winterRoadMask * 0.82)
                          * smoothstep(0.36, 0.66, luma)
                          * upwardFlat
                          * (1.0 - isRedAccent * 0.88);
      float roofSnow = roofCandidate
                     * smoothstep(0.16, 0.72, snowField * 0.82 + 0.18)
                     * 0.72;

      // 4) Paved winter roads & central plaza: damp dark-slate cleared tracks with powdery snow edges/drifts
      float roadEdgeSnow = winterRoadMask
                         * smoothstep(0.46, 0.88, snowField * 0.78 + powderGrain * 0.24)
                         * 0.38;

      // Damp winter asphalt contrast on cleared central road lanes
      col *= mix(1.0, 0.87, winterRoadMask * snowIntensity * (1.0 - roadEdgeSnow * 2.0));

      float surfaceSnow = max(max(meadowSnow, canopySnow), max(roofSnow, roadEdgeSnow));
      float snowWeight = clamp(snowIntensity * surfaceSnow * topSurfaceMask, 0.0, 0.80);

      // 5) Natural snow crust clinging to upper rocky cliff ledges & island plateau rim
      float cliffLedge = cliffZone
                       * smoothstep(0.18, 0.31, vUv.y)
                       * smoothstep(0.28, 0.78, snowField * 0.72 + luma * 0.45);
      snowWeight = max(snowWeight, cliffLedge * snowIntensity * 0.52);

      // Realistic shaded snow albedo: crisp sunlit powder crests, cool alpine-blue drift shadows & fine grain
      vec3 sunDirN = normalize(uSunDir);
      float snowSun = clamp(dot(snowN, sunDirN) * 0.55 + 0.45, 0.0, 1.0);
      vec3 snowShadow = vec3(0.70, 0.80, 0.93);
      vec3 snowBright = vec3(0.97, 0.985, 1.0);
      vec3 snowTone = mix(snowShadow, snowBright, snowSun);

      // Subtle micro-contrast & crystalline grain so 4K terrain relief and powder texture stay tactile
      float microRelief = 0.86 + 0.15 * smoothstep(0.08, 0.78, luma) + (powderGrain - 0.5) * 0.09;
      snowTone *= microRelief;

      // Delicate sunlit snow-crystal micro-glint on bright crests during daytime
      float microGlint = smoothstep(0.86, 0.98, grainMicro) * snowSun * uDaylight * 0.09;
      snowTone += vec3(microGlint);

      // Crisp winter atmosphere shift + photographic snow texture blend
      col *= mix(vec3(1.0), vec3(0.94, 0.97, 1.03), snowIntensity * 0.32);
      col = mix(col, clamp(snowTone, 0.0, 1.0), snowWeight);
    }

    // =========================================================================
    // 3. RAIN WETNESS & ANIMATED PUDDLE SKY REFLECTIONS
    // =========================================================================
    float wetPuddleMask = 0.0;
    float rainRippleAnim = 1.0;
    if (uRainAmount > 0.02) {
      col *= mix(1.0, 0.80, uRainAmount * 0.72);
      float puddleField = fbm(vUv * 22.0 + vec2(1.4, 3.8));
      rainRippleAnim = 0.76 + 0.24 * sin(vUv.x * 165.0 + vUv.y * 120.0 - uTime * 7.6)
                             * cos(vUv.x * 95.0 - vUv.y * 145.0 + uTime * 5.4);
      wetPuddleMask = smoothstep(0.40, 0.76, puddleField) * flatRoadMask;
      vec3 skyRefl = mix(vec3(0.16, 0.24, 0.37), uSkyTint * 1.14, 0.66);
      col = mix(col, skyRefl, wetPuddleMask * rainRippleAnim * uRainAmount * 0.32);
      col += vec3(0.10, 0.14, 0.21) * wetPuddleMask * rainRippleAnim * uRainAmount * (0.34 + 0.44 * uDaylight);
    }

    // =========================================================================
    // 4. EXACT 1:1 SYNCHRONIZED ROAMING 3D CLOUD SHADOWS ON CAMPUS SURFACE
    // =========================================================================
    if (uCloudCoverage > 0.04 && uDaylight > 0.05) {
      vec3 sunL = normalize(uSunDir);
      // Approximate isometric plateau footprint in 3D world space for accurate sun-projected cloud shadows
      vec2 surfXY = vWorldPos.xy;
      float surfZ = (vUv.y - 0.54) * 1.45;
      float shadowAccum = 0.0;

      for (int i = 0; i < ${MAX_ROAMING_CLOUDS}; i++) {
        vec4 shape = uCloudShape[i];
        if (shape.z <= 0.02) continue;
        vec4 pr = uCloudPosRad[i];

        // Project cloud center downward onto the campus plateau along the live Sun ray
        float alt = max(0.28, pr.y - surfXY.y * 0.35);
        float shiftX = -(sunL.x / max(0.35, sunL.y)) * alt * 0.42;
        float shiftY = -alt * 0.72 - (sunL.z / max(0.35, sunL.y)) * 0.14;

        vec2 shadowCenter = vec2(pr.x + shiftX, pr.y + shiftY);
        vec2 rel = (surfXY - shadowCenter) / vec2(pr.w * 1.12, max(0.30, shape.y * 0.92));
        float distSq = dot(rel, rel);
        if (distSq < 1.85) {
          float softFoot = smoothstep(1.32, 0.14, sqrt(distSq));
          // Organic wispy cloud-edge modulation matching the moving cloud wind
          float edgeWisp = 0.72 + 0.38 * fbmCloud3(surfXY * 1.55 - uWindOffset * 0.85 + vec2(shape.w * 0.31, surfZ * 0.4));
          shadowAccum = max(shadowAccum, softFoot * edgeWisp * shape.z);
        }
      }

      float shadowStrength = shadowAccum * mix(0.55, 1.0, uCloudDensity)
                           * (0.06 + 0.42 * uDaylight)
                           * (1.0 - uFogAmount * 0.42)
                           * topSurfaceMask;
      col *= mix(vec3(1.0), vec3(0.54, 0.62, 0.75), clamp(shadowStrength, 0.0, 0.56));
    }

    // =========================================================================
    // 5. DAY / GOLDEN HOUR / TWILIGHT / MOONLIT NIGHT LIGHTING
    // =========================================================================
    vec3 sunDirection = normalize(uSunDir);
    float ndl = clamp(dot(reliefN, sunDirection), 0.0, 1.0);

    vec3 dayTint = mix(vec3(0.94, 0.97, 1.02), vec3(1.05, 1.03, 0.98), ndl);
    // Crisp low-angle pale alpine winter daylight (scales smoothly from mild winter sun to full glacier-cool daylight when freezing)
    float winterLightMix = uSeason.w * mix(0.18, 1.0, clamp(uWinterChill, 0.0, 1.0));
    vec3 winterDayTint = mix(vec3(0.84, 0.91, 1.02), vec3(1.03, 1.03, 1.02), ndl);
    dayTint = mix(dayTint, winterDayTint, winterLightMix * 0.72);

    float overcastSoft = clamp(uCloudDarkness * 0.82 + uFogAmount * 0.30, 0.0, 1.0);
    vec3 overcastTint = mix(vec3(0.84, 0.89, 0.94), vec3(0.78, 0.86, 0.96), winterLightMix * 0.65);
    dayTint = mix(dayTint, overcastTint, overcastSoft * 0.58);

    vec3 goldenTint = mix(vec3(0.72, 0.60, 0.74), vec3(1.24, 0.86, 0.56), clamp(ndl * 1.15, 0.0, 1.0));
    vec3 winterGolden = mix(vec3(0.62, 0.60, 0.82), vec3(1.16, 0.86, 0.70), clamp(ndl * 1.15, 0.0, 1.0));
    goldenTint = mix(goldenTint, winterGolden, winterLightMix * 0.58);
    vec3 litDay = mix(dayTint, goldenTint, uGoldenHour * 0.82);

    float moonNdl = clamp(dot(reliefN, normalize(vec3(-0.35, 0.78, 0.42))), 0.0, 1.0);
    vec3 moonKey = mix(vec3(0.21, 0.28, 0.42), vec3(0.35, 0.43, 0.58), moonNdl);
    moonKey = mix(moonKey, moonKey * vec3(0.92, 1.00, 1.12), winterLightMix * 0.55);
    vec3 nightCol = col * moonKey + vec3(0.008, 0.016, 0.032) * (0.35 + 0.65 * moonNdl);

    col = mix(nightCol, col * litDay, smoothstep(0.0, 1.0, uDaylight));

    // Subtle sunlit wind-rustle light modulation across swaying tree canopies
    if (strictTreeMask > 0.02 && uDaylight > 0.08) {
      col *= (1.0 + swayWave * (0.018 + 0.026 * uWindStrength) * uDaylight);
    }

    // -------------------------------------------------------------------------
    // 5B. SUN-ANGLE ARCHITECTURAL GLASS FACADE & MOSQUE DOME SPECULAR GLINTS
    // -------------------------------------------------------------------------
    float clearSunVis = smoothstep(0.10, 0.55, uDaylight)
                      * (1.0 - clamp(uCloudDarkness * 0.82 + uFogAmount * 0.72 + uSnowAmount * 0.55, 0.0, 0.90));
    if (clearSunVis > 0.02) {
      vec3 viewDir = normalize(vec3(uParallax.x * 0.48, 0.38 - uParallax.y * 0.36, 1.0));
      vec3 halfVec = normalize(sunDirection + viewDir);
      float ndh = max(dot(reliefN, halfVec), 0.0);

      // Subtle facade & window glass glint (concentrated on sloped/vertical built edges & bright windows)
      float facadeSlope = smoothstep(0.97, 0.76, reliefN.y);
      float windowCell = smoothstep(0.56, 0.86, valueNoise(vUv * 185.0 + vec2(3.1, 7.4)));
      float glassSpec = pow(ndh, 30.0) * builtMask * (1.0 - flatRoadMask * 0.70)
                      * smoothstep(0.30, 0.78, luma) * (0.38 + 0.62 * facadeSlope) * (0.45 + 0.55 * windowCell);

      // Crisp curved highlight on the iconic twin-minaret Mosque dome
      float mosqueDomeArea = softPool(vUv, vec2(0.672, 0.775), vec2(0.044, 0.052));
      float domeSpec = pow(ndh, 20.0) * mosqueDomeArea * builtMask * smoothstep(0.42, 0.82, luma);

      vec3 glintCol = mix(vec3(1.0, 0.97, 0.90), vec3(1.0, 0.76, 0.44), uGoldenHour);
      glintCol = mix(glintCol, vec3(0.95, 0.98, 1.0), winterLightMix * (1.0 - uGoldenHour) * 0.45);
      col += glintCol * (glassSpec * 0.28 + domeSpec * 0.38) * clearSunVis * (1.0 + uGoldenHour * 0.38);
    }

    // =========================================================================
    // 6. LANDMARK-CALIBRATED ARCHITECTURAL NIGHT LIGHTING & WET RAIN REFLECTIONS
    // =========================================================================
    // In cold gloomy winter overcast/dusk, campus windows & plaza emit a subtle cozy warm glow earlier
    float coldDuskBoost = uSeason.w * uWinterChill * clamp(uCloudDarkness * 0.55 + uFogAmount * 0.35 + uGoldenHour * 0.45, 0.0, 0.55) * 0.34;
    float nightWeight = clamp(max(1.0 - smoothstep(0.05, 0.52, uDaylight), coldDuskBoost), 0.0, 1.0);
    if (nightWeight > 0.01) {
      float builtLit = builtMask * smoothstep(0.16, 0.56, luma);

      float gateGlow   = softPool(vUv, vec2(0.495, 0.302), vec2(0.052, 0.042));
      float aveGlow    = softPool(vUv, vec2(0.460, 0.390), vec2(0.048, 0.055))
                       + softPool(vUv, vec2(0.490, 0.485), vec2(0.068, 0.055));
      float plazaGlow  = softPool(vUv, vec2(0.575, 0.625), vec2(0.088, 0.066));
      float ringDist   = length((vUv - vec2(0.575, 0.630)) / vec2(0.135, 0.095));
      float ringBand   = exp(-pow((ringDist - 1.0) * 2.8, 2.0));
      float mosqueGlow = softPool(vUv, vec2(0.672, 0.775), vec2(0.055, 0.065));
      float hallsGlow  = softPool(vUv, vec2(0.345, 0.375), vec2(0.055, 0.042))
                       + softPool(vUv, vec2(0.365, 0.455), vec2(0.052, 0.040))
                       + softPool(vUv, vec2(0.725, 0.495), vec2(0.055, 0.038)) * 0.45;
      // Right-side standalone campus building & annex nestled in the eastern grove
      float eastPavilionGlow = clamp(
        softPool(vUv, vec2(0.860, 0.538), vec2(0.036, 0.028))
        + softPool(vUv, vec2(0.836, 0.546), vec2(0.024, 0.020)) * 0.78,
        0.0,
        1.12
      );
      float sportsGlow = softPool(vUv, vec2(0.342, 0.608), vec2(0.058, 0.048));

      vec3 warmTungsten   = vec3(1.12, 0.80, 0.44);
      vec3 goldenLandmark = vec3(1.18, 0.88, 0.50);
      vec3 coolStadium    = vec3(0.74, 0.90, 1.12);

      vec3 archLight = vec3(0.0);
      archLight += baseCol * warmTungsten * (plazaGlow * (0.28 + 0.34 * builtLit) + ringBand * builtLit * 0.40);
      archLight += baseCol * warmTungsten * (aveGlow * builtLit * 0.30 + hallsGlow * builtLit * 0.28);
      archLight += mix(baseCol, vec3(1.0, 0.84, 0.58), 0.12) * warmTungsten * eastPavilionGlow * (0.10 + 0.38 * builtLit);
      archLight += mix(baseCol, vec3(1.0, 0.82, 0.55), 0.20) * goldenLandmark * gateGlow * (0.36 + 0.42 * builtLit);
      archLight += mix(baseCol, vec3(1.0, 0.88, 0.62), 0.18) * goldenLandmark * mosqueGlow * (0.34 + 0.40 * builtLit);
      archLight += baseCol * coolStadium * sportsGlow * (0.26 + 0.28 * builtLit);

      // Living wet rainy night reflections stretching & shimmering across damp asphalt & central stone plaza
      if (uRainAmount > 0.04) {
        vec2 reflUv = vUv + vec2(0.0, 0.014);
        float rPlaza  = softPool(reflUv, vec2(0.575, 0.625), vec2(0.095, 0.075));
        float rAve    = softPool(reflUv, vec2(0.475, 0.430), vec2(0.068, 0.095));
        float rGate   = softPool(reflUv, vec2(0.495, 0.302), vec2(0.055, 0.052));
        float rMosque = softPool(reflUv, vec2(0.672, 0.775), vec2(0.058, 0.072));
        float rSports = softPool(reflUv, vec2(0.342, 0.608), vec2(0.062, 0.056));
        float rEastPavilion = softPool(reflUv, vec2(0.854, 0.539), vec2(0.044, 0.034));

        float shimmerBreakup = 0.62 + 0.38 * sin(vUv.x * 145.0 - uTime * 5.2 + vUv.y * 92.0)
                             * cos(vUv.y * 180.0 + uTime * 3.8);
        float wetRoadMirror = flatRoadMask * (0.48 + 0.52 * wetPuddleMask) * uRainAmount * shimmerBreakup;

        vec3 wetReflectCol = vec3(0.0);
        wetReflectCol += warmTungsten * (rPlaza * 0.44 + rAve * 0.36 + ringBand * 0.28 + rEastPavilion * 0.28);
        wetReflectCol += goldenLandmark * (rGate * 0.42 + rMosque * 0.38);
        wetReflectCol += coolStadium * (rSports * 0.34);

        archLight = archLight * (1.0 + flatRoadMask * uRainAmount * 0.34) + wetReflectCol * wetRoadMirror * 0.62;
      }

      col += archLight * nightWeight;
    }

    // =========================================================================
    // 7. PERIMETER VALLEY MIST HUGGING OUTER WOODED HILLS (CENTRAL CAMPUS STAYS CRISP!)
    // =========================================================================
    if (uFogAmount > 0.02) {
      float mist = fbm(vUv * 6.5 + vec2(uTime * 0.018, -uTime * 0.008));
      // Keep central buildings & entrance gate crisp; concentrate mist around wooded outer slopes
      float rimMist = smoothstep(0.38, 0.95, plateauDist) * 0.78 + 0.14;
      vec3 fogColor = mix(vec3(0.16, 0.23, 0.33), vec3(0.86, 0.90, 0.95), uDaylight);
      fogColor = mix(fogColor, vec3(0.95, 0.76, 0.60), uGoldenHour * 0.55);
      col = mix(col, fogColor, clamp(uFogAmount * mist * rimMist * 0.62 * topSurfaceMask, 0.0, 0.60));
    }

    // =========================================================================
    // 8. LOCALIZED THUNDERSTORM LIGHTNING GROUND FLASH
    // =========================================================================
    if (uLightning > 0.01) {
      float dBolt = length((vUv - uLightningUv) * vec2(1.4, 1.0));
      float localBoost = 0.40 + 0.80 * exp(-dBolt * 2.8);
      col += vec3(0.76, 0.88, 1.0) * uLightning * localBoost * (0.34 + 0.36 * ndl);
    }

    // Subtle aerial perspective along far upper rim
    float farRim = smoothstep(0.80, 0.92, vUv.y) * 0.07;
    col = mix(col, uSkyTint, farRim);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
  }
`;

export function createCampusIslandMaterial(): THREE.ShaderMaterial {
  const placeholder = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  placeholder.needsUpdate = true;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: placeholder },
      uTexLoaded: { value: 0 },
      uTime: { value: 0 },
      uDaylight: { value: 1 },
      uGoldenHour: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42) },
      uSkyTint: { value: new THREE.Color('#4a86be') },
      uWindOffset: { value: new THREE.Vector2(0, 0) },
      uWindStrength: { value: 0.25 },
      uCloudCoverage: { value: 0.25 },
      uCloudDensity: { value: 0.72 },
      uCloudDarkness: { value: 0.05 },
      uSunSide: { value: 0.35 },
      uAspect: { value: 16 / 9 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uRainAmount: { value: 0 },
      uSnowAmount: { value: 0 },
      uFogAmount: { value: 0 },
      uLightning: { value: 0 },
      uLightningUv: { value: new THREE.Vector2(0.5, 0.55) },
      uSeason: { value: new THREE.Vector4(0, 1, 0, 0) },
      uWinterChill: { value: 0 },
      uCloudPosRad: {
        value: Array.from({ length: MAX_ROAMING_CLOUDS }, () => new THREE.Vector4(0, 1.1, 0, 0.6)),
      },
      uCloudShape: {
        value: Array.from({ length: MAX_ROAMING_CLOUDS }, () => new THREE.Vector4(0.3, 0.45, 0, 1)),
      },
    },
    vertexShader: CAMPUS_ISLAND_VERTEX_SHADER,
    fragmentShader: CAMPUS_ISLAND_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.FrontSide,
  });
}
