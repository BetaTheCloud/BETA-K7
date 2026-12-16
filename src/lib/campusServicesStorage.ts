/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Kampüs Hizmetleri (Tüm Servisler) Sıralama ve Görünürlük Yönetimi
 */

import type { CampusTabKey } from '../components/campus/types';
import { deletePreference, readPreference, writePreference } from './preferencesPersistence';

export type CampusServiceId =
  | 'phonebook'
  | 'directory'
  | 'events'
  | 'transport'
  | 'forms'
  | 'library'
  | 'sports'
  | 'hotel'
  | 'map'
  | 'schedule'
  | 'academy';

export interface CampusServiceConfig {
  id: CampusServiceId;
  tabKey?: Exclude<CampusTabKey, 'all'>;
  route?: string;
  title: string;
  tabLabel: string;
  shortDesc: string;
  description: string;
  iconName: string;
  iconBgClass: string;
  tabColorClass: string;
  actionLabel: string;
  visible: boolean;
  order: number;
}

export const CAMPUS_SERVICES_MIN_VISIBLE = 2;

export const DEFAULT_CAMPUS_SERVICES: CampusServiceConfig[] = [
  {
    id: 'phonebook',
    tabKey: 'phonebook',
    title: 'Telefon Rehberi',
    tabLabel: 'Telefon Rehberi',
    shortDesc: 'Fakülte, bölüm ve santral dahili numaraları',
    description:
      'Fakülteler, bölümler, daire başkanlıkları ve santral dahililerinin hiyerarşik iletişim rehberi.',
    iconName: 'PhoneCall',
    iconBgClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tabColorClass: 'text-amber-600 dark:text-amber-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 0,
  },
  {
    id: 'directory',
    tabKey: 'directory',
    title: 'Personel Rehberi',
    tabLabel: 'Personel',
    shortDesc: '12 fakülte ve tüm akademik kadro iletişimi',
    description:
      '12 Fakülte ve tüm bölümlerin güncel akademik kadrosu, unvanları ve doğrudan iletişim adresleri.',
    iconName: 'Users',
    iconBgClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tabColorClass: 'text-amber-600 dark:text-amber-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 1,
  },
  {
    id: 'events',
    tabKey: 'events',
    title: 'Etkinlik Takvimi',
    tabLabel: 'Etkinlikler',
    shortDesc: 'Konferans, sergi, panel ve salon bilgileri',
    description: 'Konferanslar, sergiler, fuarlar, paneller ve salon bilgileri.',
    iconName: 'Calendar',
    iconBgClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    tabColorClass: 'text-rose-600 dark:text-rose-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 2,
  },
  {
    id: 'transport',
    tabKey: 'transport',
    title: 'Ulaşım & Dolmuş',
    tabLabel: 'Ulaşım',
    shortDesc: 'Şehir içi dolmuş hatları ve Gaziantep seferleri',
    description:
      'Kilis şehir içi dolmuş hatları (1, 2, 3 Nolu), Gaziantep seferleri ve taksi.',
    iconName: 'Bus',
    iconBgClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    tabColorClass: 'text-blue-600 dark:text-blue-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 3,
  },
  {
    id: 'forms',
    tabKey: 'forms',
    title: 'Matbu Formlar',
    tabLabel: 'Dilekçe & Form',
    shortDesc: 'Mazeret, tek ders ve kayıt dilekçeleri (DOCX/PDF)',
    description:
      'Mazeret sınavı, tek ders, kayıt dondurma, yatay geçiş dilekçeleri (DOCX/PDF).',
    iconName: 'FileText',
    iconBgClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tabColorClass: 'text-amber-600 dark:text-amber-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 4,
  },
  {
    id: 'library',
    tabKey: 'library',
    title: 'Merkez Kütüphane',
    tabLabel: 'Kütüphane',
    shortDesc: 'Çalışma saatleri, 7/24 salon ve kitap arama',
    description:
      'Çalışma saatleri, vize/final 7/24 salonları, kitap arama ve ödünç kuralları.',
    iconName: 'BookOpen',
    iconBgClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    tabColorClass: 'text-indigo-600 dark:text-indigo-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 5,
  },
  {
    id: 'sports',
    tabKey: 'sports',
    title: 'Spor',
    tabLabel: 'Spor',
    shortDesc: 'Yüzme havuzu, fitness salonu ve halı saha saatleri',
    description:
      'Tesisler, yarı olimpik yüzme havuzu, fitness & spor salonu ve halı saha seans saatleri ile ücret tarifeleri.',
    iconName: 'Trophy',
    iconBgClass: 'bg-green-500/10 text-green-600 dark:text-green-400',
    tabColorClass: 'text-green-600 dark:text-green-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 6,
  },
  {
    id: 'hotel',
    tabKey: 'hotel',
    title: 'Uygulama Oteli',
    tabLabel: 'Uygulama Oteli',
    shortDesc: 'Konukevi oda seçenekleri ve tarifeler',
    description:
      'Kampüs konukevi oda seçenekleri, indirimli tarifeler ve resepsiyon iletişimi.',
    iconName: 'Hotel',
    iconBgClass: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    tabColorClass: 'text-cyan-600 dark:text-cyan-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 7,
  },
  {
    id: 'map',
    tabKey: 'map',
    title: 'Harita',
    tabLabel: 'Harita',
    shortDesc: 'Yerleşkeler, fakülteler ve yol tarifi',
    description:
      'Yerleşkeler: Merkez, Karataş ve Mercidabık fakülteleri, amfileri ve Google Haritalar rotası.',
    iconName: 'MapPin',
    iconBgClass: 'bg-red-500/10 text-red-600 dark:text-red-400',
    tabColorClass: 'text-red-600 dark:text-red-400',
    actionLabel: 'Görüntüle',
    visible: true,
    order: 8,
  },
  {
    id: 'schedule',
    route: '/schedule',
    title: 'Derslerim',
    tabLabel: 'Derslerim',
    shortDesc: 'Haftalık ders programı, notlar ve sınav takvimi',
    description:
      'Haftalık ders programınız, ders notları arşivi, PDF aktarma ve yaklaşan sınav takviminiz.',
    iconName: 'GraduationCap',
    iconBgClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tabColorClass: 'text-amber-600 dark:text-amber-400',
    actionLabel: 'Aç',
    visible: true,
    order: 9,
  },
  {
    id: 'academy',
    route: '/academy',
    title: 'Akademi',
    tabLabel: 'Akademi',
    shortDesc: 'Sınıf-ders takibi, izlence, föy kitapçığı, ÖÇ matrisi ve ofis afişi',
    description:
      'Akademisyenler için Hazırlık, 1–6. sınıf ve lisansüstü ders takibi, Bologna bağlantılı ders izlencesi ve föy kitapçığı, ÖÇ–sınav matrisi, grup kurası, tez panosu ve A4 ofis kapı afişi.',
    iconName: 'School',
    iconBgClass: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
    tabColorClass: 'text-teal-600 dark:text-teal-400',
    actionLabel: 'Aç',
    visible: true,
    order: 10,
  },
];

