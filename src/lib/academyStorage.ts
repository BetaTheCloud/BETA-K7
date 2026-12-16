/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * K7AÜ Kampüs - Akademi (Akademisyen Araçları) Yerel Depolama Katmanı
 * Tüm veriler yalnızca cihazda (localStorage) saklanır; harici sunucu veya kurum sistemi gerektirmez.
 */

import type { BolognaCourse } from '../types';

export const ACADEMY_PROFILE_KEY = 'k7_academy_profile_v1';
export const ACADEMY_SECTION_PROGRESS_KEY = 'k7_academy_section_progress_v1';
export const ACADEMY_GROUPS_KEY = 'k7_academy_groups_v1';
export const ACADEMY_THESIS_KEY = 'k7_academy_thesis_v1';
export const ACADEMY_OFFICE_CARD_KEY = 'k7_academy_office_card_v1';
export const ACADEMY_OUTCOME_MATRIX_KEY = 'k7_academy_outcome_matrix_v1';
export const ACADEMY_CV_KEY = 'k7_academy_cv_v1';
export const ACADEMY_MINUTES_KEY = 'k7_academy_meeting_minutes_v1';

export const ACADEMY_DATA_CHANGED_EVENT = 'k7_academy_data_changed';

/* ============================================================================
 * 1. SINIF VE DERS TAKİBİ + BOLOGNA İZLENCE VE DERS FÖYÜ MODELİ
 * ========================================================================== */

export type WeekStatus = 'pending' | 'done' | 'partial' | 'makeup';

export type CourseGradeLevel = '1' | '2' | '3' | '4' | '5' | '6' | 'yl' | 'dr' | 'hazirlik' | 'ortak';

export const COURSE_GRADE_LEVELS: Array<{
  value: CourseGradeLevel;
  label: string;
  shortLabel: string;
  order: number;
  badgeClass: string;
}> = [
  {
    value: 'hazirlik',
    label: 'Hazırlık',
    shortLabel: 'Hazırlık',
    order: 0,
    badgeClass: 'bg-teal-500/15 text-teal-800 dark:text-teal-300 border-teal-500/25',
  },
  {
    value: '1',
    label: '1. Sınıf',
    shortLabel: '1. Sınıf',
    order: 1,
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/25',
  },
  {
    value: '2',
    label: '2. Sınıf',
    shortLabel: '2. Sınıf',
    order: 2,
    badgeClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/25',
  },
  {
    value: '3',
    label: '3. Sınıf',
    shortLabel: '3. Sınıf',
    order: 3,
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/25',
  },
  {
    value: '4',
    label: '4. Sınıf',
    shortLabel: '4. Sınıf',
    order: 4,
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/25',
  },
  {
    value: '5',
    label: '5. Sınıf',
    shortLabel: '5. Sınıf',
    order: 5,
    badgeClass: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/25',
  },
  {
    value: '6',
    label: '6. Sınıf',
    shortLabel: '6. Sınıf',
    order: 6,
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-500/25',
  },
  {
    value: 'yl',
    label: 'Yüksek Lisans',
    shortLabel: 'Y. Lisans',
    order: 7,
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-500/25',
  },
  {
    value: 'dr',
    label: 'Doktora',
    shortLabel: 'Doktora',
    order: 8,
    badgeClass: 'bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/25',
  },
  {
    value: 'ortak',
    label: 'Ortak / Seçmeli',
    shortLabel: 'Ortak',
    order: 9,
    badgeClass: 'bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-400/25',
  },
];

export const COURSE_GRADE_META: Record<
  CourseGradeLevel,
  { label: string; shortLabel: string; order: number; badgeClass: string }
> = COURSE_GRADE_LEVELS.reduce(
  (acc, item) => {
    acc[item.value] = item;
    return acc;
  },
  {} as Record<CourseGradeLevel, { label: string; shortLabel: string; order: number; badgeClass: string }>
);

export function inferGradeLevelFromSemester(
  semester?: number,
  degreeType?: string
): CourseGradeLevel {
  const sem = Number(semester);
  if (sem === 0) return 'hazirlik';
  const normalizedDegree = (degreeType || '').trim().toLowerCase();
  if (normalizedDegree === 'yls') return 'yl';
  if (normalizedDegree === 'dok') return 'dr';
  if (!Number.isFinite(sem) || sem < 0) return 'ortak';
  if (sem <= 2) return '1';
  if (sem <= 4) return '2';
  if (sem <= 6) return '3';
  if (sem <= 8) return '4';
  if (sem <= 10) return '5';
  return '6';
}

export function resolveCourseGradeLevel(
  course: Pick<SectionCourse, 'gradeLevel' | 'code'>
): CourseGradeLevel {
  if (course.gradeLevel && COURSE_GRADE_META[course.gradeLevel]) {
    return course.gradeLevel;
  }
  const match = (course.code || '').match(/(\d)\d{2}/);
  if (match) {
    const firstDigit = match[1];
    if (firstDigit === '0') return 'hazirlik';
    if (firstDigit === '1') return '1';
    if (firstDigit === '2') return '2';
    if (firstDigit === '3') return '3';
    if (firstDigit === '4') return '4';
    if (firstDigit === '5') return '5';
    if (firstDigit === '6') return '6';
    if (firstDigit === '7') return 'yl';
    if (firstDigit === '8') return 'dr';
  }
  return '1';
}

export interface SyllabusAssessmentItem {
  id: string;
  label: string;
  percent: number;
}

export interface CourseSyllabusMeta {
  assessmentWeights: SyllabusAssessmentItem[];
  resources: string;
  attendancePolicy: string;
  classroomNotes: string;
}

export interface WeeklyTeachingSheet {
  summary: string;
  keyConcepts: string;
  classExamples: string;
  readings: string;
  homework: string;
}

export interface CourseSection {
  id: string;
  name: string; // örn. "Genel Sınıf", "1. Öğretim", "2. Öğretim", "A Şubesi"
  scheduleLabel: string; // örn. "Salı 10:00 · Amfi 2"
  lastNote: string; // "Nerede kalındı?" hızlı notu
  weekStatuses: Record<number, WeekStatus>; // 1..weekCount
}

export interface SectionCourse {
  id: string;
  code: string; // örn. "BMÜ 204"
  title: string; // örn. "Veri Yapıları ve Algoritmalar"
  gradeLevel?: CourseGradeLevel; // 1., 2., 3., 4. Sınıf, Yüksek Lisans, Doktora vb.
  term: string; // örn. "2025-2026 Bahar"
  weekCount: number; // başlangıç varsayılanı 14, kullanıcı tarafından serbestçe değiştirilebilir
  ects?: number;
  credit?: string;
  language?: string;
  courseType?: string;
  departmentName?: string;
  description?: string;
  outcomes?: string[];
  bolognaSourceId?: string;
  syllabus?: CourseSyllabusMeta;
  weeklySheets?: Record<number, WeeklyTeachingSheet>;
  topics: Record<number, string>; // Haftalık konu başlıkları
  sections: CourseSection[];
  updatedAt: number;
}

export const DEFAULT_SYLLABUS_META: CourseSyllabusMeta = {
  assessmentWeights: [
    { id: 'w-vize', label: 'Ara Sınav (Vize)', percent: 40 },
    { id: 'w-final', label: 'Dönem Sonu Sınavı (Final)', percent: 60 },
  ],
  resources: '',
  attendancePolicy:
    'Teorik derslerde en az %70, uygulamalı derslerde en az %80 devam zorunludur. Akademik dürüstlük ve intihal kuralları tüm ödev ve sınavlarda geçerlidir.',
  classroomNotes: '',
};

export const EMPTY_WEEKLY_SHEET: WeeklyTeachingSheet = {
  summary: '',
  keyConcepts: '',
  classExamples: '',
  readings: '',
  homework: '',
};

export const WEEK_STATUS_META: Record<
  WeekStatus,
  { label: string; short: string; badgeClass: string; cellClass: string }
> = {
  pending: {
    label: 'İşlenmedi',
    short: 'Bekliyor',
    badgeClass: 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300',
    cellClass:
      'bg-stone-50 hover:bg-stone-100 text-stone-500 border-stone-200 dark:bg-white/5 dark:hover:bg-white/10 dark:text-white/55 dark:border-white/10',
  },
  done: {
    label: 'İşlendi',
    short: 'İşlendi',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    cellClass:
      'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 border-emerald-500/35 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:text-emerald-200 dark:border-emerald-400/35',
  },
  partial: {
    label: 'Yarım Kaldı',
    short: 'Yarım',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    cellClass:
      'bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 border-amber-500/40 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:text-amber-200 dark:border-amber-400/40',
  },
  makeup: {
    label: 'Telafi Planlandı',
    short: 'Telafi',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    cellClass:
      'bg-rose-500/15 hover:bg-rose-500/25 text-rose-800 border-rose-500/35 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 dark:text-rose-200 dark:border-rose-400/35',
  },
};

export const WEEK_STATUS_CYCLE: WeekStatus[] = ['pending', 'done', 'partial', 'makeup'];

export function nextWeekStatus(current: WeekStatus | undefined): WeekStatus {
  const idx = WEEK_STATUS_CYCLE.indexOf(current || 'pending');
  return WEEK_STATUS_CYCLE[(idx + 1) % WEEK_STATUS_CYCLE.length];
}

