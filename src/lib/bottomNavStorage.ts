/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Alt Gezinme Çubuğu (BottomNav) Sıralama ve Görünürlük Yönetimi
 */

import { deletePreference, readPreference, writePreference } from './preferencesPersistence';

export type BottomNavItemId =
  | 'home'
  | 'news'
  | 'campus'
  | 'announcements'
  | 'schedule'
  | 'menu'
  | 'bologna'
  | 'calendar'
  | 'directory'
  | 'academy';

export interface BottomNavItemConfig {
  id: BottomNavItemId;
  label: string;
  subtitle: string;
  to: string;
  iconName: string;
  visible: boolean;
  order: number;
}

export const BOTTOM_NAV_MIN_VISIBLE = 2;
export const BOTTOM_NAV_MAX_VISIBLE = 5;

export const DEFAULT_BOTTOM_NAV_ITEMS: BottomNavItemConfig[] = [
  {
    id: 'home',
    label: 'Ana Sayfa',
    subtitle: 'Güncel özet ve kampüs akışı',
    to: '/',
    iconName: 'Home',
    visible: true,
    order: 0,
  },
  {
    id: 'news',
    label: 'Haberler',
    subtitle: 'Üniversite ve fakülte haberleri',
    to: '/news',
    iconName: 'Newspaper',
    visible: true,
    order: 1,
  },
  {
    id: 'campus',
    label: 'Kampüs',
    subtitle: 'Tüm kampüs servisleri ve rehber',
    to: '/campus',
    iconName: 'LayoutGrid',
    visible: true,
    order: 2,
  },
  {
    id: 'announcements',
    label: 'Duyurular',
    subtitle: 'Öğrenci işleri ve idari duyurular',
    to: '/announcements',
    iconName: 'Megaphone',
    visible: true,
    order: 3,
  },
  {
    id: 'schedule',
    label: 'Derslerim',
    subtitle: 'Haftalık ders programı ve notlar',
    to: '/schedule',
    iconName: 'GraduationCap',
    visible: true,
    order: 4,
  },
  // Extra optional tabs users can swap into the bottom bar (max 5 active):
  {
    id: 'menu',
    label: 'Yemekhane',
    subtitle: 'Günlük ve aylık yemek menüsü',
    to: '/menu',
    iconName: 'ChefHat',
    visible: false,
    order: 5,
  },
  {
    id: 'bologna',
    label: 'Bologna',
    subtitle: 'Ders planları ve AKTS bilgileri',
    to: '/bologna',
    iconName: 'Landmark',
    visible: false,
    order: 6,
  },
  {
    id: 'calendar',
    label: 'Takvim',
    subtitle: 'Akademik takvim ve sınav tarihleri',
    to: '/calendar',
    iconName: 'CalendarClock',
    visible: false,
    order: 7,
  },
  {
    id: 'directory',
    label: 'Personel',
    subtitle: 'Akademik kadro ve iletişim',
    to: '/directory',
    iconName: 'Users',
    visible: false,
    order: 8,
  },
  {
    id: 'academy',
    label: 'Akademi',
    subtitle: 'Şube takibi, grup kurası, tez ve ofis afişi',
    to: '/academy',
    iconName: 'School',
    visible: false,
    order: 9,
  },
];

export const BOTTOM_NAV_STORAGE_KEY = 'k7_bottom_nav_v1';
export const BOTTOM_NAV_CHANGED_EVENT = 'k7_bottom_nav_changed';

