/* space.med · versión EN LÍNEA sin servidor (GitHub Pages). Sirve desde ficheros las respuestas reales de la API grabadas
   el 4-dic-2026 recorriendo la consola, la app y el laboratorio. Es de solo lectura: las acciones no se guardan. */
(() => {
  'use strict';
  const BASE = '/space.med/plataforma-en-linea';
  const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
  const original = window.fetch.bind(window);
  const canalDe = (init) => { const hd = init?.headers; let c = null; if (hd) c = typeof hd.get === 'function' ? hd.get('X-SM-Canal') : hd['X-SM-Canal'] || hd['x-sm-canal']; return c || document.querySelector('meta[name="sm-canal"]')?.content || 'app'; };
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
  const indice = original(`${BASE}/demo-api/indice.json`).then((r) => r.json()).then((l) => new Set(l)).catch(() => null);
  const leer = async (clave) => { const h = fnv(clave), ix = await indice; if (ix && !ix.has(h)) return null; try { const r = await original(`${BASE}/demo-api/${h}.json`); if (!r.ok) return null; return await r.json(); } catch { return null; } };
  window.fetch = async (entrada, init = {}) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada.url, location.href), i = url.pathname.indexOf('/api/');
    if (i < 0 || url.origin !== location.origin) return original(entrada, init);
    const metodo = (init.method || (typeof entrada !== 'string' && entrada.method) || 'GET').toUpperCase(), ruta = url.pathname.slice(i) + url.search, canal = canalDe(init);
    const r = (await leer(`${metodo} ${canal} ${ruta}`)) || (metodo === 'GET' ? await leer(`GET * ${ruta}`) : null);
    if (r) return new Response(r.b, { status: r.s, headers: { 'content-type': 'application/json' } });
    if (metodo !== 'GET') { avisar(); return json({ error: 'Versión en línea de solo lectura: esta acción no se guarda. Para usarla, ejecuta la plataforma en local.' }, 409); }
    return json({ error: 'Sin datos en la versión en línea para esta vista.' }, 404);
  };
  // tiempo real: sin servidor no hay eventos; la conexión se da por abierta y en silencio
  window.EventSource = class { constructor(u) { this.url = u; this.readyState = 1; setTimeout(() => { try { this.onopen?.({}); } catch {} }, 30); } addEventListener() {} removeEventListener() {} close() { this.readyState = 2; } };
  if (navigator.serviceWorker) { try { navigator.serviceWorker.register = () => Promise.resolve({ update() {}, unregister() {} }); } catch {} }
  // imágenes que piden la API directamente (planos SVG): se sirven desde la grabación
  const arreglar = async (img) => { const s = img.getAttribute('src'); if (!s || !s.includes('/api/') || img.dataset.smDemo) return; img.dataset.smDemo = '1';
    try { const r = await window.fetch(s); if (!r.ok) return; const t = await r.text(); img.src = URL.createObjectURL(new Blob([t], { type: t.trimStart().startsWith('<') ? 'image/svg+xml' : 'application/octet-stream' })); } catch {} };
  new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'attributes') { if (m.target.tagName === 'IMG') arreglar(m.target); continue; }
    for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.tagName === 'IMG') arreglar(n); n.querySelectorAll?.('img').forEach(arreglar); } } })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  // aviso fijo y discreto
  let aviso = null; const avisar = () => { if (!aviso) return; aviso.classList.add('sm-demo-pulso'); setTimeout(() => aviso.classList.remove('sm-demo-pulso'), 1600); };
  const poner = () => { if (document.getElementById('sm-demo')) return; const css = document.createElement('style');
    css.textContent = '#sm-demo{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483000;background:rgba(6,18,34,.92);color:#DCE8F6;border:1px solid rgba(0,216,164,.45);border-radius:999px;padding:7px 16px;font:600 12.5px/1.3 Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);pointer-events:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}#sm-demo b{color:#00D8A4}#sm-demo.sm-demo-pulso{border-color:#F0B429;color:#FFE3A3}';
    aviso = document.createElement('div'); aviso.id = 'sm-demo'; aviso.innerHTML = '<b>Versión en línea</b> · solo lectura · datos de demostración del 4-dic-2026 · dinero simulado';
    document.head.append(css); document.body.append(aviso); };
  const enMarco = (() => { try { return window.self !== window.top; } catch { return true; } })(); // dentro del teléfono de la vista móvil: un solo aviso, el de fuera
  if (!enMarco) { if (document.body) poner(); else document.addEventListener('DOMContentLoaded', poner); }
})();
