import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CampusBuilding } from '../../types';
import {
  CAMPUS_VIEWPORTS,
  resolveBuildingPinVisual,
  type CampusFilter,
  type LatLng,
} from '../../lib/campusMapUtils';
import { Layers, Target, Compass } from '../icons/AdaptiveIcon';

interface InteractiveLeafletMapProps {
  locations: CampusBuilding[];
  selectedLocationId: string | null;
  selectedCampus: CampusFilter;
  userLocation: LatLng | null;
  userAccuracyMeters?: number | null;
  locatingUser: boolean;
  onSelectLocation: (loc: CampusBuilding) => void;
  onRequestUserLocation: () => void;
}

type TileLayerMode = 'osm' | 'satellite';

function createBuildingPinIcon(loc: CampusBuilding, isSelected: boolean): L.DivIcon {
  const visual = resolveBuildingPinVisual(loc);
  const size = isSelected ? 40 : 32;
  const iconSize = isSelected ? 18 : 15;
  const ringStyle = isSelected
    ? `box-shadow:0 0 0 4px rgba(255,255,255,0.95),0 8px 20px rgba(0,0,0,0.35);transform:scale(1.06);`
    : `box-shadow:0 0 0 2.5px rgba(255,255,255,0.95),0 4px 10px rgba(0,0,0,0.28);`;

  const html = `
    <div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${visual.pinColor};
      display:flex;
      align-items:center;
      justify-content:center;
      transition:transform 0.15s ease;
      ${ringStyle}
    ">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="${iconSize}"
        height="${iconSize}"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#ffffff"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >${visual.svgPath}</svg>
    </div>
  `;

  return L.divIcon({
    className: 'k7-leaflet-pin',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, -(size / 2 + 4)],
  });
}