export function createSampleSectionCourse(): SectionCourse {
  return {
    id: `course-${Date.now()}`,
    code: 'BMÜ 204',
    title: 'Araştırma Yöntemleri ve Akademik Yazım',
    gradeLevel: '2',
    term: '2025-2026 Bahar',
    weekCount: 14,
    ects: 5,
    credit: '3',
    language: 'Türkçe',
    courseType: 'Zorunlu',
    description:
      'Bilimsel araştırma süreçlerini, nicel ve nitel araştırma desenlerini, literatür tarama yöntemlerini ve akademik raporlama standartlarını uygulamalı olarak kazandırır.',
    outcomes: [
      'Bilimsel bir araştırma problemi tanımlayabilir ve ölçülebilir hipotezler kurabilir.',
      'Akademik veri tabanlarında sistematik literatür taraması yapabilir ve kaynakları değerlendirebilir.',
      'Araştırma sorusuna uygun nicel veya nitel veri toplama aracı tasarlayabilir.',
      'Elde edilen bulguları etik ilkeler ve akademik atıf kurallarına uygun biçimde raporlayabilir.',
    ],
    syllabus: {
      assessmentWeights: [
        { id: 'w-vize', label: 'Ara Sınav (Vize)', percent: 30 },
        { id: 'w-odev', label: 'Araştırma Önerisi ve Sunum', percent: 20 },
        { id: 'w-final', label: 'Dönem Sonu Sınavı (Final)', percent: 50 },
      ],
      resources:
        '1. Büyüköztürk, Ş. vd. (2024). Bilimsel Araştırma Yöntemleri. Pegem Akademi.\n2. Creswell, J. W. (2023). Research Design: Qualitative, Quantitative, and Mixed Methods Approaches.',
      attendancePolicy:
        'Teorik derslerde en az %70 devam zorunludur. Ödev ve proje teslimlerinde akademik etik ve özgünlük ilkeleri esas alınır.',
      classroomNotes:
        'Ders materyalleri ve haftalık föyler her hafta ders öncesinde paylaşılır.',
    },
    weeklySheets: {
      1: {
        summary:
          'Dersin kapsamı, dönem boyunca işlenecek haftalık program, değerlendirme ölçütleri ve temel kaynak kitaplar tanıtılır. Bilimsel bilgi ile günlük bilgi arasındaki farklar tartışılır.',
        keyConcepts: 'Bilimsel yöntem, Ampirik kanıt, Araştırma etiği, Ders izlencesi',
        classExamples:
          'Günlük hayatta sık karşılaşılan bir problemin bilimsel araştırma sorusuna dönüştürülmesi üzerine sınıf içi kısa atölye çalışması.',
        readings: 'Büyüköztürk vd., 1. Bölüm: Bilim ve Araştırma Temelleri (s. 1–24)',
        homework:
          'Kendi alanınızla ilgili merak ettiğiniz 2 araştırma konusunu birer paragraf halinde yazıp gelecek derse getiriniz.',
      },
      2: {
        summary:
          'Araştırma probleminin sınırlandırılması, değişken türleri (bağımsız, bağımlı, kontrol) ve sıfır/alternatif hipotezlerin kurulumu örnek vakalar üzerinden ele alınır.',
        keyConcepts: 'Araştırma problemi, Bağımlı değişken, Bağımsız değişken, Hipotez',
        classExamples:
          'Örnek makale özetlerinden bağımlı ve bağımsız değişkenlerin belirlenmesi ve alternatif hipotez yazımı.',
        readings: 'Büyüköztürk vd., 2. Bölüm: Araştırma Problemi ve Hipotezler (s. 25–52)',
        homework:
          'Seçtiğiniz araştırma konusu için 1 ana problem cümlesi ve 2 alt hipotez oluşturunuz.',
      },
    },
    topics: {
      1: 'Ders tanıtımı, değerlendirme ölçütleri ve kaynakça',
      2: 'Bilimsel problem tanımlama ve hipotez kurma',
      3: 'Literatür tarama stratejileri ve veri tabanları',
      4: 'Araştırma desenleri: Nicel ve nitel yaklaşımlar',
      5: 'Örneklem seçimi ve veri toplama araçları',
      6: 'Anket ve görüşme formu tasarımı',
      7: 'Ara sınav öncesi genel tekrar ve örnek uygulamalar',
      8: 'Ara Sınav Haftası',
      9: 'Veri temizleme ve betimsel istatistikler',
      10: 'Bulguların tablo ve grafiklerle raporlanması',
      11: 'Tartışma, sonuç ve öneriler yazımı',
      12: 'Atıf kuralları ve akademik etik ilkeleri',
      13: 'Öğrenci sunumları (1. Grup)',
      14: 'Öğrenci sunumları (2. Grup) ve dönem değerlendirmesi',
    },
    sections: [
      {
        id: 'sec-1',
        name: '1. Öğretim',
        scheduleLabel: 'Salı 10:00 · Derslik 204',
        lastNote: '4. hafta nitel desen örnekleri tamamlandı, haftaya örneklem hesabı ile başlanacak.',
        weekStatuses: {
          1: 'done',
          2: 'done',
          3: 'done',
          4: 'done',
          5: 'pending',
        },
      },
      {
        id: 'sec-2',
        name: '2. Öğretim',
        scheduleLabel: 'Perşembe 17:00 · Derslik 208',
        lastNote: 'Resmi tatil nedeniyle 4. hafta yarım kaldı; son slaytlar 5. haftaya aktarıldı.',
        weekStatuses: {
          1: 'done',
          2: 'done',
          3: 'done',
          4: 'partial',
          5: 'makeup',
        },
      },
    ],
    updatedAt: Date.now(),
  };
}

export function createSampleSemesterCourses(): SectionCourse[] {
  const now = Date.now();
  const baseCourse = createSampleSectionCourse();
  baseCourse.id = `course-${now}-2`;

  return [
    {
      id: `course-${now}-1`,
      code: 'BMÜ 102',
      title: 'Algoritmalar ve Programlama II',
      gradeLevel: '1',
      term: '2025-2026 Bahar',
      weekCount: 14,
      ects: 6,
      credit: '4',
      language: 'Türkçe',
      courseType: 'Zorunlu',
      description: 'Nesne yönelimli programlama temelleri, diziler, dosya işlemleri ve temel veri yapıları.',
      outcomes: [
        'Sınıf, nesne ve kalıtım ilkeleriyle modüler programlar yazabilir.',
        'Dosya okuma/yazma ve istisna yönetimini uygulayabilir.',
        'Temel arama ve sıralama algoritmalarını kodlayabilir.',
      ],
      syllabus: {
        ...DEFAULT_SYLLABUS_META,
        assessmentWeights: DEFAULT_SYLLABUS_META.assessmentWeights.map((w) => ({ ...w })),
      },
      weeklySheets: {},
      topics: {
        1: 'Ders tanıtımı ve fonksiyonların tekrarı',
        2: 'Sınıflar, nesneler ve yapıcı metotlar',
        3: 'Kapsülleme ve erişim belirleyiciler',
        4: 'Kalıtım ve çok biçimlilik (Polimorfizm)',
        5: 'Soyut sınıflar ve arayüzler',
        6: 'Hata yakalama (Exception Handling)',
        7: 'Dosya okuma ve yazma işlemleri',
        8: 'Ara Sınav Haftası',
        9: 'Koleksiyonlar ve listeler',
        10: 'Özyinelemeli (Recursive) algoritmalar',
        11: 'Arama ve sıralama algoritmaları',
        12: 'Birim testlerine giriş',
        13: 'Dönem projesi uygulama atölyesi',
        14: 'Genel tekrar ve dönem değerlendirmesi',
      },
      sections: [
        {
          id: `sec-${now}-1a`,
          name: 'Genel Sınıf',
          scheduleLabel: 'Pazartesi 09:30 · Amfi 1',
          lastNote: 'Kalıtım örnekleri tamamlandı, haftaya soyut sınıflar işlenecek.',
          weekStatuses: { 1: 'done', 2: 'done', 3: 'done', 4: 'done' },
        },
      ],
      updatedAt: now,
    },
    baseCourse,
    {
      id: `course-${now}-3`,
      code: 'BMÜ 306',
      title: 'Yazılım Mühendisliği ve Proje Yönetimi',
      gradeLevel: '3',
      term: '2025-2026 Bahar',
      weekCount: 14,
      ects: 5,
      credit: '3',
      language: 'Türkçe',
      courseType: 'Zorunlu',
      description: 'Yazılım yaşam döngüsü, gereksinim analizi, çevik proje yönetimi ve kalite güvencesi.',
      outcomes: [
        'Paydaş gereksinimlerini analiz ederek yazılım gereksinim dokümanı hazırlayabilir.',
        'Çevik (Agile/Scrum) yöntemlerle ekip içi görev ve sprint planlaması yapabilir.',
        'Yazılım test stratejileri ve kalite metriklerini uygulayabilir.',
      ],
      syllabus: {
        ...DEFAULT_SYLLABUS_META,
        assessmentWeights: [
          { id: 'w-vize', label: 'Ara Sınav (Vize)', percent: 30 },
          { id: 'w-proje', label: 'Dönem Projesi', percent: 30 },
          { id: 'w-final', label: 'Final', percent: 40 },
        ],
      },
      weeklySheets: {},
      topics: {
        1: 'Yazılım yaşam döngüsü modelleri',
        2: 'Gereksinim mühendisliği ve kullanım senaryoları',
        3: 'Çevik metodolojiler ve Scrum pratiği',
        4: 'UML ile sistem ve mimari modelleme',
        5: 'Tasarım örüntülerine giriş',
        6: 'Sürüm kontrolü ve ekip içi iş akışları',
        7: 'Proje ara değerlendirme sunumları',
        8: 'Ara Sınav Haftası',
        9: 'Yazılım doğrulama ve test türleri',
        10: 'Sürekli entegrasyon (CI/CD) temelleri',
        11: 'Yazılım kalite metrikleri ve kod inceleme',
        12: 'Risk yönetimi ve bakım süreçleri',
        13: 'Final proje sunumları (1. Oturum)',
        14: 'Final proje sunumları (2. Oturum)',
      },
      sections: [
        {
          id: `sec-${now}-3a`,
          name: 'Genel Sınıf',
          scheduleLabel: 'Çarşamba 13:30 · Derslik 302',
          lastNote: 'Scrum sprint planlama uygulaması yapıldı, 4. hafta UML diyagramlarına geçilecek.',
          weekStatuses: { 1: 'done', 2: 'done', 3: 'done' },
        },
      ],
      updatedAt: now,
    },
    {
      id: `course-${now}-4`,
      code: 'BMÜ 408',
      title: 'Bitirme Projesi ve Seminer',
      gradeLevel: '4',
      term: '2025-2026 Bahar',
      weekCount: 14,
      ects: 8,
      credit: '4',
      language: 'Türkçe',
      courseType: 'Zorunlu',
      description: 'Lisans düzeyinde özgün bir mühendislik/araştırma probleminin çözüm süreci ve akademik sunumu.',
      outcomes: [
        'Gerçek dünya problemini bilimsel ve mühendislik ilkeleriyle çözebilir.',
        'Çalışmasını standart tez yazım kılavuzuna uygun raporlayıp jüri önünde savunabilir.',
      ],
      syllabus: {
        ...DEFAULT_SYLLABUS_META,
        assessmentWeights: [
          { id: 'w-ara', label: 'Ara Rapor ve İlerleme', percent: 40 },
          { id: 'w-juri', label: 'Final Raporu ve Jüri Savunması', percent: 60 },
        ],
      },
      weeklySheets: {},
      topics: {
        1: 'Proje konularının kesinleştirilmesi ve çalışma takvimi',
        2: 'Literatür özeti ve yöntem onayı',
        3: 'Sistem mimarisi / araştırma tasarımı kontrolü',
        4: 'İlk prototip ve veri toplama değerlendirmesi',
        5: 'Ara ilerleme görüşmeleri',
        6: 'Bulguların analizi ve iyileştirme',
        7: 'Ara rapor teslimi',
        8: 'Ara Sınav Haftası',
        9: 'Test, doğrulama ve performans ölçümü',
        10: 'Taslak tez raporunun incelenmesi',
        11: 'Yazım kılavuzu ve kaynakça kontrolü',
        12: 'Sunum provası ve poster hazırlığı',
        13: 'Final rapor teslimi',
        14: 'Jüri savunmaları',
      },
      sections: [
        {
          id: `sec-${now}-4a`,
          name: 'Genel Sınıf',
          scheduleLabel: 'Cuma 10:00 · Seminer Salonu',
          lastNote: '4. hafta prototip kontrolleri yapılıyor, 2 ekip için ek görüşme planlandı.',
          weekStatuses: { 1: 'done', 2: 'done', 3: 'done', 4: 'partial' },
        },
      ],
      updatedAt: now,
    },
  ];
}

