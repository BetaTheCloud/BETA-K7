/**
 * Application & API Configuration
 * 
 * Default Remote Backend (Production API):
 * https://beta-k7.onrender.com
 */

export const DEFAULT_REMOTE_API_BASE = 'https://beta-k7.onrender.com';

export interface ServerConnectionState {
  isPending: boolean;
  isColdStart: boolean;
  secondsElapsed: number;
  stage: 'idle' | 'connecting' | 'waking' | 'extended_delay' | 'connected' | 'error';
  message?: string;
}

let activeRequestCount = 0;
let requestTimer: any = null;
let currentSecondsElapsed = 0;

let connectionState: ServerConnectionState = {
  isPending: false,
  isColdStart: false,
  secondsElapsed: 0,
  stage: 'idle'
};

const stateListeners = new Set<(state: ServerConnectionState) => void>();

export function subscribeServerStatus(listener: (state: ServerConnectionState) => void): () => void {
  stateListeners.add(listener);
  listener(connectionState);
  return () => {
    stateListeners.delete(listener);
  };
}

function updateConnectionState(newState: Partial<ServerConnectionState>) {
  connectionState = { ...connectionState, ...newState };
  stateListeners.forEach((l) => l(connectionState));
}

function onFetchStart() {
  activeRequestCount++;
  if (activeRequestCount === 1) {
    currentSecondsElapsed = 0;
    updateConnectionState({
      isPending: true,
      isColdStart: false,
      secondsElapsed: 0,
      stage: 'connecting'
    });

    if (requestTimer) clearInterval(requestTimer);
    requestTimer = setInterval(() => {
      currentSecondsElapsed++;
      
      let stage: ServerConnectionState['stage'] = 'connecting';
      let isColdStart = false;

      if (currentSecondsElapsed >= 30) {
        stage = 'extended_delay';
        isColdStart = true;
      } else if (currentSecondsElapsed >= 7) {
        stage = 'waking';
        isColdStart = true;
      }

      updateConnectionState({
        secondsElapsed: currentSecondsElapsed,
        isColdStart,
        stage
      });
    }, 1000);
  }
}

function onFetchEnd(success: boolean) {
  activeRequestCount = Math.max(0, activeRequestCount - 1);
  if (activeRequestCount === 0) {
    if (requestTimer) {
      clearInterval(requestTimer);
      requestTimer = null;
    }

    if (success) {
      const wasColdStart = connectionState.isColdStart;
      updateConnectionState({
        isPending: false,
        stage: 'connected',
        secondsElapsed: currentSecondsElapsed
      });

      // Hide success notification after 3.5 seconds if it was a cold start
      setTimeout(() => {
        if (activeRequestCount === 0) {
          updateConnectionState({
            stage: 'idle',
            isColdStart: false,
            secondsElapsed: 0
          });
        }
      }, wasColdStart ? 3500 : 800);
    } else {
      updateConnectionState({
        isPending: false,
        stage: 'error',
        secondsElapsed: currentSecondsElapsed
      });
      setTimeout(() => {
        if (activeRequestCount === 0) {
          updateConnectionState({
            stage: 'idle',
            isColdStart: false,
            secondsElapsed: 0
          });
        }
      }, 5000);
    }
  }
}

/**
 * Determines whether the app is running in a native mobile APK / WebView / Hybrid container.
 * In a standard web browser (localhost, AI Studio preview, deployed web domain), this MUST return false
 * so that full-stack relative routes ('') are used.
 */
export function isMobileAppEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  
  const protocol = window.location.protocol;
  const origin = window.location.origin;

  // Capacitor native platform check: Capacitor.isNativePlatform() returns true ONLY on native Android/iOS
  const isCapacitorNative = !!(window as any).Capacitor?.isNativePlatform?.();
  const isCapacitorOrigin = 
    origin === 'capacitor://localhost' || 
    origin === 'ionic://localhost' ||
    protocol === 'capacitor:';
  const isFileProtocol = protocol === 'file:';
  const isCordovaNative = !!(window as any).cordova && protocol !== 'http:' && protocol !== 'https:';

  return isCapacitorNative || isCapacitorOrigin || isFileProtocol || isCordovaNative;
}