export default function InteractiveLeafletMap({
  locations,
  selectedLocationId,
  selectedCampus,
  userLocation,
  userAccuracyMeters,
  locatingUser,
  onSelectLocation,
  onRequestUserLocation,
}: InteractiveLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [tileMode, setTileMode] = useState<TileLayerMode>('osm');

  // 1. Initialize Leaflet map instance once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialViewport = CAMPUS_VIEWPORTS['Merkez Kampüs'];
    const map = L.map(el, {
      center: initialViewport.center,
      zoom: initialViewport.zoom,
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    map.attributionControl.setPrefix(false);

    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Ensure accurate sizing after layout animation finishes
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      window.clearTimeout(resizeTimer);
      markerByIdRef.current.clear();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // 2. Switch OpenStreetMap / Free Esri Satellite tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const layer =
      tileMode === 'satellite'
        ? L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
              maxZoom: 19,
              attribution: 'Uydu © Esri',
            }
          )
        : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap',
          });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [tileMode]);

  // 3. Render building markers whenever filtered locations or selected ID changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    for (const loc of locations) {
      if (!loc.coordinates) continue;
      const isSelected = loc.id === selectedLocationId;
      const marker = L.marker([loc.coordinates.lat, loc.coordinates.lng], {
        icon: createBuildingPinIcon(loc, isSelected),
        zIndexOffset: isSelected ? 1000 : 100,
        title: loc.name,
      });

      marker.bindTooltip(loc.name, {
        direction: 'top',
        offset: [0, -2],
        opacity: 0.96,
      });

      marker.on('click', () => {
        onSelectRef.current(loc);
      });

      marker.addTo(layer);
      markerByIdRef.current.set(loc.id, marker);

      if (isSelected) {
        marker.openTooltip();
      }
    }
  }, [locations, selectedLocationId]);

  // 4. Focus map viewport smoothly when campus filter changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedCampus !== 'Tümü') {
      const vp = CAMPUS_VIEWPORTS[selectedCampus];
      map.flyTo(vp.center, vp.zoom, { duration: 0.55 });
      return;
    }

    if (locations.length > 0) {
      const bounds = L.latLngBounds(
        locations
          .filter((l) => l.coordinates)
          .map((l) => [l.coordinates.lat, l.coordinates.lng] as [number, number])
      );
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16, animate: true });
      }
    }
  }, [selectedCampus]);

  // 5. Fly to selected building when user selects one from list or map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedLocationId) return;
    const loc = locations.find((l) => l.id === selectedLocationId);
    if (!loc?.coordinates) return;

    const targetZoom = Math.max(map.getZoom(), 17);
    map.flyTo([loc.coordinates.lat, loc.coordinates.lng], targetZoom, {
      duration: 0.45,
    });
  }, [selectedLocationId]);

  // 6. Render user GPS location marker + walking guide line to selected building
  useEffect(() => {
    const userLayer = userLayerRef.current;
    const routeLayer = routeLayerRef.current;
    if (!userLayer || !routeLayer) return;

    userLayer.clearLayers();
    routeLayer.clearLayers();

    if (!userLocation) return;

    if (userAccuracyMeters && userAccuracyMeters > 0 && userAccuracyMeters < 1500) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: Math.min(userAccuracyMeters, 250),
        color: '#2563eb',
        weight: 1,
        fillColor: '#3b82f6',
        fillOpacity: 0.14,
        interactive: false,
      }).addTo(userLayer);
    }

    L.circleMarker([userLocation.lat, userLocation.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1,
    })
      .bindTooltip('Konumunuz', { direction: 'top', offset: [0, -8] })
      .addTo(userLayer);

    if (selectedLocationId) {
      const target = locations.find((l) => l.id === selectedLocationId);
      if (target?.coordinates) {
        L.polyline(
          [
            [userLocation.lat, userLocation.lng],
            [target.coordinates.lat, target.coordinates.lng],
          ],
          {
            color: '#2563eb',
            weight: 3,
            opacity: 0.85,
            dashArray: '6, 8',
          }
        ).addTo(routeLayer);
      }
    }
  }, [userLocation, userAccuracyMeters, selectedLocationId, locations]);

  const handleFitAllVisible = () => {
    const map = mapRef.current;
    if (!map) return;
    const points: [number, number][] = locations
      .filter((l) => l.coordinates)
      .map((l) => [l.coordinates.lat, l.coordinates.lng]);
    if (points.length === 0) return;

    if (points.length === 1) {
      map.flyTo(points[0], 17, { duration: 0.45 });
      return;
    }

    const bounds = L.latLngBounds(points);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17, animate: true });
    }
  };

  const handleLocateClick = () => {
    if (userLocation && mapRef.current) {
      mapRef.current.flyTo([userLocation.lat, userLocation.lng], 16, { duration: 0.45 });
    }
    onRequestUserLocation();
  };

  return (
    <div className="relative isolate z-0 rounded-2xl overflow-hidden border border-[#e6e2d6] dark:border-white/10 shadow-sm bg-stone-100 dark:bg-[#1a2f39]">
      {/* Leaflet Canvas */}
      <div
        ref={containerRef}
        className="w-full h-[340px] sm:h-[420px] lg:h-[460px]"
        aria-label="Kilis 7 Aralık Üniversitesi İnteraktif Kampüs Haritası"
      />

      {/* Top-right Map Style Switcher (Harita / Uydu) */}
      <div className="absolute top-3 right-3 z-[450] inline-flex items-center p-1 rounded-xl bg-white/95 dark:bg-[#1f3a47]/95 backdrop-blur-md border border-stone-200 dark:border-white/15 shadow-md">
        <button
          type="button"
          onClick={() => setTileMode('osm')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
            tileMode === 'osm'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-stone-700 dark:text-white/80 hover:bg-stone-100 dark:hover:bg-white/10'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Harita</span>
        </button>
        <button
          type="button"
          onClick={() => setTileMode('satellite')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
            tileMode === 'satellite'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-stone-700 dark:text-white/80 hover:bg-stone-100 dark:hover:bg-white/10'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Uydu</span>
        </button>
      </div>

      {/* Bottom-right Quick Controls (Locate User + Fit Visible Pins) */}
      <div className="absolute bottom-7 right-3 z-[450] flex flex-col gap-2">
        <button
          type="button"
          onClick={handleLocateClick}
          disabled={locatingUser}
          title="Konumumu Bul ve Yürüme Mesafesini Hesapla"
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border shadow-md backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
            userLocation
              ? 'bg-blue-600 text-white border-blue-500 hover:bg-blue-700'
              : 'bg-white/95 dark:bg-[#1f3a47]/95 text-stone-800 dark:text-white border-stone-200 dark:border-white/15 hover:bg-stone-50 dark:hover:bg-[#264653]'
          }`}
        >
          <Target className={`w-4 h-4 ${locatingUser ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">
            {locatingUser ? 'Konum alınıyor...' : userLocation ? 'Konumum Aktif' : 'Konumumu Bul'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleFitAllVisible}
          title="Tüm Görünen Konumları Haritaya Sığdır"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/95 dark:bg-[#1f3a47]/95 text-stone-800 dark:text-white border border-stone-200 dark:border-white/15 shadow-md backdrop-blur-md hover:bg-stone-50 dark:hover:bg-[#264653] transition-all cursor-pointer active:scale-95"
        >
          <Compass className="w-4 h-4 text-[var(--brand-primary)] dark:text-[var(--brand-accent)]" />
          <span className="hidden sm:inline">Tümünü Sığdır</span>
        </button>
      </div>
    </div>
  );
}
