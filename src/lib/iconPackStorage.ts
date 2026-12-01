/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - İkon Paketi Depolama & Yönetim Servisi
 */

import { useState, useEffect } from 'react';
import { readPreference, writePreference } from './preferencesPersistence';

export type IconPackId = 'lucide' | 'material' | 'tabler' | 'heroicons';

export interface IconPackOption {
  id: IconPackId;
  name: string;
  tagline: string;
  badge: string;
  description: string;
  sampleIconName: string;
}

export const ICON_PACKS: IconPackOption[] = [
  {
    id: 'lucide',
    name: 'Lucide Icons',
    tagline: 'Modern & Minimalist Vektör Çizgiler (v1.72)',
    badge: 'Varsayılan',
    description: '2px dengeli çizgi kalınlığı, yüksek okunabilirlik ve açık kaynak standardı.',
    sampleIconName: 'Calendar'
  },
  {
    id: 'material',
    name: 'Google Material Symbols',
    tagline: 'Google Fonts & Android Resmi Tasarım Dili',
    badge: 'Google',
    description: 'Resmi Google Material Symbols ailesi. Yerel WOFF2 yazı tipiyle Android APK içinde %100 çevrimdışı çalışır.',
    sampleIconName: 'Calendar'
  },
  {
    id: 'tabler',
    name: 'Tabler Icons',
    tagline: 'Geniş Akademik & Kampüs İkon Ailesi (v3.51)',
    badge: 'Akademik',
    description: '5.200+ zengin ikon havuzu, yuvarlak hatlar ve üniversite portallarına özel tasarım.',
    sampleIconName: 'Calendar'
  },
  {
    id: 'heroicons',
    name: 'Heroicons',
    tagline: 'Tailwind Labs İmzalı Keskin & Resmi Hatlar',
    badge: 'Tailwind',
    description: 'Tailwind CSS mimarları tarafından tasarlanan, resmi ve kurumsal ciddiyete sahip ikon seti.',
    sampleIconName: 'Calendar'
  }
];

export const STORAGE_KEY_ICON_PACK = 'k7_selected_icon_pack';
export const ICON_PACK_CHANGED_EVENT = 'k7_icon_pack_changed';

export function getStoredIconPack(): IconPackId {
  const saved = readPreference(STORAGE_KEY_ICON_PACK);
  if (saved === 'lucide' || saved === 'material' || saved === 'tabler' || saved === 'heroicons') {
    return saved;
  }
  return 'lucide';
}

export function setStoredIconPack(pack: IconPackId): void {
  try {
    writePreference(STORAGE_KEY_ICON_PACK, pack);
    window.dispatchEvent(new CustomEvent(ICON_PACK_CHANGED_EVENT, { detail: pack }));
  } catch (e) {
    console.error('İkon paketi kaydedilemedi:', e);
  }
}

export function useIconPack(): [IconPackId, (pack: IconPackId) => void] {
  const [currentPack, setCurrentPack] = useState<IconPackId>(() => getStoredIconPack());

  useEffect(() => {
    const handlePackChange = (e: Event) => {
      const customEvent = e as CustomEvent<IconPackId>;
      if (customEvent.detail) {
        setCurrentPack(customEvent.detail);
      } else {
        setCurrentPack(getStoredIconPack());
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === STORAGE_KEY_ICON_PACK) {
        setCurrentPack(getStoredIconPack());
      }
    };

    window.addEventListener(ICON_PACK_CHANGED_EVENT, handlePackChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(ICON_PACK_CHANGED_EVENT, handlePackChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const changePack = (pack: IconPackId) => {
    setStoredIconPack(pack);
    setCurrentPack(pack);
  };

  return [currentPack, changePack];
}
