/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Akademik Teşvik Puanı Ön Hesaplayıcı Depolama ve Hesaplama Motoru
 *
 * YÖK Akademik Teşvik Ödeneği Yönetmeliği (Tablo 1 ve Tablo 4) esas alınarak:
 * - 9 resmi faaliyet türü ve tür bazlı tavan puanlar
 * - Kişi sayısı katsayısı (k: 1->1.0, 2->0.8, 3->0.6, 4->0.45, 5+->1/n)
 * - Dergi çeyreklik katsayısı (p: Q1=1.0, Q2=0.8, Q3=0.5, Q4=0.25, AHCI=0.5)
 * - Proje görev katsayısı (r: Yürütücü=1.0, Araştırmacı/Bursiyer=0.5)
 * - 30 puan alt barajı ve 100 puan genel tavan kontrolü
 * - Akademik Özgeçmiş (CV) kayıtlarından tek tıkla aktarım
 */

import {
  ACADEMY_DATA_CHANGED_EVENT,
  AcademicCvData,
  AcademicProfile,
  hasAcademicProfileData,
  OfficeCardTheme,
} from './academyStorage';

export const ACADEMY_INCENTIVE_KEY = 'k7_academy_incentive_v1';

export type IncentiveCategoryId =
  | 'proje'
  | 'arastirma'
  | 'yayin'
  | 'tasarim'
  | 'sergi'
  | 'patent'
  | 'atif'
  | 'teblig'
  | 'odul';

export type JournalQuartile = 'none' | 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'AHCI';
export type ProjectRole = 'yurutucu' | 'arastirmaci';

export interface IncentiveCategoryMeta {
  id: IncentiveCategoryId;
  label: string;
  shortLabel: string;
  maxCap: number;
  description: string;
  usesAuthorK: boolean;
  usesProjectR: boolean;
  usesQuantity: boolean;
}

export interface IncentiveSubType {
  id: string;
  category: IncentiveCategoryId;
  label: string;
  ratePercent: number; // Tablo 4 oranı (%) -> baz puan = category.maxCap * (ratePercent / 100)
  supportsQuartile?: boolean;
  hint?: string;
}

