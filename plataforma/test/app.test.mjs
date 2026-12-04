// Sesión B · app del inversor: cuenta simulada, movimientos unificados, mercado (libro de órdenes), rendimientos, lanzamientos,
// huchas con reglas que PROPONEN (la persona aprueba), analítica, favoritos y entrada con Sign-In with Ethereum.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { comprarOferta, crearOferta, cancelarOferta } from '../lib/derivados.mjs';
import * as APP from '../lib/rutas/20-app.mjs';
import { nuevaClave, direccionDeClave, firmarMensaje } from '../public/comun/cripto/eth.mjs';

const abrir = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-app-')); const libro = new Libro(dir); return { dir, libro, soc: new Sociedad(dir, libro) }; };
const atrapa = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('se esperaba un error'); };
const tipos = (libro) => libro.asientos.map((a) => a.tipo);

test('cuenta simulada: añadir y retirar exigen KYC, dejan asiento y aparecen en los movimientos', () => {
  const { soc, libro } = abrir();
  const x = soc.inv.get('inv-demo'); const antes = x.saldo;
  const r = APP.ingresar(soc, 'inv-demo', { importe: 1500, metodo: 'sepa' });
  assert.equal(r.saldo, antes + 150000);
  assert.ok(tipos(libro).includes('app.cuenta.ingreso'));
  assert.equal(atrapa(() => APP.retirar(soc, 'inv-demo', { importe: 9999999 })).estado, 400);
  APP.retirar(soc, 'inv-demo', { importe: 500 });
  assert.equal(soc.inv.get('inv-demo').saldo, antes + 100000);
  const pend = soc.E.inversores.find((y) => y.kyc.estado !== 'verificado');
  if (pend) assert.equal(atrapa(() => APP.ingresar(soc, pend.id, { importe: 100 })).estado, 403);
  const m = APP.movimientos(soc, 'inv-demo');
  assert.ok(m.movimientos.some((y) => y.tipo === 'cuenta' && y.importe === 150000));
  assert.ok(m.movimientos.some((y) => y.tipo === 'orden'), 'las órdenes de la demostración se unifican');
  assert.ok(m.resumen.orden.n >= 1);
});

test('inicio: saldo total = cartera + cuenta + huchas, con serie por periodo que acaba en el total', () => {
  const { soc } = abrir();
  for (const periodo of ['1S', '1M', '3M', '1A', 'TODO']) {
    const r = APP.resumen(soc, 'inv-demo', { periodo });
    assert.equal(r.serie.length, 60);
    assert.equal(r.serie.at(-1)[1], r.total);
    assert.equal(r.total, soc.cartera('inv-demo').total + r.cuenta + r.huchas);
    assert.ok(r.fuente && r.evidencia);
  }
});

test('mercado: libro de órdenes con profundidad; una puja que cruza con una oferta se casa y transmite en el libro', () => {
  const { soc, libro } = abrir();
  const pos = soc.E.posiciones.find((p) => p.tramo === 'CALA-FAB' && p.estado === 'viva' && p.inversor !== 'inv-demo' && p.participaciones > 20);
  const o = crearOferta(soc, pos.inversor, { posicion: pos.id, participaciones: 5, precioPct: 98 });
  const lib = APP.libroOrdenes(soc, 'CALA-FAB', 'inv-demo');
  assert.ok(lib.profundidad.ventas.some((n) => n.precioPct === 98));
  assert.equal(lib.mejorVenta <= 98, true);
  assert.equal(atrapa(() => APP.pujar(soc, 'inv-demo', 'CALA-FAB', { participaciones: 10, precioPct: 99 }, { comprarOferta })).estado, 412, 'pide consentimiento');
  const b = APP.pujar(soc, 'inv-demo', 'CALA-FAB', { participaciones: 10, precioPct: 99, consentimiento: ['mercado'] }, { comprarOferta });
  assert.ok(b.ejecuciones.some((e) => e.oferta === o.id));
  assert.equal(soc.E.secundario.find((y) => y.id === o.id).estado, 'vendida');
  assert.ok(tipos(libro).includes('secundario.transmision') && tipos(libro).includes('app.mercado.casada'));
  // el resto de la puja queda en el libro de compras y un titular le puede vender
  const lib2 = APP.libroOrdenes(soc, 'CALA-FAB', 'inv-demo');
  assert.ok(lib2.profundidad.compras.some((n) => n.precioPct === 99));
  const vendedor = soc.E.posiciones.find((p) => p.tramo === 'CALA-FAB' && p.estado === 'viva' && p.inversor !== 'inv-demo' && p.participaciones >= b.participaciones);
  const r = APP.venderAPuja(soc, vendedor.inversor, b.id, { posicion: vendedor.id }, { crearOferta, comprarOferta, cancelarOferta });
  assert.equal(r.puja.estado, 'ejecutada');
  assert.ok(APP.movimientos(soc, 'inv-demo').movimientos.some((m) => m.tipo === 'mercado' && m.importe < 0));
  assert.ok(APP.mercado(soc, 'inv-demo').length > 0);
});

