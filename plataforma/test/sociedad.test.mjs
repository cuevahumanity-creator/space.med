// Pruebas de las reglas de space.med sobre una copia temporal (nunca toca datos/).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { nuevaClave, direccionDeClave, firmarMensaje } from '../public/comun/cripto/eth.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-'));
const abrir = (dir = tmp()) => { const libro = new Libro(dir); return { dir, libro, soc: new Sociedad(dir, libro) }; };
const atrapa = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('se esperaba un error'); };

test('la siembra deja un libro íntegro y sellado', () => {
  const { libro, soc } = abrir();
  const v = libro.verificar();
  assert.ok(v.ok, JSON.stringify(v.errores));
  assert.ok(v.asientos > 500 && v.sellos > 5);
  assert.equal(soc.E.promociones.filter((p) => !p.real).length, 4);
  assert.equal(soc.E.promociones.filter((p) => p.real).length, 2);
  assert.ok(soc.E.piezas.length > 1000);
});

test('ECSP: aviso con consentimiento expreso, 4 días de reflexión y revocación', () => {
  const { soc } = abrir();
  const o = soc.prepararOrden('inv-demo', { modalidad: 'tramo', tramo: 'HORTA-SUE', importe: 15000, metodo: 'sepa' });
  assert.ok(o.avisos.some((a) => a.id === 'ecsp-umbral' && a.requiereConsentimiento));
  assert.equal(atrapa(() => soc.firmarOrden('inv-demo', o.id, {})).estado, 412);
  const f = soc.firmarOrden('inv-demo', o.id, { consentimiento: ['ecsp-umbral'] });
  assert.equal(f.estado, 'en_reflexion');
  const dias = (Date.parse(f.reflexionHasta) - Date.now()) / 86400000;
  assert.ok(dias > 3.99 && dias <= 4);
  assert.ok(soc.E.posiciones.some((p) => p.orden === o.id && p.estado === 'reflexion'));
  soc.revocarOrden('inv-demo', o.id);
  assert.ok(!soc.E.posiciones.some((p) => p.orden === o.id));
  assert.equal(atrapa(() => soc.revocarOrden('inv-demo', o.id)).estado, 409);
});

test('promoción completa: el importe se reparte entre los tramos abiertos y cuadra al céntimo', () => {
  const { soc } = abrir();
  const o = soc.prepararOrden('inv-i1', { modalidad: 'completa', promo: 'HORTA', importe: 12345.67, metodo: 'sepa' });
  assert.equal(o.reparto.reduce((a, r) => a + r.importe, 0), 1234567);
  assert.ok(o.reparto.length >= 5);
  const f = soc.firmarOrden('inv-i1', o.id, {});
  assert.equal(f.estado, 'confirmada'); // institucional: sin reflexión
});

test('minorista sin prueba de conocimientos no puede invertir; con KYC pendiente tampoco', () => {
  const { soc } = abrir();
  const x = soc.E.inversores.find((y) => y.tipo === 'minorista' && y.kyc.estado === 'verificado' && !y.demo);
  x.test.superado = false;
  assert.equal(atrapa(() => soc.prepararOrden(x.id, { tramo: 'HORTA-SUE', importe: 100 })).extra.accion, 'test');
  const p = soc.E.inversores.find((y) => y.kyc.estado === 'pendiente');
  assert.equal(atrapa(() => soc.prepararOrden(p.id, { tramo: 'HORTA-SUE', importe: 100 })).estado, 403);
});

test('billetera: SIWE firmado vincula; firma de otra clave se rechaza; la orden EURC exige firma EIP-191 válida', () => {
  const { soc } = abrir();
  const k = nuevaClave(), dir = direccionDeClave(k), otra = nuevaClave();
  const r1 = soc.retoBilletera('inv-demo', dir, { dominio: 'localhost', uri: 'http://localhost' });
  assert.equal(atrapa(() => soc.vincularBilletera('inv-demo', { direccion: dir, firma: firmarMensaje(r1.mensaje, otra) })).estado, 401);
  const r2 = soc.retoBilletera('inv-demo', dir, { dominio: 'localhost', uri: 'http://localhost' });
  const b = soc.vincularBilletera('inv-demo', { direccion: dir, firma: firmarMensaje(r2.mensaje, k), tipo: 'space-dev' });
  assert.ok(b.verificada);
  const o = soc.prepararOrden('inv-demo', { tramo: 'CALA-MON', importe: 500, metodo: 'eurc' });
  assert.equal(atrapa(() => soc.firmarOrden('inv-demo', o.id, {})).estado, 400);
  assert.equal(atrapa(() => soc.firmarOrden('inv-demo', o.id, { direccion: dir, firma: firmarMensaje(o.mensaje, otra) })).estado, 401);
  const f = soc.firmarOrden('inv-demo', o.id, { direccion: dir, firma: firmarMensaje(o.mensaje, k) });
  assert.equal(f.firma.tipo, 'eip191');
  assert.equal(f.firma.recuperada.toLowerCase(), dir.toLowerCase());
});

