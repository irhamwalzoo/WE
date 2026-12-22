// Build frontend statis untuk Vercel.
// - Web user keluar sebagai dist/index.html
// - Panel admin keluar hanya di jalur rahasia LEVELSGO_ADMIN_PATH
//   (env Vercel menang atas config.js), bukan /admin.
// - LEVELSGO_API_BASE dari env Vercel menang atas config.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const configText = fs.readFileSync(path.join(root, 'config.js'), 'utf8');

function configValue(name) {
  const match = configText.match(new RegExp(`window\\.${name}\\s*=\\s*["']([^"']*)["']`));
  return match ? match[1].trim() : '';
}
function normalizeApiBase(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '');
  if (!raw) throw new Error('LEVELSGO_API_BASE kosong. Isi config.js atau Environment Variables Vercel.');
  const parsed = new URL(raw);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('LEVELSGO_API_BASE harus diawali https:// (atau http:// untuk tes lokal).');
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, '');
}
const RESERVED = new Set([
  'api', 'uploads', 'public', 'static', 'assets', 'index', 'index.html',
  'favicon.ico', 'robots.txt', 'sitemap.xml', 'manifest.json',
  'service-worker.js', 'sw.js', '.well-known', 'health', 'settings',
  'login', 'register', 'daftar', 'masuk', 'topup', 'promo', 'inventory',
  'history', 'profile', 'referral', 'support', 'case', 'cases', 'admin',
]);
function normalizeAdminPath(value) {
  const segment = String(value || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!segment || segment.includes('/') || segment.length < 4 || segment.length > 64
    || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(segment)
    || segment.includes('--') || RESERVED.has(segment)) {
    throw new Error('LEVELSGO_ADMIN_PATH harus satu jalur 4-64 karakter huruf kecil/angka/strip dan bukan /admin, mis. /panel-levelsgo-8x2k.');
  }
  return `/${segment}`;
}

const apiBase = normalizeApiBase(process.env.LEVELSGO_API_BASE || configValue('LEVELSGO_API_BASE'));
const adminPath = normalizeAdminPath(process.env.LEVELSGO_ADMIN_PATH || configValue('LEVELSGO_ADMIN_PATH'));

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, adminPath.slice(1)), { recursive: true });
fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
fs.copyFileSync(path.join(root, '404.html'), path.join(dist, '404.html'));
fs.copyFileSync(
  path.join(root, 'panel-source', 'index.html'),
  path.join(dist, adminPath.slice(1), 'index.html'),
);
fs.writeFileSync(path.join(dist, 'config.js'),
  '// Dibuat saat build Vercel. Isinya publik, jangan taruh secret di sini.\n'
  + `window.LEVELSGO_API_BASE = ${JSON.stringify(apiBase)};\n`
  + `window.LEVELSGO_ADMIN_PATH = ${JSON.stringify(adminPath)};\n`);
console.log(`Frontend siap: web user / , panel admin ${adminPath}/ , API ${apiBase}`);
