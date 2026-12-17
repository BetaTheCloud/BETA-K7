import { Outlet, NavLink, useLocation, Link } from 'react-router-dom';
import Header from './Header';
import BottomNav from './BottomNav';
import { Compass, Megaphone, Newspaper, ChefHat, Landmark, CalendarClock, LayoutGrid, Users, HelpCircle, GraduationCap, School } from './icons/AdaptiveIcon';
import { cn } from '../lib/utils';
import ThemedToaster from './ThemedToaster';
import { useEffect } from 'react';
import { OfflineIndicator } from './OfflineIndicator';
import { ServerColdStartAlert } from './ServerColdStartAlert';
import K7Logo from './K7Logo';
import { openExternalUrl } from '../lib/openExternal';
import WelcomeGuideModal from './WelcomeGuideModal';
import AboutModal from './AboutModal';

export default function Layout() {
  const { pathname, search } = useLocation();

  // Scroll to top on every menu/page/tab navigation
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search]);

  // Global link interception: ensures all external links (kilis.edu.tr portals, reservation, docs, etc.)
  // are routed to the system's real external browser, preventing in-app WebView crashes.
  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const anchor = target.closest('a');
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      if (!href) return;

      // Skip in-app hash anchors, internal SPA routes, and explicit download links
      if (href.startsWith('#') || href.startsWith('javascript:') || anchor.hasAttribute('download')) return;

      // Handle external links (http/https)
      if (href.startsWith('http://') || href.startsWith('https://')) {
        const isCurrentDomain = typeof window !== 'undefined' && (
          href.startsWith(window.location.origin) ||
          href.includes('localhost') ||
          href.includes('127.0.0.1')
        );

        // If target is _blank or pointing to an external domain (like kilis.edu.tr, yordam, etc.)
        if (anchor.target === '_blank' || !isCurrentDomain) {
          event.preventDefault();
          event.stopPropagation();
          openExternalUrl(href, event);
        }
      }
    };

    document.addEventListener('click', handleGlobalClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleGlobalClick, { capture: true });
    };
  }, []);

  const navItems = [
    { to: '/', label: 'Ana Sayfa', icon: Compass },
    { to: '/schedule', label: 'Derslerim', icon: GraduationCap },
    { to: '/academy', label: 'Akademi', icon: School },
    { to: '/directory', label: 'Personel', icon: Users },
    { to: '/news', label: 'Haberler', icon: Newspaper },
    { to: '/campus', label: 'Kampüs Hizmetleri', icon: LayoutGrid },
    { to: '/announcements', label: 'Duyurular', icon: Megaphone },
    { to: '/bologna', label: 'Bologna', icon: Landmark },
    { to: '/calendar', label: 'Takvim', icon: CalendarClock },
    { to: '/menu', label: 'Yemek Menüsü', icon: ChefHat },
  ];

  return (
    <div className="min-h-screen bg-[#f4f1ea] dark:bg-[#1d3540] text-stone-800 dark:text-white/90 font-sans flex flex-col md:flex-row overflow-x-clip">
      <ThemedToaster />
      <OfflineIndicator />
      <ServerColdStartAlert />
      <AboutModal />
      <WelcomeGuideModal />
      
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 fixed inset-y-0 left-0 bg-[#fcfbf9] dark:bg-[#264653] border-r border-[#e6e2d6] dark:border-white/10 z-40">
        <div className="h-20 flex items-center px-6 border-b border-[#e6e2d6] dark:border-white/10">
          <Link to="/" className="flex items-center gap-3 group">
            <K7Logo className="w-10 h-10 group-hover:scale-105 transition-transform" />
            <div className="flex flex-col">
              <span className="text-xl font-display font-extrabold tracking-tight text-stone-900 dark:text-white leading-none">
                K7AÜ
              </span>
              <span className="text-[9px] font-semibold tracking-[0.2em] text-stone-400 dark:text-white/40 mt-1">
                KAMPÜS DİJİTAL
              </span>
            </div>
          </Link>
        </div>
        <nav className="flex-1 px-4 py-8 space-y-2 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 font-medium tracking-wide text-sm border',
                  isActive
                    ? 'bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border-[var(--brand-soft-border)] font-bold shadow-2xs'
                    : 'border-transparent text-stone-500 hover:bg-stone-100 dark:text-white/60 dark:hover:bg-white/5 dark:hover:text-stone-200'
                )
              }
            >
              <item.icon className="w-5 h-5" strokeWidth={1.5} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-[#e6e2d6] dark:border-white/10">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('k7_open_welcome_guide'))}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/5 dark:hover:bg-white/10 text-stone-700 dark:text-white/80 text-xs font-semibold transition-all cursor-pointer border border-stone-200/60 dark:border-white/10"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[var(--brand-fg)]" />
              <span>Karşılama & Rehber</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--brand-soft-bg)] text-[var(--brand-fg)] border border-[var(--brand-soft-border)] font-bold">
              Tur
            </span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col md:ml-64 relative min-h-screen">
        <Header />
        
        <main
          className={cn(
            'flex-1 min-w-0 px-4 py-5 max-w-4xl mx-auto w-full',
            pathname === '/weather' || pathname === '/hava-durumu'
              ? 'pb-[calc(2rem+env(safe-area-inset-bottom,0px))] md:pb-8'
              : 'pb-[calc(6.75rem+env(safe-area-inset-bottom,0px))] md:pb-8'
          )}
        >
          <Outlet />
        </main>
        
        {pathname !== '/weather' && pathname !== '/hava-durumu' && <BottomNav />}
      </div>
    </div>
  );
}
