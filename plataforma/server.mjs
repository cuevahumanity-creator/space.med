// space.med · servidor (Node ≥ 20, sin dependencias).
//   node server.mjs --dev --simular [--puerto=8120] [--datos=datos] [--red]
// --dev      entrada SIN contraseña (dirección, auditor, inversores). Solo para desarrollo.
// --simular  arranca el motor de la demostración (piezas, órdenes, rentas). Evidencia: simulado.
// --red      escucha en toda la red local (por defecto solo 127.0.0.1: sin contraseñas, mejor no exponerlo).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Libro, comprobarPrueba } from './lib/libro.mjs';
import { Sociedad, TEST } from './lib/sociedad.mjs';
import { Motor } from './lib/motor.mjs';
import { FASES, CAPAS, ESTADOS, TRAMOS, EV } from './lib/cueva.mjs';
import { ErrorApi, fallo, ahora } from './lib/util.mjs';
import { operaciones, operacion, registrarInteres, retirarInteres, aportarEvidencia, decidirElemento, registrarCertificacion, avanzarCertificacion, resolverHallazgo } from './lib/operaciones.mjs';
import { estadoPuente, prepararCompromiso, firmarCompromiso, declararGarantia, conciliarGarantia, emitirLlamada, declararPago, conciliarPago, marcarImpago, pagarDesdeSociedad, cerrarCaptacion, configurar } from './lib/puente.mjs';
import { MODELOS, resumen as resumenDer, detalle as detalleDer, proponer, unirse, votar, abrirVotacion, ofertas, crearOferta, comprarOferta, cancelarOferta } from './lib/derivados.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const ARG = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const PUERTO = +(ARG.puerto || process.env.PUERTO || 8121);
const DATOS = path.resolve(RAIZ, ARG.datos || 'datos');
const DEV = !!ARG.dev;
const HOST = ARG.red ? '0.0.0.0' : '127.0.0.1';
const VERSION = '0.8.0';

const libro = new Libro(DATOS);
const soc = new Sociedad(DATOS, libro);

// —— eventos en vivo (SSE) ——
const clientes = new Set();
function emitir(ev, { soloStaff = false, para = null } = {}) {
  const linea = `data: ${JSON.stringify(ev)}\n\n`;
  for (const c of clientes) if ((!soloStaff || c.staff) && (!para || c.inversor === para)) c.res.write(linea);
}
soc.onNotif = (inversor, n) => emitir({ tipo: 'notif', n }, { para: inversor });
libro.oyentes.add((a) => {
  if (a.tipo === 'libro.sello') return emitir({ tipo: 'sello', sello: { s: a.sello.s, raiz: a.sello.raiz, desde: a.sello.desde, hasta: a.sello.hasta } }, { soloStaff: true });
  emitir({ tipo: 'asiento', a: { n: a.n, ts: a.ts, tipo: a.tipo, objeto: a.objeto, actor: a.actor?.nombre || a.actor?.id, hash: a.hash.slice(0, 16), datos: resumenDatos(a.datos) } }, { soloStaff: true });
});
const resumenDatos = (d) => { const o = {}; for (const [k, v] of Object.entries(d || {})) if (v == null || typeof v !== 'object') o[k] = v; return o; };
const motor = new Motor(soc, { emitir: (ev) => emitir(ev) });
if (ARG.simular) motor.arrancar();
setInterval(() => emitir({ tipo: 'latido', ts: ahora() }), 20000).unref();