export function getSectionCourses(): SectionCourse[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ACADEMY_SECTION_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSectionCourses(courses: SectionCourse[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACADEMY_SECTION_PROGRESS_KEY, JSON.stringify(courses));
    window.dispatchEvent(new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'progress' } }));
  } catch (err) {
    console.warn('Could not save section courses:', err);
  }
}

/* ============================================================================
 * 2. RASTGELE PROJE GRUBU VE SUNUM SIRASI OLUŞTURUCU
 * ========================================================================== */

export type GroupGeneratorMode = 'groups' | 'order';
export type GroupSplitMode = 'by_count' | 'by_size';

export interface GeneratedGroup {
  id: string;
  name: string;
  members: string[];
  topic: string;
  locked: boolean;
}

export interface PresentationSlot {
  id: string;
  order: number;
  student: string;
  timeLabel: string;
  locked: boolean;
}

export interface AcademyGroupState {
  title: string;
  rawList: string;
  mode: GroupGeneratorMode;
  splitMode: GroupSplitMode;
  groupCount: number;
  groupSize: number;
  useTimeSlots: boolean;
  startTime: string; // örn. "10:00"
  slotMinutes: number; // örn. 10
  groups: GeneratedGroup[];
  orderList: PresentationSlot[];
  lastShuffledAt: number | null;
}

export const DEFAULT_GROUP_STATE: AcademyGroupState = {
  title: 'Dönem Projesi Grupları',
  rawList: '',
  mode: 'groups',
  splitMode: 'by_size',
  groupCount: 4,
  groupSize: 3,
  useTimeSlots: true,
  startTime: '10:00',
  slotMinutes: 10,
  groups: [],
  orderList: [],
  lastShuffledAt: null,
};

export function parseStudentList(raw: string): string[] {
  const lines = raw
    .split(/\r?\n|,|;/)
    .map((line) =>
      line
        .replace(/^\s*(?:\d+[\.\)\-\s]+|[-•*]\s+)/, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of lines) {
    const key = name.toLocaleLowerCase('tr-TR');
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(name);
    }
  }
  return unique;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function formatSlotTime(startTime: string, index: number, slotMinutes: number): string {
  const match = startTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  const baseMinutes = Number(match[1]) * 60 + Number(match[2]);
  const start = baseMinutes + index * Math.max(1, slotMinutes);
  const end = start + Math.max(1, slotMinutes);
  const fmt = (total: number) => {
    const h = Math.floor((total % 1440) / 60);
    const m = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

export function getAcademyGroupState(): AcademyGroupState {
  if (typeof window === 'undefined') return DEFAULT_GROUP_STATE;
  try {
    const raw = localStorage.getItem(ACADEMY_GROUPS_KEY);
    if (!raw) return DEFAULT_GROUP_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_GROUP_STATE,
      ...parsed,
      groups: Array.isArray(parsed?.groups) ? parsed.groups : [],
      orderList: Array.isArray(parsed?.orderList) ? parsed.orderList : [],
    };
  } catch {
    return DEFAULT_GROUP_STATE;
  }
}

export function saveAcademyGroupState(state: AcademyGroupState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACADEMY_GROUPS_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'groups' } }));
  } catch (err) {
    console.warn('Could not save academy group state:', err);
  }
}

/* ============================================================================
 * 3. TEZ / BİTİRME PROJESİ DANIŞMANLIK PANOSU
 * ========================================================================== */

export type ThesisLevel = 'lisans' | 'yuksek_lisans' | 'doktora';
export type ThesisStage = 'oneri' | 'literatur' | 'veri' | 'yazim' | 'savunma' | 'tamamlandi';

export interface ThesisMeetingNote {
  id: string;
  date: string; // YYYY-MM-DD
  summary: string;
  nextStep: string;
}

export interface ThesisAdvisee {
  id: string;
  studentName: string;
  studentNo: string;
  level: ThesisLevel;
  thesisTitle: string;
  stage: ThesisStage;
  lastMeetingDate: string; // YYYY-MM-DD
  nextDeadline: string; // YYYY-MM-DD
  contactInfo: string;
  notes: ThesisMeetingNote[];
  updatedAt: number;
}

export const THESIS_LEVEL_LABELS: Record<ThesisLevel, string> = {
  lisans: 'Lisans Bitirme',
  yuksek_lisans: 'Yüksek Lisans',
  doktora: 'Doktora',
};

export const THESIS_STAGES: Array<{
  id: ThesisStage;
  label: string;
  shortLabel: string;
  colorClass: string;
}> = [
  {
    id: 'oneri',
    label: 'Konu ve Öneri',
    shortLabel: 'Öneri',
    colorClass: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/30',
  },
  {
    id: 'literatur',
    label: 'Literatür Taraması',
    shortLabel: 'Literatür',
    colorClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-500/30',
  },
  {
    id: 'veri',
    label: 'Veri Toplama ve Analiz',
    shortLabel: 'Veri / Analiz',
    colorClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
  },
  {
    id: 'yazim',
    label: 'Yazım ve Revizyon',
    shortLabel: 'Yazım',
    colorClass: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/30',
  },
  {
    id: 'savunma',
    label: 'Savunma Hazırlığı',
    shortLabel: 'Savunma',
    colorClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-500/30',
  },
  {
    id: 'tamamlandi',
    label: 'Tamamlandı',
    shortLabel: 'Tamamlandı',
    colorClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  },
];

export function getThesisAdvisees(): ThesisAdvisee[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ACADEMY_THESIS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveThesisAdvisees(items: ThesisAdvisee[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACADEMY_THESIS_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'thesis' } }));
  } catch (err) {
    console.warn('Could not save thesis advisees:', err);
  }
}

/* ============================================================================
 * 4. OFİS SAATLERİ KAPI AFİŞİ VE DİJİTAL KARTVİZİT
 * ========================================================================== */

export type OfficeWeekday = 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma';
export type OfficeCardTheme = 'burgundy' | 'slate' | 'forest' | 'navy';

export interface OfficeHourSlot {
  id: string;
  day: OfficeWeekday;
  startTime: string;
  endTime: string;
  note: string;
}

export interface OfficeCardProfile {
  title: string;
  fullName: string;
  faculty: string;
  department: string;
  adminRole: string;
  building: string;
  roomNo: string;
  phone: string;
  internalPhone: string;
  email: string;
  websiteOrOrcid: string;
  photoDataUrl: string;
  syncFromProfile: boolean;
  showPhotoOnPoster: boolean;
  showPhotoOnCard: boolean;
  semesterLabel: string;
  officeNote: string;
  hours: OfficeHourSlot[];
  theme: OfficeCardTheme;
}

export const ACADEMIC_TITLES = [
  'Prof. Dr.',
  'Doç. Dr.',
  'Dr. Öğr. Üyesi',
  'Öğr. Gör. Dr.',
  'Öğr. Gör.',
  'Arş. Gör. Dr.',
  'Arş. Gör.',
] as const;

export const OFFICE_WEEKDAYS: OfficeWeekday[] = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
];

