// Contratos: plantillas con datos reales, versiones y huella, firmas de personas (sesión y EIP-191) y contratos inteligentes simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { sha256 } from '../lib/util.mjs';
import { prepararCompromiso, firmarCompromiso, conciliarGarantia, emitirLlamada, conciliarPago, configurar } from '../lib/puente.mjs';
import { generar, generarOperacion, emitir, firmarInversor, firmarParte, regenerar, detalle, anular } from '../contratos/generador.mjs';
import { simularOperacion, guardarSimulacion, CadenaSim, EurcSim, ParticipacionesSim, CustodiaSim, bytes32 } from '../contratos/simulador.mjs';
import { nuevaClave, direccionDeClave, firmarMensaje } from '../public/comun/cripto/eth.mjs';

const abrir = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-ctr-')); const libro = new Libro(dir); return { libro, soc: new Sociedad(dir, libro) }; };
const DIR = { id: 'd', rol: 'direccion', nombre: 'Dirección (prueba)' };
const atrapa = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('se esperaba un error'); };
function conPuente() {
  const x = abrir(); const { soc } = x;
  const a = prepararCompromiso(soc, 'inv-i1', 'BELLAVISTA', { importe: 300000, garantia: 'senal', tramo: 'CAP' });
  firmarCompromiso(soc, 'inv-i1', a.id, { consentimiento: ['compromiso', 'riesgo'] }); conciliarGarantia(soc, DIR, a.id, { referencia: 'e1' });
  const b = prepararCompromiso(soc, 'inv-i2', 'BELLAVISTA', { importe: 200000, garantia: 'total', tramo: 'CAP' });
  firmarCompromiso(soc, 'inv-i2', b.id, { consentimiento: ['compromiso', 'riesgo'] }); conciliarGarantia(soc, DIR, b.id, { referencia: 'e2' });
  return { ...x, a, b };
}

test('contratos: generación automática con datos reales, huella, firmas y versiones', () => {
  const { soc, libro, a } = conPuente();
  const { generados } = generarOperacion(soc, DIR, 'BELLAVISTA');
  assert.equal(generados.length, 6); // mandato + pacto + (compromiso + acuerdo) × 2
  assert.equal(generarOperacion(soc, DIR, 'BELLAVISTA').generados.length, 0, 'no duplica');
  const c = detalle(soc, generados.find((id) => detalle(soc, id).compromiso === a.id));
  assert.equal(c.huella, sha256(c.texto));
  assert.match(c.texto, /300\.000,00\s€/); assert.match(c.texto, /OADAC Bellavista, S\.L\./); assert.match(c.texto, /16246ac52db5/); // huella del dossier R04
  assert.match(c.texto, /Sin validar por abogado/);
  assert.ok(!/NANCA/i.test(c.texto));
  assert.ok(c.clausulas.every((x) => x.fuente && x.evidencia));
  // firma: hay que emitirlo; consentimiento expreso; la sociedad la registra la dirección; un inversor ajeno no firma
  assert.equal(atrapa(() => firmarInversor(soc, 'inv-i1', c.id, { consentimiento: ['contrato'] })).estado, 409);
  emitir(soc, DIR, c.id);
  assert.equal(atrapa(() => firmarInversor(soc, 'inv-i1', c.id, {})).estado, 412);
  assert.equal(atrapa(() => firmarInversor(soc, 'inv-i3', c.id, { consentimiento: ['contrato'] })).estado, 403);
  assert.equal(atrapa(() => firmarParte(soc, DIR, c.id, { rol: 'inversor', referencia: 'x' })).estado, 403);
  // firma con billetera (EIP-191 sobre el texto exacto)
  const k = nuevaClave(), w = direccionDeClave(k);
  soc.inv.get('inv-i1').billeteras.push({ direccion: w, verificada: true, tipo: 'space-dev' });
  assert.equal(atrapa(() => firmarInversor(soc, 'inv-i1', c.id, { consentimiento: ['contrato'], firma: firmarMensaje(c.texto + ' ', k), direccion: w })).estado, 401);
  firmarInversor(soc, 'inv-i1', c.id, { consentimiento: ['contrato'], firma: firmarMensaje(c.texto, k), direccion: w });
  const f = firmarParte(soc, DIR, c.id, { rol: 'sociedad', referencia: 'Notaría de prueba, protocolo 1' });
  assert.equal(f.estado, 'firmado');
  assert.ok(libro.asientos.some((x) => x.tipo === 'contrato.firmado' && x.objeto === c.id && x.datos.huella === c.huella));
  // regenerar sin cambios: misma versión; con cambios (comisión de éxito) el mandato pasa a v2 y pierde las firmas
  assert.equal(regenerar(soc, DIR, c.id).sinCambios, true);
  const mandato = generados.find((id) => detalle(soc, id).tipo === 'mandato-servicios');
  emitir(soc, DIR, mandato); firmarParte(soc, DIR, mandato, { rol: 'sociedad', referencia: 'ref 1' });
  configurar(soc, DIR, 'BELLAVISTA', { comisiones: { exito: 12 } });
  const m2 = regenerar(soc, DIR, mandato, { motivo: 'nueva comisión' });
  assert.equal(m2.version, 2); assert.equal(m2.estado, 'borrador'); assert.ok(m2.firmantes.every((x) => !x.firmado));
  assert.match(m2.texto, /éxito del 12 %/);
  assert.equal(m2.versiones.length, 2); assert.notEqual(m2.versiones[0].huella, m2.versiones[1].huella);
  assert.equal(anular(soc, DIR, mandato, { motivo: 'prueba de anulación' }).estado, 'anulado');
  assert.equal(atrapa(() => generar(soc, DIR, { tipo: 'compromiso', op: 'BELLAVISTA' })).estado, 400);
});

