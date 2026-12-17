import { useState, useEffect, useMemo, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  getCalendarEvents,
  getCachedOrFallback,
  FALLBACK_CALENDAR_ITEMS,
  testCalendarSourceUrl,
  discoverCalendarSources,
  applyVerifiedCalendarEvents,
  DiscoveredCalendarSource
} from '../mockData';
import {
  DEFAULT_CALENDAR_SOURCE_URL,
  CALENDAR_SOURCE_CHANGED_EVENT,
  getActiveCalendarUrl,
  getCustomCalendarUrl,
  isUsingCustomCalendarUrl,
  saveCustomCalendarUrl,
  resetCustomCalendarUrl,
  validateCalendarSourceUrl
} from '../lib/calendarSourceStorage';
import { CalendarEvent } from '../types';
import { classifyCalendarEvent } from '../utils/calendarClassifier';
import {
  analyzeEvent,
  getGoogleCalendarUrl,
  downloadEventIcs,
  ParsedEventInfo
} from '../utils/calendarHelpers';
import CalendarExportModal from '../components/calendar/CalendarExportModal';
import { Checkbox } from '../components/liquid-glass/controls/Checkbox';
import {
  Flag,
  Bookmark,
  ListFilter,
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  CalendarPlus,
  ExternalLink,
  History,
  Globe,
  ShieldCheck,
  Compass,
  Loader2,
  RotateCcw
} from '../components/icons/AdaptiveIcon';
import {
  Calendar as CalendarIcon,
  BookOpen,
  GraduationCap,
  RefreshCw,
  Search,
  Clock,
  AlertCircle,
  Download,
  CheckCircle2,
  X,
  CalendarDays,
  ChevronDown,
  ChevronUp
} from '../components/icons/AdaptiveIcon';
import LoadingState from '../components/LoadingState';
import { getCurrentAcademicYear } from '../lib/utils';

const INITIAL_FALLBACK_CALENDAR: CalendarEvent[] = FALLBACK_CALENDAR_ITEMS;

type CategoryFilter = 'all' | 'exam' | 'registration' | 'other' | 'holiday';

const getTypeIcon = (type: CalendarEvent['type']) => {
  switch (type) {
    case 'exam': return <BookOpen strokeWidth={2} className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    case 'registration': return <Bookmark strokeWidth={2} className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
    case 'holiday': return <Flag strokeWidth={2} className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    default: return <GraduationCap strokeWidth={2} className="w-4 h-4 text-amber-700 dark:text-amber-400" />;
  }
};

const getTypeName = (type: CalendarEvent['type']) => {
  switch (type) {
    case 'exam': return 'Sınav & Not';
    case 'registration': return 'Kayıt & Başvuru';
    case 'holiday': return 'Resmi Tatil';
    default: return 'Ders & Akademik Süreç';
  }
};

const getTypeBadgeStyle = (type: CalendarEvent['type']) => {
  switch (type) {
    case 'exam':
      return 'bg-rose-100/90 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
    case 'registration':
      return 'bg-indigo-100/90 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30';
    case 'holiday':
      return 'bg-amber-100/90 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
    default:
      return 'bg-amber-100/80 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
  }
};

interface CalendarEventCardProps {
  key?: string | number;
  event: CalendarEvent;
  info: ParsedEventInfo;
  isPast?: boolean;
}