export const OFFICE_THEME_PALETTES: Record<
  OfficeCardTheme,
  {
    label: string;
    primary: string;
    primaryDark: string;
    accent: string;
    softBg: string;
    border: string;
  }
> = {
  burgundy: {
    label: 'Kurumsal Bordo',
    primary: '#7f1d3a',
    primaryDark: '#4c1022',
    accent: '#c28b46',
    softBg: '#fdf6f7',
    border: '#ebd6dc',
  },
  slate: {
    label: 'Derin Arduvaz',
    primary: '#1d3540',
    primaryDark: '#122229',
    accent: '#2a9d8f',
    softBg: '#f4f8f9',
    border: '#d3e1e5',
  },
  navy: {
    label: 'Akademik Lacivert',
    primary: '#1e3a5f',
    primaryDark: '#13253e',
    accent: '#d97706',
    softBg: '#f4f7fb',
    border: '#d4dfee',
  },
  forest: {
    label: 'Zeytin Yeşili',
    primary: '#1f4d3f',
    primaryDark: '#133128',
    accent: '#c58a3b',
    softBg: '#f4f9f6',
    border: '#d2e4db',
  },
};

export const DEFAULT_OFFICE_PROFILE: OfficeCardProfile = {
  title: 'Dr. Öğr. Üyesi',
  fullName: 'Adınız Soyadınız',
  faculty: 'Mühendislik-Mimarlık Fakültesi',
  department: 'Bilgisayar Mühendisliği Bölümü',
  adminRole: '',
  building: 'Merkez Yerleşke · A Blok',
  roomNo: 'Kat 2 · Oda 214',
  phone: '',
  internalPhone: '2400',
  email: 'adsoyad@kilis.edu.tr',
  websiteOrOrcid: '',
  photoDataUrl: '',
  syncFromProfile: true,
  showPhotoOnPoster: true,
  showPhotoOnCard: true,
  semesterLabel: '2025 – 2026 Bahar Dönemi',
  officeNote: 'Ofis saatleri dışındaki görüşmeler için lütfen e-posta ile randevu alınız.',
  hours: [
    { id: 'slot-1', day: 'Salı', startTime: '13:30', endTime: '15:30', note: 'Öğrenci görüşmeleri' },
    { id: 'slot-2', day: 'Perşembe', startTime: '10:00', endTime: '12:00', note: 'Tez ve proje danışmanlığı' },
  ],
  theme: 'burgundy',
};

export function getOfficeCardProfile(): OfficeCardProfile {
  if (typeof window === 'undefined') return DEFAULT_OFFICE_PROFILE;
  try {
    const raw = localStorage.getItem(ACADEMY_OFFICE_CARD_KEY);
    if (!raw) return DEFAULT_OFFICE_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_OFFICE_PROFILE,
      ...parsed,
      hours: Array.isArray(parsed?.hours) ? parsed.hours : DEFAULT_OFFICE_PROFILE.hours,
    };
  } catch {
    return DEFAULT_OFFICE_PROFILE;
  }
}

export function saveOfficeCardProfile(profile: OfficeCardProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACADEMY_OFFICE_CARD_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'office' } }));
  } catch (err) {
    console.warn('Could not save office card profile:', err);
  }
}

/* ============================================================================
 * 5. AKADEMİK PROFİLİM (MERKEZİ KİMLİK, YAYIN BAĞLANTILARI VE 1:1 FOTOĞRAF)
 * ========================================================================== */

export interface AcademicCustomLink {
  id: string;
  label: string;
  url: string;
}

export interface AcademicProfileLinks {
  googleScholar: string;
  yoksis: string;
  orcid: string;
  researchGate: string;
  linkedin: string;
  /** Legacy optional fields kept only so previously saved user data is not lost */
  scopus?: string;
  webOfScience?: string;
  avesis?: string;
  personalWebsite?: string;
  customLinks: AcademicCustomLink[];
}

export interface AcademicProfile {
  photoDataUrl: string; // 1:1 kare kırpılmış görsel (512x512 JPEG Data URL)
  title: string;
  fullName: string;
  faculty: string;
  department: string;
  adminRole: string; // örn. "Bölüm Başkan Yardımcısı", "Dekan Yardımcısı"
  researchAreas: string;
  building: string;
  roomNo: string;
  email: string;
  secondaryEmail: string;
  phone: string;
  internalPhone: string;
  links: AcademicProfileLinks;
  updatedAt: number | null;
}

export type StandardAcademicLinkKey =
  | 'googleScholar'
  | 'yoksis'
  | 'orcid'
  | 'researchGate'
  | 'linkedin';

export const ACADEMIC_LINK_FIELDS: Array<{
  key: StandardAcademicLinkKey;
  label: string;
  placeholder: string;
}> = [
  {
    key: 'googleScholar',
    label: 'Google Scholar',
    placeholder: 'https://scholar.google.com/citations?user=...',
  },
  {
    key: 'yoksis',
    label: 'YÖKSİS Akademik',
    placeholder: 'https://akademik.yok.gov.tr/...',
  },
  {
    key: 'orcid',
    label: 'ORCID',
    placeholder: '0000-0002-1825-0097 veya https://orcid.org/...',
  },
  {
    key: 'researchGate',
    label: 'ResearchGate',
    placeholder: 'https://www.researchgate.net/profile/...',
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    placeholder: 'https://www.linkedin.com/in/...',
  },
];

export const DEFAULT_ACADEMIC_PROFILE: AcademicProfile = {
  photoDataUrl: '',
  title: 'Dr. Öğr. Üyesi',
  fullName: '',
  faculty: '',
  department: '',
  adminRole: '',
  researchAreas: '',
  building: '',
  roomNo: '',
  email: '',
  secondaryEmail: '',
  phone: '',
  internalPhone: '',
  links: {
    googleScholar: '',
    yoksis: '',
    orcid: '',
    researchGate: '',
    linkedin: '',
    customLinks: [],
  },
  updatedAt: null,
};

export function normalizeAcademicUrl(key: StandardAcademicLinkKey | 'custom', rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (key === 'orcid' && /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i.test(trimmed)) {
    return `https://orcid.org/${trimmed.toUpperCase()}`;
  }
  return `https://${trimmed}`;
}

export function formatAcademicLinkDisplay(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}

export function getAllFilledAcademicLinks(
  profile: AcademicProfile
): Array<{ id: string; label: string; url: string; display: string }> {
  const result: Array<{ id: string; label: string; url: string; display: string }> = [];
  for (const field of ACADEMIC_LINK_FIELDS) {
    const raw = profile.links[field.key];
    if (raw && raw.trim()) {
      const normalized = normalizeAcademicUrl(field.key, raw);
      result.push({
        id: field.key,
        label: field.label,
        url: normalized,
        display: formatAcademicLinkDisplay(normalized),
      });
    }
  }
  for (const custom of profile.links.customLinks || []) {
    if (custom.url && custom.url.trim()) {
      const normalized = normalizeAcademicUrl('custom', custom.url);
      result.push({
        id: custom.id,
        label: custom.label.trim() || 'Akademik Bağlantı',
        url: normalized,
        display: formatAcademicLinkDisplay(normalized),
      });
    }
  }
  return result;
}

export function getPrimaryAcademicLinkDisplay(profile: AcademicProfile): string {
  const priority: StandardAcademicLinkKey[] = [
    'orcid',
    'googleScholar',
    'yoksis',
    'researchGate',
    'linkedin',
  ];
  for (const key of priority) {
    const raw = profile.links[key];
    if (raw && raw.trim()) {
      return formatAcademicLinkDisplay(normalizeAcademicUrl(key, raw));
    }
  }
  const firstCustom = (profile.links.customLinks || []).find((c) => c.url.trim());
  if (firstCustom) {
    return formatAcademicLinkDisplay(normalizeAcademicUrl('custom', firstCustom.url));
  }
  return '';
}

export function hasAcademicProfileData(profile: AcademicProfile): boolean {
  return Boolean(
    profile.fullName.trim() ||
      profile.email.trim() ||
      profile.department.trim() ||
      profile.photoDataUrl
  );
}

export function getAcademicProfile(): AcademicProfile {
  if (typeof window === 'undefined') return DEFAULT_ACADEMIC_PROFILE;
  try {
    const raw = localStorage.getItem(ACADEMY_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_ACADEMIC_PROFILE,
        ...parsed,
        links: {
          ...DEFAULT_ACADEMIC_PROFILE.links,
          ...(parsed?.links || {}),
          customLinks: Array.isArray(parsed?.links?.customLinks)
            ? parsed.links.customLinks
            : [],
        },
      };
    }

    // One-time gentle hydration if user had already customized OfficeCardProfile earlier
    const officeRaw = localStorage.getItem(ACADEMY_OFFICE_CARD_KEY);
    if (officeRaw) {
      const office = JSON.parse(officeRaw);
      const isCustomized =
        office?.fullName && office.fullName !== DEFAULT_OFFICE_PROFILE.fullName;
      if (isCustomized) {
        return {
          ...DEFAULT_ACADEMIC_PROFILE,
          title: office.title || DEFAULT_ACADEMIC_PROFILE.title,
          fullName: office.fullName || '',
          faculty: office.faculty || '',
          department: office.department || '',
          adminRole: office.adminRole || '',
          building: office.building || '',
          roomNo: office.roomNo || '',
          phone: office.phone || '',
          internalPhone: office.internalPhone || '',
          email: office.email || '',
          links: {
            ...DEFAULT_ACADEMIC_PROFILE.links,
            orcid: office.websiteOrOrcid?.includes('orcid') ? office.websiteOrOrcid : '',
            personalWebsite:
              office.websiteOrOrcid && !office.websiteOrOrcid.includes('orcid')
                ? office.websiteOrOrcid
                : '',
          },
          updatedAt: Date.now(),
        };
      }
    }

    return DEFAULT_ACADEMIC_PROFILE;
  } catch {
    return DEFAULT_ACADEMIC_PROFILE;
  }
}