// —— sesiones (una cookie por canal: la consola y la app pueden estar abiertas a la vez con perfiles distintos) ——
const sesiones = new Map();
const PERFILES_DEV = [
  { perfil: 'direccion', nombre: 'Dirección space.med (dev)', desc: 'Todo: monitoriza, aprueba liberaciones y rentas, KYC, cumplimiento y auditoría.' },
  { perfil: 'auditor', nombre: 'Auditoría externa (dev)', desc: 'Solo lectura: libro mayor, sellos, verificación, inversores y tesorería.' },
  { perfil: 'inversor', nombre: 'Laura Ferrer · inversora (dev)', inversor: 'inv-demo', desc: 'La app móvil del inversor.' }
];
const leerCookie = (req, k) => (req.headers.cookie || '').split(/;\s*/).map((c) => c.split('=')).find(([n]) => n === k)?.[1];
const canalDe = (req, url) => (req.headers['x-sm-canal'] || url.searchParams.get('canal') || 'app') === 'consola' ? 'consola' : 'app';
function sesionDe(req, url) { const t = leerCookie(req, 'sm_' + canalDe(req, url)); return t ? sesiones.get(t) : null; }
const actorDe = (s) => ({ id: s.id, rol: s.perfil, nombre: s.nombre });
const esStaff = (s) => s && (s.perfil === 'direccion' || s.perfil === 'auditor');
const necesita = (s, ...perfiles) => { if (!s) fallo(401, 'Sin sesión'); if (perfiles.length && !perfiles.includes(s.perfil)) fallo(403, 'Tu perfil no puede hacer esto'); };

// —— utilidades HTTP ——
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const CABECERAS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'self'" };
function json(res, codigo, obj, extra = {}) { res.writeHead(codigo, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...CABECERAS, ...extra }); res.end(JSON.stringify(obj)); }
async function cuerpo(req) {
  let t = ''; for await (const c of req) { t += c; if (t.length > 1e6) fallo(413, 'Cuerpo demasiado grande'); }
  if (!t) return {};
  try { return JSON.parse(t); } catch { fallo(400, 'JSON no válido'); }
}

function estatico(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/consola' || p === '/app' || p === '/marca' || p === '/ficha') { res.writeHead(301, { Location: p + '/' }); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(RAIZ, 'public', path.normalize(p).replace(/^([/\\])+/, ''));
  if (!f.startsWith(path.join(RAIZ, 'public'))) { res.writeHead(403); return res.end(); }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('No encontrado'); }
    const ext = path.extname(f);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...CABECERAS, ...(p.endsWith('sw.js') ? { 'Service-Worker-Allowed': '/app/' } : {}) });
    fs.createReadStream(f).pipe(res);
  });
}

