import type { DioramaRenderParams } from './dioramaShader';
import type { DioramaOccasionInfo } from './dioramaOccasions';

export interface IslandProjector {
  toScreen: (iuvX: number, iuvY: number) => { x: number; y: number };
  toIslandUv: (px: number, py: number) => { x: number; y: number };
  unitScale: number;
}

const IMG_ASPECT = 1376 / 768;
const ISLAND_SCALE = 0.91;

/**
 * Mirrors the exact WebGL shader island projection so 2D living entities
 * stay pixel-locked to the hovering, parallax-tilting isometric campus island.
 */
export function createIslandProjector(
  width: number,
  height: number,
  elapsed: number,
  tiltX: number,
  tiltY: number
): IslandProjector {
  const aspect = width / Math.max(1, height);
  const hoverY = Math.sin(elapsed * 0.75) * 0.0045;
  const cx = 0.5 + tiltX * 0.016;
  const cy = 0.455 + hoverY + tiltY * 0.012;

  const spanX = aspect > IMG_ASPECT ? ISLAND_SCALE / (aspect / IMG_ASPECT) : ISLAND_SCALE;
  const spanY = aspect > IMG_ASPECT ? ISLAND_SCALE : ISLAND_SCALE / (IMG_ASPECT / aspect);

  const toScreen = (iuvX: number, iuvY: number) => {
    const uvX = cx + (iuvX - 0.5) * spanX;
    const uvY = cy + (0.5 - iuvY) * spanY;
    return {
      x: uvX * width,
      y: (1 - uvY) * height,
    };
  };

  const toIslandUv = (px: number, py: number) => {
    const uvX = px / Math.max(1, width);
    const uvY = 1 - py / Math.max(1, height);
    return {
      x: (uvX - cx) / Math.max(0.0001, spanX) + 0.5,
      y: 0.5 - (uvY - cy) / Math.max(0.0001, spanY),
    };
  };

  // Normalized visual scale (~1.0 on a 640px wide stage)
  const islandPixelWidth = spanX * width;
  const unitScale = Math.max(0.55, Math.min(1.6, islandPixelWidth / 520));

  return { toScreen, toIslandUv, unitScale };
}

/**
 * Smooth 0..1 mask strictly inside the isometric campus plateau.
 * Ensures birds, ripples, steam and scattered leaves remain strictly over the map area.
 */
export function campusMapMask(iuvX: number, iuvY: number): number {
  const dx = (iuvX - 0.52) / 0.35;
  const dy = (iuvY - 0.44) / 0.28;
  const r = Math.hypot(dx, dy);
  if (r >= 1.0) return 0;
  if (r <= 0.76) return 1;
  const t = (1.0 - r) / 0.24;
  return t * t * (3 - 2 * t);
}

interface CampusBird {
  iuvX: number;
  iuvY: number;
  vx: number;
  vy: number;
  wingPhase: number;
  wingSpeed: number;
  size: number;
  turnPhase: number;
  life: number; // <0 means persistent flock bird, >0 means startled temporary bird
  maxLife: number;
}

interface SteamPuff {
  originIdx: number;
  xOff: number;
  yOff: number;
  age: number;
  maxAge: number;
  radius: number;
  driftSeed: number;
}

interface ShootingStar {
  x: number; // 0..1 screen normalized
  y: number; // 0..1 screen normalized (top-down)
  vx: number;
  vy: number;
  len: number;
  age: number;
  maxAge: number;
}