export function saveAcademicProfile(profile: AcademicProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const toSave: AcademicProfile = {
      ...profile,
      updatedAt: Date.now(),
    };
    localStorage.setItem(ACADEMY_PROFILE_KEY, JSON.stringify(toSave));
    window.dispatchEvent(
      new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'profile', profile: toSave } })
    );
  } catch (err) {
    console.warn('Could not save academic profile:', err);
  }
}

/**
 * Resolves the effective OfficeCardProfile by automatically pulling identity,
 * contact, academic link, and 1:1 photo from AcademicProfile when `syncFromProfile` is enabled.
 */
export function resolveEffectiveOfficeProfile(
  office: OfficeCardProfile,
  academic: AcademicProfile
): OfficeCardProfile {
  if (!office.syncFromProfile || !hasAcademicProfileData(academic)) {
    return office;
  }
  const primaryLink = getPrimaryAcademicLinkDisplay(academic);
  return {
    ...office,
    title: academic.title.trim() || office.title,
    fullName: academic.fullName.trim() || office.fullName,
    faculty: academic.faculty.trim() || office.faculty,
    department: academic.department.trim() || office.department,
    adminRole: academic.adminRole.trim() || office.adminRole,
    building: academic.building.trim() || office.building,
    roomNo: academic.roomNo.trim() || office.roomNo,
    phone: academic.phone.trim() || office.phone,
    internalPhone: academic.internalPhone.trim() || office.internalPhone,
    email: academic.email.trim() || office.email,
    websiteOrOrcid: primaryLink || office.websiteOrOrcid,
    photoDataUrl: academic.photoDataUrl || office.photoDataUrl,
  };
}

/* ============================================================================
 * 6. BOLOGNA -> AKADEMİ KÖPRÜSÜ
 * ========================================================================== */

function normalizeCourseCode(code?: string): string {
  return (code || '').replace(/\s+/g, '').toLocaleUpperCase('tr-TR');
}

export function isBolognaCourseInAcademy(
  bolognaCourse: BolognaCourse,
  academyCourses: SectionCourse[]
): SectionCourse | undefined {
  const targetCode = normalizeCourseCode(bolognaCourse.code);
  const targetName = (bolognaCourse.name || '').trim().toLocaleLowerCase('tr-TR');
  return academyCourses.find((c) => {
    if (c.bolognaSourceId && bolognaCourse.id && c.bolognaSourceId === bolognaCourse.id) {
      return true;
    }
    if (targetCode && normalizeCourseCode(c.code) === targetCode) {
      return true;
    }
    return Boolean(targetName && c.title.trim().toLocaleLowerCase('tr-TR') === targetName);
  });
}

export function importBolognaCourseToAcademy(
  bolognaCourse: BolognaCourse,
  options?: { departmentName?: string; termLabel?: string; degreeType?: string }
): { course: SectionCourse; alreadyExists: boolean } {
  const existingCourses = getSectionCourses();
  const matched = isBolognaCourseInAcademy(bolognaCourse, existingCourses);

  if (matched) {
    // Gently enrich missing Bologna metadata if user previously created the course manually
    const topicsFromBologna: Record<number, string> = { ...matched.topics };
    let maxImportedWeek = matched.weekCount;
    if (Array.isArray(bolognaCourse.weeklyTopics)) {
      bolognaCourse.weeklyTopics.forEach((wt) => {
        const w = Math.floor(Number(wt.week));
        if (Number.isFinite(w) && w >= 1 && wt.topic?.trim()) {
          if (!topicsFromBologna[w]) {
            topicsFromBologna[w] = wt.topic.trim();
          }
          if (w > maxImportedWeek) maxImportedWeek = w;
        }
      });
    }

    const enriched: SectionCourse = {
      ...matched,
      weekCount: maxImportedWeek,
      gradeLevel:
        matched.gradeLevel ||
        inferGradeLevelFromSemester(bolognaCourse.semester, options?.degreeType),
      ects: matched.ects ?? bolognaCourse.ects,
      credit: matched.credit || bolognaCourse.credit,
      language: matched.language || bolognaCourse.language || 'Türkçe',
      courseType: matched.courseType || bolognaCourse.type,
      departmentName: matched.departmentName || options?.departmentName,
      description: matched.description || bolognaCourse.description,
      outcomes:
        matched.outcomes && matched.outcomes.length > 0
          ? matched.outcomes
          : bolognaCourse.outcomes || [],
      bolognaSourceId: matched.bolognaSourceId || bolognaCourse.id,
      topics: topicsFromBologna,
      updatedAt: Date.now(),
    };

    const next = existingCourses.map((c) => (c.id === matched.id ? enriched : c));
    saveSectionCourses(next);
    return { course: enriched, alreadyExists: true };
  }

  const topics: Record<number, string> = {};
  let maxBolognaWeek = 0;
  if (Array.isArray(bolognaCourse.weeklyTopics)) {
    bolognaCourse.weeklyTopics.forEach((wt) => {
      const w = Math.floor(Number(wt.week));
      if (Number.isFinite(w) && w >= 1 && wt.topic?.trim()) {
        topics[w] = wt.topic.trim();
        if (w > maxBolognaWeek) maxBolognaWeek = w;
      }
    });
  }

  const weekCount = maxBolognaWeek > 0 ? maxBolognaWeek : 14;
  const sem = Number(bolognaCourse.semester || 0);
  const inferredTerm =
    options?.termLabel ||
    (sem === 0
      ? 'Hazırlık Sınıfı'
      : sem > 0
        ? `${sem}. Yarıyıl (${sem % 2 === 1 ? 'Güz' : 'Bahar'})`
        : 'Güncel Dönem');

  const uidSuffix = Math.random().toString(36).slice(2, 6);
  const newCourse: SectionCourse = {
    id: `course-${Date.now()}-${uidSuffix}`,
    code: (bolognaCourse.code || '').trim().toLocaleUpperCase('tr-TR'),
    title: (bolognaCourse.name || 'İsimsiz Ders').trim(),
    gradeLevel: inferGradeLevelFromSemester(bolognaCourse.semester, options?.degreeType),
    term: inferredTerm,
    weekCount,
    ects: typeof bolognaCourse.ects === 'number' ? bolognaCourse.ects : undefined,
    credit: bolognaCourse.credit,
    language: bolognaCourse.language || 'Türkçe',
    courseType: bolognaCourse.type || 'Zorunlu',
    departmentName: options?.departmentName || '',
    description: bolognaCourse.description || '',
    outcomes: Array.isArray(bolognaCourse.outcomes)
      ? bolognaCourse.outcomes.filter((o) => Boolean(o && o.trim()))
      : [],
    bolognaSourceId: bolognaCourse.id,
    syllabus: {
      ...DEFAULT_SYLLABUS_META,
      assessmentWeights: DEFAULT_SYLLABUS_META.assessmentWeights.map((w) => ({ ...w })),
    },
    weeklySheets: {},
    topics,
    sections: [
      {
        id: `sec-${Date.now()}-${uidSuffix}-main`,
        name: 'Genel Sınıf',
        scheduleLabel: '',
        lastNote: '',
        weekStatuses: {},
      },
    ],
    updatedAt: Date.now(),
  };

  saveSectionCourses([newCourse, ...existingCourses]);
  return { course: newCourse, alreadyExists: false };
}

/* ============================================================================
 * 7. BOLOGNA ÖĞRENME ÇIKTISI (ÖÇ) – SINAV SORUSU EŞLEŞTİRME MATRİSİ
 * ========================================================================== */

export type BloomLevel =
  | 'bilgi'
  | 'kavrama'
  | 'uygulama'
  | 'analiz'
  | 'degerlendirme'
  | 'uretme';

export const BLOOM_LEVEL_META: Record<BloomLevel, { label: string; short: string }> = {
  bilgi: { label: 'Hatırlama / Bilgi', short: 'Bilgi' },
  kavrama: { label: 'Kavrama / Anlama', short: 'Kavrama' },
  uygulama: { label: 'Uygulama', short: 'Uygulama' },
  analiz: { label: 'Analiz', short: 'Analiz' },
  degerlendirme: { label: 'Değerlendirme', short: 'Değerl.' },
  uretme: { label: 'Tasarım / Üretme', short: 'Üretme' },
};

export interface MatrixQuestion {
  id: string;
  label: string;
  topic: string;
  points: number;
  bloom: BloomLevel;
  outcomeIndexes: number[]; // 0-based indexes referencing course.outcomes
}

export interface OutcomeExamMatrix {
  id: string;
  courseId: string;
  examName: string;
  examDate: string;
  questions: MatrixQuestion[];
  updatedAt: number;
}

export function getOutcomeMatrices(): OutcomeExamMatrix[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ACADEMY_OUTCOME_MATRIX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOutcomeMatrices(items: OutcomeExamMatrix[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACADEMY_OUTCOME_MATRIX_KEY, JSON.stringify(items));
    window.dispatchEvent(
      new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'matrix' } })
    );
  } catch (err) {
    console.warn('Could not save outcome matrices:', err);
  }
}

