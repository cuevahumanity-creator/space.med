// space.med · app · acceso: sesión por canal (cookie sm_app), entrada sin contraseña con Sign-In with Ethereum (billetera del
// navegador o la de este dispositivo), entrada de desarrollo y cambio de inversor.
//
// Ojo: las cookies NO se separan por puerto. 127.0.0.1:8120 y cualquier otra instancia en 127.0.0.1 (8131, 8132…) comparten la
// cookie «sm_app»: entrar en una cambia la sesión de las otras. vigilarSesion() lo detecta y lo avisa en vez de mezclar datos.
import { api, h, $, $$, toast, icon, corto, iniciales, esc } from '/space.med/plataforma-en-linea/comun/sm.js';
import { firmarMensaje } from '/space.med/plataforma-en-linea/comun/cripto/eth.mjs';
import { ico } from '/space.med/plataforma-en-linea/app/graficos.js';
import { baseApp } from '/space.med/plataforma-en-linea/app/vista.js';

const K_ELEGIDO = 'sm-app-inversor', K_SALIDA = 'sm-app-salida';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };

export async function acceso() {
  try { return await api('/space.med/plataforma-en-linea/api/app/acceso'); } catch { return { dev: true, siwe: false }; }
}
async function yo() { try { return (await api('/space.med/plataforma-en-linea/api/yo')).sesion; } catch (e) { if (e.estado === 401) return null; throw e; } }

