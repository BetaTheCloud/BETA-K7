/**
 * Generates an architecturally aligned 2.5D Surface Map (NormalXY + Smooth Elevation + Foliage Sway Mask)
 * directly from the photorealistic isometric campus artwork once per session.
 *
 * Texture Channel Layout (RGBA, 512x256 Power-of-Two for universal WebGL1/WebGL2 compatibility):
 *   R: Surface Normal X (0..255, centered at 128)
 *   G: Surface Normal Y (0..255, centered at 128)
 *   B: Smooth Architectural Elevation / Depth (0..255) for real 2.5D parallax & gyroscope tilt
 *   A: Smooth Organic Foliage Canopy Mask (0..255) for wind-driven tree rustling
 */

let cachedSurfaceCanvas: HTMLCanvasElement | null = null;
let cachedSourceUrl = '';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function boxBlurHorizontal(src: Float32Array, dst: Float32Array, w: number, h: number, radius: number) {
  const win = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let dx = -radius; dx <= radius; dx++) {
      const cx = dx < 0 ? 0 : dx >= w ? w - 1 : dx;
      sum += src[row + cx];
    }
    dst[row] = sum / win;
    for (let x = 1; x < w; x++) {
      const removeX = x - radius - 1;
      const addX = x + radius;
      sum -= src[row + (removeX < 0 ? 0 : removeX)];
      sum += src[row + (addX >= w ? w - 1 : addX)];
      dst[row + x] = sum / win;
    }
  }
}

function boxBlurVertical(src: Float32Array, dst: Float32Array, w: number, h: number, radius: number) {
  const win = radius * 2 + 1;
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      const cy = dy < 0 ? 0 : dy >= h ? h - 1 : dy;
      sum += src[cy * w + x];
    }
    dst[x] = sum / win;
    for (let y = 1; y < h; y++) {
      const removeY = y - radius - 1;
      const addY = y + radius;
      sum -= src[(removeY < 0 ? 0 : removeY) * w + x];
      sum += src[(addY >= h ? h - 1 : addY) * w + x];
      dst[y * w + x] = sum / win;
    }
  }
}

