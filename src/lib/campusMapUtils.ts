import type { CampusBuilding } from '../types';

export type CampusFilter =
  | 'Tümü'
  | 'Merkez Kampüs'
  | 'Karataş Kampüsü'
  | 'Mercidabık Kampüsü';

export type MapCategoryFilter =
  | 'Tümü'
  | 'Fakülte'
  | 'Yemekhane'
  | 'Kafe'
  | 'Kütüphane'
  | 'Spor & Sağlık'
  | 'İbadethane'
  | 'Durak'
  | 'Yüksekokul'
  | 'Sosyal / İdari';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface WalkingEstimate {
  /** Straight-line Haversine distance in meters */
  directMeters: number;
  /** Estimated pedestrian path distance in meters (~1.25x straight-line) */
  walkingMeters: number;
  /** Estimated walking time in minutes at ~4.8 km/h (80 m/min) */
  walkingMinutes: number;
  distanceLabel: string;
  durationLabel: string;
}

export interface CategoryStyleMeta {
  key: CampusBuilding['type'];
  shortLabel: string;
  pinColor: string;
  badgeClass: string;
  svgPath: string;
}

export const MAP_CATEGORY_META: Record<CampusBuilding['type'], CategoryStyleMeta> = {
  'Fakülte': {
    key: 'Fakülte',
    shortLabel: 'Fakülte',
    pinColor: '#8a2a43',
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
    // Graduation cap
    svgPath:
      '<path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" />',
  },
  'Yüksekokul': {
    key: 'Yüksekokul',
    shortLabel: 'Yüksekokul',
    pinColor: '#4f46e5',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30',
    // Graduation cap (kep) - distinct indigo color from Fakülte
    svgPath:
      '<path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" />',
  },
  'Yemekhane': {
    key: 'Yemekhane',
    shortLabel: 'Yemekhane',
    pinColor: '#ea580c',
    badgeClass:
      'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30',
    // Utensils
    svgPath:
      '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />',
  },
  'Kafe': {
    key: 'Kafe',
    shortLabel: 'Kafe',
    pinColor: '#b45309',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
    // Coffee cup
    svgPath:
      '<path d="M10 2v2M14 2v2M6 2v2" /><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />',
  },
  'Kütüphane': {
    key: 'Kütüphane',
    shortLabel: 'Kütüphane',
    pinColor: '#d97706',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
    // Open book
    svgPath:
      '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />',
  },
  'Spor & Sağlık': {
    key: 'Spor & Sağlık',
    shortLabel: 'Spor',
    pinColor: '#059669',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
    // Trophy (sports)
    svgPath:
      '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2" /><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2" /><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3" /><path d="M4 22h16" /><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" /><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3" />',
  },
  'İbadethane': {
    key: 'İbadethane',
    shortLabel: 'Cami',
    pinColor: '#15803d',
    badgeClass:
      'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-500/30',
    // Mosque dome & minaret
    svgPath:
      '<path d="M3 21h18M5 21V12h12v9" /><path d="M6 12a5 5 0 0 1 10 0" /><path d="M11 4.5V7" /><path d="M9.5 21v-4a1.5 1.5 0 0 1 3 0v4" /><path d="M19.5 21V8M18 9h3M19.5 5l1.2 3h-2.4z" />',
  },
  'Durak': {
    key: 'Durak',
    shortLabel: 'Durak',
    pinColor: '#0284c7',
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30',
    // Bus
    svgPath:
      '<path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3" /><circle cx="7" cy="18" r="2" /><circle cx="16" cy="18" r="2" />',
  },
  'Sosyal / İdari': {
    key: 'Sosyal / İdari',
    shortLabel: 'İdari / Sosyal',
    pinColor: '#0f766e',
    badgeClass:
      'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30',
    // Landmark
    svgPath:
      '<line x1="3" x2="21" y1="22" y2="22" /><line x1="6" x2="6" y1="18" y2="11" /><line x1="10" x2="10" y1="18" y2="11" /><line x1="14" x2="14" y1="18" y2="11" /><line x1="18" x2="18" y1="18" y2="11" /><polygon points="12 2 20 7 4 7" />',
  },
};

export const CAMPUS_VIEWPORTS: Record<
  CampusFilter,
  { center: [number, number]; zoom: number }