export const CAMPUS_SERVICES_STORAGE_KEY = 'k7_campus_services_v1';
export const CAMPUS_SERVICES_CHANGED_EVENT = 'k7_campus_services_changed';

function hydrateCampusServices(
  parsed: Array<{ id?: string; visible?: boolean; order?: number }>
): CampusServiceConfig[] {
  const defaultMap = new Map<CampusServiceId, CampusServiceConfig>();
  DEFAULT_CAMPUS_SERVICES.forEach((d) => defaultMap.set(d.id, d));

  const sortedParsed = parsed
    .filter((p) => Boolean(p && typeof p === 'object'))
    .sort((a, b) => {
      const orderA = typeof a.order === 'number' ? a.order : 999;
      const orderB = typeof b.order === 'number' ? b.order : 999;
      return orderA - orderB;
    });

  const result: CampusServiceConfig[] = [];
  const seenIds = new Set<CampusServiceId>();

  for (const item of sortedParsed) {
    const id = item?.id as CampusServiceId | undefined;
    if (!id || !defaultMap.has(id) || seenIds.has(id)) continue;
    seenIds.add(id);
    const def = defaultMap.get(id)!;
    result.push({
      ...def,
      visible: typeof item.visible === 'boolean' ? item.visible : def.visible,
      order: result.length,
    });
  }

  for (const def of DEFAULT_CAMPUS_SERVICES) {
    if (!seenIds.has(def.id)) {
      result.push({
        ...def,
        order: result.length,
      });
    }
  }

  // Ensure at least CAMPUS_SERVICES_MIN_VISIBLE services stay visible
  let visibleCount = result.filter((r) => r.visible).length;
  if (visibleCount < CAMPUS_SERVICES_MIN_VISIBLE) {
    for (let i = 0; i < result.length && visibleCount < CAMPUS_SERVICES_MIN_VISIBLE; i++) {
      if (!result[i].visible) {
        result[i] = { ...result[i], visible: true };
        visibleCount += 1;
      }
    }
  }

  return result.map((item, idx) => ({ ...item, order: idx }));
}

export function getCampusServicesConfigs(): CampusServiceConfig[] {
  if (typeof window === 'undefined') return DEFAULT_CAMPUS_SERVICES;

  try {
    const raw = readPreference(CAMPUS_SERVICES_STORAGE_KEY);
    if (!raw) return DEFAULT_CAMPUS_SERVICES;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CAMPUS_SERVICES;

    return hydrateCampusServices(parsed);
  } catch (err) {
    console.warn('Campus services configs parse error, using default:', err);
    return DEFAULT_CAMPUS_SERVICES;
  }
}

export function saveCampusServicesConfigs(configs: CampusServiceConfig[]): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = configs.map((c, idx) => ({
      id: c.id,
      visible: c.visible,
      order: idx,
    }));
    writePreference(CAMPUS_SERVICES_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(CAMPUS_SERVICES_CHANGED_EVENT, { detail: configs }));
  } catch (err) {
    console.warn('Could not save campus services configs:', err);
  }
}

export function moveCampusService(
  configs: CampusServiceConfig[],
  id: CampusServiceId,
  direction: 'up' | 'down'
): CampusServiceConfig[] {
  const index = configs.findIndex((c) => c.id === id);
  if (index === -1) return configs;

  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= configs.length) return configs;

  const updated = [...configs];
  const [removed] = updated.splice(index, 1);
  updated.splice(targetIndex, 0, removed);

  return updated.map((item, idx) => ({ ...item, order: idx }));
}

export function toggleCampusServiceVisibility(
  configs: CampusServiceConfig[],
  id: CampusServiceId
): CampusServiceConfig[] {
  return configs.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c));
}

export function resetCampusServicesConfigs(): CampusServiceConfig[] {
  if (typeof window !== 'undefined') {
    try {
      deletePreference(CAMPUS_SERVICES_STORAGE_KEY);
      window.dispatchEvent(
        new CustomEvent(CAMPUS_SERVICES_CHANGED_EVENT, { detail: DEFAULT_CAMPUS_SERVICES })
      );
    } catch {}
  }
  return DEFAULT_CAMPUS_SERVICES;
}
