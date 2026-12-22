/* Funguje i bez internetu. Stránka se bere vždycky ze sítě a uložená kopie se použije jen při výpadku,
   takže po nahrání nové verze není potřeba nic měnit. Data uživatele tady nejsou, ta drží IndexedDB. */
const CACHE = 'nesleduje-zpet', FILES = ['./', 'css/app.css', 'js/base.js', 'js/names.js', 'js/zip.js', 'js/parse.js', 'js/model.js', 'js/reader-glyphs.js', 'js/reader-core.js', 'js/reader-fonts.js', 'js/reader-video.js', 'js/reader.js', 'js/store.js', 'js/demo.js', 'js/ui.js', 'js/field.js', 'js/charts.js', 'js/cards.js', 'js/promo.js', 'js/count.js', 'js/view-home.js', 'js/view-import.js', 'js/view-overview.js', 'js/view-people.js', 'js/view-history.js', 'js/view-stats.js', 'js/view-share.js', 'js/view-data.js', 'js/app.js', 'fonts/figtree-ext.woff2', 'fonts/figtree.woff2', 'fonts/gabarito-ext.woff2', 'fonts/gabarito.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'icons/app-praha.webp', 'icons/app-po-vyplate.webp', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const x = await fetch(r); if (x.ok) await c.put(r, x.clone()); return x; }
    catch (err) { return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? await c.match('./') : null) || Response.error(); }
  })());
});