export function generateDioramaSurfaceMap(img: HTMLImageElement): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;

  const srcKey = img.currentSrc || img.src || '';
  if (cachedSurfaceCanvas && cachedSourceUrl === srcKey) {
    return cachedSurfaceCanvas;
  }

  const w = 512;
  const h = 256;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = w;
  workCanvas.height = h;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }

  const count = w * h;
  const luma = new Float32Array(count);
  const rawHeight = new Float32Array(count);
  const rawFoliage = new Float32Array(count);
  const alphaArr = new Float32Array(count);

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const idx = y * w + x;
      const p4 = idx * 4;

      const r = pixels[p4] / 255;
      const g = pixels[p4 + 1] / 255;
      const b = pixels[p4 + 2] / 255;
      const a = pixels[p4 + 3] / 255;

      alphaArr[idx] = a;
      if (a < 0.05) {
        luma[idx] = 0;
        rawHeight[idx] = 0;
        rawFoliage[idx] = 0;
        continue;
      }

      const yLum = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[idx] = yLum;

      // Detect organic green foliage canopies (trees, olive groves, gardens)
      const greenDom = g - Math.max(r * 0.95, b * 1.07);
      const foliage = smoothstep(0.014, 0.095, greenDom);

      // Rocky cliff underside vs flat upper campus plateau
      const cliffMask = smoothstep(0.66, 0.86, ny + (0.5 - nx) * 0.24);
      const plateauMask = 1 - cliffMask;

      // Subtle landmark elevation boost around mosque dome/minaret & central faculty ring
      const mdx = (nx - 0.395) * 1.8;
      const mdy = (ny - 0.13) * 2.4;
      const mosqueBoost = Math.exp(-(mdx * mdx + mdy * mdy) * 18.0) * 0.28;

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0.01 ? (maxC - minC) / maxC : 0;

      // Architectural roof/building heuristic: brighter structures & warm roofs stand higher than paved plazas
      const isBuildingRoof = (1 - foliage) * smoothstep(0.32, 0.78, yLum) * (1 - sat * 0.35);
      const baseElevation =
        0.34 +
        foliage * (0.20 + yLum * 0.14) +
        isBuildingRoof * 0.40 +
        mosqueBoost;

      rawHeight[idx] = clamp01((baseElevation * plateauMask + (0.12 + yLum * 0.16) * cliffMask) * a);
      rawFoliage[idx] = foliage * plateauMask * a;
    }
  }

  // Smooth elevation (2 passes) so 2.5D parallax displacement is silky-smooth with zero tearing
  const temp = new Float32Array(count);
  const smoothHeight = new Float32Array(count);
  boxBlurHorizontal(rawHeight, temp, w, h, 3);
  boxBlurVertical(temp, smoothHeight, w, h, 3);
  boxBlurHorizontal(smoothHeight, temp, w, h, 2);
  boxBlurVertical(temp, smoothHeight, w, h, 2);

  // Gently smooth foliage mask so whole tree crowns sway cohesively
  const smoothFoliage = new Float32Array(count);
  boxBlurHorizontal(rawFoliage, temp, w, h, 2);
  boxBlurVertical(temp, smoothFoliage, w, h, 2);

  // Build output RGBA surface texture
  const outImg = ctx.createImageData(w, h);
  const out = outImg.data;

  for (let y = 0; y < h; y++) {
    const yUp = y > 0 ? y - 1 : 0;
    const yDn = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xL = x > 0 ? x - 1 : 0;
      const xR = x < w - 1 ? x + 1 : w - 1;
      const idx = y * w + x;
      const p4 = idx * 4;

      // Blend fine architectural luminance relief + macro elevation for rich directional sunlight response
      const sampleRelief = (i: number) => luma[i] * 0.58 + smoothHeight[i] * 0.42;

      const tl = sampleRelief(yUp * w + xL);
      const tc = sampleRelief(yUp * w + x);
      const tr = sampleRelief(yUp * w + xR);
      const ml = sampleRelief(y * w + xL);
      const mr = sampleRelief(y * w + xR);
      const bl = sampleRelief(yDn * w + xL);
      const bc = sampleRelief(yDn * w + x);
      const br = sampleRelief(yDn * w + xR);

      // Sobel gradient
      const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);

      const scale = 1.65 * alphaArr[idx];
      let nx = -gx * scale;
      let ny = -gy * scale;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;

      out[p4] = Math.round(clamp01(nx * 0.5 + 0.5) * 255);
      out[p4 + 1] = Math.round(clamp01(ny * 0.5 + 0.5) * 255);
      out[p4 + 2] = Math.round(clamp01(smoothHeight[idx]) * 255);
      out[p4 + 3] = Math.round(clamp01(smoothFoliage[idx]) * 255);
    }
  }

  ctx.putImageData(outImg, 0, 0);

  cachedSurfaceCanvas = workCanvas;
  cachedSourceUrl = srcKey;
  return workCanvas;
}

let cachedRoadLightCanvas: HTMLCanvasElement | null = null;

interface RoadLampPoint {
  x: number;
  y: number;
  power: number;
}

const CAMPUS_ROAD_LAMPS: RoadLampPoint[] = (() => {
  const list: RoadLampPoint[] = [];

  // 8 symmetrical radial walkway lamps around the central circular plaza
  for (let k = 0; k < 8; k++) {
    const ang = k * (Math.PI / 4);
    list.push({
      x: 0.575 + Math.cos(ang) * 0.130,
      y: 0.375 + Math.sin(ang) * 0.094,
      power: 0.72,
    });
  }

  // A. Main Circular Campus Ring Boulevard (17 evenly spaced streetlights encircling the faculty ring)
  const ringBoulevard: [number, number, number][] = [
    [0.368, 0.312, 0.78],
    [0.356, 0.378, 0.80],
    [0.372, 0.445, 0.80],
    [0.416, 0.506, 0.82],
    [0.478, 0.548, 0.84],
    [0.548, 0.568, 0.85],
    [0.622, 0.564, 0.86],
    [0.688, 0.534, 0.84],
    [0.742, 0.486, 0.84],
    [0.778, 0.422, 0.82],
    [0.794, 0.352, 0.82],
    [0.792, 0.284, 0.80],
    [0.752, 0.226, 0.78],
    [0.684, 0.178, 0.76],
    [0.592, 0.156, 0.76],
    [0.495, 0.170, 0.76],
    [0.418, 0.224, 0.78],
    // B. Upper-Left Approach Road & Mosque Access Avenue
    [0.145, 0.214, 0.72],
    [0.225, 0.226, 0.74],
    [0.308, 0.242, 0.76],
    [0.440, 0.148, 0.74],
    // C. South-West Perimeter & Sports Complex Road
    [0.195, 0.512, 0.70],
    [0.275, 0.592, 0.74],
    [0.375, 0.654, 0.76],
    [0.472, 0.694, 0.78],
    [0.568, 0.718, 0.80],
    [0.658, 0.736, 0.78],
    // D. South Connector Road
    [0.674, 0.618, 0.80],
    [0.734, 0.644, 0.80],
    [0.794, 0.668, 0.82],
    // E. East Main Entrance Avenue & Gate Approach Boulevard
    [0.840, 0.492, 0.82],
    [0.838, 0.556, 0.84],
    [0.838, 0.620, 0.84],
    [0.844, 0.684, 0.88],
    [0.896, 0.696, 0.86],
    [0.946, 0.702, 0.82],
    // F. Formal East Garden Walkway Lanterns
    [0.862, 0.312, 0.66],
    [0.848, 0.390, 0.68],
  ];

  for (const [x, y, power] of ringBoulevard) {
    list.push({ x, y, power });
  }
  return list;
})();