export const INCENTIVE_CATEGORIES: IncentiveCategoryMeta[] = [
  {
    id: 'proje',
    label: 'Proje',
    shortLabel: 'Proje',
    maxCap: 20,
    description: 'TÜBİTAK, AB ve uluslararası/kamu Ar-Ge projeleri (BAP kapsam dışıdır)',
    usesAuthorK: false,
    usesProjectR: true,
    usesQuantity: false,
  },
  {
    id: 'arastirma',
    label: 'Araştırma',
    shortLabel: 'Araştırma',
    maxCap: 15,
    description: 'En az 2 ay süreli yurt dışı veya yurt içi bilimsel araştırmalar',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
  {
    id: 'yayin',
    label: 'Yayın',
    shortLabel: 'Yayın',
    maxCap: 30,
    description: 'SCI-E, SSCI, AHCI, alan indeksli, TR Dizin makaleler ve akademik kitaplar',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
  {
    id: 'tasarim',
    label: 'Tasarım',
    shortLabel: 'Tasarım',
    maxCap: 15,
    description: 'Tescilli endüstriyel, mimari, peyzaj veya sanatsal tasarımlar',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
  {
    id: 'sergi',
    label: 'Sergi',
    shortLabel: 'Sergi',
    maxCap: 15,
    description: 'Jürili/hakemli uluslararası ve ulusal kişisel veya karma sergiler',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
  {
    id: 'patent',
    label: 'Patent',
    shortLabel: 'Patent',
    maxCap: 30,
    description: 'Uluslararası/ulusal tescilli patentler ve faydalı modeller',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
  {
    id: 'atif',
    label: 'Atıf',
    shortLabel: 'Atıf',
    maxCap: 30,
    description: 'SCI-E, SSCI, AHCI, alan indeksli dergi veya kitap atıfları (kişi sayısı bölünmez)',
    usesAuthorK: false,
    usesProjectR: false,
    usesQuantity: true,
  },
  {
    id: 'teblig',
    label: 'Tebliğ (Bildiri)',
    shortLabel: 'Tebliğ',
    maxCap: 20,
    description: 'Uluslararası veya ulusal bilimsel toplantılarda tam metin sözlü bildiriler',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
  {
    id: 'odul',
    label: 'Ödül',
    shortLabel: 'Ödül',
    maxCap: 20,
    description: 'YÖK, TÜBİTAK, TÜBA ve uluslararası/ulusal kurumsal bilim ödülleri',
    usesAuthorK: true,
    usesProjectR: false,
    usesQuantity: false,
  },
];

export const INCENTIVE_SUBTYPES: IncentiveSubType[] = [
  // PROJE (Tavan 20)
  {
    id: 'proje_uluslararasi_buyuk',
    category: 'proje',
    label: 'TÜBİTAK 1001 / 1003 / 1004 / 1007 / 3501 veya AB Horizon / COST',
    ratePercent: 100,
    hint: 'Yürütücü 20 puan, Araştırmacı/Bursiyer 10 puan',
  },
  {
    id: 'proje_diger_kamu',
    category: 'proje',
    label: 'TÜBİTAK 1002 / 3005 / 1505 veya Diğer Kamu / Sanayi Ar-Ge Projesi',
    ratePercent: 50,
    hint: 'Yürütücü 10 puan, Araştırmacı 5 puan',
  },
  // ARAŞTIRMA (Tavan 15)
  {
    id: 'arastirma_yurtdisi',
    category: 'arastirma',
    label: 'Yurt Dışı Bilimsel Araştırma (En az 2 ay, kurum onaylı)',
    ratePercent: 100,
  },
  {
    id: 'arastirma_yurtici',
    category: 'arastirma',
    label: 'Yurt İçi Bilimsel Araştırma (En az 2 ay, kurum onaylı)',
    ratePercent: 50,
  },
  // YAYIN (Tavan 30)
  {
    id: 'yayin_sci_ozgun',
    category: 'yayin',
    label: 'SCI / SCI-Expanded / SSCI / AHCI Özgün Araştırma Makalesi',
    ratePercent: 100,
    supportsQuartile: true,
    hint: 'Çeyreklik (Q1-Q4/AHCI) ve yazar sayısı katsayısı uygulanır',
  },
  {
    id: 'yayin_sci_derleme',
    category: 'yayin',
    label: 'SCI / SCI-E / SSCI / AHCI Derleme, Vaka Takdimi veya Teknik Not',
    ratePercent: 50,
    supportsQuartile: true,
  },
  {
    id: 'yayin_alan_indeksi',
    category: 'yayin',
    label: 'Alan İndeksli (Scopus, ESCI vb.) Uluslararası Hakemli Makale',
    ratePercent: 40,
  },
  {
    id: 'yayin_tr_dizin',
    category: 'yayin',
    label: 'TR Dizin / Ulusal Hakemli Dergi Makalesi',
    ratePercent: 30,
  },
  {
    id: 'yayin_uluslararasi_kitap',
    category: 'yayin',
    label: 'Uluslararası Tanınmış Yayınevi Özgün Bilimsel Kitap',
    ratePercent: 60,
  },
  {
    id: 'yayin_uluslararasi_bolum',
    category: 'yayin',
    label: 'Uluslararası Tanınmış Yayınevi Kitap Bölümü',
    ratePercent: 30,
  },
  {
    id: 'yayin_ulusal_kitap',
    category: 'yayin',
    label: 'Ulusal Tanınmış Yayınevi Özgün Bilimsel Kitap',
    ratePercent: 40,
  },
  {
    id: 'yayin_ulusal_bolum',
    category: 'yayin',
    label: 'Ulusal Tanınmış Yayınevi Kitap Bölümü',
    ratePercent: 20,
  },
  // TASARIM (Tavan 15)
  {
    id: 'tasarim_uluslararasi',
    category: 'tasarim',
    label: 'Uluslararası Tescilli / Kamulaştırılmış Tasarım',
    ratePercent: 100,
  },
  {
    id: 'tasarim_ulusal',
    category: 'tasarim',
    label: 'Ulusal Tescilli Endüstriyel / Mimari / Sanatsal Tasarım',
    ratePercent: 50,
  },
  // SERGİ (Tavan 15)
  {
    id: 'sergi_uluslararasi_kisisel',
    category: 'sergi',
    label: 'Özgün Uluslararası Kişisel Sergi / Resital / Konser',
    ratePercent: 100,
  },
  {
    id: 'sergi_uluslararasi_karma',
    category: 'sergi',
    label: 'Uluslararası Jürili Karma Sergi / Etkinlik',
    ratePercent: 50,
  },
  {
    id: 'sergi_ulusal_kisisel',
    category: 'sergi',
    label: 'Özgün Ulusal Kişisel Sergi / Resital',
    ratePercent: 40,
  },
  {
    id: 'sergi_ulusal_karma',
    category: 'sergi',
    label: 'Ulusal Jürili Karma Sergi',
    ratePercent: 20,
  },
  // PATENT (Tavan 30)
  {
    id: 'patent_uluslararasi',
    category: 'patent',
    label: 'Uluslararası Tescilli Patent',
    ratePercent: 100,
  },
  {
    id: 'patent_ulusal',
    category: 'patent',
    label: 'Ulusal Tescilli Patent',
    ratePercent: 60,
  },
  {
    id: 'patent_faydali_model',
    category: 'patent',
    label: 'Tescilli Faydalı Model',
    ratePercent: 30,
  },
  // ATIF (Tavan 30, adet bazlı)
  {
    id: 'atif_sci',
    category: 'atif',
    label: 'SCI / SCI-E / SSCI / AHCI Dergide Yapılan Atıf (Adet)',
    ratePercent: 4,
    hint: 'Her 1 atıf = 1.20 puan (tavan 30 puan)',
  },
  {
    id: 'atif_kitap_uluslararasi',
    category: 'atif',
    label: 'Uluslararası Tanınmış Yayınevi Kitabında Atıf (Adet)',
    ratePercent: 3,
    hint: 'Her 1 atıf = 0.90 puan',
  },
  {
    id: 'atif_alan_indeksi',
    category: 'atif',
    label: 'Alan İndeksli (Scopus / ESCI vb.) Dergi Atıfı (Adet)',
    ratePercent: 2,
    hint: 'Her 1 atıf = 0.60 puan',
  },
  {
    id: 'atif_tr_dizin',
    category: 'atif',
    label: 'TR Dizin / Ulusal Hakemli Dergi Atıfı (Adet)',
    ratePercent: 1,
    hint: 'Her 1 atıf = 0.30 puan',
  },
  // TEBLİĞ (Tavan 20)
  {
    id: 'teblig_uluslararasi',
    category: 'teblig',
    label: 'Uluslararası Bilimsel Toplantıda Tam Metin Sözlü Bildiri',
    ratePercent: 50,
    hint: 'En az 5 farklı ülkeden konuşmacı şartı aranır',
  },
  {
    id: 'teblig_ulusal',
    category: 'teblig',
    label: 'Ulusal Bilimsel Toplantıda Tam Metin Sözlü Bildiri',
    ratePercent: 25,
  },
  // ÖDÜL (Tavan 20)
  {
    id: 'odul_yok_tubitak',
    category: 'odul',
    label: 'YÖK / TÜBİTAK / TÜBA Bilim ve Teşvik Ödülü',
    ratePercent: 100,
  },
  {
    id: 'odul_uluslararasi',
    category: 'odul',
    label: 'Uluslararası Saygın Bilim / Sanat Ödülü',
    ratePercent: 75,
  },
  {
    id: 'odul_ulusal',
    category: 'odul',
    label: 'Ulusal Bilim Kurumu / Meslek Kuruluşu Ödülü',
    ratePercent: 40,
  },
];

export const QUARTILE_MULTIPLIERS: Record<JournalQuartile, { label: string; p: number }> = {
  none: { label: 'Çeyreklik Yok (1.00)', p: 1 },
  Q1: { label: 'Q1 (p = 1.00)', p: 1 },
  Q2: { label: 'Q2 (p = 0.80)', p: 0.8 },
  Q3: { label: 'Q3 (p = 0.50)', p: 0.5 },
  Q4: { label: 'Q4 (p = 0.25)', p: 0.25 },
  AHCI: { label: 'AHCI (p = 0.50)', p: 0.5 },
};

export const PROJECT_ROLE_MULTIPLIERS: Record<ProjectRole, { label: string; r: number }> = {
  yurutucu: { label: 'Proje Yürütücüsü (r = 1.00)', r: 1 },
  arastirmaci: { label: 'Araştırmacı / Bursiyer (r = 0.50)', r: 0.5 },
};

export const TITLE_INCENTIVE_RATIOS: Array<{
  id: string;
  label: string;
  ratioPercent: number;
}> = [
  { id: 'prof', label: 'Prof. Dr.', ratioPercent: 100 },
  { id: 'doc', label: 'Doç. Dr.', ratioPercent: 90 },
  { id: 'dr_ogr', label: 'Dr. Öğr. Üyesi', ratioPercent: 80 },
  { id: 'ogr_ars', label: 'Öğr. Gör. / Arş. Gör.', ratioPercent: 70 },
];

export interface IncentiveEntry {
  id: string;
  category: IncentiveCategoryId;
  subTypeId: string;
  title: string;
  authorCount: number; // >= 1
  quartile: JournalQuartile;
  projectRole: ProjectRole;
  quantity: number; // atıf adedi için >= 1
  included: boolean;
  manualOverridePoints: number | null;
  note: string;
  sourceCvId?: string;
  createdAt: number;
}

export interface IncentiveCalculatorState {
  year: number;
  titleRatioId: string;
  baseSalaryReferenceTl: string; // İsteğe bağlı: en yüksek devlet memuru brüt aylığı (TL)
  syncFromProfile: boolean;
  theme: OfficeCardTheme;
  entries: IncentiveEntry[];
  updatedAt: number | null;
}

export interface CalculatedEntryScore {
  entry: IncentiveEntry;
  categoryMeta: IncentiveCategoryMeta;
  subType: IncentiveSubType;
  basePoints: number;
  kFactor: number;
  pFactor: number;
  rFactor: number;
  computedPoints: number;
  effectivePoints: number;
  formulaText: string;
}

export interface CategorySummary {
  meta: IncentiveCategoryMeta;
  entryCount: number;
  includedCount: number;
  rawPoints: number;
  cappedPoints: number;
  isCapped: boolean;
}

export interface IncentiveCalculationReport {
  entries: CalculatedEntryScore[];
  categories: CategorySummary[];
  rawTotal: number;
  cappedTotal: number; // max 100
  isEligible: boolean; // >= 30
  pointsNeededForThreshold: number;
  titleRatioPercent: number;
  estimatedMonthlyTl: number | null;
  estimatedAnnualTl: number | null;
}

/**
 * Official YÖK Table 1 author/participant multiplier (k)
 */
export function getAuthorKFactor(authorCount: number): number {
  const n = Math.max(1, Math.floor(authorCount || 1));
  if (n === 1) return 1.0;
  if (n === 2) return 0.8;
  if (n === 3) return 0.6;
  if (n === 4) return 0.45;
  return Number((1 / n).toFixed(4));
}

export function getCategoryMeta(id: IncentiveCategoryId): IncentiveCategoryMeta {
  return INCENTIVE_CATEGORIES.find((c) => c.id === id) || INCENTIVE_CATEGORIES[2];
}

export function getSubTypesForCategory(id: IncentiveCategoryId): IncentiveSubType[] {
  return INCENTIVE_SUBTYPES.filter((s) => s.category === id);
}

export function getSubTypeById(subTypeId: string, fallbackCategory: IncentiveCategoryId): IncentiveSubType {
  return (
    INCENTIVE_SUBTYPES.find((s) => s.id === subTypeId) ||
    getSubTypesForCategory(fallbackCategory)[0] ||
    INCENTIVE_SUBTYPES[0]
  );
}

export function inferTitleRatioId(title?: string): string {
  const t = (title || '').toLocaleLowerCase('tr-TR');
  if (t.includes('prof')) return 'prof';
  if (t.includes('doç') || t.includes('doc')) return 'doc';
  if (t.includes('dr. öğr') || t.includes('dr. ogr')) return 'dr_ogr';
  return 'ogr_ars';
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateIncentiveReport(
  state: IncentiveCalculatorState,
  academicProfile?: AcademicProfile
): IncentiveCalculationReport {
  const effectiveTitleRatioId =
    state.syncFromProfile && academicProfile && hasAcademicProfileData(academicProfile)
      ? inferTitleRatioId(academicProfile.title)
      : state.titleRatioId;

  const titleMeta =
    TITLE_INCENTIVE_RATIOS.find((r) => r.id === effectiveTitleRatioId) || TITLE_INCENTIVE_RATIOS[2];

  const calculatedEntries: CalculatedEntryScore[] = state.entries.map((entry) => {
    const categoryMeta = getCategoryMeta(entry.category);
    const subType = getSubTypeById(entry.subTypeId, entry.category);

    const basePoints = (categoryMeta.maxCap * subType.ratePercent) / 100;
    const kFactor = categoryMeta.usesAuthorK ? getAuthorKFactor(entry.authorCount) : 1;
    const pFactor = subType.supportsQuartile
      ? QUARTILE_MULTIPLIERS[entry.quartile]?.p ?? 1
      : 1;
    const rFactor = categoryMeta.usesProjectR
      ? PROJECT_ROLE_MULTIPLIERS[entry.projectRole]?.r ?? 1
      : 1;
    const qty = categoryMeta.usesQuantity ? Math.max(1, Math.floor(entry.quantity || 1)) : 1;

    const computedPoints = round2(basePoints * kFactor * pFactor * rFactor * qty);
    const effectivePoints =
      typeof entry.manualOverridePoints === 'number' && !Number.isNaN(entry.manualOverridePoints)
        ? round2(Math.max(0, entry.manualOverridePoints))
        : computedPoints;

    const formulaParts: string[] = [`Baz ${round2(basePoints)}`];
    if (subType.supportsQuartile && entry.quartile !== 'none') {
      formulaParts.push(`${entry.quartile} (p=${pFactor})`);
    }
    if (categoryMeta.usesAuthorK) {
      formulaParts.push(`${Math.max(1, entry.authorCount)} kişi (k=${round2(kFactor)})`);
    }
    if (categoryMeta.usesProjectR) {
      formulaParts.push(entry.projectRole === 'yurutucu' ? 'Yürütücü (r=1)' : 'Araştırmacı (r=0.5)');
    }
    if (categoryMeta.usesQuantity) {
      formulaParts.push(`${qty} adet`);
    }
    if (entry.manualOverridePoints !== null) {
      formulaParts.push('Manuel düzeltme');
    }

    return {
      entry,
      categoryMeta,
      subType,
      basePoints: round2(basePoints),
      kFactor,
      pFactor,
      rFactor,
      computedPoints,
      effectivePoints,
      formulaText: formulaParts.join(' · '),
    };
  });

  const categories: CategorySummary[] = INCENTIVE_CATEGORIES.map((meta) => {
    const items = calculatedEntries.filter((e) => e.entry.category === meta.id);
    const included = items.filter((e) => e.entry.included);
    const rawPoints = round2(included.reduce((sum, item) => sum + item.effectivePoints, 0));
    const cappedPoints = round2(Math.min(meta.maxCap, rawPoints));
    return {
      meta,
      entryCount: items.length,
      includedCount: included.length,
      rawPoints,
      cappedPoints,
      isCapped: rawPoints > meta.maxCap,
    };
  });

  const rawTotal = round2(categories.reduce((sum, c) => sum + c.cappedPoints, 0));
  const cappedTotal = round2(Math.min(100, rawTotal));
  const isEligible = cappedTotal >= 30;
  const pointsNeededForThreshold = isEligible ? 0 : round2(30 - cappedTotal);

  const parsedBaseSalary = Number(
    (state.baseSalaryReferenceTl || '').replace(/\./g, '').replace(',', '.').trim()
  );

  let estimatedMonthlyTl: number | null = null;
  let estimatedAnnualTl: number | null = null;
  if (Number.isFinite(parsedBaseSalary) && parsedBaseSalary > 0) {
    if (isEligible) {
      estimatedMonthlyTl = round2(
        parsedBaseSalary * (titleMeta.ratioPercent / 100) * (cappedTotal / 100)
      );
      estimatedAnnualTl = round2(estimatedMonthlyTl * 12);
    } else {
      estimatedMonthlyTl = 0;
      estimatedAnnualTl = 0;
    }
  }

  return {
    entries: calculatedEntries,
    categories,
    rawTotal,
    cappedTotal,
    isEligible,
    pointsNeededForThreshold,
    titleRatioPercent: titleMeta.ratioPercent,
    estimatedMonthlyTl,
    estimatedAnnualTl,
  };
}

export function createDefaultIncentiveState(profile?: AcademicProfile): IncentiveCalculatorState {
  const defaultYear = new Date().getFullYear() - 1;
  return {
    year: defaultYear,
    titleRatioId: inferTitleRatioId(profile?.title),
    baseSalaryReferenceTl: '',
    syncFromProfile: true,
    theme: 'burgundy',
    entries: [],
    updatedAt: null,
  };
}

export function createSampleIncentiveEntries(): IncentiveEntry[] {
  const stamp = Date.now();
  return [
    {
      id: `inc-${stamp}-1`,
      category: 'yayin',
      subTypeId: 'yayin_sci_ozgun',
      title: 'Explainable machine learning frameworks for early academic risk detection (Q1)',
      authorCount: 2,
      quartile: 'Q1',
      projectRole: 'yurutucu',
      quantity: 1,
      included: true,
      manualOverridePoints: null,
      note: 'SCI-Expanded · Q1 · 2 yazarlı',
      createdAt: stamp - 5000,
    },
    {
      id: `inc-${stamp}-2`,
      category: 'yayin',
      subTypeId: 'yayin_tr_dizin',
      title: 'Üniversite ders çizelgeleme problemlerinde hibrit sezgisel yaklaşımlar',
      authorCount: 1,
      quartile: 'none',
      projectRole: 'yurutucu',
      quantity: 1,
      included: true,
      manualOverridePoints: null,
      note: 'TR Dizin · Tek yazarlı',
      createdAt: stamp - 4000,
    },
    {
      id: `inc-${stamp}-3`,
      category: 'proje',
      subTypeId: 'proje_diger_kamu',
      title: 'TÜBİTAK 1002-A Akademik Başarı ve Devam Analitiği Karar Destek Platformu',
      authorCount: 1,
      quartile: 'none',
      projectRole: 'yurutucu',
      quantity: 1,
      included: true,
      manualOverridePoints: null,
      note: 'Tamamlandı / sonuç raporu onaylı',
      createdAt: stamp - 3000,
    },
    {
      id: `inc-${stamp}-4`,
      category: 'atif',
      subTypeId: 'atif_sci',
      title: 'Web of Science (SCI-E / SSCI) yıllık toplam atıf adedi',
      authorCount: 1,
      quartile: 'none',
      projectRole: 'yurutucu',
      quantity: 8,
      included: true,
      manualOverridePoints: null,
      note: 'Kendine atıflar hariç tutuldu',
      createdAt: stamp - 2000,
    },
    {
      id: `inc-${stamp}-5`,
      category: 'teblig',
      subTypeId: 'teblig_uluslararasi',
      title: 'UBMK Uluslararası Konferansı — Tam Metin Sözlü Bildiri',
      authorCount: 3,
      quartile: 'none',
      projectRole: 'yurutucu',
      quantity: 1,
      included: true,
      manualOverridePoints: null,
      note: '3 yazarlı, tam metin basıldı',
      createdAt: stamp - 1000,
    },
  ];
}

/**
 * Converts eligible publications, projects, and awards from Academic CV into Incentive entries.
 * Avoids duplicates using `sourceCvId`.
 */
export function buildIncentiveEntriesFromCv(
  cv: AcademicCvData,
  existingEntries: IncentiveEntry[],
  filterYear: number | null
): IncentiveEntry[] {
  const existingSourceIds = new Set(
    existingEntries.map((e) => e.sourceCvId).filter(Boolean) as string[]
  );
  const yearStr = filterYear ? String(filterYear) : null;
  const created: IncentiveEntry[] = [];
  const stamp = Date.now();

  // 1. Publications -> Yayın or Tebliğ
  cv.publications.forEach((pub, idx) => {
    const sourceKey = `cv-pub-${pub.id}`;
    if (existingSourceIds.has(sourceKey)) return;
    if (yearStr && pub.year && !pub.year.includes(yearStr)) return;

    const indexLower = (pub.indexTag || '').toLocaleLowerCase('tr-TR');
    const isBildiri = pub.category === 'Bildiri';
    const isBook = pub.category === 'Kitap / Bölüm';

    let category: IncentiveCategoryId = 'yayin';
    let subTypeId = 'yayin_tr_dizin';
    let quartile: JournalQuartile = 'none';

    if (isBildiri) {
      category = 'teblig';
      subTypeId = indexLower.includes('ulusal') && !indexLower.includes('uluslararası')
        ? 'teblig_ulusal'
        : 'teblig_uluslararasi';
    } else if (isBook) {
      category = 'yayin';
      const isInternational = indexLower.includes('uluslararası');
      const isChapter = pub.citation.toLocaleLowerCase('tr-TR').includes('içinde:') ||
        pub.citation.toLocaleLowerCase('tr-TR').includes('bölüm');
      if (isInternational) {
        subTypeId = isChapter ? 'yayin_uluslararasi_bolum' : 'yayin_uluslararasi_kitap';
      } else {
        subTypeId = isChapter ? 'yayin_ulusal_bolum' : 'yayin_ulusal_kitap';
      }
    } else if (
      indexLower.includes('sci') ||
      indexLower.includes('ssci') ||
      indexLower.includes('ahci')
    ) {
      category = 'yayin';
      subTypeId = 'yayin_sci_ozgun';
      quartile = indexLower.includes('ahci')
        ? 'AHCI'
        : indexLower.includes('q1')
          ? 'Q1'
          : indexLower.includes('q2')
            ? 'Q2'
            : indexLower.includes('q3')
              ? 'Q3'
              : indexLower.includes('q4')
                ? 'Q4'
                : 'Q2';
    } else if (indexLower.includes('scopus') || indexLower.includes('esci') || indexLower.includes('alan')) {
      category = 'yayin';
      subTypeId = 'yayin_alan_indeksi';
    }

    created.push({
      id: `inc-cv-${stamp}-p${idx}`,
      category,
      subTypeId,
      title: pub.citation.slice(0, 140),
      authorCount: 1,
      quartile,
      projectRole: 'yurutucu',
      quantity: 1,
      included: true,
      manualOverridePoints: null,
      note: `CV'den aktarıldı${pub.indexTag ? ` (${pub.indexTag})` : ''} — Yazar sayısını kontrol edin`,
      sourceCvId: sourceKey,
      createdAt: stamp + idx,
    });
  });

  // 2. Projects -> Proje (skip BAP automatically by flagging as excluded or noting)
  cv.projects.forEach((prj, idx) => {
    const sourceKey = `cv-prj-${prj.id}`;
    if (existingSourceIds.has(sourceKey)) return;
    if (yearStr && prj.yearRange && !prj.yearRange.includes(yearStr)) return;

    const funderLower = (prj.funder || '').toLocaleLowerCase('tr-TR');
    const roleLower = (prj.role || '').toLocaleLowerCase('tr-TR');
    const isBap = funderLower.includes('bap');
    const isMajor =
      funderLower.includes('1001') ||
      funderLower.includes('1003') ||
      funderLower.includes('3501') ||
      funderLower.includes('horizon') ||
      funderLower.includes('cost') ||
      funderLower.includes('ab ');

    created.push({
      id: `inc-cv-${stamp}-j${idx}`,
      category: 'proje',
      subTypeId: isMajor ? 'proje_uluslararasi_buyuk' : 'proje_diger_kamu',
      title: `${prj.funder ? `${prj.funder} — ` : ''}${prj.title}`.slice(0, 140),
      authorCount: 1,
      quartile: 'none',
      projectRole: roleLower.includes('yürütücü') || roleLower.includes('yurutucu') ? 'yurutucu' : 'arastirmaci',
      quantity: 1,
      included: !isBap,
      manualOverridePoints: null,
      note: isBap
        ? 'CV’den aktarıldı — BAP projeleri teşvik kapsamı dışında olduğu için hariç bırakıldı'
        : `CV'den aktarıldı (${prj.yearRange || 'Tarih belirtilmedi'})`,
      sourceCvId: sourceKey,
      createdAt: stamp + 100 + idx,
    });
  });

  // 3. Awards -> Ödül
  cv.awards.forEach((awd, idx) => {
    const sourceKey = `cv-awd-${awd.id}`;
    if (existingSourceIds.has(sourceKey)) return;
    if (yearStr && awd.year && !awd.year.includes(yearStr)) return;

    const titleLower = `${awd.title} ${awd.organization}`.toLocaleLowerCase('tr-TR');
    const isTubitak =
      titleLower.includes('tübitak') ||
      titleLower.includes('tubitak') ||
      titleLower.includes('tüba') ||
      titleLower.includes('yök');
    const isInternational = titleLower.includes('uluslararası') || titleLower.includes('international');

    created.push({
      id: `inc-cv-${stamp}-a${idx}`,
      category: 'odul',
      subTypeId: isTubitak ? 'odul_yok_tubitak' : isInternational ? 'odul_uluslararasi' : 'odul_ulusal',
      title: `${awd.title}${awd.organization ? ` (${awd.organization})` : ''}`.slice(0, 140),
      authorCount: 1,
      quartile: 'none',
      projectRole: 'yurutucu',
      quantity: 1,
      included: true,
      manualOverridePoints: null,
      note: `CV'den aktarıldı (${awd.year || ''})`,
      sourceCvId: sourceKey,
      createdAt: stamp + 200 + idx,
    });
  });

  return created;
}

export function getIncentiveCalculatorState(profile?: AcademicProfile): IncentiveCalculatorState {
  const fallback = createDefaultIncentiveState(profile);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(ACADEMY_INCENTIVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      entries: Array.isArray(parsed?.entries) ? parsed.entries : [],
    };
  } catch {
    return fallback;
  }
}

export function saveIncentiveCalculatorState(state: IncentiveCalculatorState): void {
  if (typeof window === 'undefined') return;
  try {
    const toSave: IncentiveCalculatorState = {
      ...state,
      updatedAt: Date.now(),
    };
    localStorage.setItem(ACADEMY_INCENTIVE_KEY, JSON.stringify(toSave));
    window.dispatchEvent(
      new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, {
        detail: { area: 'incentive', entryCount: toSave.entries.length },
      })
    );
  } catch (err) {
    console.warn('Could not save academic incentive state:', err);
  }
}
