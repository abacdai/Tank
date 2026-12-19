import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'esp32', 'data');
const outAssets = path.join(outDir, 'assets');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('Run `npm run build` first so dist/ exists.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outAssets, { recursive: true });

let html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

// Find main JS and CSS bundles built by Vite
const assetFiles = fs.readdirSync(path.join(distDir, 'assets'));
const mainJs = assetFiles.find((f) => /^index-.*\.js$/.test(f));
const mainCss = assetFiles.find((f) => /^index-.*\.css$/.test(f));

if (!mainJs || !mainCss) {
  console.error('Could not find dist/assets/index-*.js or index-*.css');
  process.exit(1);
}

// Write gzipped bundles with short names for ESP32 LittleFS (ESPAsyncWebServer serves .gz automatically!)
const jsGz = zlib.gzipSync(fs.readFileSync(path.join(distDir, 'assets', mainJs)), { level: 9 });
const cssGz = zlib.gzipSync(fs.readFileSync(path.join(distDir, 'assets', mainCss)), { level: 9 });
fs.writeFileSync(path.join(outAssets, 'app.js.gz'), jsGz);
fs.writeFileSync(path.join(outAssets, 'app.css.gz'), cssGz);

// Copy small favicon if present
const iconPath = path.join(distDir, 'pwa-192x192.png');
if (fs.existsSync(iconPath)) {
  fs.copyFileSync(iconPath, path.join(outDir, 'pwa-192x192.png'));
}

// Rewrite index.html to point to short local paths and remove SW/manifest calls on HTTP ESP32
html = html
  .replace(`/assets/${mainJs}`, '/assets/app.js')
  .replace(`/assets/${mainCss}`, '/assets/app.css')
  .replace(/<link rel="manifest"[^>]*>\s*/g, '')
  .replace(/<script id="vite-plugin-pwa:register-sw"[^>]*><\/script>\s*/g, '');

fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');

console.log(
  `Packed ESP32 LittleFS data into esp32/data/ (JS ${(jsGz.length / 1024).toFixed(1)} KB, CSS ${(cssGz.length / 1024).toFixed(1)} KB)`,
);