/**
 * Generates a session-cached 512x256 POT RGBA texture baking all miniature campus road streetlights:
 *   R: Compact warm asphalt pool
 *   G: Petite conical upward light beam
 *   B: Razor-fine streetlight bulb pinpoint
 *   A: 255 (opaque)
 * Replaces 46+ per-pixel shader loops with a single GPU texture lookup.
 */
export function generateDioramaRoadLightMap(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedRoadLightCanvas) return cachedRoadLightCanvas;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(w, h);
  const out = imgData.data;

  // Accumulate in float buffers for seamless additive overlap across adjacent streetlamps
  const poolBuf = new Float32Array(w * h);
  const beamBuf = new Float32Array(w * h);
  const coreBuf = new Float32Array(w * h);

  for (let l = 0; l < CAMPUS_ROAD_LAMPS.length; l++) {
    const lamp = CAMPUS_ROAD_LAMPS[l];
    const minX = Math.max(0, Math.floor((lamp.x - 0.036) * w));
    const maxX = Math.min(w - 1, Math.ceil((lamp.x + 0.036) * w));
    const minY = Math.max(0, Math.floor((lamp.y - 0.042) * h));
    const maxY = Math.min(h - 1, Math.ceil((lamp.y + 0.026) * h));

    for (let py = minY; py <= maxY; py++) {
      const uy = (py + 0.5) / h;
      const dy = uy - lamp.y;
      const up = lamp.y - uy;
      for (let px = minX; px <= maxX; px++) {
        const ux = (px + 0.5) / w;
        const dx = ux - lamp.x;
        const dgy = dy * 1.55;
        const r2 = dx * dx + dgy * dgy;
        const idx = py * w + px;

        if (r2 < 0.0018) {
          poolBuf[idx] += Math.exp(-r2 * 5600.0) * 0.85 * lamp.power;
        }
        if (up > -0.003) {
          const upClamped = up > 0 ? up : 0;
          const coneW = 0.0026 + upClamped * 0.17;
          const beam =
            smoothstep(-0.003, 0.002, up) *
            Math.exp(-(dx * dx) / (coneW * coneW)) *
            Math.exp(-upClamped / 0.013);
          beamBuf[idx] += beam * 0.68 * lamp.power;
        }
        if (r2 < 0.00028) {
          coreBuf[idx] += Math.exp(-r2 * 26000.0) * 0.92 * lamp.power;
        }
      }
    }
  }

  for (let i = 0; i < w * h; i++) {
    const p4 = i * 4;
    // Soft-compress into 0..1 texture range cleanly (decoded linearly in shader)
    out[p4] = Math.round(clamp01(1 - Math.exp(-poolBuf[i] * 1.05)) * 255);
    out[p4 + 1] = Math.round(clamp01(1 - Math.exp(-beamBuf[i] * 1.05)) * 255);
    out[p4 + 2] = Math.round(clamp01(1 - Math.exp(-coreBuf[i] * 1.15)) * 255);
    out[p4 + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  cachedRoadLightCanvas = canvas;
  return canvas;
}

