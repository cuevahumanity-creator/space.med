// Labs (beta): vehículos derivados, votos, mercado secundario, notificaciones y migración de datos antiguos.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { proponer, unirse, votar, crearOferta, comprarOferta, detalle } from '../lib/derivados.mjs';

const abrir = (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-labs-'))) => { const libro = new Libro(dir); return { dir, libro, soc: new Sociedad(dir, libro) }; };
const atrapa = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('se esperaba un error'); };
const DIR = { id: 'd', rol: 'direccion', nombre: 'Dirección (prueba)' };

test('la siembra trae los seis modelos y una propuesta de club pendiente de la dirección', () => {
  const { soc } = abrir();
  const tipos = new Set(soc.E.derivados.map((v) => v.tipo));
  for (const t of ['club-alquiler', 'hipoteca', 'opcion-compra', 'valor', 'circular']) assert.ok(tipos.has(t), t);
  assert.ok(soc.E.secundario.length >= 2);
  assert.ok(soc.E.propuestas.some((p) => p.tipo === 'derivado' && p.estado === 'pendiente'));
});

test('un inversor propone → la dirección aprueba → compromisos beta → constituido con votación ponderada', () => {
  const { soc } = abrir();
  const v = proponer(soc, { id: 'inv-demo', rol: 'inversor', nombre: 'Laura' }, { tipo: 'club-alquiler', nombre: 'Club de prueba', promos: ['HORTA'], parametros: { unidades: 1, renta: 900 } });
  assert.equal(v.estado, 'propuesto');
  assert.equal(atrapa(() => unirse(soc, 'inv-i1', v.id, { importe: 1000, consentimiento: ['beta'] })).estado, 409);
  const prop = soc.E.propuestas.find((p) => p.ref === v.id);
  soc.aprobarPropuesta(DIR, prop.id);
  assert.equal(v.estado, 'captando');
  assert.ok(soc.E.notificaciones.some((n) => n.inversor === 'inv-demo' && n.tipo === 'labs'));
  assert.equal(atrapa(() => unirse(soc, 'inv-i1', v.id, { importe: 1000 })).estado, 412);
  const mitad = Math.floor(v.objetivo / 200);
  unirse(soc, 'inv-i1', v.id, { importe: mitad, consentimiento: ['beta'] });
  unirse(soc, 'inv-i2', v.id, { importe: (v.objetivo - mitad * 100) / 100, consentimiento: ['beta'] });
  assert.equal(v.estado, 'constituido');
  const vot = v.votaciones.find((x) => x.abierta);
  votar(soc, 'inv-i1', v.id, vot.id, 0);
  const r = votar(soc, 'inv-i2', v.id, vot.id, 1);
  assert.ok(Math.abs(r.pesos[0] + r.pesos[1] - 1) < 1e-9);
  assert.ok(r.pesos[1] > r.pesos[0]);
  assert.equal(atrapa(() => votar(soc, 'inv-demo', v.id, vot.id, 0)).estado, 403);
  assert.ok(detalle(soc, v.id).clave.length > 3);
});

test('mercado secundario: transmite participaciones sin cambiar lo captado del tramo', () => {
  const { soc } = abrir();
  const pos = soc.E.posiciones.find((p) => p.tramo === 'CALA-FAB' && p.estado === 'viva' && p.inversor !== 'inv-demo' && p.participaciones > 10);
  const t = soc.tra.get('CALA-FAB'); const antes = soc.statsTramo(t).captado;
  const o = crearOferta(soc, pos.inversor, { posicion: pos.id, participaciones: 10, precioPct: 102 });
  assert.equal(atrapa(() => comprarOferta(soc, pos.inversor, o.id)).estado, 409);
  const { posicion } = comprarOferta(soc, 'inv-demo', o.id);
  assert.equal(posicion.participaciones, 10);
  assert.equal(soc.statsTramo(t).captado, antes);
  assert.equal(o.estado, 'vendida');
  assert.ok(soc.E.notificaciones.some((n) => n.inversor === pos.inversor && n.tipo === 'secundario'));
  assert.equal(atrapa(() => comprarOferta(soc, 'inv-i1', o.id)).estado, 409);
});

test('migración: un estado de la v0.1 sin Labs se completa al arrancar y el libro sigue íntegro', () => {
  const { dir, soc } = abrir();
  const E = JSON.parse(JSON.stringify(soc.E)); delete E.derivados; delete E.secundario; delete E.notificaciones;
  fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify(E));
  const libro = new Libro(dir); const s2 = new Sociedad(dir, libro);
  assert.ok(s2.E.derivados.length >= 6);
  assert.ok(libro.asientos.some((a) => a.tipo === 'sistema.migracion'));
  assert.ok(libro.verificar().ok);
});