// —— rutas de la API ——
const R = [];
const ruta = (metodo, patron, fn) => R.push({ metodo, re: new RegExp('^' + patron.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

ruta('GET', '/api/salud', () => ({ ok: true, version: VERSION, dev: DEV, motor: motor.estado(), libro: { asientos: libro.asientos.length, sellos: libro.sellos.length } }));
ruta('GET', '/api/dev/perfiles', () => { if (!DEV) fallo(404, 'Modo desarrollo desactivado'); return { perfiles: PERFILES_DEV, inversores: soc.E.inversores.map((x) => ({ id: x.id, nombre: x.nombre, tipo: x.tipo, kyc: x.kyc.estado })) }; });
ruta('POST', '/api/dev/entrar', async ({ req, res, url }) => {
  if (!DEV) fallo(404, 'Modo desarrollo desactivado');
  const b = await cuerpo(req);
  const def = PERFILES_DEV.find((p) => p.perfil === b.perfil); if (!def) fallo(400, 'Perfil no válido');
  let s;
  if (def.perfil === 'inversor') {
    const x = soc.inv.get(b.inversor || def.inversor); if (!x) fallo(404, 'Inversor no encontrado');
    s = { id: x.id, perfil: 'inversor', inversor: x.id, nombre: x.nombre };
  } else s = { id: 'dev-' + def.perfil, perfil: def.perfil, nombre: def.nombre };
  abrirSesion(req, res, url, s, { modo: 'desarrollo sin contraseña', como: b.como || null });
  return { ok: true, sesion: s };
});
/** abre una sesión (cookie por canal) y deja el acceso en el libro; la usan la entrada de desarrollo y los módulos (p. ej. SIWE) */
function abrirSesion(req, res, url, s, { modo, como = null } = {}) {
  const canal = canalDe(req, url);
  const token = crypto.randomBytes(24).toString('hex');
  sesiones.set(token, { ...s, canal, desde: ahora(), token });
  libro.anotar('acceso.entrada', { actor: actorDe(s), objeto: s.id, datos: { canal, modo, ip: req.socket.remoteAddress, como } });
  res.setHeader('Set-Cookie', `sm_${canal}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${12 * 3600}`);
  return token;
}
ruta('POST', '/api/salir', ({ req, res, url, s }) => {
  if (s) { sesiones.delete(s.token); libro.anotar('acceso.salida', { actor: actorDe(s), objeto: s.id, datos: { canal: s.canal } }); }
  res.setHeader('Set-Cookie', `sm_${canalDe(req, url)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
  return { ok: true };
});
ruta('GET', '/api/yo', ({ s }) => { necesita(s); return { sesion: { id: s.id, perfil: s.perfil, nombre: s.nombre, inversor: s.inversor, desde: s.desde }, dev: DEV }; });
ruta('GET', '/api/marco', () => ({ sociedad: soc.E.sociedad, fases: FASES, capas: CAPAS, estados: ESTADOS, tramos: TRAMOS, evidencias: EV, version: VERSION,
  clave: { huella: libro.huellaClave } }));

// —— staff ——
ruta('GET', '/api/kpis', ({ s }) => { necesita(s, 'direccion', 'auditor'); return soc.kpis(); });
ruta('GET', '/api/promociones', ({ s }) => { necesita(s); return { promociones: soc.promociones() }; });
ruta('GET', '/api/promociones/:id', ({ s, p, url }) => { necesita(s); return soc.promocion(p.id, { piezas: url.searchParams.get('piezas') === '1' }); });
ruta('GET', '/api/piezas/:id', ({ s, p }) => { necesita(s); return soc.pieza(p.id); });
ruta('GET', '/api/inversores', ({ s, url }) => {
  necesita(s, 'direccion', 'auditor');
  const q = (url.searchParams.get('q') || '').toLowerCase(), tipo = url.searchParams.get('tipo'), kyc = url.searchParams.get('kyc');
  let l = soc.E.inversores.map((x) => soc.inversorPublico(x));
  if (q) l = l.filter((x) => (x.nombre + ' ' + x.email + ' ' + x.id + ' ' + x.billeteras.map((b) => b.direccion).join(' ')).toLowerCase().includes(q));
  if (tipo) l = l.filter((x) => x.tipo === tipo);
  if (kyc) l = l.filter((x) => x.kyc.estado === kyc);
  return { inversores: l };
});
ruta('GET', '/api/inversores/:id', ({ s, p }) => {
  necesita(s, 'direccion', 'auditor');
  const x = soc.inv.get(p.id); if (!x) fallo(404, 'Inversor no encontrado');
  libro.anotar('acceso.ficha', { actor: actorDe(s), objeto: x.id, datos: { motivo: 'consulta de ficha de inversor' } });
  return soc.inversorPublico(x, { detalle: true });
});
ruta('POST', '/api/inversores/:id/kyc', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); return soc.inversorPublico(soc.cambiarKyc(actorDe(s), p.id, b.estado)); });
ruta('GET', '/api/ordenes', ({ s, url }) => {
  necesita(s, 'direccion', 'auditor');
  const est = url.searchParams.get('estado');
  let l = soc.E.ordenes.filter((o) => o.estado !== 'preparada' || Date.now() - Date.parse(o.creada) < 30 * 60000);
  if (est) l = l.filter((o) => o.estado === est);
  return { ordenes: l.slice().reverse().slice(0, 400).map((o) => ({ ...o, nombre: soc.inv.get(o.inversor)?.nombre, promoNombre: soc.pro.get(o.promo)?.nombre })) };
});
ruta('GET', '/api/propuestas', ({ s }) => { necesita(s, 'direccion', 'auditor'); return { propuestas: soc.E.propuestas.slice().reverse() }; });
ruta('POST', '/api/propuestas/:id/aprobar', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); const r = soc.aprobarPropuesta(actorDe(s), p.id, b); emitir({ tipo: 'tesoreria' }); return r; });
ruta('POST', '/api/propuestas/:id/rechazar', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); return soc.rechazarPropuesta(actorDe(s), p.id, b); });
ruta('POST', '/api/hitos/:id/aprobar', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); const r = soc.aprobarHitoManual(actorDe(s), p.id, b); emitir({ tipo: 'tesoreria' }); return r; });
ruta('GET', '/api/tesoreria', ({ s }) => {
  necesita(s, 'direccion', 'auditor');
  return { tramos: soc.E.tramos.map((t) => ({ ...soc.tramoPublico(t), promoNombre: soc.pro.get(t.promo).nombre })), distribuciones: soc.E.distribuciones.slice().reverse().map(({ porPosicion, ...d }) => ({ ...d, posiciones: Object.keys(porPosicion).length })) };
});
ruta('GET', '/api/alertas', ({ s }) => { necesita(s, 'direccion', 'auditor'); return { alertas: soc.E.alertas.slice().reverse().map((a) => ({ ...a, nombre: soc.inv.get(a.inversor)?.nombre })) }; });
ruta('POST', '/api/alertas/:id/resolver', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); return soc.resolverAlerta(actorDe(s), p.id, b); });

ruta('GET', '/api/libro', ({ s, url }) => {
  necesita(s, 'direccion', 'auditor');
  const q = Object.fromEntries(url.searchParams);
  return { ...libro.consultar({ ...q, desde: +q.desde || 0, limite: +q.limite || 100 }), cabeza: libro.ultimo?.hash, selladoHasta: libro.selladoHasta };
});
ruta('GET', '/api/libro/tipos', ({ s }) => { necesita(s, 'direccion', 'auditor'); const c = {}; for (const a of libro.asientos) c[a.tipo] = (c[a.tipo] || 0) + 1; return { tipos: c }; });
ruta('GET', '/api/libro/verificar', ({ s }) => {
  necesita(s, 'direccion', 'auditor');
  const r = libro.verificar();
  libro.anotar('auditoria.verificacion', { actor: actorDe(s), objeto: 'libro', datos: { ok: r.ok, asientos: r.asientos, sellos: r.sellos, cabeza: r.cabeza, ms: r.ms } });
  return r;
});
ruta('GET', '/api/libro/sellos', ({ s }) => { necesita(s, 'direccion', 'auditor'); return { sellos: libro.sellos.slice().reverse(), clave: libro.pubPem, huella: libro.huellaClave }; });
ruta('POST', '/api/libro/sellar', ({ s }) => { necesita(s, 'direccion'); return libro.sellar() || { nota: 'Nada pendiente de sellar' }; });
ruta('GET', '/api/libro/clave', () => ({ formato: 'ed25519/spki-pem', publica: libro.pubPem, huella: libro.huellaClave }));
ruta('GET', '/api/libro/asiento/:n', ({ s, p }) => { necesita(s, 'direccion', 'auditor'); const pr = libro.prueba(+p.n); if (!pr) fallo(404, 'Asiento no encontrado'); return pr; });
ruta('GET', '/api/libro/exportar', ({ s, res }) => {
  necesita(s, 'direccion', 'auditor');
  libro.anotar('auditoria.exportacion', { actor: actorDe(s), objeto: 'libro', datos: { asientos: libro.asientos.length, sellos: libro.sellos.length } });
  const paquete = { formato: 'spacemed-libro/1', exportado: ahora(), clavePublica: libro.pubPem, huellaClave: libro.huellaClave, verificacion: libro.verificar(),
    como: 'hash = SHA-256(JSON canónico de {n,ts,tipo,actor,objeto,datos,prev}); firma Ed25519 sobre los 32 bytes del hash; raíz de Merkle SHA-256(izq‖der) duplicando el último impar.',
    sellos: libro.sellos, asientos: libro.asientos };
  res.writeHead(200, { 'Content-Type': MIME['.json'], 'Content-Disposition': `attachment; filename="space-med-libro-${ahora().slice(0, 10)}.json"`, ...CABECERAS });
  res.end(JSON.stringify(paquete, null, 1));
  return undefined;
});
ruta('GET', '/api/motor', ({ s }) => { necesita(s, 'direccion', 'auditor'); return motor.estado(); });
ruta('POST', '/api/motor', async ({ s, req }) => {
  necesita(s, 'direccion');
  const b = await cuerpo(req);
  if (b.accion === 'pausar') motor.parar(); else if (b.accion === 'reanudar') motor.arrancar(); else if (b.accion === 'paso') { for (let i = 0; i < Math.min(+b.n || 1, 200); i++) motor.paso(); } else fallo(400, 'Acción no válida');
  libro.anotar('sistema.motor', { actor: actorDe(s), objeto: 'motor', datos: { accion: b.accion, n: b.n } });
  return motor.estado();
});

// —— inversor ——
const yo = (s) => { necesita(s, 'inversor'); return s.inversor; };
ruta('GET', '/api/yo/perfil', ({ s }) => soc.inversorPublico(soc.inv.get(yo(s))));
ruta('GET', '/api/yo/cartera', ({ s }) => soc.cartera(yo(s)));
ruta('GET', '/api/yo/ordenes', ({ s }) => ({ ordenes: soc.E.ordenes.filter((o) => o.inversor === yo(s) && o.estado !== 'preparada').slice().reverse().map((o) => ({ ...o, promoNombre: soc.pro.get(o.promo)?.nombre })) }));
ruta('POST', '/api/yo/ordenes', async ({ s, req }) => { const id = yo(s); const b = await cuerpo(req); return soc.prepararOrden(id, b); });
ruta('POST', '/api/yo/ordenes/:id/firmar', async ({ s, p, req }) => { const id = yo(s); const b = await cuerpo(req); const o = soc.firmarOrden(id, p.id, b); emitir({ tipo: 'orden', orden: { id: o.id, inversor: s.nombre, importe: o.importe } }); return o; });
ruta('POST', '/api/yo/ordenes/:id/revocar', ({ s, p }) => soc.revocarOrden(yo(s), p.id));
ruta('GET', '/api/yo/comprobante/:id', ({ s, p }) => {
  const id = yo(s);
  const o = soc.E.ordenes.find((y) => y.id === p.id && y.inversor === id); if (!o) fallo(404, 'Orden no encontrada');
  const a = libro.asientos.filter((x) => x.objeto === o.id && /^orden\.(firmada|confirmada|revocada)$/.test(x.tipo));
  return { orden: o, asientos: a.map((x) => libro.prueba(x.n)), clave: libro.pubPem };
});
ruta('POST', '/api/yo/billetera/reto', async ({ s, req }) => { const id = yo(s); const b = await cuerpo(req); const host = req.headers.host; return soc.retoBilletera(id, b.direccion, { dominio: host, uri: `http://${host}` }); });
ruta('POST', '/api/yo/billetera/vincular', async ({ s, req }) => { const id = yo(s); const b = await cuerpo(req); return soc.vincularBilletera(id, b); });
ruta('POST', '/api/yo/billetera/desvincular', async ({ s, req }) => { const id = yo(s); const b = await cuerpo(req); return soc.desvincularBilletera(id, b.direccion); });
ruta('GET', '/api/yo/test', ({ s }) => { yo(s); return { preguntas: TEST.map(({ p, o }) => ({ p, o })) }; });
ruta('POST', '/api/yo/test', async ({ s, req }) => { const id = yo(s); const b = await cuerpo(req); return soc.test(id, b.respuestas); });

// —— Labs (beta): modelos de negocio derivados ——
ruta('GET', '/api/labs/modelos', ({ s }) => { necesita(s); return { modelos: MODELOS }; });
ruta('GET', '/api/labs/vehiculos', ({ s, url }) => {
  necesita(s);
  const inv = s.perfil === 'inversor' ? s.inversor : null, tipo = url.searchParams.get('tipo');
  let l = soc.E.derivados.filter((v) => !inv || !['propuesto', 'rechazado'].includes(v.estado) || v.creador === inv);
  if (tipo) l = l.filter((v) => v.tipo === tipo);
  return { vehiculos: l.slice().reverse().map((v) => resumenDer(soc, v, inv)) };
});
ruta('GET', '/api/labs/vehiculos/:id', ({ s, p }) => { necesita(s); return detalleDer(soc, p.id, s.perfil === 'inversor' ? s.inversor : null); });
ruta('POST', '/api/labs/vehiculos', async ({ s, req }) => { necesita(s, 'inversor', 'direccion'); const b = await cuerpo(req); const v = proponer(soc, actorDe(s), b); emitir({ tipo: 'labs' }, { soloStaff: true }); return v; });
ruta('POST', '/api/labs/vehiculos/:id/unirse', async ({ s, p, req }) => { const id = yo(s); const b = await cuerpo(req); const r = unirse(soc, id, p.id, b); emitir({ tipo: 'labs' }); return r; });
ruta('POST', '/api/labs/vehiculos/:id/votar', async ({ s, p, req }) => { const id = yo(s); const b = await cuerpo(req); return votar(soc, id, p.id, b.votacion, b.opcion); });
ruta('POST', '/api/labs/vehiculos/:id/votaciones', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); return abrirVotacion(soc, actorDe(s), p.id, b); });
ruta('GET', '/api/labs/secundario', ({ s }) => { necesita(s); return { ofertas: ofertas(soc, s.perfil === 'inversor' ? s.inversor : null) }; });
ruta('POST', '/api/labs/secundario', async ({ s, req }) => { const id = yo(s); const b = await cuerpo(req); const o = crearOferta(soc, id, b); emitir({ tipo: 'secundario' }); return o; });
ruta('POST', '/api/labs/secundario/:id/comprar', ({ s, p }) => { const id = yo(s); const r = comprarOferta(soc, id, p.id); emitir({ tipo: 'secundario' }); return r; });
ruta('POST', '/api/labs/secundario/:id/retirar', ({ s, p }) => { const id = yo(s); const r = cancelarOferta(soc, id, p.id); emitir({ tipo: 'secundario' }); return r; });

// —— operaciones reales (programa OADAC Mallorca) ——
ruta('GET', '/api/operaciones', ({ s }) => { necesita(s); return operaciones(soc, s.inversor || null); });
ruta('GET', '/api/operaciones/:id', ({ s, p }) => { necesita(s); return operacion(soc, p.id, { invId: s.inversor || null, staff: esStaff(s) }); });
ruta('POST', '/api/operaciones/:id/interes', async ({ s, p, req }) => { const id = yo(s); const b = await cuerpo(req); const i = registrarInteres(soc, id, p.id, b); emitir({ tipo: 'interes', op: p.id }, { soloStaff: true }); return i; });
ruta('POST', '/api/yo/intereses/:id/retirar', ({ s, p }) => retirarInteres(soc, yo(s), p.id));
ruta('POST', '/api/operaciones/:id/expediente/:item/evidencia', async ({ s, p, req }) => { necesita(s, 'direccion'); return aportarEvidencia(soc, actorDe(s), p.id, p.item, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/expediente/:item/decision', async ({ s, p, req }) => { necesita(s, 'direccion'); return decidirElemento(soc, actorDe(s), p.id, p.item, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/certificaciones', async ({ s, p, req }) => { necesita(s, 'direccion'); return registrarCertificacion(soc, actorDe(s), p.id, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/certificaciones/:cert', async ({ s, p, req }) => { necesita(s, 'direccion'); return avanzarCertificacion(soc, actorDe(s), p.id, p.cert, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/hallazgos/:h', async ({ s, p, req }) => { necesita(s, 'direccion'); return resolverHallazgo(soc, actorDe(s), p.id, p.h, await cuerpo(req)); });

// —— puente de fondos (beta): inversor → cuenta de la sociedad del proyecto → constructora/promotora ——
ruta('GET', '/api/operaciones/:id/puente', ({ s, p }) => { necesita(s); return estadoPuente(soc, p.id, { invId: s.inversor || null, staff: esStaff(s) }); });
ruta('POST', '/api/operaciones/:id/compromisos', async ({ s, p, req }) => prepararCompromiso(soc, yo(s), p.id, await cuerpo(req)));
ruta('POST', '/api/compromisos/:id/firmar', async ({ s, p, req }) => { const c = firmarCompromiso(soc, yo(s), p.id, await cuerpo(req)); emitir({ tipo: 'puente', op: c.op }, { soloStaff: true }); return c; });
ruta('POST', '/api/compromisos/:id/garantia', async ({ s, p, req }) => { const c = declararGarantia(soc, yo(s), p.id, await cuerpo(req)); emitir({ tipo: 'puente', op: c.op }, { soloStaff: true }); return c; });
ruta('POST', '/api/compromisos/:id/conciliar', async ({ s, p, req }) => { necesita(s, 'direccion'); return conciliarGarantia(soc, actorDe(s), p.id, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/llamadas', async ({ s, p, req }) => { necesita(s, 'direccion'); return emitirLlamada(soc, actorDe(s), p.id, await cuerpo(req)); });
ruta('POST', '/api/llamadas/:id/declarar', async ({ s, p, req }) => { const r = declararPago(soc, yo(s), p.id, await cuerpo(req)); emitir({ tipo: 'puente' }, { soloStaff: true }); return r; });
ruta('POST', '/api/llamadas/:id/partes/:comp/conciliar', async ({ s, p, req }) => { necesita(s, 'direccion'); return conciliarPago(soc, actorDe(s), p.id, p.comp, await cuerpo(req)); });
ruta('POST', '/api/llamadas/:id/partes/:comp/impago', async ({ s, p, req }) => { necesita(s, 'direccion'); return marcarImpago(soc, actorDe(s), p.id, p.comp, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/pagos', async ({ s, p, req }) => { necesita(s, 'direccion'); return pagarDesdeSociedad(soc, actorDe(s), p.id, await cuerpo(req)); });
ruta('POST', '/api/operaciones/:id/puente/cerrar', ({ s, p }) => { necesita(s, 'direccion'); return cerrarCaptacion(soc, actorDe(s), p.id); });
ruta('POST', '/api/operaciones/:id/puente/config', async ({ s, p, req }) => { necesita(s, 'direccion'); return configurar(soc, actorDe(s), p.id, await cuerpo(req)); });

// —— notificaciones del inversor ——
ruta('GET', '/api/yo/notificaciones', ({ s }) => { const id = yo(s); const l = soc.E.notificaciones.filter((n) => n.inversor === id).slice(-60).reverse(); return { notificaciones: l, sinLeer: l.filter((n) => !n.leida).length }; });
ruta('POST', '/api/yo/notificaciones/leidas', ({ s }) => { const id = yo(s); for (const n of soc.E.notificaciones) if (n.inversor === id) n.leida = true; soc.guardar(); return { ok: true }; });

// —— flujo del capital (Sankey): tipo de inversor → promoción → tramo → estado ——
ruta('GET', '/api/flujo', ({ s }) => {
  necesita(s, 'direccion', 'auditor');
  const L = new Map(); const sumar = (a, b, v) => { if (v <= 0) return; const k = a + '→' + b; L.set(k, (L.get(k) || 0) + v); };
  const TIPO = { minorista: 'Minoristas', sofisticado: 'Sofisticados', institucional: 'Institucionales' };
  for (const p of soc.E.posiciones) { if (!p.importe) continue; const t = soc.tra.get(p.tramo); sumar(TIPO[soc.inv.get(p.inversor).tipo], soc.pro.get(t.promo).nombre, p.importe); sumar(soc.pro.get(t.promo).nombre, t.codigo, p.importe); }
  for (const t of soc.E.tramos) { const st = soc.statsTramo(t); sumar(t.codigo, 'Liberado por evidencia', t.liberado); sumar(t.codigo, 'En custodia', st.custodia); sumar(t.codigo, 'En reflexión', st.reflexion); }
  return { columnas: [Object.values(TIPO), soc.E.promociones.map((p) => p.nombre), ['SUE', 'DIS', 'FAB', 'LOG', 'MON', 'COM', 'OPE'], ['Liberado por evidencia', 'En custodia', 'En reflexión']],
    enlaces: [...L].map(([k, v]) => { const [a, b] = k.split('→'); return { de: a, a: b, v }; }) };
});

// —— módulos de rutas: lib/rutas/*.mjs, cargados en orden; cada uno exporta default (ctx) => void (o una promesa) ——
const dirRutas = path.join(RAIZ, 'lib', 'rutas');
const ctxModulos = { ruta, soc, libro, motor, emitir, necesita, yo, cuerpo, actorDe, esStaff, abrirSesion, sesiones, fallo, ahora, json, CABECERAS, DEV, DATOS, RAIZ, VERSION, ARG };
if (fs.existsSync(dirRutas)) for (const f of fs.readdirSync(dirRutas).filter((x) => x.endsWith('.mjs')).sort()) {
  try { const m = await import(pathToFileURL(path.join(dirRutas, f)).href); await m.default?.(ctxModulos); console.log('  módulo', f); }
  catch (e) { console.error('  [módulo con error]', f, e.message); }
}

// —— servidor ——
const srv = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/eventos') {
    const s = sesionDe(req, url);
    if (!s) { res.writeHead(401); return res.end(); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', ...CABECERAS });
    res.write(`data: ${JSON.stringify({ tipo: 'hola', ts: ahora() })}\n\n`);
    const c = { res, staff: esStaff(s), inversor: s.inversor || null };
    clientes.add(c);
    req.on('close', () => clientes.delete(c));
    return;
  }
  if (!url.pathname.startsWith('/api/') && url.pathname !== '/mcp' && !url.pathname.startsWith('/mcp/')) return estatico(req, res, url);
  if (req.method === 'POST' && !/application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Se espera application/json' });
  const r = R.find((x) => x.metodo === req.method && x.re.test(url.pathname));
  if (!r) return json(res, 404, { error: 'Ruta no encontrada' });
  try {
    const out = await r.fn({ req, res, url, p: url.pathname.match(r.re).groups || {}, s: sesionDe(req, url) });
    if (out !== undefined && !res.headersSent) json(res, 200, out);
  } catch (e) {
    if (e instanceof ErrorApi) return json(res, e.estado, { error: e.message, ...e.extra });
    console.error(e);
    json(res, 500, { error: 'Error interno' });
  }
});
srv.listen(PUERTO, HOST, () => {
  console.log(`\n  space.med ${VERSION} · http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PUERTO}`);
  console.log(`  consola  /consola/   ·   app inversor  /app/   ·   marca  /marca/`);
  console.log(`  datos ${DATOS} · libro ${libro.asientos.length} asientos, ${libro.sellos.length} sellos · motor ${motor.activo ? 'en marcha (simulado)' : 'parado'}${DEV ? ' · MODO DESARROLLO sin contraseñas' : ''}\n`);
});
const cerrar = () => { soc.guardar(true); process.exit(0); };
process.on('SIGINT', cerrar); process.on('SIGTERM', cerrar);
export { comprobarPrueba };