export function createDefaultMatrixForCourse(course: SectionCourse): OutcomeExamMatrix {
  const outcomeCount = Math.max(1, course.outcomes?.length || 0);
  return {
    id: `mtx-${Date.now()}`,
    courseId: course.id,
    examName: 'Ara Sınav (Vize)',
    examDate: '',
    questions: [
      {
        id: `q-${Date.now()}-1`,
        label: 'Soru 1',
        topic: 'Temel kavramlar ve problem tanımlama',
        points: 25,
        bloom: 'kavrama',
        outcomeIndexes: [0],
      },
      {
        id: `q-${Date.now()}-2`,
        label: 'Soru 2',
        topic: 'Uygulamalı analiz sorusu',
        points: 25,
        bloom: 'uygulama',
        outcomeIndexes: outcomeCount > 1 ? [1] : [0],
      },
      {
        id: `q-${Date.now()}-3`,
        label: 'Soru 3',
        topic: 'Karşılaştırmalı değerlendirme',
        points: 25,
        bloom: 'analiz',
        outcomeIndexes: outcomeCount > 2 ? [2] : [0],
      },
      {
        id: `q-${Date.now()}-4`,
        label: 'Soru 4',
        topic: 'Örnek vaka çözümü / tasarım',
        points: 25,
        bloom: 'degerlendirme',
        outcomeIndexes: outcomeCount > 3 ? [3] : [Math.max(0, outcomeCount - 1)],
      },
    ],
    updatedAt: Date.now(),
  };
}

/* ============================================================================
 * 8. AKADEMİK ÖZGEÇMİŞ (CV) OLUŞTURUCU (PDF VE GÖRSEL ÇIKTI)
 * ========================================================================== */

export type CvLayoutStyle = 'classic' | 'sidebar' | 'editorial';
export type CvLanguageMode = 'tr' | 'en';
export type CvEducationDegree = 'Doktora' | 'Yüksek Lisans' | 'Lisans' | 'Doçentlik' | 'Diğer';
export type CvPublicationCategory =
  | 'Makale'
  | 'Bildiri'
  | 'Kitap / Bölüm'
  | 'Editörlük / Hakemlik';
export type CvCourseLevel =
  | 'Hazırlık'
  | 'Ön Lisans'
  | 'Lisans'
  | 'Yüksek Lisans'
  | 'Doktora';

export interface CvEducationItem {
  id: string;
  degree: CvEducationDegree;
  institution: string;
  department: string;
  yearRange: string;
  thesisTitle: string;
}

export interface CvExperienceItem {
  id: string;
  role: string;
  institution: string;
  department: string;
  yearRange: string;
  description: string;
}

export interface CvPublicationItem {
  id: string;
  category: CvPublicationCategory;
  year: string;
  citation: string;
  indexTag: string;
}

export interface CvProjectItem {
  id: string;
  title: string;
  funder: string;
  role: string;
  yearRange: string;
  summary: string;
}

export interface CvCourseItem {
  id: string;
  level: CvCourseLevel;
  name: string;
  termOrYears: string;
}

export interface CvLanguageItem {
  id: string;
  language: string;
  level: string;
  examScore: string;
}

export interface CvAwardItem {
  id: string;
  title: string;
  organization: string;
  year: string;
}

export interface AcademicCvData {
  syncFromProfile: boolean;
  showPhoto: boolean;
  showAcademicLinks: boolean;
  theme: OfficeCardTheme;
  layoutStyle: CvLayoutStyle;
  languageMode: CvLanguageMode;
  institution: string;
  title: string;
  fullName: string;
  faculty: string;
  department: string;
  adminRole: string;
  email: string;
  phone: string;
  officeLocation: string;
  researchAreas: string;
  photoDataUrl: string;
  summary: string;
  education: CvEducationItem[];
  experience: CvExperienceItem[];
  publications: CvPublicationItem[];
  projects: CvProjectItem[];
  coursesTaught: CvCourseItem[];
  languages: CvLanguageItem[];
  awards: CvAwardItem[];
  skills: string;
  updatedAt: number | null;
}

export const DEFAULT_ACADEMIC_CV: AcademicCvData = {
  syncFromProfile: true,
  showPhoto: true,
  showAcademicLinks: true,
  theme: 'burgundy',
  layoutStyle: 'classic',
  languageMode: 'tr',
  institution: '',
  title: 'Dr. Öğr. Üyesi',
  fullName: '',
  faculty: '',
  department: '',
  adminRole: '',
  email: '',
  phone: '',
  officeLocation: '',
  researchAreas: '',
  photoDataUrl: '',
  summary: '',
  education: [],
  experience: [],
  publications: [],
  projects: [],
  coursesTaught: [],
  languages: [],
  awards: [],
  skills: '',
  updatedAt: null,
};

export function createSampleAcademicCv(currentProfile?: AcademicProfile): AcademicCvData {
  const hasProf = currentProfile && hasAcademicProfileData(currentProfile);
  return {
    ...DEFAULT_ACADEMIC_CV,
    syncFromProfile: true,
    showPhoto: true,
    showAcademicLinks: true,
    theme: 'burgundy',
    layoutStyle: 'classic',
    languageMode: 'tr',
    institution: 'Kilis 7 Aralık Üniversitesi',
    title: hasProf && currentProfile.title ? currentProfile.title : 'Dr. Öğr. Üyesi',
    fullName: hasProf && currentProfile.fullName ? currentProfile.fullName : 'Ayşe Yılmaz',
    faculty:
      hasProf && currentProfile.faculty
        ? currentProfile.faculty
        : 'Mühendislik-Mimarlık Fakültesi',
    department:
      hasProf && currentProfile.department
        ? currentProfile.department
        : 'Bilgisayar Mühendisliği Bölümü',
    adminRole:
      hasProf && currentProfile.adminRole
        ? currentProfile.adminRole
        : 'Bölüm Başkan Yardımcısı · Bologna Koordinatörü',
    email: hasProf && currentProfile.email ? currentProfile.email : 'ayseyilmaz@kilis.edu.tr',
    phone: hasProf && currentProfile.phone ? currentProfile.phone : '0348 814 26 66',
    officeLocation:
      hasProf && (currentProfile.building || currentProfile.roomNo)
        ? [currentProfile.building, currentProfile.roomNo].filter(Boolean).join(' · ')
        : 'Merkez Yerleşke · A Blok · Kat 2, Oda 214',
    researchAreas:
      hasProf && currentProfile.researchAreas
        ? currentProfile.researchAreas
        : 'Veri Madenciliği, Makine Öğrenmesi, Eğitim Teknolojileri, Karar Destek Sistemleri',
    photoDataUrl: hasProf ? currentProfile.photoDataUrl : '',
    summary:
      'Kilis 7 Aralık Üniversitesi Bilgisayar Mühendisliği Bölümünde öğretim üyesi olarak görev yapmaktadır. Araştırmaları uygulamalı yapay zeka, yükseköğretimde veri analitiği ve karar destek sistemleri üzerine yoğunlaşmakta olup ulusal ve uluslararası hakemli dergilerde yayımlanmış çalışmaları ve TÜBİTAK destekli araştırma projeleri bulunmaktadır.',
    education: [
      {
        id: 'edu-1',
        degree: 'Doktora',
        institution: 'Gaziantep Üniversitesi',
        department: 'Bilgisayar Mühendisliği Anabilim Dalı',
        yearRange: '2017 – 2022',
        thesisTitle:
          'Yükseköğretim Kurumlarında Öğrenme Analitiği Tabanlı Erken Uyarı ve Başarı Tahmin Modeli',
      },
      {
        id: 'edu-2',
        degree: 'Yüksek Lisans',
        institution: 'Çukurova Üniversitesi',
        department: 'Bilgisayar Mühendisliği Anabilim Dalı',
        yearRange: '2014 – 2017',
        thesisTitle:
          'Çok Ölçütlü Karar Verme Yöntemleri ile Akademik Kaynak Planlama Optimizasyonu',
      },
      {
        id: 'edu-3',
        degree: 'Lisans',
        institution: 'Ege Üniversitesi',
        department: 'Bilgisayar Mühendisliği',
        yearRange: '2010 – 2014',
        thesisTitle: '',
      },
    ],
    experience: [
      {
        id: 'exp-1',
        role: 'Dr. Öğr. Üyesi',
        institution: 'Kilis 7 Aralık Üniversitesi',
        department: 'Mühendislik-Mimarlık Fakültesi · Bilgisayar Mühendisliği',
        yearRange: '2022 – Devam',
        description:
          'Lisans ve yüksek lisans düzeyinde dersler yürütmekte, bitirme ve yüksek lisans tez danışmanlığı ile bölüm Bologna koordinatörlüğü görevini sürdürmektedir.',
      },
      {
        id: 'exp-2',
        role: 'Araştırma Görevlisi',
        institution: 'Gaziantep Üniversitesi',
        department: 'Bilgisayar Mühendisliği Bölümü',
        yearRange: '2016 – 2022',
        description:
          'Laboratuvar uygulamalarının yürütülmesi, sınav değerlendirme süreçleri ve ulusal araştırma projelerinde veri analizi görevleri.',
      },
    ],
    publications: [
      {
        id: 'pub-1',
        category: 'Makale',
        year: '2025',
        indexTag: 'SCI-E',
        citation:
          'Yılmaz, A., & Demir, K. (2025). Explainable machine learning frameworks for early academic risk detection in higher education. Education and Information Technologies, 30(2), 1420–1442.',
      },
      {
        id: 'pub-2',
        category: 'Makale',
        year: '2024',
        indexTag: 'TR Dizin',
        citation:
          'Yılmaz, A. (2024). Üniversite ders çizelgeleme problemlerinde hibrit sezgisel yaklaşımların karşılaştırmalı performans analizi. Pamukkale Üniversitesi Mühendislik Bilimleri Dergisi, 30(4), 512–523.',
      },
      {
        id: 'pub-3',
        category: 'Bildiri',
        year: '2023',
        indexTag: 'Uluslararası',
        citation:
          'Yılmaz, A., Kaya, M., & Şahin, E. (2023). Student engagement clustering using LMS interaction logs. 8th International Conference on Computer Science and Engineering (UBMK), 214–219.',
      },
      {
        id: 'pub-4',
        category: 'Kitap / Bölüm',
        year: '2023',
        indexTag: 'Ulusal',
        citation:
          'Yılmaz, A. (2023). Yükseköğretimde Veri Bilimi ve Etik İlkeler. İçinde: Dijital Dönüşüm ve Akademi (s. 85–112). Nobel Akademik Yayıncılık.',
      },
    ],
    projects: [
      {
        id: 'prj-1',
        title: 'Yükseköğretimde Akademik Başarı ve Devam Analitiği Karar Destek Platformu',
        funder: 'TÜBİTAK 1002-A',
        role: 'Proje Yürütücüsü',
        yearRange: '2024 – 2025',
        summary:
          'Bölüm düzeyinde öğrenci başarı göstergelerini ve öğrenme çıktısı uyumunu analiz eden açık kaynaklı yazılım prototipi geliştirilmiştir.',
      },
      {
        id: 'prj-2',
        title: 'Kampüs Bilgi Sistemleri İçin Türkçe Doğal Dil İşleme Tabanlı Arama Altyapısı',
        funder: 'K7AÜ BAP',
        role: 'Araştırmacı',
        yearRange: '2023 – 2024',
        summary:
          'Akademik mevzuat ve ders bilgi paketleri üzerinde anlamsal arama performansı iyileştirilmiştir.',
      },
    ],
    coursesTaught: [
      { id: 'crs-1', level: 'Lisans', name: 'Algoritmalar ve Programlama II', termOrYears: '2022 – 2026' },
      { id: 'crs-2', level: 'Lisans', name: 'Araştırma Yöntemleri ve Akademik Yazım', termOrYears: '2023 – 2026' },
      { id: 'crs-3', level: 'Yüksek Lisans', name: 'Uygulamalı Veri Madenciliği', termOrYears: '2024 – 2026' },
    ],
    languages: [
      { id: 'lng-1', language: 'İngilizce', level: 'İleri Düzey (C1)', examScore: 'YDS: 87.5' },
      { id: 'lng-2', language: 'Almanca', level: 'Başlangıç (A2)', examScore: '' },
    ],
    awards: [
      {
        id: 'awd-1',
        title: 'Akademik Teşvik Ödülü',
        organization: 'Kilis 7 Aralık Üniversitesi',
        year: '2025',
      },
      {
        id: 'awd-2',
        title: 'En İyi Bildiri Mansiyon Ödülü',
        organization: 'UBMK Uluslararası Konferansı',
        year: '2023',
      },
    ],
    skills: 'Python, R, SPSS, LaTeX, SQL, Git, Scikit-Learn, Bologna Akreditasyon Süreçleri',
    updatedAt: Date.now(),
  };
}

