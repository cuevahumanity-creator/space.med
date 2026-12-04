// space.med · app · «Vista móvil / Vista escritorio» en el navegador del ordenador.
// La vista móvil NO estrecha la web: carga la app de verdad dentro de un marco de teléfono (iframe de 390 × 844 por defecto),
// así las pestañas inferiores, las hojas y menús con position: fixed, la bienvenida y la sesión funcionan como en un móvil y se
// quedan dentro del marco. Se recuerda en localStorage («sm-app-vista») y se fuerza con ?vista=movil o ?vista=escritorio.
const K = 'sm-app-vista';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const ss = { del: (k) => { try { sessionStorage.removeItem(k); } catch {} } };
export const DISPOSITIVOS = [
  { id: 'iphone', nombre: 'iPhone 15 · 390 × 844', w: 390, h: 844 },
  { id: 'android', nombre: 'Android · 412 × 915', w: 412, h: 915 },
  { id: 'pequeno', nombre: 'Pequeño · 360 × 740', w: 360, h: 740 }
];

const qs = new URLSearchParams(location.search);
const pedida = qs.get('vista');
if (pedida === 'movil' || pedida === 'escritorio') {
  ls.set(K, pedida); if (pedida === 'movil') ss.del('sm-splash');
  qs.delete('vista'); history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
}
/** dentro del marco (la app que se ve en el teléfono) */
export const EN_MARCO = window.top !== window && qs.has('marco');
const anchoEscritorio = () => matchMedia('(min-width: 760px)').matches;
/** «marco»: esta ventana enseña el teléfono · «enmarco»: esta es la app dentro del teléfono · «normal»: la app tal cual */
export const MODO = EN_MARCO ? 'enmarco' : ls.get(K) === 'movil' && anchoEscritorio() ? 'marco' : 'normal';
if (MODO === 'enmarco') document.documentElement.classList.add('en-marco');

/** cambia de vista y recarga la ventana de arriba (desde el marco o desde la web) */
export function irAVista(v) {
  ls.set(K, v); if (v === 'movil') ss.del('sm-splash');
  const arriba = window.top;
  const hash = (EN_MARCO ? location.hash : arriba.location.hash) || '#/inicio';
  if (arriba.location.pathname + arriba.location.search === '/space.med/plataforma-en-linea/app/') { arriba.history.replaceState(null, '', '/space.med/plataforma-en-linea/app/' + hash); arriba.location.reload(); }
  else arriba.location.replace('/space.med/plataforma-en-linea/app/' + hash);
}
/** ruta base de la app en esta ventana (conserva ?marco=1 dentro del teléfono) */
export const baseApp = () => '/space.med/plataforma-en-linea/app/' + (EN_MARCO ? '?marco=1' : '');