function hydrateBottomNavConfigs(
  parsed: Array<{ id?: string; visible?: boolean; order?: number }>
): BottomNavItemConfig[] {
  const defaultMap = new Map<BottomNavItemId, BottomNavItemConfig>();
  DEFAULT_BOTTOM_NAV_ITEMS.forEach((d) => defaultMap.set(d.id, d));

  const sortedParsed = parsed
    .filter((p) => Boolean(p && typeof p === 'object'))
    .sort((a, b) => {
      const orderA = typeof a.order === 'number' ? a.order : 999;
      const orderB = typeof b.order === 'number' ? b.order : 999;
      return orderA - orderB;
    });

  const result: BottomNavItemConfig[] = [];
  const seenIds = new Set<BottomNavItemId>();

  for (const item of sortedParsed) {
    const id = item?.id as BottomNavItemId | undefined;
    if (!id || !defaultMap.has(id) || seenIds.has(id)) continue;
    seenIds.add(id);
    const def = defaultMap.get(id)!;
    result.push({
      ...def,
      visible: typeof item.visible === 'boolean' ? item.visible : def.visible,
      order: result.length,
    });
  }

  for (const def of DEFAULT_BOTTOM_NAV_ITEMS) {
    if (!seenIds.has(def.id)) {
      result.push({
        ...def,
        order: result.length,
      });
    }
  }

  // Enforce safe mobile bounds (2..5 visible tabs) even if storage was manually edited
  let visibleCount = 0;
  const clamped = result.map((item) => {
    if (item.visible) {
      if (visibleCount < BOTTOM_NAV_MAX_VISIBLE) {
        visibleCount += 1;
        return item;
      }
      return { ...item, visible: false };
    }
    return item;
  });

  if (visibleCount < BOTTOM_NAV_MIN_VISIBLE) {
    for (let i = 0; i < clamped.length && visibleCount < BOTTOM_NAV_MIN_VISIBLE; i++) {
      if (!clamped[i].visible) {
        clamped[i] = { ...clamped[i], visible: true };
        visibleCount += 1;
      }
    }
  }

  return clamped.map((item, idx) => ({ ...item, order: idx }));
}

export function getBottomNavConfigs(): BottomNavItemConfig[] {
  if (typeof window === 'undefined') return DEFAULT_BOTTOM_NAV_ITEMS;

  try {
    const raw = readPreference(BOTTOM_NAV_STORAGE_KEY);
    if (!raw) return DEFAULT_BOTTOM_NAV_ITEMS;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_BOTTOM_NAV_ITEMS;

    return hydrateBottomNavConfigs(parsed);
  } catch (err) {
    console.warn('Bottom nav configs parse error, using default:', err);
    return DEFAULT_BOTTOM_NAV_ITEMS;
  }
}

export function saveBottomNavConfigs(configs: BottomNavItemConfig[]): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = configs.map((c, idx) => ({
      id: c.id,
      visible: c.visible,
      order: idx,
    }));
    writePreference(BOTTOM_NAV_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(BOTTOM_NAV_CHANGED_EVENT, { detail: configs }));
  } catch (err) {
    console.warn('Could not save bottom nav configs:', err);
  }
}

export function moveBottomNavItem(
  configs: BottomNavItemConfig[],
  id: BottomNavItemId,
  direction: 'up' | 'down'
): BottomNavItemConfig[] {
  const index = configs.findIndex((c) => c.id === id);
  if (index === -1) return configs;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= configs.length) return configs;

  const updated = [...configs];
  const [removed] = updated.splice(index, 1);
  updated.splice(targetIndex, 0, removed);

  return updated.map((item, idx) => ({ ...item, order: idx }));
}

export function toggleBottomNavVisibility(
  configs: BottomNavItemConfig[],
  id: BottomNavItemId
): BottomNavItemConfig[] {
  return configs.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c));
}

export function resetBottomNavConfigs(): BottomNavItemConfig[] {
  if (typeof window !== 'undefined') {
    try {
      deletePreference(BOTTOM_NAV_STORAGE_KEY);
      window.dispatchEvent(
        new CustomEvent(BOTTOM_NAV_CHANGED_EVENT, { detail: DEFAULT_BOTTOM_NAV_ITEMS })
      );
    } catch {}
  }
  return DEFAULT_BOTTOM_NAV_ITEMS;
}