interface TapRipple {
  iuvX: number;
  iuvY: number;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface TapLeaf {
  iuvX: number;
  iuvY: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  size: number;
  age: number;
  maxAge: number;
  color: string;
}

interface FireworkRocket {
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  color: string;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  age: number;
  maxAge: number;
  size: number;
}

// Verified campus avenue & faculty ring waypoints in islandUv space
const BUS_WAYPOINTS: { x: number; y: number; stopSec?: number }[] = [
  { x: 0.885, y: 0.728 },
  { x: 0.842, y: 0.764, stopSec: 2.2 }, // Ana giriş durağı
  { x: 0.768, y: 0.672 },
  { x: 0.752, y: 0.588 },
  { x: 0.680, y: 0.486 },
  { x: 0.592, y: 0.508, stopSec: 2.6 }, // Merkez meydan / fakülte durağı
  { x: 0.494, y: 0.496 },
  { x: 0.432, y: 0.422 },
  { x: 0.418, y: 0.318 },
  { x: 0.486, y: 0.242 },
  { x: 0.576, y: 0.220 },
  { x: 0.662, y: 0.242 },
  { x: 0.724, y: 0.312 },
  { x: 0.732, y: 0.398 },
  { x: 0.682, y: 0.478 },
  { x: 0.760, y: 0.592 },
  { x: 0.840, y: 0.754 },
];

const STEAM_ORIGINS = [
  { x: 0.328, y: 0.302 }, // Yemekhane / Kafeterya
  { x: 0.596, y: 0.652 }, // Atölye / Isı merkezi
  { x: 0.736, y: 0.368 }, // Doğu fakülte bloğu
];

const AUTUMN_LEAF_COLORS = ['#f59e0b', '#d97706', '#ea580c', '#fbbf24'];
const SPRING_PETAL_COLORS = ['#ffe4e6', '#fecdd3', '#fef3c7', '#fbcfe8'];

export class DioramaLivingEngine {
  private birds: CampusBird[] = [];
  private steamPuffs: SteamPuff[] = [];
  private shootingStars: ShootingStar[] = [];
  private tapRipples: TapRipple[] = [];
  private tapLeaves: TapLeaf[] = [];
  private rockets: FireworkRocket[] = [];
  private sparks: FireworkSpark[] = [];

  // Ring bus state
  private busSegIdx = 0;
  private busSegT = 0;
  private busPauseTimer = 0;

  // Timers
  private nextShootingStarIn = 5.5;
  private nextFireworkIn = 1.1;
  private nextSteamIn = 0.2;

  constructor() {
    // Seed a calm, small flock of 6 birds strictly orbiting above the campus map
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const rad = 0.1 + Math.random() * 0.14;
      this.birds.push({
        iuvX: 0.52 + Math.cos(ang) * rad * 1.15,
        iuvY: 0.40 + Math.sin(ang) * rad * 0.75,
        vx: (Math.random() > 0.5 ? 1 : -1) * (0.018 + Math.random() * 0.014),
        vy: (Math.random() - 0.5) * 0.012,
        wingPhase: Math.random() * Math.PI * 2,
        wingSpeed: 6.2 + Math.random() * 2.4,
        size: 3.0 + Math.random() * 1.4,
        turnPhase: Math.random() * Math.PI * 2,
        life: -1,
        maxLife: -1,
      });
    }
  }

  public spawnShootingStar(startX?: number, startY?: number) {
    const x = startX !== undefined ? Math.max(0.08, Math.min(0.92, startX)) : 0.15 + Math.random() * 0.65;
    const y = startY !== undefined ? Math.max(0.05, Math.min(0.45, startY)) : 0.06 + Math.random() * 0.24;
    const dir = x > 0.5 ? -1 : 1;
    this.shootingStars.push({
      x,
      y,
      vx: dir * (0.28 + Math.random() * 0.16),
      vy: 0.11 + Math.random() * 0.08,
      len: 0.065 + Math.random() * 0.045,
      age: 0,
      maxAge: 0.55 + Math.random() * 0.28,
    });
    if (this.shootingStars.length > 5) {
      this.shootingStars.shift();
    }
  }

  public spawnTapRipples(iuvX: number, iuvY: number) {
    // Clamp ripple inside campus map area
    const cx = Math.max(0.22, Math.min(0.82, iuvX));
    const cy = Math.max(0.18, Math.min(0.70, iuvY));
    for (let i = 0; i < 3; i++) {
      this.tapRipples.push({
        iuvX: cx + (Math.random() - 0.5) * 0.025,
        iuvY: cy + (Math.random() - 0.5) * 0.018,
        age: -i * 0.11,
        maxAge: 0.72 + i * 0.14,
        maxRadius: 11 + i * 5,
      });
    }
    if (this.tapRipples.length > 18) {
      this.tapRipples.splice(0, this.tapRipples.length - 18);
    }
  }

