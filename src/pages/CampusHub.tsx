import { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import AdaptiveIcon, {
  Layers,
  ArrowLeft,
  SlidersHorizontal,
} from '../components/icons/AdaptiveIcon';
import {
  CAMPUS_SERVICES_CHANGED_EVENT,
  CAMPUS_SERVICES_STORAGE_KEY,
  CampusServiceConfig,
  getCampusServicesConfigs,
} from '../lib/campusServicesStorage';
import { AUTHENTIC_FORMS_DATA } from '../data/formsData';
import { ACADEMIC_STAFF_DATA } from '../data/staffData';
import {
  getEvents,
  getForms,
  getStaff,
  getTransportInfo,
  getLibraryInfo,
  getSportsInfo,
  getHotelInfo,
  getCampusMapLocations,
  FALLBACK_EVENTS,
  FALLBACK_TRANSPORT,
  FALLBACK_LIBRARY,
  FALLBACK_SPORTS,
  FALLBACK_HOTEL,
  FALLBACK_CAMPUS_MAP
} from '../mockData';
import { AcademicStaffMember, CampusEvent, CampusForm, CampusBuilding } from '../types';
import LoadingState from '../components/LoadingState';
import DetailModal, { DetailModalItem } from '../components/DetailModal';
import HorizontalScrollWrapper from '../components/HorizontalScrollWrapper';
import CampusOverviewTab from '../components/campus/CampusOverviewTab';
import StaffProfileModal from '../components/campus/StaffProfileModal';
import SportsScheduleModal from '../components/campus/SportsScheduleModal';
import { CampusTabKey, SportsSchedulePreview } from '../components/campus/types';

const PhoneDirectoryView = lazy(() => import('../components/PhoneDirectoryView'));
const StaffDirectoryTab = lazy(() => import('../components/campus/StaffDirectoryTab'));
const EventsTab = lazy(() => import('../components/campus/EventsTab'));
const TransportTab = lazy(() => import('../components/campus/TransportTab'));
const FormsTab = lazy(() => import('../components/campus/FormsTab'));
const LibraryTab = lazy(() => import('../components/campus/LibraryTab'));
const SportsTab = lazy(() => import('../components/campus/SportsTab'));
const HotelTab = lazy(() => import('../components/campus/HotelTab'));
const CampusMapTab = lazy(() => import('../components/campus/CampusMapTab'));

export default function CampusHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const getTabFromLocation = (): CampusTabKey => {
    const path = location.pathname.replace(/^\//, '');
    if (path === 'phonebook' || path === 'telefon-rehberi') return 'phonebook';
    if (path === 'directory') return 'directory';
    if (path === 'events') return 'events';
    if (path === 'transport') return 'transport';
    if (path === 'forms') return 'forms';
    if (path === 'library') return 'library';
    if (path === 'sports') return 'sports';
    if (path === 'hotel') return 'hotel';
    if (path === 'campus-map') return 'map';
    const rawTab = searchParams.get('tab');
    const validTabs: CampusTabKey[] = [
      'all',
      'phonebook',
      'directory',
      'events',
      'transport',
      'forms',
      'library',
      'sports',
      'hotel',
      'map',
    ];
    return rawTab && validTabs.includes(rawTab as CampusTabKey) ? (rawTab as CampusTabKey) : 'all';
  };

  const [activeTab, setActiveTab] = useState<CampusTabKey>(getTabFromLocation());
  const [campusServices, setCampusServices] = useState<CampusServiceConfig[]>(() =>
    getCampusServicesConfigs()
  );

  useEffect(() => {
    const syncServices = () => {
      setCampusServices(getCampusServicesConfigs());
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === CAMPUS_SERVICES_STORAGE_KEY) {
        syncServices();
      }
    };
    window.addEventListener(CAMPUS_SERVICES_CHANGED_EVENT, syncServices);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(CAMPUS_SERVICES_CHANGED_EVENT, syncServices);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Instant fallback-backed states so screen is never blank!
  const [events, setEvents] = useState<CampusEvent[]>(FALLBACK_EVENTS);
  const [forms, setForms] = useState<CampusForm[]>(AUTHENTIC_FORMS_DATA);
  const [staffList, setStaffList] = useState<AcademicStaffMember[]>(ACADEMIC_STAFF_DATA);
  const [transport, setTransport] = useState<any>(FALLBACK_TRANSPORT);
  const [library, setLibrary] = useState<any>(FALLBACK_LIBRARY);
  const [sports, setSports] = useState<any>(FALLBACK_SPORTS);
  const [hotel, setHotel] = useState<any>(FALLBACK_HOTEL);
  const [mapLocations, setMapLocations] = useState<CampusBuilding[]>(FALLBACK_CAMPUS_MAP);

  // Modals
  const [selectedStaffPhoto, setSelectedStaffPhoto] = useState<AcademicStaffMember | null>(null);
  const [selectedSportsSchedule, setSelectedSportsSchedule] = useState<SportsSchedulePreview | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<DetailModalItem | null>(null);

  useEffect(() => {
    setActiveTab(getTabFromLocation());
  }, [location.pathname, searchParams]);

  const handleTabChange = (tab: CampusTabKey) => {
    setActiveTab(tab);
    if (location.pathname !== '/campus') {
      navigate(tab === 'all' ? '/campus' : `/campus?tab=${tab}`, { replace: true });
    } else {
      setSearchParams(tab === 'all' ? {} : { tab }, { replace: true });
    }
  };

  // Synchronize global header back button with CampusHub internal sub-menus & modals
  useEffect(() => {
    const handleHeaderBack = (e: Event) => {
      if (selectedStaffPhoto) {
        e.preventDefault();
        setSelectedStaffPhoto(null);
      } else if (selectedSportsSchedule) {
        e.preventDefault();
        setSelectedSportsSchedule(null);
      } else if (selectedDetail) {
        e.preventDefault();
        setSelectedDetail(null);
      } else if (activeTab !== 'all') {
        e.preventDefault();
        handleTabChange('all');
      }
    };

    window.addEventListener('k7_header_back', handleHeaderBack);
    return () => window.removeEventListener('k7_header_back', handleHeaderBack);
  }, [selectedStaffPhoto, selectedSportsSchedule, selectedDetail, activeTab]);

  useEffect(() => {
    let isMounted = true;
    async function loadAllData() {
      try {
        const [ev, fm, tr, lib, sp, ht, ml, st] = await Promise.all([
          getEvents(),
          getForms(),
          getTransportInfo(),
          getLibraryInfo(),
          getSportsInfo(),
          getHotelInfo(),
          getCampusMapLocations(),
          getStaff()
        ]);

        if (!isMounted) return;
        if (ev && ev.length > 0) setEvents(ev);
        const REQUIRED_FAC = ['fen', 'gsf', 'iibf', 'ilahiyat', 'iletisim', 'itbf', 'egitim', 'mmf', 'spor', 'ubf', 'sbf', 'ziraat'];
        if (fm && Array.isArray(fm) && REQUIRED_FAC.every((fac) => fm.some((item) => item && item.faculty === fac))) {
          setForms(fm);
        } else {
          setForms(AUTHENTIC_FORMS_DATA);
        }
        if (st && Array.isArray(st) && st.length >= ACADEMIC_STAFF_DATA.length) {
          setStaffList(st);
        } else {
          setStaffList(ACADEMIC_STAFF_DATA);
        }
        if (tr && tr.cityRoutes) setTransport(tr);
        if (lib && lib.name) setLibrary(lib);
        if (sp && sp.facilities) setSports(sp);
        if (ht && ht.name) setHotel(ht);
        if (ml && ml.length > 0) setMapLocations(ml);
      } catch (err) {
        console.warn('Campus hub background sync notice:', err);
      }
    }
    loadAllData();
    return () => {
      isMounted = false;
    };
  }, []);

  const tabs = useMemo(() => {
    const orderedVisibleTabs = campusServices
      .filter((s): s is CampusServiceConfig & { tabKey: Exclude<CampusTabKey, 'all'> } =>
        Boolean(s.visible && s.tabKey)
      )
      .map((s) => ({
        key: s.tabKey as CampusTabKey,
        label: s.tabLabel,
        iconName: s.iconName,
        color: s.tabColorClass,
      }));

    return [
      {
        key: 'all' as CampusTabKey,
        label: 'Genel Bakış',
        iconName: 'Compass',
        color: 'text-stone-700 dark:text-stone-300',
      },
      ...orderedVisibleTabs,
    ];
  }, [campusServices]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      className="space-y-6 max-w-6xl mx-auto pb-10"
    >
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          onClick={() => {
            if (activeTab !== 'all') {
              handleTabChange('all');
            } else {
              navigate('/');
            }
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-all border border-stone-200 dark:border-white/10 active:scale-95 cursor-pointer shadow-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-rose-600 dark:text-amber-400" />
          <span>{activeTab !== 'all' ? 'Tüm Kampüs Menüsüne Dön' : 'Geri Ana Sayfaya Dön'}</span>
        </button>

        <div className="flex items-center gap-2.5">
          {activeTab !== 'all' ? (
            <>
              <button
                onClick={() => handleTabChange('all')}
                className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold cursor-pointer"
              >
                Tüm Kategoriler
              </button>
              <span className="text-stone-300 dark:text-white/20">•</span>
              <button
                onClick={() => navigate('/')}
                className="text-xs text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-white font-medium cursor-pointer"
              >
                Ana Sayfa
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('k7_open_settings', { detail: { tab: 'campus_services' } })
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#fcfbf9] dark:bg-[#264653] hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-all border border-[#e6e2d6] dark:border-white/10 active:scale-95 cursor-pointer shadow-2xs whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--brand-fg)]" />
              <span>Sıralamayı Düzenle</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#1d3540] via-[#264653] to-[#2a9d8f] rounded-2xl p-5 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold uppercase tracking-wider backdrop-blur-md mb-3 text-amber-200">
            <Layers className="w-3.5 h-3.5 text-amber-300" />
            <span>Dijital Kampüs Servisleri</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight">
            Kampüs Hizmetleri & Rehber
          </h1>
          <p className="text-white/80 text-sm sm:text-base mt-2 leading-relaxed">
            Hoca ve personel rehberi, etkinlikler, kampüs dolmuş saatleri, kütüphane, resmi dilekçeler ve yerleşke haritaları tek ekranda.
          </p>
        </div>
      </div>

      {/* Horizontal Scrollable Tabs */}
      <HorizontalScrollWrapper>
        {tabs.map((t) => {
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => handleTabChange(t.key)}
              className={`shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs sm:text-sm transition-all duration-200 active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-600/25 font-semibold'
                  : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-600 dark:text-white/70 hover:bg-stone-100 dark:hover:bg-white/10 border border-[#e6e2d6] dark:border-white/10'
              }`}
            >
              <AdaptiveIcon name={t.iconName} className="w-4 h-4" strokeWidth={1.75} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </HorizontalScrollWrapper>

      {/* TAB CONTENT */}
      <Suspense fallback={<LoadingState message="Bölüm yükleniyor..." minHeight="min-h-[220px]" />}>
        <AnimatePresence mode="wait">
          {activeTab === 'all' && (
            <CampusOverviewTab
              services={campusServices}
              onSelectTab={handleTabChange}
              onNavigateSchedule={() => navigate('/schedule')}
              onNavigateRoute={(path) => navigate(path)}
            />
          )}

          {activeTab === 'phonebook' && (
            <motion.div
              key="phonebook"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-5"
            >
              <PhoneDirectoryView />
            </motion.div>
          )}

          {activeTab === 'directory' && (
            <StaffDirectoryTab
              staffList={staffList}
              setStaffList={setStaffList}
              onSelectStaffPhoto={setSelectedStaffPhoto}
            />
          )}

          {activeTab === 'events' && (
            <EventsTab events={events} onSelectDetail={setSelectedDetail} />
          )}

          {activeTab === 'transport' && <TransportTab transport={transport} />}

          {activeTab === 'forms' && <FormsTab forms={forms} />}

          {activeTab === 'library' && <LibraryTab library={library} />}

          {activeTab === 'sports' && (
            <SportsTab sports={sports} onSelectSchedule={setSelectedSportsSchedule} />
          )}

          {activeTab === 'hotel' && <HotelTab hotel={hotel} />}

          {activeTab === 'map' && <CampusMapTab mapLocations={mapLocations} />}
        </AnimatePresence>
      </Suspense>

      {/* Modals */}
      <DetailModal
        isOpen={!!selectedDetail}
        onClose={() => setSelectedDetail(null)}
        item={selectedDetail}
        url={selectedDetail?.url || ''}
        title={selectedDetail?.title || ''}
      />

      <StaffProfileModal
        staff={selectedStaffPhoto}
        staffList={staffList}
        onClose={() => setSelectedStaffPhoto(null)}
      />

      <SportsScheduleModal
        schedule={selectedSportsSchedule}
        onClose={() => setSelectedSportsSchedule(null)}
      />
    </motion.div>
  );
}
