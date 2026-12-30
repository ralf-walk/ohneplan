/* Offline-Cache. Erst Netz, bei Funkloch die zuletzt vollständig geladene Version.
   Die App besteht aus vielen Modulen, die zueinander passen müssen. Darum werden die Dateien aus SHELL nur
   gemeinsam erneuert: nach jedem Seitenaufruf im Hintergrund, und nur wenn alle geladen werden konnten.
   Neue Dateien hier eintragen, `node --test` prüft die Liste. */
const CACHE = 'ohneplan-v3';
const SHELL = [
  './',
  'index.html',
  'firebase-config.js',
  'tf-bridge.js',
  'manifest.webmanifest',
  'icon-192.png',
  'logo-96.png',
  'vendor/firebase-app-compat.js',
  'vendor/firebase-auth-compat.js',
  'vendor/firebase-firestore-compat.js',
  'css/base.css',
  'css/body-map.css',
  'css/muscle-feedback.css',
  'css/entry.css',
  'css/cards.css',
  'css/exercises.css',
  'css/today.css',
  'css/history.css',
  'css/responsive.css',
  'css/theme-iron.css',
  'css/onboarding.css',
  'js/data/exercises.js',
  'js/data/muscles.js',
  'js/data/training.js',
  'js/lib/dom.js',
  'js/lib/format.js',
  'js/main.js',
  'js/model/availability.js',
  'js/model/coach-prompt.js',
  'js/model/endurance.js',
  'js/model/entries.js',
  'js/model/goals.js',
  'js/model/parser.js',
  'js/model/recovery.js',
  'js/model/rule-suggestion.js',
  'js/model/weekly.js',
  'js/state/cloud.js',
  'js/state/store.js',
  'js/state/ui-state.js',
  'js/ui/body-map.js',
  'js/ui/body-shapes.js',
  'js/ui/dictation.js',
  'js/ui/endurance-card.js',
  'js/ui/entry-card.js',
  'js/ui/entry.js',
  'js/ui/examples.js',
  'js/ui/exercises.js',
  'js/ui/feedback.js',
  'js/ui/goals.js',
  'js/ui/history.js',
  'js/ui/icons.js',
  'js/ui/muscle-feedback.js',
  'js/ui/navigation.js',
  'js/ui/onboarding.js',
  'js/ui/picker.js',
  'js/ui/profile.js',
  'js/ui/refresh.js',
  'js/ui/suggestion.js',
  'js/ui/sync-status.js',
  'js/ui/week.js',
];
const SHELL_URLS = new Set(SHELL.map((f) => new URL(f, self.registration.scope).href));

async function refreshShell() {
  const files = await Promise.all(
    SHELL.map(async (f) => {
      const r = await fetch(f, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      return [f, r];
    }),
  );
  /* erst alles vollständig laden, dann schreiben */
  const ready = await Promise.all(files.map(async ([f, r]) => [f, await r.blob(), r.headers.get('Content-Type')]));
  const cache = await caches.open(CACHE);
  await Promise.all(
    ready.map(([f, body, type]) => cache.put(f, new Response(body, { headers: { 'Content-Type': type } }))),
  );
}

self.addEventListener('install', (e) => {
  e.waitUntil(refreshShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const isShell = SHELL_URLS.has(url.origin + url.pathname);
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok && e.request.mode === 'navigate') e.waitUntil(refreshShell().catch(() => {}));
        else if (r.ok && !isShell) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});