/** entrada de desarrollo: abre la sesión y COMPRUEBA que el servidor la ha abierto para ese inversor */
export async function entrarDev(inversor, como = null) {
  await api('/space.med/plataforma-en-linea/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'inversor', inversor, como } });
  const s = await yo();
  if (!s || s.inversor !== inversor) throw new Error('El servidor no ha abierto la sesión de ese inversor. Vuelve a intentarlo.');
  ls.set(K_ELEGIDO, inversor); ls.set(K_SALIDA, null);
  return s;
}

/** decide la sesión al arrancar. Devuelve la sesión del inversor o null (hay que enseñar la pantalla de entrada). */
export async function iniciarSesion(S) {
  S.acceso = await acceso();
  const qs = new URLSearchParams(location.search);
  const como = qs.get('como');
  if (como && S.acceso.dev) { await entrarDev(como, 'consola').catch((e) => toast(e.message, 'bad')); history.replaceState(null, '', baseApp() + location.hash); }
  let s = await yo();
  if (s && s.perfil === 'inversor') return s;
  if (!S.acceso.dev || ls.get(K_SALIDA) === '1' || location.hash.startsWith('#/entrar')) return null;
  try { s = await entrarDev(ls.get(K_ELEGIDO) || 'inv-demo'); } catch { s = await entrarDev('inv-demo').catch(() => null); }
  return s;
}

/** si otra pestaña (u otra instancia en otro puerto del mismo equipo) cambia la cookie, se avisa y se recarga en limpio */
export function vigilarSesion(S) {
  let comprobando = false;
  const comprobar = async () => {
    if (comprobando || document.hidden || !S.yo) return; comprobando = true;
    try {
      const s = await yo();
      if (!s) { toast('La sesión ha caducado o se ha cerrado en otra pestaña.', 'warn', 6000); setTimeout(() => location.reload(), 1200); }
      else if (s.inversor !== S.yo.inversor) { toast(h`La sesión cambió fuera de esta pestaña: ahora eres <b>${s.nombre}</b>. Recargo para no mezclar datos.`, 'warn', 6000); setTimeout(() => location.reload(), 1400); }
    } catch { /* sin red: ya se reintentará */ } finally { comprobando = false; }
  };
  document.addEventListener('visibilitychange', comprobar);
  window.addEventListener('focus', comprobar);
  return comprobar;
}

export async function salir() {
  try { await api('/space.med/plataforma-en-linea/api/salir', { metodo: 'POST', cuerpo: {} }); } catch {}
  ls.set(K_SALIDA, '1');
  ir('#/entrar');
}
/** recarga la app limpia en una ruta (si cambia la dirección basta con replace; si no, hash + reload) */
function ir(hash) { const base = baseApp(); if (location.pathname + location.search === base) { history.replaceState(null, '', base + hash); location.reload(); } else location.replace(base + hash); }
const irDentro = () => { ls.set(K_SALIDA, null); ir('#/inicio'); };

// ———————————————————————————— cambiar de inversor (desarrollo) ————————————————————————————
export async function hojaCambiarInversor({ hoja, S }) {
  let devs; try { devs = await api('/space.med/plataforma-en-linea/api/dev/perfiles'); } catch { toast('El cambio de inversor solo existe en modo desarrollo.', 'warn'); return; }
  const H = hoja(String(h`<div class="fila sep"><h2 style="font-size:20px">Cambiar de inversor</h2><span class="pill amber">desarrollo · sin contraseña</span></div>
    <div class="dim" style="font-size:12.5px;margin:4px 0 10px">Cada entrada queda en el libro como <span class="mono">acceso.entrada</span>. En producción se entra con la billetera (Sign-In with Ethereum).</div>
    <input id="buscaInv" placeholder="Buscar por nombre, tipo o identificador" autocomplete="off">
    <div class="lista-inv" id="listaInv"></div>`));
  const pintar = (q = '') => {
    const t = q.toLowerCase().trim();
    const l = devs.inversores.filter((i) => !t || `${i.nombre} ${i.tipo} ${i.id}`.toLowerCase().includes(t));
    $('#listaInv', H.el).innerHTML = String(h`${l.slice(0, 80).map((i) => h`<button class="inv-op ${i.id === S.yo?.inversor ? 'actual' : ''}" data-inv="${i.id}"><span class="av">${iniciales(i.nombre)}</span><span class="sp"><b>${i.nombre}</b><span class="dim">${i.tipo} · KYC ${i.kyc} · ${i.id}</span></span>${i.id === S.yo?.inversor ? h`<span class="pill acc">ahora</span>` : icon('der', 's')}</button>`)}${l.length > 80 ? h`<div class="dim" style="padding:8px;font-size:12px">… y ${l.length - 80} más: afina la búsqueda</div>` : ''}${!l.length ? h`<div class="vacio">Nadie coincide</div>` : ''}`);
  };
  pintar();
  $('#buscaInv', H.el).oninput = (e) => pintar(e.target.value);
  H.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-inv]'); if (!b) return;
    if (b.dataset.inv === S.yo?.inversor) { H.cerrar(); return; }
    $$('[data-inv]', H.el).forEach((x) => (x.disabled = true)); b.classList.add('cargando');
    try { const s = await entrarDev(b.dataset.inv); toast(h`Ahora eres <b>${s.nombre}</b>`, 'ok'); irDentro(); }
    catch (err) { toast(err.message, 'bad', 6000); $$('[data-inv]', H.el).forEach((x) => (x.disabled = false)); b.classList.remove('cargando'); }
  });
  setTimeout(() => $('#buscaInv', H.el)?.focus(), 60);
}

