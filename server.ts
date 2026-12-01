import express from 'express';
import path from 'path';
import cors from 'cors';
import { registerBolognaRoutes } from './server/routes/bologna';
import {
  registerFeedRoutes,
  getFeedHealthStatus,
  triggerAnnouncementsScrape,
  triggerNewsScrape
} from './server/routes/feeds';
import { registerDirectoryRoutes } from './server/routes/directory';
import { registerWeatherRoutes } from './server/routes/weather';
import { registerCampusRoutes } from './server/routes/campus';

const app = express();

function getPort(): number {
  const portArgIndex = process.argv.findIndex((arg) => arg === '--port' || arg === '-p');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const parsed = Number(process.argv[portArgIndex + 1]);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  if (process.env.NODE_ENV === 'production' && process.env.PORT) {
    const parsed = Number(process.env.PORT);
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  return 3000;
}

const PORT = getPort();

// Enable CORS for all routes (necessary when frontend runs in APK or different origin)
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint for monitoring / client sync status
app.get(['/api/health', '/api/ping'], (req, res) => {
  const feedStatus = getFeedHealthStatus();
  res.json({
    status: 'ok',
    live: feedStatus.isLive,
    source: feedStatus.isLive ? 'live' : 'fallback',
    lastSyncTime: feedStatus.lastSyncTime,
    announcementsLive: feedStatus.announcementsLive,
    newsLive: feedStatus.newsLive,
    timestamp: new Date().toISOString()
  });
});

// Register modular domain route groups
registerBolognaRoutes(app);
registerFeedRoutes(app);
registerDirectoryRoutes(app);
registerWeatherRoutes(app);
registerCampusRoutes(app);

// Ensure unknown /api/* routes return JSON 404 instead of SPA index.html
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint bulunamadı' });
});

async function startServer() {
  const isMissingStaticAsset = (reqPath: string) =>
    reqPath.startsWith('/assets/') ||
    /\.(?:js|mjs|cjs|css|map|woff2?|ttf|eot|png|jpe?g|webp|gif|svg|ico|json)$/i.test(reqPath);

  if (process.env.NODE_ENV !== 'production') {
    // In dev mode, neutralize any previously registered PWA Service Worker instead of returning SPA HTML (text/html),
    // which would otherwise lock the browser into stale cached bundles and cause a white screen.
    app.get(/^\/(?:sw|workbox-[^/]+)\.js$/, (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(`self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {}
    try {
      await self.registration.unregister();
    } catch {}
    try {
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => client.navigate(client.url));
    } catch {}
  })());
});`);
    });

    app.get('/registerSW.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(`if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister().catch(() => {}));
  }).catch(() => {});
}`);
    });

    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false
        },
        appType: 'spa'
      })
    );

    vitePromise.catch((err) => {
      console.error('Vite middleware initialization failed:', err);
    });

    app.use('/assets', (req, res, next) => {
      // Only let Vite handle known Vite asset requests; avoid returning HTML for missing hashed production chunks
      if (/^\/[^/]+-[A-Za-z0-9_-]{6,}\.(?:js|css)$/.test(req.path)) {
        return res.status(404).type('text/plain').send('Asset not found in dev mode');
      }
      next();
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');

    // Never cache Service Worker entrypoints or HTML shell so deployments take effect immediately
    app.get(['/sw.js', '/registerSW.js'], (req, res, next) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      next();
    });

    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        }
      })
    );

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
      }
      if (isMissingStaticAsset(req.path)) {
        return res.status(404).type('text/plain').send('Not found');
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    // Warm up university scrapers in the background after initial page load completes
    setTimeout(() => {
      triggerAnnouncementsScrape(false).catch(() => {});
      setTimeout(() => triggerNewsScrape(false).catch(() => {}), 2000);
    }, 4000);
  });

  server.on('error', (err: any) => {
    console.error(`Server listen error on port ${PORT}:`, err);
  });
}

startServer();
