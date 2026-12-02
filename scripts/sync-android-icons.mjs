#!/usr/bin/env node
/**
 * Automatically copies pre-generated K7AÜ Android notification icons
 * (ic_stat_icon.png monochrome status-bar silhouette + ic_notification_large.png full-color logo with preserved white center)
 * into android/app/src/main/res/drawable-* whenever the Android project exists.
 *
 * Executed automatically via `npm run cap:add:android` and `npm run cap:sync`.
 */

import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const sourceResDir = path.join(rootDir, 'resources', 'android', 'res');
const targetResDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');

if (!fs.existsSync(sourceResDir)) {
  console.warn('[sync-android-icons] resources/android/res klasörü bulunamadı, atlanıyor.');
  process.exit(0);
}

if (!fs.existsSync(targetResDir)) {
  console.log('[sync-android-icons] android/ klasörü henüz oluşturulmamış (npx cap add android sonrasında otomatik kopyalanacak).');
  process.exit(0);
}

let copiedCount = 0;

function copyRecursive(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
      copiedCount++;
    }
  }
}

copyRecursive(sourceResDir, targetResDir);
console.log(`[sync-android-icons] ${copiedCount} Android bildirim ikonu dosyası android/app/src/main/res/ klasörüne kopyalandı.`);
