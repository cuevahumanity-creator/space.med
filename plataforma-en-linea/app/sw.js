// space.med · service worker de la app del inversor: la interfaz abre sin red; los datos (/space.med/plataforma-en-linea/api) siempre van a la red.
// v6 (sesión B): red primero SIN caché HTTP para que nunca se quede código viejo mientras haya red; lo guardado solo sin red.
const CACHE = 'spacemed-app-v8';
const BASE = ['/space.med/plataforma-en-linea/app/', '/space.med/plataforma-en-linea/app/index.html', '/space.med/plataforma-en-linea/app/app.css', '/space.med/plataforma-en-linea/app/app-web.css', '/space.med/plataforma-en-linea/app/app-vista.css', '/space.med/plataforma-en-linea/app/vista.js', '/space.med/plataforma-en-linea/app/app.js', '/space.med/plataforma-en-linea/app/acceso.js', '/space.med/plataforma-en-linea/app/inicio.js', '/space.med/plataforma-en-linea/app/invertir.js', '/space.med/plataforma-en-linea/app/huchas.js', '/space.med/plataforma-en-linea/app/analitica.js', '/space.med/plataforma-en-linea/app/graficos.js',
  '/space.med/plataforma-en-linea/comun/space.css', '/space.med/plataforma-en-linea/comun/sm.js', '/space.med/plataforma-en-linea/comun/verifica.js', '/space.med/plataforma-en-linea/comun/cripto/eth.mjs', '/space.med/plataforma-en-linea/comun/cripto/keccak.mjs', '/space.med/plataforma-en-linea/comun/visual.js', '/space.med/plataforma-en-linea/comun/finanzas.mjs', '/space.med/plataforma-en-linea/app/labs.js', '/space.med/plataforma-en-linea/app/operaciones.js',
  '/space.med/plataforma-en-linea/comun/dossier-finanzas.mjs', '/space.med/plataforma-en-linea/comun/promocion-finanzas.mjs', '/space.med/plataforma-en-linea/comun/puente-finanzas.mjs', '/space.med/plataforma-en-linea/marca/space-med-simbolo-animado.svg', '/space.med/plataforma-en-linea/marca/space-med-logotipo.svg', '/space.med/plataforma-en-linea/marca/imagen-orbitas.svg', '/space.med/plataforma-en-linea/marca/space-med-simbolo.svg',
  '/space.med/plataforma-en-linea/marca/icono-app.svg', '/space.med/plataforma-en-linea/marca/space-med-logo.svg', '/space.med/plataforma-en-linea/favicon.svg'];
self.addEventListener('install', (e) => {
  // si falta algún fichero, se instala igual con lo que haya (antes un 404 dejaba el service worker viejo para siempre)
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(BASE.map((u) => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/space.med/plataforma-en-linea/api/') || u.pathname === '/mcp' || u.pathname.startsWith('/mcp/')) return;
  const pedir = e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(pedir.then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })));
});