// ———————————————————————————— pantalla de entrada ————————————————————————————
const hexUtf8 = (t) => '0x' + Array.from(new TextEncoder().encode(t), (x) => x.toString(16).padStart(2, '0')).join('');
async function entrarSiwe(direccion, firmar) {
  const r = await api('/space.med/plataforma-en-linea/api/app/siwe/reto', { metodo: 'POST', cuerpo: { direccion } });
  const firma = await firmar(r.mensaje);
  const e = await api('/space.med/plataforma-en-linea/api/app/siwe/entrar', { metodo: 'POST', cuerpo: { direccion, firma } });
  ls.set(K_ELEGIDO, e.sesion.inversor);
  return e.sesion;
}
function billeterasDispositivo() {
  const l = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('sm-billetera-dev-')) { const w = JSON.parse(localStorage.getItem(k)); if (w?.direccion && w?.clave) l.push({ ...w, de: k.slice(17) }); } } } catch {}
  return l;
}
export async function vEntrar({ S, pinta }) {
  document.body.classList.add('sin-sesion');
  const acc = S.acceso || await acceso();
  const locales = billeterasDispositivo();
  let devs = null; if (acc.dev) devs = await api('/space.med/plataforma-en-linea/api/dev/perfiles').catch(() => null);
  pinta(h`<section class="entrada">
    <div class="entrada-marca"><img src="/space.med/plataforma-en-linea/marca/space-med-simbolo-animado.svg" alt="" width="84" height="84"><img src="/space.med/plataforma-en-linea/marca/space-med-logotipo.svg" alt="space.med" style="height:34px"><div class="eti">capital que se libera con evidencia</div></div>
    <div class="card entrada-card">
      <h1 style="font-size:24px">Entra en tu cuenta</h1>
      <div class="dim" style="font-size:13px;margin:4px 0 16px">Sin contraseña: firmas un mensaje <b>Sign-In with Ethereum</b> (EIP-4361) con tu billetera. Firmar no mueve fondos ni autoriza pagos.</div>
      <button class="btn med grande bloque" id="siweNav" ${window.ethereum ? '' : 'disabled'}>${icon('llave')} ${window.ethereum ? 'Entrar con la billetera del navegador' : 'No hay billetera en este navegador'}</button>
      ${!window.ethereum ? h`<div class="dim" style="font-size:12px;text-align:center;margin-top:6px">MetaMask, Rabby, Coinbase Wallet o cualquier billetera EIP-1193.</div>` : ''}
      ${locales.length ? h`<div class="eti" style="margin:16px 2px 6px">Billeteras de este dispositivo</div><div class="col g6">${locales.map((w) => h`<button class="inv-op" data-local="${w.direccion}"><span class="av">${ico('robot', 's')}</span><span class="sp"><b class="mono">${corto(w.direccion, 8)}</b><span class="dim">creada en este navegador · desarrollo</span></span>${icon('der', 's')}</button>`)}</div>` : ''}
      <div class="dim" style="font-size:11.5px;margin-top:12px">¿Primera vez? Entra una vez (desarrollo o tu gestor) y vincula tu billetera en <b>Perfil → Billetera</b>; a partir de ahí entras solo con ella.</div>
    </div>
    ${devs ? h`<div class="card entrada-card"><div class="fila sep"><b>Entrada de desarrollo</b><span class="pill amber">sin contraseña</span></div>
      <input id="buscaDev" placeholder="Buscar inversor…" style="margin-top:10px" autocomplete="off"><div class="lista-inv" id="listaDev" style="max-height:300px"></div></div>` : ''}
    <div class="dim" style="font-size:11px;text-align:center">space.med · modelo CUEVA · cada entrada queda en el libro</div>
  </section>`);
  const err = (e) => toast(e.message || 'Firma cancelada', 'bad', 6500);
  $('#siweNav')?.addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const [dir] = await window.ethereum.request({ method: 'eth_requestAccounts' });
      await entrarSiwe(dir, (m) => window.ethereum.request({ method: 'personal_sign', params: [hexUtf8(m), dir] }));
      irDentro();
    } catch (x) { err(x); b.disabled = false; }
  });
  $$('[data-local]').forEach((b) => b.addEventListener('click', async () => {
    const w = locales.find((y) => y.direccion === b.dataset.local); b.disabled = true;
    try { await entrarSiwe(w.direccion, async (m) => firmarMensaje(m, w.clave)); irDentro(); } catch (x) { err(x); b.disabled = false; }
  }));
  if (devs) {
    const pintar = (q = '') => { const t = q.toLowerCase(); $('#listaDev').innerHTML = String(h`${devs.inversores.filter((i) => !t || (i.nombre + ' ' + i.id).toLowerCase().includes(t)).slice(0, 40).map((i) => h`<button class="inv-op" data-inv="${i.id}"><span class="av">${iniciales(i.nombre)}</span><span class="sp"><b>${i.nombre}</b><span class="dim">${i.tipo} · KYC ${i.kyc}</span></span>${icon('der', 's')}</button>`)}`); };
    pintar(); $('#buscaDev').oninput = (e) => pintar(e.target.value);
    $('#listaDev').addEventListener('click', async (e) => { const b = e.target.closest('[data-inv]'); if (!b) return; b.disabled = true; try { await entrarDev(b.dataset.inv); irDentro(); } catch (x) { err(x); b.disabled = false; } });
  }
}
export { esc };
