import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileDown,
  ImageDown,
  Landmark,
  Plus,
  Share2,
  Target,
  Trash2,
  X,
} from '../icons/AdaptiveIcon';
import {
  ACADEMY_DATA_CHANGED_EVENT,
  BLOOM_LEVEL_META,
  BloomLevel,
  MatrixQuestion,
  OutcomeExamMatrix,
  SectionCourse,
  createDefaultMatrixForCourse,
  createSampleSectionCourse,
  getAcademicProfile,
  getOutcomeMatrices,
  getSectionCourses,
  saveOutcomeMatrices,
  saveSectionCourses,
} from '../../lib/academyStorage';
import {
  downloadOutcomeMatrixPdf,
  downloadOutcomeMatrixPng,
} from '../../lib/academyBookletExport';
import { cn } from '../../lib/utils';

interface OutcomeMatrixTabProps {
  initialCourseId?: string | null;
}

const EXAM_PRESETS = ['Ara Sınav (Vize)', 'Dönem Sonu Sınavı (Final)', 'Bütünleme Sınavı', 'Proje / Ödev Değerlendirme'];

export default function OutcomeMatrixTab({ initialCourseId }: OutcomeMatrixTabProps) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<SectionCourse[]>(() => getSectionCourses());
  const [matrices, setMatrices] = useState<OutcomeExamMatrix[]>(() => getOutcomeMatrices());

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(() => {
    const existing = getSectionCourses();
    if (initialCourseId && existing.some((c) => c.id === initialCourseId)) {
      return initialCourseId;
    }
    return existing[0]?.id ?? null;
  });

  const [selectedMatrixId, setSelectedMatrixId] = useState<string | null>(null);
  const [newOutcomeText, setNewOutcomeText] = useState('');
  const [exporting, setExporting] = useState<'pdf' | 'png' | 'share' | null>(null);

  useEffect(() => {
    const sync = (ev?: Event) => {
      const area = (ev as CustomEvent | undefined)?.detail?.area;
      if (!area || area === 'progress') setCourses(getSectionCourses());
      if (!area || area === 'matrix') setMatrices(getOutcomeMatrices());
    };
    window.addEventListener(ACADEMY_DATA_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ACADEMY_DATA_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const appliedInitialCourseRef = useRef<string | null>(
    initialCourseId && courses.some((c) => c.id === initialCourseId) ? initialCourseId : null
  );

  useEffect(() => {
    if (!initialCourseId) {
      appliedInitialCourseRef.current = null;
      return;
    }
    if (
      appliedInitialCourseRef.current !== initialCourseId &&
      courses.some((c) => c.id === initialCourseId)
    ) {
      appliedInitialCourseRef.current = initialCourseId;
      setSelectedCourseId(initialCourseId);
    }
  }, [initialCourseId, courses]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0] || null,
    [courses, selectedCourseId]
  );

  const courseMatrices = useMemo(
    () => (activeCourse ? matrices.filter((m) => m.courseId === activeCourse.id) : []),
    [matrices, activeCourse]
  );

  const activeMatrix = useMemo(
    () => courseMatrices.find((m) => m.id === selectedMatrixId) || courseMatrices[0] || null,
    [courseMatrices, selectedMatrixId]
  );

  const persistCourses = (next: SectionCourse[]) => {
    setCourses(next);
    saveSectionCourses(next);
  };

  const persistMatrices = (next: OutcomeExamMatrix[]) => {
    setMatrices(next);
    saveOutcomeMatrices(next);
  };

  const handleLoadSample = () => {
    const sample = createSampleSectionCourse();
    const nextCourses = [sample, ...courses];
    persistCourses(nextCourses);
    setSelectedCourseId(sample.id);

    const starterMatrix = createDefaultMatrixForCourse(sample);
    const nextMatrices = [starterMatrix, ...matrices];
    persistMatrices(nextMatrices);
    setSelectedMatrixId(starterMatrix.id);
    toast.success('Örnek ders ve Ara Sınav ÖÇ matrisi oluşturuldu.');
  };

  const handleCreateMatrix = (examName = 'Ara Sınav (Vize)') => {
    if (!activeCourse) return;
    const base = createDefaultMatrixForCourse(activeCourse);
    const created: OutcomeExamMatrix = {
      ...base,
      examName,
    };
    const next = [created, ...matrices];
    persistMatrices(next);
    setSelectedMatrixId(created.id);
    toast.success(`${examName} matrisi oluşturuldu.`);
  };

  const updateActiveMatrix = (updater: (m: OutcomeExamMatrix) => OutcomeExamMatrix) => {
    if (!activeMatrix) return;
    const next = matrices.map((m) =>
      m.id === activeMatrix.id ? { ...updater(m), updatedAt: Date.now() } : m
    );
    persistMatrices(next);
  };

  const handleDeleteMatrix = (matrixId: string) => {
    const next = matrices.filter((m) => m.id !== matrixId);
    persistMatrices(next);
    if (selectedMatrixId === matrixId) setSelectedMatrixId(null);
    toast.success('Sınav matrisi silindi.');
  };

  const handleAddQuestion = () => {
    if (!activeMatrix) return;
    const idx = activeMatrix.questions.length + 1;
    const newQ: MatrixQuestion = {
      id: `q-${Date.now()}`,
      label: `Soru ${idx}`,
      topic: '',
      points: 10,
      bloom: 'uygulama',
      outcomeIndexes: [],
    };
    updateActiveMatrix((m) => ({ ...m, questions: [...m.questions, newQ] }));
  };

  const handleUpdateQuestion = (qId: string, patch: Partial<MatrixQuestion>) => {
    updateActiveMatrix((m) => ({
      ...m,
      questions: m.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)),
    }));
  };

  const handleToggleQuestionOutcome = (qId: string, ocIndex: number) => {
    updateActiveMatrix((m) => ({
      ...m,
      questions: m.questions.map((q) => {
        if (q.id !== qId) return q;
        const exists = q.outcomeIndexes.includes(ocIndex);
        return {
          ...q,
          outcomeIndexes: exists
            ? q.outcomeIndexes.filter((i) => i !== ocIndex)
            : [...q.outcomeIndexes, ocIndex].sort((a, b) => a - b),
        };
      }),
    }));
  };

  const handleDeleteQuestion = (qId: string) => {
    updateActiveMatrix((m) => ({
      ...m,
      questions: m.questions.filter((q) => q.id !== qId),
    }));
  };

  const handleAddOutcomeToCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !newOutcomeText.trim()) return;
    const nextCourses = courses.map((c) =>
      c.id === activeCourse.id
        ? {
            ...c,
            outcomes: [...(c.outcomes || []), newOutcomeText.trim()],
            updatedAt: Date.now(),
          }
        : c
    );
    persistCourses(nextCourses);
    setNewOutcomeText('');
    toast.success('Öğrenme çıktısı eklendi.');
  };

  const handleRemoveOutcomeFromCourse = (ocIdx: number) => {
    if (!activeCourse) return;
    const nextCourses = courses.map((c) =>
      c.id === activeCourse.id
        ? {
            ...c,
            outcomes: (c.outcomes || []).filter((_, idx) => idx !== ocIdx),
            updatedAt: Date.now(),
          }
        : c
    );
    persistCourses(nextCourses);
    // Clean stale indexes in this course's matrices
    const nextMatrices = matrices.map((m) => {
      if (m.courseId !== activeCourse.id) return m;
      return {
        ...m,
        questions: m.questions.map((q) => ({
          ...q,
          outcomeIndexes: q.outcomeIndexes
            .filter((i) => i !== ocIdx)
            .map((i) => (i > ocIdx ? i - 1 : i)),
        })),
      };
    });
    persistMatrices(nextMatrices);
  };

  const outcomes = activeCourse?.outcomes || [];

  const analytics = useMemo(() => {
    if (!activeMatrix) {
      return { totalPoints: 0, coverage: [], uncoveredIndexes: [] as number[] };
    }
    const totalPoints = activeMatrix.questions.reduce((acc, q) => acc + (Number(q.points) || 0), 0);
    const coverage = outcomes.map((text, idx) => {
      let questionCount = 0;
      let pointsSum = 0;
      activeMatrix.questions.forEach((q) => {
        if (q.outcomeIndexes.includes(idx)) {
          questionCount += 1;
          pointsSum += Number(q.points) || 0;
        }
      });
      return { idx, text, questionCount, pointsSum };
    });
    const uncoveredIndexes = coverage.filter((c) => c.questionCount === 0).map((c) => c.idx);
    return { totalPoints, coverage, uncoveredIndexes };
  }, [activeMatrix, outcomes]);

  const handleExportPdf = async () => {
    if (!activeCourse || !activeMatrix || exporting) return;
    setExporting('pdf');
    try {
      const res = await downloadOutcomeMatrixPdf(activeCourse, activeMatrix, getAcademicProfile());
      if (res.success) toast.success(res.message);
    } catch (err: any) {
      toast.error(err?.message || 'PDF raporu oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPng = async (preferShare: boolean) => {
    if (!activeCourse || !activeMatrix || exporting) return;
    setExporting(preferShare ? 'share' : 'png');
    try {
      const res = await downloadOutcomeMatrixPng(
        activeCourse,
        activeMatrix,
        getAcademicProfile(),
        preferShare
      );
      if (res.success && res.method !== 'cancelled') {
        toast.success(res.message || 'Matris görseli kaydedildi.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Görsel oluşturulamadı.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-white">
            Bologna Öğrenme Çıktısı (ÖÇ) – Sınav Sorusu Matrisi
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 mt-0.5">
            Sınav sorularını dersin Bologna öğrenme çıktılarıyla eşleştirin; ölçülmemiş çıktıları anında görün ve ders dosyasına eklenecek A4 PDF raporunu çıkarın.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/bologna')}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
        >
          <Landmark className="w-4 h-4" />
          <span>Bologna&apos;dan Ders Aktar</span>
        </button>
      </div>

      {courses.length === 0 ? (
        <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
            <Target className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="font-display font-bold text-lg text-stone-900 dark:text-white">
              ÖÇ–Soru Matrisi için ders seçin
            </h3>
            <p className="text-sm text-stone-500 dark:text-white/65 leading-relaxed">
              Bologna sisteminden verdiğiniz dersi aktardığınızda tüm öğrenme çıktıları (ÖÇ1, ÖÇ2...) bu matrise otomatik gelir.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => navigate('/bologna')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
            >
              <Landmark className="w-4 h-4" />
              <span>Bologna&apos;ya Git</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#e6e2d6] dark:border-white/15 bg-white dark:bg-[#1d3540] text-stone-700 dark:text-white/85 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-white/5 cursor-pointer"
            >
              <Target className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>Örnek Matrisle İncele</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Course Switcher */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {courses.map((course) => {
              const isSelected = activeCourse?.id === course.id;
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setSelectedMatrixId(null);
                  }}
                  className={cn(
                    'shrink-0 px-3.5 py-2 rounded-xl border text-left transition-all cursor-pointer',
                    isSelected
                      ? 'bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] border-transparent shadow-sm'
                      : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/10'
                  )}
                >
                  <div className="flex items-center gap-2">
                    {course.code && (
                      <span
                        className={cn(
                          'text-[10px] font-bold px-1.5 py-0.5 rounded',
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/70'
                        )}
                      >
                        {course.code}
                      </span>
                    )}
                    <span className="text-xs sm:text-sm font-bold truncate max-w-[200px]">
                      {course.title}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {activeCourse && (
            <div className="space-y-4">
              {/* Exam Tabs + New Exam Button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-3.5">
                <div className="flex items-center gap-2 overflow-x-auto">
                  {courseMatrices.map((mtx) => {
                    const active = activeMatrix?.id === mtx.id;
                    return (
                      <button
                        key={mtx.id}
                        type="button"
                        onClick={() => setSelectedMatrixId(mtx.id)}
                        className={cn(
                          'shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                          active
                            ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border-[var(--brand-soft-border)]'
                            : 'bg-white dark:bg-[#1d3540] text-stone-600 dark:text-white/70 border-[#e6e2d6] dark:border-white/10'
                        )}
                      >
                        {mtx.examName}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      const used = new Set(courseMatrices.map((m) => m.examName));
                      const nextPreset =
                        EXAM_PRESETS.find((p) => !used.has(p)) ||
                        `Sınav ${courseMatrices.length + 1}`;
                      handleCreateMatrix(nextPreset);
                    }}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Yeni Sınav Matrisi</span>
                  </button>
                </div>

                {activeMatrix && (
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={handleExportPdf}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{exporting === 'pdf' ? 'Hazırlanıyor...' : 'A4 PDF İndir'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => handleExportPng(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <ImageDown className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>
                    <button
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => handleExportPng(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Paylaş</span>
                    </button>
                  </div>
                )}
              </div>

              {!activeMatrix ? (
                <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-8 text-center space-y-3">
                  <h3 className="font-display font-bold text-base text-stone-900 dark:text-white">
                    {activeCourse.title} için henüz sınav matrisi oluşturulmadı
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-500 dark:text-white/65 max-w-md mx-auto">
                    Ara sınav, final veya proje değerlendirmesi için yeni bir matris oluşturup soruları öğrenme çıktılarıyla eşleştirebilirsiniz.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCreateMatrix('Ara Sınav (Vize)')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ara Sınav (Vize) Matrisi Oluştur</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Exam Meta + Coverage Warnings */}
                  <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-5">
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Sınav / Ölçme Aracı Adı
                        </label>
                        <input
                          type="text"
                          value={activeMatrix.examName}
                          onChange={(e) =>
                            updateActiveMatrix((m) => ({ ...m, examName: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm font-bold text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-semibold text-stone-600 dark:text-white/75 mb-1">
                          Sınav Tarihi
                        </label>
                        <input
                          type="date"
                          value={activeMatrix.examDate}
                          onChange={(e) =>
                            updateActiveMatrix((m) => ({ ...m, examDate: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-sm text-stone-900 dark:text-white outline-none"
                        />
                      </div>
                      <div className="sm:col-span-4 flex items-center justify-between sm:justify-end gap-2">
                        <span
                          className={cn(
                            'px-3 py-2 rounded-xl text-xs font-bold tabular-nums',
                            analytics.totalPoints === 100
                              ? 'bg-teal-600/15 text-teal-800 dark:text-teal-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          )}
                        >
                          Toplam: {analytics.totalPoints} / 100 Puan
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteMatrix(activeMatrix.id)}
                          className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                          title="Bu matrisi sil"
                          aria-label="Bu matrisi sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {analytics.uncoveredIndexes.length > 0 && (
                      <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Eksik ölçüm uyarısı:</strong>{' '}
                          {analytics.uncoveredIndexes.map((i) => `ÖÇ${i + 1}`).join(', ')} bu sınavda henüz hiçbir soruyla eşleştirilmedi.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Interactive Question × Outcome Matrix Table */}
                  <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-[#e6e2d6] dark:border-white/10 flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                          Soru – Öğrenme Çıktısı Eşleştirme Tablosu
                        </h3>
                        <p className="text-[11px] text-stone-500 dark:text-white/60">
                          Her sorunun ölçtüğü öğrenme çıktısı kutularına dokunarak işaretleyin.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Soru Ekle</span>
                      </button>
                    </div>

                    {outcomes.length === 0 ? (
                      <div className="p-6 text-center text-xs sm:text-sm text-stone-500 dark:text-white/65">
                        Bu ders için henüz öğrenme çıktısı tanımlı değil. Aşağıdaki bölümden en az bir öğrenme çıktısı (ÖÇ1) ekleyerek eşleştirmeye başlayın.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[680px]">
                          <thead>
                            <tr className="border-b border-[#e6e2d6] dark:border-white/10 bg-stone-50/70 dark:bg-white/5 text-[11px] font-bold text-stone-500 dark:text-white/60 uppercase tracking-wider">
                              <th className="py-2.5 px-3 w-32">Soru</th>
                              <th className="py-2.5 px-2">Konu / Kısa Açıklama</th>
                              <th className="py-2.5 px-2 w-20 text-center">Puan</th>
                              <th className="py-2.5 px-2 w-32">Bilişsel Düzey</th>
                              {outcomes.map((_, idx) => (
                                <th key={idx} className="py-2.5 px-1.5 text-center w-14">
                                  ÖÇ{idx + 1}
                                </th>
                              ))}
                              <th className="py-2.5 px-2 w-10" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e6e2d6]/70 dark:divide-white/10">
                            {activeMatrix.questions.map((q) => (
                              <tr
                                key={q.id}
                                className="hover:bg-stone-50/60 dark:hover:bg-white/[0.03]"
                              >
                                <td className="py-2 px-3">
                                  <input
                                    type="text"
                                    value={q.label}
                                    onChange={(e) =>
                                      handleUpdateQuestion(q.id, { label: e.target.value })
                                    }
                                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white outline-none"
                                  />
                                </td>
                                <td className="py-2 px-2">
                                  <input
                                    type="text"
                                    value={q.topic}
                                    onChange={(e) =>
                                      handleUpdateQuestion(q.id, { topic: e.target.value })
                                    }
                                    placeholder="Ölçülen konu..."
                                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs text-stone-800 dark:text-white outline-none"
                                  />
                                </td>
                                <td className="py-2 px-2">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={q.points}
                                    onChange={(e) =>
                                      handleUpdateQuestion(q.id, {
                                        points: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                                      })
                                    }
                                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs font-bold text-center text-stone-900 dark:text-white outline-none tabular-nums"
                                  />
                                </td>
                                <td className="py-2 px-2">
                                  <select
                                    value={q.bloom}
                                    onChange={(e) =>
                                      handleUpdateQuestion(q.id, {
                                        bloom: e.target.value as BloomLevel,
                                      })
                                    }
                                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs text-stone-800 dark:text-white outline-none"
                                  >
                                    {(Object.keys(BLOOM_LEVEL_META) as BloomLevel[]).map((key) => (
                                      <option key={key} value={key}>
                                        {BLOOM_LEVEL_META[key].short}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                {outcomes.map((_, ocIdx) => {
                                  const checked = q.outcomeIndexes.includes(ocIdx);
                                  return (
                                    <td key={ocIdx} className="py-2 px-1.5 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleQuestionOutcome(q.id, ocIdx)}
                                        className={cn(
                                          'w-8 h-8 rounded-lg border inline-flex items-center justify-center transition-all active:scale-90 cursor-pointer',
                                          checked
                                            ? 'bg-[var(--brand-active-bg)] border-[var(--brand-active-bg)] text-[var(--brand-active-text)] shadow-2xs'
                                            : 'bg-white dark:bg-[#1d3540] border-[#e6e2d6] dark:border-white/15 text-transparent hover:border-[var(--brand-primary)]/60'
                                        )}
                                        aria-label={`${q.label} - ÖÇ${ocIdx + 1}`}
                                      >
                                        <Check className="w-4 h-4" />
                                      </button>
                                    </td>
                                  );
                                })}
                                <td className="py-2 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQuestion(q.id)}
                                    className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                                    aria-label="Soruyu sil"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Learning Outcomes Coverage Legend & Quick Editor */}
                  <div className="rounded-2xl bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-white">
                        Öğrenme Çıktıları ve Kapsam Analizi
                      </h3>
                      <span className="text-[11px] font-semibold text-stone-400 dark:text-white/55">
                        {analytics.coverage.filter((c) => c.questionCount > 0).length} / {outcomes.length} çıktı ölçüldü
                      </span>
                    </div>

                    <div className="space-y-2">
                      {analytics.coverage.map((item) => {
                        const covered = item.questionCount > 0;
                        const barWidth = Math.min(100, item.pointsSum);
                        return (
                          <div
                            key={item.idx}
                            className={cn(
                              'p-3 rounded-xl border space-y-2',
                              covered
                                ? 'bg-white dark:bg-[#1d3540] border-[#e6e2d6] dark:border-white/10'
                                : 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-500/30'
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span
                                  className={cn(
                                    'px-2 py-0.5 rounded-md font-display font-bold text-[11px] shrink-0 mt-0.5',
                                    covered
                                      ? 'bg-teal-600/15 text-teal-800 dark:text-teal-300'
                                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  )}
                                >
                                  ÖÇ{item.idx + 1}
                                </span>
                                <p className="text-xs sm:text-sm text-stone-800 dark:text-white/90 leading-snug">
                                  {item.text}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap',
                                    covered
                                      ? 'text-teal-700 dark:text-teal-300'
                                      : 'text-rose-700 dark:text-rose-300'
                                  )}
                                >
                                  {covered && <CheckCircle2 className="w-3.5 h-3.5" />}
                                  {covered
                                    ? `${item.questionCount} soru · ${item.pointsSum}p`
                                    : 'Ölçülmedi'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOutcomeFromCourse(item.idx)}
                                  className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                                  aria-label="Çıktıyı kaldır"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="h-1.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all duration-300',
                                  covered ? 'bg-teal-600 dark:bg-teal-400' : 'bg-rose-400'
                                )}
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form onSubmit={handleAddOutcomeToCourse} className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={newOutcomeText}
                        onChange={(e) => setNewOutcomeText(e.target.value)}
                        placeholder="Yeni öğrenme çıktısı (ÖÇ) ekle..."
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#1d3540] border border-[#e6e2d6] dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white outline-none focus:border-[var(--brand-fg)]"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ÖÇ Ekle</span>
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