  public spawnTapLeaves(iuvX: number, iuvY: number, isSpring: boolean) {
    const cx = Math.max(0.20, Math.min(0.84, iuvX));
    const cy = Math.max(0.16, Math.min(0.70, iuvY));
    const palette = isSpring ? SPRING_PETAL_COLORS : AUTUMN_LEAF_COLORS;
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.03 + Math.random() * 0.055;
      this.tapLeaves.push({
        iuvX: cx,
        iuvY: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7 - 0.025,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 5.2,
        size: 2.4 + Math.random() * 2.2,
        age: 0,
        maxAge: 1.6 + Math.random() * 0.9,
        color: palette[i % palette.length],
      });
    }
    if (this.tapLeaves.length > 32) {
      this.tapLeaves.splice(0, this.tapLeaves.length - 32);
    }
  }

  public spawnCampusBirds(iuvX: number, iuvY: number) {
    const cx = Math.max(0.24, Math.min(0.78, iuvX));
    const cy = Math.max(0.20, Math.min(0.64, iuvY));
    const dir = cx > 0.52 ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      this.birds.push({
        iuvX: cx + (Math.random() - 0.5) * 0.035,
        iuvY: cy + (Math.random() - 0.5) * 0.025,
        vx: dir * (0.042 + Math.random() * 0.022),
        vy: -0.018 + (Math.random() - 0.5) * 0.016,
        wingPhase: Math.random() * Math.PI * 2,
        wingSpeed: 9.5 + Math.random() * 2.2,
        size: 3.2 + Math.random() * 1.1,
        turnPhase: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 4.5 + Math.random() * 1.8,
      });
    }
    if (this.birds.length > 14) {
      this.birds.splice(6, this.birds.length - 14);
    }
  }

  public launchFirework(colors: string[], targetXNorm?: number, targetYNorm?: number) {
    const tx = targetXNorm !== undefined ? Math.max(0.16, Math.min(0.84, targetXNorm)) : 0.22 + Math.random() * 0.56;
    const ty = targetYNorm !== undefined ? Math.max(0.10, Math.min(0.38, targetYNorm)) : 0.12 + Math.random() * 0.22;
    const color = colors[Math.floor(Math.random() * colors.length)] || '#fbbf24';
    this.rockets.push({
      x: tx + (Math.random() - 0.5) * 0.06,
      y: 0.50,
      targetY: ty,
      vx: (tx - (tx + (Math.random() - 0.5) * 0.04)) * 0.6,
      vy: -(0.36 + Math.random() * 0.14),
      color,
    });
    if (this.rockets.length > 4) {
      this.rockets.shift();
    }
  }

  private burstFirework(x: number, y: number, primaryColor: string, colors: string[]) {
    const count = 26;
    const secondary = colors[Math.floor(Math.random() * colors.length)] || '#ffffff';
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const spd = (0.07 + Math.random() * 0.11) * (i % 3 === 0 ? 0.62 : 1.0);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 1.35,
        color: i % 3 === 0 ? secondary : primaryColor,
        age: 0,
        maxAge: 0.85 + Math.random() * 0.45,
        size: 1.4 + Math.random() * 1.4,
      });
    }
    if (this.sparks.length > 140) {
      this.sparks.splice(0, this.sparks.length - 140);
    }
  }

  public hasActiveEffects(p: DioramaRenderParams, temperature: number | undefined, occasion: DioramaOccasionInfo): boolean {
    // Flag + ring bus are always gently alive on the campus map!
    if (this.tapRipples.length > 0 || this.tapLeaves.length > 0 || this.shootingStars.length > 0 || this.rockets.length > 0 || this.sparks.length > 0) {
      return true;
    }
    if (occasion.hasFireworks && p.daylight < 0.44) return true;
    if ((typeof temperature === 'number' && temperature <= 11) || p.seasonWinter > 0.4) return true;
    return true;
  }

  public updateAndDraw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    elapsed: number,
    p: DioramaRenderParams,
    proj: IslandProjector,
    temperature: number | undefined,
    occasion: DioramaOccasionInfo,
    reducedMotion: boolean
  ) {
    const s = proj.unitScale;

    // -----------------------------------------------------------------
    // 1. CLEAR-NIGHT SHOOTING STARS (Upper Sky)
    // -----------------------------------------------------------------
    const isClearNight = p.daylight < 0.22 && p.cloudCoverage < 0.68 && p.fogAmount < 0.5;
    if (isClearNight && !reducedMotion) {
      this.nextShootingStarIn -= dt;
      if (this.nextShootingStarIn <= 0) {
        this.spawnShootingStar();
        this.nextShootingStarIn = 6.5 + Math.random() * 6.5;
      }
    }

    if (this.shootingStars.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const st = this.shootingStars[i];
        st.age += dt;
        if (st.age >= st.maxAge) {
          this.shootingStars.splice(i, 1);
          continue;
        }
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        const progress = st.age / st.maxAge;
        const fade = Math.sin(progress * Math.PI);
        const hx = st.x * width;
        const hy = st.y * height;
        const speedNorm = Math.hypot(st.vx, st.vy) || 1;
        const tx = hx - (st.vx / speedNorm) * st.len * width;
        const ty = hy - (st.vy / speedNorm) * st.len * height;

        const grad = ctx.createLinearGradient(hx, hy, tx, ty);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`);
        grad.addColorStop(0.35, `rgba(186, 230, 253, ${(fade * 0.55).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.1, 1.7 * s);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------
    // 2. SPECIAL-DAY FIREWORKS (7 Aralık, Bayramlar, Mezuniyet, Yılbaşı)
    // -----------------------------------------------------------------
    const fireworksActive = occasion.hasFireworks && p.daylight < 0.44 && !reducedMotion;
    if (fireworksActive) {
      this.nextFireworkIn -= dt;
      if (this.nextFireworkIn <= 0) {
        this.launchFirework(occasion.fireworkColors);
        this.nextFireworkIn = 1.6 + Math.random() * 1.9;
      }
    }

    if (this.rockets.length > 0 || this.sparks.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const rk = this.rockets[i];
        rk.x += rk.vx * dt;
        rk.y += rk.vy * dt;
        rk.vy += 0.08 * dt;

        const rx = rk.x * width;
        const ry = rk.y * height;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
        ctx.lineWidth = Math.max(1, 1.4 * s);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - rk.vx * width * 0.04, ry - rk.vy * height * 0.045);
        ctx.stroke();

        if (rk.y <= rk.targetY || rk.vy >= -0.05) {
          this.burstFirework(rk.x, rk.y, rk.color, occasion.fireworkColors);
          this.rockets.splice(i, 1);
        }
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.age += dt;
        if (sp.age >= sp.maxAge) {
          this.sparks.splice(i, 1);
          continue;
        }
        const drag = Math.exp(-dt * 1.8);
        sp.vx *= drag;
        sp.vy = sp.vy * drag + 0.095 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;

        const t = sp.age / sp.maxAge;
        const alpha = (1 - t) * (1 - t * 0.5);
        const sx = sp.x * width;
        const sy = sp.y * height;

        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = sp.size * s * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - sp.vx * width * 0.032, sy - sp.vy * height * 0.032);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.7, sp.size * 0.45 * s * (1 - t * 0.5)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------
    // 3. MINIATURE CAMPUS RING BUS + NIGHT HEADLIGHTS (Locked to Campus Road)
    // -----------------------------------------------------------------
    this.updateAndDrawBus(ctx, dt, p, proj, reducedMotion);

    // -----------------------------------------------------------------
    // 4. WIND-REACTIVE CENTRAL PLAZA FLAG (Locked to Plaza Monument)
    // -----------------------------------------------------------------
    this.drawCampusFlag(ctx, elapsed, p, proj);

    // -----------------------------------------------------------------
    // 5. COLD-WEATHER WARM STEAM WISPS (Locked to Campus Buildings)
    // -----------------------------------------------------------------
    const isCold = (typeof temperature === 'number' && temperature <= 11) || p.seasonWinter > 0.45;
    if (isCold && p.rainAmount < 0.65 && !reducedMotion) {
      this.nextSteamIn -= dt;
      if (this.nextSteamIn <= 0 && this.steamPuffs.length < 18) {
        this.steamPuffs.push({
          originIdx: Math.floor(Math.random() * STEAM_ORIGINS.length),
          xOff: (Math.random() - 0.5) * 0.008,
          yOff: 0,
          age: 0,
          maxAge: 2.2 + Math.random() * 1.4,
          radius: 2.2 + Math.random() * 1.8,
          driftSeed: Math.random() * Math.PI * 2,
        });
        this.nextSteamIn = 0.24 + Math.random() * 0.2;
      }
    }

    if (this.steamPuffs.length > 0) {
      ctx.save();
      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const pf = this.steamPuffs[i];
        pf.age += dt;
        if (pf.age >= pf.maxAge) {
          this.steamPuffs.splice(i, 1);
          continue;
        }
        const orig = STEAM_ORIGINS[pf.originIdx];
        const t = pf.age / pf.maxAge;
        const windPush = p.windVelX * 0.45 * pf.age;
        const curX = orig.x + pf.xOff + windPush + Math.sin(elapsed * 2.0 + pf.driftSeed) * 0.004 * t;
        const curY = orig.y - t * 0.048;
        const mask = campusMapMask(curX, curY);
        if (mask <= 0.02) continue;

        const pt = proj.toScreen(curX, curY);
        const rad = (pf.radius + t * 5.2) * s;
        const alpha = Math.sin(t * Math.PI) * 0.22 * mask * (0.55 + p.daylight * 0.45);
        ctx.fillStyle = `rgba(241, 247, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------
    // 6. CAMPUS BIRD FLOCKS (STRICTLY CONFINED OVER CAMPUS MAP AREA!)
    // -----------------------------------------------------------------
    const birdDayVis =
      Math.max(0, Math.min(1, (p.daylight - 0.22) / 0.35)) *
      (1 - Math.min(1, p.rainAmount * 1.8 + p.stormAmount * 2.2 + p.snowAmount * 1.5));

    if (birdDayVis > 0.02 && this.birds.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const birdColor = p.goldenHour > 0.45 ? 'rgba(42, 26, 36, 0.85)' : 'rgba(24, 34, 48, 0.78)';
      ctx.strokeStyle = birdColor;

      for (let i = this.birds.length - 1; i >= 0; i--) {
        const b = this.birds[i];
        if (b.life >= 0) {
          b.life += dt;
          if (b.life >= b.maxLife) {
            this.birds.splice(i, 1);
            continue;
          }
        }

        // Gentle organic gliding curvature + subtle attraction back toward campus center so flock stays over map
        const toCenterX = 0.52 - b.iuvX;
        const toCenterY = 0.42 - b.iuvY;
        const distNorm = Math.hypot(toCenterX / 0.31, toCenterY / 0.24);
        if (distNorm > 0.65) {
          const steer = (distNorm - 0.65) * 0.095;
          b.vx += toCenterX * steer * dt;
          b.vy += toCenterY * steer * dt;
        }
        // Subtle meandering thermal curve
        b.vx += Math.cos(elapsed * 0.65 + b.turnPhase) * 0.008 * dt;
        b.vy += Math.sin(elapsed * 0.85 + b.turnPhase) * 0.006 * dt;

        // Clamp speed to graceful bird glide range
        const spd = Math.hypot(b.vx, b.vy) || 0.02;
        const maxSpd = b.life >= 0 ? 0.068 : 0.036;
        const minSpd = 0.015;
        if (spd > maxSpd) {
          b.vx = (b.vx / spd) * maxSpd;
          b.vy = (b.vy / spd) * maxSpd;
        } else if (spd < minSpd) {
          b.vx = (b.vx / spd) * minSpd;
          b.vy = (b.vy / spd) * minSpd;
        }

        b.iuvX += (b.vx + p.windVelX * 0.22) * dt;
        b.iuvY += b.vy * dt;
        b.wingPhase += b.wingSpeed * dt;

        // Softly wrap back inside map center if ever pushed past plateau edge
        const mapMask = campusMapMask(b.iuvX, b.iuvY);
        if (mapMask <= 0.01) {
          if (b.life >= 0) {
            this.birds.splice(i, 1);
            continue;
          }
          // Re-enter gently from opposite side of campus plateau
          b.iuvX = 0.52 - (b.iuvX - 0.52) * 0.72;
          b.iuvY = 0.42 - (b.iuvY - 0.42) * 0.72;
          continue;
        }

        const lifeFade = b.life >= 0 ? Math.sin((b.life / b.maxLife) * Math.PI) : 1;
        const alpha = birdDayVis * mapMask * lifeFade;
        if (alpha <= 0.03) continue;

        const pt = proj.toScreen(b.iuvX, b.iuvY);
        const wingSpan = b.size * s;
        const flap = Math.sin(b.wingPhase) * wingSpan * 0.58;
        const heading = Math.atan2(b.vy, b.vx) * 0.18;

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(heading);
        ctx.globalAlpha = alpha;
        ctx.lineWidth = Math.max(1.0, 1.25 * s);
        ctx.beginPath();
        ctx.moveTo(-wingSpan, -flap * 0.65);
        ctx.quadraticCurveTo(-wingSpan * 0.45, -wingSpan * 0.45 - flap * 0.35, 0, 0);
        ctx.quadraticCurveTo(wingSpan * 0.45, -wingSpan * 0.45 - flap * 0.35, wingSpan, -flap * 0.65);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------
    // 7. INTERACTIVE TAP WATER RIPPLES (Strictly Over Campus Map)
    // -----------------------------------------------------------------
    if (this.tapRipples.length > 0) {
      ctx.save();
      for (let i = this.tapRipples.length - 1; i >= 0; i--) {
        const rp = this.tapRipples[i];
        rp.age += dt;
        if (rp.age < 0) continue;
        if (rp.age >= rp.maxAge) {
          this.tapRipples.splice(i, 1);
          continue;
        }
        const mask = campusMapMask(rp.iuvX, rp.iuvY);
        if (mask <= 0.02) continue;

        const t = rp.age / rp.maxAge;
        const pt = proj.toScreen(rp.iuvX, rp.iuvY);
        const rx = (2 + t * rp.maxRadius) * s;
        const ry = rx * 0.44;
        const alpha = (1 - t) * 0.72 * mask;
        ctx.strokeStyle = `rgba(215, 240, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 1.35 * s * (1 - t * 0.4));
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------
    // 8. INTERACTIVE TAP SCATTERED LEAVES / PETALS (Over Campus Map)
    // -----------------------------------------------------------------
    if (this.tapLeaves.length > 0) {
      ctx.save();
      for (let i = this.tapLeaves.length - 1; i >= 0; i--) {
        const lf = this.tapLeaves[i];
        lf.age += dt;
        if (lf.age >= lf.maxAge) {
          this.tapLeaves.splice(i, 1);
          continue;
        }
        lf.vx = lf.vx * Math.exp(-dt * 1.1) + p.windVelX * 0.9 * dt;
        lf.vy = lf.vy * Math.exp(-dt * 1.2) + 0.028 * dt;
        lf.iuvX += lf.vx * dt;
        lf.iuvY += lf.vy * dt;
        lf.rot += lf.rotSpeed * dt;

        const mask = campusMapMask(lf.iuvX, lf.iuvY);
        if (mask <= 0.02) continue;

        const t = lf.age / lf.maxAge;
        const pt = proj.toScreen(lf.iuvX, lf.iuvY);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(lf.rot);
        ctx.globalAlpha = (1 - t) * 0.92 * mask;
        ctx.fillStyle = lf.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, lf.size * s * 1.25, lf.size * s * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  private updateAndDrawBus(
    ctx: CanvasRenderingContext2D,
    dt: number,
    p: DioramaRenderParams,
    proj: IslandProjector,
    reducedMotion: boolean
  ) {
    const a = BUS_WAYPOINTS[this.busSegIdx];
    const nextIdx = (this.busSegIdx + 1) % BUS_WAYPOINTS.length;
    const b = BUS_WAYPOINTS[nextIdx];

    if (!reducedMotion) {
      if (this.busPauseTimer > 0) {
        this.busPauseTimer -= dt;
      } else {
        const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 0.05;
        const speedUvPerSec = 0.022; // calm, realistic miniature campus shuttle pace
        this.busSegT += (speedUvPerSec * dt) / segLen;
        if (this.busSegT >= 1) {
          this.busSegT = 0;
          this.busSegIdx = nextIdx;
          if (b.stopSec) {
            this.busPauseTimer = b.stopSec;
          }
        }
      }
    }

    const curA = BUS_WAYPOINTS[this.busSegIdx];
    const curB = BUS_WAYPOINTS[(this.busSegIdx + 1) % BUS_WAYPOINTS.length];
    const bx = curA.x + (curB.x - curA.x) * this.busSegT;
    const by = curA.y + (curB.y - curA.y) * this.busSegT;

    const pt = proj.toScreen(bx, by);
    const ptAhead = proj.toScreen(curB.x, curB.y);
    const angle = Math.atan2(ptAhead.y - pt.y, ptAhead.x - pt.x);
    const s = proj.unitScale;
    const nightVis = Math.max(0, Math.min(1, (0.58 - p.daylight) / 0.42));

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(angle);

    // 1. Warm miniature headlight beam at dusk & night
    if (nightVis > 0.04) {
      const beamLen = 20 * s;
      const beamW = 6.2 * s;
      const grad = ctx.createLinearGradient(3.5 * s, 0, 3.5 * s + beamLen, 0);
      grad.addColorStop(0, `rgba(255, 246, 200, ${(0.58 * nightVis).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(255, 232, 165, ${(0.22 * nightVis).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 232, 165, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(3.2 * s, -1.3 * s);
      ctx.lineTo(3.2 * s + beamLen, -beamW);
      ctx.lineTo(3.2 * s + beamLen, beamW);
      ctx.lineTo(3.2 * s, 1.3 * s);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Soft contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 1.0 * s, 4.4 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Miniature isometric K7AÜ shuttle body (crisp white roof + burgundy accent)
    const bw = 7.4 * s;
    const bh = 3.2 * s;
    const bodyShade = p.daylight < 0.3 ? '#cbd5e1' : '#f8fafc';
    ctx.fillStyle = bodyShade;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 1.1 * s);
    ctx.fill();

    // Burgundy K7AÜ university stripe along roof/side
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(-bw * 0.34, -bh * 0.24, bw * 0.56, bh * 0.48);

    // Front windshield
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bw * 0.26, -bh * 0.38, bw * 0.16, bh * 0.76);

    // Subtle ruby brake/tail lights at dusk & night
    if (nightVis > 0.04) {
      ctx.fillStyle = `rgba(248, 113, 113, ${(0.9 * nightVis).toFixed(3)})`;
      ctx.fillRect(-bw * 0.52, -bh * 0.38, 1.1 * s, 1.0 * s);
      ctx.fillRect(-bw * 0.52, bh * 0.06, 1.1 * s, 1.0 * s);
    }

    ctx.restore();
  }

  private drawCampusFlag(
    ctx: CanvasRenderingContext2D,
    elapsed: number,
    p: DioramaRenderParams,
    proj: IslandProjector
  ) {
    // Anchored at Central Circular Plaza Monument (0.575, 0.365)
    const base = proj.toScreen(0.575, 0.365);
    const s = proj.unitScale;
    const poleH = 14.5 * s;
    const windDir = p.windVelX >= 0 ? 1 : -1;
    const windRatio = Math.max(0.18, Math.min(1.0, p.windSpeedKmh / 36));
    const flagLen = (5.8 + windRatio * 4.8) * s;
    const flagH = 4.2 * s;
    const flutterSpeed = 4.2 + windRatio * 7.5;
    const flutterAmp = (0.7 + windRatio * 1.45) * s;
    const droop = (1 - windRatio) * 1.8 * s;

    ctx.save();
    // Flagpole shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = Math.max(0.8, 1.0 * s);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x + 4.5 * s, base.y + 1.5 * s);
    ctx.stroke();

    // Slender metallic pole
    ctx.strokeStyle = p.daylight < 0.3 ? 'rgba(226, 232, 240, 0.75)' : 'rgba(248, 250, 252, 0.92)';
    ctx.lineWidth = Math.max(1.0, 1.25 * s);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x, base.y - poleH);
    ctx.stroke();

    // Animated cloth-wave crimson Turkish flag
    const topY = base.y - poleH + 0.8 * s;
    const segs = 6;
    ctx.fillStyle = p.daylight < 0.3 ? '#b91c1c' : '#dc2626';
    ctx.beginPath();
    ctx.moveTo(base.x, topY);
    for (let i = 1; i <= segs; i++) {
      const f = i / segs;
      const x = base.x + windDir * flagLen * f;
      const wave = Math.sin(elapsed * flutterSpeed - f * 4.2) * flutterAmp * f;
      const y = topY + wave + droop * f * f;
      ctx.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const f = i / segs;
      const x = base.x + windDir * flagLen * f;
      const wave = Math.sin(elapsed * flutterSpeed - f * 4.2) * flutterAmp * f;
      const y = topY + flagH + wave + droop * f * f;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Tiny white crescent hint in flag center
    const midF = 0.42;
    const midX = base.x + windDir * flagLen * midF;
    const midWave = Math.sin(elapsed * flutterSpeed - midF * 4.2) * flutterAmp * midF;
    const midY = topY + flagH * 0.5 + midWave + droop * midF * midF;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(midX, midY, Math.max(0.75, 0.95 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