function CalendarEventCard({ event, info, isPast = false }: CalendarEventCardProps) {
  const isRange = info.isRange && info.endFormatted;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative bg-[#fcfbf9] dark:bg-[#264653] border rounded-2xl p-4 sm:p-5 shadow-xs transition-all ${
        info.status === 'active'
          ? 'border-amber-500/60 ring-1 ring-amber-500/25 bg-gradient-to-r from-amber-500/[0.06] to-transparent'
          : info.status === 'today-deadline'
          ? 'border-rose-500/50 ring-1 ring-rose-500/20'
          : isPast
          ? 'border-stone-200/70 dark:border-white/5 opacity-90 hover:opacity-100'
          : event.type === 'holiday'
          ? 'border-amber-500/30 dark:border-amber-500/20 bg-gradient-to-r from-amber-500/[0.03] to-transparent'
          : 'border-[#e6e2d6] dark:border-white/10'
      }`}
    >
      {/* Top Badges & Category */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1.5 text-[10px] font-black tracking-wider px-2.5 py-0.8 rounded-md uppercase border ${getTypeBadgeStyle(event.type)}`}>
            {getTypeIcon(event.type)}
            <span>{getTypeName(event.type)}</span>
          </span>

          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/60 border border-stone-200 dark:border-white/10">
            {event.term || 'Akademik'}
          </span>
        </div>

        {/* Temporal status badge */}
        <div className="flex items-center gap-1.5">
          {info.status === 'active' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/35 text-[11px] font-extrabold">
              <span className="w-2 h-2 rounded-full bg-amber-500 ring-2 ring-amber-500/20"></span>
              Devam Ediyor
            </span>
          )}
          {info.status === 'today-deadline' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-[11px] font-extrabold">
              <AlertCircle className="w-3 h-3" />
              Bugün Son Gün!
            </span>
          )}
          {info.status === 'upcoming' && (
            <span className="text-[11px] font-semibold text-stone-500 dark:text-white/60">
              {info.statusLabel}
            </span>
          )}
          {info.status === 'past' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-200/60 dark:bg-white/5 text-stone-400 dark:text-white/40">
              Tamamlandı
            </span>
          )}
        </div>
      </div>

      {/* Title */}
      <h3 className={`font-display font-extrabold text-base sm:text-lg leading-snug mb-3.5 ${
        isPast ? 'text-stone-700 dark:text-stone-200' : 'text-stone-900 dark:text-white'
      }`}>
        {event.title}
      </h3>

      {/* Date Information */}
      {isRange ? (
        <div className="p-3 sm:p-3.5 rounded-xl bg-stone-100/60 dark:bg-white/[0.03] border border-[#e6e2d6] dark:border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
              <div>
                <span className="text-[10px] font-bold text-stone-400 dark:text-white/40 uppercase tracking-wider block">Başlangıç</span>
                <span className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                  {info.startFormatted.dateStr}
                </span>
                <span className="text-xs text-stone-500 dark:text-white/60 ml-1.5 font-medium">
                  ({info.startFormatted.dayName})
                </span>
              </div>

              <ArrowRight className="w-4 h-4 text-stone-400 shrink-0 hidden sm:inline" />

              <div>
                <span className="text-[10px] font-bold text-stone-400 dark:text-white/40 uppercase tracking-wider block">Bitiş</span>
                <span className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                  {info.endFormatted?.dateStr}
                </span>
                <span className="text-xs text-stone-500 dark:text-white/60 ml-1.5 font-medium">
                  ({info.endFormatted?.dayName})
                </span>
              </div>
            </div>

            <div className="text-left sm:text-right sm:ml-auto">
              <span className="text-[10px] font-bold text-stone-400 dark:text-white/40 uppercase tracking-wider block">Süre</span>
              <span className="text-xs font-semibold text-stone-700 dark:text-white/80">
                {info.durationText}
              </span>
            </div>
          </div>

          {info.status === 'active' && info.daysUntilEnd > 0 && (
            <div className="pt-2 border-t border-stone-200/60 dark:border-white/5 flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-white/60 font-medium">Aktif Süreç Devam Ediyor</span>
              <span className="font-bold text-amber-800 dark:text-amber-300">
                Bitimine {info.daysUntilEnd} gün var
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="p-3 sm:p-3.5 rounded-xl bg-stone-100/60 dark:bg-white/[0.03] border border-[#e6e2d6] dark:border-white/10 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="text-[10px] font-bold text-stone-400 dark:text-white/40 uppercase tracking-wider block">
              {info.isDeadline 
                ? 'Son Gün / Teslim Tarihi' 
                : event.type === 'holiday' 
                ? 'Resmi Tatil Günü' 
                : event.type === 'exam' 
                ? 'Sınav Günü' 
                : 'Etkinlik Tarihi'}
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-extrabold text-stone-900 dark:text-white tabular-nums">
                {info.startFormatted.dateStr}
              </span>
              <span className="text-xs font-semibold text-stone-500 dark:text-white/60">
                ({info.startFormatted.dayName})
              </span>
            </div>
          </div>

          {info.isDeadline && (
            <span className="text-xs font-bold text-amber-800 dark:text-amber-300 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/25">
              Son Tarih
            </span>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-2 mt-3 pt-3 border-t border-stone-200/60 dark:border-white/10">
        <a
          href={getGoogleCalendarUrl(event, info)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-white/5 hover:bg-stone-200 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-all border border-stone-200 dark:border-white/10"
          title="Google Takvime Ekle"
        >
          <ExternalLink className="w-3 h-3 text-amber-600 dark:text-amber-400" />
          <span>Google Takvim</span>
        </a>

        <button
          onClick={() => downloadEventIcs(event, info)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-white/5 hover:bg-stone-200 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-all border border-stone-200 dark:border-white/10 cursor-pointer"
          title="Apple / Outlook Takvim için .ics İndir"
        >
          <Download className="w-3 h-3 text-stone-500 dark:text-white/60" />
          <span>.ics</span>
        </button>
      </div>
    </motion.div>
  );
}

export default function Calendar() {
  const navigate = useNavigate();
  const [events, setEvents] = useState<CalendarEvent[]>(() => {
    const raw = getCachedOrFallback<CalendarEvent[]>('k7_cached_calendar', INITIAL_FALLBACK_CALENDAR);
    return raw.map(classifyCalendarEvent);
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTerm, setSelectedTerm] = useState<string>('Tümü');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyUpcoming, setOnlyUpcoming] = useState<boolean>(false);

  // Collapsed status for each term window (default: fully past terms are collapsed)
  const [collapsedTerms, setCollapsedTerms] = useState<Record<string, boolean>>({});

  // Sub-drawer for past events inside active/partially past terms
  const [expandedPastInActiveTerm, setExpandedPastInActiveTerm] = useState<Record<string, boolean>>({});

  // Export modal state (PDF / PNG / .ics)
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Calendar source management state
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [activeSourceUrl, setActiveSourceUrl] = useState<string>(() => getActiveCalendarUrl());
  const [usingCustomSource, setUsingCustomSource] = useState<boolean>(() => isUsingCustomCalendarUrl());
  const [sourceInputUrl, setSourceInputUrl] = useState<string>(() => getCustomCalendarUrl() || '');
  const [testingSource, setTestingSource] = useState(false);
  const [discoveringSources, setDiscoveringSources] = useState(false);
  const [discoveredCandidates, setDiscoveredCandidates] = useState<DiscoveredCalendarSource[]>([]);
  const [sourceFeedback, setSourceFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    count?: number;
    terms?: string[];
    sample?: CalendarEvent[];
  } | null>(null);

  const loadData = async (force: boolean = false) => {
    if (force) setRefreshing(true);

    try {
      const data = await getCalendarEvents(force);
      if (data && data.length > 0) {
        const classified = data.map(classifyCalendarEvent);
        classified.sort((a, b) => {
          const rawA = a.date ? new Date(a.date).getTime() : 0;
          const rawB = b.date ? new Date(b.date).getTime() : 0;
          const timeA = Number.isFinite(rawA) ? rawA : 0;
          const timeB = Number.isFinite(rawB) ? rawB : 0;
          return timeA - timeB;
        });
        setEvents(classified);
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(false);

    const onSourceChanged = () => {
      setActiveSourceUrl(getActiveCalendarUrl());
      setUsingCustomSource(isUsingCustomCalendarUrl());
    };
    window.addEventListener(CALENDAR_SOURCE_CHANGED_EVENT, onSourceChanged);
    return () => {
      window.removeEventListener(CALENDAR_SOURCE_CHANGED_EVENT, onSourceChanged);
    };
  }, []);

  const openSourceModal = () => {
    setActiveSourceUrl(getActiveCalendarUrl());
    setUsingCustomSource(isUsingCustomCalendarUrl());
    setSourceInputUrl(getCustomCalendarUrl() || '');
    setSourceFeedback(null);
    setSourceModalOpen(true);
  };

  const handleDiscoverSources = async () => {
    setDiscoveringSources(true);
    setSourceFeedback(null);
    try {
      const candidates = await discoverCalendarSources();
      setDiscoveredCandidates(candidates);
      if (candidates.length === 0) {
        setSourceFeedback({
          type: 'info',
          message: 'K7AÜ portallarında yeni bir takvim linki bulunamadı; linki yukarıya manuel yapıştırabilirsiniz.'
        });
      }
    } finally {
      setDiscoveringSources(false);
    }
  };

  const handleTestAndApplySource = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const validation = validateCalendarSourceUrl(sourceInputUrl);
    if (!validation.valid || !validation.normalized) {
      setSourceFeedback({
        type: 'error',
        message: validation.error || 'Geçerli bir K7AÜ web sayfası adresi girin.'
      });
      return;
    }

    setTestingSource(true);
    setSourceFeedback(null);
    try {
      const result = await testCalendarSourceUrl(validation.normalized);
      if (!result.success || !result.events || result.events.length === 0) {
        setSourceFeedback({
          type: 'error',
          message: result.error || 'Sayfa doğrulanamadı; mevcut çalışan takviminiz korundu.'
        });
        return;
      }

      const appliedUrl = result.url || validation.normalized;
      saveCustomCalendarUrl(appliedUrl);
      applyVerifiedCalendarEvents(appliedUrl, result.events);

      const classified = result.events.map(classifyCalendarEvent);
      classified.sort((a, b) => {
        const rawA = a.date ? new Date(a.date).getTime() : 0;
        const rawB = b.date ? new Date(b.date).getTime() : 0;
        const timeA = Number.isFinite(rawA) ? rawA : 0;
        const timeB = Number.isFinite(rawB) ? rawB : 0;
        return timeA - timeB;
      });
      setEvents(classified);
      setActiveSourceUrl(getActiveCalendarUrl());
      setUsingCustomSource(isUsingCustomCalendarUrl());
      setSourceInputUrl(appliedUrl === DEFAULT_CALENDAR_SOURCE_URL ? '' : appliedUrl);

      setSourceFeedback({
        type: 'success',
        message: `Doğrulama başarılı! ${result.count || classified.length} adet takvim kaydı uygulamaya uygulandı.`,
        count: result.count || classified.length,
        terms: result.terms,
        sample: result.sample
      });
    } finally {
      setTestingSource(false);
    }
  };

  const handleResetToDefaultSource = async () => {
    setTestingSource(true);
    setSourceFeedback(null);
    try {
      resetCustomCalendarUrl();
      setActiveSourceUrl(DEFAULT_CALENDAR_SOURCE_URL);
      setUsingCustomSource(false);
      setSourceInputUrl('');
      await loadData(true);
      setSourceFeedback({
        type: 'info',
        message: 'Varsayılan Öğrenci İşleri akademik takvim kaynağına dönüldü ve veriler yenilendi.'
      });
    } finally {
      setTestingSource(false);
    }
  };

  // Pre-calculate analyzed data for all events
  const analyzedEvents = useMemo(() => {
    return events.map((event) => ({
      event,
      info: analyzeEvent(event)
    }));
  }, [events]);

  // Find currently active or next upcoming hero event
  const heroEvent = useMemo(() => {
    if (analyzedEvents.length === 0) return null;
    
    // 1. First priority: Currently active event
    const active = analyzedEvents.find(item => item.info.status === 'active');
    if (active) return active;

    // 2. Second priority: Today deadline
    const deadline = analyzedEvents.find(item => item.info.status === 'today-deadline');
    if (deadline) return deadline;

    // 3. Third priority: Upcoming event with nearest daysUntilStart >= 0
    const upcoming = analyzedEvents
      .filter(item => item.info.daysUntilStart >= 0)
      .sort((a, b) => a.info.daysUntilStart - b.info.daysUntilStart)[0];
    
    return upcoming || analyzedEvents[0];
  }, [analyzedEvents]);

  // Filter terms
  const presentTerms: string[] = Array.from(new Set(events.map(e => e.term || 'Diğer')));
  const standardOrder: string[] = ['Güz Yarıyılı', 'Bahar Yarıyılı', 'Resmi Tatiller', 'Lisansüstü'];
  const orderedPresentTerms: string[] = [
    ...standardOrder.filter(t => presentTerms.includes(t)),
    ...presentTerms.filter(t => !standardOrder.includes(t))
  ];
  const terms: string[] = ['Tümü', ...orderedPresentTerms];

  // Filtered events
  const filteredAnalyzedEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return analyzedEvents.filter(({ event, info }) => {
      // Semester / Term filter
      if (selectedTerm !== 'Tümü' && (event.term || 'Diğer') !== selectedTerm) {
        return false;
      }

      // Category filter
      if (selectedCategory !== 'all' && event.type !== selectedCategory) {
        return false;
      }

      // Only upcoming / active toggle
      if (onlyUpcoming && info.status === 'past') {
        return false;
      }

      // Search query
      if (q) {
        const titleMatch = (event.title || '').toLowerCase().includes(q);
        const termMatch = (event.term || '').toLowerCase().includes(q);
        const dateMatch = (info.startFormatted.fullDisplay || '').toLowerCase().includes(q) ||
                          (info.endFormatted?.fullDisplay || '').toLowerCase().includes(q);
        return titleMatch || termMatch || dateMatch;
      }

      return true;
    });
  }, [analyzedEvents, selectedTerm, selectedCategory, onlyUpcoming, searchQuery]);

  // Group filtered events by term for display
  const groupedEvents = useMemo(() => {
    const groups: Record<string, Array<{ event: CalendarEvent; info: ParsedEventInfo }>> = {};
    for (const item of filteredAnalyzedEvents) {
      const term = item.event.term || 'Diğer';
      if (!groups[term]) groups[term] = [];
      groups[term].push(item);
    }
    return groups;
  }, [filteredAnalyzedEvents]);

  // Summary metadata for each term to determine collapse state & date span
  const termSummaries = useMemo(() => {
    const map: Record<string, {
      total: number;
      pastCount: number;
      activeCount: number;
      upcomingCount: number;
      isFullyPast: boolean;
      hasActive: boolean;
      startDateStr: string;
      endDateStr: string;
    }> = {};

    for (const term of orderedPresentTerms) {
      const items = groupedEvents[term] || [];
      if (items.length === 0) continue;

      const pastCount = items.filter(i => i.info.status === 'past').length;
      const activeCount = items.filter(i => i.info.status === 'active' || i.info.status === 'today-deadline').length;
      const upcomingCount = items.filter(i => i.info.status === 'upcoming').length;

      const sorted = [...items].sort((a, b) => (a.info.startDate?.getTime() ?? 0) - (b.info.startDate?.getTime() ?? 0));
      const first = sorted[0];
      const last = sorted[sorted.length - 1];

      map[term] = {
        total: items.length,
        pastCount,
        activeCount,
        upcomingCount,
        isFullyPast: pastCount === items.length && items.length > 0,
        hasActive: activeCount > 0,
        startDateStr: first?.info.startFormatted.dateStr || '',
        endDateStr: (last?.info.endFormatted?.dateStr || last?.info.startFormatted.dateStr) || ''
      };
    }
    return map;
  }, [groupedEvents, orderedPresentTerms]);

  const isTermCollapsed = (term: string) => {
    // When searching, keep all expanded so matched events are visible
    if (searchQuery.trim() !== '') return false;
    // Explicit user toggle
    if (term in collapsedTerms) {
      return collapsedTerms[term];
    }
    // Default: Fully past terms are COLLAPSED (closed window)!
    return termSummaries[term]?.isFullyPast ?? false;
  };

  const toggleTermCollapse = (term: string) => {
    setCollapsedTerms(prev => ({
      ...prev,
      [term]: !isTermCollapsed(term)
    }));
  };

  const hasAnyPastTerms = useMemo(() => {
    return orderedPresentTerms.some(t => termSummaries[t]?.isFullyPast);
  }, [orderedPresentTerms, termSummaries]);

  const allPastTermsAreCollapsed = useMemo(() => {
    const pastTerms = orderedPresentTerms.filter(t => termSummaries[t]?.isFullyPast);
    if (pastTerms.length === 0) return false;
    return pastTerms.every(t => isTermCollapsed(t));
  }, [orderedPresentTerms, termSummaries, collapsedTerms, searchQuery]);

  const toggleAllPastTerms = () => {
    const pastTerms = orderedPresentTerms.filter(t => termSummaries[t]?.isFullyPast);
    const target = !allPastTermsAreCollapsed;
    const updated = { ...collapsedTerms };
    for (const t of pastTerms) {
      updated[t] = target;
    }
    setCollapsedTerms(updated);
  };

  const categoryCounts = useMemo(() => {
    return {
      all: events.length,
      exam: events.filter(e => e.type === 'exam').length,
      registration: events.filter(e => e.type === 'registration').length,
      other: events.filter(e => e.type === 'other').length,
      holiday: events.filter(e => e.type === 'holiday').length,
    };
  }, [events]);

  const hasActiveFilters = selectedTerm !== 'Tümü' || selectedCategory !== 'all' || searchQuery !== '' || onlyUpcoming;

  const resetFilters = () => {
    setSelectedTerm('Tümü');
    setSelectedCategory('all');
    setSearchQuery('');
    setOnlyUpcoming(false);
  };

  const academicYearLabel = getCurrentAcademicYear();

  if (loading) {
    return <LoadingState message="Akademik Takvim Yükleniyor..." subtitle={`${academicYearLabel} öğretim yılı ve tatil verileri alınıyor`} />;
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6 max-w-5xl mx-auto pb-12"
    >
      {/* Top Navigation & Breadcrumbs */}
      <header className="border-b border-[#e6e2d6] dark:border-white/10 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-all border border-stone-200 dark:border-white/10 active:scale-95 cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-rose-600 dark:text-amber-400" />
            <span>Ana Sayfaya Dön</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              title="Akademik takvimi PDF, sade PNG görsel veya .ics olarak dışa aktarın"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 text-xs font-bold transition-all border border-stone-200 dark:border-white/10 shadow-xs cursor-pointer active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-rose-600 dark:text-amber-400" />
              <span>Dışa Aktar (PDF · PNG · .ics)</span>
            </button>

            <button
              onClick={() => navigate('/schedule')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ders & Sınav Programım →</span>
            </button>

            <button
              type="button"
              onClick={openSourceModal}
              title="Akademik Takvim Kaynağını Yönet"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-xs cursor-pointer active:scale-95 ${
                usingCustomSource
                  ? 'bg-teal-600/15 hover:bg-teal-600/25 text-teal-800 dark:text-teal-300 border-teal-600/35'
                  : 'bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-white/10'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Takvim Kaynağı</span>
              {usingCustomSource && (
                <span className="w-2 h-2 rounded-full bg-teal-600" />
              )}
            </button>

            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              title="Takvimi Yenile"
              className="p-1.5 rounded-xl text-stone-500 hover:text-stone-800 dark:text-white/70 dark:hover:text-white bg-stone-100 dark:bg-white/10 border border-stone-200 dark:border-white/10 hover:bg-stone-200 dark:hover:bg-white/15 transition-all shadow-xs cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-amber-500' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-stone-900 dark:text-white flex items-center gap-3 tracking-tight">
              <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shadow-xs">
                <CalendarDays className="w-6 h-6" strokeWidth={2} />
              </div>
              Akademik Takvim
            </h1>
            <p className="text-stone-600 dark:text-stone-300 text-xs sm:text-sm mt-1.5 font-medium">
              Kilis 7 Aralık Üniversitesi {academicYearLabel} Eğitim Öğretim Yılı Sınav, Kayıt ve Tatil Takvimi
            </p>
            {usingCustomSource && (
              <div className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-teal-600/12 border border-teal-600/25 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-xs sm:max-w-md">Özel Kaynak: {activeSourceUrl}</span>
                <button
                  type="button"
                  onClick={openSourceModal}
                  className="underline font-bold hover:text-teal-950 dark:hover:text-white cursor-pointer"
                >
                  Yönet
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* HERO BANNER: Current or Next Academic Milestone */}
      {heroEvent && (
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-50/90 via-[#fcfbf9] to-amber-100/30 dark:from-amber-950/20 dark:via-[#264653] dark:to-amber-900/10 p-4 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative items-center justify-center">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500 ring-2 ring-amber-500/30"></span>
              </span>
              <span className="text-[11px] font-black tracking-widest uppercase text-amber-900 dark:text-amber-300">
                {heroEvent.info.status === 'active' ? 'ŞU ANDA DEVAM EDEN SÜREÇ' : 'SIRADAKİ AKADEMİK SÜREÇ'}
              </span>
            </div>

            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              heroEvent.info.status === 'active'
                ? 'bg-amber-500/20 text-amber-950 dark:text-amber-200 border-amber-500/35'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
            }`}>
              {heroEvent.info.statusLabel}
            </span>
          </div>

          <h3 className="text-base sm:text-xl font-display font-extrabold text-stone-900 dark:text-white mb-4">
            {heroEvent.event.title}
          </h3>

          {/* DEDICATED START & END TIMELINE IN HERO */}
          {heroEvent.info.isRange && heroEvent.info.endFormatted ? (
            <div className="p-3.5 sm:p-4 rounded-xl bg-white/70 dark:bg-white/[0.04] border border-amber-500/25 mb-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 sm:gap-6 flex-wrap">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/40 block">
                      Başlangıç Tarihi
                    </span>
                    <span className="text-base font-extrabold text-stone-900 dark:text-white tabular-nums">
                      {heroEvent.info.startFormatted.dateStr}
                    </span>
                    <span className="text-xs font-semibold text-stone-500 dark:text-white/60 ml-1.5">
                      ({heroEvent.info.startFormatted.dayName})
                    </span>
                  </div>

                  <ArrowRight className="w-4 h-4 text-amber-600/70 dark:text-amber-400/70 shrink-0 hidden sm:inline" />

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/40 block">
                      Bitiş Tarihi
                    </span>
                    <span className="text-base font-extrabold text-stone-900 dark:text-white tabular-nums">
                      {heroEvent.info.endFormatted.dateStr}
                    </span>
                    <span className="text-xs font-semibold text-stone-500 dark:text-white/60 ml-1.5">
                      ({heroEvent.info.endFormatted.dayName})
                    </span>
                  </div>
                </div>

                <div className="text-left sm:text-right sm:ml-auto">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/40 block">
                    Süreç
                  </span>
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    {heroEvent.info.durationText}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-white/70 dark:bg-white/[0.04] border border-amber-500/25 flex items-center justify-between gap-3.5 mb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/40 block">
                  {heroEvent.info.isDeadline ? 'Son Gün / Teslim Tarihi' : 'Etkinlik Tarihi'}
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-white tabular-nums">
                    {heroEvent.info.startFormatted.dateStr}
                  </span>
                  <span className="text-xs font-semibold text-stone-500 dark:text-white/60">
                    ({heroEvent.info.startFormatted.dayName})
                  </span>
                </div>
              </div>

              {heroEvent.info.isDeadline && (
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/25">
                  Son Tarih
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-amber-500/20">
            <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-white/70">
              <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>
                {heroEvent.info.isRange ? `Toplam Süre: ${heroEvent.info.durationText}` : 'Tek Günlük Etkinlik'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={getGoogleCalendarUrl(heroEvent.event, heroEvent.info)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 text-stone-950 hover:bg-amber-400 text-xs font-bold shadow-xs transition-all active:scale-95"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Google Takvim'e Ekle</span>
              </a>
              <button
                onClick={() => downloadEventIcs(heroEvent.event, heroEvent.info)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-200/80 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 text-stone-800 dark:text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
                title=".ics Takvim Dosyasını İndir"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.ics</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEARCH AND FILTER BAR */}
      <div className="space-y-3 bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-xs">
        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Takvimde ara (örn: Vize, Final, Ders Kaydı, Ekle-Bırak, Bütünleme, Tatil, Muafiyet)..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-stone-100/90 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-white/40 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 transition-all font-medium"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Semester / Term Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <ListFilter className="w-4 h-4 text-stone-400 mr-1 shrink-0" />
          {terms.map((term) => {
            const count = term === 'Tümü' 
              ? events.length 
              : events.filter(e => (e.term || 'Diğer') === term).length;

            return (
              <button
                key={term}
                onClick={() => setSelectedTerm(term)}
                className={`whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  selectedTerm === term
                    ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-xs'
                    : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 hover:bg-stone-200 dark:hover:bg-white/10'
                }`}
              >
                {term}
                <span className={`ml-1.5 text-[10px] px-1.5 py-0.2 rounded-md ${
                  selectedTerm === term
                    ? 'bg-white/20 text-white dark:bg-stone-900/15 dark:text-stone-900'
                    : 'bg-stone-200/80 dark:bg-white/10 text-stone-500 dark:text-white/60'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category Buttons & Upcoming Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/60 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-white/70 hover:bg-stone-200 dark:hover:bg-white/10'
              }`}
            >
              Tüm Türler ({categoryCounts.all})
            </button>

            <button
              onClick={() => setSelectedCategory('exam')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === 'exam'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>Sınavlar ({categoryCounts.exam})</span>
            </button>

            <button
              onClick={() => setSelectedCategory('registration')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === 'registration'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20'
              }`}
            >
              <Bookmark className="w-3 h-3" />
              <span>Kayıt & Başvuru ({categoryCounts.registration})</span>
            </button>

            <button
              onClick={() => setSelectedCategory('other')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === 'other'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20'
              }`}
            >
              <GraduationCap className="w-3 h-3" />
              <span>Ders Dönemi ({categoryCounts.other})</span>
            </button>

            <button
              onClick={() => setSelectedCategory('holiday')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === 'holiday'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20'
              }`}
            >
              <Flag className="w-3 h-3" />
              <span>Resmi Tatiller ({categoryCounts.holiday})</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <Checkbox
              size="sm"
              accent="amber"
              checked={onlyUpcoming}
              onChange={setOnlyUpcoming}
              label="Sadece Aktif & Yaklaşanlar"
              labelClassName="text-xs text-stone-700 dark:text-stone-300"
            />

            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Filtreleri Temizle
              </button>
            )}
          </div>
        </div>
      </div>

      {/* FILTER RESULTS COUNTER & PAST TERMS CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-white/60 px-1">
        <div>
          Toplam <strong>{events.length}</strong> etkinlikten <strong>{filteredAnalyzedEvents.length}</strong> tanesi listeleniyor
          {selectedTerm !== 'Tümü' && (
            <span className="ml-2 font-semibold text-amber-600 dark:text-amber-400">
              • Dönem: {selectedTerm}
            </span>
          )}
        </div>

        {hasAnyPastTerms && (
          <button
            type="button"
            onClick={toggleAllPastTerms}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600 hover:text-stone-900 dark:text-white/70 dark:hover:text-white cursor-pointer hover:underline"
          >
            <History className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              {allPastTermsAreCollapsed ? 'Tüm Geçmiş Dönemleri Aç' : 'Tüm Geçmiş Dönemleri Kapat'}
            </span>
          </button>
        )}
      </div>

      {/* NO RESULTS VIEW */}
      {filteredAnalyzedEvents.length === 0 && (
        <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-dashed border-[#e6e2d6] dark:border-white/20 rounded-2xl p-8 sm:p-12 text-center space-y-3">
          <CalendarIcon className="w-10 h-10 text-stone-400 mx-auto" />
          <h3 className="text-base font-bold text-stone-900 dark:text-white">
            Aramanıza Uygun Etkinlik Bulunamadı
          </h3>
          <p className="text-xs text-stone-500 dark:text-white/60 max-w-md mx-auto">
            Farklı bir arama kelimesi deneyebilir veya tüm akademik takvimi görmek için filtreleri sıfırlayabilirsiniz.
          </p>
          <button
            onClick={resetFilters}
            className="px-4 py-2 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs shadow-xs hover:bg-amber-400 transition-all cursor-pointer"
          >
            Filtreleri Temizle
          </button>
        </div>
      )}

      {/* GROUPED CALENDAR EVENTS LIST WITH COLLAPSIBLE PAST PERIODS */}
      <div className="space-y-6">
        {orderedPresentTerms.filter(t => groupedEvents[t] && groupedEvents[t].length > 0).map((term) => {
          const termItems = groupedEvents[term];
          const summary = termSummaries[term];
          const isHolidayTerm = term === 'Resmi Tatiller';
          const isCollapsed = isTermCollapsed(term);

          // CASE 1: FULLY PAST PERIOD -> Render as Closed Collapsible Window by Default
          if (summary?.isFullyPast) {
            return (
              <section key={term} className="transition-all">
                <div className="bg-[#fcfbf9] dark:bg-[#1f3741] border border-stone-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:border-amber-400/40">
                  <button
                    type="button"
                    onClick={() => toggleTermCollapse(term)}
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group"
                    aria-expanded={!isCollapsed}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-white/5 text-stone-400 dark:text-white/40 shrink-0 group-hover:text-amber-600 transition-colors">
                        <History className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base sm:text-lg font-display font-extrabold text-stone-700 dark:text-stone-200 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                            {term}
                          </h2>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-stone-200/80 dark:bg-white/10 text-stone-500 dark:text-white/50">
                            Geçmiş Dönem • Tamamlandı
                          </span>
                        </div>
                        <p className="text-xs text-stone-400 dark:text-white/40 mt-0.5 truncate">
                          {summary.startDateStr} – {summary.endDateStr} • Toplam {summary.total} Etkinlik
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline text-xs font-bold text-stone-500 dark:text-white/60 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        {isCollapsed ? 'Detayları Gör' : 'Pencereyi Gizle'}
                      </span>
                      <div className="p-2 rounded-xl bg-stone-100 dark:bg-white/5 text-stone-500 dark:text-white/60 group-hover:bg-amber-500/15 group-hover:text-amber-600 transition-colors">
                        {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                      </div>
                    </div>
                  </button>

                  {/* Collapsible Content */}
                  <AnimatePresence>
                    {!isCollapsed && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="mt-4 pt-4 border-t border-stone-200/70 dark:border-white/10 space-y-4">
                          <div className="flex items-center justify-between text-xs text-stone-400 dark:text-white/40 px-1">
                            <span>Bu döneme ait tüm tarihler tamamlanmıştır.</span>
                            <button
                              type="button"
                              onClick={() => toggleTermCollapse(term)}
                              className="font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                            >
                              Pencereyi Kapat ↑
                            </button>
                          </div>
                          {termItems.map(({ event, info }) => (
                            <CalendarEventCard key={event.id} event={event} info={info} isPast={true} />
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>
            );
          }

          // CASE 2: ACTIVE OR UPCOMING PERIOD
          const activeAndUpcoming = termItems.filter(i => i.info.status !== 'past');
          const pastItems = termItems.filter(i => i.info.status === 'past');
          const isPastInTermOpen = expandedPastInActiveTerm[term] ?? false;

          return (
            <section key={term} className="space-y-4">
              {/* Term Header with Collapse toggle */}
              <div className="flex items-center justify-between border-b border-[#e6e2d6] dark:border-white/10 pb-2.5">
                <button
                  type="button"
                  onClick={() => toggleTermCollapse(term)}
                  className="flex items-center gap-2.5 text-left cursor-pointer group"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-amber-500/20"></span>
                  <h2 className="text-lg sm:text-xl font-display font-extrabold text-stone-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    {term}
                  </h2>
                  {summary?.hasActive && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/35 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                      Devam Eden Dönem
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-200/80 dark:bg-white/10 text-stone-600 dark:text-white/70">
                    {termItems.length} Etkinlik
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleTermCollapse(term)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title={isCollapsed ? 'Dönemi Genişlet' : 'Dönemi Daralt'}
                  >
                    {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* When term is open */}
              <AnimatePresence>
                {!isCollapsed && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4 overflow-hidden"
                  >
                    {/* 1. In-term Completed Events Collapsible Bar (Top of Term) */}
                    {pastItems.length > 0 && (
                      <div className="rounded-2xl border border-stone-200/80 dark:border-white/10 bg-stone-100/50 dark:bg-white/[0.03] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setExpandedPastInActiveTerm(prev => ({ ...prev, [term]: !prev[term] }))}
                          className="w-full flex items-center justify-between p-3.5 sm:p-4 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-200/50 dark:hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <History className="w-4 h-4 text-stone-400 shrink-0" />
                            <span className="truncate">
                              Bu Dönemde Tamamlanan Süreçler ({pastItems.length} Etkinlik)
                            </span>
                            <span className="text-[10px] text-stone-400 font-normal hidden md:inline">
                              • Kayıt, ekle-bırak ve tamamlanan sınavlar
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-bold shrink-0">
                            <span>{isPastInTermOpen ? 'Detayları Gizle' : 'Detayları Gör'}</span>
                            {isPastInTermOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </button>

                        {/* Sub-drawer items */}
                        <AnimatePresence>
                          {isPastInTermOpen && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.18 }}
                              className="p-3.5 sm:p-4 space-y-3.5 border-t border-stone-200/70 dark:border-white/10 bg-stone-100/40 dark:bg-black/10 overflow-hidden"
                            >
                              {pastItems.map(({ event, info }) => (
                                <CalendarEventCard key={event.id} event={event} info={info} isPast={true} />
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* 2. Active & Upcoming Events */}
                    {activeAndUpcoming.map(({ event, info }) => (
                      <CalendarEventCard key={event.id} event={event} info={info} isPast={false} />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}
      </div>

      {/* TAKVİM KAYNAĞI YÖNETİMİ MODALI */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {sourceModalOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Takvim Kaynağı Yönetimi"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setSourceModalOpen(false);
                }}
                className="fixed inset-0 z-[110] flex items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] bg-black/55 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: 0.18 }}
                  className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#fcfbf9] dark:bg-[#1f3741] border border-[#e6e2d6] dark:border-white/15 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5"
                >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#e6e2d6] dark:border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
                      Takvim Kaynağı Yönetimi
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-white/60">
                      Üniversite akademik takvim sayfası değiştiğinde yeni linke güvenle geçiş yapın.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSourceModalOpen(false)}
                  className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Active Source Box */}
              <div className="p-3.5 rounded-2xl bg-stone-100/80 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-white/50">
                    Şu An Kullanılan Kaynak
                  </span>
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                    usingCustomSource
                      ? 'bg-teal-600/15 text-teal-800 dark:text-teal-300 border-teal-600/30'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                  }`}>
                    {usingCustomSource ? 'Özel Kaynak' : 'Varsayılan Kaynak'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs text-stone-700 dark:text-stone-200 break-all font-mono">
                    {activeSourceUrl}
                  </code>
                  <a
                    href={activeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Kaynak Sayfayı Tarayıcıda Aç"
                    className="p-1.5 rounded-lg bg-white dark:bg-white/10 border border-stone-200 dark:border-white/10 text-stone-600 dark:text-white/80 hover:text-amber-600 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* URL Form */}
              <form onSubmit={handleTestAndApplySource} className="space-y-3">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200">
                  Yeni Akademik Takvim Sayfası Linki
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    inputMode="url"
                    value={sourceInputUrl}
                    onChange={(e) => setSourceInputUrl(e.target.value)}
                    placeholder="https://ogrenciisleri.kilis.edu.tr/tr/page/..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-xs sm:text-sm text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                  <button
                    type="submit"
                    disabled={testingSource || !sourceInputUrl.trim()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-stone-950 font-bold text-xs shadow-xs transition-all cursor-pointer shrink-0"
                  >
                    {testingSource ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Doğrulanıyor...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Test Et & Uygula</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="flex items-start gap-2 text-[11px] text-stone-500 dark:text-white/55">
                  <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <span>
                    Güvenlik gereği yalnızca resmi <strong className="text-stone-700 dark:text-white/80">kilis.edu.tr</strong> sayfaları kabul edilir. Mevcut çalışan takviminiz, yeni bağlantı doğrulanana kadar kesinlikle bozulmaz.
                  </span>
                </div>
              </form>

              {/* Feedback Banner */}
              {sourceFeedback && (
                <div className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                  sourceFeedback.type === 'success'
                    ? 'bg-teal-600/12 border-teal-600/30 text-teal-900 dark:text-teal-200'
                    : sourceFeedback.type === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                }`}>
                  <div className="flex items-start gap-2 font-bold">
                    {sourceFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{sourceFeedback.message}</span>
                  </div>
                  {sourceFeedback.terms && sourceFeedback.terms.length > 0 && (
                    <div className="text-[11px] opacity-90 pl-6">
                      Bulunan Dönemler: {sourceFeedback.terms.join(', ')}
                    </div>
                  )}
                  {sourceFeedback.sample && sourceFeedback.sample.length > 0 && (
                    <div className="pl-6 pt-1 space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 block">
                        Örnek Kayıtlar:
                      </span>
                      {sourceFeedback.sample.map((ev, idx) => (
                        <div key={idx} className="text-[11px] truncate opacity-90">
                          • {ev.date}{ev.endDate ? ` – ${ev.endDate}` : ''}: {ev.title}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Auto-Discovery Section */}
              <div className="pt-2 border-t border-[#e6e2d6] dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-xs font-extrabold text-stone-800 dark:text-white">
                      Otomatik Link Bulucu
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-white/55">
                      K7AÜ ve Öğrenci İşleri portallarındaki güncel Akademik Takvim linklerini tarar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDiscoverSources}
                    disabled={discoveringSources}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 border border-stone-200 dark:border-white/15 text-xs font-bold text-stone-700 dark:text-white cursor-pointer disabled:opacity-50"
                  >
                    {discoveringSources ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
                        <span>Taranıyor...</span>
                      </>
                    ) : (
                      <>
                        <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Güncel Linki Otomatik Bul</span>
                      </>
                    )}
                  </button>
                </div>

                {discoveredCandidates.length > 0 && (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {discoveredCandidates.map((cand) => (
                      <button
                        key={cand.url}
                        type="button"
                        onClick={() => {
                          setSourceInputUrl(cand.url);
                          setSourceFeedback(null);
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-white/[0.04] hover:bg-amber-50/70 dark:hover:bg-amber-500/10 border border-stone-200 dark:border-white/10 hover:border-amber-500/40 transition-all cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-stone-800 dark:text-white truncate">
                            {cand.title}
                          </span>
                          {cand.isDefault && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-200 dark:bg-white/10 text-stone-600 dark:text-white/70 shrink-0">
                              Varsayılan
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-stone-500 dark:text-white/55 font-mono truncate block mt-0.5">
                          {cand.url}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#e6e2d6] dark:border-white/10">
                {usingCustomSource ? (
                  <button
                    type="button"
                    onClick={handleResetToDefaultSource}
                    disabled={testingSource}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Varsayılana Sıfırla</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-stone-400 dark:text-white/40">
                    Varsayılan sistem aktif
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setSourceModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-200/80 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/15 text-stone-800 dark:text-white text-xs font-bold transition-all cursor-pointer"
                >
                  Kapat
                </button>
              </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* DIŞA AKTARIM MODALI (PDF, PNG & .ics) */}
      <CalendarExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        allEvents={events}
        filteredEvents={filteredAnalyzedEvents.map((item) => item.event)}
        hasActiveFilters={hasActiveFilters}
        terms={orderedPresentTerms}
        academicYearLabel={academicYearLabel}
        activeSourceUrl={activeSourceUrl}
      />
    </motion.div>
  );
}
