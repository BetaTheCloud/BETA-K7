import * as THREE from 'three';
import {
  type DioramaRenderParams,
  lerpParams,
} from '../dioramaShader';
import {
  CAMPUS_DIORAMA_IMAGE_URL,
  ISLAND_PLANE_HEIGHT,
  ISLAND_PLANE_WIDTH,
  ISLAND_WORLD_CENTER,
  ROAMING_CLOUD_ASSET_URLS,
} from './campusGlobeTypes';
import { createCampusIslandMaterial } from './campusIslandShader';
import {
  MAX_ROAMING_CLOUDS,
  createBirdFlockMaterial,
  createCampusWeatherFxMaterial,
  createLightningRibbonMaterial,
  createPhotorealCloudMaterial,
  createRainStreakMaterial,
  createSeasonalMoteMaterial,
  createSkyAtmosphereMaterial,
  createSnowParticleMaterial,
  createSplashRippleMaterial,
  createValleyMistMaterial,
} from './atmosphereShaders';

interface SkyFlock {
  x: number;
  baseY: number;
  z: number;
  dir: number;
  speed: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
}

interface SkyBird {
  flockIdx: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  size: number;
  phase: number;
  bobSpeed: number;
  baseAlpha: number;
}

interface RoamingCloud {
  x: number;
  baseY: number;
  y: number;
  z: number;
  baseRx: number;
  baseRy: number;
  baseRz: number;
  rx: number;
  ry: number;
  rz: number;
  coverageThreshold: number;
  speedMult: number;
  bobPhase: number;
  seed: number;
  weight: number;
  variantIdx: number;
  flipX: boolean;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

interface ValleyMistRibbon {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  baseX: number;
  baseY: number;
  z: number;
  driftAmp: number;
  phase: number;
}

interface SnowParticle {
  x: number;
  y: number;
  z: number;
  minY: number;
  speedY: number;
  phase: number;
  sway: number;
  size: number;
  baseAlpha: number;
}

interface RainParticle {
  x: number;
  y: number;
  z: number;
  targetY: number;
  landsOnCampus: boolean;
  speed: number;
  len: number;
  baseAlpha: number;
}

interface SplashRipple {
  x: number;
  y: number;
  progress: number;
  speed: number;
  size: number;
  active: boolean;
}

interface SeasonalMote {
  x: number;
  y: number;
  z: number;
  minY: number;
  maxY: number;
  speedY: number;
  driftX: number;
  phase: number;
  spinSpeed: number;
  angle: number;
  size: number;
  tintIdx: number;
}

export interface CampusGlobeCallbacks {
  onLoaded?: () => void;
  onThunder?: (intensity: number) => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class CampusGlassGlobeEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private callbacks: CampusGlobeCallbacks;

  // Strictly ordered photorealistic diorama render stack:
  // -20: True 3D Perspective Volumetric Sky Aura (Sun, Cratered Moon, Stars, Cirrus & Distant Horizon Aura)
  //  -2: Distant Atmospheric Rain & Snow Depth Curtain (behind the floating island)
  //   0: Hero 4K Floating Circular Campus Island (BFS RGBA, 4 seasons, 1:1 cloud shadows, night lighting)
  //  +2: Perimeter Valley Mist Ribbons & Wet-Surface Campus Splash Ripples
  //  +3: Crepuscular Sunbeams & Volumetric Virga Rain Curtains descending from active clouds
  // +4..13: 10 Photorealistic Roaming Cumulus Cloud Meshes (depth-sorted back-to-front, real-time Sun/Moon/weather relighting)
  // +20: Foreground Cloud-Born Rain Streaks, Soft Bokeh Snowflakes, Forked Lightning & Seasonal Petals/Leaves
  private skyMat: THREE.ShaderMaterial;
  private weatherFxMat: THREE.ShaderMaterial;
  private cloudPlaceholderTex: THREE.DataTexture;
  private cloudTextures: Array<THREE.CanvasTexture | null> = [null, null, null];

  private islandGroup: THREE.Group;
  private islandMesh: THREE.Mesh;
  private islandMaterial: THREE.ShaderMaterial;
  private islandTexture: THREE.Texture | null = null;
  private currentIslandY: number = ISLAND_WORLD_CENTER.y;

  private mistRibbons: ValleyMistRibbon[] = [];
  private roamingClouds: RoamingCloud[] = [];

  private lightningMesh: THREE.Mesh;
  private lightningMat: THREE.ShaderMaterial;
  private lightningGlow = 0;
  private lightningPulseAge = 99;
  private lightningPosUv = new THREE.Vector2(0.5, 0.80);
  private lightningGroundUv = new THREE.Vector2(0.5, 0.56);
  private lightningCloudIdx = -1;
  private nextLightningIn = 2.0;

  private splashPoints: THREE.Points;
  private splashMat: THREE.ShaderMaterial;
  private splashPositions: Float32Array;
  private splashProgress: Float32Array;
  private splashSizes: Float32Array;
  private splashPool: SplashRipple[] = [];
  private nextSplashIdx = 0;

  private bgSnowPoints: THREE.Points;
  private bgSnowMat: THREE.ShaderMaterial;
  private bgSnowPositions: Float32Array;
  private bgSnowAlphas: Float32Array;
  private bgSnowParticles: SnowParticle[] = [];

  private snowPoints: THREE.Points;
  private snowMat: THREE.ShaderMaterial;
  private snowPositions: Float32Array;
  private snowAlphas: Float32Array;
  private snowParticles: SnowParticle[] = [];

  private bgRainLines: THREE.LineSegments;
  private bgRainMat: THREE.ShaderMaterial;
  private bgRainPositions: Float32Array;
  private bgRainAlphas: Float32Array;
  private bgRainParticles: RainParticle[] = [];

  private rainLines: THREE.LineSegments;
  private rainMat: THREE.ShaderMaterial;
  private rainPositions: Float32Array;
  private rainAlphas: Float32Array;
  private rainParticles: RainParticle[] = [];

  private motePoints: THREE.Points;
  private moteMat: THREE.ShaderMaterial;
  private motePositions: Float32Array;
  private moteAlphas: Float32Array;
  private moteColors: Float32Array;
  private moteAngles: Float32Array;
  private motes: SeasonalMote[] = [];

  private birdPoints: THREE.Points;
  private birdMat: THREE.ShaderMaterial;
  private birdPositions: Float32Array;
  private birdAlphas: Float32Array;
  private birdBanks: Float32Array;
  private birdFlocks: SkyFlock[] = [];
  private birds: SkyBird[] = [];

  // Gentle 2.5D Depth Parallax & Adaptive-Dynamic Zoom Kinematics
  private currentParallaxX = 0;
  private targetParallaxX = 0;
  private currentParallaxY = 0;
  private targetParallaxY = 0;
  private baseDistance = 7.25;
  private userZoomOffset = 0;
  private currentDistance = 7.25;
  private targetDistance = 7.25;
  private baseCameraY = -0.02;
  private currentCameraY = -0.02;
  private parallaxScale = 1.0;
  private hasSized = false;

  // Weather & Animation State
  private targetParams: DioramaRenderParams;
  private currentParams: DioramaRenderParams;
  private windOffset = new THREE.Vector2(0, 0);
  private skyTintColor = new THREE.Color('#4a86be');
  private recentRainMemory = 0;
  private rainbowStrength = 0;
  private elapsed = 0;
  private lastTs = 0;
  private frameId = 0;
  private disposed = false;
  private paused = false;
  private reducedMotion = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialParams: DioramaRenderParams,
    callbacks: CampusGlobeCallbacks = {}
  ) {
    this.container = container;
    this.targetParams = { ...initialParams };
    this.currentParams = { ...initialParams };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // 1. WebGLRenderer (all custom shaders output true perceptual sRGB directly)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Frontal Isometric Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.2, 80);

    // 3. Layer -20: True 3D Perspective Volumetric Sky & Cloud Dome
    const fullScreenGeo = new THREE.PlaneGeometry(2, 2);
    this.skyMat = createSkyAtmosphereMaterial(this.isSoftwareGl);
    const skyQuad = new THREE.Mesh(fullScreenGeo, this.skyMat);
    skyQuad.renderOrder = -20;
    skyQuad.frustumCulled = false;
    this.scene.add(skyQuad);

    // 3B. Placeholder texture + 10 photorealistic roaming cumulus cloud meshes over the campus
    this.cloudPlaceholderTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    this.cloudPlaceholderTex.needsUpdate = true;
    this.buildRoamingCloudFleet();

    // 4. Layer -2: Distant Atmospheric Precipitation Curtain (behind floating island for 3D depth)
    const bgSnow = this.buildSnowSystem(170, -2, true);
    this.bgSnowPoints = bgSnow.points;
    this.bgSnowMat = bgSnow.material;
    this.bgSnowPositions = bgSnow.positions;
    this.bgSnowAlphas = bgSnow.alphas;
    this.bgSnowParticles = bgSnow.particles;
    this.scene.add(this.bgSnowPoints);

    const bgRain = this.buildRainSystem(160, -2, true);
    this.bgRainLines = bgRain.lines;
    this.bgRainMat = bgRain.material;
    this.bgRainPositions = bgRain.positions;
    this.bgRainAlphas = bgRain.alphas;
    this.bgRainParticles = bgRain.particles;
    this.scene.add(this.bgRainLines);

    // 5. Layer 0: Hero 4K Floating Circular Campus Island (BFS flood-fill RGBA)
    this.islandGroup = new THREE.Group();
    this.islandGroup.position.set(ISLAND_WORLD_CENTER.x, ISLAND_WORLD_CENTER.y, ISLAND_WORLD_CENTER.z);
    this.islandMaterial = createCampusIslandMaterial();
    const islandGeo = new THREE.PlaneGeometry(ISLAND_PLANE_WIDTH, ISLAND_PLANE_HEIGHT, 1, 1);
    this.islandMesh = new THREE.Mesh(islandGeo, this.islandMaterial);
    this.islandMesh.renderOrder = 0;
    this.islandGroup.add(this.islandMesh);
    this.scene.add(this.islandGroup);

    // 6. Layer +2: Perimeter Valley Mist Ribbons, Soaring Sky Bird Flocks & Wet-Surface Campus Splash Ripples
    this.buildValleyMistRibbons();

    const birdSys = this.buildBirdFlockSystem();
    this.birdPoints = birdSys.points;
    this.birdMat = birdSys.material;
    this.birdPositions = birdSys.positions;
    this.birdAlphas = birdSys.alphas;
    this.birdBanks = birdSys.banks;
    this.scene.add(this.birdPoints);

    const splash = this.buildSplashSystem();
    this.splashPoints = splash.points;
    this.splashMat = splash.material;
    this.splashPositions = splash.positions;
    this.splashProgress = splash.progress;
    this.splashSizes = splash.sizes;
    this.scene.add(this.splashPoints);

    // 7. Layer +3: Crepuscular Sunbeams & Cloud-Anchored Volumetric Virga Rain Curtains
    this.weatherFxMat = createCampusWeatherFxMaterial();
    const weatherFxQuad = new THREE.Mesh(fullScreenGeo, this.weatherFxMat);
    weatherFxQuad.renderOrder = 3;
    weatherFxQuad.frustumCulled = false;
    this.scene.add(weatherFxQuad);

    // 7B. Layer +20: Foreground Cloud-Born Rain, Snow, Glowing Forked Lightning & Seasonal Motes
    const bolt = this.buildLightningSystem();
    this.lightningMesh = bolt.mesh;
    this.lightningMat = bolt.material;
    this.lightningMesh.renderOrder = 20;
    this.scene.add(this.lightningMesh);

    const snow = this.buildSnowSystem(290, 20, false);
    this.snowPoints = snow.points;
    this.snowMat = snow.material;
    this.snowPositions = snow.positions;
    this.snowAlphas = snow.alphas;
    this.snowParticles = snow.particles;
    this.scene.add(this.snowPoints);

    const rain = this.buildRainSystem(320, 20, false);
    this.rainLines = rain.lines;
    this.rainMat = rain.material;
    this.rainPositions = rain.positions;
    this.rainAlphas = rain.alphas;
    this.rainParticles = rain.particles;
    this.scene.add(this.rainLines);

    const mote = this.buildSeasonalMoteSystem();
    this.motePoints = mote.points;
    this.moteMat = mote.material;
    this.motePositions = mote.positions;
    this.moteAlphas = mote.alphas;
    this.moteColors = mote.colors;
    this.moteAngles = mote.angles;
    this.motePoints.renderOrder = 20;
    this.scene.add(this.motePoints);

    // 8. Load & extract the 4K hero campus island + the 3 photorealistic studio cloud textures
    this.loadHeroCampusTexture();
    this.loadPhotorealCloudTextures();

    // 9. Initial sizing & frame
    this.handleResize();
    this.updateCameraTransform();
    this.updateRoamingClouds(0, 0);
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.lastTs = performance.now();
    this.scheduleNextFrame();
  }

