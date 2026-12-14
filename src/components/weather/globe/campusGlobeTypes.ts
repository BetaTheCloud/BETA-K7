import cloudWideUrl from '../../../assets/images/cumulus_cloud_wide_1797264924897.jpg';
import cloudSoftUrl from '../../../assets/images/cumulus_cloud_soft_1797264926315.jpg';
import cloudTowerUrl from '../../../assets/images/cumulus_cloud_tower_1797264927216.jpg';

/**
 * Single 4K Hero Campus Diorama Asset Configuration
 * Uses the user-provided 4K front-facing Kilis 7 Aralık Üniversitesi floating island artwork
 * featuring the iconic main entrance gate, central circular plaza, faculty ring, and twin-minaret mosque.
 */

export const CAMPUS_DIORAMA_IMAGE_URL = '/assets/aistudio/karsidan_halka_kapili_4K_ee321a89.png';

/**
 * Isolated photorealistic studio cumulus cloud assets (pure pitch-black backdrop)
 * processed into un-premultiplied optical density + relief textures for real-time weather relighting.
 */
export const ROAMING_CLOUD_ASSET_URLS = [
  cloudWideUrl,  // 0: Classic wide billowing cumulus
  cloudSoftUrl,  // 1: Airy fair-weather wispy cotton cumulus
  cloudTowerUrl, // 2: Towering dramatic cumulus congestus / rain & stormhead
] as const;

export const CAMPUS_DIORAMA_TITLE = 'Kilis 7 Aralık Üniversitesi';
export const CAMPUS_DIORAMA_ALT = 'Kilis 7 Aralık Üniversitesi Merkez Kampüsü 3B Canlı Hava Durumu Dioramı';

/**
 * Shared 3D Isometric Geometry Constants
 */
export const ISLAND_WORLD_CENTER = { x: 0, y: -0.20, z: 0 } as const;
export const ISLAND_PLANE_WIDTH = 6.72;
export const ISLAND_PLANE_HEIGHT = 3.78;
export const ISLAND_ISO_TILT_RAD = (28 * Math.PI) / 180;
export const ISLAND_RADIUS_ISO = 2.62;
