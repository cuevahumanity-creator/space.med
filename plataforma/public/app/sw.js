// space.med · service worker de la app del inversor: la interfaz abre sin red; los datos (/api) siempre van a la red.
// v6 (sesión B): red primero SIN caché HTTP para que nunca se quede código viejo mientras haya red; lo guardado solo sin red.
const CACHE = 'spacemed-app-v8';
const BASE = ['/app/', '/app/index.html', '/app/app.css', '/app/app-web.css', '/app/app-vista.css', '/app/vista.js', '/app/app.js', '/app/acceso.js', '/app/inicio.js', '/app/invertir.js', '/app/huchas.js', '/app/analitica.js', '/app/graficos.js',
  '/comun/space.css', '/comun/sm.js', '/comun/verifica.js', '/comun/cripto/eth.mjs', '/comun/cripto/keccak.mjs', '/comun/visual.js', '/comun/finanzas.mjs', '/app/labs.js', '/app/operaciones.js',
  '/comun/dossier-finanzas.mjs', '/comun/promocion-finanzas.mjs', '/comun/puente-finanzas.mjs', '/marca/space-med-simbolo-animado.svg', '/marca/space-med-logotipo.svg', '/marca/imagen-orbitas.svg', '/marca/space-med-simbolo.svg',
  '/marca/icono-app.svg', '/marca/space-med-logo.svg', '/favicon.svg'];
self.addEventListener('install', (e) => {
  // si falta algún fichero, se instala igual con lo que haya (antes un 404 dejaba el service worker viejo para siempre)
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(BASE.map((u) => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/mcp' || u.pathname.startsWith('/mcp/')) return;
  const pedir = e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(pedir.then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })));
});