export function getEffectiveApiBase(): string {
  // 1. Mobile APK / Hybrid container: Needs remote backend URL
  if (isMobileAppEnvironment()) {
    try {
      if (typeof window !== 'undefined') {
        const custom = localStorage.getItem('CUSTOM_API_BASE_URL');
        if (custom && custom.trim().length > 0) {
          return custom.trim().replace(/\/+$/, '');
        }
      }
    } catch {}
    const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    return envUrl || DEFAULT_REMOTE_API_BASE;
  }

  // 2. Web runtime (AI Studio preview, local dev, unified full-stack):
  // Clean up any stale localStorage that pointed to beta-k7.onrender.com
  try {
    if (typeof window !== 'undefined') {
      const custom = localStorage.getItem('CUSTOM_API_BASE_URL');
      if (custom && custom.includes('beta-k7.onrender.com')) {
        try {
          localStorage.removeItem('CUSTOM_API_BASE_URL');
        } catch {}
      }
      // Only return custom if it's explicitly set by user to an active alternative server
      if (custom && custom.trim().length > 0 && !custom.includes('beta-k7.onrender.com')) {
        return custom.trim().replace(/\/+$/, '');
      }
    }
  } catch {}

  // Always use same-origin relative endpoints ('') so the app communicates directly with its own backend
  return '';
}

export function setCustomApiBase(url: string): void {
  try {
    if (typeof window !== 'undefined') {
      if (url && url.trim().length > 0) {
        localStorage.setItem('CUSTOM_API_BASE_URL', url.trim().replace(/\/+$/, ''));
      } else {
        localStorage.removeItem('CUSTOM_API_BASE_URL');
      }
    }
  } catch {}
}

export function getApiUrl(path: string): string {
  const base = getEffectiveApiBase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  
  if (base) {
    return `${base}${normalizedPath}`;
  }
  return normalizedPath;
}

/**
 * Triggers an immediate ping to backend server's /api/health
 * to wake up Render free-tier cold start as early as possible.
 */
export function warmupBackendServer(): void {
  if (typeof window === 'undefined') return;
  try {
    const healthUrl = getApiUrl('/api/health');
    fetch(healthUrl, { method: 'GET' }).catch(() => {});
  } catch {}
}

/**
 * Robust fetch wrapper for mobile / cloud cold starts & slow university network connections.
 * Enforces a maximum total timeout budget of 60 seconds (60,000ms) across all attempts/retries.
 * Prevents premature timeout during Render cloud server wake-ups or slow Bologna / departmental scrapes.
 */
export async function safeFetch(
  url: string,
  options: RequestInit = {},
  retries = 1,
  totalTimeoutMs = 60000
): Promise<Response> {
  const startTime = Date.now();
  const overallDeadline = startTime + totalTimeoutMs;
  onFetchStart();

  for (let attempt = 0; attempt <= retries; attempt++) {
    const now = Date.now();
    const remainingTotalMs = overallDeadline - now;
    if (remainingTotalMs <= 0) {
      break;
    }

    // Determine timeout for this attempt:
    // If retries remain, allocate up to 45 seconds for the first attempt so Render has full time to wake up.
    // If it's the final attempt, allocate the entire remaining budget.
    const attemptTimeoutMs = attempt < retries
      ? Math.min(45000, remainingTotalMs)
      : remainingTotalMs;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);

    // If an external AbortSignal was passed in options, honor it
    const externalSignal = options.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timer);
        onFetchEnd(false);
        throw new Error('Aborted by caller');
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }

      if (response.ok) {
        // Detect HTML responses disguised as 200 (such as SPA catch-all fallbacks)
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('text/html')) {
          throw new Error(`Endpoint ${url} returned HTML fallback instead of JSON`);
        }
        onFetchEnd(true);
        return response;
      }

      // If 5xx error on cold start / wake-up and we have remaining attempts and time budget:
      const timeAfterResponse = Date.now();
      if (response.status >= 500 && attempt < retries && (overallDeadline - timeAfterResponse > 2000)) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        continue;
      }

      onFetchEnd(true);
      return response;
    } catch (error: any) {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }

      const isTimeRemaining = (overallDeadline - Date.now()) > 2000;
      console.warn(`Fetch attempt ${attempt + 1} for ${url} notice:`, error?.message || error);

      if (attempt === retries || !isTimeRemaining) {
        onFetchEnd(false);
        throw error;
      }

      // Wait 1.5s before retry
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
  }

  onFetchEnd(false);
  throw new Error(`Failed to fetch ${url} within ${Math.round(totalTimeoutMs / 1000)}s total timeout budget`);
}
