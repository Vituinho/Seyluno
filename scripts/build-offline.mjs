import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

const assets = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((item) => item.isFile() && !item.name.startsWith('_') && item.name !== 'sw.js')
  .map((item) => `/${relative('dist', join(item.parentPath, item.name)).split(sep).join('/')}`)
  .sort()
const digest = createHash('sha256')
for (const path of assets) digest.update(await readFile(`dist${path}`))
const version = digest.digest('hex').slice(0, 16)
const source = `
const CACHE = 'seyluno-static-${version}';
const FILES = ${JSON.stringify(['/', ...assets.filter((path) => path !== '/index.html')])};
const staticFiles = new Set(FILES);
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES))));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('seyluno-static-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(async () => (await caches.open(CACHE)).match('/')));
  } else if (staticFiles.has(url.pathname)) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(url.pathname)) ?? fetch(event.request))());
  }
});`
await writeFile('dist/sw.js', source)