test('puertas GO/NO-GO: Horta Nord no fabrica hasta que el tramo FAB llega al 60 %', () => {
  const { soc } = abrir();
  const st = soc.statsPromo(soc.pro.get('HORTA'));
  assert.equal(st.puertas.find((g) => g.tramo === 'FAB').abierta, false);
  assert.equal(st.maxOrden, 1);
});

test('una pieza nunca retrocede (cápsula proceso/estados-pieza) y el intento queda anotado', () => {
  const { soc, libro } = abrir();
  const p = soc.E.piezas.find((x) => x.estado === 'CERTIFICADA');
  assert.equal(soc.avanzarPieza(p.id, 'EN_OBRA', { id: 't', nombre: 'prueba' }), null);
  assert.equal(p.estado, 'CERTIFICADA');
  assert.equal(libro.ultimo.tipo, 'pieza.ignorada');
});

test('una liberación por hito solo ocurre cuando una persona aprueba la propuesta del motor', () => {
  const { soc } = abrir();
  const prop = soc.evaluarHitos()[0] || (() => { // fuerza la evidencia: certifica Altea
    for (const p of soc.piezasDe.get('ALTEA')) p.estado = 'CERTIFICADA';
    return soc.evaluarHitos()[0];
  })();
  assert.ok(prop, 'el motor debe proponer algo');
  const t = soc.tra.get(prop.tramo), antes = t.liberado;
  assert.equal(t.liberado, antes);
  soc.aprobarPropuesta({ id: 'p', rol: 'direccion', nombre: 'Prueba' }, prop.id);
  assert.ok(t.liberado > antes);
  assert.ok(t.liberado <= soc.statsTramo(t).confirmado);
});

test('alterar un asiento del libro se detecta al verificar', async () => {
  const { dir } = abrir();
  const f = path.join(dir, 'libro.jsonl');
  const lineas = fs.readFileSync(f, 'utf8').trim().split('\n');
  const a = JSON.parse(lineas[100]); a.datos.importe = 999999999; lineas[100] = JSON.stringify(a);
  fs.writeFileSync(f, lineas.join('\n') + '\n');
  const v = new Libro(dir).verificar();
  assert.equal(v.ok, false);
  assert.ok(v.errores.some((e) => e.n === 100 && /alterado/.test(e.error)));
  // ataque 2: además rehace el hash del asiento → falla la firma, el encadenado del siguiente y la raíz del sello
  const { hash, firma, ...cuerpo } = a;
  a.hash = (await import('../lib/util.mjs')).sha256((await import('../lib/util.mjs')).canon(cuerpo));
  lineas[100] = JSON.stringify(a); fs.writeFileSync(f, lineas.join('\n') + '\n');
  const v2 = new Libro(dir).verificar();
  assert.ok(v2.errores.some((e) => e.n === 100 && /firma/.test(e.error)));
  assert.ok(v2.errores.some((e) => e.n === 101 && /encadenado/.test(e.error)));
  assert.ok(v2.errores.some((e) => e.sello !== undefined && /Merkle/.test(e.error)));
});

test('HTTP: sin --dev no hay entrada sin contraseña; con --dev el auditor no puede aprobar', async () => {
  const dir = tmp();
  const arrancar = (extra) => new Promise((ok) => {
    const puerto = 18000 + Math.floor(Math.random() * 1500);
    const pr = spawn(process.execPath, ['server.mjs', `--puerto=${puerto}`, `--datos=${dir}`, ...extra], { cwd: path.join(import.meta.dirname, '..') });
    pr.stdout.on('data', (d) => { if (String(d).includes('space.med')) ok({ pr, url: `http://127.0.0.1:${puerto}` }); });
  });
  const pedir = (url, ruta, { metodo = 'GET', cuerpo, cookie, canal = 'consola' } = {}) => fetch(url + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', 'X-SM-Canal': canal, ...(cookie ? { cookie } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const s1 = await arrancar([]);
  try { assert.equal((await pedir(s1.url, '/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'direccion' } })).status, 404); } finally { s1.pr.kill(); }
  const s2 = await arrancar(['--dev']);
  try {
    const r = await pedir(s2.url, '/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'auditor' } });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    assert.equal((await pedir(s2.url, '/api/libro/verificar', { cookie })).status, 200);
    assert.equal((await pedir(s2.url, '/api/propuestas/PRP-0001/aprobar', { metodo: 'POST', cuerpo: {}, cookie })).status, 403);
    assert.equal((await pedir(s2.url, '/api/yo/cartera', { cookie })).status, 403);
    assert.equal((await pedir(s2.url, '/api/kpis', { cookie: 'sm_consola=falsa' })).status, 401);
  } finally { s2.pr.kill(); }
});