test('rendimientos: cada tramo es un producto con riesgo, plazo, acción y evidencia', () => {
  const { soc } = abrir();
  const l = APP.productos(soc);
  assert.equal(l.length, soc.E.tramos.length);
  for (const p of l) { assert.ok(['prudente', 'equilibrado', 'dinamico'].includes(p.banda)); assert.ok(['invertir', 'lanzamiento', 'mercado', 'ver'].includes(p.accion)); assert.ok(p.evidencia); }
  assert.ok(l.some((p) => p.accion === 'invertir'));
  assert.ok(l.filter((p) => p.promo.real).every((p) => p.accion !== 'invertir'), 'las operaciones reales no se invierten desde aquí');
});

test('lanzamientos: reserva no vinculante con KYC y acceso anticipado si hay agente', () => {
  const { soc, libro } = abrir();
  const l = APP.lanzamientos(soc, 'inv-demo');
  const real = l.operaciones.find((o) => o.real && o.estado === 'proximamente');
  assert.ok(real, 'Bellavista o Badia Blava aparecen como próximas');
  assert.equal(l.anticipado, false);
  assert.equal(atrapa(() => APP.reservar(soc, 'inv-demo', real.id, { importe: 5000 })).estado, 412);
  const r = APP.reservar(soc, 'inv-demo', real.id, { importe: 5000, consentimiento: ['no-vinculante'] }, { tieneAgente: () => true });
  assert.equal(r.vinculante, false); assert.equal(r.anticipado, true);
  assert.ok(tipos(libro).includes('app.lanzamiento.reserva'));
  assert.equal(APP.lanzamientos(soc, 'inv-demo', { tieneAgente: () => true }).operaciones.find((o) => o.id === real.id).miReserva.puesto, 1);
  assert.equal(atrapa(() => APP.reservar(soc, 'inv-demo', real.id, { importe: 5000, consentimiento: ['no-vinculante'] })).estado, 409);
});

test('huchas: aportación periódica desde la cuenta y autoinversión que PROPONE; al aceptar se prepara una orden normal', () => {
  const { soc, libro } = abrir();
  APP.ingresar(soc, 'inv-demo', { importe: 3000 });
  const h = APP.crearHucha(soc, 'inv-demo', { nombre: 'Casa 2030', aportacion: 600, frecuencia: 'mensual', reglas: { autoinvertir: true, umbral: 1000, riesgoMax: 5, plazoMax: 24 } });
  assert.equal(APP.procesarHuchas(soc, Date.now()), 0, 'aún no toca');
  assert.equal(APP.procesarHuchas(soc, Date.now() + 31 * 86400000), 1);
  assert.equal(h.saldo, 60000);
  const { propuesta } = APP.moverHucha(soc, 'inv-demo', h.id, { importe: 500 });
  assert.ok(propuesta, 'al pasar el umbral las reglas proponen');
  assert.ok(['pendiente', 'sin-producto'].includes(propuesta.estado));
  assert.ok(tipos(libro).includes('app.autoinversion.propuesta'));
  if (propuesta.estado === 'pendiente') {
    const saldoHucha = h.saldo;
    const { orden } = APP.aceptarPropuesta(soc, 'inv-demo', propuesta.id);
    assert.equal(orden.estado, 'preparada', 'la orden queda para que el inversor la revise y la firme');
    assert.equal(orden.metodo, 'saldo');
    assert.equal(h.saldo, saldoHucha - propuesta.importe);
    assert.equal(atrapa(() => APP.aceptarPropuesta(soc, 'inv-demo', propuesta.id)).estado, 409);
  }
  APP.cerrarHucha(soc, 'inv-demo', h.id);
  assert.equal(h.estado, 'cerrada'); assert.equal(h.saldo, 0);
});