test('contratos inteligentes simulados: oráculo CUEVA + persona, reglas ERC-3643 y enlace con el puente', () => {
  const { soc, libro, a } = conPuente();
  // sin llamada de capital: el oráculo no atestigua nada y no se libera nada
  let r = simularOperacion(soc, DIR, 'BELLAVISTA');
  assert.equal(r.custodia.base, 50000000); assert.equal(r.custodia.liberado, 0);
  assert.ok(r.reglas.length >= 4 && r.reglas.every((x) => x.ok), JSON.stringify(r.reglas));
  // llamada del hito 1 conciliada → el oráculo firma, la persona aprueba, se libera su porcentaje
  const l = emitirLlamada(soc, DIR, 'BELLAVISTA', { hito: 'BELLAVISTA-CAP-H1' });
  conciliarPago(soc, DIR, l.id, a.id, { referencia: 'e3' });
  r = guardarSimulacion(soc, DIR, simularOperacion(soc, DIR, 'BELLAVISTA'));
  const h1 = r.hitos[0];
  assert.equal(h1.estado, 'liberado'); assert.equal(h1.llamada, l.id);
  assert.equal(r.custodia.liberado, Math.floor((50000000 * Math.round(soc.tra.get('BELLAVISTA-CAP').hitos[0].pct * 100)) / 10000));
  assert.equal(r.custodia.sociedad, r.custodia.liberado);
  assert.equal(r.custodia.saldo + r.custodia.liberado, r.custodia.base);
  assert.equal(r.participaciones.emitidas, 10000); // 500.000 € / 50 € por participación
  assert.ok(r.hitos.slice(1).every((x) => x.estado === 'esperando evidencia'));
  assert.ok(libro.asientos.some((x) => x.tipo === 'contrato.simulacion' && x.objeto === r.id && x.datos.reglasOk));
});

test('espejo de los .sol: reflexión, tope por inversor, cancelación y reembolso pro rata', () => {
  const c = new CadenaSim(); const dir = direccionDeClave(nuevaClave()), ko = nuevaClave(), oraculo = direccionDeClave(ko);
  const [u1, u2] = [direccionDeClave(nuevaClave()), direccionDeClave(nuevaClave())];
  const eurc = new EurcSim(c), part = new ParticipacionesSim(c, dir, { nombre: 'P', simbolo: 'P', maxPorInversor: 100 });
  for (const u of [u1, u2]) c.tx(dir, part, 'registrarIdentidad', u, 724, c.ts + 1e6, bytes32('kyc'));
  c.tx(dir, part, 'fijarBloqueo', u1, c.ts + 4 * 86400);
  assert.equal(c.tx(dir, part, 'emitir', u1, 101).ok, false); // tope por inversor
  assert.ok(c.tx(dir, part, 'emitir', u1, 50).ok);
  assert.match(c.tx(u1, part, 'transfer', u2, 10).motivo, /reflexion/);
  c.avanzar(5 * 86400);
  assert.ok(c.tx(u1, part, 'transfer', u2, 10).ok);
  assert.equal(c.tx(u2, part, 'emitir', u2, 1).motivo, 'NoAutorizado');
  const cus = new CustodiaSim(c, { activo: eurc, registro: part, sociedad: dir, oraculo, aprobador: dir, plazo: c.ts + 1000, hitos: [{ nombre: 'a', pctBps: 4000 }, { nombre: 'b', pctBps: 6000 }], etiqueta: 't' });
  for (const [u, v] of [[u1, 3000], [u2, 1000]]) { eurc.acunar(null, u, v); c.tx(u, eurc, 'approve', cus.direccion, v); assert.ok(c.tx(u, cus, 'depositar', v).ok); }
  c.tx(dir, cus, 'cerrarCaptacion');
  const ev = bytes32('evidencia');
  assert.ok(c.tx(u2, cus, 'atestarHito', 0, ev, firmarMensaje(cus.resumenAtestacion(0, ev), ko)).ok);
  assert.match(c.tx(u2, cus, 'atestarHito', 1, ev, firmarMensaje(cus.resumenAtestacion(0, ev), ko)).motivo, /firma del oraculo/); // firma de otro hito
  assert.ok(c.tx(dir, cus, 'aprobarHito', 0).ok); assert.ok(c.tx(dir, cus, 'liberar', 0).ok);
  assert.equal(eurc.balanceOf(dir), 1600);
  assert.equal(c.tx(u1, cus, 'cancelar', 'x').motivo, 'NoAutorizado'); // antes del plazo solo el aprobador
  c.avanzar(2000); assert.ok(c.tx(u1, cus, 'cancelar', 'vencido').ok);
  assert.ok(c.tx(u1, cus, 'reembolsar').ok); assert.ok(c.tx(u2, cus, 'reembolsar').ok);
  assert.equal(eurc.balanceOf(u1), 1800); assert.equal(eurc.balanceOf(u2), 600); // 60 % no liberado, pro rata
  assert.equal(c.tx(u1, cus, 'reembolsar').ok, false);
});

test('los .sol existen y están marcados como sin desplegar ni auditar', () => {
  const d = path.join(import.meta.dirname, '..', 'contratos', 'sol');
  for (const f of ['ParticipacionesCUEVA.sol', 'CustodiaHitosCUEVA.sol']) { const t = fs.readFileSync(path.join(d, f), 'utf8'); assert.match(t, /SIN DESPLEGAR · SIN AUDITAR/); assert.match(t, /pragma solidity \^0\.8\.24;/); }
});