  private getIslandTopBounds(x: number): { yFront: number; yBack: number; inside: boolean } {
    const rx = 2.46;
    const ry = 1.04;
    const nx = x / rx;
    if (Math.abs(nx) >= 0.995) {
      return { yFront: this.currentIslandY + 0.16, yBack: this.currentIslandY + 0.16, inside: false };
    }
    const halfH = Math.sqrt(Math.max(0, 1 - nx * nx)) * ry;
    const centerY = this.currentIslandY + 0.16;
    return {
      yFront: centerY - halfH + 0.08,
      yBack: centerY + halfH - 0.10,
      inside: true,
    };
  }

  private buildRoamingCloudFleet(): void {
    // Variant 0 = wide classic cumulus, Variant 1 = airy soft fair-weather cotton, Variant 2 = towering congestus/stormhead
    const specs: Array<{
      x: number;
      y: number;
      z: number;
      rx: number;
      ry: number;
      rz: number;
      thresh: number;
      speed: number;
      seed: number;
      variant: number;
      flipX: boolean;
    }> = [
      // Clear & fair-weather airy cotton clouds
      { x: -1.42, y: 1.62, z: -0.18, rx: 0.58, ry: 0.28, rz: 0.44, thresh: 0.05, speed: 0.90, seed: 1.3,  variant: 1, flipX: false },
      { x:  1.32, y: 1.56, z:  0.04, rx: 0.56, ry: 0.27, rz: 0.42, thresh: 0.09, speed: 1.04, seed: 2.7,  variant: 0, flipX: true  },
      // Partly cloudy sculpted cumulus drifting cleanly above campus plateau & mosque
      { x: -0.10, y: 1.74, z: -0.26, rx: 0.72, ry: 0.34, rz: 0.50, thresh: 0.24, speed: 0.84, seed: 4.1,  variant: 0, flipX: false },
      { x: -2.08, y: 1.30, z:  0.24, rx: 0.56, ry: 0.27, rz: 0.42, thresh: 0.32, speed: 1.12, seed: 5.9,  variant: 1, flipX: true  },
      { x:  1.92, y: 1.38, z:  0.18, rx: 0.64, ry: 0.30, rz: 0.46, thresh: 0.40, speed: 1.00, seed: 7.4,  variant: 0, flipX: false },
      // Fog / drizzle / snow / overcast expanding cumulus deck
      { x:  0.62, y: 1.50, z:  0.10, rx: 0.74, ry: 0.35, rz: 0.52, thresh: 0.52, speed: 0.95, seed: 9.2,  variant: 2, flipX: false },
      { x: -1.06, y: 1.42, z:  0.15, rx: 0.76, ry: 0.36, rz: 0.52, thresh: 0.60, speed: 1.06, seed: 11.5, variant: 0, flipX: true  },
      { x:  2.26, y: 1.66, z: -0.10, rx: 0.80, ry: 0.38, rz: 0.54, thresh: 0.68, speed: 0.88, seed: 13.8, variant: 2, flipX: true  },
      // Heavy rain & towering cumulonimbus stormheads
      { x: -2.32, y: 1.58, z: -0.14, rx: 0.82, ry: 0.39, rz: 0.56, thresh: 0.76, speed: 1.02, seed: 16.1, variant: 2, flipX: false },
      { x:  0.12, y: 1.68, z:  0.02, rx: 0.88, ry: 0.42, rz: 0.60, thresh: 0.84, speed: 0.92, seed: 18.7, variant: 2, flipX: true  },
    ];

    // Sort back-to-front by Z so painter's renderOrder (4..13) is 100% physically ordered
    const sorted = specs.slice(0, MAX_ROAMING_CLOUDS).sort((a, b) => a.z - b.z);
    const sharedGeo = new THREE.PlaneGeometry(1, 1);

    this.roamingClouds = sorted.map((s, idx) => {
      const material = createPhotorealCloudMaterial(this.cloudPlaceholderTex, s.seed, s.flipX);
      const mesh = new THREE.Mesh(sharedGeo, material);
      mesh.renderOrder = 4 + idx;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);

      return {
        x: s.x,
        baseY: s.y,
        y: s.y,
        z: s.z,
        baseRx: s.rx,
        baseRy: s.ry,
        baseRz: s.rz,
        rx: s.rx,
        ry: s.ry,
        rz: s.rz,
        coverageThreshold: s.thresh,
        speedMult: s.speed,
        bobPhase: idx * 1.37,
        seed: s.seed,
        weight: 0,
        variantIdx: s.variant,
        flipX: s.flipX,
        mesh,
        material,
      };
    });
  }

  private pickActiveWeatherCloud(preferCenter: boolean): { cloud: RoamingCloud; index: number } | null {
    let totalWeight = 0;
    for (let i = 0; i < this.roamingClouds.length; i++) {
      const c = this.roamingClouds[i];
      if (c.weight <= 0.16) continue;
      const centerBonus = preferCenter ? Math.max(0.15, 1 - Math.abs(c.x) / 2.6) : 1.0;
      totalWeight += c.weight * c.rx * centerBonus;
    }
    if (totalWeight <= 0.001) return null;

    let r = Math.random() * totalWeight;
    for (let i = 0; i < this.roamingClouds.length; i++) {
      const c = this.roamingClouds[i];
      if (c.weight <= 0.16) continue;
      const centerBonus = preferCenter ? Math.max(0.15, 1 - Math.abs(c.x) / 2.6) : 1.0;
      r -= c.weight * c.rx * centerBonus;
      if (r <= 0) return { cloud: c, index: i };
    }
    return this.roamingClouds[0] ? { cloud: this.roamingClouds[0], index: 0 } : null;
  }

  private updateRoamingClouds(dt: number, floatBreath: number): void {
    const p = this.currentParams;
    const effCov = Math.max(
      p.cloudCoverage,
      p.rainAmount * 0.88,
      p.snowAmount * 0.84,
      p.stormAmount * 0.98
    );

    // Serene, realistic slow cloud drift across the floating island airspace
    // (~0.042 u/s in calm weather -> ~0.135 u/s in fierce storm gusts)
    const windSign = p.windVelX >= 0 ? 1 : -1;
    const baseSpeed = (0.036 + Math.min(1.0, p.windSpeedKmh / 48) * 0.068 + p.stormAmount * 0.042) * windSign;
    const roamBound = 3.28;

    const swellX = 1.0 + p.rainAmount * 0.18 + p.stormAmount * 0.16 + p.snowAmount * 0.12;
    const swellY = 1.0 + p.rainAmount * 0.12 + p.stormAmount * 0.22;
    const swellZ = 1.0 + p.rainAmount * 0.12 + p.stormAmount * 0.14;
    const fogDrop = p.fogAmount * (1.0 - p.stormAmount * 0.65) * 0.24;

    const fxPosUniforms = this.weatherFxMat.uniforms.uCloudPosRad.value as THREE.Vector4[];
    const fxShapeUniforms = this.weatherFxMat.uniforms.uCloudShape.value as THREE.Vector4[];
    const iPosUniforms = this.islandMaterial.uniforms.uCloudPosRad.value as THREE.Vector4[];
    const iShapeUniforms = this.islandMaterial.uniforms.uCloudShape.value as THREE.Vector4[];

    for (let i = 0; i < this.roamingClouds.length; i++) {
      const c = this.roamingClouds[i];

      if (!this.reducedMotion) {
        c.x += baseSpeed * c.speedMult * dt;
        if (c.x > roamBound) c.x -= roamBound * 2;
        else if (c.x < -roamBound) c.x += roamBound * 2;
      }

      // Gentle buoyant vertical breathing & soft dome arc over the circular campus island
      const domeArc = Math.max(0, 1 - (c.x / 3.15) * (c.x / 3.15)) * 0.075;
      const bob = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.28 + c.bobPhase) * 0.022;
      c.y = c.baseY + domeArc + bob + floatBreath * 0.55 - fogDrop;

      const morph = this.reducedMotion ? 1.0 : 1.0 + Math.sin(this.elapsed * 0.22 + c.seed) * 0.025;
      c.rx = c.baseRx * swellX * morph;
      c.ry = c.baseRy * swellY * (2.0 - morph);
      c.rz = c.baseRz * swellZ;

      // Smooth activation by live cloudCoverage + graceful fade-in/out at island airspace perimeter
      const covVis = smoothstep(c.coverageThreshold - 0.08, c.coverageThreshold + 0.18, effCov);
      const edgeFade = smoothstep(roamBound, 2.15, Math.abs(c.x));
      // Keep clear-day fair-weather clouds airy & delicate; full lush body on cloudy/rain/storm/snow
      const clearSoften = c.coverageThreshold <= 0.10 && effCov < 0.22
        ? THREE.MathUtils.lerp(0.68, 0.94, effCov / 0.22)
        : 0.94;
      c.weight = covVis * edgeFade * clearSoften;

      fxPosUniforms[i].set(c.x, c.y, c.z, c.rx);
      fxShapeUniforms[i].set(c.ry, c.rz, c.weight, c.seed);
      iPosUniforms[i].set(c.x, c.y, c.z, c.rx);
      iShapeUniforms[i].set(c.ry, c.rz, c.weight, c.seed);

      // Update the 3D photorealistic cloud billboard mesh & weather relighting uniforms
      const isVisible = c.weight > 0.01;
      c.mesh.visible = isVisible;
      if (isVisible) {
        // Maintain natural 16:9 studio photograph aspect ratio so zero stretching occurs
        const planeW = c.rx * 3.05;
        const planeH = planeW * (9 / 16) * (c.variantIdx === 2 ? 1.04 : 1.0);
        c.mesh.position.set(c.x, c.y, c.z);
        c.mesh.scale.set(planeW, planeH, 1);

        const u = c.material.uniforms;
        u.uTime.value = this.elapsed;
        u.uOpacity.value = c.weight;
        u.uParallax.value.set(this.currentParallaxX, this.currentParallaxY);
        u.uDaylight.value = p.daylight;
        u.uGoldenHour.value = p.goldenHour;
        u.uSunSide.value = p.sunSide;
        u.uSunElevation.value = p.sunElevation;
        u.uCloudDarkness.value = p.cloudDarkness;
        u.uRainAmount.value = p.rainAmount;
        u.uSnowAmount.value = p.snowAmount;
        u.uStormAmount.value = p.stormAmount;
        u.uWinterChill.value = p.winterChill;
        u.uLocalLightning.value = i === this.lightningCloudIdx ? this.lightningGlow : 0;
        u.uGlobalLightning.value = this.lightningGlow;
      }
    }
  }

  private buildValleyMistRibbons(): void {
    const specs = [
      { x: -2.12, y: -0.42, z: 0.08, w: 2.18, h: 0.84, driftAmp: 0.22, seed: 2.1 },
      { x: 2.14,  y: -0.38, z: 0.08, w: 2.22, h: 0.86, driftAmp: 0.24, seed: 5.7 },
      { x: -1.36, y: -0.92, z: 0.10, w: 2.08, h: 0.78, driftAmp: 0.18, seed: 9.4 },
      { x: 1.40,  y: -0.90, z: 0.10, w: 2.10, h: 0.78, driftAmp: 0.18, seed: 13.8 },
      { x: -0.42, y: 0.58,  z: 0.06, w: 2.40, h: 0.72, driftAmp: 0.26, seed: 18.3 },
      { x: 0.62,  y: 0.54,  z: 0.06, w: 2.35, h: 0.70, driftAmp: 0.24, seed: 22.9 },
    ];

    const sharedGeo = new THREE.PlaneGeometry(1, 1);

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const material = createValleyMistMaterial(s.seed);
      const mesh = new THREE.Mesh(sharedGeo, material);
      mesh.scale.set(s.w, s.h, 1);
      mesh.position.set(s.x, s.y, s.z);
      mesh.renderOrder = 2;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);

      this.mistRibbons.push({
        mesh,
        material,
        baseX: s.x,
        baseY: s.y,
        z: s.z,
        driftAmp: s.driftAmp,
        phase: i * 1.45,
      });
    }
  }

  private buildSplashSystem(): {
    points: THREE.Points;
    material: THREE.ShaderMaterial;
    positions: Float32Array;
    progress: Float32Array;
    sizes: Float32Array;
  } {
    const count = 72;
    const positions = new Float32Array(count * 3);
    const progress = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this.splashPool.push({
        x: 0,
        y: -99,
        progress: 1,
        speed: 2.8,
        size: 3.2,
        active: false,
      });
      positions[i * 3 + 1] = -99;
      progress[i] = 1;
      sizes[i] = 3.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const material = createSplashRippleMaterial();
    material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();

    const points = new THREE.Points(geo, material);
    points.renderOrder = 2;
    points.frustumCulled = false;
    points.visible = false;
    return { points, material, positions, progress, sizes };
  }

  private spawnSplashAt(x: number, y: number): void {
    const s = this.splashPool[this.nextSplashIdx];
    this.nextSplashIdx = (this.nextSplashIdx + 1) % this.splashPool.length;
    s.x = x;
    s.y = y;
    s.progress = 0.02;
    s.speed = 2.4 + Math.random() * 1.4;
    s.size = 2.5 + Math.random() * 2.0;
    s.active = true;
  }

  private buildSnowSystem(
    count: number,
    renderOrder: number,
    isBackdrop: boolean
  ): {
    points: THREE.Points;
    material: THREE.ShaderMaterial;
    positions: Float32Array;
    alphas: Float32Array;
    particles: SnowParticle[];
  } {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const particles: SnowParticle[] = [];

    for (let i = 0; i < count; i++) {
      const depth = Math.random();
      const sp: SnowParticle = {
        x: 0,
        y: 0,
        z: isBackdrop ? -0.35 - depth * 0.45 : 0.15 + depth * 0.28,
        minY: -1.85,
        speedY: (isBackdrop ? 0.24 : 0.36) + depth * 0.32 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2,
        sway: (isBackdrop ? 0.12 : 0.18) + depth * 0.20,
        size: isBackdrop ? 1.1 + depth * 1.4 : 1.5 + depth * 2.5,
        baseAlpha: isBackdrop ? 0.26 + depth * 0.26 : 0.44 + depth * 0.46,
      };
      this.respawnSnow(sp, isBackdrop, true);
      particles.push(sp);
      positions[i * 3] = sp.x;
      positions[i * 3 + 1] = sp.y;
      positions[i * 3 + 2] = sp.z;
      sizes[i] = sp.size;
      alphas[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const material = createSnowParticleMaterial();
    material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();

    const points = new THREE.Points(geo, material);
    points.renderOrder = renderOrder;
    points.frustumCulled = false;
    points.visible = false;
    return { points, material, positions, alphas, particles };
  }

  private buildRainSystem(
    count: number,
    renderOrder: number,
    isBackdrop: boolean
  ): {
    lines: THREE.LineSegments;
    material: THREE.ShaderMaterial;
    positions: Float32Array;
    alphas: Float32Array;
    particles: RainParticle[];
  } {
    const positions = new Float32Array(count * 6);
    const alphas = new Float32Array(count * 2);
    const particles: RainParticle[] = [];

    for (let i = 0; i < count; i++) {
      const depth = Math.random();
      const rp: RainParticle = {
        x: 0,
        y: 0,
        z: isBackdrop ? -0.35 - depth * 0.45 : 0.15 + depth * 0.22,
        targetY: -2.6,
        landsOnCampus: false,
        speed: (isBackdrop ? 2.5 : 3.4) + depth * 2.1 + Math.random() * 0.65,
        len: (isBackdrop ? 0.13 : 0.18) + depth * 0.15,
        baseAlpha: isBackdrop ? 0.16 + depth * 0.22 : 0.30 + depth * 0.50,
      };
      this.respawnRain(rp, isBackdrop, true);
      particles.push(rp);
      positions[i * 6 + 1] = -99;
      positions[i * 6 + 4] = -99;
      alphas[i * 2] = 0;
      alphas[i * 2 + 1] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const material = createRainStreakMaterial();
    const lines = new THREE.LineSegments(geo, material);
    lines.renderOrder = renderOrder;
    lines.frustumCulled = false;
    lines.visible = false;
    return { lines, material, positions, alphas, particles };
  }

  private respawnSnow(sp: SnowParticle, isBackdrop: boolean, randomHeight: boolean): void {
    const picked = this.pickActiveWeatherCloud(false);
    const cloud = picked?.cloud ?? null;
    if (cloud) {
      const spread = isBackdrop ? 1.85 : 1.60;
      sp.x = THREE.MathUtils.clamp(
        cloud.x + (Math.random() - 0.5) * cloud.rx * spread,
        isBackdrop ? -3.4 : -2.95,
        isBackdrop ? 3.4 : 2.95
      );
      const spawnTop = cloud.y - cloud.ry * (0.05 + Math.random() * 0.35);
      const bounds = this.getIslandTopBounds(sp.x);
      sp.minY = !isBackdrop && bounds.inside && Math.random() < 0.78
        ? THREE.MathUtils.lerp(bounds.yFront, bounds.yBack, Math.random())
        : -1.85;
      sp.y = randomHeight
        ? THREE.MathUtils.lerp(sp.minY, spawnTop, Math.random())
        : spawnTop;
    } else {
      const spanX = isBackdrop ? 6.2 : 5.4;
      sp.x = (Math.random() - 0.5) * spanX;
      const spawnTop = 1.75 + Math.random() * 0.35;
      sp.minY = -1.85;
      sp.y = randomHeight ? THREE.MathUtils.lerp(sp.minY, spawnTop, Math.random()) : spawnTop;
    }
  }

  private respawnRain(rp: RainParticle, isBackdrop: boolean, randomHeight: boolean): void {
    const picked = this.pickActiveWeatherCloud(false);
    const cloud = picked?.cloud ?? null;
    let spawnTop = 1.78 + Math.random() * 0.28;

    if (cloud) {
      const spread = isBackdrop ? 1.72 : 1.46;
      rp.x = THREE.MathUtils.clamp(
        cloud.x + (Math.random() - 0.5) * cloud.rx * spread,
        isBackdrop ? -3.3 : -2.75,
        isBackdrop ? 3.3 : 2.75
      );
      spawnTop = cloud.y - cloud.ry * (0.12 + Math.random() * 0.42);
    } else {
      const spanX = isBackdrop ? 5.8 : 5.0;
      rp.x = (Math.random() - 0.5) * spanX;
    }

    if (!isBackdrop && Math.abs(rp.x) < 2.42 && Math.random() < 0.84) {
      const bounds = this.getIslandTopBounds(rp.x);
      if (bounds.inside) {
        rp.landsOnCampus = true;
        rp.targetY = THREE.MathUtils.lerp(bounds.yFront, bounds.yBack, Math.random());
      } else {
        rp.landsOnCampus = false;
        rp.targetY = -1.95;
      }
    } else {
      rp.landsOnCampus = false;
      rp.targetY = -1.95;
    }

    rp.y = randomHeight
      ? THREE.MathUtils.lerp(rp.targetY, spawnTop, Math.random())
      : spawnTop;
  }

  private buildSeasonalMoteSystem(): {
    points: THREE.Points;
    material: THREE.ShaderMaterial;
    positions: Float32Array;
    alphas: Float32Array;
    colors: Float32Array;
    angles: Float32Array;
  } {
    const count = 40;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const angles = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 4.2;
      const bounds = this.getIslandTopBounds(rx);
      const minY = bounds.yFront;
      const maxY = bounds.yBack + 0.18;
      const m: SeasonalMote = {
        x: rx,
        y: THREE.MathUtils.lerp(minY, maxY, Math.random()),
        z: 0.14 + Math.random() * 0.08,
        minY,
        maxY,
        speedY: 0.07 + Math.random() * 0.09,
        driftX: 0.14 + Math.random() * 0.16,
        phase: Math.random() * Math.PI * 2,
        spinSpeed: (Math.random() - 0.5) * 3.0,
        angle: Math.random() * Math.PI * 2,
        size: 1.8 + Math.random() * 1.8,
        tintIdx: i % 3,
      };
      this.motes.push(m);
      positions[i * 3 + 1] = -99;
      sizes[i] = m.size;
      alphas[i] = 0;
      colors[i * 3] = 1;
      colors[i * 3 + 1] = 0.7;
      colors[i * 3 + 2] = 0.25;
      angles[i] = m.angle;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));

    const material = createSeasonalMoteMaterial();
    material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();

    const points = new THREE.Points(geo, material);
    points.renderOrder = 4;
    points.frustumCulled = false;
    points.visible = false;
    return { points, material, positions, alphas, colors, angles };
  }

  private buildBirdFlockSystem(): {
    points: THREE.Points;
    material: THREE.ShaderMaterial;
    positions: Float32Array;
    alphas: Float32Array;
    banks: Float32Array;
  } {
    // Two organic soaring flocks gliding calmly across the sky above/behind the campus horizon
    this.birdFlocks = [
      {
        x: -2.6,
        baseY: 1.48,
        z: -0.45,
        dir: 1,
        speed: 0.24,
        waveAmp: 0.14,
        waveFreq: 0.42,
        phase: 0.6,
      },
      {
        x: 2.9,
        baseY: 1.12,
        z: -0.22,
        dir: -1,
        speed: 0.29,
        waveAmp: 0.11,
        waveFreq: 0.52,
        phase: 3.1,
      },
    ];

    const formationA: Array<[number, number, number]> = [
      [0.0, 0.0, 1.0],
      [-0.20, 0.08, 0.92],
      [-0.24, -0.07, 0.90],
      [-0.42, 0.15, 0.86],
      [-0.48, -0.13, 0.84],
      [-0.68, 0.06, 0.78],
      [-0.78, 0.21, 0.76],
    ];
    const formationB: Array<[number, number, number]> = [
      [0.0, 0.0, 1.05],
      [0.22, 0.07, 0.98],
      [0.25, -0.08, 0.94],
      [0.46, 0.14, 0.88],
      [0.52, -0.14, 0.86],
      [0.72, 0.04, 0.82],
    ];

    this.birds = [];
    formationA.forEach(([ox, oy, sz], idx) => {
      this.birds.push({
        flockIdx: 0,
        offsetX: ox,
        offsetY: oy,
        offsetZ: (idx % 3 - 1) * 0.06,
        size: 2.6 * sz,
        phase: idx * 0.93 + 0.2,
        bobSpeed: 0.95 + (idx % 3) * 0.18,
        baseAlpha: 0.68 + (idx % 2) * 0.10,
      });
    });
    formationB.forEach(([ox, oy, sz], idx) => {
      this.birds.push({
        flockIdx: 1,
        offsetX: ox,
        offsetY: oy,
        offsetZ: (idx % 3 - 1) * 0.05,
        size: 3.1 * sz,
        phase: idx * 1.17 + 2.4,
        bobSpeed: 1.05 + (idx % 3) * 0.16,
        baseAlpha: 0.74 + (idx % 2) * 0.10,
      });
    });

    const count = this.birds.length;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const phases = new Float32Array(count);
    const banks = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] = -99;
      sizes[i] = this.birds[i].size;
      alphas[i] = 0;
      phases[i] = this.birds[i].phase;
      banks[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aBank', new THREE.BufferAttribute(banks, 1));

    const material = createBirdFlockMaterial();
    material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();

    const points = new THREE.Points(geo, material);
    points.renderOrder = 2;
    points.frustumCulled = false;
    points.visible = false;
    return { points, material, positions, alphas, banks };
  }

  private buildLightningSystem(): {
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
  } {
    // 10 main trunk segments + 3 branches * 3 segments = 19 ribbon quads = 114 vertices
    const maxSegs = 20;
    const positions = new Float32Array(maxSegs * 6 * 3);
    const edges = new Float32Array(maxSegs * 6);
    const branches = new Float32Array(maxSegs * 6);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aEdge', new THREE.BufferAttribute(edges, 1));
    geo.setAttribute('aBranch', new THREE.BufferAttribute(branches, 1));

    const material = createLightningRibbonMaterial();
    const mesh = new THREE.Mesh(geo, material);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    mesh.visible = false;
    return { mesh, material };
  }

  private triggerLightningBolt(): void {
    // Anchor lightning directly inside an active overhead roaming photographic storm cloud!
    const picked = this.pickActiveWeatherCloud(true);
    const hostCloud = picked?.cloud ?? null;
    this.lightningCloudIdx = picked ? picked.index : -1;

    const startX = hostCloud
      ? THREE.MathUtils.clamp(hostCloud.x + (Math.random() - 0.5) * hostCloud.rx * 0.45, -2.05, 2.05)
      : (Math.random() - 0.5) * 2.8;
    const startY = hostCloud
      ? hostCloud.y - hostCloud.ry * 0.20
      : 1.62 + Math.random() * 0.24;

    const endX = THREE.MathUtils.clamp(startX + (Math.random() - 0.5) * 0.68, -1.92, 1.92);
    const bounds = this.getIslandTopBounds(endX);
    const endY = THREE.MathUtils.lerp(bounds.yFront + 0.16, bounds.yBack - 0.10, Math.random());

    this.lightningPosUv.set(
      THREE.MathUtils.clamp(0.5 + startX / 8.0, 0.16, 0.84),
      THREE.MathUtils.clamp(0.52 + startY / 4.6, 0.64, 0.92)
    );
    this.lightningGroundUv.set(
      THREE.MathUtils.clamp(0.5 + endX / ISLAND_PLANE_WIDTH, 0.15, 0.85),
      THREE.MathUtils.clamp(0.5 + (endY - this.currentIslandY) / ISLAND_PLANE_HEIGHT, 0.25, 0.82)
    );

    const posAttr = this.lightningMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const edgeAttr = this.lightningMesh.geometry.getAttribute('aEdge') as THREE.BufferAttribute;
    const branchAttr = this.lightningMesh.geometry.getAttribute('aBranch') as THREE.BufferAttribute;
    posAttr.array.fill(0);
    branchAttr.array.fill(0);

    const trunkSegs = 10;
    const trunkPts: { x: number; y: number }[] = [];

    for (let i = 0; i <= trunkSegs; i++) {
      const t = i / trunkSegs;
      const jitter = i === 0 || i === trunkSegs ? 0 : (Math.random() - 0.5) * 0.28 * (1 - t * 0.25);
      trunkPts.push({
        x: THREE.MathUtils.lerp(startX, endX, t) + jitter,
        y: THREE.MathUtils.lerp(startY, endY, t),
      });
    }

    let vIdx = 0;
    const boltZ = 0.22;
    const pushQuad = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      halfW0: number,
      halfW1: number,
      bStrength: number
    ) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.max(0.0001, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;

      const ax = x0 - nx * halfW0;
      const ay = y0 - ny * halfW0;
      const bx = x0 + nx * halfW0;
      const by = y0 + ny * halfW0;
      const cx = x1 - nx * halfW1;
      const cy = y1 - ny * halfW1;
      const dxp = x1 + nx * halfW1;
      const dyp = y1 + ny * halfW1;

      // Tri 1: a, b, c
      posAttr.setXYZ(vIdx, ax, ay, boltZ); edgeAttr.setX(vIdx, 0); branchAttr.setX(vIdx, bStrength); vIdx++;
      posAttr.setXYZ(vIdx, bx, by, boltZ); edgeAttr.setX(vIdx, 1); branchAttr.setX(vIdx, bStrength); vIdx++;
      posAttr.setXYZ(vIdx, cx, cy, boltZ); edgeAttr.setX(vIdx, 0); branchAttr.setX(vIdx, bStrength); vIdx++;

      // Tri 2: b, d, c
      posAttr.setXYZ(vIdx, bx, by, boltZ); edgeAttr.setX(vIdx, 1); branchAttr.setX(vIdx, bStrength); vIdx++;
      posAttr.setXYZ(vIdx, dxp, dyp, boltZ); edgeAttr.setX(vIdx, 1); branchAttr.setX(vIdx, bStrength); vIdx++;
      posAttr.setXYZ(vIdx, cx, cy, boltZ); edgeAttr.setX(vIdx, 0); branchAttr.setX(vIdx, bStrength); vIdx++;
    };

    for (let i = 0; i < trunkSegs; i++) {
      const t0 = i / trunkSegs;
      const t1 = (i + 1) / trunkSegs;
      const w0 = THREE.MathUtils.lerp(0.072, 0.036, t0);
      const w1 = THREE.MathUtils.lerp(0.072, 0.036, t1);
      pushQuad(trunkPts[i].x, trunkPts[i].y, trunkPts[i + 1].x, trunkPts[i + 1].y, w0, w1, 1.0);
    }

    const branchJoints = [2, 4, 7];
    for (let b = 0; b < branchJoints.length; b++) {
      const jt = trunkPts[branchJoints[b]];
      const dir = b % 2 === 0 ? -1 : 1;
      let bx = jt.x;
      let by = jt.y;
      for (let s = 0; s < 3; s++) {
        const nx = bx + dir * (0.12 + Math.random() * 0.16);
        const ny = Math.max(bounds.yFront + 0.06, by - (0.15 + Math.random() * 0.15));
        const w0 = THREE.MathUtils.lerp(0.038, 0.014, s / 3);
        const w1 = THREE.MathUtils.lerp(0.038, 0.014, (s + 1) / 3);
        pushQuad(bx, by, nx, ny, w0, w1, 0.72 - s * 0.16);
        bx = nx;
        by = ny;
      }
    }

    posAttr.needsUpdate = true;
    edgeAttr.needsUpdate = true;
    branchAttr.needsUpdate = true;
    this.lightningMesh.visible = true;
    this.lightningPulseAge = 0;
    this.lightningGlow = 1.0;
    this.callbacks.onThunder?.(this.lightningGlow);
  }

  /**
   * Builds a clean RGBA CanvasTexture from the 4K black-backdrop campus render using
   * exterior border BFS flood-fill + 1px silhouette color dilation.
   * Keeps every interior dark tree shadow and cliff crevice 100% solid (alpha = 255).
   */
  private extractCleanIslandTexture(
    img: HTMLImageElement,
    maxAniso: number
  ): THREE.CanvasTexture {
    const natW = img.naturalWidth || img.width || 1920;
    const natH = img.naturalHeight || img.height || 1080;
    const maxDim = this.isSoftwareGl ? 1080 : 1920;
    const scale = natW > maxDim ? maxDim / natW : 1;
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const total = w * h;

    const outside = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (idx: number) => {
      if (outside[idx]) return;
      const p = idx * 4;
      if (data[p + 3] < 12 || Math.max(data[p], data[p + 1], data[p + 2]) <= 18) {
        outside[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x);
      trySeed((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(y * w);
      trySeed(y * w + (w - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) {
        const n = idx - 1;
        if (!outside[n]) {
          const p = n * 4;
          if (data[p + 3] < 12 || Math.max(data[p], data[p + 1], data[p + 2]) <= 13) {
            outside[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (x + 1 < w) {
        const n = idx + 1;
        if (!outside[n]) {
          const p = n * 4;
          if (data[p + 3] < 12 || Math.max(data[p], data[p + 1], data[p + 2]) <= 13) {
            outside[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (y > 0) {
        const n = idx - w;
        if (!outside[n]) {
          const p = n * 4;
          if (data[p + 3] < 12 || Math.max(data[p], data[p + 1], data[p + 2]) <= 13) {
            outside[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (y + 1 < h) {
        const n = idx + w;
        if (!outside[n]) {
          const p = n * 4;
          if (data[p + 3] < 12 || Math.max(data[p], data[p + 1], data[p + 2]) <= 13) {
            outside[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    }

    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        const p = idx * 4;

        if (outside[idx]) {
          data[p + 3] = 0;
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let cnt = 0;
          if (x > 0 && !outside[idx - 1]) {
            const np = (idx - 1) * 4;
            rSum += data[np];
            gSum += data[np + 1];
            bSum += data[np + 2];
            cnt++;
          }
          if (x + 1 < w && !outside[idx + 1]) {
            const np = (idx + 1) * 4;
            rSum += data[np];
            gSum += data[np + 1];
            bSum += data[np + 2];
            cnt++;
          }
          if (y > 0 && !outside[idx - w]) {
            const np = (idx - w) * 4;
            rSum += data[np];
            gSum += data[np + 1];
            bSum += data[np + 2];
            cnt++;
          }
          if (y + 1 < h && !outside[idx + w]) {
            const np = (idx + w) * 4;
            rSum += data[np];
            gSum += data[np + 1];
            bSum += data[np + 2];
            cnt++;
          }
          if (cnt > 0) {
            data[p] = Math.round(rSum / cnt);
            data[p + 1] = Math.round(gSum / cnt);
            data[p + 2] = Math.round(bSum / cnt);
          }
        } else {
          let outNeighbors = 0;
          if (x > 0 && outside[idx - 1]) outNeighbors++;
          if (x + 1 < w && outside[idx + 1]) outNeighbors++;
          if (y > 0 && outside[idx - w]) outNeighbors++;
          if (y + 1 < h && outside[idx + w]) outNeighbors++;

          if (outNeighbors > 0) {
            const mx = Math.max(data[p], data[p + 1], data[p + 2]);
            if (mx < 36) {
              const t = Math.max(0, Math.min(1, (mx - 10) / 26));
              data[p + 3] = Math.round(t * 235);
            } else {
              data[p + 3] = outNeighbors >= 2 ? 225 : 255;
            }
          } else {
            data[p + 3] = 255;
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  private loadHeroCampusTexture(): void {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (this.disposed) return;
      const tex = this.extractCleanIslandTexture(img, maxAniso);
      this.islandTexture = tex;
      this.islandMaterial.uniforms.uTex.value = tex;
      this.islandMaterial.uniforms.uTexLoaded.value = 1;
      this.callbacks.onLoaded?.();
    };
    img.onerror = (err) => {
      console.warn(`[CampusDiorama] Failed to load ${CAMPUS_DIORAMA_IMAGE_URL}:`, err);
    };
    img.src = CAMPUS_DIORAMA_IMAGE_URL;
  }

  /**
   * Extracts a clean, un-premultiplied RGBA photographic cloud texture from a pure-black studio
   * cumulus photograph:
   *   R = Un-premultiplied photographic cauliflower relief shading (zero dark edge halo!)
   *   G = Optical thickness / density
   *   B = Vertical cloud height profile (0 = flat base, 1 = sunlit crown)
   *   A = Silky feathery optical opacity (0 in pitch-black void, 1 in dense cloud core)
   */
  private extractPhotorealCloudTexture(
    img: HTMLImageElement,
    maxAniso: number
  ): THREE.CanvasTexture {
    const natW = img.naturalWidth || img.width || 1024;
    const natH = img.naturalHeight || img.height || 576;
    const maxDim = this.isSoftwareGl ? 640 : 1024;
    const scale = natW > maxDim ? maxDim / natW : 1;
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Sample the 4 corners to measure exact JPEG black floor
    const cornerIdxs = [
      0,
      (w - 1) * 4,
      ((h - 1) * w) * 4,
      ((h - 1) * w + (w - 1)) * 4,
    ];
    let bgFloor = 0;
    for (let k = 0; k < cornerIdxs.length; k++) {
      const p = cornerIdxs[k];
      const l = (data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) / 255;
      if (l > bgFloor) bgFloor = l;
    }
    bgFloor = Math.min(0.06, bgFloor + 0.008);
    const invRange = 1 / Math.max(0.5, 1 - bgFloor);

    // First pass: locate vertical cloud span [minY..maxY] for accurate height gradient (B channel)
    let minCloudY = h;
    let maxCloudY = 0;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const p = (row + x) * 4;
        const l = ((data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) / 255 - bgFloor) * invRange;
        if (l > 0.12) {
          if (y < minCloudY) minCloudY = y;
          if (y > maxCloudY) maxCloudY = y;
        }
      }
    }
    if (maxCloudY <= minCloudY) {
      minCloudY = Math.floor(h * 0.15);
      maxCloudY = Math.floor(h * 0.85);
    }
    const cloudSpanY = Math.max(1, maxCloudY - minCloudY);

    // Second pass: encode (relief, density, heightNorm, opticalAlpha) with zero dark edge fringe
    for (let y = 0; y < h; y++) {
      const row = y * w;
      const ny = Math.abs((y / Math.max(1, h - 1)) * 2 - 1);
      const guardY = smoothstep(0.98, 0.84, ny);
      // Note: canvas y=0 is top (crown=1), y=h-1 is bottom (belly=0)
      const vNorm = THREE.MathUtils.clamp((maxCloudY - y) / cloudSpanY, 0, 1);

      for (let x = 0; x < w; x++) {
        const p = (row + x) * 4;
        const nx = Math.abs((x / Math.max(1, w - 1)) * 2 - 1);
        const edgeGuard = guardY * smoothstep(0.98, 0.86, nx);

        const rawL = THREE.MathUtils.clamp(
          ((data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) / 255 - bgFloor) * invRange,
          0,
          1
        );

        const alpha = Math.pow(smoothstep(0.012, 0.45, rawL), 0.90) * edgeGuard;
        if (alpha <= 0.002) {
          data[p] = 225;
          data[p + 1] = 0;
          data[p + 2] = Math.round(vNorm * 255);
          data[p + 3] = 0;
          continue;
        }

        // Un-premultiply feathery outer wisps so translucent edges stay luminous (zero dark fringe),
        // while preserving 100% of the deep volumetric cauliflower shadow folds inside the solid body.
        const unpremult = Math.min(1.0, rawL / Math.max(0.08, alpha));
        const bodyWeight = smoothstep(0.32, 0.94, alpha);
        const relief = THREE.MathUtils.lerp(Math.max(0.78, unpremult), rawL, bodyWeight);

        data[p] = Math.round(THREE.MathUtils.clamp(relief, 0, 1) * 255);
        data[p + 1] = Math.round(THREE.MathUtils.clamp(rawL * edgeGuard, 0, 1) * 255);
        data[p + 2] = Math.round(vNorm * 255);
        data[p + 3] = Math.round(THREE.MathUtils.clamp(alpha, 0, 1) * 255);
      }
    }

    ctx.putImageData(imgData, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  private loadPhotorealCloudTextures(): void {
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    ROAMING_CLOUD_ASSET_URLS.forEach((url, variantIdx) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (this.disposed) return;
        const tex = this.extractPhotorealCloudTexture(img, maxAniso);
        this.cloudTextures[variantIdx] = tex;
        for (let i = 0; i < this.roamingClouds.length; i++) {
          const c = this.roamingClouds[i];
          if (c.variantIdx === variantIdx) {
            c.material.uniforms.uTex.value = tex;
            c.material.uniforms.uTexLoaded.value = 1;
          }
        }
      };
      img.onerror = (err) => {
        console.warn(`[CampusDiorama] Failed to load cloud texture ${url}:`, err);
      };
      img.src = url;
    });
  }

  // ---- Public Interactive API (Single-View Depth Parallax & Zoom) ----

  public updateParams(params: DioramaRenderParams): void {
    this.targetParams = { ...params };
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!paused && !this.disposed && !this.frameId) {
      this.lastTs = performance.now();
      this.scheduleNextFrame();
    }
  }

  public setPointerParallax(normX: number, normY: number): void {
    this.targetParallaxX = THREE.MathUtils.clamp(normX, -1, 1);
    this.targetParallaxY = THREE.MathUtils.clamp(normY, -1, 1);
  }

  public addDragParallax(deltaX: number, deltaY: number): void {
    this.targetParallaxX = THREE.MathUtils.clamp(this.targetParallaxX + deltaX, -1, 1);
    this.targetParallaxY = THREE.MathUtils.clamp(this.targetParallaxY + deltaY, -1, 1);
  }

  public resetParallax(): void {
    this.targetParallaxX = 0;
    this.targetParallaxY = 0;
  }

  public adjustZoom(delta: number): void {
    const zoomScale = this.baseDistance / 7.25;
    const minOffset = -this.baseDistance * 0.28;
    const maxOffset = this.baseDistance * 0.32;
    this.userZoomOffset = THREE.MathUtils.clamp(
      this.userZoomOffset + delta * zoomScale,
      minOffset,
      maxOffset
    );
    this.targetDistance = this.baseDistance + this.userZoomOffset;
  }

  public resetCamera(): void {
    this.targetParallaxX = 0;
    this.targetParallaxY = 0;
    this.userZoomOffset = 0;
    this.targetDistance = this.baseDistance;
  }

  private computeAdaptiveFraming(w: number, h: number): {
    distance: number;
    cameraY: number;
    parallaxScale: number;
  } {
    const aspect = w / h;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));

    // Continuous viewport compactness (1 on narrow phones <=380px, 0 on tablets/desktop >=760px)
    const narrowViewport = 1 - smoothstep(380, 760, w);
    const tightAspect = 1 - smoothstep(0.95, 1.58, aspect);
    const compactFactor = Math.max(narrowViewport * 0.85, tightAspect);

    // Keep the floating island bold and close to the frame edges while guaranteeing a crisp,
    // subtle breathing gap (~7% per side) across mobile cards and portrait fullscreen.
    const standardTargetWidth = THREE.MathUtils.lerp(6.30, 6.58, narrowViewport);
    const portraitEase = smoothstep(0.45, 0.88, aspect);
    const targetWorldWidth = THREE.MathUtils.lerp(6.28, standardTargetWidth, portraitEase);

    const distForWidth = targetWorldWidth / (2 * tanHalfFov * Math.max(aspect, 0.42));
    const distForHeight = 7.25; // Preserves exact desktop/widescreen hero & stage framing
    const distance = THREE.MathUtils.clamp(Math.max(distForHeight, distForWidth), 7.25, 21.2);

    // Subtly shift vertical framing on compact mobile containers so the island & clouds
    // sit cleanly centered between the top title bar and bottom weather HUD scrim.
    const cameraY = THREE.MathUtils.lerp(-0.02, -0.10, compactFactor);

    // Keep pointer/touch parallax restrained on narrow viewports so the island edges never crowd the border.
    const parallaxScale = THREE.MathUtils.lerp(1.0, 0.52, compactFactor);

    return { distance, cameraY, parallaxScale };
  }

  public handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, Math.floor(this.container.clientWidth || this.container.getBoundingClientRect().width));
    const h = Math.max(1, Math.floor(this.container.clientHeight || this.container.getBoundingClientRect().height));

    const aspect = w / h;
    this.camera.aspect = aspect;

    const framing = this.computeAdaptiveFraming(w, h);
    this.baseDistance = framing.distance;
    this.baseCameraY = framing.cameraY;
    this.parallaxScale = framing.parallaxScale;

    this.userZoomOffset = THREE.MathUtils.clamp(
      this.userZoomOffset,
      -this.baseDistance * 0.28,
      this.baseDistance * 0.32
    );
    this.targetDistance = this.baseDistance + this.userZoomOffset;

    if (!this.hasSized) {
      this.hasSized = true;
      this.currentDistance = this.targetDistance;
      this.currentCameraY = this.baseCameraY;
    }

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    const dpr = this.renderer.getPixelRatio();
    this.skyMat.uniforms.uResolution.value.set(w, h);
    this.weatherFxMat.uniforms.uResolution.value.set(w, h);
    for (let i = 0; i < this.roamingClouds.length; i++) {
      this.roamingClouds[i].material.uniforms.uResolution.value.set(w, h);
    }
    this.islandMaterial.uniforms.uAspect.value = aspect;
    this.bgSnowMat.uniforms.uPixelRatio.value = dpr;
    this.snowMat.uniforms.uPixelRatio.value = dpr;
    this.splashMat.uniforms.uPixelRatio.value = dpr;
    this.moteMat.uniforms.uPixelRatio.value = dpr;
    this.birdMat.uniforms.uPixelRatio.value = dpr;
  }

  private updateCameraTransform(): void {
    const camX = this.currentParallaxX * 0.34 * this.parallaxScale;
    const camY = this.currentCameraY + this.currentParallaxY * 0.22 * this.parallaxScale;
    this.camera.position.set(camX, camY, this.currentDistance);
    this.camera.lookAt(0, this.currentCameraY, 0);
    this.camera.updateMatrixWorld();

    this.islandMesh.rotation.y = this.currentParallaxX * 0.032 * this.parallaxScale;
    this.islandMesh.rotation.x = -this.currentParallaxY * 0.024 * this.parallaxScale;

    // Sync exact Three.js camera basis to the virga rain curtain shader (zero GC)
    const e = this.camera.matrixWorld.elements;
    const fx = this.weatherFxMat.uniforms;
    (fx.uCamPos.value as THREE.Vector3).copy(this.camera.position);
    (fx.uCamRight.value as THREE.Vector3).set(e[0], e[1], e[2]).normalize();
    (fx.uCamUp.value as THREE.Vector3).set(e[4], e[5], e[6]).normalize();
    (fx.uCamForward.value as THREE.Vector3).set(-e[8], -e[9], -e[10]).normalize();
    fx.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
  }

  private updateSnowLayer(
    points: THREE.Points,
    mat: THREE.ShaderMaterial,
    particles: SnowParticle[],
    positions: Float32Array,
    alphas: Float32Array,
    dt: number,
    snowAmount: number,
    daylight: number,
    windX: number,
    isBackdrop: boolean
  ): void {
    const snowActive = snowAmount > 0.02;
    points.visible = snowActive;
    if (!snowActive) return;

    mat.uniforms.uOpacity.value = Math.min(isBackdrop ? 0.56 : 0.90, snowAmount * (isBackdrop ? 0.62 : 0.96));
    const snowShade = THREE.MathUtils.lerp(0.74, 0.99, daylight);
    mat.uniforms.uColor.value.setRGB(snowShade * 0.96, snowShade * 0.98, Math.min(1, snowShade * 1.02));

    const posAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const alphaAttr = points.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
    const activeCount = Math.floor(particles.length * Math.min(1, 0.26 + snowAmount * 0.78));
    const wrapX = isBackdrop ? 4.9 : 4.7;

    for (let i = 0; i < particles.length; i++) {
      const sp = particles[i];
      if (i >= activeCount) {
        alphas[i] = 0;
        positions[i * 3 + 1] = -99;
        continue;
      }

      sp.y -= sp.speedY * dt * (0.76 + snowAmount * 0.44);
      sp.x += (Math.sin(this.elapsed * 1.6 + sp.phase) * sp.sway + windX) * dt;

      if (sp.y < sp.minY || Math.abs(sp.x) > wrapX) {
        this.respawnSnow(sp, isBackdrop, false);
      }

      const topFade = smoothstep(2.05, 1.38, sp.y);
      const botFade = smoothstep(sp.minY - 0.02, sp.minY + 0.26, sp.y);

      positions[i * 3] = sp.x;
      positions[i * 3 + 1] = sp.y;
      positions[i * 3 + 2] = sp.z;
      alphas[i] = sp.baseAlpha * topFade * botFade;
    }

    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  }

  private updateRainLayer(
    lines: THREE.LineSegments,
    mat: THREE.ShaderMaterial,
    particles: RainParticle[],
    positions: Float32Array,
    alphas: Float32Array,
    dt: number,
    rainAmount: number,
    daylight: number,
    windTiltX: number,
    isBackdrop: boolean
  ): void {
    const rainActive = rainAmount > 0.02;
    lines.visible = rainActive;
    if (!rainActive) return;

    mat.uniforms.uOpacity.value = Math.min(isBackdrop ? 0.42 : 0.84, rainAmount * (isBackdrop ? 0.46 : 0.90));
    const rainBright = THREE.MathUtils.lerp(0.74, 0.98, daylight);
    mat.uniforms.uColor.value.setRGB(rainBright * 0.88, rainBright * 0.95, Math.min(1, rainBright * 1.04));

    const posAttr = lines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const alphaAttr = lines.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
    const activeCount = Math.floor(particles.length * Math.min(1, 0.25 + rainAmount * 0.80));
    const wrapX = isBackdrop ? 5.0 : 4.7;

    for (let i = 0; i < particles.length; i++) {
      const rp = particles[i];
      const idx = i * 6;
      const aIdx = i * 2;

      if (i >= activeCount) {
        alphas[aIdx] = 0;
        alphas[aIdx + 1] = 0;
        positions[idx + 1] = -99;
        positions[idx + 4] = -99;
        continue;
      }

      rp.y -= rp.speed * dt * (0.85 + rainAmount * 0.36);
      rp.x += windTiltX * dt * 1.35;

      if (rp.x > wrapX) rp.x = -wrapX;
      else if (rp.x < -wrapX) rp.x = wrapX;

      if (rp.y <= rp.targetY || Math.abs(rp.x) > wrapX) {
        if (!isBackdrop && rp.landsOnCampus && rp.y <= rp.targetY && Math.random() < 0.42) {
          const bounds = this.getIslandTopBounds(rp.x);
          if (bounds.inside) {
            this.spawnSplashAt(rp.x, THREE.MathUtils.clamp(rp.targetY, bounds.yFront, bounds.yBack));
          }
        }
        this.respawnRain(rp, isBackdrop, false);
      }

      const topFade = smoothstep(2.05, 1.38, rp.y);
      const botFade = rp.landsOnCampus
        ? smoothstep(rp.targetY - 0.02, rp.targetY + 0.18, rp.y)
        : smoothstep(-1.95, -1.25, rp.y);
      const dropEnv = topFade * botFade;

      const botY = Math.max(rp.targetY, rp.y - rp.len);
      const dxTail = windTiltX * (rp.y - botY);

      positions[idx] = rp.x;
      positions[idx + 1] = rp.y;
      positions[idx + 2] = rp.z;

      positions[idx + 3] = rp.x + dxTail;
      positions[idx + 4] = botY;
      positions[idx + 5] = rp.z;

      alphas[aIdx] = 0.06 * dropEnv;
      alphas[aIdx + 1] = rp.baseAlpha * dropEnv;
    }

    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  }

  private updateAtmosphereAndWeather(dt: number, rawDt: number): void {
    const p = this.currentParams;

    // 1. Calm floating breath of the circular island
    const floatBreath = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.70) * 0.015;
    this.currentIslandY = ISLAND_WORLD_CENTER.y + floatBreath;
    this.islandGroup.position.y = this.currentIslandY;

    // Calm, unhurried wind drift shared across horizon aura & ground shadow edge wisps
    const windDirX = p.windVelX >= 0 ? 1 : -1;
    this.windOffset.x += p.windVelX * 0.48 * dt;
    this.windOffset.y += p.windVelY * 0.48 * dt;

    // 1B. Advance 10-cloud photorealistic roaming fleet over the circular campus island BEFORE lightning/rain/snow
    this.updateRoamingClouds(dt, floatBreath);

    // 2. Shared Sky Tint & Sun Direction
    const skyR = THREE.MathUtils.lerp(0.06, 0.56, p.daylight) * (1 - p.cloudDarkness * 0.45) + p.goldenHour * 0.25 * p.daylight;
    const skyG = THREE.MathUtils.lerp(0.11, 0.76, p.daylight) * (1 - p.cloudDarkness * 0.42) + p.goldenHour * 0.06 * p.daylight;
    const skyB = THREE.MathUtils.lerp(0.21, 0.92, p.daylight) * (1 - p.cloudDarkness * 0.38) - p.goldenHour * 0.22 * p.daylight;
    this.skyTintColor.setRGB(
      THREE.MathUtils.clamp(skyR, 0.04, 1.0),
      THREE.MathUtils.clamp(skyG, 0.06, 1.0),
      THREE.MathUtils.clamp(skyB, 0.12, 1.0)
    );

    const sunWorldX = (p.sunSide - 0.5) * 2.1;
    const sunWorldY = Math.max(0.32, 0.38 + p.sunElevation * 0.78);
    const sunWorldZ = 0.62;
    const sunDirWorld = this.islandMaterial.uniforms.uSunDir.value as THREE.Vector3;
    sunDirWorld.set(sunWorldX, sunWorldY, sunWorldZ).normalize();

    // 3. Thunderstorm Lightning Clock (double-flicker volumetric bolt erupting from storm cloud base)
    if (p.stormAmount > 0.35 && !this.reducedMotion) {
      this.nextLightningIn -= rawDt;
      if (this.nextLightningIn <= 0) {
        this.triggerLightningBolt();
        this.nextLightningIn = 2.4 + Math.random() * 3.4;
      }
    }
    if (this.lightningPulseAge < 0.62) {
      this.lightningPulseAge += rawDt;
      const t = this.lightningPulseAge;
      const p1 = Math.exp(-t * 14.0);
      const p2 = t > 0.11 ? Math.exp(-(t - 0.11) * 9.5) * 0.88 : 0;
      this.lightningGlow = Math.min(1.0, p1 + p2);
      this.lightningMat.uniforms.uIntensity.value = this.lightningGlow;
      this.lightningMesh.visible = this.lightningGlow > 0.015;
    } else {
      this.lightningGlow = 0;
      this.lightningMat.uniforms.uIntensity.value = 0;
      this.lightningMesh.visible = false;
    }

    // 4. Update Perimeter Valley Mist Ribbons (outer wooded hillsides during fog & chilly winter air)
    const winterChillMist =
      p.seasonWinter *
      smoothstep(0.52, 0.96, p.winterChill) *
      (0.20 + p.cloudDarkness * 0.24 + p.rainAmount * 0.14 + (1 - p.daylight) * 0.14) *
      (1 - p.snowAmount * 0.45);
    const effectiveMistOpacity = Math.max(p.fogAmount, winterChillMist);
    const mistVisible = effectiveMistOpacity > 0.03;
    for (let i = 0; i < this.mistRibbons.length; i++) {
      const m = this.mistRibbons[i];
      m.mesh.visible = mistVisible;
      if (mistVisible) {
        const swayX = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.28 + m.phase) * m.driftAmp;
        const swayY = this.reducedMotion ? 0 : Math.cos(this.elapsed * 0.22 + m.phase) * 0.025;
        m.mesh.position.set(m.baseX + swayX, m.baseY + swayY + floatBreath, m.z);
        const u = m.material.uniforms;
        u.uTime.value = this.elapsed;
        u.uOpacity.value = effectiveMistOpacity;
        u.uDaylight.value = p.daylight;
        u.uGoldenHour.value = p.goldenHour;
        u.uWinterChill.value = p.winterChill;
      }
    }

    // 4B. Post-Rain & Sun-Shower Atmospheric Rainbow Controller
    if (p.rainAmount > 0.26) {
      this.recentRainMemory = Math.min(1.0, this.recentRainMemory + rawDt * 0.45);
    } else if (this.recentRainMemory > 0) {
      // Linger naturally for ~28 seconds after rain clears into sunlight
      this.recentRainMemory = Math.max(0, this.recentRainMemory - rawDt / 28);
    }
    const sunShowerTarget =
      p.rainAmount > 0.14 && p.rainAmount < 0.68 && p.stormAmount < 0.35
        ? smoothstep(0.14, 0.36, p.rainAmount) * (1 - smoothstep(0.52, 0.72, p.rainAmount)) * 0.78
        : 0;
    const goldenRainTarget =
      p.rainAmount >= 0.55 && p.stormAmount < 0.30
        ? p.goldenHour * 0.45
        : 0;
    const postRainTarget =
      this.recentRainMemory * (1 - smoothstep(0.10, 0.42, p.rainAmount)) * (1 - p.stormAmount) * 0.92;
    const rawRainbowTarget =
      Math.max(sunShowerTarget, Math.max(goldenRainTarget, postRainTarget)) *
      smoothstep(0.20, 0.52, p.daylight) *
      (1 - p.snowAmount * 0.92) *
      (1 - p.fogAmount * 0.65);
    this.rainbowStrength = THREE.MathUtils.damp(this.rainbowStrength, rawRainbowTarget, 1.4, rawDt);

    // 5. Sync True 3D Volumetric Sky Aura Uniforms
    const su = this.skyMat.uniforms;
    su.uTime.value = this.elapsed;
    su.uParallax.value.set(this.currentParallaxX, this.currentParallaxY);
    su.uWindOffset.value.copy(this.windOffset);
    su.uDaylight.value = p.daylight;
    su.uGoldenHour.value = p.goldenHour;
    su.uSunSide.value = p.sunSide;
    su.uSunElevation.value = p.sunElevation;
    su.uCloudCoverage.value = p.cloudCoverage;
    su.uCloudDarkness.value = p.cloudDarkness;
    su.uRainAmount.value = p.rainAmount;
    su.uSnowAmount.value = p.snowAmount;
    su.uFogAmount.value = p.fogAmount;
    su.uStormAmount.value = p.stormAmount;
    su.uLightning.value = this.lightningGlow;
    su.uLightningPos.value.copy(this.lightningPosUv);
    su.uSeason.value.set(p.seasonSpring, p.seasonSummer, p.seasonAutumn, p.seasonWinter);
    su.uWinterChill.value = p.winterChill;
    su.uRainbowStrength.value = this.rainbowStrength;

    // 5B. Sync Crepuscular Sunbeams & Cloud-Anchored Virga Rain Curtains
    const windTiltX = windDirX * (0.08 + (p.windSpeedKmh / 55) * 0.28);
    const fx = this.weatherFxMat.uniforms;
    fx.uTime.value = this.elapsed;
    fx.uParallax.value.set(this.currentParallaxX, this.currentParallaxY);
    fx.uWindOffset.value.copy(this.windOffset);
    fx.uDaylight.value = p.daylight;
    fx.uGoldenHour.value = p.goldenHour;
    fx.uSunSide.value = p.sunSide;
    fx.uSunElevation.value = p.sunElevation;
    fx.uSunRayStrength.value = p.sunRayStrength;
    fx.uRainAmount.value = p.rainAmount;
    fx.uFogAmount.value = p.fogAmount;
    fx.uStormAmount.value = p.stormAmount;
    fx.uWindTilt.value = windTiltX;

    // 6. Sync 4K Campus Island Shader Uniforms (with exact Dec 13 synchronized cloud shadows)
    const normalizedWind = THREE.MathUtils.clamp((p.windSpeedKmh / 48) + p.stormAmount * 0.35, 0.08, 1.0);
    const iu = this.islandMaterial.uniforms;
    iu.uTime.value = this.elapsed;
    iu.uDaylight.value = p.daylight;
    iu.uGoldenHour.value = p.goldenHour;
    (iu.uSkyTint.value as THREE.Color).copy(this.skyTintColor);
    iu.uWindOffset.value.copy(this.windOffset);
    iu.uWindStrength.value = normalizedWind;
    iu.uCloudCoverage.value = p.cloudCoverage;
    iu.uCloudDensity.value = p.cloudDensity;
    iu.uCloudDarkness.value = p.cloudDarkness;
    iu.uSunSide.value = p.sunSide;
    iu.uParallax.value.set(this.currentParallaxX, this.currentParallaxY);
    iu.uRainAmount.value = p.rainAmount;
    iu.uSnowAmount.value = p.snowAmount;
    iu.uFogAmount.value = p.fogAmount;
    iu.uLightning.value = this.lightningGlow;
    iu.uLightningUv.value.copy(this.lightningGroundUv);
    iu.uSeason.value.set(p.seasonSpring, p.seasonSummer, p.seasonAutumn, p.seasonWinter);
    iu.uWinterChill.value = p.winterChill;

    // 7. Full-Diorama Multi-Depth Snowfall (background depth curtain + crisp foreground flakes)
    const snowWindX = THREE.MathUtils.clamp(p.windVelX * 1.15, -0.45, 0.45);
    this.updateSnowLayer(
      this.bgSnowPoints,
      this.bgSnowMat,
      this.bgSnowParticles,
      this.bgSnowPositions,
      this.bgSnowAlphas,
      dt,
      p.snowAmount,
      p.daylight,
      snowWindX * 0.75,
      true
    );
    this.updateSnowLayer(
      this.snowPoints,
      this.snowMat,
      this.snowParticles,
      this.snowPositions,
      this.snowAlphas,
      dt,
      p.snowAmount,
      p.daylight,
      snowWindX,
      false
    );

    // 8. Cloud-Born Multi-Depth Rainfall + Wet-Surface Campus Impact Splash Ripples
    this.updateRainLayer(
      this.bgRainLines,
      this.bgRainMat,
      this.bgRainParticles,
      this.bgRainPositions,
      this.bgRainAlphas,
      dt,
      p.rainAmount,
      p.daylight,
      windTiltX * 0.82,
      true
    );
    this.updateRainLayer(
      this.rainLines,
      this.rainMat,
      this.rainParticles,
      this.rainPositions,
      this.rainAlphas,
      dt,
      p.rainAmount,
      p.daylight,
      windTiltX,
      false
    );

    const rainActive = p.rainAmount > 0.02;
    this.splashPoints.visible = rainActive;
    if (rainActive) {
      const rainBright = THREE.MathUtils.lerp(0.74, 0.98, p.daylight);
      this.splashMat.uniforms.uOpacity.value = Math.min(0.76, p.rainAmount * 0.72) * THREE.MathUtils.lerp(0.62, 1.0, p.daylight);
      this.splashMat.uniforms.uColor.value.setRGB(rainBright * 0.92, rainBright * 0.97, 1.0);

      const sPosAttr = this.splashPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const sProgAttr = this.splashPoints.geometry.getAttribute('aProgress') as THREE.BufferAttribute;
      const sSizeAttr = this.splashPoints.geometry.getAttribute('aSize') as THREE.BufferAttribute;

      for (let i = 0; i < this.splashPool.length; i++) {
        const s = this.splashPool[i];
        if (!s.active) {
          this.splashProgress[i] = 1;
          this.splashPositions[i * 3 + 1] = -99;
          continue;
        }
        s.progress += s.speed * dt;
        if (s.progress >= 1.0) {
          s.active = false;
          this.splashProgress[i] = 1;
          this.splashPositions[i * 3 + 1] = -99;
          continue;
        }
        this.splashPositions[i * 3] = s.x;
        this.splashPositions[i * 3 + 1] = s.y;
        this.splashPositions[i * 3 + 2] = 0.12;
        this.splashProgress[i] = s.progress;
        this.splashSizes[i] = s.size;
      }
      sPosAttr.needsUpdate = true;
      sProgAttr.needsUpdate = true;
      sSizeAttr.needsUpdate = true;
    }

    // 9. Delicate Seasonal Floating Petals (Spring), Tumbling Leaves (Autumn) & Cold-Air Frost Dust (Winter)
    const springStrength = p.seasonSpring * (1 - p.rainAmount * 0.85) * (1 - p.snowAmount) * THREE.MathUtils.lerp(0.25, 1.0, p.daylight);
    const autumnStrength = p.seasonAutumn * (1 - p.snowAmount * 0.9) * THREE.MathUtils.lerp(0.32, 1.0, p.daylight);
    const winterFrostStrength =
      p.seasonWinter *
      smoothstep(0.58, 0.96, p.winterChill) *
      (1 - p.snowAmount * 0.95) *
      (1 - p.rainAmount * 0.72) *
      THREE.MathUtils.lerp(0.42, 1.0, p.daylight);
    const moteStrength = Math.max(springStrength * 0.72, Math.max(autumnStrength * 0.92, winterFrostStrength * 0.64));

    this.motePoints.visible = moteStrength > 0.04;
    if (this.motePoints.visible) {
      const isWinterMode = winterFrostStrength >= autumnStrength && winterFrostStrength >= springStrength;
      const isAutumnMode = !isWinterMode && autumnStrength >= springStrength;
      this.moteMat.uniforms.uOpacity.value = moteStrength * (isWinterMode ? 0.62 : 0.76);
      this.moteMat.uniforms.uWinterMode.value = isWinterMode ? 1 : 0;

      const mPosAttr = this.motePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const mAlphaAttr = this.motePoints.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const mColAttr = this.motePoints.geometry.getAttribute('aColor') as THREE.BufferAttribute;
      const mAngAttr = this.motePoints.geometry.getAttribute('aAngle') as THREE.BufferAttribute;

      const breezeX = windDirX * (0.12 + (p.windSpeedKmh / 50) * 0.34);

      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        const fallFactor = isWinterMode ? 0.42 : 1.0;
        const driftFactor = isWinterMode ? 2.1 : 3.0;
        m.x += (breezeX + Math.sin(this.elapsed * 1.1 + m.phase) * 0.08) * dt * m.driftX * driftFactor;
        m.y -= m.speedY * dt * fallFactor;
        m.angle += m.spinSpeed * dt;

        const bounds = this.getIslandTopBounds(m.x);
        if (m.y < bounds.yFront || !bounds.inside || Math.abs(m.x) > 2.28) {
          const rx = (Math.random() - 0.5) * 4.0 - Math.sign(breezeX) * 0.32;
          const clampedX = THREE.MathUtils.clamp(rx, -2.18, 2.18);
          const nb = this.getIslandTopBounds(clampedX);
          m.x = clampedX;
          m.minY = nb.yFront;
          m.maxY = nb.yBack + 0.14;
          m.y = THREE.MathUtils.lerp(nb.yFront + 0.35, m.maxY, Math.random());
        }

        const span = Math.max(0.25, m.maxY - m.minY);
        const prog = THREE.MathUtils.clamp((m.maxY - m.y) / span, 0, 1);
        const heightFade = smoothstep(0.0, 0.18, prog) * (1 - smoothstep(0.80, 1.0, prog));
        const rimFade = smoothstep(2.28, 1.75, Math.abs(m.x));
        const frostShimmer = isWinterMode ? 0.55 + 0.45 * Math.sin(this.elapsed * 2.2 + m.phase * 2.3) : 1.0;

        this.motePositions[i * 3] = m.x;
        this.motePositions[i * 3 + 1] = m.y;
        this.motePositions[i * 3 + 2] = m.z;
        this.moteAlphas[i] = heightFade * rimFade * 0.85 * frostShimmer;
        this.moteAngles[i] = m.angle;

        const shade = THREE.MathUtils.lerp(0.45, 1.0, p.daylight);
        if (isWinterMode) {
          const iceShade = THREE.MathUtils.lerp(0.68, 1.0, p.daylight);
          if (m.tintIdx === 0) {
            this.moteColors[i * 3] = 0.90 * iceShade;
            this.moteColors[i * 3 + 1] = 0.96 * iceShade;
            this.moteColors[i * 3 + 2] = 1.00 * iceShade;
          } else if (m.tintIdx === 1) {
            this.moteColors[i * 3] = 0.80 * iceShade;
            this.moteColors[i * 3 + 1] = 0.91 * iceShade;
            this.moteColors[i * 3 + 2] = 1.00 * iceShade;
          } else {
            this.moteColors[i * 3] = 0.95 * iceShade;
            this.moteColors[i * 3 + 1] = 0.98 * iceShade;
            this.moteColors[i * 3 + 2] = 1.00 * iceShade;
          }
        } else if (isAutumnMode) {
          if (m.tintIdx === 0) {
            this.moteColors[i * 3] = 0.94 * shade;
            this.moteColors[i * 3 + 1] = 0.64 * shade;
            this.moteColors[i * 3 + 2] = 0.18 * shade;
          } else if (m.tintIdx === 1) {
            this.moteColors[i * 3] = 0.86 * shade;
            this.moteColors[i * 3 + 1] = 0.38 * shade;
            this.moteColors[i * 3 + 2] = 0.14 * shade;
          } else {
            this.moteColors[i * 3] = 0.74 * shade;
            this.moteColors[i * 3 + 1] = 0.22 * shade;
            this.moteColors[i * 3 + 2] = 0.14 * shade;
          }
        } else {
          if (m.tintIdx === 0) {
            this.moteColors[i * 3] = 0.99 * shade;
            this.moteColors[i * 3 + 1] = 0.86 * shade;
            this.moteColors[i * 3 + 2] = 0.90 * shade;
          } else if (m.tintIdx === 1) {
            this.moteColors[i * 3] = 0.98 * shade;
            this.moteColors[i * 3 + 1] = 0.96 * shade;
            this.moteColors[i * 3 + 2] = 0.94 * shade;
          } else {
            this.moteColors[i * 3] = 0.95 * shade;
            this.moteColors[i * 3 + 1] = 0.74 * shade;
            this.moteColors[i * 3 + 2] = 0.82 * shade;
          }
        }
      }
      mPosAttr.needsUpdate = true;
      mAlphaAttr.needsUpdate = true;
      mColAttr.needsUpdate = true;
      mAngAttr.needsUpdate = true;
    }

    // 10. Realistic Soaring Sky Bird Flocks (Calm daytime, dawn & golden-hour skies)
    const birdVisibility =
      smoothstep(0.18, 0.56, p.daylight) *
      (1 - smoothstep(0.08, 0.28, p.rainAmount)) *
      (1 - smoothstep(0.08, 0.28, p.snowAmount)) *
      (1 - p.stormAmount) *
      (1 - smoothstep(0.32, 0.72, p.fogAmount));

    this.birdPoints.visible = birdVisibility > 0.02;
    if (this.birdPoints.visible) {
      this.birdMat.uniforms.uTime.value = this.elapsed;
      this.birdMat.uniforms.uOpacity.value = birdVisibility * 0.84;

      // Subtle atmospheric silhouette color (cool dark slate by day, warm bronze-plum at golden hour)
      const birdR = THREE.MathUtils.lerp(0.14, 0.24, p.goldenHour);
      const birdG = THREE.MathUtils.lerp(0.18, 0.17, p.goldenHour);
      const birdB = THREE.MathUtils.lerp(0.26, 0.20, p.goldenHour);
      this.birdMat.uniforms.uColor.value.setRGB(birdR, birdG, birdB);

      const flockWrap = 4.65;
      for (let f = 0; f < this.birdFlocks.length; f++) {
        const fl = this.birdFlocks[f];
        fl.x += fl.dir * fl.speed * dt;
        if (fl.dir > 0 && fl.x > flockWrap) {
          fl.x = -flockWrap;
          fl.baseY = 1.05 + Math.random() * 0.55;
        } else if (fl.dir < 0 && fl.x < -flockWrap) {
          fl.x = flockWrap;
          fl.baseY = 0.96 + Math.random() * 0.52;
        }
      }

      const bPosAttr = this.birdPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const bAlphaAttr = this.birdPoints.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const bBankAttr = this.birdPoints.geometry.getAttribute('aBank') as THREE.BufferAttribute;

      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        const fl = this.birdFlocks[b.flockIdx];
        const thermalY = Math.sin(this.elapsed * fl.waveFreq + fl.phase + b.offsetX * 0.8) * fl.waveAmp;
        const individualBob = Math.sin(this.elapsed * b.bobSpeed + b.phase) * 0.032;

        const bx = fl.x + b.offsetX + Math.sin(this.elapsed * 0.45 + b.phase) * 0.04;
        const by = fl.baseY + b.offsetY + thermalY + individualBob;
        const bz = fl.z + b.offsetZ;

        const edgeFade = smoothstep(flockWrap, 2.75, Math.abs(bx));
        const bankSlope = Math.cos(this.elapsed * fl.waveFreq + fl.phase + b.offsetX * 0.8) * 0.16 * fl.dir;

        this.birdPositions[i * 3] = bx;
        this.birdPositions[i * 3 + 1] = by;
        this.birdPositions[i * 3 + 2] = bz;
        this.birdAlphas[i] = b.baseAlpha * edgeFade;
        this.birdBanks[i] = bankSlope;
      }

      bPosAttr.needsUpdate = true;
      bAlphaAttr.needsUpdate = true;
      bBankAttr.needsUpdate = true;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.paused) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.paused) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick(): void {
    this.frameId = 0;
    if (this.disposed || this.paused) return;

    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    const dt = this.reducedMotion ? rawDt * 0.2 : rawDt;
    this.elapsed += dt;

    const lerpAlpha = 1 - Math.exp(-rawDt * 2.6);
    this.currentParams = lerpParams(this.currentParams, this.targetParams, lerpAlpha);

    this.currentParallaxX = THREE.MathUtils.damp(this.currentParallaxX, this.targetParallaxX, 5.2, rawDt);
    this.currentParallaxY = THREE.MathUtils.damp(this.currentParallaxY, this.targetParallaxY, 5.2, rawDt);
    this.currentDistance = THREE.MathUtils.damp(this.currentDistance, this.targetDistance, 6.2, rawDt);
    this.currentCameraY = THREE.MathUtils.damp(this.currentCameraY, this.baseCameraY, 6.2, rawDt);

    this.updateCameraTransform();
    this.updateAtmosphereAndWeather(dt, rawDt);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.frameId = 0;

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    const disposedGeos = new Set<THREE.BufferGeometry>();
    this.scene.traverse((obj) => {
      const geo = (obj as THREE.Mesh).geometry;
      if (geo && !disposedGeos.has(geo)) {
        disposedGeos.add(geo);
        geo.dispose();
      }
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    if (this.islandTexture) {
      this.islandTexture.dispose();
      this.islandTexture = null;
    }

    this.cloudPlaceholderTex.dispose();
    for (let i = 0; i < this.cloudTextures.length; i++) {
      if (this.cloudTextures[i]) {
        this.cloudTextures[i]!.dispose();
        this.cloudTextures[i] = null;
      }
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
