import { useState, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import {
  Search,
  X,
  MapPin,
  ExternalLink,
  Target,
  Clock,
  Compass,
  SlidersHorizontal,
} from '../icons/AdaptiveIcon';
import type { CampusBuilding } from '../../types';
import HorizontalScrollWrapper from '../HorizontalScrollWrapper';
import InteractiveLeafletMap from './InteractiveLeafletMap';
import {
  CATEGORY_FILTER_LIST,
  MAP_CATEGORY_META,
  buildWalkingNavigationUrl,
  estimateWalking,
  resolveBuildingCategory,
  type CampusFilter,
  type LatLng,
  type MapCategoryFilter,
  type WalkingEstimate,
} from '../../lib/campusMapUtils';

interface CampusMapTabProps {
  mapLocations: CampusBuilding[];
}

const CAMPUS_TABS: CampusFilter[] = [
  'Tümü',
  'Merkez Kampüs',
  'Karataş Kampüsü',
  'Mercidabık Kampüsü',
];

export default function CampusMapTab({ mapLocations }: CampusMapTabProps) {
  const [selectedCampus, setSelectedCampus] = useState<CampusFilter>('Merkez Kampüs');
  const [selectedCategory, setSelectedCategory] = useState<MapCategoryFilter>('Tümü');
  const [mapSearch, setMapSearch] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [sortByDistance, setSortByDistance] = useState<boolean>(false);

  // User GPS state
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [userAccuracy, setUserAccuracy] = useState<number | null>(null);
  const [locatingUser, setLocatingUser] = useState<boolean>(false);

  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const handleRequestUserLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      toast.error('Bu cihazda konum servisi desteklenmiyor.');
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        setUserAccuracy(pos.coords.accuracy || null);
        setSortByDistance(true);
        setLocatingUser(false);
        toast.success('Konumunuz alındı, yürüme mesafeleri hesaplandı.');
      },
      (err) => {
        setLocatingUser(false);
        if (err.code === err.PERMISSION_DENIED) {
          toast.error('Konum izni reddedildi. Tarayıcı veya cihaz ayarlarından izin verebilirsiniz.');
        } else {
          toast.error('Konum bilgisi alınamadı. Lütfen GPS açıkken tekrar deneyin.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12_000,
        maximumAge: 30_000,
      }
    );
  }, []);

  // Category counts for the currently selected campus & search query
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 'Tümü': 0 };
    const q = mapSearch.toLowerCase().trim();

    for (const loc of mapLocations) {
      if (selectedCampus !== 'Tümü' && loc.campus !== selectedCampus) continue;
      if (q) {
        const hay = `${loc.name} ${loc.description} ${loc.type} ${loc.campus}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      counts['Tümü'] += 1;
      const cat = resolveBuildingCategory(loc);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [mapLocations, selectedCampus, mapSearch]);

  // Precompute walking estimates when user GPS is available
  const walkingById = useMemo(() => {
    const map = new Map<string, WalkingEstimate>();
    if (!userLocation) return map;
    for (const loc of mapLocations) {
      if (loc.coordinates) {
        map.set(loc.id, estimateWalking(userLocation, loc.coordinates));
      }
    }
    return map;
  }, [mapLocations, userLocation]);

  const filteredLocations = useMemo(() => {
    const q = mapSearch.toLowerCase().trim();
    const list = mapLocations.filter((l) => {
      if (selectedCampus !== 'Tümü' && l.campus !== selectedCampus) return false;
      const cat = resolveBuildingCategory(l);
      if (selectedCategory !== 'Tümü' && cat !== selectedCategory) return false;
      if (q) {
        const hay = `${l.name} ${l.description} ${cat} ${l.campus}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortByDistance && userLocation) {
      return [...list].sort((a, b) => {
        const da = walkingById.get(a.id)?.walkingMeters ?? Number.MAX_SAFE_INTEGER;
        const db = walkingById.get(b.id)?.walkingMeters ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    }

    return list;
  }, [mapLocations, selectedCampus, selectedCategory, mapSearch, sortByDistance, userLocation, walkingById]);

  const selectedLocation = useMemo(
    () => mapLocations.find((l) => l.id === selectedLocationId) || null,
    [mapLocations, selectedLocationId]
  );

  const selectedWalking = selectedLocation ? walkingById.get(selectedLocation.id) || null : null;

  const handleSelectFromCard = (loc: CampusBuilding) => {
    setSelectedLocationId(loc.id);
    if (selectedCampus !== 'Tümü' && loc.campus !== selectedCampus) {
      setSelectedCampus(loc.campus);
    }
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleCampusChange = (cmp: CampusFilter) => {
    setSelectedCampus(cmp);
    // Clear selected pin if it belongs to a different campus
    if (cmp !== 'Tümü' && selectedLocation && selectedLocation.campus !== cmp) {
      setSelectedLocationId(null);
    }
  };

  const resetAllFilters = () => {
    setMapSearch('');
    setSelectedCategory('Tümü');
    setSelectedCampus('Tümü');
  };

  return (
    <motion.div
      key="map"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-4"
    >
      {/* Search + Campus Tabs + Category Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-stone-400" strokeWidth={2} />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-10 py-2.5 bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-xl text-sm focus:border-[var(--brand-primary)] focus:ring-1 focus:ring-[var(--brand-primary)] outline-none transition-all text-stone-900 dark:text-white placeholder-stone-400 shadow-sm"
            placeholder="Fakülte, yemekhane, kütüphane, spor veya durak ara..."
            value={mapSearch}
            onChange={(e) => setMapSearch(e.target.value)}
          />
          {mapSearch && (
            <button
              type="button"
              onClick={() => setMapSearch('')}
              aria-label="Aramayı temizle"
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600 dark:hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Campus Selector */}
        <HorizontalScrollWrapper>
          {CAMPUS_TABS.map((cmp) => (
            <button
              key={cmp}
              type="button"
              onClick={() => handleCampusChange(cmp)}
              className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                selectedCampus === cmp
                  ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-xs'
                  : 'bg-[#fcfbf9] dark:bg-[#264653] text-stone-700 dark:text-white/80 border-[#e6e2d6] dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10'
              }`}
            >
              {cmp}
            </button>
          ))}
        </HorizontalScrollWrapper>

        {/* Category Filter Bar (Fakülte, Yemekhane, Kütüphane, Spor, Durak, ...) */}
        <HorizontalScrollWrapper>
          {CATEGORY_FILTER_LIST.map((cat) => {
            const count = categoryCounts[cat.value] ?? 0;
            const isSelected = selectedCategory === cat.value;
            const pinColor =
              cat.value !== 'Tümü'
                ? MAP_CATEGORY_META[cat.value as CampusBuilding['type']]?.pinColor
                : undefined;

            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setSelectedCategory(cat.value)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-stone-900 dark:border-white shadow-xs'
                    : 'bg-stone-100/90 dark:bg-white/5 text-stone-700 dark:text-white/75 border-stone-200/80 dark:border-white/10 hover:bg-stone-200/80 dark:hover:bg-white/10'
                }`}
              >
                {pinColor && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: pinColor }}
                  />
                )}
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    isSelected ? 'opacity-80' : 'text-stone-400 dark:text-white/45'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </HorizontalScrollWrapper>
      </div>

      {/* Interactive OpenStreetMap + Leaflet Map */}
      <div ref={mapSectionRef} className="space-y-3">
        <InteractiveLeafletMap
          locations={filteredLocations}
          selectedLocationId={selectedLocationId}
          selectedCampus={selectedCampus}
          userLocation={userLocation}
          userAccuracyMeters={userAccuracy}
          locatingUser={locatingUser}
          onSelectLocation={(loc) => setSelectedLocationId(loc.id)}
          onRequestUserLocation={handleRequestUserLocation}
        />

        {/* Selected Building Detail & Walking Bar */}
        <AnimatePresence mode="wait">
          {selectedLocation && (
            <motion.div
              key={selectedLocation.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="bg-[#fcfbf9] dark:bg-[#264653] border-2 border-[var(--brand-primary)]/40 rounded-2xl p-4 shadow-md space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/80">
                      {selectedLocation.campus}
                    </span>
                    {(() => {
                      const cat = resolveBuildingCategory(selectedLocation);
                      const meta = MAP_CATEGORY_META[cat];
                      return (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold border ${meta.badgeClass}`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: meta.pinColor }}
                          />
                          {meta.shortLabel}
                        </span>
                      );
                    })()}
                  </div>
                  <h4 className="font-display font-bold text-base sm:text-lg text-stone-900 dark:text-white">
                    {selectedLocation.name}
                  </h4>
                  <p className="text-xs text-stone-600 dark:text-white/75 leading-relaxed">
                    {selectedLocation.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedLocationId(null)}
                  aria-label="Seçimi kapat"
                  className="p-1.5 rounded-lg bg-stone-100 dark:bg-white/10 text-stone-500 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-stone-200/70 dark:border-white/10">
                {selectedWalking ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      Konumunuzdan {selectedWalking.distanceLabel} · {selectedWalking.durationLabel}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestUserLocation}
                    disabled={locatingUser}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:underline cursor-pointer self-start"
                  >
                    <Target className="w-3.5 h-3.5" />
                    <span>
                      {locatingUser
                        ? 'Konumunuz belirleniyor...'
                        : 'Konumumdan yürüme mesafesini hesapla'}
                    </span>
                  </button>
                )}

                <a
                  href={buildWalkingNavigationUrl(selectedLocation.coordinates, userLocation)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:opacity-90 text-white text-xs font-bold shadow-xs transition-all"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Yürüme Navigasyonunu Başlat</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Results Header & Distance Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-500 dark:text-white/60 font-medium">
        <span>
          Haritada <strong className="text-stone-800 dark:text-white">{filteredLocations.length}</strong>{' '}
          konum gösteriliyor
        </span>

        <div className="flex items-center gap-2 flex-wrap">
          {userLocation ? (
            <button
              type="button"
              onClick={() => setSortByDistance((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                sortByDistance
                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30'
                  : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/75 border-stone-200 dark:border-white/10'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{sortByDistance ? 'En Yakına Göre Sıralı' : 'Mesafeye Göre Sırala'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestUserLocation}
              disabled={locatingUser}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-white/80 hover:bg-stone-200 dark:hover:bg-white/15 border border-stone-200 dark:border-white/10 transition-colors cursor-pointer"
            >
              <Target className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              <span>{locatingUser ? 'Konum alınıyor...' : 'Yürüme Mesafesini Göster'}</span>
            </button>
          )}

          {(mapSearch || selectedCategory !== 'Tümü') && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[var(--brand-primary)] dark:text-[var(--brand-accent)] font-semibold hover:underline cursor-pointer"
            >
              Filtreleri Sıfırla
            </button>
          )}
        </div>
      </div>

      {/* Synchronized Building Cards Grid */}
      {filteredLocations.length === 0 ? (
        <div className="bg-[#fcfbf9] dark:bg-[#264653] border border-[#e6e2d6] dark:border-white/10 rounded-2xl p-8 text-center space-y-3">
          <Compass className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm font-bold text-stone-800 dark:text-white">
            Seçili filtrelerle eşleşen yerleşke noktası bulunamadı
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-bold cursor-pointer"
          >
            Tüm Yerleşkeleri Göster
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredLocations.map((loc) => {
            const cat = resolveBuildingCategory(loc);
            const meta = MAP_CATEGORY_META[cat];
            const isSelected = loc.id === selectedLocationId;
            const walking = walkingById.get(loc.id);

            return (
              <div
                key={loc.id}
                onClick={() => handleSelectFromCard(loc)}
                className={`bg-[#fcfbf9] dark:bg-[#264653] rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer border ${
                  isSelected
                    ? 'border-[var(--brand-primary)] ring-2 ring-[var(--brand-primary)]/20 shadow-md'
                    : 'border-[#e6e2d6] dark:border-white/10 shadow-sm hover:shadow-md hover:border-stone-300 dark:hover:border-white/25'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-white/80">
                      {loc.campus}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${meta.badgeClass}`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: meta.pinColor }}
                      />
                      {meta.shortLabel}
                    </span>
                  </div>

                  <h4 className="font-display font-bold text-base text-stone-900 dark:text-white">
                    {loc.name}
                  </h4>

                  <p className="text-xs text-stone-500 dark:text-white/65 leading-relaxed">
                    {loc.description}
                  </p>

                  {walking && (
                    <div className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {walking.distanceLabel} · {walking.durationLabel}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectFromCard(loc);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--brand-primary)] text-white'
                        : 'bg-stone-100 dark:bg-white/10 hover:bg-stone-200 dark:hover:bg-white/15 text-stone-800 dark:text-white'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Haritada Odakla</span>
                  </button>

                  <a
                    href={buildWalkingNavigationUrl(loc.coordinates, userLocation)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 bg-stone-100 dark:bg-white/10 hover:bg-red-600 hover:text-white text-stone-800 dark:text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-red-500 group-hover:text-white" />
                    <span>Navigasyon</span>
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
