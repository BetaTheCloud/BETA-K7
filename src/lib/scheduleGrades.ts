/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Kilis 7 Aralık Üniversitesi - Derslerim Sınıf / Program Düzeyi Tanımları
 *
 * Geriye dönük uyumluluk için mevcut sayısal kodlar korunur:
 *   0 = Ortak / Seçmeli (tüm sınıflarda görünebilen ortak dersler; filtrelerde "Tümü")
 *   1..4 = 1. – 4. Sınıf (Lisans / Ön Lisans)
 *   5..6 = 5. – 6. Sınıf (Tıp, Diş Hekimliği, Veterinerlik vb. 5-6 yıllık programlar)
 *   7 = Hazırlık Sınıfı (Yabancı Dil / Arapça / İngilizce Hazırlık; Bologna yarıyıl 0)
 *   8 = Lisansüstü (Yüksek Lisans & Doktora; Bologna yls / dok)
 */

export const COMMON_GRADE = 0;
export const HAZIRLIK_GRADE = 7;
export const GRADUATE_GRADE = 8;

export interface ScheduleGradeOption {
  value: number;
  label: string;
  shortLabel: string;
  order: number;
}

/**
 * Derslerim haftalık program sekmeleri ve filtre çubukları için
 * mantıksal akademik sıraya göre seçilebilir sınıf/düzey listesi:
 * Hazırlık → 1.–6. Sınıf → Lisansüstü
 */
export const SCHEDULE_GRADE_OPTIONS: ReadonlyArray<ScheduleGradeOption> = [
  { value: HAZIRLIK_GRADE, label: 'Hazırlık Sınıfı', shortLabel: 'Hazırlık', order: 0 },
  { value: 1, label: '1. Sınıf', shortLabel: '1. Sınıf', order: 1 },
  { value: 2, label: '2. Sınıf', shortLabel: '2. Sınıf', order: 2 },
  { value: 3, label: '3. Sınıf', shortLabel: '3. Sınıf', order: 3 },
  { value: 4, label: '4. Sınıf', shortLabel: '4. Sınıf', order: 4 },
  { value: 5, label: '5. Sınıf', shortLabel: '5. Sınıf', order: 5 },
  { value: 6, label: '6. Sınıf', shortLabel: '6. Sınıf', order: 6 },
  { value: GRADUATE_GRADE, label: 'Lisansüstü', shortLabel: 'Lisansüstü', order: 7 },
];

/**
 * Ders, sınav ve ödev formlarındaki <select> alanları için
 * tüm sınıflara ek olarak "Ortak / Seçmeli (0)" seçeneğini de içerir.
 */
export const SCHEDULE_FORM_GRADE_OPTIONS: ReadonlyArray<ScheduleGradeOption> = [
  ...SCHEDULE_GRADE_OPTIONS,
  { value: COMMON_GRADE, label: 'Ortak / Seçmeli', shortLabel: 'Ortak', order: 99 },
];

const GRADE_OPTION_MAP: Record<number, ScheduleGradeOption> = SCHEDULE_FORM_GRADE_OPTIONS.reduce(
  (acc, opt) => {
    acc[opt.value] = opt;
    return acc;
  },
  {} as Record<number, ScheduleGradeOption>
);

/**
 * Seçilebilir (sekme/aktif sınıf yapılabilir) geçerli sınıf kodu mu? (1..8)
 * 0 ("Ortak / Seçmeli" veya "Tümü") aktif sekme sınıfı değildir.
 */
export function isValidSelectableGrade(grade: number | null | undefined): grade is number {
  return typeof grade === 'number' && Number.isInteger(grade) && grade >= 1 && grade <= 8;
}

/**
 * Depolama ve form kaydı için geçerli sınıf kodu mu? (0..8)
 */
export function isValidStoredGrade(grade: number | null | undefined): grade is number {
  return typeof grade === 'number' && Number.isInteger(grade) && grade >= 0 && grade <= 8;
}

/**
 * Aktif seçili sınıfı geçerli aralığa (1..8) normalize eder.
 */
export function normalizeSelectableGrade(
  grade: number | null | undefined,
  fallback: number = 1
): number {
  if (isValidSelectableGrade(grade)) return grade;
  return isValidSelectableGrade(fallback) ? fallback : 1;
}

/**
 * Sayısal sınıf kodunu insan-okunur Türkçe etikete dönüştürür.
 */
export function getScheduleGradeLabel(
  grade: number | null | undefined,
  variant: 'full' | 'short' = 'full'
): string {
  if (typeof grade !== 'number' || Number.isNaN(grade)) {
    return variant === 'short' ? 'Ortak' : 'Ortak / Seçmeli';
  }
  const found = GRADE_OPTION_MAP[grade];
  if (found) {
    return variant === 'short' ? found.shortLabel : found.label;
  }
  if (grade === COMMON_GRADE) {
    return variant === 'short' ? 'Ortak' : 'Ortak / Seçmeli';
  }
  return `${grade}. Sınıf`;
}

/**
 * Sınıfları akademik sıraya göre sıralar:
 * Hazırlık (7) → 1..6 → Lisansüstü (8) → Ortak (0)
 */
export function compareScheduleGrades(a: number, b: number): number {
  const orderA = GRADE_OPTION_MAP[a]?.order ?? (a > 0 ? a + 10 : 100);
  const orderB = GRADE_OPTION_MAP[b]?.order ?? (b > 0 ? b + 10 : 100);
  return orderA - orderB;
}
