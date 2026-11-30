import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import {
  Users,
  RefreshCw,
  X,
  Search,
  Building2,
  School,
  Filter,
  ExternalLink,
  ChevronRight,
  Maximize2,
  Mail,
  Copy,
  GraduationCap,
  BookOpen,
  Music,
  Landmark,
  Compass
} from '../icons/AdaptiveIcon';
import { STAFF_FACULTIES_LIST } from '../../data/staffData';
import { syncStaff, getStoredWithTTL, CACHE_TTL, formatStaffSyncDate } from '../../mockData';
import { AcademicStaffMember, StaffUnitCategory } from '../../types';
import HorizontalScrollWrapper from '../HorizontalScrollWrapper';
import CustomSelectPicker, { SelectOption } from '../CustomSelectPicker';

interface StaffDirectoryTabProps {
  staffList: AcademicStaffMember[];
  setStaffList: React.Dispatch<React.SetStateAction<AcademicStaffMember[]>>;
  onSelectStaffPhoto: (staff: AcademicStaffMember) => void;
}

const getUnitCategoryMeta = (cat?: StaffUnitCategory) => {
  switch (cat) {
    case 'fakulte':
      return { label: 'Fakülte', shortLabel: 'Fakülte', badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20' };
    case 'enstitu':
      return { label: 'Enstitü', shortLabel: 'Enstitü', badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20' };
    case 'yuksekokul':
      return { label: 'Yüksekokul', shortLabel: 'Yüksekokul', badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20' };
    case 'myo':
      return { label: 'Meslek Yüksekokulu', shortLabel: 'MYO', badgeClass: 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/20' };
    case 'konservatuvar':
      return { label: 'Konservatuvar', shortLabel: 'Konservatuvar', badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20' };
    case 'daire':
      return { label: 'Daire Başkanlığı', shortLabel: 'Daire Bşk.', badgeClass: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20' };
    case 'koordinatorluk':
      return { label: 'Koordinatörlük', shortLabel: 'Koordinatörlük', badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20' };
    default:
      return { label: 'Birim', shortLabel: 'Birim', badgeClass: 'bg-stone-500/10 text-stone-700 dark:text-stone-300 border-stone-500/20' };
  }
};

const getUnitIcon = (cat?: StaffUnitCategory) => {
  switch (cat) {
    case 'fakulte':
      return GraduationCap;
    case 'enstitu':
      return BookOpen;
    case 'yuksekokul':
      return School;
    case 'myo':
      return Building2;
    case 'konservatuvar':
      return Music;
    case 'daire':
      return Landmark;
    case 'koordinatorluk':
      return Compass;
    default:
      return School;
  }
};

export default function StaffDirectoryTab({
  staffList,
  setStaffList,
  onSelectStaffPhoto
}: StaffDirectoryTabProps) {
  const [selectedStaffCategory, setSelectedStaffCategory] = useState<StaffUnitCategory>('all');
  const [selectedStaffFaculty, setSelectedStaffFaculty] = useState<string>('');
  const [selectedStaffDepartment, setSelectedStaffDepartment] = useState<string>('Tümü');
  const [staffSearch, setStaffSearch] = useState<string>('');

  const [isSyncingStaff, setIsSyncingStaff] = useState(false);
  const [staffSyncSuccessMsg, setStaffSyncSuccessMsg] = useState<string | null>(null);
  const [staffLastSyncTime, setStaffLastSyncTime] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('k7_staff_last_sync_all');
      if (saved) return parseInt(saved, 10);
    }
    return Date.now() - 3600000;
  });

  const activeStaffFacultyConfig = useMemo(() => {
    if (!selectedStaffFaculty) return null;
    return STAFF_FACULTIES_LIST.find((f) => f.id === selectedStaffFaculty) || null;
  }, [selectedStaffFaculty]);

  const visibleStaffUnits = useMemo(() => {
    const list = STAFF_FACULTIES_LIST.filter((fac) => fac.id !== 'all');
    if (selectedStaffCategory === 'all') {
      return list;
    }
    return list.filter((fac) => fac.category === selectedStaffCategory);
  }, [selectedStaffCategory]);

  const groupedUnits = useMemo(() => {
    const list = STAFF_FACULTIES_LIST.filter((f) => f.id !== 'all');
    return [
      { key: 'fakulte' as StaffUnitCategory, label: 'Fakülteler', icon: GraduationCap, items: list.filter((f) => f.category === 'fakulte') },
      { key: 'enstitu' as StaffUnitCategory, label: 'Enstitü', icon: BookOpen, items: list.filter((f) => f.category === 'enstitu') },
      { key: 'yuksekokul' as StaffUnitCategory, label: 'Yüksekokul', icon: School, items: list.filter((f) => f.category === 'yuksekokul') },
      { key: 'myo' as StaffUnitCategory, label: 'Meslek Yüksekokulları (MYO)', icon: Building2, items: list.filter((f) => f.category === 'myo') },
      { key: 'konservatuvar' as StaffUnitCategory, label: 'Konservatuvar', icon: Music, items: list.filter((f) => f.category === 'konservatuvar') },
      { key: 'daire' as StaffUnitCategory, label: 'Daire Başkanlıkları', icon: Landmark, items: list.filter((f) => f.category === 'daire') },
      { key: 'koordinatorluk' as StaffUnitCategory, label: 'Koordinatörlükler & Merkezler', icon: Compass, items: list.filter((f) => f.category === 'koordinatorluk') }
    ];
  }, []);

  const availableStaffDepartments = useMemo(() => {
    if (!selectedStaffFaculty) {
      return ['Tümü'];
    }
    if (
      activeStaffFacultyConfig &&
      Array.isArray(activeStaffFacultyConfig.departments) &&
      activeStaffFacultyConfig.departments.length > 0
    ) {
      return activeStaffFacultyConfig.departments;
    }
    const depts = Array.from(
      new Set(
        staffList
          .filter((s) => s.facultyId === selectedStaffFaculty)
          .map((s) => s.department)
          .filter(Boolean)
      )
    );
    return ['Tümü', ...depts];
  }, [selectedStaffFaculty, activeStaffFacultyConfig, staffList]);

  const staffFacultySelectOptions: SelectOption[] = useMemo(() => {
    const opts: SelectOption[] = [];
    groupedUnits.forEach((group) => {
      const filteredItems =
        selectedStaffCategory === 'all'
          ? group.items
          : group.items.filter((i) => i.category === selectedStaffCategory);

      filteredItems.forEach((u) => {
        opts.push({
          value: u.id,
          label: u.name
        });
      });
    });
    return opts;
  }, [groupedUnits, selectedStaffCategory]);

  const staffDepartmentSelectOptions: SelectOption[] = useMemo(() => {
    if (!selectedStaffFaculty) return [];

    const opts: SelectOption[] = [
      {
        value: 'Tümü',
        label: `Tüm Bölümler (${activeStaffFacultyConfig?.shortName || ''})`
      }
    ];

    availableStaffDepartments
      .filter((d) => d !== 'Tümü')
      .forEach((dept) => {
        opts.push({
          value: dept,
          label: dept
        });
      });

    return opts;
  }, [selectedStaffFaculty, activeStaffFacultyConfig, availableStaffDepartments]);

  const filteredStaff = useMemo(() => {
    if (!selectedStaffFaculty && !staffSearch.trim()) {
      return [];
    }

    return staffList.filter((s) => {
      if (selectedStaffFaculty && s.facultyId !== selectedStaffFaculty) return false;

      if (!selectedStaffFaculty && selectedStaffCategory !== 'all') {
        if (s.unitCategory !== selectedStaffCategory) return false;
      }

      if (selectedStaffFaculty && selectedStaffDepartment !== 'Tümü' && s.department !== selectedStaffDepartment) {
        return false;
      }

      if (staffSearch.trim()) {
        const q = staffSearch.toLowerCase().trim();
        const matchName = (s.fullName || s.name || '').toLowerCase().includes(q);
        const matchRole = (s.role || '').toLowerCase().includes(q);
        const matchDep = (s.department || '').toLowerCase().includes(q);
        const matchFac = (s.facultyName || '').toLowerCase().includes(q);
        const matchMail = (s.email || '').toLowerCase().includes(q);
        const matchTitle = (s.title || '').toLowerCase().includes(q);
        if (!matchName && !matchRole && !matchDep && !matchFac && !matchMail && !matchTitle) return false;
      }

      return true;
    });
  }, [staffList, selectedStaffCategory, selectedStaffFaculty, selectedStaffDepartment, staffSearch]);

  const handleStaffCategoryChange = (cat: StaffUnitCategory) => {
    setSelectedStaffCategory(cat);
    if (selectedStaffFaculty) {
      const current = STAFF_FACULTIES_LIST.find((f) => f.id === selectedStaffFaculty);
      if (cat !== 'all' && current && current.category !== cat) {
        setSelectedStaffFaculty('');
        setSelectedStaffDepartment('Tümü');
      }
    }
  };

  const handleStaffFacultyChange = async (facId: string) => {
    setSelectedStaffFaculty(facId);
    setSelectedStaffDepartment('Tümü');
    if (facId) {
      const target = STAFF_FACULTIES_LIST.find((f) => f.id === facId);
      if (target && selectedStaffCategory !== 'all' && target.category !== selectedStaffCategory) {
        setSelectedStaffCategory(target.category);
      }

      const cached = getStoredWithTTL<AcademicStaffMember[]>(`k7_cached_staff_${facId}`, CACHE_TTL.STAFF, []);
      if (cached.isFresh && cached.data && cached.data.length > 0) {
        setStaffList((prev) => {
          const others = prev.filter((s) => s.facultyId.toLowerCase() !== facId.toLowerCase());
          return [...others, ...cached.data];
        });
        const savedSync = localStorage.getItem('k7_staff_last_sync_' + facId);
        if (savedSync) setStaffLastSyncTime(Number(savedSync));
        return;
      }

      try {
        setIsSyncingStaff(true);
        const result = await syncStaff(facId, false);
        if (result && result.success && result.data && result.data.length > 0) {
          setStaffList((prev) => {
            const others = prev.filter((s) => s.facultyId.toLowerCase() !== facId.toLowerCase());
            return [...others, ...result.data!];
          });
          const now = result.lastSyncTime || Date.now();
          setStaffLastSyncTime(now);
        }
      } catch (err) {
        console.warn('Live staff sync failed:', err);
      } finally {
        setIsSyncingStaff(false);
      }
    }
  };

  const handleSyncStaff = async () => {
    if (isSyncingStaff) return;
    setIsSyncingStaff(true);
    setStaffSyncSuccessMsg(null);
    try {
      let facId = selectedStaffFaculty;
      if (!facId && filteredStaff.length > 0 && filteredStaff.length <= 15) {
        facId = filteredStaff[0].facultyId;
      }
      if (!facId) {
        facId = 'all';
      }
      const result = await syncStaff(facId, true);
      if (result && result.success && result.data && result.data.length > 0) {
        if (facId === 'all') {
          setStaffList(result.data);
        } else {
          setStaffList((prev) => {
            const others = prev.filter((s) => s.facultyId.toLowerCase() !== facId.toLowerCase());
            return [...others, ...result.data!];
          });
        }
        const now = result.lastSyncTime || Date.now();
        setStaffLastSyncTime(now);
        setStaffSyncSuccessMsg(`${result.count} personel güncellendi.`);
        setTimeout(() => setStaffSyncSuccessMsg(null), 4000);
      } else {
        setStaffSyncSuccessMsg('Kadro güncel.');
        setTimeout(() => setStaffSyncSuccessMsg(null), 3000);
      }
    } catch (err) {
      console.warn('Sync failed:', err);
      setStaffSyncSuccessMsg('Bağlantı hatası.');
      setTimeout(() => setStaffSyncSuccessMsg(null), 3000);
    } finally {
      setIsSyncingStaff(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} kopyalandı: ${text}`, { duration: 3000 });
  };

  return (
    <motion.div
      key="directory"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-5"
    >
      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="font-display font-bold text-lg sm:text-xl text-stone-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              Üniversite Personel Rehberi
            </h3>
            <p className="text-xs text-stone-500 dark:text-white/60 mt-0.5">
              Fakülteler, Enstitü, Yüksekokul, Meslek Yüksekokulları, Konservatuvar ve Koordinatörlük personeli
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs flex-wrap">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-white/5 border border-stone-200/90 dark:border-white/10 text-[11px] text-stone-600 dark:text-stone-300 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
              <span className="text-stone-400 dark:text-white/40">Son Senkron:</span>
              <span className="font-medium text-stone-700 dark:text-stone-200">
                {formatStaffSyncDate(staffLastSyncTime)}
              </span>
              <button
                onClick={handleSyncStaff}
                disabled={isSyncingStaff}
                type="button"
                title={
                  activeStaffFacultyConfig
                    ? `${activeStaffFacultyConfig.shortName} kadrosunu resmi siteden canlı güncelle`
                    : 'Kadro bilgilerini resmi siteden canlı güncelle'
                }
                className="ml-1 pl-1.5 border-l border-stone-200 dark:border-white/10 text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 font-semibold flex items-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingStaff ? 'animate-spin' : ''}`} />
                <span>{isSyncingStaff ? 'Güncelleniyor...' : 'Güncelle'}</span>
              </button>
            </div>

            {staffSyncSuccessMsg && (
              <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2.5 py-0.5 rounded-lg border border-amber-500/25">
                ✓ {staffSyncSuccessMsg}
              </span>
            )}

            {selectedStaffFaculty || staffSearch.trim() ? (
              <>
                <span className="px-3 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold border border-amber-500/20">
                  {filteredStaff.length} Personel Listeleniyor
                </span>
                <button
                  onClick={() => {
                    setStaffSearch('');
                    setSelectedStaffCategory('all');
                    setSelectedStaffFaculty('');
                    setSelectedStaffDepartment('Tümü');
                  }}
                  className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Filtreleri Temizle
                </button>
              </>
            ) : (
              <span className="px-3 py-1 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300 font-medium border border-stone-200/80 dark:border-white/10">
                {staffList.length} Personel &bull; {visibleStaffUnits.length} Birim
              </span>
            )}
          </div>
        </div>

        <div className="relative">
          <input
            type="text"
            placeholder="Personel adı, akademik unvan (Prof, Doç, Dr), uzmanlık, bölüm veya e-posta ile ara..."
            value={staffSearch}
            onChange={(e) => setStaffSearch(e.target.value)}
            className="w-full pl-11 pr-10 py-3.5 bg-white dark:bg-[#1a2e35] border border-stone-300 dark:border-white/10 rounded-xl text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none text-stone-900 dark:text-white placeholder:text-stone-400 transition-all shadow-sm"
          />
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-600 dark:text-amber-400" />
          {staffSearch && (
            <button
              onClick={() => setStaffSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-600 dark:hover:text-white rounded transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-stone-600 dark:text-stone-300 uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Birim Türü
            </span>
            {selectedStaffCategory !== 'all' && (
              <button
                onClick={() => handleStaffCategoryChange('all')}
                className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold cursor-pointer"
              >
                Tüm Birimleri Göster
              </button>
            )}
          </div>

          <HorizontalScrollWrapper>
            {[
              { key: 'all' as StaffUnitCategory, label: 'Tüm Birimler', count: STAFF_FACULTIES_LIST.filter((f) => f.id !== 'all').length },
              { key: 'fakulte' as StaffUnitCategory, label: 'Fakülteler', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'fakulte').length },
              { key: 'enstitu' as StaffUnitCategory, label: 'Enstitü', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'enstitu').length },
              { key: 'yuksekokul' as StaffUnitCategory, label: 'Yüksekokul', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'yuksekokul').length },
              { key: 'myo' as StaffUnitCategory, label: 'Meslek Yüksekokulları', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'myo').length },
              { key: 'konservatuvar' as StaffUnitCategory, label: 'Konservatuvar', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'konservatuvar').length },
              { key: 'daire' as StaffUnitCategory, label: 'Daire Başkanlıkları', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'daire').length },
              { key: 'koordinatorluk' as StaffUnitCategory, label: 'Koordinatörlükler', count: STAFF_FACULTIES_LIST.filter((s) => s.category === 'koordinatorluk').length }
            ].map((cat) => {
              const isCatActive = selectedStaffCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleStaffCategoryChange(cat.key)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 border cursor-pointer ${
                    isCatActive
                      ? 'bg-[#8a2a43] text-white border-[#8a2a43] shadow-sm ring-1 ring-[#8a2a43]/20'
                      : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-white/70 hover:bg-stone-50 dark:hover:bg-white/10'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isCatActive ? 'bg-white/20 text-white' : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/60'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </HorizontalScrollWrapper>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <School className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Fakülte / Birim Seçimi</span>
              </label>
              {selectedStaffFaculty && (
                <button
                  type="button"
                  onClick={() => handleStaffFacultyChange('')}
                  className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Seçimi Temizle
                </button>
              )}
            </div>
            <CustomSelectPicker
              title="Fakülte / Birim Seçimi"
              options={staffFacultySelectOptions}
              value={selectedStaffFaculty}
              onChange={(facId) => handleStaffFacultyChange(facId)}
              placeholder={`-- Lütfen Fakülte veya Birim Seçiniz (${visibleStaffUnits.length} Birim) --`}
              clearable={!!selectedStaffFaculty}
              onClear={() => handleStaffFacultyChange('')}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Bölüm / Anabilim Dalı</span>
              </label>
              {selectedStaffDepartment !== 'Tümü' && (
                <button
                  type="button"
                  onClick={() => setSelectedStaffDepartment('Tümü')}
                  className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  Tüm Bölümler
                </button>
              )}
            </div>
            <CustomSelectPicker
              title="Bölüm / Anabilim Dalı Seçimi"
              disabled={!selectedStaffFaculty}
              options={staffDepartmentSelectOptions}
              value={selectedStaffDepartment}
              onChange={(dept) => setSelectedStaffDepartment(dept)}
              placeholder={!selectedStaffFaculty ? '-- Önce Bir Fakülte veya Birim Seçiniz --' : 'Tüm Bölümler'}
            />
          </div>
        </div>

        {selectedStaffFaculty && availableStaffDepartments.length > 1 && (
          <div className="space-y-1.5 pt-2 border-t border-stone-200/60 dark:border-white/10">
            <span className="text-[11px] font-semibold text-stone-500 dark:text-white/60">
              Hızlı Bölüm Seçimi ({activeStaffFacultyConfig?.shortName}):
            </span>
            <HorizontalScrollWrapper>
              {availableStaffDepartments.map((dept) => {
                const isDeptActive = selectedStaffDepartment === dept;
                const deptCount =
                  dept === 'Tümü'
                    ? staffList.filter((s) => s.facultyId === selectedStaffFaculty).length
                    : staffList.filter((s) => s.facultyId === selectedStaffFaculty && s.department === dept).length;

                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setSelectedStaffDepartment(dept)}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                      isDeptActive
                        ? 'bg-[#8a2a43] text-white shadow-sm ring-1 ring-[#8a2a43]/30'
                        : 'bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/70 hover:bg-stone-200 dark:hover:bg-white/15'
                    }`}
                  >
                    <span>{dept}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isDeptActive ? 'bg-white/20 text-white' : 'bg-stone-200 dark:bg-white/15 text-stone-600 dark:text-white/60'
                      }`}
                    >
                      {deptCount}
                    </span>
                  </button>
                );
              })}
            </HorizontalScrollWrapper>
          </div>
        )}

        {activeStaffFacultyConfig && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2">
              <School className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <span className="font-bold text-amber-900 dark:text-amber-300">{activeStaffFacultyConfig.name}</span>
                {selectedStaffDepartment !== 'Tümü' && (
                  <span className="text-amber-700 dark:text-amber-400 ml-1.5 font-semibold">/ {selectedStaffDepartment}</span>
                )}
                <span className="text-stone-500 dark:text-white/60 ml-1.5">({filteredStaff.length} personel)</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap">
              {activeStaffFacultyConfig.sourceUrl && (
                <a
                  href={activeStaffFacultyConfig.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-[#8a2a43] hover:bg-[#722237] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 shadow-sm shadow-[#8a2a43]/20"
                >
                  <span>Resmi Personel Sayfası</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {!selectedStaffFaculty && !staffSearch.trim() ? (
        <div className="space-y-4">
          <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-6 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-sm">
              <School className="w-6 h-6" />
            </div>
            <h4 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white">
              Personel Listesini Görüntülemek İçin Birim Seçiniz
            </h4>
            <p className="text-xs text-stone-500 dark:text-white/60 max-w-xl mx-auto leading-relaxed">
              Yukarıdaki açılır menüden fakülte/birim seçimi yapabilir veya aşağıdaki birim kartlarından birine tıklayarak ilgili akademik ve idari personele ulaşabilirsiniz.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleStaffUnits.map((u) => {
              const uStaff = staffList.filter((s) => s.facultyId === u.id);
              const UnitIcon = getUnitIcon(u.category);
              const catMeta = getUnitCategoryMeta(u.category);

              return (
                <div
                  key={u.id}
                  onClick={() => handleStaffFacultyChange(u.id)}
                  className="group cursor-pointer bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 hover:border-amber-500/50 hover:shadow-md transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <UnitIcon className="w-5 h-5" />
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${catMeta.badgeClass}`}>
                        {catMeta.shortLabel}
                      </span>
                    </div>

                    <div>
                      <h5 className="font-display font-bold text-sm text-stone-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors line-clamp-2">
                        {u.name}
                      </h5>
                      <p className="text-[11px] text-stone-400 dark:text-white/50 mt-0.5">{u.shortName}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-stone-200/60 dark:border-white/5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-600 dark:text-white/70 text-[11px]">
                      {uStaff.length} Personel
                    </span>
                    <span className="text-amber-600 dark:text-amber-400 font-semibold text-[11px] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      Bölümleri & Personeli Gör <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h4 className="font-display font-bold text-lg text-stone-900 dark:text-white">
            Aramanızla Eşleşen Personel Bulunamadı
          </h4>
          <p className="text-xs text-stone-500 dark:text-white/60 max-w-md mx-auto">
            "{staffSearch || (activeStaffFacultyConfig && activeStaffFacultyConfig.name)}" kriterleri için sonuç bulunamadı. Filtreleri sıfırlayabilirsiniz.
          </p>
          <button
            onClick={() => {
              setStaffSearch('');
              setSelectedStaffCategory('all');
              setSelectedStaffFaculty('');
              setSelectedStaffDepartment('Tümü');
            }}
            className="px-4 py-2 bg-[#8a2a43] hover:bg-[#722237] text-white rounded-xl text-xs font-semibold transition-colors shadow-sm shadow-[#8a2a43]/20 cursor-pointer"
          >
            Filtreleri Sıfırla
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {staffSearch.trim() && !selectedStaffFaculty && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
              <span className="font-semibold text-amber-900 dark:text-amber-300">
                "{staffSearch}" araması için {filteredStaff.length} personel listeleniyor
              </span>
              <button
                onClick={() => setStaffSearch('')}
                className="text-amber-700 dark:text-amber-400 font-bold hover:underline cursor-pointer"
              >
                Aramayı Temizle
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredStaff.map((person) => {
              const initials = (person.name || person.fullName || 'K7')
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase();

              return (
                <div
                  key={person.id}
                  className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-amber-500/40 hover:shadow-md transition-all group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div
                        onClick={() => onSelectStaffPhoto(person)}
                        className="relative shrink-0 cursor-pointer group/avatar rounded-xl overflow-hidden"
                        title="Fotoğrafı büyük boyutta görüntüle"
                      >
                        {person.image ? (
                          <img
                            src={person.image}
                            alt={person.fullName}
                            className="w-14 h-14 rounded-xl object-cover object-top border border-stone-200 dark:border-white/10 shadow-sm group-hover/avatar:scale-105 transition-transform"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              const sibling = e.currentTarget.nextElementSibling;
                              if (sibling) (sibling as HTMLElement).style.display = 'flex';
                            }}
                          />
                        ) : null}
                        <div
                          className={`w-14 h-14 rounded-xl bg-gradient-to-br from-[#8a2a43] to-[#681c30] text-white font-bold text-sm flex items-center justify-center shadow-sm ${
                            person.image ? 'hidden' : 'flex'
                          }`}
                        >
                          {initials || 'K7'}
                        </div>

                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/avatar:opacity-100 transition-opacity rounded-xl flex items-center justify-center text-white">
                          <Maximize2 className="w-4 h-4 drop-shadow" />
                        </div>
                      </div>

                      <div
                        onClick={() => onSelectStaffPhoto(person)}
                        className="min-w-0 flex-1 cursor-pointer"
                        title="Personel detaylarını ve bilim dalını görüntüle"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                            {person.title}
                          </span>
                          {person.role && person.role !== 'Öğretim Üyesi' && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-stone-500/10 text-stone-700 dark:text-stone-300 border border-stone-500/20 truncate max-w-[140px]">
                              {person.role}
                            </span>
                          )}
                        </div>
                        <h4 className="font-display font-bold text-sm text-stone-900 dark:text-white mt-1 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors leading-snug line-clamp-1">
                          {person.name}
                        </h4>
                        <p className="text-[11px] text-stone-500 dark:text-white/60 mt-0.5 line-clamp-1">
                          {person.department}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 text-[11px] text-stone-600 dark:text-white/70 bg-stone-100/70 dark:bg-white/5 px-2.5 py-1.5 rounded-lg border border-stone-200/50 dark:border-white/5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <School className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="truncate font-medium">{person.facultyName}</span>
                      </div>
                      {person.unitCategory && (
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold shrink-0 border ${getUnitCategoryMeta(person.unitCategory).badgeClass}`}
                        >
                          {getUnitCategoryMeta(person.unitCategory).shortLabel}
                        </span>
                      )}
                    </div>

                    {person.email ? (
                      <div className="flex items-center justify-between gap-1.5 text-xs bg-stone-50 dark:bg-white/5 p-2 rounded-xl border border-stone-200/50 dark:border-white/5">
                        <a
                          href={`mailto:${person.email}`}
                          className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors truncate font-mono text-[11px]"
                        >
                          <Mail className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="truncate">{person.email}</span>
                        </a>
                        <button
                          onClick={() => copyToClipboard(person.email, 'E-posta')}
                          title="E-posta adresini kopyala"
                          className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-white rounded shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-stone-400 dark:text-white/40 italic px-1">
                        E-posta adresi belirtilmemiş
                      </div>
                    )}

                    {(person.yokUrl || person.scholarUrl || person.orcidUrl || person.publonsUrl) && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        {person.yokUrl && (
                          <a
                            href={person.yokUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="YÖK Akademik Profili"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 hover:bg-amber-500/20 transition-colors"
                          >
                            <span>YÖK</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        {person.scholarUrl && (
                          <a
                            href={person.scholarUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Google Scholar Profili"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
                          >
                            <span>Scholar</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                        {person.orcidUrl && (
                          <a
                            href={person.orcidUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="ORCID Profili"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-stone-500/10 text-stone-700 dark:text-stone-300 border border-stone-500/20 hover:bg-stone-500/20 transition-colors"
                          >
                            <span>ORCID</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-stone-200/60 dark:border-white/10 flex items-center justify-between gap-2">
                    {person.email ? (
                      <a
                        href={`mailto:${person.email}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#8a2a43] hover:bg-[#722237] active:scale-95 text-white rounded-xl text-xs font-semibold tracking-wide transition-all shadow-sm shadow-[#8a2a43]/20"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>E-posta Gönder</span>
                      </a>
                    ) : (
                      <div className="flex-1 text-center py-2 text-xs text-stone-400 font-medium">
                        İletişim Bilgisi Yok
                      </div>
                    )}

                    <a
                      href={person.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Resmi Fakülte Personel Sayfasında Gör"
                      className="p-2 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-amber-500/15 text-stone-600 dark:text-white/80 hover:text-amber-700 dark:hover:text-amber-300 transition-colors shrink-0"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
  );
}