export function getAcademicCvData(): AcademicCvData {
  if (typeof window === 'undefined') return DEFAULT_ACADEMIC_CV;
  try {
    const raw = localStorage.getItem(ACADEMY_CV_KEY);
    if (!raw) return DEFAULT_ACADEMIC_CV;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ACADEMIC_CV,
      ...parsed,
      education: Array.isArray(parsed?.education) ? parsed.education : [],
      experience: Array.isArray(parsed?.experience) ? parsed.experience : [],
      publications: Array.isArray(parsed?.publications) ? parsed.publications : [],
      projects: Array.isArray(parsed?.projects) ? parsed.projects : [],
      coursesTaught: Array.isArray(parsed?.coursesTaught) ? parsed.coursesTaught : [],
      languages: Array.isArray(parsed?.languages) ? parsed.languages : [],
      awards: Array.isArray(parsed?.awards) ? parsed.awards : [],
    };
  } catch {
    return DEFAULT_ACADEMIC_CV;
  }
}

export function saveAcademicCvData(data: AcademicCvData): void {
  if (typeof window === 'undefined') return;
  try {
    const toSave: AcademicCvData = {
      ...data,
      updatedAt: Date.now(),
    };
    localStorage.setItem(ACADEMY_CV_KEY, JSON.stringify(toSave));
    window.dispatchEvent(
      new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'cv', cv: toSave } })
    );
  } catch (err) {
    console.warn('Could not save academic CV data:', err);
  }
}

export function hasAcademicCvContent(cv: AcademicCvData): boolean {
  return Boolean(
    cv.summary.trim() ||
      cv.education.length > 0 ||
      cv.experience.length > 0 ||
      cv.publications.length > 0 ||
      cv.projects.length > 0 ||
      cv.coursesTaught.length > 0 ||
      cv.languages.length > 0 ||
      cv.awards.length > 0 ||
      cv.skills.trim()
  );
}

export interface ResolvedCvIdentity {
  institution: string;
  title: string;
  fullName: string;
  faculty: string;
  department: string;
  adminRole: string;
  email: string;
  phone: string;
  officeLocation: string;
  researchAreas: string;
  photoDataUrl: string;
  links: Array<{ id: string; label: string; url: string; display: string }>;
}

/**
 * Resolves the effective CV header/identity block by pulling live data from AcademicProfile
 * when `syncFromProfile` is enabled, falling back cleanly to CV-level fields.
 */
export function resolveEffectiveCvIdentity(
  cv: AcademicCvData,
  academic: AcademicProfile
): ResolvedCvIdentity {
  const useProfile = cv.syncFromProfile && hasAcademicProfileData(academic);

  const profilePhone = [
    academic.phone.trim(),
    academic.internalPhone.trim() ? `Dahili ${academic.internalPhone.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const profileOffice = [academic.building.trim(), academic.roomNo.trim()]
    .filter(Boolean)
    .join(' · ');

  return {
    institution: cv.institution.trim(),
    title: (useProfile && academic.title.trim()) || cv.title.trim() || 'Öğretim Elemanı',
    fullName: (useProfile && academic.fullName.trim()) || cv.fullName.trim() || 'Adınız Soyadınız',
    faculty: (useProfile && academic.faculty.trim()) || cv.faculty.trim(),
    department: (useProfile && academic.department.trim()) || cv.department.trim(),
    adminRole: (useProfile && academic.adminRole.trim()) || cv.adminRole.trim(),
    email: (useProfile && academic.email.trim()) || cv.email.trim(),
    phone: (useProfile && profilePhone) || cv.phone.trim(),
    officeLocation: (useProfile && profileOffice) || cv.officeLocation.trim(),
    researchAreas: (useProfile && academic.researchAreas.trim()) || cv.researchAreas.trim(),
    photoDataUrl: (useProfile && academic.photoDataUrl) || cv.photoDataUrl || '',
    links: cv.showAcademicLinks ? getAllFilledAcademicLinks(academic) : [],
  };
}

/* ============================================================================
 * 9. BÖLÜM / KOMİSYON TOPLANTI TUTANAĞI VE KARAR DEFTERİ (A4 PDF & PNG)
 * ========================================================================== */

export type MeetingMinutesType =
  | 'bolum_kurulu'
  | 'komisyon'
  | 'anabilim_dali'
  | 'akademik_kurul'
  | 'koordinasyon';

export type AttendeeStatus = 'katildi' | 'mazeretli' | 'izinli' | 'katilmadi';
export type DecisionVoteType = 'oy_birligi' | 'oy_coklugu' | 'bilgilendirme';

export const MEETING_TYPE_META: Record<
  MeetingMinutesType,
  { label: string; docTitle: string; shortLabel: string }
> = {
  bolum_kurulu: {
    label: 'Bölüm Kurulu',
    docTitle: 'BÖLÜM KURULU TOPLANTI TUTANAĞI',
    shortLabel: 'Bölüm Kurulu',
  },
  komisyon: {
    label: 'Komisyon Toplantısı',
    docTitle: 'KOMİSYON TOPLANTI TUTANAĞI',
    shortLabel: 'Komisyon',
  },
  anabilim_dali: {
    label: 'Anabilim Dalı Kurulu',
    docTitle: 'ANABİLİM DALI KURULU TOPLANTI TUTANAĞI',
    shortLabel: 'Anabilim Dalı',
  },
  akademik_kurul: {
    label: 'Bölüm Akademik Kurulu',
    docTitle: 'AKADEMİK KURUL TOPLANTI TUTANAĞI',
    shortLabel: 'Akademik Kurul',
  },
  koordinasyon: {
    label: 'Koordinasyon / Kalite Toplantısı',
    docTitle: 'KOORDİNASYON TOPLANTI TUTANAĞI',
    shortLabel: 'Koordinasyon',
  },
};

export const ATTENDEE_STATUS_LABELS: Record<AttendeeStatus, string> = {
  katildi: 'Katıldı',
  mazeretli: 'Mazeretli',
  izinli: 'İzinli / Görevli',
  katilmadi: 'Katılmadı',
};

export const DECISION_VOTE_LABELS: Record<DecisionVoteType, string> = {
  oy_birligi: 'Oy Birliği ile Kabul',
  oy_coklugu: 'Oy Çokluğu ile Kabul',
  bilgilendirme: 'Bilgilendirme / Görüşüldü',
};

export interface MeetingAttendee {
  id: string;
  title: string;
  fullName: string;
  role: string;
  status: AttendeeStatus;
}

export interface MeetingDecisionItem {
  id: string;
  decisionNo: string;
  agendaTitle: string;
  discussionSummary: string;
  decisionText: string;
  voteType: DecisionVoteType;
  responsible: string;
  dueDate: string; // YYYY-MM-DD or empty
}

export interface MeetingMinuteRecord {
  id: string;
  meetingType: MeetingMinutesType;
  customDocTitle: string;
  institution: string;
  faculty: string;
  unitName: string; // Bölüm veya Komisyon adı
  meetingNumber: string; // Örn: 2026/04
  meetingDate: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  location: string;
  syncChairFromProfile: boolean;
  chairTitle: string;
  chairName: string;
  chairRole: string;
  rapporteurName: string;
  openingNote: string;
  closingNote: string;
  attendees: MeetingAttendee[];
  decisions: MeetingDecisionItem[];
  theme: OfficeCardTheme;
  showAttendanceTable: boolean;
  showSignatureBlock: boolean;
  updatedAt: number;
}

function getLocalIsoToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function resolveEffectiveMinuteHeader(
  record: MeetingMinuteRecord,
  academic: AcademicProfile
): {
  institution: string;
  faculty: string;
  unitName: string;
  chairTitle: string;
  chairName: string;
  chairRole: string;
  docTitle: string;
} {
  const useProfile = record.syncChairFromProfile && hasAcademicProfileData(academic);
  const baseDocTitle =
    record.customDocTitle.trim() || MEETING_TYPE_META[record.meetingType].docTitle;

  return {
    institution: record.institution.trim() || 'Kilis 7 Aralık Üniversitesi',
    faculty: (useProfile && academic.faculty.trim()) || record.faculty.trim(),
    unitName:
      record.unitName.trim() ||
      (useProfile && academic.department.trim()) ||
      'Bölüm / Komisyon Adı',
    chairTitle: (useProfile && academic.title.trim()) || record.chairTitle.trim(),
    chairName: (useProfile && academic.fullName.trim()) || record.chairName.trim(),
    chairRole:
      record.chairRole.trim() ||
      (useProfile && academic.adminRole.trim()) ||
      (record.meetingType === 'komisyon' ? 'Komisyon Başkanı' : 'Bölüm Başkanı'),
    docTitle: baseDocTitle,
  };
}

export function createNewMeetingMinute(academic?: AcademicProfile): MeetingMinuteRecord {
  const today = getLocalIsoToday();
  const year = today.slice(0, 4);
  const stamp = Date.now();
  const hasProf = academic && hasAcademicProfileData(academic);

  return {
    id: `min-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    meetingType: 'bolum_kurulu',
    customDocTitle: '',
    institution: 'Kilis 7 Aralık Üniversitesi',
    faculty: hasProf && academic.faculty ? academic.faculty : '',
    unitName: hasProf && academic.department ? academic.department : '',
    meetingNumber: `${year}/01`,
    meetingDate: today,
    startTime: '14:00',
    endTime: '15:30',
    location: 'Bölüm Toplantı Salonu',
    syncChairFromProfile: Boolean(hasProf),
    chairTitle: hasProf && academic.title ? academic.title : 'Doç. Dr.',
    chairName: hasProf && academic.fullName ? academic.fullName : '',
    chairRole: hasProf && academic.adminRole ? academic.adminRole : 'Bölüm Başkanı',
    rapporteurName: '',
    openingNote:
      'Toplantı, belirtilen gün ve saatte gerekli karar yeter sayısının sağlanmasıyla başkanın açılış konuşmasıyla başlamış ve gündem maddelerinin görüşülmesine geçilmiştir.',
    closingNote:
      'Gündemde görüşülecek başka madde bulunmadığından toplantı saatinde sona erdirilmiş ve işbu tutanak imza altına alınmıştır.',
    attendees: [
      {
        id: `att-${stamp}-1`,
        title: 'Dr. Öğr. Üyesi',
        fullName: '',
        role: 'Üye',
        status: 'katildi',
      },
    ],
    decisions: [
      {
        id: `dec-${stamp}-1`,
        decisionNo: `${year}/01-01`,
        agendaTitle: 'Gündem Maddesi 1',
        discussionSummary: '',
        decisionText: '',
        voteType: 'oy_birligi',
        responsible: '',
        dueDate: '',
      },
    ],
    theme: 'burgundy',
    showAttendanceTable: true,
    showSignatureBlock: true,
    updatedAt: stamp,
  };
}