test('analítica y favoritos', () => {
  const { soc } = abrir();
  const a = APP.analitica(soc, 'inv-demo');
  const suma = (l) => l.reduce((x, y) => x + y.v, 0);
  assert.equal(suma(a.porRiesgo), a.invertido); assert.equal(suma(a.porRegion), a.invertido);
  assert.ok(a.concentracion.hhi > 0 && a.concentracion.hhi <= 1);
  const f = APP.alternarFavorito(soc, 'inv-demo', 'CALA-FAB');
  assert.equal(f.favorito, true);
  assert.equal(APP.favoritosDe(soc, 'inv-demo')[0].tipo, 'tramo');
  assert.equal(APP.alternarFavorito(soc, 'inv-demo', 'CALA-FAB').favorito, false);
  assert.equal(atrapa(() => APP.alternarFavorito(soc, 'inv-demo', 'NADA')).estado, 404);
});

test('Sign-In with Ethereum: solo entra una billetera verificada de un inversor, con firma del reto', () => {
  const { soc } = abrir();
  const clave = nuevaClave(); const dir = direccionDeClave(clave);
  // vincula la billetera a Laura con el reto de siempre (EIP-4361)
  const v = soc.retoBilletera('inv-demo', dir, { dominio: 'localhost', uri: 'http://localhost' });
  soc.vincularBilletera('inv-demo', { direccion: dir, firma: firmarMensaje(v.mensaje, clave), tipo: 'space-dev' });
  const r = APP.retoSiwe({ direccion: dir, host: 'localhost' });
  assert.match(r.mensaje, /wants you to sign in with your Ethereum account/);
  const otra = nuevaClave();
  assert.equal(atrapa(() => APP.comprobarSiwe(soc, { direccion: dir, firma: firmarMensaje(r.mensaje, otra), host: 'localhost' })).estado, 401);
  const r2 = APP.retoSiwe({ direccion: dir, host: 'localhost' });
  const ok = APP.comprobarSiwe(soc, { direccion: dir, firma: firmarMensaje(r2.mensaje, clave), host: 'localhost' });
  assert.equal(ok.inversor.id, 'inv-demo');
  // el reto es de un solo uso
  assert.equal(atrapa(() => APP.comprobarSiwe(soc, { direccion: dir, firma: firmarMensaje(r2.mensaje, clave), host: 'localhost' })).estado, 410);
  // una billetera sin vincular no entra
  const suelta = nuevaClave(); const d2 = direccionDeClave(suelta);
  const r3 = APP.retoSiwe({ direccion: d2, host: 'localhost' });
  assert.equal(atrapa(() => APP.comprobarSiwe(soc, { direccion: d2, firma: firmarMensaje(r3.mensaje, suelta), host: 'localhost' })).estado, 404);
});