> = {
  'Tümü': { center: [36.7215, 37.1105], zoom: 13 },
  'Merkez Kampüs': { center: [36.7313, 37.1023], zoom: 16 },
  'Karataş Kampüsü': { center: [36.7178, 37.1227], zoom: 17 },
  'Mercidabık Kampüsü': { center: [36.7067, 37.1182], zoom: 17 },
};

export const CATEGORY_FILTER_LIST: Array<{
  value: MapCategoryFilter;
  label: string;
}> = [
  { value: 'Tümü', label: 'Tümü' },
  { value: 'Fakülte', label: 'Fakülte' },
  { value: 'Yemekhane', label: 'Yemekhane' },
  { value: 'Kafe', label: 'Kafe' },
  { value: 'Kütüphane', label: 'Kütüphane' },
  { value: 'Spor & Sağlık', label: 'Spor' },
  { value: 'İbadethane', label: 'Cami' },
  { value: 'Durak', label: 'Durak' },
  { value: 'Yüksekokul', label: 'Yüksekokul' },
  { value: 'Sosyal / İdari', label: 'İdari / Sosyal' },
];

/**
 * Normalizes legacy cached building types (e.g. when Kütüphane or Yemekhane was saved as 'Sosyal / İdari')
 */
export function resolveBuildingCategory(loc: CampusBuilding): CampusBuilding['type'] {
  const nameLower = (loc.name || '').toLowerCase();
  if (loc.type === 'Durak' || nameLower.includes('durağı') || nameLower.includes('durak')) {
    return 'Durak';
  }
  if (loc.type === 'Yemekhane' || nameLower.includes('yemekhane')) {
    return 'Yemekhane';
  }
  if (loc.type === 'Kafe' || nameLower.includes('kafe')) {
    return 'Kafe';
  }
  if (loc.type === 'İbadethane' || nameLower.includes('cami') || nameLower.includes('mescit')) {
    return 'İbadethane';
  }
  if (loc.type === 'Kütüphane' || nameLower.includes('kütüphane')) {
    return 'Kütüphane';
  }
  if (
    loc.type === 'Spor & Sağlık' ||
    nameLower.includes('spor salonu') ||
    nameLower.includes('halı saha') ||
    nameLower.includes('havuz')
  ) {
    return 'Spor & Sağlık';
  }
  return loc.type || 'Sosyal / İdari';
}

export function resolveBuildingPinVisual(loc: CampusBuilding): { pinColor: string; svgPath: string } {
  const category = resolveBuildingCategory(loc);
  const meta = MAP_CATEGORY_META[category];
  const nameLower = (loc.name || '').toLowerCase();

  if (nameLower.includes('havuz')) {
    return {
      pinColor: '#0891b2',
      svgPath:
        '<path d="M2 12q2.5 2 5 0t5 0 5 0 5 0" /><path d="M2 19q2.5 2 5 0t5 0 5 0 5 0" /><path d="M2 5q2.5 2 5 0t5 0 5 0 5 0" />',
    };
  }

  return { pinColor: meta.pinColor, svgPath: meta.svgPath };
}

export function calculateHaversineMeters(from: LatLng, to: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function estimateWalking(from: LatLng, to: LatLng): WalkingEstimate {
  const directMeters = calculateHaversineMeters(from, to);
  // 1.25x pedestrian walkway winding factor on campus footpaths
  const walkingMeters = Math.round(directMeters * 1.25);
  // Average campus walking speed: ~4.8 km/h (80 meters/minute)
  const walkingMinutes = Math.max(1, Math.round(walkingMeters / 80));

  const distanceLabel =
    walkingMeters < 1000
      ? `${Math.max(10, Math.round(walkingMeters / 10) * 10)} m`
      : `${(walkingMeters / 1000).toFixed(1).replace('.', ',')} km`;

  const durationLabel =
    walkingMinutes < 60
      ? `~${walkingMinutes} dk yürüyüş`
      : `~${Math.floor(walkingMinutes / 60)} sa ${walkingMinutes % 60 > 0 ? `${walkingMinutes % 60} dk ` : ''}yürüyüş`;

  return {
    directMeters,
    walkingMeters,
    walkingMinutes,
    distanceLabel,
    durationLabel,
  };
}

/**
 * Builds a walking navigation deep-link that launches Google Maps / native mobile navigation apps
 * without requiring any API key.
 */
export function buildWalkingNavigationUrl(target: LatLng, origin?: LatLng | null): string {
  const dest = `${target.lat},${target.lng}`;
  const params = new URLSearchParams({
    api: '1',
    destination: dest,
    travelmode: 'walking',
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
