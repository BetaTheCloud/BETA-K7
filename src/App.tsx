/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, lazy, Suspense, ReactNode, type ComponentType } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Compass, Home as HomeIcon } from './components/icons/AdaptiveIcon';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingState from './components/LoadingState';
import Home from './pages/Home';
import { initScheduleNotificationWatcher } from './lib/scheduleNotificationService';
import { initMealNotificationWatcher } from './lib/mealNotificationService';
import { initLibraryLoanNotificationWatcher } from './lib/libraryLoanStorage';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(
    msg
  );
}

function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  key: string
) {
  return lazy(async () => {
    try {
      const mod = await importer();
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.removeItem(`k7_chunk_retry_${key}`);
        } catch {}
      }
      return mod;
    } catch (firstErr) {
      if (!isChunkLoadError(firstErr)) throw firstErr;
      await new Promise((resolve) => setTimeout(resolve, 600));
      try {
        return await importer();
      } catch (secondErr) {
        if (typeof window !== 'undefined') {
          try {
            const flag = `k7_chunk_retry_${key}`;
            if (!sessionStorage.getItem(flag)) {
              sessionStorage.setItem(flag, '1');
              window.location.reload();
              return new Promise<{ default: T }>(() => {});
            }
          } catch {}
        }
        throw secondErr;
      }
    }
  });
}

const Announcements = lazyWithRetry(() => import('./pages/Announcements'), 'announcements');
const News = lazyWithRetry(() => import('./pages/News'), 'news');
const Menu = lazyWithRetry(() => import('./pages/Menu'), 'menu');
const Calendar = lazyWithRetry(() => import('./pages/Calendar'), 'calendar');
const SchedulePage = lazyWithRetry(() => import('./pages/SchedulePage'), 'schedule');
const Bologna = lazyWithRetry(() => import('./pages/Bologna'), 'bologna');
const CampusHub = lazyWithRetry(() => import('./pages/CampusHub'), 'campus');
const WeatherPage = lazyWithRetry(() => import('./pages/WeatherPage'), 'weather');
const AcademyPage = lazyWithRetry(() => import('./pages/AcademyPage'), 'academy');

function NotFoundView() {
  return (
    <div className="py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-md rounded-3xl bg-[var(--app-card)] border border-[var(--app-border)] p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--brand-soft-bg)] border border-[var(--brand-soft-border)] text-[var(--brand-fg)] flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[var(--brand-fg)] tracking-wide">404</p>
          <h1 className="text-xl font-display font-extrabold text-stone-900 dark:text-white">
            Sayfa Bulunamadı
          </h1>
          <p className="text-sm text-stone-600 dark:text-white/70 leading-relaxed">
            Aradığınız sayfa taşınmış veya geçersiz bir bağlantıya sahip olabilir.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-active-bg)] text-[var(--brand-active-text)] text-sm font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition-all"
        >
          <HomeIcon className="w-4 h-4" />
          <span>Ana Sayfaya Dön</span>
        </Link>
      </div>
    </div>
  );
}

const PageSuspense = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={<LoadingState message="Sayfa hazırlanıyor..." minHeight="min-h-[320px]" />}>
    {children}
  </Suspense>
);

function NativeNotificationRouter() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    let active = true;

    LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const extra = action?.notification?.extra as { route?: string } | undefined;
      const route = typeof extra?.route === 'string' && extra.route.startsWith('/') ? extra.route : null;
      if (route) {
        navigate(route);
      }
    })
      .then((listener) => {
        if (active) {
          handle = listener;
        } else {
          listener.remove().catch(() => {});
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      handle?.remove().catch(() => {});
    };
  }, [navigate]);

  return null;
}

export default function App() {
  useEffect(() => {
    initScheduleNotificationWatcher();
    initMealNotificationWatcher();
    initLibraryLoanNotificationWatcher();
  }, []);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <NativeNotificationRouter />
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="announcements" element={<PageSuspense><Announcements /></PageSuspense>} />
            <Route path="news" element={<PageSuspense><News /></PageSuspense>} />
            <Route path="campus" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="phonebook" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="telefon-rehberi" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="directory" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="events" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="transport" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="forms" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="library" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="sports" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="hotel" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="campus-map" element={<PageSuspense><CampusHub /></PageSuspense>} />
            <Route path="menu" element={<PageSuspense><Menu /></PageSuspense>} />
            <Route path="calendar" element={<PageSuspense><Calendar /></PageSuspense>} />
            <Route path="schedule" element={<PageSuspense><SchedulePage /></PageSuspense>} />
            <Route path="derslerim" element={<PageSuspense><SchedulePage /></PageSuspense>} />
            <Route path="academy" element={<PageSuspense><AcademyPage /></PageSuspense>} />
            <Route path="akademi" element={<PageSuspense><AcademyPage /></PageSuspense>} />
            <Route path="bologna" element={<PageSuspense><Bologna /></PageSuspense>} />
            <Route path="weather" element={<PageSuspense><WeatherPage /></PageSuspense>} />
            <Route path="hava-durumu" element={<PageSuspense><WeatherPage /></PageSuspense>} />
            <Route path="*" element={<NotFoundView />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
