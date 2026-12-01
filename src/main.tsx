import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { warmupBackendServer } from './config';
import {
  getStoredFontTheme,
  applyFontThemeToDocument,
  FONT_CHANGED_EVENT,
} from './lib/fontStorage';
import {
  syncThemeToDocumentFromStorage,
  THEME_CHANGED_EVENT,
} from './hooks/useTheme';
import { bootstrapPreferencesPersistence } from './lib/preferencesPersistence';

// Apply saved user theme & font to DOM without writing defaults back to storage
syncThemeToDocumentFromStorage();
applyFontThemeToDocument(getStoredFontTheme());

// Request persistent storage & auto-recover any evicted personalization settings from IndexedDB
bootstrapPreferencesPersistence({
  onRecovered: () => {
    const nextTheme = syncThemeToDocumentFromStorage();
    const nextFont = getStoredFontTheme();
    applyFontThemeToDocument(nextFont);

    window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: nextTheme }));
    window.dispatchEvent(new CustomEvent(FONT_CHANGED_EVENT, { detail: { fontId: nextFont } }));
    [
      'k7_icon_pack_changed',
      'k7_home_widgets_changed',
      'k7_quick_services_changed',
      'k7_bottom_nav_changed',
      'k7_campus_services_changed',
      'k7_pinned_unit_changed',
      'k7_weather_provider_changed',
      'k7_calendar_source_changed',
      'k7_schedule_notifications_config_changed',
      'k7_meal_notification_config_changed',
    ].forEach((evt) => window.dispatchEvent(new CustomEvent(evt)));
  },
}).catch(() => {});

// In development mode, unregister any lingering production Service Worker & workbox caches
if (import.meta.env.DEV && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
    .catch(() => {});
  if ('caches' in window) {
    caches.keys()
      .then((keys) => keys.forEach((k) => {
        if (k.includes('workbox') || k.includes('precache') || k.includes('fonts-cache')) {
          caches.delete(k).catch(() => {});
        }
      }))
      .catch(() => {});
  }
}

// Wake up backend server cold start early on initial page load
warmupBackendServer();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