export function createSampleMeetingMinute(academic?: AcademicProfile): MeetingMinuteRecord {
  const today = getLocalIsoToday();
  const year = today.slice(0, 4);
  const stamp = Date.now();
  const hasProf = academic && hasAcademicProfileData(academic);

  return {
    id: `min-${stamp}-sample`,
    meetingType: 'bolum_kurulu',
    customDocTitle: '',
    institution: 'Kilis 7 Aralık Üniversitesi',
    faculty:
      hasProf && academic.faculty ? academic.faculty : 'Mühendislik-Mimarlık Fakültesi',
    unitName:
      hasProf && academic.department
        ? academic.department
        : 'Bilgisayar Mühendisliği Bölümü',
    meetingNumber: `${year}/05`,
    meetingDate: today,
    startTime: '14:00',
    endTime: '15:20',
    location: 'Merkez Yerleşke · A Blok Toplantı Salonu',
    syncChairFromProfile: Boolean(hasProf),
    chairTitle: hasProf && academic.title ? academic.title : 'Doç. Dr.',
    chairName: hasProf && academic.fullName ? academic.fullName : 'Mehmet Demir',
    chairRole: hasProf && academic.adminRole ? academic.adminRole : 'Bölüm Başkanı',
    rapporteurName: 'Arş. Gör. Selin Kaya',
    openingNote:
      'Bölüm Kurulu belirtilen gün ve saatte salt çoğunluğun sağlanmasıyla toplanmış, dönem içi eğitim-öğretim faaliyetleri, Bologna ders bilgi paketlerinin güncellenmesi ve sınav uygulama esasları görüşülerek aşağıdaki kararlar alınmıştır.',
    closingNote:
      'Gündemdeki tüm maddeler görüşülerek karara bağlanmış, bir sonraki kurul toplantı tarihinin akademik takvime göre duyurulması kararlaştırılarak oturum kapatılmıştır.',
    attendees: [
      {
        id: `att-${stamp}-1`,
        title: 'Dr. Öğr. Üyesi',
        fullName: 'Ayşe Yılmaz',
        role: 'Bölüm Başkan Yrd. / Bologna Koordinatörü',
        status: 'katildi',
      },
      {
        id: `att-${stamp}-2`,
        title: 'Dr. Öğr. Üyesi',
        fullName: 'Kerem Şahin',
        role: 'Anabilim Dalı Başkanı',
        status: 'katildi',
      },
      {
        id: `att-${stamp}-3`,
        title: 'Dr. Öğr. Üyesi',
        fullName: 'Zeynep Arslan',
        role: 'Staj ve Kalite Komisyonu Üyesi',
        status: 'katildi',
      },
      {
        id: `att-${stamp}-4`,
        title: 'Öğr. Gör. Dr.',
        fullName: 'Burak Öztürk',
        role: 'Laboratuvar Sorumlusu',
        status: 'mazeretli',
      },
      {
        id: `att-${stamp}-5`,
        title: 'Arş. Gör.',
        fullName: 'Selin Kaya',
        role: 'Raportör',
        status: 'katildi',
      },
    ],
    decisions: [
      {
        id: `dec-${stamp}-1`,
        decisionNo: `${year}/05-01`,
        agendaTitle: 'Bologna Ders Bilgi Paketleri ve Öğrenme Çıktılarının Güncellenmesi',
        discussionSummary:
          'Bölüm müfredatındaki zorunlu ve seçmeli derslerin haftalık konu içerikleri ile program yeterlilikleri matrisi incelendi; eksik kaynakça ve ölçme-değerlendirme yüzdeleri gözden geçirildi.',
        decisionText:
          'Tüm öğretim elemanlarının yürüttükleri derslere ait ders bilgi paketlerini, öğrenme çıktısı-sınav matrislerini ve haftalık ders izlencelerini en geç ay sonuna kadar güncelleyerek Bölüm Bologna Koordinatörlüğüne teslim etmelerine karar verilmiştir.',
        voteType: 'oy_birligi',
        responsible: 'Tüm Öğretim Elemanları · Bologna Koordinatörü',
        dueDate: '',
      },
      {
        id: `dec-${stamp}-2`,
        decisionNo: `${year}/05-02`,
        agendaTitle: 'Ara Sınav ve Yarıyıl Sonu Sınav Uygulama Takviminin Planlanması',
        discussionSummary:
          'Sınıf kapasiteleri, gözetmen dağılımları ve ortak ders saatlerindeki çakışmalar değerlendirildi.',
        decisionText:
          'Sınav program taslağının bölüm sınav komisyonu tarafından hazırlanarak en geç sınav haftasından 10 gün önce bölüm web sayfasında ve duyuru panolarında ilan edilmesine, sınav yoklama listelerinin optik/imza düzenine uygun hazırlanmasına karar verilmiştir.',
        voteType: 'oy_birligi',
        responsible: 'Bölüm Sınav Komisyonu',
        dueDate: '',
      },
      {
        id: `dec-${stamp}-3`,
        decisionNo: `${year}/05-03`,
        agendaTitle: 'Lisans Bitirme Projeleri Ara Değerlendirme Sunumları',
        discussionSummary:
          'Danışman öğretim üyelerinin dönem ortası ilerleme değerlendirmelerini standart bir rubrik üzerinden yapması önerildi.',
        decisionText:
          'Lisans bitirme projesi ara sunumlarının belirlenen komisyon önünde poster veya kısa sunum formatında yapılmasına ve danışman değerlendirme formlarının dönem sonu dosyasına eklenmesine karar verilmiştir.',
        voteType: 'oy_coklugu',
        responsible: 'Bitirme Projesi Danışmanları',
        dueDate: '',
      },
    ],
    theme: 'burgundy',
    showAttendanceTable: true,
    showSignatureBlock: true,
    updatedAt: stamp,
  };
}

export function getMeetingMinutes(): MeetingMinuteRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ACADEMY_MINUTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
  } catch {
    return [];
  }
}

export function saveMeetingMinutes(records: MeetingMinuteRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACADEMY_MINUTES_KEY, JSON.stringify(records));
    window.dispatchEvent(
      new CustomEvent(ACADEMY_DATA_CHANGED_EVENT, { detail: { area: 'minutes', count: records.length } })
    );
  } catch (err) {
    console.warn('Could not save meeting minutes:', err);
  }
}