const svg = (d) => `<svg class="ic s" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICO = { movil: svg('M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2'), escritorio: svg('M2 4h20v12H2zM8 21h8M12 16v5'), recargar: svg('M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6') };

// ———————————————————————————— el escenario con el teléfono (ventana de arriba) ————————————————————————————
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function montarMarco() {
  document.body.classList.add('modo-marco');
  document.getElementById('splash')?.remove();
  const disp = DISPOSITIVOS.find((d) => d.id === ls.get('sm-app-dispositivo')) || DISPOSITIVOS[0];
  const e = document.createElement('div'); e.className = 'escenario';
  e.innerHTML = `<header class="esc-barra">
      <a class="esc-marca" href="/space.med/plataforma-en-linea/app/?vista=escritorio" title="Volver a la vista de escritorio"><img src="/space.med/plataforma-en-linea/marca/space-med-simbolo.svg" alt=""><span><b>space.med</b><i>Vista móvil</i></span></a>
      <span class="sp"></span>
      <label class="esc-disp"><span class="dim">Dispositivo</span><select id="escDisp">${DISPOSITIVOS.map((d) => `<option value="${d.id}" ${d.id === disp.id ? 'selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></label>
      <button class="btn fant peq" id="escRecargar" title="Recargar la app del teléfono">${ICO.recargar} Recargar</button>
      <div class="conmutador" role="group" aria-label="Vista"><button class="on" aria-pressed="true">${ICO.movil} Móvil</button><button id="escEscritorio" aria-pressed="false">${ICO.escritorio} Escritorio</button></div>
    </header>
    <main class="esc-centro"><div class="esc-caja" id="escCaja"><div class="esc-escala" id="escEscala"><div class="esc-telefono" id="escTel" style="--w:${disp.w}px;--h:${disp.h}px">
      <div class="esc-isla" aria-hidden="true"></div>
      <iframe id="escApp" title="App del inversor en vista móvil" src="/space.med/plataforma-en-linea/app/?marco=1${esc(location.hash || '#/inicio')}" allow="clipboard-write"></iframe>
    </div></div></div>
    <aside class="esc-nota" id="escNota"><b>Es la app móvil de verdad</b>: pestañas, hojas, avisos y firma funcionan dentro del teléfono con tu misma sesión.
      <span id="escRed"></span></aside></main>`;
  document.body.append(e);
  const tel = e.querySelector('#escTel'), esc2 = e.querySelector('#escEscala'), app = e.querySelector('#escApp');
  const ajustar = () => {
    const w = parseInt(getComputedStyle(tel).getPropertyValue('--w')), h = parseInt(getComputedStyle(tel).getPropertyValue('--h'));
    const disp = window.innerHeight - 64 - 36, ancho = window.innerWidth - 40;
    const k = Math.min(1, disp / (h + 28), ancho / (w + 28));
    esc2.style.transform = `scale(${k.toFixed(4)})`;
    const caja = e.querySelector('#escCaja'); caja.style.width = `${Math.ceil((w + 28) * k)}px`; caja.style.height = `${Math.ceil((h + 28) * k)}px`;
  };
  ajustar(); addEventListener('resize', ajustar);
  e.querySelector('#escDisp').onchange = (ev) => { const d = DISPOSITIVOS.find((x) => x.id === ev.target.value); ls.set('sm-app-dispositivo', d.id); tel.style.setProperty('--w', d.w + 'px'); tel.style.setProperty('--h', d.h + 'px'); ajustar(); };
  e.querySelector('#escRecargar').onclick = () => app.contentWindow.location.reload();
  e.querySelector('#escEscritorio').onclick = () => irAVista('escritorio');
  // la dirección de arriba sigue a la del teléfono (recargar te deja en la misma pantalla)
  app.addEventListener('load', () => {
    const w = app.contentWindow;
    const seguir = () => { if (w.location.hash) history.replaceState(null, '', '/space.med/plataforma-en-linea/app/' + w.location.hash); document.title = (w.document.title || 'space.med') + ' · vista móvil'; };
    seguir(); w.addEventListener('hashchange', seguir);
  });
  addEventListener('hashchange', () => { if (app.contentWindow.location.hash !== location.hash) app.contentWindow.location.hash = location.hash; });
  // cómo abrirla en un móvil de verdad (lo dice el servidor: IP del equipo y si escucha en la red local)
  fetch('/space.med/plataforma-en-linea/api/app/red', { headers: { 'X-SM-Canal': 'app' } }).then((r) => r.json()).then((r) => {
    const n = e.querySelector('#escRed'); if (!n || !r.ips) return;
    n.innerHTML = r.red ? `<br>En tu móvil (misma Wi-Fi): ${r.ips.map((ip) => `<b class="mono">http://${esc(ip)}:${r.puerto}/app/</b>`).join(' · ')}`
      : `<br>Para abrirla en tu móvil de verdad arranca con <b class="mono">INICIAR-SPACE-MED.cmd red</b> y entra en <b class="mono">http://${esc(r.ips[0] || 'IP-del-PC')}:${r.puerto}/app/</b> desde la misma Wi-Fi.`;
  }).catch(() => {});
}
