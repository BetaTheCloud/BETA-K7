import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { warmupBackendServer } from './config';
import { getStoredFontTheme, applyFontTheme } from './lib/fontStorage';

// Apply saved user font theme
applyFontTheme(getStoredFontTheme());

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