test('fallo del perfil: el selector de tema no puede capturar los clics de toda la página', () => {
  // Causa: $$('[data-tema]') también encontraba <html data-tema="noche"> y le ponía un onclick que repintaba la vista con
  // cada clic; al tocar el desplegable de inversores se destruía antes de poder elegir (nunca llegaba a /api/dev/entrar).
  const fuente = fs.readFileSync(new URL('../public/app/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(fuente, /\$\$\(\s*'\[data-tema\]'\s*\)/, 'no se busca [data-tema] en todo el documento');
  const html = fs.readFileSync(new URL('../public/app/index.html', import.meta.url), 'utf8');
  assert.match(html, /<html[^>]*data-tema=/, 'el documento sigue usando data-tema para el tema');
});

// —— de extremo a extremo: el servidor real con los módulos de rutas ——
import { spawn } from 'node:child_process';
async function servidor() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-app-srv-'));
  const puerto = 18300 + Math.floor(Math.random() * 600);
  const p = spawn(process.execPath, ['server.mjs', '--dev', `--puerto=${puerto}`, `--datos=${dir}`], { cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'pipe'] });
  let salida = ''; p.stdout.on('data', (d) => (salida += d)); p.stderr.on('data', (d) => (salida += d));
  for (let i = 0; i < 100 && !/space\.med .* http/.test(salida); i++) await new Promise((r) => setTimeout(r, 100));
  const base = `http://127.0.0.1:${puerto}`;
  const tarro = {};
  const pedir = async (ruta, { metodo = 'GET', cuerpo } = {}) => {
    const r = await fetch(base + ruta, { method: metodo, headers: { 'X-SM-Canal': 'app', 'Content-Type': 'application/json', Cookie: Object.entries(tarro).map(([k, v]) => `${k}=${v}`).join('; ') }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    for (const c of r.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) tarro[k] = v; else delete tarro[k]; }
    const j = await r.json().catch(() => ({})); return { estado: r.status, j };
  };
  const asientos = () => fs.readFileSync(path.join(dir, 'libro.jsonl'), 'utf8').trim().split(/\r?\n/).map((l) => JSON.parse(l));
  return { p, pedir, base, asientos, salida: () => salida };
}

test('servidor: cambiar de inversor en la app abre la sesión del elegido y queda en el libro', async () => {
  const S = await servidor();
  try {
    assert.equal((await S.pedir('/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'inversor', inversor: 'inv-demo' } })).estado, 200);
    assert.equal((await S.pedir('/api/yo')).j.sesion.inversor, 'inv-demo');
    assert.equal((await S.pedir('/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'inversor', inversor: 'inv-i3' } })).estado, 200);
    assert.equal((await S.pedir('/api/yo')).j.sesion.inversor, 'inv-i3');
    assert.equal((await S.pedir('/api/yo/perfil')).j.id, 'inv-i3');
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(S.asientos().some((a) => a.tipo === 'acceso.entrada' && a.objeto === 'inv-i3' && a.datos.canal === 'app'), 'el cambio queda en el libro');
    const acc = await S.pedir('/api/app/acceso');
    assert.equal(acc.j.dev, true);
    for (const r of ['/api/app/resumen?periodo=1M', '/api/app/movimientos', '/api/app/productos', '/api/app/lanzamientos', '/api/app/mercado', '/api/app/mercado/CALA-FAB', '/api/app/huchas', '/api/app/analitica', '/api/app/favoritos']) {
      const x = await S.pedir(r); assert.equal(x.estado, 200, r + ' → ' + JSON.stringify(x.j));
    }
  } finally { S.p.kill(); }
});

test('servidor: entrar con Sign-In with Ethereum abre la sesión de la app sin contraseña', async () => {
  const S = await servidor();
  try {
    const clave = nuevaClave(); const dir = direccionDeClave(clave);
    await S.pedir('/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'inversor', inversor: 'inv-i2' } });
    const v = await S.pedir('/api/yo/billetera/reto', { metodo: 'POST', cuerpo: { direccion: dir } });
    assert.equal((await S.pedir('/api/yo/billetera/vincular', { metodo: 'POST', cuerpo: { direccion: dir, firma: firmarMensaje(v.j.mensaje, clave), tipo: 'space-dev' } })).estado, 200);
    await S.pedir('/api/salir', { metodo: 'POST', cuerpo: {} });
    assert.equal((await S.pedir('/api/yo')).estado, 401);
    const r = await S.pedir('/api/app/siwe/reto', { metodo: 'POST', cuerpo: { direccion: dir } });
    const e = await S.pedir('/api/app/siwe/entrar', { metodo: 'POST', cuerpo: { direccion: dir, firma: firmarMensaje(r.j.mensaje, clave) } });
    assert.equal(e.estado, 200, JSON.stringify(e.j));
    assert.equal((await S.pedir('/api/yo')).j.sesion.inversor, 'inv-i2');
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(S.asientos().some((a) => a.tipo === 'acceso.siwe' && a.objeto === 'inv-i2' && a.datos.direccion.toLowerCase() === dir.toLowerCase()), 'la entrada SIWE queda en el libro');
  } finally { S.p.kill(); }
});

// —— vista móvil / escritorio en el navegador del ordenador ——
async function cargarVista({ search = '', hash = '#/inicio', guardado = null, ancho = 1400, enIframe = false }, n) {
  const almacen = new Map(guardado ? [['sm-app-vista', guardado]] : []), sesion = new Map([['sm-splash', '1']]);
  const urls = [];
  const win = { location: { search, hash, pathname: '/app/' }, history: { replaceState: (_, __, u) => urls.push(u) },
    localStorage: { getItem: (k) => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)) },
    sessionStorage: { removeItem: (k) => sesion.delete(k) }, matchMedia: (q) => ({ matches: ancho >= +q.match(/\d+/)[0] }),
    document: { documentElement: { classList: { clases: new Set(), add(c) { this.clases.add(c); } } } } };
  win.window = win; win.top = enIframe ? {} : win;
  const antes = {}; for (const k of Object.keys(win)) { antes[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: win[k], configurable: true, writable: true }); }
  try { const m = await import(`../public/app/vista.js?caso=${n}`); return { m, almacen, sesion, urls, clases: win.document.documentElement.classList.clases }; }
  finally { for (const [k, d] of Object.entries(antes)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } }
}
test('vista: ?vista=movil en el ordenador enseña el marco, se recuerda y limpia la dirección; en un móvil real no hay marco', async () => {
  const a = await cargarVista({ search: '?vista=movil', hash: '#/mercado' }, 1);
  assert.equal(a.m.MODO, 'marco'); assert.equal(a.almacen.get('sm-app-vista'), 'movil');
  assert.equal(a.urls.at(-1), '/app/#/mercado', 'quita ?vista de la dirección');
  assert.equal(a.sesion.has('sm-splash'), false, 'vuelve a enseñar la bienvenida en el teléfono');
  const b = await cargarVista({ guardado: 'movil', ancho: 390 }, 2);
  assert.equal(b.m.MODO, 'normal', 'un móvil de verdad usa la app tal cual');
  const c = await cargarVista({ search: '?vista=escritorio', guardado: 'movil' }, 3);
  assert.equal(c.m.MODO, 'normal'); assert.equal(c.almacen.get('sm-app-vista'), 'escritorio');
});
test('vista: dentro del marco la app es la móvil (marca en-marco y conserva ?marco=1 al recargar)', async () => {
  const d = await cargarVista({ search: '?marco=1', guardado: 'movil', ancho: 390, enIframe: true }, 4);
  assert.equal(d.m.MODO, 'enmarco'); assert.ok(d.clases.has('en-marco')); assert.equal(d.m.baseApp(), '/app/?marco=1');
  const html = fs.readFileSync(new URL('../public/app/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="vistaBtn"/); assert.match(html, /app-vista\.css/);
  const sw = fs.readFileSync(new URL('../public/app/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /\/app\/vista\.js/);
});
test('servidor: /api/app/red dice la IP local y si se escucha en la red (para abrir la app en el móvil)', async () => {
  const S = await servidor();
  try { const r = await S.pedir('/api/app/red'); assert.equal(r.estado, 200); assert.ok(Array.isArray(r.j.ips)); assert.equal(r.j.red, false); assert.ok(r.j.puerto > 0); assert.match(r.j.aviso, /contraseñas/); }
  finally { S.p.kill(); }
});
